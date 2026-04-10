import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import { getFlameLevel } from '@/lib/constants'

// ─── Types ───────────────────────────────────────────────────────────────────

type MemberUser = {
  id: string
  username: string
  avatar_url: string | null
}

type RoomMember = {
  user_id: string
  user: MemberUser | null
}

type RoomWithMembers = {
  id: string
  name: string
  game_type: string | null
  is_active: boolean | null
  is_permanent: boolean | null
  max_players: number | null
  mode: string | null
  created_by: string | null
  last_activity: string | null
  created_at: string | null
  room_members: RoomMember[]
}

// ─── Lobby ───────────────────────────────────────────────────────────────────

export default function Lobby() {
  const navigate = useNavigate()
  const { user } = useUserStore()

  const [rooms, setRooms] = useState<RoomWithMembers[]>([])
  const [onlineCount, setOnlineCount] = useState(0)
  const [loading, setLoading] = useState(true)

  // Modal "Crear sala"
  const [modalOpen, setModalOpen] = useState(false)
  const [roomName, setRoomName] = useState('')
  const [gameType, setGameType] = useState<'spy' | 'free_chat'>('spy')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  // ── Data ──────────────────────────────────────────────────────────────────

  const fetchRooms = async () => {
    const { data, error } = await supabase
      .from('rooms')
      .select(`
        *,
        room_members(
          user_id,
          user:users(id, username, avatar_url)
        )
      `)
      .eq('is_active', true)

    if (error) {
      console.error('fetchRooms:', error)
      return
    }

    const typed = (data ?? []) as unknown as RoomWithMembers[]
    // Salas con más gente primero
    const sorted = [...typed].sort(
      (a, b) => b.room_members.length - a.room_members.length
    )
    setRooms(sorted)

    // Conteo de usuarios únicos en sala (proxy de "online")
    const uniqueIds = new Set(sorted.flatMap(r => r.room_members.map(m => m.user_id)))
    setOnlineCount(uniqueIds.size)
  }

  useEffect(() => {
    fetchRooms().finally(() => setLoading(false))

    const channel = supabase
      .channel('lobby:room_members')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members' },
        () => { fetchRooms() }
      )
      .subscribe()

    channelRef.current = channel
    return () => { channel.unsubscribe() }
  }, [])

  // Focus input cuando se abre el modal
  useEffect(() => {
    if (modalOpen) {
      setTimeout(() => nameInputRef.current?.focus(), 100)
    }
  }, [modalOpen])

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleCreateRoom = async () => {
    if (!roomName.trim() || !user || creating) return
    setCreating(true)
    setCreateError(null)

    const { data, error } = await supabase
      .from('rooms')
      .insert({
        name: roomName.trim(),
        game_type: gameType,
        created_by: user.id,
        is_active: true,
        max_players: 8,
      })
      .select()
      .maybeSingle()

    setCreating(false)

    if (error || !data) {
      setCreateError('No se pudo crear la sala. Intentá de nuevo.')
      return
    }

    navigate(`/room/${data.id}`)
  }

  const closeModal = () => {
    if (creating) return
    setModalOpen(false)
    setRoomName('')
    setGameType('spy')
    setCreateError(null)
  }

  // ── Computed ──────────────────────────────────────────────────────────────

  const flameLevel = user ? getFlameLevel(user.total_chispas) : null

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      className="h-full w-full overflow-y-auto flex flex-col"
      style={{ background: '#08080E' }}
    >
      {/* ── Header ── */}
      <div
        className="flex-shrink-0 px-5 pt-12 pb-4 flex items-center justify-between safe-top"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
      >
        {/* Logo */}
        <div>
          <h1
            className="font-display text-3xl leading-none tracking-wide"
            style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
          >
            RULET<span style={{ color: '#FF2442' }}>MATCH</span>
          </h1>

          {/* Badge online */}
          <div className="flex items-center gap-1.5 mt-1">
            <span className="relative flex h-2 w-2">
              <span
                className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                style={{ background: '#22c55e' }}
              />
              <span
                className="relative inline-flex rounded-full h-2 w-2"
                style={{ background: '#22c55e' }}
              />
            </span>
            <span className="text-xs font-medium" style={{ color: '#5A5A72' }}>
              {onlineCount} en sala ahora
            </span>
          </div>
        </div>

        {/* Avatar + nivel */}
        {user && (
          <button
            onClick={() => navigate('/me')}
            className="flex items-center gap-2.5"
          >
            {/* Flame badge */}
            {flameLevel && (
              <div className="flex flex-col items-end">
                <span className="text-lg leading-none">{flameLevel.icon}</span>
                <span className="text-[10px] font-semibold mt-0.5" style={{ color: '#5A5A72' }}>
                  {flameLevel.name}
                </span>
              </div>
            )}

            {/* Avatar */}
            <div
              className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0"
              style={{
                background: user.avatar_url ? 'transparent' : 'rgba(255,36,66,0.15)',
                border: '2px solid rgba(255,36,66,0.35)',
              }}
            >
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-base font-bold" style={{ color: '#FF2442' }}>
                  {user.username.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </button>
        )}
      </div>

      {/* ── Salas ── */}
      <div className="flex-1 px-4 py-4">

        {loading ? (
          <LoadingSkeleton />
        ) : rooms.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-3">
            {rooms.map(room => (
              <RoomCard
                key={room.id}
                room={room}
                onJoin={() => navigate(`/room/${room.id}`)}
              />
            ))}
          </div>
        )}

        {/* Botón crear sala */}
        <button
          onClick={() => setModalOpen(true)}
          className="w-full mt-4 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98]"
          style={{
            background: 'rgba(255,36,66,0.08)',
            border: '1.5px dashed rgba(255,36,66,0.35)',
            color: '#FF2442',
          }}
        >
          <span className="text-xl leading-none">＋</span>
          Crear sala
        </button>

        {/* Safe area bottom */}
        <div className="h-4" />
      </div>

      {/* ── Modal crear sala ── */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl px-6 pt-6 pb-10 safe-bottom"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,255,255,0.08)',
              borderBottom: 'none',
            }}
          >
            {/* Handle */}
            <div
              className="w-10 h-1 rounded-full mx-auto mb-6"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            />

            <h2
              className="font-display text-3xl mb-5 leading-none"
              style={{ color: '#E2E2F0', letterSpacing: '0.04em' }}
            >
              NUEVA SALA
            </h2>

            {/* Nombre */}
            <div className="mb-5">
              <label
                className="block text-xs font-semibold uppercase tracking-widest mb-2"
                style={{ color: '#5A5A72' }}
              >
                Nombre de la sala
              </label>
              <input
                ref={nameInputRef}
                type="text"
                value={roomName}
                onChange={e => setRoomName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleCreateRoom() }}
                placeholder="Ej: Noche porteña 🔥"
                maxLength={40}
                className="w-full px-4 py-3.5 rounded-xl text-sm font-medium outline-none transition-all duration-200"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#E2E2F0',
                }}
                onFocus={e => {
                  e.target.style.border = '1px solid rgba(255,36,66,0.5)'
                  e.target.style.background = 'rgba(255,36,66,0.04)'
                }}
                onBlur={e => {
                  e.target.style.border = '1px solid rgba(255,255,255,0.08)'
                  e.target.style.background = 'rgba(255,255,255,0.05)'
                }}
              />
            </div>

            {/* Tipo de juego */}
            <div className="mb-6">
              <label
                className="block text-xs font-semibold uppercase tracking-widest mb-3"
                style={{ color: '#5A5A72' }}
              >
                Tipo de juego
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'spy' as const,       emoji: '🕵️', label: 'Quién es el Spy' },
                  { value: 'free_chat' as const,  emoji: '💬', label: 'Chat libre' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGameType(opt.value)}
                    className="flex flex-col items-center gap-2 py-4 rounded-xl transition-all duration-200"
                    style={{
                      background: gameType === opt.value
                        ? 'rgba(255,36,66,0.1)'
                        : 'rgba(255,255,255,0.04)',
                      border: gameType === opt.value
                        ? '1.5px solid rgba(255,36,66,0.5)'
                        : '1.5px solid rgba(255,255,255,0.07)',
                      boxShadow: gameType === opt.value
                        ? '0 0 16px rgba(255,36,66,0.12)'
                        : 'none',
                    }}
                  >
                    <span className="text-2xl">{opt.emoji}</span>
                    <span
                      className="text-xs font-semibold text-center leading-tight"
                      style={{ color: gameType === opt.value ? '#FF2442' : '#5A5A72' }}
                    >
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Error */}
            {createError && (
              <div
                className="mb-4 px-4 py-3 rounded-xl text-sm font-medium"
                style={{
                  background: 'rgba(255,36,66,0.1)',
                  border: '1px solid rgba(255,36,66,0.25)',
                  color: '#FF6B6B',
                }}
              >
                {createError}
              </div>
            )}

            {/* Botones */}
            <div className="flex gap-3">
              <button
                onClick={closeModal}
                disabled={creating}
                className="px-5 py-4 rounded-2xl font-semibold text-sm transition-all duration-200"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#5A5A72',
                }}
              >
                Cancelar
              </button>

              <button
                onClick={handleCreateRoom}
                disabled={!roomName.trim() || creating}
                className="flex-1 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98]"
                style={{
                  background: roomName.trim() && !creating
                    ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                    : 'rgba(255,255,255,0.06)',
                  color: roomName.trim() && !creating ? '#fff' : '#5A5A72',
                  boxShadow: roomName.trim() && !creating
                    ? '0 4px 20px rgba(255,36,66,0.35)'
                    : 'none',
                  cursor: roomName.trim() && !creating ? 'pointer' : 'not-allowed',
                }}
              >
                {creating ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Creando...
                  </>
                ) : (
                  'Crear sala 🎰'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── RoomCard ─────────────────────────────────────────────────────────────────

function RoomCard({
  room,
  onJoin,
}: {
  room: RoomWithMembers
  onJoin: () => void
}) {
  const count = room.room_members.length
  const max = room.max_players ?? 8
  const isFull = count >= max
  const hasPlayers = count > 0
  const fillPct = Math.min((count / max) * 100, 100)

  const gameLabel = room.game_type === 'spy' ? '🕵️ Spy' : '💬 Chat libre'

  // Primeros 4 avatares
  const visibleMembers = room.room_members.slice(0, 4)
  const extraCount = Math.max(0, count - 4)

  return (
    <div
      className="w-full rounded-2xl px-4 py-4 transition-all duration-200 active:scale-[0.99]"
      style={{
        background: hasPlayers
          ? 'rgba(255,36,66,0.05)'
          : 'rgba(255,255,255,0.03)',
        border: hasPlayers
          ? '1px solid rgba(255,36,66,0.2)'
          : '1px solid rgba(255,255,255,0.07)',
        boxShadow: hasPlayers
          ? '0 2px 16px rgba(255,36,66,0.08)'
          : 'none',
      }}
    >
      {/* Fila superior */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <p
            className="font-bold text-sm truncate mb-1"
            style={{ color: '#E2E2F0' }}
          >
            {room.name}
          </p>
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-medium px-2 py-0.5 rounded-full"
              style={{
                background: 'rgba(255,255,255,0.06)',
                color: '#8888A0',
              }}
            >
              {gameLabel}
            </span>
            {room.is_permanent && (
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(255,36,66,0.1)',
                  color: '#FF2442',
                }}
              >
                Fija
              </span>
            )}
          </div>
        </div>

        {/* Contador */}
        <div className="flex-shrink-0 text-right">
          <p
            className="font-display text-2xl leading-none"
            style={{ color: hasPlayers ? '#FF2442' : '#5A5A72', letterSpacing: '0.03em' }}
          >
            {count}
            <span className="text-base font-sans font-normal" style={{ color: '#5A5A72' }}>
              /{max}
            </span>
          </p>
        </div>
      </div>

      {/* Avatares + botón */}
      <div className="flex items-center justify-between gap-3">
        {/* Avatares apilados */}
        <div className="flex items-center">
          {hasPlayers ? (
            <>
              <div className="flex -space-x-2">
                {visibleMembers.map((m, i) => (
                  <MemberAvatar key={m.user_id} member={m} zIndex={4 - i} />
                ))}
              </div>
              {extraCount > 0 && (
                <span
                  className="ml-2 text-xs font-semibold"
                  style={{ color: '#5A5A72' }}
                >
                  +{extraCount}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs" style={{ color: '#5A5A72' }}>
              Sin jugadores
            </span>
          )}
        </div>

        {/* Botón unirse */}
        <button
          onClick={onJoin}
          disabled={isFull}
          className="px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all duration-200 active:scale-95 flex-shrink-0"
          style={{
            background: isFull
              ? 'rgba(255,255,255,0.04)'
              : 'linear-gradient(135deg, #FF2442, #FF6B2B)',
            color: isFull ? '#5A5A72' : '#fff',
            boxShadow: isFull ? 'none' : '0 2px 12px rgba(255,36,66,0.3)',
            cursor: isFull ? 'not-allowed' : 'pointer',
          }}
        >
          {isFull ? 'Llena' : 'Unirse →'}
        </button>
      </div>

      {/* Barra de capacidad */}
      <div
        className="mt-3 h-0.5 rounded-full overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.06)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${fillPct}%`,
            background: fillPct >= 80
              ? 'linear-gradient(90deg, #FF2442, #FF6B2B)'
              : fillPct >= 40
              ? 'rgba(255,36,66,0.5)'
              : 'rgba(255,255,255,0.15)',
          }}
        />
      </div>
    </div>
  )
}

// ─── MemberAvatar ─────────────────────────────────────────────────────────────

function MemberAvatar({ member, zIndex }: { member: RoomMember; zIndex: number }) {
  const initial = member.user?.username?.charAt(0).toUpperCase() ?? '?'
  return (
    <div
      className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0"
      style={{
        background: member.user?.avatar_url ? 'transparent' : 'rgba(255,36,66,0.2)',
        border: '1.5px solid #08080E',
        zIndex,
      }}
    >
      {member.user?.avatar_url ? (
        <img
          src={member.user.avatar_url}
          alt={member.user.username}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-[10px] font-bold" style={{ color: '#FF2442' }}>
          {initial}
        </span>
      )}
    </div>
  )
}

// ─── Loading skeleton ────────────────────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map(i => (
        <div
          key={i}
          className="w-full h-28 rounded-2xl animate-pulse"
          style={{ background: 'rgba(255,255,255,0.04)' }}
        />
      ))}
    </div>
  )
}

// ─── Empty state ─────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <span className="text-5xl">🎰</span>
      <p className="font-display text-xl tracking-widest" style={{ color: '#5A5A72' }}>
        SIN SALAS ACTIVAS
      </p>
      <p className="text-sm text-center" style={{ color: '#3A3A52' }}>
        Creá la primera y empezá el juego
      </p>
    </div>
  )
}
