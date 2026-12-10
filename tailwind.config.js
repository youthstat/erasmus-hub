export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#111111',
        sun: '#FFE600',
        neon: '#00E676',
        hot: '#FF4766',
        cobalt: '#2E5BFF',
        paper: 'var(--bg-paper)',
        mute: 'var(--text-mute)',
        surface: 'var(--bg-surface)',
        canvas: 'var(--bg-canvas)',
        line: 'var(--border-line)',
        fg: 'var(--text-fg)',
      },
      fontFamily: { sans: ['Space Grotesk', 'sans-serif'], mono: ['Space Mono', 'monospace'] },
      boxShadow: {
        b2: 'var(--shadow-b2)',
        b4: 'var(--shadow-b4)',
        b6: 'var(--shadow-b6)',
        b8: 'var(--shadow-b8)',
      },
    },
  },
};
