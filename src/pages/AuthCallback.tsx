import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function AuthCallback() {
  const navigate = useNavigate()
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true

    console.log('AuthCallback mounted')
    console.log('Full URL:', window.location.href)
    console.log('Hash:', window.location.hash)
    console.log('Search:', window.location.search)

    // Supabase v2 detecta el hash automáticamente via onAuthStateChange
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth event:', event, 'Session:', !!session)
        
        if (event === 'SIGNED_IN' && session) {
          subscription.unsubscribe()
          
          const { data: profile } = await supabase
            .from('users')
            .select('id')
            .eq('id', session.user.id)
            .maybeSingle()

          console.log('Profile found:', !!profile)
          navigate(profile ? '/' : '/onboarding', { replace: true })
        }

        if (event === 'SIGNED_OUT') {
          navigate('/splash', { replace: true })
        }
      }
    )

    // Timeout fallback  si en 8 segundos no hay evento, ir a splash
    const timeout = setTimeout(() => {
      console.log('Timeout  no auth event received')
      subscription.unsubscribe()
      navigate('/splash', { replace: true })
    }, 8000)

    return () => {
      clearTimeout(timeout)
      subscription.unsubscribe()
    }
  }, [])

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="text-5xl animate-pulse">{String.fromCharCode(0x1F3B0)}</div>
        <p className="text-brand-muted text-sm tracking-[3px] uppercase">
          Verificando...
        </p>
      </div>
    </div>
  )
}
