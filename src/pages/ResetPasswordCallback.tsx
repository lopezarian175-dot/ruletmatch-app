import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function ResetPasswordCallback() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const handleReset = async () => {
      try {
        const token = searchParams.get('token')
        
        if (!token) {
          setError('Token inválido o faltante')
          setLoading(false)
          return
        }

        // Exchange token por nueva sesión
        const { data, error } = await supabase.auth.exchangeCodeForSession(token)

        if (error) {
          console.error('Error exchanging token:', error)
          setError('Token inválido o expirado')
          setLoading(false)
          return
        }

        if (data.session) {
          setMessage('✅ Contraseña restablecida exitosamente!')
          console.log('✅ Password reset exitoso para:', data.session.user.email)

          // Redirigir después de 2 segundos
          setTimeout(() => {
            navigate('/signin', { replace: true })
          }, 2000)
        }

      } catch (err) {
        console.error('Exception:', err)
        setError('Error procesando el reset. Intenta de nuevo.')
        setLoading(false)
      }
    }

    handleReset()
  }, [searchParams, navigate])

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark p-4">
      <div className="w-full max-w-md">
        <div className="bg-brand-darkest rounded-2xl p-8 border border-brand-glow">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="text-6xl mb-4 animate-pulse">🎰</div>
            <h1 className="text-2xl font-bold text-brand-primary">RuletMatch</h1>
            <p className="text-brand-muted text-sm mt-2">Restableciendo contraseña...</p>
          </div>

          {/* Status */}
          {loading && (
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-r-2 border-t-2 border-brand-primary mx-auto mb-4"></div>
              <p className="text-brand-muted">Procesando tu solicitud...</p>
            </div>
          )}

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

          {/* Links */}
          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/signin')}
              className="text-brand-primary hover:underline font-medium"
            >
              Ir a inicio de sesión
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
