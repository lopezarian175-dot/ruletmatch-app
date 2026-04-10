import { useLocation, useNavigate } from 'react-router-dom'
import { useUserStore } from '@/stores/userStore'

const NAV_ITEMS = [
  { path: '/',             icon: '🏠', label: 'Inicio' },
  { path: '/who-liked-me', icon: '❤️', label: 'Likes' },
  { path: '/me',           icon: '👤', label: 'Perfil' },
]

export default function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useUserStore()

  // Ocultar navbar en sala
  const hideOn = ['/room/', '/chat/', '/match/']
  if (hideOn.some(p => location.pathname.startsWith(p))) return null

  return (
    <nav className="safe-bottom border-t border-white/5 bg-brand-dark/95 backdrop-blur-xl">
      <div className="flex justify-around items-center h-16 px-4">
        {NAV_ITEMS.map(item => {
          const isActive = item.path === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(item.path)

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`
                flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all
                ${isActive
                  ? 'text-brand-red'
                  : 'text-brand-muted hover:text-white/60'
                }
              `}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="text-[9px] font-semibold tracking-wide uppercase">
                {item.label}
              </span>
            </button>
          )
        })}

        {/* Chispas indicator */}
        {user && (
          <button
            onClick={() => navigate('/me')}
            className="flex flex-col items-center gap-1 px-4 py-2"
          >
            <span className="text-xl">🔥</span>
            <span className="text-[9px] font-bold text-brand-yellow">
              {user.chispas.toLocaleString()}
            </span>
          </button>
        )}
      </div>
    </nav>
  )
}
