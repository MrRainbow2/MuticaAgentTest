import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://localhost:5173'
  },
  webServer: [
    {
      command: 'npm --workspace backend run dev',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: true
    },
    {
      command: 'npm --workspace frontend run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true
    }
  ]
});
