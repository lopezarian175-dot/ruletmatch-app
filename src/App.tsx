import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { initNativePlugins } from '@/lib/native'

// Pages
import Splash from '@/pages/Splash'
import SignIn from '@/pages/SignIn'
import SignUp from '@/pages/SignUp'
import ForgotPassword from '@/pages/ForgotPassword'
import Onboarding from '@/pages/Onboarding'
import Lobby from '@/pages/Lobby'
import Room from '@/pages/Room'
import MatchScreen from '@/pages/Match'
import Chat from '@/pages/Chat'
import Profile from '@/pages/Profile'
import MyProfile from '@/pages/MyProfile'
import WhoLikedMe from '@/pages/WhoLikedMe'
import NotFound from '@/pages/NotFound'
import AuthCallback from '@/pages/AuthCallback'
import ResetPasswordCallback from '@/pages/ResetPasswordCallback'

// Layout
import Layout from '@/components/layout/Layout'

function App() {
  const { isLoading, isAuthenticated, hasProfile } = useAuth()

  useEffect(() => {
    initNativePlugins()
  }, [])

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-brand-dark">
        <div className="text-4xl animate-pulse-slow">🎰</div>
      </div>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        {/* Rutas públicas — redirige si ya tiene sesión */}
        <Route element={<PublicRoute isAuthenticated={isAuthenticated} hasProfile={hasProfile} />}>
          <Route path="/splash" element={<Splash />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>

        {/* Rutas protegidas */}
        <Route element={<PrivateRoute isAuthenticated={isAuthenticated} hasProfile={hasProfile} />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Lobby />} />
            <Route path="/room/:roomId" element={<Room />} />
            <Route path="/match/:matchId" element={<MatchScreen />} />
            <Route path="/chat/:matchId" element={<Chat />} />
            <Route path="/profile/:userId" element={<Profile />} />
            <Route path="/me" element={<MyProfile />} />
            <Route path="/who-liked-me" element={<WhoLikedMe />} />
          </Route>
        </Route>

        {/* Auth callback — fuera de guards, Supabase redirige aquí tras magic link */}
        <Route path="/auth/callback" element={<AuthCallback />} />
        
        {/* Reset password callback */}
        <Route path="/auth/reset-callback" element={<ResetPasswordCallback />} />

        {/* Redirects */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}

// Guard de rutas privadas
function PrivateRoute({
  isAuthenticated,
  hasProfile,
}: {
  isAuthenticated: boolean
  hasProfile: boolean
}) {
  if (!isAuthenticated) return <Navigate to="/splash" replace />
  if (!hasProfile) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

// Guard de rutas públicas (splash / onboarding)
// Si ya está autenticado con perfil → redirect a lobby
function PublicRoute({
  isAuthenticated,
  hasProfile,
}: {
  isAuthenticated: boolean
  hasProfile: boolean
}) {
  if (isAuthenticated && hasProfile) return <Navigate to="/" replace />
  return <Outlet />
}

export default App
