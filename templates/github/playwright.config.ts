import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error('Set E2E_BASE_URL to an explicitly authorized local or isolated preview origin');
const target = new URL(baseURL);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname);
if (!['https:', 'http:'].includes(target.protocol) || target.username || target.password ||
    target.pathname !== '/' || target.search || target.hash) {
  throw new Error('Use an HTTP(S) origin without path, query, fragment or embedded credentials');
}
if (!local) {
  if (target.protocol !== 'https:' || !process.env.PREVIEW_ORIGIN || !process.env.PRODUCTION_ORIGIN ||
      target.origin !== new URL(process.env.PREVIEW_ORIGIN).origin ||
      target.origin === new URL(process.env.PRODUCTION_ORIGIN).origin) {
    throw new Error('Remote tests require an exact reviewed isolated preview origin, never production');
  }
  // The trusted resolver must separately verify provider deployment SHA and isolation.
}
const full = process.env.FULL_LAYOUT_MATRIX === 'true';
const browsers = [
  {name:'chromium', device:devices['Desktop Chrome']},
  {name:'firefox', device:devices['Desktop Firefox']},
  {name:'webkit', device:devices['Desktop Safari']},
];
const viewports = [
  {name:'phone-portrait', width:390, height:844},
  {name:'phone-landscape', width:844, height:390},
  {name:'tablet-portrait', width:768, height:1024},
  {name:'tablet-landscape', width:1024, height:768},
  {name:'desktop', width:1440, height:900},
];
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  workers: process.env.CI ? 2 : 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL:target.origin, trace:'off', screenshot:'off', video:'off' },
  projects: browsers.flatMap(b => (full ? viewports : [viewports[0],viewports[4]]).map(v => ({
    name:b.name+'-'+v.name, use:{...b.device, viewport:{width:v.width,height:v.height}},
  }))),
  reporter:'list',
});
