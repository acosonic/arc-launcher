// Theme colours are CSS variables (defaults in src/app.css) so a user theme
// can replace them at runtime. color-mix keeps Tailwind's opacity modifiers
// (bg-accent/20) working with any colour format a theme uses.
const themed = (name) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{svelte,ts,js}'],
  theme: {
    extend: {
      colors: {
        bg:      themed('bg'),
        surface: themed('surface'),
        border:  themed('border'),
        accent:  themed('accent'),
        'accent-h': themed('accent-hover'),
        muted:   themed('muted'),
        dim:     themed('dim'),
        fg:      themed('text'),
        bright:  themed('text-bright'),
        'on-accent': themed('on-accent'),
      },
    },
  },
  plugins: [],
}
