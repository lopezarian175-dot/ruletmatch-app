import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'

export default function SignUp() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { setUser } = useUserStore()

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Validaciones
    if (!email || !password || !confirmPassword || !username) {
      setError('Todos los campos son requeridos')
      setLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres')
      setLoading(false)
      return
    }

    if (username.length < 3) {
      setError('El username debe tener al menos 3 caracteres')
      setLoading(false)
      return
    }

    try {
      // 1. Crear usuario en Supabase Auth
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
          }
        }
      })

      if (signUpError) {
        if (signUpError.message.includes('User already registered')) {
          setError('Este email ya está registrado. Usa SignIn.')
        } else {
          setError(signUpError.message)
        }
        return
      }

      // 2. Crear perfil en base de datos
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .insert({
          id: authData.user!.id,
          email,
          username,
          gender: 'other', // Por defecto
          bio: '',
          avatar_url: `https://api.dicebear.com/7.x?seed=${username}`,
          chispas: 100, // Bonus de bienvenida
          total_chispas: 100,
          looking_for: 'everyone',
          created_at: new Date().toISOString(),
          last_login_date: new Date().toISOString(),
        })
        .select()
        .single()

      if (profileError) {
        console.error('Error creando perfil:', profileError)
        setError('Error creando tu perfil. Intenta de nuevo.')
        return
      }

      // 3. Iniciar sesión automáticamente
      const { data: signInData } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      console.log('✅ Usuario creado exitosamente:', profile)
      
      setUser(profile)
      navigate('/', { replace: true })

    } catch (err) {
      console.error('❌ Error en signUp:', err)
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
            <p className="text-brand-muted text-sm mt-2">Crear cuenta</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSignUp} className="space-y-6">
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
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 bg-brand-dark border border-brand-glow rounded-lg text-white placeholder-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-primary"
                placeholder="tuusername"
                required
                minLength={3}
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
                minLength={6}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-brand-primary mb-2">
                Confirmar Contraseña
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-3 bg-brand-dark border border-brand-glow rounded-lg text-white placeholder-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-primary"
                placeholder="•••••••••"
                required
                minLength={6}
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
                  <span className="ml-2">Creando cuenta...</span>
                </span>
              ) : (
                'Crear cuenta'
              )}
            </button>
          </form>

          {/* Links */}
          <div className="mt-6 text-center">
            <p className="text-brand-muted text-sm">
              ¿Ya tienes cuenta?{' '}
              <button
                onClick={() => navigate('/signin')}
                className="text-brand-primary hover:underline font-medium"
              >
                Inicia sesión
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
