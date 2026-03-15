/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './app/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ob: {
          'bg-page': '#4c4c4f',
          'bg': '#16181e',
          'surface': '#1e2028',
          'border': '#2c2e36',
          'primary': '#b8bcc4',
          'secondary': '#5c6370',
          'green': '#45a26a',
          'red': '#d45553',
        },
      },
      fontFamily: {
        mono: ['"SF Mono"', '"Cascadia Code"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
