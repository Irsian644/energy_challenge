import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Primary accent — eco teal.
        brand: {
          DEFAULT: '#0B8B82',
          50: '#F0FAF8',
          100: '#E2F3F1',
          200: '#BFE5E1',
          300: '#7BC9C1',
          400: '#2FA89E',
          500: '#0B8B82',
          600: '#08786F',
          700: '#06665E',
        },
        // Organic green used in the environmental gradient / charts.
        leaf: {
          DEFAULT: '#9BB95F',
          light: '#C7D89A',
          soft: '#E6EECB',
        },
        success: '#4FAE7E',
        warning: '#E0B057',
        danger: '#E07A6B',
        ink: {
          DEFAULT: '#25302B',
          soft: '#69746D',
          muted: '#98A19B',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          2: '#F7F8F6',
          3: '#EEF1EC',
        },
        canvas: '#EEF3EE',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '12px',
        '2xl': '18px',
        '3xl': '24px',
        '4xl': '28px',
        '5xl': '36px',
        '6xl': '40px',
      },
      boxShadow: {
        soft: '0 6px 20px rgba(0,0,0,0.04)',
        card: '0 6px 20px rgba(0,0,0,0.04)',
        elevated: '0 10px 30px rgba(0,0,0,0.06)',
        float: '0 12px 40px rgba(11,139,130,0.12)',
        glow: '0 12px 40px rgba(11,139,130,0.18)',
      },
      keyframes: {
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.8)', opacity: '0.55' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        pulseRing: 'pulseRing 2.4s ease-out infinite',
      },
      transitionTimingFunction: {
        premium: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
}

export default config
