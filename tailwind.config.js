export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: '#FF700B', peach: '#FFEAD9', cloud: '#F7F8FA', sky: '#E9F1FF', mint: '#E3F6EC', ink: '#23262D' },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      boxShadow: { bubble: '0 10px 30px -12px rgba(255,112,11,0.28), 0 2px 6px rgba(35,38,45,0.05)' },
    },
  },
  plugins: [],
};
