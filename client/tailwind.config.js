/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#252C3A', muted: '#687386', line: '#E6E9EF', wash: '#F8FAFC',
        accent: { DEFAULT: '#6757D9', dark: '#5445C0', light: '#EAE7FF', faint: '#F6F5FF' },
        success: '#23845B', warning: '#B7791F', danger: '#D14343',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['Manrope', 'Inter', 'sans-serif'], hand: ['Caveat', 'cursive'] },
      boxShadow: { soft: '0 1px 2px rgba(37,44,58,.04), 0 8px 24px -12px rgba(75,63,160,.14)', lift: '0 2px 4px rgba(37,44,58,.05), 0 16px 32px -14px rgba(75,63,160,.24)' },
    },
  },
  plugins: [],
};
