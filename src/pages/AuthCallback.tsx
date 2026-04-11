import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export default function AuthCallback() {
  const navigate = useNavigate()
  const handled = useRef(false)

  useEffect(() => {
    const handle = async () => {
      if (handled.current) return
      handled.current = true

      // Esperar hasta 3 segundos a que Supabase procese el hash
      let session = null
      for (let i = 0; i < 6; i++) {
        const { data } = await supabase.auth.getSession()
        if (data.session) { session = data.session; break }
        await new Promise(r => setTimeout(r, 500))
      }

      if (!session) {
        console.error('No session after callback')
        navigate('/splash', { replace: true })
        return
      }

      const { data: profile } = await supabase
        .from('users')
        .select('id')
        .eq('id', session.user.id)
        .maybeSingle()

      navigate(profile ? '/' : '/onboarding', { replace: true })
    }

    handle()
  }, [])

  return (
    <div className="h-full flex items-center justify-center bg-brand-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="text-5xl animate-pulse">🎰</div>
        <p className="text-brand-muted text-sm tracking-widest uppercase tracking-[3px]">
          Iniciando sesión...
        </p>
      </div>
    </div>
  )
}
