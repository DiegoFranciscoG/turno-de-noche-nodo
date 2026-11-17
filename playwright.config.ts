import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const inCi = Boolean(process.env.CI);
// En local se usa el Chrome instalado; en CI, el Chromium que descarga Playwright.
const channel = inCi ? undefined : 'chrome';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  // Siempre contra el build de producción: así se prueba la CSP real.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !inCi,
    timeout: 180_000,
  },
  projects: [
    {
      name: 'movil',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 915, height: 412 },
        ...(channel ? { channel } : {}),
      },
    },
    {
      name: 'escritorio',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
});
