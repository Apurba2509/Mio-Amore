// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['node_modules/*', '.sprites/*', '.expo/*', 'android/*', 'ios/*', 'dist/*', 'builds/*', 'public/map-worker.mjs', 'workshop/**/*.py'] },
  // Tools that run on a computer, not in the app.
  { files: ['scripts/**', 'workshop/**', 'tests/**'], languageOptions: { globals: { Buffer: 'readonly', process: 'readonly' } } },
  {
    rules: {
      // These four only matter for the React Compiler, which this app does not use. The newest
      // value of something is kept in a ref on purpose, and shared values are changed on purpose.
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
      // Reads the package's list of names wrongly. TypeScript checks the same thing, correctly.
      'import/namespace': 'off',
      // require() is how React Native names pictures and sounds.
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);
