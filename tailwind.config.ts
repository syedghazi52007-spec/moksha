import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0F0D0B',
        'obsidian-warm': '#191512',
        ivory: '#FAF6F0',
        champagne: '#EFE2CE',
        taupe: '#EAE0D2',
        gold: '#D6BE9C',
        'gold-bright': '#EBD8BC',
        'gold-dark': '#8E6E44',
        ink: '#1C1814',
        muted: '#655B51',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
