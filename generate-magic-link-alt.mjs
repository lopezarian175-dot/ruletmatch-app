import { createClient } from '@supabase/supabase-js'

// Intentar con URL genérica y el service role key
const supabaseUrl = 'https://rvnadhyealsbooftpmzc.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2bmFkeHllYWxzYm9vZnRwbXpjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTc4ODQxNywiZXhwIjoyMDkxMzY0NDE3fQ.d9qNj0oZO2ZXH2Ex7lIHF8bZj8NZI7ZjNz6Byzj9fQY'

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function generateMagicLink() {
  try {
    console.log('Intentando generar magic link para lopezarian175@gmail.com...')
    
    // Usar signInWithOtp que genera magic link
    const { data, error } = await supabase.auth.signInWithOtp({
      email: 'lopezarian175@gmail.com',
      options: {
        redirectTo: 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback',
        shouldCreateUser: false
      }
    })

    if (error) {
      console.error('Error:', error.message)
      if (error.message.includes('fetch failed')) {
        console.log('Posible causa: El project_ref es incorrecto o el proyecto no existe')
        console.log('Por favor, verifica el project_ref en tu dashboard de Supabase')
      }
      return
    }

    console.log('Respuesta:', data)
    
    // El magic link se envía por email, pero podemos mostrar información
    console.log('Magic link enviado a lopezarian175@gmail.com')
    console.log('Redirect URL:', 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback')
    
  } catch (err) {
    console.error('Exception:', err.message)
  }
}

generateMagicLink()
