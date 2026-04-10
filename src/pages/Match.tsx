import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { vibrateMatch } from '@/lib/native'
import { useUserStore } from '@/stores/userStore'
import Avatar from '@/components/ui/Avatar'
import type { User } from '@/types'

// ─── Confetti ─────────────────────────────────────────────────────────────────

const PARTICLES = [
  { emoji: '🎉', left: 8,  delay: 0.0, dur: 3.2 },
  { emoji: '✨', left: 18, delay: 0.4, dur: 2.8 },
  { emoji: '🔥', left: 30, delay: 0.8, dur: 3.5 },
  { emoji: '💫', left: 42, delay: 0.2, dur: 3.0 },
  { emoji: '🎊', left: 55, delay: 0.6, dur: 2.6 },
  { emoji: '✨', left: 65, delay: 1.0, dur: 3.3 },
  { emoji: '💘', left: 75, delay: 0.3, dur: 2.9 },
  { emoji: '🎉', left: 85, delay: 0.7, dur: 3.1 },
  { emoji: '💫', left: 92, delay: 0.1, dur: 2.7 },
  { emoji: '🔥', left: 12, delay: 1.2, dur: 3.4 },
  { emoji: '✨', left: 48, delay: 0.9, dur: 2.5 },
  { emoji: '🎊', left: 70, delay: 0.5, dur: 3.6 },
]

function Confetti() {
  return (
    <>
      <style>{`
        @keyframes c-fall {
          0%   { transform: translateY(-60px) rotate(0deg);   opacity: 1; }
          80%  { opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
        @keyframes c-pulse {
          0%, 100% { opacity: 0.55; }
          50%       { opacity: 1; }
        }
        @keyframes c-beat {
          0%, 100% { transform: scale(1); }
          14%       { transform: scale(1.18); }
          28%       { transform: scale(1); }
          42%       { transform: scale(1.12); }
          70%       { transform: scale(1); }
        }
      `}</style>
      <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 1 }}>
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="absolute text-2xl select-none"
            style={{
              left: `${p.left}%`,
              top: '-60px',
              animation: `c-fall ${p.dur}s ${p.delay}s linear infinite`,
            }}
          >
            {p.emoji}
          </span>
        ))}
      </div>
    </>
  )
}

// ─── MatchScreen ──────────────────────────────────────────────────────────────

type MatchRow = {
  id: string
  user1_id: string | null
  user2_id: string | null
  created_at: string | null
  user1: User | null
  user2: User | null
}

export default function MatchScreen() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const { user } = useUserStore()

  const [matchRow, setMatchRow] = useState<MatchRow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    vibrateMatch()
    if (!matchId) { setLoading(false); return }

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
      .maybeSingle()
      .then(({ data }) => {
        if (data) setMatchRow(data as unknown as MatchRow)
        setLoading(false)
      })
  }, [matchId])

  const otherUser: User | null = matchRow
    ? (matchRow.user1_id === user?.id ? matchRow.user2 : matchRow.user1)
    : null

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-4xl animate-pulse">💘</div>
      </div>
    )
  }

  return (
    <div
      className="h-full flex flex-col items-center justify-center px-6 overflow-hidden relative"
      style={{ background: '#08080E' }}
    >
      {/* Radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 50% 65%, rgba(255,36,66,0.2) 0%, transparent 70%)',
          animation: 'c-pulse 2.2s ease-in-out infinite',
        }}
      />

      <Confetti />

      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-sm">
        {/* Badge */}
        <div
          className="px-4 py-1.5 rounded-full mb-5"
          style={{
            background: 'rgba(255,36,66,0.1)',
            border: '1px solid rgba(255,36,66,0.3)',
          }}
        >
          <span className="text-xs font-bold tracking-widest" style={{ color: '#FF2442' }}>
            ✨ Match mutuo
          </span>
        </div>

        {/* Avatares con corazón */}
        <div className="flex items-center gap-4 mb-7">
          {user && <Avatar url={user.avatar_url} username={user.username} size={76} />}

          <span
            className="text-4xl leading-none"
            style={{ animation: 'c-beat 1.5s ease-in-out infinite' }}
          >
            💘
          </span>

          {otherUser ? (
            <Avatar url={otherUser.avatar_url} username={otherUser.username} size={76} />
          ) : (
            <div
              className="rounded-full flex items-center justify-center"
              style={{ width: 76, height: 76, background: 'rgba(255,255,255,0.06)' }}
            >
              <span className="text-2xl">?</span>
            </div>
          )}
        </div>

        {/* Título */}
        <h1
          className="font-display text-5xl leading-none mb-2"
          style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
        >
          ¡ES UN MATCH!
        </h1>
        <p className="text-sm mb-8" style={{ color: '#FF2442', fontWeight: 600 }}>
          {otherUser
            ? `Vos y ${otherUser.username} se gustaron 🔥`
            : 'Tienen gustos en común 🔥'}
        </p>

        {/* Botones */}
        <div className="flex flex-col gap-3 w-full">
          <button
            onClick={() => navigate(`/chat/${matchId}`)}
            className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            style={{
              background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
              color: '#fff',
              boxShadow: '0 4px 24px rgba(255,36,66,0.4)',
            }}
          >
            💬 Abrir chat privado
          </button>

          <button
            onClick={() => navigate('/', { replace: true })}
            className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-[0.98]"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#8888A0',
            }}
          >
            Seguir jugando 🎰
          </button>
        </div>
      </div>
    </div>
  )
}
