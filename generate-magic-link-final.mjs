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
    console.log('🔮 Generando magic link para lopezarian175@gmail.com...')
    
    // Usar admin.generateLink para obtener el link directamente
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: 'lopezarian175@gmail.com',
      options: {
        redirectTo: 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback'
      }
    })

    if (error) {
      console.error('❌ Error:', error.message)
      return
    }

    const magicLink = data.properties?.action_link || data.url
    console.log('✅ Magic Link generado exitosamente!')
    console.log('📧 Email: lopezarian175@gmail.com')
    console.log('🔗 Link:', magicLink)
    console.log('🔄 Redirect:', 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback')
    
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

generateMagicLink()
