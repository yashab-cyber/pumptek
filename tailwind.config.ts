import type { Config } from 'tailwindcss';
import typography from '@tailwindcss/typography';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#080B12',
        panel: '#101722',
        elevated: '#151F2C',
        line: '#263243',
        mint: '#42E6C0',
        indigoAccent: '#7589FF',
        foreground: '#F5F7FA',
        muted: '#94A3B8',
      },
      boxShadow: {
        glow: '0 0 36px rgba(66, 230, 192, 0.10)',
        card: '0 8px 32px rgba(2, 6, 23, 0.45)',
      },
    },
  },
  plugins: [typography],
};

export default config;
