import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useRoom } from '@/hooks/useRoom'
import { useMatch } from '@/hooks/useMatch'
import { useUserStore } from '@/stores/userStore'
import { getFlameLevel } from '@/lib/constants'
import type { GameState, GameStatus, User, Message } from '@/types'
import type { Json } from '@/types/database'

// ─── Status config ────────────────────────────────────────────────────────────

type StatusKey = GameStatus | 'none'

const STATUS_LABELS: Record<StatusKey, string> = {
  none:       'ESPERANDO',
  waiting:    'ESPERANDO',
  hints:      'SPY ACTIVO',
  discussion: 'DISCUTIENDO',
  voting:     'VOTANDO',
  spy_guess:  'ADIVINANDO',
  finished:   'TERMINADO',
}

function getStatusStyle(status: StatusKey): { background: string; color: string } {
  switch (status) {
    case 'hints':
    case 'spy_guess':
      return { background: 'rgba(255,36,66,0.18)', color: '#FF2442' }
    case 'discussion':
      return { background: 'rgba(251,191,36,0.18)', color: '#FBBF24' }
    case 'voting':
      return { background: 'rgba(251,191,36,0.22)', color: '#FBBF24' }
    case 'finished':
      return { background: 'rgba(34,197,94,0.18)', color: '#22c55e' }
    default:
      return { background: 'rgba(255,255,255,0.08)', color: '#5A5A72' }
  }
}

// ─── Room ─────────────────────────────────────────────────────────────────────

export default function Room() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const { user } = useUserStore()

  const { room, messages, members, isLoading, sendMessage, leaveRoom } =
    useRoom(roomId ?? null, user?.id ?? null)
  const { pendingMatch, sendLike, dismissMatch } = useMatch(user?.id ?? null)

  // ── Game state ──────────────────────────────────────────────────────────────
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [startingGame, setStartingGame] = useState(false)
  const [gameError, setGameError] = useState<string | null>(null)
  const gameChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  // ── Timer ───────────────────────────────────────────────────────────────────
  const [countdown, setCountdown] = useState<number | null>(null)

  // ── UI ──────────────────────────────────────────────────────────────────────
  const [text, setText] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const [likesOpen, setLikesOpen] = useState(false)
  const [sendingLikeId, setSendingLikeId] = useState<string | null>(null)
  const [sendingFireId, setSendingFireId] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // ── Fetch + subscribe game ──────────────────────────────────────────────────

  useEffect(() => {
    if (!roomId) return

    const fetchGame = async () => {
      const { data } = await supabase
        .from('games')
        .select('id, state')
        .eq('room_id', roomId)
        .maybeSingle()

      if (data) setGameState(data.state as unknown as GameState)
    }
    fetchGame()

    const channel = supabase
      .channel(`game:${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'games', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as { id?: string; state?: unknown } | null
          if (row?.state) setGameState(row.state as GameState)
        }
      )
      .subscribe()

    gameChannelRef.current = channel
    return () => { channel.unsubscribe() }
  }, [roomId])

  // ── Countdown ───────────────────────────────────────────────────────────────

  useEffect(() => {
    const deadline = gameState?.turn_deadline
    if (!deadline) { setCountdown(null); return }

    const update = () => {
      const secs = Math.max(0, Math.round((new Date(deadline).getTime() - Date.now()) / 1000))
      setCountdown(secs)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [gameState?.turn_deadline])

  // ── Auto-scroll ─────────────────────────────────────────────────────────────

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Close likes panel when match fires ─────────────────────────────────────

  useEffect(() => {
    if (pendingMatch) setLikesOpen(false)
  }, [pendingMatch])

  // ── Computed ─────────────────────────────────────────────────────────────────

  const statusKey: StatusKey = gameState?.status ?? 'none'
  const gameActive = gameState &&
    gameState.status !== 'waiting' &&
    gameState.status !== 'finished'

  const myRole = user ? (gameState?.roles?.[user.id] ?? null) : null
  const isMyTurn =
    !!user &&
    gameState?.status === 'hints' &&
    gameState?.turn_order?.[gameState.current_turn_index] === user.id

  const showWordReveal =
    !!myRole &&
    (gameState?.status === 'hints' || gameState?.status === 'discussion')

  const canStart =
    members.length >= 5 &&
    (!gameState || gameState.status === 'waiting' || gameState.status === 'finished') &&
    !startingGame

  const otherMembers = members.filter(m => m.id !== user?.id)

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleBack = async () => {
    await leaveRoom()
    navigate('/')
  }

  const handleSend = async () => {
    if (!text.trim()) return
    setInputError(null)
    const { error } = await sendMessage(text)
    if (error) {
      if (error === 'rate_limit')
        setInputError('Demasiado rápido, esperá un momento')
      else if (error === 'too_long')
        setInputError('Mensaje demasiado largo (máx 300 caracteres)')
      else if (error === 'no_links')
        setInputError('No se permiten links')
      return
    }
    setText('')
    inputRef.current?.focus()
  }

  const handleStartGame = async () => {
    if (!canStart || !user || !roomId) return
    setStartingGame(true)
    setGameError(null)
    const { error } = await supabase.functions.invoke('game-action', {
      body: { action: 'start_game', roomId, userId: user.id },
    })
    setStartingGame(false)
    if (error) setGameError('No se pudo iniciar el juego. Intentá de nuevo.')
  }

  const handleFire = async (toUser: User) => {
    if (!roomId || !user) return
    setSendingFireId(toUser.id)
    await supabase.from('messages').insert({
      room_id: roomId,
      user_id: user.id,
      content: `🔥 ${user.username} le envió fuego a ${toUser.username}`,
      type: 'gift',
      metadata: {
        gift_type: 'wink',
        recipient_id: toUser.id,
        recipient_username: toUser.username,
      } as Json,
    })
    setSendingFireId(null)
  }

  const handleLike = async (toUser: User) => {
    if (!roomId || !user) return
    setSendingLikeId(toUser.id)
    const result = await sendLike(toUser.id, roomId)
    setSendingLikeId(null)
    if (result.isMatch && result.match) {
      setLikesOpen(false)
      navigate(`/match/${result.match.id}`)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-4xl animate-pulse">🎰</div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden" style={{ background: '#08080E' }}>

      {/* ── Header ── */}
      <div
        className="flex-shrink-0 flex items-center gap-3 px-4 pt-12 pb-3 safe-top"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
      >
        <button
          onClick={handleBack}
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
          style={{ background: 'rgba(255,255,255,0.06)' }}
          aria-label="Volver al lobby"
        >
          <span className="text-base" style={{ color: '#E2E2F0' }}>←</span>
        </button>

        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm truncate" style={{ color: '#E2E2F0' }}>
            {room?.name ?? 'Sala'}
          </p>
          <p className="text-xs mt-0.5" style={{ color: '#5A5A72' }}>
            {members.length} jugador{members.length !== 1 ? 'es' : ''}
          </p>
        </div>

        <div
          className="px-3 py-1 rounded-full flex-shrink-0"
          style={getStatusStyle(statusKey)}
        >
          <span className="text-[10px] font-bold tracking-widest">
            {STATUS_LABELS[statusKey]}
          </span>
        </div>
      </div>

      {/* ── GameBar ── */}
      {gameActive && (
        <div
          className="flex-shrink-0 flex items-center justify-between px-4 py-2"
          style={{
            background: 'rgba(255,255,255,0.03)',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          <span className="text-xs font-semibold" style={{ color: '#5A5A72' }}>
            Ronda {gameState!.round}/{gameState!.max_rounds}
          </span>

          {countdown !== null && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs" style={{ color: '#5A5A72' }}>⏱</span>
              <span
                className="font-display text-xl leading-none tabular-nums"
                style={{
                  color: countdown < 15 ? '#FBBF24' : '#E2E2F0',
                  letterSpacing: '0.04em',
                  textShadow: countdown < 15 ? '0 0 12px rgba(251,191,36,0.5)' : 'none',
                }}
              >
                {countdown}s
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── WordReveal ── */}
      {showWordReveal && (
        <div
          className="flex-shrink-0 mx-4 mt-3 px-4 py-3 rounded-2xl flex items-center justify-between"
          style={{
            background: myRole === 'spy'
              ? 'rgba(255,36,66,0.1)'
              : 'rgba(34,197,94,0.08)',
            border: myRole === 'spy'
              ? '1px solid rgba(255,36,66,0.3)'
              : '1px solid rgba(34,197,94,0.2)',
          }}
        >
          <div>
            <p
              className="text-[10px] font-bold uppercase tracking-widest mb-0.5"
              style={{ color: myRole === 'spy' ? '#FF2442' : '#22c55e' }}
            >
              {myRole === 'spy' ? 'Sos el SPY' : 'Tu palabra'}
            </p>
            <p className="font-bold text-base" style={{ color: '#E2E2F0' }}>
              {myRole === 'spy' ? '🕵️ Tratá de adivinar' : gameState!.word}
            </p>
          </div>
          <span className="text-2xl">{myRole === 'spy' ? '🕵️' : '🔑'}</span>
        </div>
      )}

      {/* ── Players strip ── */}
      <div className="flex-shrink-0 px-4 py-3">
        <div className="flex gap-3 overflow-x-auto pb-1">
          {members.map(member => (
            <PlayerChip
              key={member.id}
              member={member}
              isMe={member.id === user?.id}
              onClick={() => { if (member.id !== user?.id) setLikesOpen(true) }}
            />
          ))}
          {members.length === 0 && (
            <p className="text-xs py-2" style={{ color: '#3A3A52' }}>Sin jugadores aún</p>
          )}
        </div>
      </div>

      {/* ── Chat messages ── */}
      <div className="flex-1 overflow-y-auto px-4 flex flex-col gap-1.5 pb-2">

        {messages.map(msg => (
          <ChatBubble key={msg.id} message={msg} myUserId={user?.id ?? ''} />
        ))}

        {/* Botón iniciar juego */}
        {canStart && (
          <div className="flex justify-center my-3">
            <button
              onClick={handleStartGame}
              disabled={startingGame}
              className="px-6 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 4px 20px rgba(255,36,66,0.35)',
              }}
            >
              {startingGame ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Iniciando...
                </>
              ) : (
                '🎰 Iniciar juego'
              )}
            </button>
          </div>
        )}

        {gameError && (
          <p className="text-xs text-center py-1" style={{ color: '#FF6B6B' }}>
            {gameError}
          </p>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── HintBanner ── */}
      {isMyTurn && (
        <div
          className="flex-shrink-0 mx-4 mb-2 px-4 py-2.5 rounded-xl flex items-center gap-2"
          style={{
            background: 'rgba(251,191,36,0.1)',
            border: '1px solid rgba(251,191,36,0.3)',
          }}
        >
          <span className="text-base">💡</span>
          <p className="text-xs font-semibold" style={{ color: '#FBBF24' }}>
            Es tu turno — escribí una pista sobre tu palabra
          </p>
        </div>
      )}

      {/* ── Input bar ── */}
      <div
        className="flex-shrink-0 px-4 pb-4 pt-2 safe-bottom"
        style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
      >
        {inputError && (
          <p className="text-xs mb-1.5 px-1" style={{ color: '#FF6B6B' }}>{inputError}</p>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLikesOpen(true)}
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
            style={{
              background: 'rgba(255,36,66,0.1)',
              border: '1px solid rgba(255,36,66,0.25)',
            }}
            aria-label="Ver jugadores para dar like"
          >
            <span className="text-xl">❤️</span>
          </button>

          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={e => { setText(e.target.value); setInputError(null) }}
            onKeyDown={e => { if (e.key === 'Enter') handleSend() }}
            placeholder={isMyTurn ? 'Escribí tu pista...' : 'Mensaje...'}
            maxLength={300}
            className="flex-1 px-4 py-3 rounded-xl text-sm font-medium outline-none transition-all"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#E2E2F0',
            }}
            onFocus={e => {
              e.target.style.border = '1px solid rgba(255,36,66,0.4)'
              e.target.style.background = 'rgba(255,36,66,0.03)'
            }}
            onBlur={e => {
              e.target.style.border = '1px solid rgba(255,255,255,0.08)'
              e.target.style.background = 'rgba(255,255,255,0.05)'
            }}
          />

          <button
            onClick={handleSend}
            disabled={!text.trim()}
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
            style={{
              background: text.trim()
                ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                : 'rgba(255,255,255,0.06)',
              boxShadow: text.trim() ? '0 2px 12px rgba(255,36,66,0.3)' : 'none',
            }}
            aria-label="Enviar mensaje"
          >
            <span
              className="text-base font-bold"
              style={{ color: text.trim() ? '#fff' : '#5A5A72' }}
            >
              ↑
            </span>
          </button>
        </div>
      </div>

      {/* ── Likes Panel ── */}
      {likesOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
          onClick={e => { if (e.target === e.currentTarget) setLikesOpen(false) }}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl px-5 pt-5 pb-10 safe-bottom overflow-y-auto"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,255,255,0.08)',
              borderBottom: 'none',
              maxHeight: '70vh',
            }}
          >
            <div
              className="w-10 h-1 rounded-full mx-auto mb-5"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            />

            <h2
              className="font-display text-2xl mb-4 leading-none"
              style={{ color: '#E2E2F0', letterSpacing: '0.04em' }}
            >
              JUGADORES
            </h2>

            {otherMembers.length === 0 ? (
              <p className="text-sm py-4 text-center" style={{ color: '#5A5A72' }}>
                No hay otros jugadores en la sala
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {otherMembers.map(member => (
                  <LikeRow
                    key={member.id}
                    member={member}
                    sendingLike={sendingLikeId === member.id}
                    sendingFire={sendingFireId === member.id}
                    onFire={() => handleFire(member)}
                    onLike={() => handleLike(member)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Match Overlay ── */}
      {pendingMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
        >
          <div
            className="w-full max-w-sm rounded-3xl px-6 py-8 flex flex-col items-center text-center"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,36,66,0.3)',
              boxShadow: '0 0 60px rgba(255,36,66,0.2)',
            }}
          >
            <div className="text-6xl mb-4 animate-bounce">💘</div>
            <h2
              className="font-display text-4xl mb-2 leading-none"
              style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
            >
              ¡MATCH!
            </h2>
            {pendingMatch.other_user && (
              <p className="text-base font-semibold mb-6" style={{ color: '#FF2442' }}>
                Con {pendingMatch.other_user.username}
              </p>
            )}

            <div className="flex flex-col gap-3 w-full">
              <button
                onClick={() => navigate(`/match/${pendingMatch.id}`)}
                className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                  color: '#fff',
                  boxShadow: '0 4px 20px rgba(255,36,66,0.4)',
                }}
              >
                Ver match 💌
              </button>
              <button
                onClick={dismissMatch}
                className="w-full py-3 rounded-2xl font-semibold text-sm transition-all"
                style={{ background: 'rgba(255,255,255,0.05)', color: '#5A5A72' }}
              >
                Más tarde
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── PlayerChip ───────────────────────────────────────────────────────────────

function PlayerChip({
  member,
  isMe,
  onClick,
}: {
  member: User
  isMe: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1 flex-shrink-0 transition-all active:scale-95"
    >
      <div
        className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center"
        style={{
          background: member.avatar_url ? 'transparent' : 'rgba(255,36,66,0.15)',
          border: isMe
            ? '2px solid #FF2442'
            : '2px solid rgba(255,255,255,0.1)',
          boxShadow: isMe ? '0 0 12px rgba(255,36,66,0.35)' : 'none',
        }}
      >
        {member.avatar_url ? (
          <img
            src={member.avatar_url}
            alt={member.username}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-sm font-bold" style={{ color: '#FF2442' }}>
            {member.username.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <span
        className="text-[10px] font-semibold max-w-[44px] truncate"
        style={{ color: isMe ? '#FF2442' : '#8888A0' }}
      >
        {isMe ? 'Vos' : member.username}
      </span>
    </button>
  )
}

// ─── ChatBubble ───────────────────────────────────────────────────────────────

function ChatBubble({ message, myUserId }: { message: Message; myUserId: string }) {
  const isSystem = message.type === 'system' || message.type === 'gift'
  const isOwn = message.user_id === myUserId

  if (isSystem) {
    return (
      <div className="flex justify-center py-0.5">
        <p
          className="text-xs italic text-center max-w-xs leading-relaxed"
          style={{ color: '#5A5A72' }}
        >
          {message.content}
        </p>
      </div>
    )
  }

  return (
    <div className={`flex items-end gap-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      {!isOwn && (
        <div
          className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 mb-0.5"
          style={{
            background: message.user?.avatar_url ? 'transparent' : 'rgba(255,36,66,0.15)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {message.user?.avatar_url ? (
            <img
              src={message.user.avatar_url}
              alt={message.user.username}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[9px] font-bold" style={{ color: '#FF2442' }}>
              {message.user?.username?.charAt(0).toUpperCase() ?? '?'}
            </span>
          )}
        </div>
      )}

      <div className={`flex flex-col gap-0.5 max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {!isOwn && message.user?.username && (
          <span className="text-[10px] font-semibold px-1" style={{ color: '#5A5A72' }}>
            {message.user.username}
          </span>
        )}

        <div
          className="px-3.5 py-2.5 rounded-2xl"
          style={
            isOwn
              ? {
                  background: 'rgba(255,36,66,0.12)',
                  border: '1px solid rgba(255,36,66,0.2)',
                  borderBottomRightRadius: '4px',
                }
              : {
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderBottomLeftRadius: '4px',
                }
          }
        >
          <p className="text-sm leading-relaxed break-words" style={{ color: '#E2E2F0' }}>
            {message.content}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── LikeRow ─────────────────────────────────────────────────────────────────

function LikeRow({
  member,
  sendingLike,
  sendingFire,
  onFire,
  onLike,
}: {
  member: User
  sendingLike: boolean
  sendingFire: boolean
  onFire: () => void
  onLike: () => void
}) {
  const flame = getFlameLevel(member.total_chispas)

  return (
    <div className="flex items-center gap-3">
      <div
        className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0"
        style={{
          background: member.avatar_url ? 'transparent' : 'rgba(255,36,66,0.15)',
          border: '2px solid rgba(255,255,255,0.08)',
        }}
      >
        {member.avatar_url ? (
          <img src={member.avatar_url} alt={member.username} className="w-full h-full object-cover" />
        ) : (
          <span className="text-sm font-bold" style={{ color: '#FF2442' }}>
            {member.username.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm truncate" style={{ color: '#E2E2F0' }}>
          {member.username}
        </p>
        <p className="text-xs" style={{ color: '#5A5A72' }}>
          {flame.icon} {flame.name}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={onFire}
          disabled={sendingFire}
          className="w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90"
          style={{
            background: 'rgba(255,107,43,0.1)',
            border: '1px solid rgba(255,107,43,0.25)',
          }}
          aria-label={`Enviar fuego a ${member.username}`}
        >
          {sendingFire ? (
            <div className="w-4 h-4 rounded-full border-2 border-orange-400/30 border-t-orange-400 animate-spin" />
          ) : (
            <span className="text-lg">🔥</span>
          )}
        </button>

        <button
          onClick={onLike}
          disabled={sendingLike}
          className="w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90"
          style={{
            background: 'rgba(255,36,66,0.1)',
            border: '1px solid rgba(255,36,66,0.25)',
          }}
          aria-label={`Dar like a ${member.username}`}
        >
          {sendingLike ? (
            <div className="w-4 h-4 rounded-full border-2 border-red-400/30 border-t-red-400 animate-spin" />
          ) : (
            <span className="text-lg">❤️</span>
          )}
        </button>
      </div>
    </div>
  )
}
