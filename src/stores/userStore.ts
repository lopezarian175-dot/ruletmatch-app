import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types'
import { getFlameLevel } from '@/lib/constants'

interface UserStore {
  user: User | null
  isLoading: boolean
  hasPaywall: boolean // pagó por ver quién le gustó

  setUser: (user: User | null) => void
  setLoading: (loading: boolean) => void
  updateChispas: (delta: number) => void
  updateUser: (partial: Partial<User>) => void
  setHasPaywall: (value: boolean) => void
  clearUser: () => void

  // Computed
  flameLevel: ReturnType<typeof getFlameLevel> | null
}

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: true,
      hasPaywall: false,

      setUser: (user) => set({
        user,
        flameLevel: user ? getFlameLevel(user.total_chispas) : null,
      }),

      setLoading: (isLoading) => set({ isLoading }),

      updateChispas: (delta) => {
        const { user } = get()
        if (!user) return
        const newChispas = Math.max(0, user.chispas + delta)
        const newTotal = delta > 0
          ? user.total_chispas + delta
          : user.total_chispas
        set({
          user: { ...user, chispas: newChispas, total_chispas: newTotal },
          flameLevel: getFlameLevel(newTotal),
        })
      },

      updateUser: (partial) => {
        const { user } = get()
        if (!user) return
        const updated = { ...user, ...partial }
        set({
          user: updated,
          flameLevel: getFlameLevel(updated.total_chispas),
        })
      },

      setHasPaywall: (hasPaywall) => set({ hasPaywall }),

      clearUser: () => set({ user: null, hasPaywall: false, flameLevel: null }),

      flameLevel: null,
    }),
    {
      name: 'ruletmatch-user',
      partialize: (state) => ({
        hasPaywall: state.hasPaywall,
      }),
    }
  )
)
