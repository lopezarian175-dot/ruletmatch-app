import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { setUser } = useUserStore()

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Validaciones
    if (!email || !password) {
      setError('El email y contraseña son requeridos')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres')
      setLoading(false)
      return
    }

    try {
      // Intentar signIn directo con email y contraseña
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setError('Email o contraseña incorrectos')
        } else {
          setError(error.message)
        }
        return
      }

      console.log('✅ Usuario autenticado:', data.user?.email)
      
      // Verificar si tiene perfil en la base de datos
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user!.id)
        .maybeSingle()

      if (profile) {
        console.log('✅ Perfil encontrado:', profile)
        setUser(profile)
        navigate('/', { replace: true })
      } else {
        console.log('📝 Usuario sin perfil, redirigiendo a onboarding')
        setUser(data.user as any) // Guardar usuario básico
        navigate('/onboarding', { replace: true })
      }

    } catch (err) {
      console.error('❌ Error en signIn:', err)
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
            <p className="text-brand-muted text-sm mt-2">Iniciar sesión</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSignIn} className="space-y-6">
            {error && (
              <div className="bg-red-500/20 border border-red-500 rounded-lg p-4">
                <p className="text-red-400 text-sm">{error}</p>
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
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-brand-primary mb-2">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-brand-dark border border-brand-glow rounded-lg text-white placeholder-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-primary"
                placeholder="•••••••••"
                required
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
                  <span className="ml-2">Iniciando...</span>
                </span>
              ) : (
                'Iniciar sesión'
              )}
            </button>
          </form>

          {/* Magic Link */}
          <div className="mt-6 text-center">
            <p className="text-brand-muted text-sm">
              ¿No tienes cuenta?{' '}
              <button
                onClick={() => navigate('/signup')}
                className="text-brand-primary hover:underline font-medium"
              >
                Regístrate
              </button>
            </p>
            <p className="text-brand-muted text-sm mt-2">
              ¿Olvidaste tu contraseña?{' '}
              <button
                onClick={() => navigate('/forgot-password')}
                className="text-brand-primary hover:underline font-medium"
              >
                Recupérala
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
