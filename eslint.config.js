// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // False positive on `import type * as Transformers from '@huggingface/transformers'`.
    rules: { 'import/namespace': 'off' },
  },
  {
    ignores: ['dist/*', '.expo/*', 'models/*', 'data/*', '.agents/*'],
  },
]);
