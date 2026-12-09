import {defineConfig} from '@playwright/test';
import base from './playwright.private.config';
export default defineConfig({
  ...base,
  testMatch:'**/scroll-spine.spec.ts',
  outputDir:'test-results-scroll-spine',
  projects:[
    {name:'firefox',use:{browserName:'firefox'}},
    {name:'webkit',use:{browserName:'webkit'}},
  ],
});
