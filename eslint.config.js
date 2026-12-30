const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintConfigPrettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  eslintConfigPrettier,
  {
    ignores: [
      'dist/**',
      '.expo/**',
      'coverage/**',
      'android/**',
      'ios/**',
      'specs/**',
      'docs/**',
      '.specify/**',
      '.opencode/**',
      'content-sources/**',
      'supabase/**',
      'assets/**',
    ],
  },
  {
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs}', '*.config.{js,ts}'],
    rules: {
      'no-console': 'off',
    },
  },
]);
