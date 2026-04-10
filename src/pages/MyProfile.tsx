import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import { useAuth } from '@/hooks/useAuth'
import { CHISPAS_PACKS } from '@/lib/constants'
import Avatar from '@/components/ui/Avatar'
import FlameLevel from '@/components/ui/FlameLevel'

type ChispasTx = {
  id: string
  amount: number
  reason: string
  created_at: string | null
}

const REASON_LABELS: Record<string, string> = {
  login_daily:     '📅 Login diario',
  complete_game:   '🎮 Partida completada',
  win_game_normal: '🏆 Ganaste una partida',
  win_game_night:  '🌙 Ganaste modo noche',
  match:           '💘 Match',
  send_fire:       '🔥 Fuego enviado',
  invite_friend:   '👥 Amigo invitado',
  streak_7:        '📆 Racha 7 días',
  streak_30:       '🔥 Racha 30 días',
  purchase:        '💳 Compra',
  gift_sent:       '🎁 Regalo enviado',
}

export default function MyProfile() {
  const navigate = useNavigate()
  const { user, updateUser, setUser } = useUserStore()
  const { signOut } = useAuth()

  const [transactions, setTransactions] = useState<ChispasTx[]>([])
  const [editing, setEditing] = useState(false)
  const [username, setUsername] = useState(user?.username ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [packsModal, setPacksModal] = useState(false)
  const [signOutConfirm, setSignOutConfirm] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('chispas_transactions')
      .select('id, amount, reason, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data) setTransactions(data as ChispasTx[])
      })
  }, [user])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const handleSaveProfile = async () => {
    if (!user || saving) return
    if (username.trim().length < 2) {
      setEditError('El nombre debe tener al menos 2 caracteres')
      return
    }
    setSaving(true)
    setEditError(null)

    let avatar_url = user.avatar_url

    if (avatarFile) {
      const ext = avatarFile.name.split('.').pop() ?? 'jpg'
      const path = `${user.id}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, avatarFile, { upsert: true })

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('avatars')
          .getPublicUrl(path)
        avatar_url = publicUrl
      }
    }

    const { data, error } = await supabase
      .from('users')
      .update({
        username: username.trim(),
        bio: bio.trim() || null,
        avatar_url,
      })
      .eq('id', user.id)
      .select()
      .maybeSingle()

    setSaving(false)

    if (error) {
      if (error.code === '23505') setEditError('Ese nombre ya está en uso')
      else setEditError('No se pudo guardar. Intentá de nuevo.')
      return
    }

    if (data) {
      updateUser({
        username: (data as { username: string }).username,
        bio: (data as { bio: string | null }).bio,
        avatar_url: (data as { avatar_url: string | null }).avatar_url,
      })
    }

    setAvatarFile(null)
    setAvatarPreview(null)
    setEditing(false)
  }

  const handleSignOut = async () => {
    await signOut()
    setUser(null)
    navigate('/splash', { replace: true })
  }

  if (!user) return null

  return (
    <div className="h-full overflow-y-auto pb-20" style={{ background: '#08080E' }}>

      {/* ── Cover / Avatar ── */}
      <div className="relative" style={{ height: 180 }}>
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(135deg, rgba(255,36,66,0.3) 0%, rgba(8,8,14,1) 100%)',
          }}
        />
        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
          <button
            onClick={() => editing && fileInputRef.current?.click()}
            className="relative"
          >
            <div
              className="rounded-full overflow-hidden"
              style={{
                width: 84,
                height: 84,
                border: '3px solid #08080E',
                boxShadow: '0 0 20px rgba(255,36,66,0.3)',
              }}
            >
              {avatarPreview ? (
                <img src={avatarPreview} alt="preview" className="w-full h-full object-cover" />
              ) : (
                <Avatar url={user.avatar_url} username={user.username} size={84} />
              )}
            </div>
            {editing && (
              <div
                className="absolute inset-0 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(0,0,0,0.5)' }}
              >
                <span className="text-lg">📷</span>
              </div>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* ── Info ── */}
      <div className="pt-14 px-5">

        {!editing ? (
          /* Modo vista */
          <div className="flex flex-col items-center text-center mb-6">
            <h2 className="font-bold text-xl mb-0.5" style={{ color: '#E2E2F0' }}>
              {user.username}
            </h2>
            {user.bio && (
              <p className="text-sm max-w-xs leading-relaxed mb-2" style={{ color: '#8888A0' }}>
                {user.bio}
              </p>
            )}
            <FlameLevel totalChispas={user.total_chispas} showName />
            <button
              onClick={() => { setEditing(true); setUsername(user.username); setBio(user.bio ?? '') }}
              className="mt-4 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all active:scale-95"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#E2E2F0',
              }}
            >
              ✏️ Editar perfil
            </button>
          </div>
        ) : (
          /* Modo edición */
          <div className="mb-6 flex flex-col gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: '#5A5A72' }}>
                Nombre
              </label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                maxLength={30}
                className="w-full px-4 py-3 rounded-xl text-sm font-medium outline-none"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#E2E2F0',
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: '#5A5A72' }}>
                Bio
              </label>
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                maxLength={200}
                rows={3}
                className="w-full px-4 py-3 rounded-xl text-sm font-medium outline-none resize-none"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#E2E2F0',
                }}
                placeholder="Contá algo sobre vos..."
              />
            </div>
            {editError && (
              <p className="text-xs" style={{ color: '#FF6B6B' }}>{editError}</p>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setEditing(false); setEditError(null); setAvatarPreview(null) }}
                className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: 'rgba(255,255,255,0.05)', color: '#8888A0' }}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="flex-1 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                  color: '#fff',
                  boxShadow: '0 2px 12px rgba(255,36,66,0.3)',
                }}
              >
                {saving ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                ) : 'Guardar'}
              </button>
            </div>
          </div>
        )}

        {/* ── Chispas ── */}
        <div
          className="px-5 py-4 rounded-2xl mb-4"
          style={{
            background: 'rgba(255,36,66,0.07)',
            border: '1px solid rgba(255,36,66,0.18)',
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: '#FF2442' }}>
                Mis Chispas 🔥
              </p>
              <p className="font-display text-3xl leading-none" style={{ color: '#E2E2F0' }}>
                {user.chispas.toLocaleString()}
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#5A5A72' }}>
                {user.total_chispas.toLocaleString()} total histórico
              </p>
            </div>
            <button
              onClick={() => setPacksModal(true)}
              className="px-4 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 2px 12px rgba(255,36,66,0.3)',
              }}
            >
              Comprar +
            </button>
          </div>

          <FlameLevel totalChispas={user.total_chispas} showBar showName />
        </div>

        {/* ── Transacciones ── */}
        {transactions.length > 0 && (
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#5A5A72' }}>
              Últimas transacciones
            </p>
            <div className="flex flex-col gap-2">
              {transactions.map(tx => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between px-4 py-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >
                  <span className="text-sm" style={{ color: '#8888A0' }}>
                    {REASON_LABELS[tx.reason] ?? tx.reason}
                  </span>
                  <span
                    className="font-bold text-sm"
                    style={{ color: tx.amount > 0 ? '#22c55e' : '#FF6B6B' }}
                  >
                    {tx.amount > 0 ? '+' : ''}{tx.amount} 🔥
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Cerrar sesión ── */}
        <button
          onClick={() => setSignOutConfirm(true)}
          className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-95"
          style={{
            background: 'rgba(255,36,66,0.06)',
            border: '1px solid rgba(255,36,66,0.18)',
            color: '#FF6B6B',
          }}
        >
          Cerrar sesión
        </button>
      </div>

      {/* ── Modal packs chispas ── */}
      {packsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
          onClick={e => { if (e.target === e.currentTarget) setPacksModal(false) }}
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
              PACKS DE CHISPAS
            </h2>
            <p className="text-xs mb-5" style={{ color: '#5A5A72' }}>
              Pagos próximamente disponibles vía PayPal
            </p>
            <div className="flex flex-col gap-3">
              {CHISPAS_PACKS.map(pack => (
                <div
                  key={pack.id}
                  className="flex items-center justify-between px-4 py-4 rounded-2xl"
                  style={{
                    background: ('popular' in pack && pack.popular) ? 'rgba(255,36,66,0.08)' : 'rgba(255,255,255,0.04)',
                    border: ('popular' in pack && pack.popular)
                      ? '1.5px solid rgba(255,36,66,0.35)'
                      : '1px solid rgba(255,255,255,0.07)',
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-base" style={{ color: '#E2E2F0' }}>
                        {pack.chispas.toLocaleString()} 🔥
                      </span>
                      {('popular' in pack && pack.popular) && (
                        <span
                          className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase"
                          style={{ background: 'rgba(255,36,66,0.2)', color: '#FF2442' }}
                        >
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: '#5A5A72' }}>{pack.label}</p>
                  </div>
                  <button
                    className="px-4 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-95"
                    style={{
                      background: ('popular' in pack && pack.popular)
                        ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                        : 'rgba(255,255,255,0.08)',
                      color: ('popular' in pack && pack.popular) ? '#fff' : '#E2E2F0',
                      boxShadow: ('popular' in pack && pack.popular) ? '0 2px 12px rgba(255,36,66,0.3)' : 'none',
                    }}
                  >
                    ${pack.price_usd}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm sign out ── */}
      {signOutConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-8"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
        >
          <div
            className="w-full max-w-xs rounded-3xl px-6 py-7 flex flex-col gap-4"
            style={{
              background: '#111118',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <p className="font-bold text-base text-center" style={{ color: '#E2E2F0' }}>
              ¿Cerrar sesión?
            </p>
            <p className="text-sm text-center" style={{ color: '#5A5A72' }}>
              Vas a tener que volver a iniciar sesión
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setSignOutConfirm(false)}
                className="flex-1 py-3 rounded-2xl font-semibold text-sm"
                style={{ background: 'rgba(255,255,255,0.06)', color: '#8888A0' }}
              >
                Cancelar
              </button>
              <button
                onClick={handleSignOut}
                className="flex-1 py-3 rounded-2xl font-bold text-sm"
                style={{
                  background: 'rgba(255,36,66,0.15)',
                  border: '1px solid rgba(255,36,66,0.3)',
                  color: '#FF6B6B',
                }}
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
