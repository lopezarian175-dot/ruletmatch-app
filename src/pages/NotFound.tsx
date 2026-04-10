import { useNavigate } from 'react-router-dom'

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <div
      className="h-full flex flex-col items-center justify-center gap-5 px-8"
      style={{ background: '#08080E' }}
    >
      <span className="text-7xl">🎰</span>
      <div className="text-center">
        <h1
          className="font-display text-6xl leading-none mb-2"
          style={{ color: '#E2E2F0', letterSpacing: '0.05em' }}
        >
          404
        </h1>
        <p className="text-sm" style={{ color: '#5A5A72' }}>
          Esta página no existe
        </p>
      </div>
      <button
        onClick={() => navigate('/', { replace: true })}
        className="px-8 py-3.5 rounded-2xl font-bold text-sm transition-all active:scale-95"
        style={{
          background: 'linear-gradient(135deg, #FF2442, #FF6B2B)',
          color: '#fff',
          boxShadow: '0 4px 20px rgba(255,36,66,0.35)',
        }}
      >
        Volver al inicio
      </button>
    </div>
  )
}
