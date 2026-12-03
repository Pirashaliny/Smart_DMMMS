module.exports = {
  root: true,
  env: { browser: true, es2022: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', 'node_modules', 'functions/node_modules', 'server/node_modules',
                   'server/**', 'functions/**', 'BPOST2LEAD-*/**', '.eslintrc.cjs'],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '18.3' } },
  plugins: ['react-refresh'],
  rules: {
    'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    'react/prop-types': 'off',
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
  overrides: [
    { files: ['functions/**/*.js'], env: { node: true, browser: false }, parserOptions: { sourceType: 'script' } },
    { files: ['tests/**/*.mjs', 'scripts/**/*.mjs', '*.config.js'], env: { node: true } },
  ],
}
