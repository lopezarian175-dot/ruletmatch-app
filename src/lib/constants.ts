// Chispas rewards
export const CHISPAS_REWARDS = {
  login_daily:    10,
  complete_game:  15,
  win_game_normal: 25,
  win_game_night: 35,
  match:          50,
  send_fire:      5,
  invite_friend:  100,
  streak_7:       150,
  streak_30:      500,
} as const

// Costos de regalos
export const GIFT_COSTS = {
  wink:       0,    // 😉
  flower:     0,    // 🌸
  rose:       40,   // 🌹
  kiss:       80,   // 💋
  chocolate:  150,  // 🍫
  heart:      250,  // 💖
  champagne:  400,  // 🥂
  crown:      700,  // 👑
} as const

export const GIFT_EMOJIS: Record<keyof typeof GIFT_COSTS, string> = {
  wink: '😉',
  flower: '🌸',
  rose: '🌹',
  kiss: '💋',
  chocolate: '🍫',
  heart: '💖',
  champagne: '🥂',
  crown: '👑',
}

// Niveles de llama
export const FLAME_LEVELS = [
  { level: 1, name: 'Chispa',   icon: '🕯️', min: 0,     max: 499   },
  { level: 2, name: 'Brasas',   icon: '🔥', min: 500,   max: 1999  },
  { level: 3, name: 'Llama',    icon: '🌋', min: 2000,  max: 4999  },
  { level: 4, name: 'Incendio', icon: '⚡', min: 5000,  max: 9999  },
  { level: 5, name: 'Candela',  icon: '💫', min: 10000, max: Infinity },
] as const

export const getFlameLevel = (totalChispas: number) => {
  return FLAME_LEVELS.find(l => totalChispas >= l.min && totalChispas <= l.max)
    ?? FLAME_LEVELS[0]
}

// Packs de chispas
export const CHISPAS_PACKS = [
  { id: 'pack_250',  chispas: 250,  price_usd: 1.99, label: 'Starter' },
  { id: 'pack_700',  chispas: 700,  price_usd: 4.99, label: 'Popular', popular: true },
  { id: 'pack_1600', chispas: 1600, price_usd: 9.99, label: 'Pro' },
  { id: 'pack_4000', chispas: 4000, price_usd: 19.99, label: 'Max' },
] as const

// Paywall
export const PAYWALL_LIKES_PRICE = 2.99

// Moderación
export const ROOM_RULES = {
  maxCharsPerMessage: 300,
  maxMessagesPerMinute: 20,
  allowImages: false,
  allowLinks: false,
} as const

export const BAN_RULES = {
  reportsForFlag: 3,
  reportsForAutoBan: 5,
  autoBanDurationHours: 48,
} as const

// Juego Spy
export const GAME_CONFIG = {
  minPlayers: 5,
  maxPlayers: 8,
  hintsRounds: 2,
  hintTimerSeconds: 45,
  discussionTimerSeconds: 60,
  votingTimerSeconds: 30,
  spyGuessTimerSeconds: 20,
  spiesForSmallRoom: 1,  // 5-7 jugadores
  spiesForLargeRoom: 2,  // 8 jugadores
} as const

// Salas permanentes al lanzar
export const PERMANENT_ROOMS = [
  { name: '🔥 Noche Buenos Aires', region: 'ARG' },
  { name: '🔥 Noche Bogotá',       region: 'COL' },
  { name: '🔥 Noche Ciudad de México', region: 'MEX' },
  { name: '🎮 Sala casual',        region: 'GLOBAL' },
  { name: '30s+ LATAM',            region: 'GLOBAL' },
] as const
