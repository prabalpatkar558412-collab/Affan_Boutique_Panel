import test from 'node:test';
import assert from 'node:assert/strict';
import { getAppBaseUrl, isAllowedAppOrigin } from '../lib/origin.ts';

function request(url, headers) {
  return { url, headers: new Headers(headers) };
}

test('accepts the configured loopback origin when Next reports the other loopback hostname', () => {
  const env = { APP_URL: 'http://127.0.0.1:3001', NODE_ENV: 'development' };
  assert.equal(
    isAllowedAppOrigin(
      request('http://localhost:3001/api/auth', {
        origin: 'http://127.0.0.1:3001',
        host: 'localhost:3001',
      }),
      env,
    ),
    true,
  );
  assert.equal(
    isAllowedAppOrigin(
      request('http://127.0.0.1:3001/api/auth', {
        origin: 'http://localhost:3001',
        host: '127.0.0.1:3001',
      }),
      env,
    ),
    true,
  );
});

test('rejects local origins using a different port or a non-loopback hostname', () => {
  const env = { APP_URL: 'http://127.0.0.1:3001', NODE_ENV: 'development' };
  assert.equal(
    isAllowedAppOrigin(
      request('http://127.0.0.1:3001/api/auth', {
        origin: 'http://localhost:3000',
        host: '127.0.0.1:3001',
      }),
      env,
    ),
    false,
  );
  assert.equal(
    isAllowedAppOrigin(
      request('https://evil.example/api/auth', {
        origin: 'https://evil.example',
        host: 'evil.example',
      }),
      env,
    ),
    false,
  );
});

test('uses forwarded public host and protocol only when they match an authorized Vercel origin', () => {
  const env = {
    APP_URL: 'https://admin.affanboutique.com',
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    VERCEL_PROJECT_PRODUCTION_URL: 'affan-boutique.vercel.app',
    VERCEL_URL: 'affan-boutique-abc123.vercel.app',
  };
  assert.equal(
    isAllowedAppOrigin(
      request('http://localhost:3000/api/auth', {
        origin: 'https://affan-boutique.vercel.app',
        host: 'localhost:3000',
        'x-forwarded-host': 'affan-boutique.vercel.app',
        'x-forwarded-proto': 'https',
      }),
      env,
    ),
    true,
  );
  assert.equal(
    isAllowedAppOrigin(
      request('http://localhost:3000/api/auth', {
        origin: 'https://evil.vercel.app',
        host: 'localhost:3000',
        'x-forwarded-host': 'evil.vercel.app',
        'x-forwarded-proto': 'https',
      }),
      env,
    ),
    false,
  );
});

test('does not allow Vercel preview URLs as production origins', () => {
  const env = {
    NODE_ENV: 'production',
    VERCEL_ENV: 'preview',
    VERCEL_PROJECT_PRODUCTION_URL: 'affan-boutique.vercel.app',
    VERCEL_URL: 'affan-boutique-preview-abc123.vercel.app',
  };
  assert.equal(
    isAllowedAppOrigin(
      request('https://affan-boutique-preview-abc123.vercel.app/api/auth', {
        origin: 'https://affan-boutique-preview-abc123.vercel.app',
        host: 'affan-boutique-preview-abc123.vercel.app',
        'x-forwarded-proto': 'https',
      }),
      env,
    ),
    false,
  );
});

test('rejects absent, null, malformed, and path-bearing Origin headers', () => {
  const env = { APP_URL: 'https://admin.affanboutique.com', NODE_ENV: 'production' };
  for (const origin of [null, 'null', 'not-a-url', 'https://admin.affanboutique.com/path']) {
    assert.equal(
      isAllowedAppOrigin(
        request('https://admin.affanboutique.com/api/auth', {
          ...(origin === null ? {} : { origin }),
          host: 'admin.affanboutique.com',
        }),
        env,
      ),
      false,
    );
  }
});

test('selects the configured production URL for Auth redirects and local APP_URL for development', () => {
  const production = {
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    VERCEL_PROJECT_PRODUCTION_URL: 'affan-boutique.vercel.app',
  };
  assert.equal(
    getAppBaseUrl(request('http://localhost:3000/auth/confirm', { host: 'localhost:3000' }), production),
    'https://affan-boutique.vercel.app',
  );
  assert.equal(
    getAppBaseUrl(
      request('http://localhost:3001/auth/confirm', { host: 'localhost:3001' }),
      { APP_URL: 'http://127.0.0.1:3001', NODE_ENV: 'development' },
    ),
    'http://127.0.0.1:3001',
  );
});
