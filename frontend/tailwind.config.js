/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // ClothMart Original Logo palette: Royal Navy Blue (#1E4F91) + Vibrant Orange (#EA6A1A)
        primary: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#2b6cb0',
          600: '#1e4f91', // Main ClothMart Navy Blue ("Mart")
          700: '#173f75',
          800: '#113059',
          900: '#0c2240',
          950: '#08172b',
        },
        accent: {
          50:  '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#ea6a1a', // Main ClothMart Orange ("Cloth")
          600: '#d9580e',
          700: '#b8440a',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'logo-float': 'logoFloat 1.8s ease-in-out infinite',
        'brand-reveal': 'brandReveal 0.8s ease-out both',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        logoFloat: {
          '0%, 100%': { transform: 'translateY(0px) scale(1)' },
          '50%': { transform: 'translateY(-6px) scale(1.04)' },
        },
        brandReveal: {
          '0%': { opacity: '0', transform: 'translateY(6px)', letterSpacing: '0.12em' },
          '100%': { opacity: '1', transform: 'translateY(0)', letterSpacing: '-0.02em' },
        },
      },
    },
  },
  plugins: [],
};
