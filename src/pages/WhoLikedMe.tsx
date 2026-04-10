import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import { getFlameLevel } from '@/lib/constants'
import Avatar from '@/components/ui/Avatar'
import type { User } from '@/types'

type LikerProfile = Pick<User, 'id' | 'username' | 'avatar_url' | 'total_chispas'>

export default function WhoLikedMe() {
  const navigate = useNavigate()
  const { user, hasPaywall, setHasPaywall } = useUserStore()

  const [likers, setLikers] = useState<LikerProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [paywallModal, setPaywallModal] = useState(false)

  useEffect(() => {
    if (!user) return

    supabase
      .from('likes')
      .select('from_user_id, users!likes_from_user_id_fkey(id, username, avatar_url, total_chispas)')
      .eq('to_user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          const profiles = data
            .map((row: unknown) => {
              const r = row as { users: LikerProfile | null }
              return r.users
            })
            .filter((u): u is LikerProfile => u !== null)
          setLikers(profiles)
        }
        setLoading(false)
      })
  }, [user])

  const handleUnlock = () => {
    // Testing: unlock sin pago
    setHasPaywall(true)
    setPaywallModal(false)
  }

  const unlocked = hasPaywall

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-3xl animate-pulse">❤️</div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto pb-20" style={{ background: '#08080E' }}>

      {/* Header */}
      <div className="px-5 pt-12 pb-4 safe-top">
        <h1
          className="font-display text-4xl leading-none mb-1"
          style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
        >
          TE GUSTARON
        </h1>
        <p className="text-sm" style={{ color: '#5A5A72' }}>
          {likers.length} {likers.length === 1 ? 'persona te dio like' : 'personas te dieron like'}
        </p>
      </div>

      {/* Paywall banner si bloqueado */}
      {!unlocked && likers.length > 0 && (
        <div
          className="mx-4 mb-4 px-4 py-4 rounded-2xl flex items-center justify-between gap-3"
          style={{
            background: 'rgba(255,36,66,0.08)',
            border: '1.5px solid rgba(255,36,66,0.25)',
          }}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔒</span>
            <div>
              <p className="font-bold text-sm" style={{ color: '#E2E2F0' }}>
                Desbloqueá quién te gustó
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#8888A0' }}>
                Ver todos los perfiles · $2.99 único pago
              </p>
            </div>
          </div>
          <button
            onClick={() => setPaywallModal(true)}
            className="px-4 py-2.5 rounded-xl font-bold text-sm flex-shrink-0 transition-all active:scale-95"
            style={{
              background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
              color: '#fff',
              boxShadow: '0 2px 12px rgba(255,36,66,0.3)',
            }}
          >
            Desbloquear
          </button>
        </div>
      )}

      {/* Lista */}
      <div className="px-4 flex flex-col gap-3">
        {likers.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <span className="text-5xl">💔</span>
            <p className="font-display text-xl tracking-widest" style={{ color: '#5A5A72' }}>
              AÚN NADIE
            </p>
            <p className="text-sm text-center" style={{ color: '#3A3A52' }}>
              Unite a salas y jugá para que te vean
            </p>
            <button
              onClick={() => navigate('/')}
              className="mt-2 px-6 py-3 rounded-2xl font-bold text-sm transition-all active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 4px 16px rgba(255,36,66,0.3)',
              }}
            >
              Ir a salas 🎰
            </button>
          </div>
        ) : (
          likers.map((liker, i) => {
            const flame = getFlameLevel(liker.total_chispas)
            const blurred = !unlocked && i >= 3

            return (
              <div
                key={liker.id}
                className="flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  filter: blurred ? 'blur(6px)' : 'none',
                  pointerEvents: blurred ? 'none' : 'auto',
                  userSelect: blurred ? 'none' : 'auto',
                }}
              >
                <Avatar
                  url={blurred ? null : liker.avatar_url}
                  username={blurred ? '???' : liker.username}
                  size={48}
                />

                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate" style={{ color: '#E2E2F0' }}>
                    {blurred ? '••••••••' : liker.username}
                  </p>
                  <p className="text-xs" style={{ color: '#5A5A72' }}>
                    {blurred ? '🔒 Desbloqueá para ver' : `${flame.icon} ${flame.name}`}
                  </p>
                </div>

                {!blurred && (
                  <button
                    onClick={() => navigate(`/profile/${liker.id}`)}
                    className="px-3.5 py-2 rounded-xl font-bold text-xs transition-all active:scale-95 flex-shrink-0"
                    style={{
                      background: 'rgba(255,36,66,0.1)',
                      border: '1px solid rgba(255,36,66,0.25)',
                      color: '#FF2442',
                    }}
                  >
                    Ver perfil
                  </button>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Modal paywall */}
      {paywallModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
          onClick={e => { if (e.target === e.currentTarget) setPaywallModal(false) }}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl px-6 pt-6 pb-10 safe-bottom flex flex-col items-center text-center"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,255,255,0.08)',
              borderBottom: 'none',
            }}
          >
            <div className="w-10 h-1 rounded-full mx-auto mb-6" style={{ background: 'rgba(255,255,255,0.12)' }} />

            <span className="text-5xl mb-4">🔒</span>
            <h2
              className="font-display text-3xl leading-none mb-2"
              style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
            >
              DESBLOQUEÁ
            </h2>
            <p className="text-sm mb-2" style={{ color: '#8888A0' }}>
              Descubrí quién te dio like y conectá directamente
            </p>
            <p
              className="font-display text-4xl mb-6 leading-none"
              style={{ color: '#FF2442', letterSpacing: '0.04em' }}
            >
              $2.99
            </p>
            <p className="text-xs mb-6" style={{ color: '#5A5A72' }}>
              Un solo pago · Acceso permanente · No es suscripción
            </p>

            <button
              onClick={handleUnlock}
              className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 4px 20px rgba(255,36,66,0.4)',
              }}
            >
              🔓 Desbloquear ahora
            </button>
            <button
              onClick={() => setPaywallModal(false)}
              className="w-full mt-3 py-3 rounded-2xl font-semibold text-sm"
              style={{ color: '#5A5A72' }}
            >
              Más tarde
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
