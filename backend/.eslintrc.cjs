module.exports = {
  env: { node: true, es2022: true },
  extends: ['eslint:recommended', 'plugin:node/recommended', 'prettier'],
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  ignorePatterns: ['tests/**/*.test.js', 'tests/setup.js'],
  rules: {
    'node/no-unsupported-features/es-syntax': 'off',
  },
  overrides: [
    {
      files: ['tests/**/*.spec.js'],
      rules: {
        'node/no-unpublished-import': 'off',
      },
    },
  ],
};
