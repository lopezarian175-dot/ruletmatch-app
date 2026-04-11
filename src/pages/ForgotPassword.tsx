import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    if (!email) {
      setError('El email es requerido')
      setLoading(false)
      return
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-callback`,
      })

      if (error) {
        console.error('Error en reset password:', error)
        setError('No pudimos enviar el email de recuperación. Intenta de nuevo.')
        return
      }

      setMessage('✅ Email de recuperación enviado!')
      console.log('📧 Email enviado a:', email)

      // Redirigir después de 3 segundos
      setTimeout(() => {
        navigate('/signin', { replace: true })
      }, 3000)

    } catch (err) {
      console.error('❌ Exception:', err)
      setError('Error inesperado. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark p-4">
      <div className="w-full max-w-md">
        <div className="bg-brand-darkest rounded-2xl p-8 border border-brand-glow">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🎰</div>
            <h1 className="text-2xl font-bold text-brand-primary">RuletMatch</h1>
            <p className="text-brand-muted text-sm mt-2">Recuperar contraseña</p>
          </div>

          {/* Form */}
          <form onSubmit={handleResetPassword} className="space-y-6">
            {error && (
              <div className="bg-red-500/20 border border-red-500 rounded-lg p-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {message && (
              <div className="bg-green-500/20 border border-green-500 rounded-lg p-4">
                <p className="text-green-400 text-sm">{message}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-brand-primary mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-brand-dark border border-brand-glow rounded-lg text-white placeholder-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-primary"
                placeholder="tu@email.com"
                required
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-brand-primary text-white rounded-lg font-medium hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-r-2 border-t-2 border-white"></div>
                  <span className="ml-2">Enviando...</span>
                </span>
              ) : (
                'Enviar email de recuperación'
              )}
            </button>
          </form>

          {/* Links */}
          <div className="mt-6 text-center">
            <p className="text-brand-muted text-sm">
              <button
                onClick={() => navigate('/signin')}
                className="text-brand-primary hover:underline font-medium"
              >
                ← Volver a inicio de sesión
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
