/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B1F44',
          50: '#F0F5FD',
          100: '#E1EBFB',
          800: '#0F295A',
          900: '#0B1F44',
          950: '#071530'
        },
        teal: {
          DEFAULT: '#00D1B2',
          50: '#E6FAF7',
          100: '#CCF5EE',
          500: '#00D1B2',
          600: '#00B89C',
          700: '#008571'
        },
        cyan: {
          DEFAULT: '#00F0FF',
          400: '#38F3FF',
          500: '#00F0FF'
        }
      }
    }
  },
  plugins: []
};

