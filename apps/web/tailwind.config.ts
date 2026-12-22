import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--cs-font-sans)'],
        mono: ['var(--cs-font-mono)'],
      },
      colors: {
        canvas: 'var(--cs-color-bg)',
        surface: 'var(--cs-color-surface)',
        'surface-secondary': 'var(--cs-color-surface-secondary)',
        border: 'var(--cs-color-border)',
        primary: 'var(--cs-color-primary)',
        'text-primary': 'var(--cs-color-text-primary)',
        'text-secondary': 'var(--cs-color-text-secondary)',
        'text-muted': 'var(--cs-color-text-muted)',
      },
    },
  },
  plugins: [],
};

export default config;

