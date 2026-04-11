import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function AuthCallback() {
  const navigate = useNavigate()

  useEffect(() => {
    // Supabase lee automáticamente el hash #access_token de la URL
    // Solo necesitamos esperar que establezca la sesión
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        // Si aún no hay sesión, escuchar el evento
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          async (event, session) => {
            if (event === 'SIGNED_IN' && session) {
              subscription.unsubscribe()
              await redirectUser(session.user.id)
            }
          }
        )
        return
      }
      await redirectUser(session.user.id)
    })

    async function redirectUser(userId: string) {
      const { data } = await supabase
        .from('users')
        .select('id')
        .eq('id', userId)
        .maybeSingle()

      navigate(data ? '/' : '/onboarding', { replace: true })
    }
  }, [navigate])

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="text-5xl animate-pulse">🎰</div>
        <p className="text-brand-muted text-sm tracking-widest">Iniciando sesión...</p>
      </div>
    </div>
  )
}
