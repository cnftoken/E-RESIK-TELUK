import { dirname } from 'path';
import { fileURLToPath } from 'url';
import pluginPrettier from 'eslint-plugin-prettier';
import pluginImport from 'eslint-plugin-import-x';
import pluginJsxA11y from 'eslint-plugin-jsx-a11y';
import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import pluginTailwindcss from 'eslint-plugin-tailwindcss';
import tseslint from 'typescript-eslint';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      '*.config.js',
      '*.config.ts',
      'next-env.d.ts',
      'scripts/**',
      'drizzle/**',
      'public/**',
      '.local-storage/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
    },
    settings: {
      react: {
        version: '19.3',
      },
      tailwindcss: {
        cssConfigPath: './src/app/globals.css',
      },
    },
    plugins: {
      prettier: pluginPrettier,
      import: pluginImport,
      'jsx-a11y': pluginJsxA11y,
      react: pluginReact,
      'react-hooks': pluginReactHooks,
      tailwindcss: pluginTailwindcss,
      '@typescript-eslint': tseslint.plugin,
    },
    rules: {
      'prettier/prettier': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-explicit-any': [
        'error',
        {
          ignoreRestArgs: true,
        },
      ],
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/triple-slash-reference': 'off',
      'import/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'type',
          ],
          pathGroups: [
            {
              pattern: '@/**',
              group: 'internal',
            },
          ],
          pathGroupsExcludedImportTypes: [],
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
          'newlines-between': 'always',
        },
      ],
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'jsx-a11y/anchor-is-valid': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-noninteractive-element-interactions': 'warn',
      'tailwindcss/no-custom-classname': [
        'warn',
        {
          whitelist: [
            'btn',
            'btn-primary',
            'btn-secondary',
            'btn-outline',
            'btn-ghost',
            'btn-destructive',
            'btn-sm',
            'btn-lg',
            'btn-xs',
            'animate-in',
            'animate-out',
            'fade-in-0',
            'fade-out-0',
            'zoom-in-95',
            'zoom-out-95',
            'slide-in-from-top-2',
            'slide-in-from-bottom-2',
            'slide-in-from-left-2',
            'slide-in-from-right-2',
            'classValues',
            'no-print',
            'bg-warning',
            'bg-warning/10',
            'text-warning',
            'scrollbar-hide',
          ],
        },
      ],
      'tailwindcss/enforces-shorthand': 'warn',
    },
  },
];
