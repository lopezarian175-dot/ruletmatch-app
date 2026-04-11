import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = 'https://rvnadhyealsbooftpmzc.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2bmFkeHllYWxzYm9vZnRwbXpjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTc4ODQxNywiZXhwIjoyMDkxMzY0NDE3fQ.d9qNj0oZO2ZXH2Ex7lIHF8bZj8NZI7ZjNz6Byzj9fQY'

const supabase = createClient(supabaseUrl, serviceRoleKey)

async function generateMagicLink() {
  try {
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: 'lopezarian175@gmail.com',
      options: {
        redirectTo: 'https://ruletmatch-48k8ljphp-lopezarian175-dots-projects.vercel.app/auth/callback'
      }
    })

    if (error) {
      console.error('Error:', error)
      return
    }

    console.log('Magic Link generated:')
    console.log(data.properties?.action_link || data.url)
  } catch (err) {
    console.error('Exception:', err)
  }
}

generateMagicLink()
