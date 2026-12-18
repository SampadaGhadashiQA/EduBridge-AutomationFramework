import eslint from '@eslint/js';
import babelParser from '@babel/eslint-parser';

export default [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'downloads/**',
      'reports/**',
      'allure-results/**',
      'blob-report/**',
      'test-results/**',
    ],
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          presets: [['@babel/preset-typescript', { ignoreExtensions: true }]],
        },
        sourceType: 'module',
        ecmaVersion: 'latest',
      },
    },
    rules: {
      ...eslint.configs.recommended.rules,
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      'preserve-caught-error': 'off',
    },
  },
];
