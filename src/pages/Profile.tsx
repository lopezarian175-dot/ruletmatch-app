import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import { GIFT_COSTS, GIFT_EMOJIS, FLAME_LEVELS } from '@/lib/constants'
import Avatar from '@/components/ui/Avatar'
import FlameLevel from '@/components/ui/FlameLevel'
import type { User } from '@/types'
import type { Json } from '@/types/database'

type Stats = { matches: number; gifts: number }

const GENDER_LABELS: Record<string, string> = {
  male: 'Hombre',
  female: 'Mujer',
  other: 'Otro',
}

export default function Profile() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useUserStore()

  const [profile, setProfile] = useState<User | null>(null)
  const [stats, setStats] = useState<Stats>({ matches: 0, gifts: 0 })
  const [loading, setLoading] = useState(true)
  const [giftDrawer, setGiftDrawer] = useState(false)
  const [actionDone, setActionDone] = useState<'fire' | 'like' | null>(null)

  useEffect(() => {
    if (!userId) return

    const load = async () => {
      const [profileRes, matchesRes, giftsRes] = await Promise.all([
        supabase.from('users').select('*').eq('id', userId).maybeSingle(),
        supabase
          .from('matches')
          .select('id', { count: 'exact', head: true })
          .or(`user1_id.eq.${userId},user2_id.eq.${userId}`),
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('type', 'gift')
          .filter('metadata->>recipient_id', 'eq', userId),
      ])

      if (profileRes.data) setProfile(profileRes.data as User)
      setStats({
        matches: matchesRes.count ?? 0,
        gifts: giftsRes.count ?? 0,
      })
      setLoading(false)
    }
    load()
  }, [userId])

  const handleFire = async () => {
    if (!currentUser || !profile || !userId) return
    await supabase.from('messages').insert({
      room_id: null as unknown as string,
      user_id: currentUser.id,
      content: `🔥 ${currentUser.username} le envió fuego a ${profile.username}`,
      type: 'gift',
      metadata: {
        gift_type: 'wink',
        recipient_id: userId,
        recipient_username: profile.username,
      } as Json,
    })
    setActionDone('fire')
    setTimeout(() => setActionDone(null), 2000)
  }

  const handleLike = async () => {
    if (!currentUser || !userId) return
    await supabase.from('likes').upsert({
      from_user_id: currentUser.id,
      to_user_id: userId,
    })
    setActionDone('like')
    setTimeout(() => setActionDone(null), 2000)
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-3xl animate-pulse">👤</div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3" style={{ background: '#08080E' }}>
        <span className="text-5xl">😕</span>
        <p className="text-sm" style={{ color: '#5A5A72' }}>Perfil no encontrado</p>
        <button onClick={() => navigate(-1)} className="text-sm font-semibold" style={{ color: '#FF2442' }}>
          Volver
        </button>
      </div>
    )
  }

  const isOwnProfile = currentUser?.id === userId

  return (
    <div className="h-full overflow-y-auto" style={{ background: '#08080E' }}>

      {/* ── Cover ── */}
      <div className="relative" style={{ height: 200 }}>
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, rgba(255,36,66,0.35) 0%, rgba(255,107,43,0.25) 50%, rgba(8,8,14,1) 100%)`,
          }}
        />
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="absolute top-12 left-4 w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 safe-top"
          style={{ background: 'rgba(0,0,0,0.4)' }}
        >
          <span style={{ color: '#E2E2F0' }}>←</span>
        </button>

        {/* Avatar flotando */}
        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
          <div
            className="rounded-full overflow-hidden"
            style={{
              width: 88,
              height: 88,
              border: '3px solid #08080E',
              boxShadow: '0 0 24px rgba(255,36,66,0.35)',
            }}
          >
            <Avatar url={profile.avatar_url} username={profile.username} size={88} />
          </div>
        </div>
      </div>

      {/* ── Info ── */}
      <div className="pt-14 px-5 pb-6 flex flex-col items-center text-center">
        <h2 className="font-bold text-xl mb-0.5" style={{ color: '#E2E2F0' }}>
          {profile.username}
        </h2>
        <p className="text-sm mb-1" style={{ color: '#8888A0' }}>
          {profile.age} años · {GENDER_LABELS[profile.gender] ?? profile.gender}
        </p>
        <div className="mb-4">
          <FlameLevel totalChispas={profile.total_chispas} showName />
        </div>

        {profile.bio && (
          <p className="text-sm text-center max-w-xs leading-relaxed mb-5" style={{ color: '#8888A0' }}>
            {profile.bio}
          </p>
        )}

        {/* Botones de acción — solo si no es propio */}
        {!isOwnProfile && (
          <div className="flex gap-3 mb-6">
            <button
              onClick={handleFire}
              className="flex flex-col items-center gap-1.5 px-5 py-3 rounded-2xl transition-all active:scale-95"
              style={{
                background: actionDone === 'fire' ? 'rgba(255,107,43,0.2)' : 'rgba(255,107,43,0.08)',
                border: '1px solid rgba(255,107,43,0.25)',
              }}
            >
              <span className="text-xl">{actionDone === 'fire' ? '✅' : '🔥'}</span>
              <span className="text-[10px] font-semibold" style={{ color: '#FF6B2B' }}>Fuego</span>
            </button>

            <button
              onClick={handleLike}
              className="flex flex-col items-center gap-1.5 px-5 py-3 rounded-2xl transition-all active:scale-95"
              style={{
                background: actionDone === 'like' ? 'rgba(255,36,66,0.2)' : 'rgba(255,36,66,0.08)',
                border: '1px solid rgba(255,36,66,0.25)',
              }}
            >
              <span className="text-xl">{actionDone === 'like' ? '✅' : '❤️'}</span>
              <span className="text-[10px] font-semibold" style={{ color: '#FF2442' }}>Like</span>
            </button>

            <button
              onClick={() => setGiftDrawer(true)}
              className="flex flex-col items-center gap-1.5 px-5 py-3 rounded-2xl transition-all active:scale-95"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <span className="text-xl">🎁</span>
              <span className="text-[10px] font-semibold" style={{ color: '#8888A0' }}>Regalo</span>
            </button>
          </div>
        )}

        {/* Stats */}
        <div
          className="w-full grid grid-cols-2 gap-3 mb-5"
          style={{ maxWidth: 320 }}
        >
          {[
            { label: 'Matches', value: stats.matches, icon: '💘' },
            { label: 'Regalos recibidos', value: stats.gifts, icon: '🎁' },
          ].map(s => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1 py-4 rounded-2xl"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
            >
              <span className="text-2xl">{s.icon}</span>
              <span className="font-display text-2xl leading-none" style={{ color: '#E2E2F0' }}>
                {s.value}
              </span>
              <span className="text-[10px] font-medium" style={{ color: '#5A5A72' }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>

        {/* Flame level card */}
        <div
          className="w-full px-5 py-4 rounded-2xl mb-5"
          style={{
            background: 'rgba(255,36,66,0.06)',
            border: '1px solid rgba(255,36,66,0.15)',
            maxWidth: 320,
          }}
        >
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#FF2442' }}>
            Nivel de Llama
          </p>
          <FlameLevel totalChispas={profile.total_chispas} showBar showName />
        </div>

        {/* Badges */}
        <div className="w-full" style={{ maxWidth: 320 }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-3 text-left" style={{ color: '#5A5A72' }}>
            Badges
          </p>
          <div className="flex flex-wrap gap-2">
            {FLAME_LEVELS.filter(l => profile.total_chispas >= l.min).map(l => (
              <div
                key={l.level}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <span className="text-sm">{l.icon}</span>
                <span className="text-xs font-semibold" style={{ color: '#8888A0' }}>
                  {l.name}
                </span>
              </div>
            ))}
            {stats.matches > 0 && (
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
                style={{
                  background: 'rgba(255,36,66,0.08)',
                  border: '1px solid rgba(255,36,66,0.2)',
                }}
              >
                <span className="text-sm">💘</span>
                <span className="text-xs font-semibold" style={{ color: '#FF2442' }}>
                  {stats.matches}× match
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Gift Drawer ── */}
      {giftDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
          onClick={e => { if (e.target === e.currentTarget) setGiftDrawer(false) }}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl px-5 pt-5 pb-10 safe-bottom"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,255,255,0.08)',
              borderBottom: 'none',
            }}
          >
            <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ background: 'rgba(255,255,255,0.12)' }} />
            <h2 className="font-display text-2xl mb-1 leading-none" style={{ color: '#E2E2F0', letterSpacing: '0.04em' }}>
              REGALOS
            </h2>
            <p className="text-xs mb-5" style={{ color: '#5A5A72' }}>
              Pronto disponible con chispas 🔥
            </p>

            <div className="grid grid-cols-4 gap-3">
              {(Object.keys(GIFT_COSTS) as Array<keyof typeof GIFT_COSTS>).map(gift => (
                <button
                  key={gift}
                  className="flex flex-col items-center gap-1.5 py-3 rounded-xl transition-all active:scale-95"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    opacity: GIFT_COSTS[gift] > 0 ? 0.7 : 1,
                  }}
                >
                  <span className="text-2xl">{GIFT_EMOJIS[gift]}</span>
                  <span className="text-[10px] font-bold" style={{ color: GIFT_COSTS[gift] === 0 ? '#22c55e' : '#8888A0' }}>
                    {GIFT_COSTS[gift] === 0 ? 'Gratis' : `${GIFT_COSTS[gift]} 🔥`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
