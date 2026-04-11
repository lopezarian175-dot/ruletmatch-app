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
    console.log('🔮 Generando magic link corregido para lopezarian175@gmail.com...')
    
    // URL de producción correcta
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

    const magicLink = data.properties?.action_link || data.url
    console.log('✅ Magic Link corregido generado!')
    console.log('📧 Email: lopezarian175@gmail.com')
    console.log('🔗 Link:', magicLink)
    console.log('🔄 Redirect:', redirectUrl)
    
    // Verificar que el redirect_to esté correcto en el link
    const urlParams = new URL(magicLink).searchParams
    const redirectTo = urlParams.get('redirect_to')
    console.log('✅ Redirect_to en el link:', redirectTo)
    
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

generateMagicLink()
