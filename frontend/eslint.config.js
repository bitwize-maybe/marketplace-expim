import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import { sliceImports } from './lint/slice-imports.js';

export default tseslint.config(
  { ignores: ['dist/**'] },
  js.configs.recommended,
  { files: ['**/*.{ts,tsx}'], extends: tseslint.configs.recommended },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, architecture: { rules: { 'slice-imports': sliceImports } } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'architecture/slice-imports': 'error',
    },
  },
);
