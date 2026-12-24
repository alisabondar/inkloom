import { defineConfig, devices } from '@playwright/test';

// Smoke tests against a production build. Supabase is a placeholder address that refuses
// connections, so these cover what a signed-out visitor sees without any backend or AI keys.
const PORT = Number(process.env.E2E_PORT ?? 3100);
// signed-in.spec.ts runs against a server you started yourself.
const { SIGNED_IN_URL } = process.env;

export default defineConfig({
  testDir: 'e2e',
  // One approved image per name, made on Linux by .github/workflows/update-screenshots.yml.
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: SIGNED_IN_URL ?? `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: SIGNED_IN_URL ? undefined : {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    // Another project's server on this port would be tested instead of Inkloom.
    reuseExistingServer: false,
    // Real environment variables win over .env.local, so a local run is signed out too.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-placeholder',
      SUPABASE_SERVICE_ROLE_KEY: 'e2e-placeholder',
      DEV_AUTH_BYPASS: 'false',
    },
  },
});
