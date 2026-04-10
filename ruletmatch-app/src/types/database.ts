export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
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
          created_at: string
        }
        Insert: {
          id: string
          username: string
          age: number
          gender: 'male' | 'female' | 'other'
          looking_for: 'casual' | 'friends'
          avatar_url?: string | null
          bio?: string | null
          plan?: 'free' | 'vip'
          chispas?: number
          total_chispas?: number
          streak_days?: number
          last_login_date?: string | null
          banned?: boolean
          ban_until?: string | null
          reports_count?: number
          tos_accepted_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          username?: string
          age?: number
          gender?: 'male' | 'female' | 'other'
          looking_for?: 'casual' | 'friends'
          avatar_url?: string | null
          bio?: string | null
          plan?: 'free' | 'vip'
          chispas?: number
          total_chispas?: number
          streak_days?: number
          last_login_date?: string | null
          banned?: boolean
          ban_until?: string | null
          reports_count?: number
          tos_accepted_at?: string | null
        }
      }
      rooms: {
        Row: {
          id: string
          name: string
          game_type: 'spy' | 'free_chat'
          mode: 'normal' | 'night'
          max_players: number
          is_permanent: boolean
          is_active: boolean
          created_by: string | null
          last_activity: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          game_type: 'spy' | 'free_chat'
          mode?: 'normal' | 'night'
          max_players?: number
          is_permanent?: boolean
          is_active?: boolean
          created_by?: string | null
          last_activity?: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          game_type?: 'spy' | 'free_chat'
          mode?: 'normal' | 'night'
          max_players?: number
          is_permanent?: boolean
          is_active?: boolean
          created_by?: string | null
          last_activity?: string
        }
      }
      room_members: {
        Row: {
          room_id: string
          user_id: string
          joined_at: string
        }
        Insert: {
          room_id: string
          user_id: string
          joined_at?: string
        }
        Update: {
          room_id?: string
          user_id?: string
        }
      }
      messages: {
        Row: {
          id: string
          room_id: string
          user_id: string
          content: string
          type: 'text' | 'system' | 'gift'
          metadata: {
            gift_type?: string
            recipient_id?: string
            recipient_username?: string
          } | null
          created_at: string
        }
        Insert: {
          id?: string
          room_id: string
          user_id: string
          content: string
          type?: 'text' | 'system' | 'gift'
          metadata?: {
            gift_type?: string
            recipient_id?: string
            recipient_username?: string
          } | null
          created_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          user_id?: string
          content?: string
          type?: 'text' | 'system' | 'gift'
          metadata?: {
            gift_type?: string
            recipient_id?: string
            recipient_username?: string
          } | null
        }
      }
      matches: {
        Row: {
          id: string
          user1_id: string
          user2_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user1_id: string
          user2_id: string
          created_at?: string
        }
        Update: {
          id?: string
          user1_id?: string
          user2_id?: string
        }
      }
      private_messages: {
        Row: {
          id: string
          match_id: string
          sender_id: string
          content: string
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          match_id: string
          sender_id: string
          content: string
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          match_id?: string
          sender_id?: string
          content?: string
          read_at?: string | null
        }
      }
      likes: {
        Row: {
          id: string
          from_user_id: string
          to_user_id: string
          room_id: string
          created_at: string
        }
        Insert: {
          id?: string
          from_user_id: string
          to_user_id: string
          room_id: string
          created_at?: string
        }
        Update: {
          id?: string
          from_user_id?: string
          to_user_id?: string
          room_id?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
