import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0D9488',
          hover: '#0F766E',
          light: '#CCFBF1',
          soft: '#F0FDFA',
        },
        secondary: {
          DEFAULT: '#14B8A6',
          light: '#99F6E4',
        },
        cta: {
          DEFAULT: '#F97316',
          hover: '#EA580C',
          light: '#FFEDD5',
        },
        ink: {
          DEFAULT: '#134E4A',
          body: '#1E293B',
          muted: '#475569',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          tint: '#F0FDFA',
          subtle: '#F8FAFC',
        },
      },
      fontFamily: {
        heading: ['"Nunito"', 'system-ui', 'sans-serif'],
        sans: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 6px -1px rgba(13, 148, 136, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.05)',
        'card-hover': '0 10px 18px -3px rgba(13, 148, 136, 0.14), 0 4px 6px -4px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
