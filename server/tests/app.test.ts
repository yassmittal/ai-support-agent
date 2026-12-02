import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('GET /health', () => {
  it('reports ok when the database is connected', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(typeof res.body.uptime).toBe('number');
  });

  it('returns 503 when the database is down', async () => {
    await mongoose.disconnect();
    try {
      const res = await request(app).get('/health');

      expect(res.status).toBe(503);
      expect(res.body).toMatchObject({ status: 'degraded', db: 'down' });
    } finally {
      await mongoose.connect(process.env.TEST_MONGO_URI!);
    }
  });
});

describe('cross-cutting behaviour', () => {
  it('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('generates a request id, or reuses a well-formed incoming one', async () => {
    const generated = await request(app).get('/health');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const forwarded = await request(app).get('/health').set('x-request-id', 'trace-123');
    expect(forwarded.headers['x-request-id']).toBe('trace-123');

    const malicious = await request(app).get('/health').set('x-request-id', '<script>x</script>');
    expect(malicious.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('error handling', () => {
  it('returns a consistent 404 body for unknown routes', async () => {
    const res = await request(app).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Route GET /does-not-exist not found',
    });
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/anything')
      .set('content-type', 'application/json')
      .send('{"broken": ');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects oversized bodies with 413', async () => {
    const res = await request(app)
      .post('/anything')
      .send({ message: 'x'.repeat(20 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('origin secret', () => {
  const secret = 's'.repeat(40);
  const guarded = createApp({ originSecret: secret });

  it.each([
    ['missing', undefined],
    ['wrong', 'x'.repeat(40)],
    ['a different length', 'short'],
  ])('rejects a request whose secret is %s with 403', async (_label, value) => {
    const req = request(guarded).get('/auth/me');
    const res = await (value === undefined ? req : req.set('x-origin-secret', value));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lets a request with the right secret through to the routes', async () => {
    const res = await request(guarded).get('/auth/me').set('x-origin-secret', secret);

    expect(res.status).toBe(401);
  });

  it('keeps /health open for uptime checks', async () => {
    const res = await request(guarded).get('/health');

    expect(res.status).toBe(200);
  });
});
