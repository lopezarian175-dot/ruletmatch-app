import { getFlameLevel, FLAME_LEVELS } from '@/lib/constants'

interface FlameLevelProps {
  totalChispas: number
  showBar?: boolean   // mostrar barra de progreso XP
  showName?: boolean
}

export default function FlameLevel({
  totalChispas,
  showBar = false,
  showName = true,
}: FlameLevelProps) {
  const level = getFlameLevel(totalChispas)
  const nextLevel = FLAME_LEVELS.find(l => l.level === level.level + 1)

  const progress = nextLevel
    ? Math.min(100, ((totalChispas - level.min) / (nextLevel.min - level.min)) * 100)
    : 100

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-base leading-none">{level.icon}</span>
        {showName && (
          <span className="text-sm font-bold" style={{ color: '#E2E2F0' }}>
            {level.name}
          </span>
        )}
        <span className="text-xs font-medium" style={{ color: '#5A5A72' }}>
          Nv.{level.level}
        </span>
      </div>

      {showBar && (
        <div
          className="h-1.5 rounded-full overflow-hidden"
          style={{ background: 'rgba(255,255,255,0.07)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #FF2442, #FF6B2B)',
            }}
          />
        </div>
      )}

      {showBar && nextLevel && (
        <p className="text-[10px]" style={{ color: '#3A3A52' }}>
          {totalChispas.toLocaleString()} / {nextLevel.min.toLocaleString()} para {nextLevel.name} {nextLevel.icon}
        </p>
      )}
    </div>
  )
}
