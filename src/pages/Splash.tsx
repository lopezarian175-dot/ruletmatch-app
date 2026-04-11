import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

type SplashStep = 'hero' | 'auth' | 'sent'

export default function Splash() {
  const navigate = useNavigate()
  const { isAuthenticated, hasProfile, isLoading, signInWithEmail } = useAuth()

  const [step, setStep] = useState<SplashStep>('hero')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  // Si ya tiene sesión → redirigir
  useEffect(() => {
    if (isLoading) return
    if (isAuthenticated && hasProfile) navigate('/', { replace: true })
    else if (isAuthenticated && !hasProfile) navigate('/onboarding', { replace: true })
  }, [isAuthenticated, hasProfile, isLoading])

  const handleSendLink = async () => {
    const trimmed = email.trim().toLowerCase()
    if (!trimmed || !trimmed.includes('@')) {
      setSendError('Ingresá un email válido')
      return
    }
    setSending(true)
    setSendError(null)

    const { error } = await signInWithEmail(trimmed)
    setSending(false)

    if (error) {
      setSendError('No se pudo enviar el link. Intentá de nuevo.')
      return
    }

    setStep('sent')
  }

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#08080E' }}>
        <div className="text-6xl" style={{ animation: 'splash-spin 4s linear infinite' }}>
          🎰
        </div>
        <style>{`@keyframes splash-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <div
      className="h-full flex flex-col items-center justify-between px-6 py-12 safe-top safe-bottom overflow-hidden"
      style={{ background: '#08080E' }}
    >
      {/* Radial glow fondo */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 60% 40% at 50% 70%, rgba(255,36,66,0.12) 0%, transparent 70%)',
        }}
      />

      {/* ── Hero ── */}
      <div className="flex-1 flex flex-col items-center justify-center gap-5 relative z-10">
        <div
          className="text-7xl select-none"
          style={{ animation: 'splash-float 3s ease-in-out infinite' }}
        >
          🎰
        </div>
        <style>{`
          @keyframes splash-float {
            0%, 100% { transform: translateY(0px); }
            50%       { transform: translateY(-10px); }
          }
        `}</style>

        <div className="text-center">
          <h1
            className="font-display text-6xl leading-none mb-2"
            style={{
              background: 'linear-gradient(135deg, #fff 30%, #FF2442 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              letterSpacing: '0.05em',
            }}
          >
            RULETMATCH
          </h1>
          <p className="text-sm font-medium tracking-widest uppercase" style={{ color: '#5A5A72' }}>
            Jugá · Conectá · Matcheá
          </p>
        </div>
      </div>

      {/* ── Botones ── */}
      <div className="w-full max-w-sm relative z-10">
        {step === 'hero' && (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => setStep('auth')}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 4px 24px rgba(255,36,66,0.4)',
              }}
            >
              Crear cuenta nueva
            </button>
            <button
              onClick={() => setStep('auth')}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #FF6B2B, #FF2442)',
                color: '#fff',
                boxShadow: '0 4px 24px rgba(255,36,66,0.4)',
              }}
            >
              Ingresar con cuenta existente
            </button>
          </div>
        )}
      </div>

      {/* ── Formulario ── */}
      <div className="w-full max-w-sm relative z-10">
        {step === 'auth' && (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => navigate('/signup')}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
                color: '#fff',
                boxShadow: '0 4px 24px rgba(255,36,66,0.4)',
              }}
            >
              Crear cuenta nueva
            </button>
            <button
              onClick={() => navigate('/signin')}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #FF6B2B, #FF2442)',
                color: '#fff',
                boxShadow: '0 4px 24px rgba(255,36,66,0.4)',
              }}
            >
              Ingresar con cuenta existente
            </button>
          </div>
        )}

        {step === 'email' && (
          <div className="flex flex-col gap-3">
            <div>
              <label
                className="block text-xs font-semibold uppercase tracking-widest mb-2"
                style={{ color: '#5A5A72' }}
              >
                Tu email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setSendError(null) }}
                onKeyDown={e => { if (e.key === 'Enter') handleSendLink() }}
                placeholder="vos@email.com"
                autoFocus
                className="w-full px-4 py-3.5 rounded-xl text-sm font-medium outline-none transition-all"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#E2E2F0',
                }}
                onFocus={e => {
                  e.target.style.border = '1px solid rgba(255,36,66,0.5)'
                  e.target.style.background = 'rgba(255,36,66,0.04)'
                }}
                onBlur={e => {
                  e.target.style.border = '1px solid rgba(255,255,255,0.1)'
                  e.target.style.background = 'rgba(255,255,255,0.05)'
                }}
              />
              {sendError && (
                <p className="text-xs mt-1.5" style={{ color: '#FF6B6B' }}>{sendError}</p>
              )}
            </div>

            <button
              onClick={handleSendLink}
              disabled={sending || !email.trim()}
              className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              style={{
                background: email.trim() && !sending
                  ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                  : 'rgba(255,255,255,0.06)',
                color: email.trim() && !sending ? '#fff' : '#5A5A72',
                boxShadow: email.trim() && !sending ? '0 4px 20px rgba(255,36,66,0.35)' : 'none',
                cursor: email.trim() && !sending ? 'pointer' : 'not-allowed',
              }}
            >
              {sending ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Enviando...
                </>
              ) : (
                'Enviar magic link ✉️'
              )}
            </button>

            <button
              onClick={() => { setStep('hero'); setSendError(null) }}
              className="text-sm font-medium text-center"
              style={{ color: '#5A5A72' }}
            >
              ← Volver
            </button>
          </div>
        )}

        {step === 'sent' && (
          <div
            className="flex flex-col items-center text-center px-4 py-6 rounded-2xl gap-4"
            style={{
              background: 'rgba(34,197,94,0.08)',
              border: '1px solid rgba(34,197,94,0.25)',
            }}
          >
            <span className="text-4xl">📬</span>
            <div>
              <p className="font-bold text-base mb-1" style={{ color: '#E2E2F0' }}>
                Revisá tu email
              </p>
              <p className="text-sm" style={{ color: '#8888A0' }}>
                Te enviamos un link a <strong style={{ color: '#E2E2F0' }}>{email}</strong>
              </p>
              <p className="text-xs mt-2" style={{ color: '#5A5A72' }}>
                Tocá el link del email para ingresar
              </p>
            </div>
            <button
              onClick={() => { setStep('email'); setEmail('') }}
              className="text-xs font-medium"
              style={{ color: '#FF2442' }}
            >
              Cambiar email
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
