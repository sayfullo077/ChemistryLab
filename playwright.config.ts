import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173', trace: 'on-first-retry' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: true, timeout: 120_000 },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      // ixtiyoriy: o'rnatilgan Chrome'dan foydalanish (PW_CHROME_PATH=/path/to/chrome)
      launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {},
    },
  }],
});
