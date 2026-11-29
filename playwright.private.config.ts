import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests-private',outputDir:'test-results-private',timeout:90000,expect:{timeout:15000},
  use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',headless:true,trace:'retain-on-failure'},
  webServer:{command:'npm run preview -- --port 4173',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI,timeout:45000}
});
