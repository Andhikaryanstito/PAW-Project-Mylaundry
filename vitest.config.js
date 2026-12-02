const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'node',
    pool: 'threads',
    setupFiles: ['./tests/setup/test-setup.js'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'controllers/**/*.js',
        'services/**/*.js',
        'middlewares/**/*.js',
        'utils/**/*.js',
      ],
    },
  },
});
