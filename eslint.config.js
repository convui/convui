import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/.changeset/**',
      '**/pnpm-lock.yaml',
      'apps/docs/.vitepress/cache/**',
      'apps/docs/.vitepress/dist/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.{ts,tsx,vue}'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        extraFileExtensions: ['.vue'],
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
    },
  },
  {
    // Icon renders static, package-owned SVG strings (see prepare() in Icon.vue);
    // no consumer or model input ever reaches v-html.
    files: ['packages/ui/src/components/Icon.vue'],
    rules: {
      'vue/no-v-html': 'off',
    },
  },
  {
    // Package boundaries: protocol and core are framework- and DOM-free (see docs/architecture.md).
    files: ['packages/core/**/*.ts', 'packages/protocol/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['vue', '@vue/*', '@convui/vue', '@convui/ui'],
              message: '@convui/core and @convui/protocol must not depend on Vue or the UI layer.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage'].map(
          (name) => ({
            name,
            message: '@convui/core and @convui/protocol must not use browser-only globals.',
          }),
        ),
      ],
    },
  },
  {
    files: ['packages/protocol/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['vue', '@vue/*', '@convui/*'],
              message: '@convui/protocol is the lowest layer and must not import other packages.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/tests/**/*.{ts,tsx,vue}', '**/*.test.ts'],
    rules: {
      'vue/one-component-per-file': 'off',
    },
  },
  eslintConfigPrettier,
)
