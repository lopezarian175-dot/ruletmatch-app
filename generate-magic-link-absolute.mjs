import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://rvnadxyealsbooftpmzc.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2bmFkeHllYWxzYm9vZnRwbXpjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTc4ODQxNywiZXhwIjoyMDkxMzY0NDE3fQ.d9qNj0oZO2ZXH2Ex7lIHF8bZj8NZI7ZjNz6Byzj9fQY'

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function generateMagicLink() {
  try {
    console.log('🔮 Generando magic link con URL absoluta...')
    
    // Forzar la URL de producción correcta
    const redirectUrl = 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback'
    
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: 'lopezarian175@gmail.com',
      options: {
        redirectTo: redirectUrl
      }
    })

    if (error) {
      console.error('❌ Error:', error.message)
      return
    }

    let magicLink = data.properties?.action_link || data.url
    
    // Si el redirect_to está mal, lo corregimos manualmente
    if (magicLink.includes('redirect_to=https://ruletmatch-app.vercel.app')) {
      console.log('🔧 Corrigiendo redirect_to en el magic link...')
      magicLink = magicLink.replace(
        'redirect_to=https://ruletmatch-app.vercel.app',
        'redirect_to=' + encodeURIComponent(redirectUrl)
      )
    }

    console.log('✅ Magic Link final corregido!')
    console.log('📧 Email: lopezarian175@gmail.com')
    console.log('🔗 Link:', magicLink)
    console.log('🔄 Redirect esperado:', redirectUrl)
    
    // Verificación final
    const urlParams = new URL(magicLink).searchParams
    const redirectTo = urlParams.get('redirect_to')
    console.log('✅ Redirect_to final:', redirectTo)
    
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

generateMagicLink()
