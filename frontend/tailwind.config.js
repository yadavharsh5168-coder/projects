/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        navy: {
          50: '#eff4ff',
          100: '#dbe6fe',
          200: '#bfd3fe',
          300: '#93b4fd',
          400: '#608cfa',
          500: '#3b66f5',
          600: '#2547ea',
          700: '#1d36d8',
          800: '#1e2fae',
          900: '#0f2356',
          950: '#0a1638',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 35, 86, 0.06), 0 1px 2px rgba(15, 35, 86, 0.04)',
        elevated: '0 10px 25px -5px rgba(15, 35, 86, 0.1), 0 4px 10px -6px rgba(15, 35, 86, 0.06)',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.28s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
