/** @type {import('tailwindcss').Config} */
import daisyui from "daisyui"

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      backgroundImage: {
        'custom-striped': 'repeating-linear-gradient(-45deg, transparent, transparent 14px, rgba(0, 0, 0, 0.3) 14px, rgba(0, 0, 0, 0.3) 15px)',
        'admin-register-img': "url('https://novel-angel.s3.sa-east-1.amazonaws.com/Novel+Angel+Admin+register+background+imge.jpeg')",
        'admin-login-img': "url('https://novel-angel.s3.sa-east-1.amazonaws.com/Novel+Angel+Admin+login+background+imge.jpeg')"
      },
      colors: {
        gold: '#E4883E',
      },
      fontFamily: {
        vibes: ['"Great Vibes"', 'cursive'],
        erica: ['"Erica One"', 'sans-serif'],
      },
    },
  },
  variants: {
    extend: {
      textColor: ['group-hover'],
    },
  },
  plugins: [
    daisyui,
  ],
}