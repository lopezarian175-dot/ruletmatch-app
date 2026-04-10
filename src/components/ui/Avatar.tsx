// Avatar reutilizable: foto o inicial con color determinístico
const PALETTE = [
  '#FF2442', '#FF6B2B', '#FF9500', '#22c55e',
  '#5856D6', '#007AFF', '#AF52DE', '#FF375F',
]

function colorFromUsername(username: string): string {
  let hash = 0
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash)
  }
  return PALETTE[Math.abs(hash) % PALETTE.length]
}

interface AvatarProps {
  url?: string | null
  username: string
  size?: number   // px, default 40
  className?: string
}

export default function Avatar({ url, username, size = 40, className = '' }: AvatarProps) {
  const initial = username.charAt(0).toUpperCase()
  const bg = colorFromUsername(username)
  const fontSize = Math.max(10, Math.round(size * 0.38))

  return (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        background: url ? 'transparent' : `${bg}26`,
        border: `1.5px solid ${url ? 'rgba(255,255,255,0.1)' : bg + '55'}`,
      }}
    >
      {url ? (
        <img src={url} alt={username} className="w-full h-full object-cover" />
      ) : (
        <span style={{ fontSize, fontWeight: 700, color: bg }}>
          {initial}
        </span>
      )}
    </div>
  )
}
