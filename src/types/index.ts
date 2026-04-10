// Tipos globales de RuletMatch

export type Platform = 'web' | 'android'
export type GameMode = 'normal' | 'night'
export type GameStatus = 'waiting' | 'hints' | 'discussion' | 'voting' | 'spy_guess' | 'finished'
export type UserRole = 'civil' | 'spy'
export type ReportReason = 'inappropriate' | 'harassment' | 'spam' | 'minor'
export type PaymentStatus = 'pending' | 'completed' | 'failed'
export type NotificationType = 'match' | 'like' | 'message' | 'gift' | 'milestone'

export interface User {
  id: string
  username: string
  age: number
  gender: 'male' | 'female' | 'other'
  looking_for: 'casual' | 'friends'
  avatar_url: string | null
  bio: string | null
  plan: 'free' | 'vip'
  chispas: number
  total_chispas: number
  streak_days: number
  last_login_date: string | null
  banned: boolean
  ban_until: string | null
  reports_count: number
  tos_accepted_at: string | null
  paywall_likes_unlocked: boolean | null
  ban_reason: string | null
  created_at: string
}

export interface Room {
  id: string
  name: string
  game_type: 'spy' | 'free_chat'
  mode: GameMode
  max_players: number
  is_permanent: boolean
  is_active: boolean
  created_by: string | null
  last_activity: string
  created_at: string
  // Computed
  member_count?: number
  members?: User[]
}

export interface Message {
  id: string
  room_id: string
  user_id: string
  content: string
  type: 'text' | 'system' | 'gift'
  metadata?: {
    gift_type?: string
    recipient_id?: string
    recipient_username?: string
  }
  created_at: string
  // Joined
  user?: Pick<User, 'id' | 'username' | 'avatar_url' | 'total_chispas'>
}

export interface Match {
  id: string
  user1_id: string
  user2_id: string
  created_at: string
  // Joined
  other_user?: User
  last_message?: PrivateMessage
  unread_count?: number
}

export interface PrivateMessage {
  id: string
  match_id: string
  sender_id: string
  content: string
  read_at: string | null
  created_at: string
}

export interface GameState {
  status: GameStatus
  word: string
  round: number
  max_rounds: number
  turn_order: string[]
  current_turn_index: number
  turn_deadline: string | null
  roles: Record<string, UserRole>
  hints: Record<string, string[]>
  votes: Record<string, string>
  spy_guess: string | null
  winner: 'civils' | 'spy' | null
  started_at: string | null
}

export interface FlameLevel {
  level: number
  name: string
  icon: string
  min: number
  max: number
}

export interface ChispasPack {
  id: string
  chispas: number
  price_usd: number
  label: string
  popular?: boolean
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  body: string
  data?: Record<string, unknown>
  read: boolean
  created_at: string
}
