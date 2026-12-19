/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        paper: '#fbfaf7',
        linen: '#f2efe9',
        hairline: '#d8d2c6',
        ink: '#14191f',
        'ink-muted': '#475569',
        pine: '#065f46',
        'pine-tint': '#ecfdf5',
        ochre: '#9a3412',
        'ochre-tint': '#fff7ed',
        cobalt: '#1e40af',
        'cobalt-tint': '#eff6ff',
        crimson: '#9f1239',
        'crimson-tint': '#fff1f2',
      },
      boxShadow: {
        atlas: '0 12px 32px -8px rgba(20, 25, 31, 0.2), 0 2px 6px rgba(20, 25, 31, 0.08)',
        'atlas-sm': '0 4px 14px -4px rgba(20, 25, 31, 0.16), 0 1px 3px rgba(20, 25, 31, 0.08)',
      },
    },
  },
  plugins: [],
};
