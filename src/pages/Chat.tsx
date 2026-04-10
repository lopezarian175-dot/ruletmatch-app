import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import Avatar from '@/components/ui/Avatar'
import type { User } from '@/types'

type PrivateMessage = {
  id: string
  match_id: string | null
  sender_id: string | null
  content: string
  read_at: string | null
  created_at: string | null
}

type MatchRow = {
  id: string
  user1_id: string | null
  user2_id: string | null
  created_at: string | null
  user1: User | null
  user2: User | null
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function Chat() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const { user } = useUserStore()

  const [matchRow, setMatchRow] = useState<MatchRow | null>(null)
  const [messages, setMessages] = useState<PrivateMessage[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  // ── Load ───────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!matchId || !user) return

    const load = async () => {
      const [matchRes, msgsRes] = await Promise.all([
        supabase
          .from('matches')
          .select(`
            *,
            user1:users!matches_user1_id_fkey(
              id, username, avatar_url, total_chispas, age, gender, looking_for,
              bio, plan, chispas, streak_days, last_login_date, banned, ban_until,
              reports_count, tos_accepted_at, paywall_likes_unlocked, ban_reason, created_at
            ),
            user2:users!matches_user2_id_fkey(
              id, username, avatar_url, total_chispas, age, gender, looking_for,
              bio, plan, chispas, streak_days, last_login_date, banned, ban_until,
              reports_count, tos_accepted_at, paywall_likes_unlocked, ban_reason, created_at
            )
          `)
          .eq('id', matchId)
          .maybeSingle(),
        supabase
          .from('private_messages')
          .select('*')
          .eq('match_id', matchId)
          .order('created_at', { ascending: true }),
      ])

      if (matchRes.data) setMatchRow(matchRes.data as unknown as MatchRow)
      if (msgsRes.data) setMessages(msgsRes.data as PrivateMessage[])

      // Marcar como leídos los mensajes ajenos
      await supabase
        .from('private_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('match_id', matchId)
        .neq('sender_id', user.id)
        .is('read_at', null)

      setLoading(false)
    }
    load()

    // Realtime
    const channel = supabase
      .channel(`chat:${matchId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'private_messages',
          filter: `match_id=eq.${matchId}`,
        },
        async (payload) => {
          const msg = payload.new as PrivateMessage
          setMessages(prev => {
            if (prev.find(m => m.id === msg.id)) return prev
            return [...prev, msg]
          })
          // Marcar como leído si es del otro
          if (msg.sender_id !== user.id) {
            await supabase
              .from('private_messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', msg.id)
          }
        }
      )
      .subscribe()

    channelRef.current = channel
    return () => { channel.unsubscribe() }
  }, [matchId, user])

  // ── Auto-scroll ─────────────────────────────────────────────────────────────

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Send ────────────────────────────────────────────────────────────────────

  const handleSend = async () => {
    if (!text.trim() || !matchId || !user || sending) return
    const content = text.trim().slice(0, 1000)
    setText('')
    setSending(true)

    await supabase.from('private_messages').insert({
      match_id: matchId,
      sender_id: user.id,
      content,
    })
    setSending(false)
    inputRef.current?.focus()
  }

  // ── Computed ────────────────────────────────────────────────────────────────

  const otherUser: User | null = matchRow
    ? (matchRow.user1_id === user?.id ? matchRow.user2 : matchRow.user1)
    : null

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-3xl animate-pulse">💬</div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden" style={{ background: '#08080E' }}>

      {/* ── Header ── */}
      <div
        className="flex-shrink-0 flex items-center gap-3 px-4 pt-12 pb-3 safe-top"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
      >
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
          style={{ background: 'rgba(255,255,255,0.06)' }}
        >
          <span style={{ color: '#E2E2F0' }}>←</span>
        </button>

        {otherUser && (
          <>
            <button
              onClick={() => navigate(`/profile/${otherUser.id}`)}
              className="flex-shrink-0"
            >
              <Avatar url={otherUser.avatar_url} username={otherUser.username} size={38} />
            </button>

            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate" style={{ color: '#E2E2F0' }}>
                {otherUser.username}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: '#22c55e' }}
                />
                <span className="text-[11px] font-medium" style={{ color: '#22c55e' }}>
                  Online
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── Match banner ── */}
      {matchRow?.created_at && (
        <div
          className="flex-shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-xl flex items-center gap-2"
          style={{
            background: 'rgba(255,36,66,0.07)',
            border: '1px solid rgba(255,36,66,0.18)',
          }}
        >
          <span className="text-base">💘</span>
          <p className="text-xs" style={{ color: '#8888A0' }}>
            Matchearon el {formatDate(matchRow.created_at)}
          </p>
        </div>
      )}

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 flex flex-col gap-2 pb-2">
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center py-10 gap-2">
            <span className="text-4xl">💬</span>
            <p className="text-sm" style={{ color: '#5A5A72' }}>
              Nadie escribió aún. ¡Rompé el hielo!
            </p>
          </div>
        )}

        {messages.map(msg => {
          const isOwn = msg.sender_id === user?.id
          return (
            <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
              <div
                className="max-w-[75%] px-3.5 py-2.5 rounded-2xl"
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
                  {msg.content}
                </p>
                <p
                  className="text-[10px] mt-1"
                  style={{ color: 'rgba(255,255,255,0.25)', textAlign: isOwn ? 'right' : 'left' }}
                >
                  {formatTime(msg.created_at)}
                  {isOwn && msg.read_at && ' ✓✓'}
                </p>
              </div>
            </div>
          )
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* ── Input ── */}
      <div
        className="flex-shrink-0 flex items-center gap-2 px-4 pb-4 pt-2 safe-bottom"
        style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSend() }}
          placeholder="Escribí algo..."
          maxLength={1000}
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
          disabled={!text.trim() || sending}
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
          style={{
            background: text.trim() && !sending
              ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
              : 'rgba(255,255,255,0.06)',
            boxShadow: text.trim() ? '0 2px 12px rgba(255,36,66,0.3)' : 'none',
          }}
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
  )
}
