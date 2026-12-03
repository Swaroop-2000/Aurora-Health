/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: '#121212',
        surface: '#1E1E1E',
        primary: '#BB86FC',
        secondary: '#BB86FC',
        error: '#CF6679',
        textPrimary: '#FFFFFF',
        textSecondary: '#B3B3B3',
        textMuted: '#666666',
        accent: '#3700B3'
      }
    },
  },
  plugins: [],
}

