import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { resolveSiteOrigin } from '../scripts/site-origin.mjs';

test('an API address cannot become the public SEO origin', () => {
  const api = 'https://api.example.test/api';
  assert.equal(resolveSiteOrigin(api, api), 'https://fe-pet-care.vercel.app');
  assert.equal(resolveSiteOrigin('https://api.example.test', api), 'https://fe-pet-care.vercel.app');
});

test('an explicit frontend origin takes precedence over the Vercel default', () => {
  assert.equal(
    resolveSiteOrigin('https://shop.example.test/', 'https://api.example.test/api', 'project.vercel.app'),
    'https://shop.example.test',
  );
  assert.equal(resolveSiteOrigin(undefined, undefined, 'project.vercel.app'), 'https://project.vercel.app');
});
