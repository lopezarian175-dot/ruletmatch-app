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
    console.log('🔮 Generando magic link para URL más reciente...')
    
    // URL más reciente de Vercel
    const redirectUrl = 'https://ruletmatch-nomg05wyq-lopezarian175-dots-projects.vercel.app/auth/callback'
    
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
    
    // Verificar y corregir el redirect_to
    const url = new URL(magicLink)
    const currentRedirect = url.searchParams.get('redirect_to')
    
    console.log('📊 Redirect actual:', currentRedirect)
    console.log('🎯 Redirect esperado:', redirectUrl)
    
    if (currentRedirect !== redirectUrl) {
      console.log('🔧 Corrigiendo redirect_to...')
      url.searchParams.set('redirect_to', redirectUrl)
      magicLink = url.toString()
    }

    console.log('✅ Magic Link actualizado:')
    console.log('📧 Email: lopezarian175@gmail.com')
    console.log('🔗 Link:', magicLink)
    
    // Verificación final
    const finalRedirect = new URL(magicLink).searchParams.get('redirect_to')
    console.log('✅ Redirect final:', finalRedirect)
    
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

generateMagicLink()
