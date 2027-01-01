import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1A73E8',
          hover: '#1557B0',
        },
        cta: {
          DEFAULT: '#1A73E8',
          hover: '#1557B0',
        },
        ink: {
          DEFAULT: '#111111',
          body: '#27272A',
          muted: '#52525B',
          subtle: '#6B7280',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          subtle: '#F7F7F8',
          border: '#E5E7EB',
          strong: '#D4D4D8',
        },
      },
      fontFamily: {
        heading: ['var(--font-be-vietnam-pro)', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        sans: ['var(--font-be-vietnam-pro)', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        serif: ['var(--font-source-serif-4)', '"Source Serif 4"', '"Times New Roman"', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
