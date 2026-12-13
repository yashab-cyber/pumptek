import type { Config } from 'tailwindcss';
const config: Config = { content: ['./app/**/*.{ts,tsx}','./components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#080B12', panel:'#101722', line:'#202B3A', mint:'#54E6C1', muted:'#91A0B5' }, boxShadow: { glow:'0 0 40px rgba(84,230,193,.12)' } } }, plugins: [require('@tailwindcss/typography')] };
export default config;
