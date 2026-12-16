/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { DEFAULT: '#1B0F3B', 700: '#2E1A5E', 500: '#5B4A85' },
        azure: { DEFAULT: '#7C3AED', 600: '#6D28D9', 700: '#5B21B6', 50: '#F5F3FF', 100: '#EDE9FE' },
        signal: '#FF9900',
        paper: '#F8F6FF',
      },
    },
  },
  plugins: [],
};
