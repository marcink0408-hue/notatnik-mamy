/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        head: ["'Nunito'", 'sans-serif'],
        body: ["'Quicksand'", 'sans-serif'],
      },
      colors: {
        bg: '#FFF5E4',
        'bg-grad': 'linear-gradient(135deg, #FFF5E4 0%, #FFE3B3 100%)',
        card: '#FFFFFF',
        surface: '#FFF8E1',
        border: '#FFD599',
        'text-main': '#5B2C8E',
        'text-dim': '#8E6BC2',
        'text-muted': '#C49DD9',
        violet: '#5B2C8E',
        'violet-dark': '#4A2270',
        'violet-light': '#E1BEE7',
        'tab-koralowy': '#FF6B6B',
        'tab-pomaranczowy': '#FF9F43',
        'tab-zolty': '#FFD93D',
        'tab-mietowy': '#4ECDC4',
        'tab-błękitny': '#45A9E8',
        'tab-rożowy': '#FF7ECB',
        'tab-fioletowy': '#8A2BE2',
      },
      animation: {
        float: 'float 8s ease-in-out infinite',
        pulse: 'pulse 1.5s infinite',
        'modal-open': 'modalOpen 0.25s ease',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-20px) rotate(5deg)' },
        },
        pulse: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(0,184,148,0.7)' },
          '50%': { boxShadow: '0 0 0 12px rgba(0,184,148,0)' },
        },
        modalOpen: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
