import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function AuthCallback() {
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        // Verificar si tiene perfil
        supabase
          .from('users')
          .select('id')
          .eq('id', session.user.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data) {
              navigate('/', { replace: true })
            } else {
              navigate('/onboarding', { replace: true })
            }
          })
      }
    })
  }, [navigate])

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark">
      <div className="text-4xl animate-pulse">🎰</div>
    </div>
  )
}
