export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: { 950: '#0E0F12', 900: '#16181D', 850: '#1C1F26', 800: '#23272F' },
        steel: { 800: '#2A2E37', 700: '#3A3F4A', 600: '#4A505C' },
        ink: { DEFAULT: '#E8E9EC', muted: '#9AA0AB', faint: '#6B7280' },
        accent: '#5FD0C4',
        up: '#4FD08A',
        down: '#F0716B',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
