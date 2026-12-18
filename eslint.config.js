const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'android/*', 'ios/*', 'scripts/*'] },
  {
    rules: {
      // Sheets reset their form when opened and screens show a loading state before fetching.
      // Both are deliberate, cheap one-off updates; keep the rule visible as a warning only.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['**/__tests__/**', 'test/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off', 'import/first': 'off' },
  },
]);
