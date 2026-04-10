/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          red:    '#FF2442',
          orange: '#FF6B2B',
          dark:   '#08080E',
          dark2:  '#0E0E18',
          dark3:  '#141420',
          card:   '#111119',
          muted:  '#5A5A72',
          green:  '#1EE07F',
          yellow: '#F5C842',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['Bebas Neue', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s ease infinite',
        'heartbeat': 'heartbeat 0.8s ease infinite',
        'fadeUp': 'fadeUp 0.4s ease forwards',
      },
      keyframes: {
        heartbeat: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.15)' },
        },
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}
