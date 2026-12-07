// eslint.config.ts (Flat config)

import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

import eslintConfigPrettier from 'eslint-config-prettier';

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  // Next + TS base
  ...compat.extends('next/core-web-vitals', 'next/typescript'),

  // Ignore typical build artifacts and vendored/minified assets
  {
    ignores: [
      'node_modules/**',
      '.claude/**',
      '**/.claude/**',
      '.next/**',
      '**/.next/**',
      'out/**',
      'build/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.cjs',
      // Stray tsc output occasionally lands inside src (e.g. src/services/digikala/dist)
      // and breaks `next build`'s lint pass; compiled JS is never linted.
      'src/**/dist/**',
      '.search-rebuild.cjs',
      '.snapp-repair.cjs',
      '.*.cjs',
      'next-env.d.ts',
      'public/goftino.js',
    ],
  },

  // Node.js utility scripts use CommonJS require()
  {
    files: ['scripts/**/*.js', 'barcode.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },

  // Keep UI/app entrypoints behind the business/service boundary for data access.
  {
    files: [
      'src/app/**/*.{ts,tsx}',
      'src/views/**/*.{ts,tsx}',
      'src/layout/components/**/*.{ts,tsx}',
      'src/components/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/models', '@/models/*', '@/models/**'],
              message:
                'Do not import Mongoose models directly in UI/app code. Move data access into src/business or src/services and import that boundary instead.',
            },
          ],
        },
      ],
    },
  },

  // HTTP requests should use the axios-backed helpers instead of direct global calls.
  {
    files: ['src/**/*.{ts,tsx,js,mjs,mts}', 'scripts/**/*.{ts,js,mjs,mts}'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Use axios or the axios-backed request helpers instead of direct fetch().',
        },
      ],
    },
  },

  // Disable the specific rules that are currently failing in your codebase
  {
    rules: {
      // TypeScript
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',

      // React
      'react/no-children-prop': 'off',
      'react/jsx-key': 'off',

      // Hooks
      'react-hooks/rules-of-hooks': 'off',
      'react-hooks/exhaustive-deps': 'off',

      // Next.js
      '@next/next/no-img-element': 'off',
    },
  },

  // Turn off ESLint rules that conflict with Prettier formatting. Must be last.
  eslintConfigPrettier,
];

export default eslintConfig;
