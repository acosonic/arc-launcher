/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{svelte,ts,js}'],
  theme: {
    extend: {
      colors: {
        bg:      '#0d0d0f',
        surface: '#16161a',
        border:  '#222228',
        accent:  '#6c63ff',
        'accent-h': '#7c74ff',
        muted:   '#555566',
        dim:     '#888899',
      },
    },
  },
  plugins: [],
}
