/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Chrome
        'slate-chrome': {
          900: '#0f1418',
          800: '#1c2126',
          700: '#2a3138',
        },
        // Canvas
        paper: '#f7f6f3',
        surface: '#ffffff',
        ink: {
          DEFAULT: '#14181c',
          muted: '#5b6670',
        },
        hairline: '#e3e0d9',
        // Rails
        rail: {
          mcb: '#1d4ed8',
          rcbo: '#7c3aed',
          rcd: '#a78bfa',
          main: '#b91c1c',
          spd: '#d97706',
        },
        // Status
        status: {
          safe: '#15803d',
          warning: '#b45309',
          danger: '#b91c1c',
          inactive: '#94a3b8',
        },
        // Curated room swatches — used only by SwatchPicker / RoomDot
        room: {
          1: '#C83E3E',
          2: '#D97706',
          3: '#CA8A04',
          4: '#65A30D',
          5: '#0F766E',
          6: '#0891B2',
          7: '#2563EB',
          8: '#6D28D9',
          9: '#BE185D',
          10: '#525252',
          11: '#78716C',
          12: '#44403C',
        },
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs: ['11px', '14px'],
        sm: ['13px', '18px'],
        base: ['15px', '22px'],
        lg: ['18px', '26px'],
        xl: ['22px', '30px'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
      },
    },
  },
  plugins: [],
};
