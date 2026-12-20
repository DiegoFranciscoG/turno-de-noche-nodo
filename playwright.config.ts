import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const inCi = Boolean(process.env.CI);
// En local se usa el Chrome instalado; en CI, el Chromium que descarga Playwright.
const channel = inCi ? undefined : 'chrome';
const browser = channel ? { channel } : {};
const phone = { ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, ...browser };
const performanceSpec = /performance\.spec\.ts/;

export default defineConfig({
  testDir: 'tests/e2e',
  // El 3D se dibuja por software sin GPU: cada prueba necesita más margen que el habitual.
  // En CI, las que caminan por el edificio dibujan más de mil cuadros y rondan el minuto.
  timeout: inCi ? 120_000 : 60_000,
  fullyParallel: true,
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    // Sin capturas en la traza: fotografiar el canvas 3D en cada paso vuelve lentas las pruebas.
    trace: { mode: 'retain-on-failure', screenshots: false },
  },
  // Siempre contra el build de producción: así se prueba la CSP real.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !inCi,
    timeout: 180_000,
  },
  projects: [
    { name: 'movil', testIgnore: performanceSpec, use: phone },
    {
      name: 'escritorio',
      testIgnore: performanceSpec,
      use: { ...devices['Desktop Chrome'], ...browser },
    },
    // Al final y sin otras pruebas en paralelo: compartir la CPU falsearía los FPS.
    // En CI no hay GPU, así que la medición solo se hace en local.
    ...(inCi
      ? []
      : [
          {
            name: 'rendimiento',
            testMatch: performanceSpec,
            dependencies: ['movil', 'escritorio'],
            use: phone,
          },
        ]),
  ],
});
