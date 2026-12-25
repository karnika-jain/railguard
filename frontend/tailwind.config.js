/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0B1120',
        sidebar: '#111827',
        card: '#1E293B',
        accent: '#38BDF8',
        healthy: '#22C55E',
        warning: '#F59E0B',
        highrisk: '#F97316',
        critical: '#EF4444',
        ink: '#F8FAFC',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
