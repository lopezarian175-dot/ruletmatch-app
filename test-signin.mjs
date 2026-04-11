import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://rvnadxyealsbooftpmzc.supabase.co'
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2bmFkeHllYWxzYm9vZnRwbXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3ODg0MTcsImV4cCI6MjA5MTM2NDQxN30.j8OZigDCJ0fwtwKMvKfWHWbGn-NRY8KIWsuxAQqNLXA'

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function testSignIn() {
  try {
    console.log('🔐 Intentando signIn con usuario existente...')
    
    // Intentar signIn con OTP para usuario existente
    const { data, error } = await supabase.auth.signInWithOtp({
      email: 'lopezarian175@gmail.com',
      options: {
        shouldCreateUser: false, // Importante: no crear usuario nuevo
        redirectTo: 'https://ruletmatch-nomg05wyq-lopezarian175-dots-projects.vercel.app/auth/callback'
      }
    })

    if (error) {
      console.error('❌ Error en signIn:', error.message)
      
      // Si el error es que el usuario ya existe, intentar con password
      if (error.message.includes('already registered')) {
        console.log('🔄 Usuario ya existe, intentando recuperar sesión...')
        
        // Listar usuarios para verificar si existe
        const { data: users } = await supabase
          .from('users')
          .select('email, created_at')
          .eq('email', 'lopezarian175@gmail.com')
          
        if (users && users.length > 0) {
          console.log('✅ Usuario encontrado en la base de datos:')
          console.log('📧 Email:', users[0].email)
          console.log('📅 Creado:', users[0].created_at)
          console.log('💡 Este usuario debe usar el flujo de recuperación de contraseña')
        }
      }
      return
    }

    console.log('✅ SignIn OTP enviado exitosamente')
    console.log('📧 Email:', 'lopezarian175@gmail.com')
    console.log('🔄 Redirect:', 'https://ruletmatch-nomg05wyq-lopezarian175-dots-projects.vercel.app/auth/callback')
    
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

testSignIn()
