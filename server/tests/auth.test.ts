import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/user.model.js';
import * as authService from '../src/services/auth.service.js';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const validUser = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42' };

let app: ReturnType<typeof createApp>;

beforeEach(() => {
  app = createApp();
});

function getAuthCookie(res: request.Response): string | undefined {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cookies?.find((cookie) => cookie.startsWith('auth_token='));
}

function signToken(claims: { sub: string; exp?: number }, secret = JWT_SECRET) {
  return new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuer('ai-support-api')
    .setAudience('ai-support-client')
    .setExpirationTime(claims.exp ?? Math.floor(Date.now() / 1000) + 60)
    .sign(secret);
}

describe('POST /auth/signup', () => {
  it('creates the user, returns it without secrets and sets a secure session cookie', async () => {
    const res = await request(app).post('/auth/signup').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      createdAt: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const cookie = getAuthCookie(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\//);
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await request(app).post('/auth/signup').send(validUser);

    const stored = await User.findOne({ email: validUser.email }).select('+passwordHash');
    expect(stored?.passwordHash).toMatch(/^\$2[ab]\$/);
    expect(stored?.passwordHash).not.toContain(validUser.password);
  });

  it('normalises the email (trim + lowercase)', async () => {
    const res = await request(app)
      .post('/auth/signup')
      .send({ ...validUser, email: '  ADA@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('ada@example.com');
  });

  it('rejects a duplicate email regardless of case with 409', async () => {
    await request(app).post('/auth/signup').send(validUser);
    const res = await request(app)
      .post('/auth/signup')
      .send({ ...validUser, email: 'ADA@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('lets only one of two truly concurrent signups with the same email succeed', async () => {
    await User.init();

    const results = await Promise.allSettled([
      authService.signup(validUser),
      authService.signup(validUser),
    ]);

    const rejected = results.filter((result) => result.status === 'rejected');
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toMatchObject({ statusCode: 409, code: 'CONFLICT' });
    expect(await User.countDocuments({ email: validUser.email })).toBe(1);
  });

  it.each([
    ['missing name', { ...validUser, name: '   ' }, 'name'],
    ['invalid email', { ...validUser, email: 'not-an-email' }, 'email'],
    ['short password', { ...validUser, password: 'short' }, 'password'],
    ['password over 72 bytes', { ...validUser, password: 'é'.repeat(40) }, 'password'],
  ])('rejects %s with 400 and field details', async (_label, body, field) => {
    const res = await request(app).post('/auth/signup').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: field })]),
    );
  });

  it('ignores unexpected fields instead of persisting them', async () => {
    await request(app)
      .post('/auth/signup')
      .send({ ...validUser, role: 'admin' });

    const stored = await User.findOne({ email: validUser.email }).lean();
    expect(stored).not.toHaveProperty('role');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/auth/signup').send(validUser);
  });

  it('logs in with valid credentials and sets the cookie', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
    expect(getAuthCookie(res)).toBeDefined();
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email: validUser.email, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever-123' });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
      expect(getAuthCookie(res)).toBeUndefined();
    }
  });

  it('rate-limits repeated failed attempts with 429', async () => {
    const attempt = () =>
      request(app).post('/auth/login').send({ email: validUser.email, password: 'wrong-password' });

    for (let i = 0; i < 10; i++) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(blocked.headers['ratelimit-policy']).toBeDefined();
  });
});

describe('GET /auth/me', () => {
  it('returns the current user for a valid session', async () => {
    const agent = request.agent(app);
    await agent.post('/auth/signup').send(validUser);

    const res = await agent.get('/auth/me');

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
  });

  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects expired, forged and malformed tokens', async () => {
    const signup = await request(app).post('/auth/signup').send(validUser);
    const userId: string = signup.body.user.id;

    const tokens = {
      expired: await signToken({ sub: userId, exp: Math.floor(Date.now() / 1000) - 10 }),
      wrongSecret: await signToken(
        { sub: userId },
        new TextEncoder().encode('a-completely-different-secret-of-32-chars'),
      ),
      algNone: `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(
        JSON.stringify({ sub: userId }),
      ).toString('base64url')}.`,
      garbage: 'not-a-jwt',
    };

    for (const token of Object.values(tokens)) {
      const res = await request(app).get('/auth/me').set('Cookie', `auth_token=${token}`);
      expect(res.status).toBe(401);
    }
  });

  it('returns 401 and clears the cookie if the user no longer exists', async () => {
    const signup = await request(app).post('/auth/signup').send(validUser);
    const cookie = getAuthCookie(signup)!.split(';')[0]!;
    await User.deleteMany({});

    const res = await request(app).get('/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(401);
    expect(getAuthCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('POST /auth/logout', () => {
  it('clears the session cookie so the user is logged out', async () => {
    const agent = request.agent(app);
    await agent.post('/auth/signup').send(validUser);
    expect((await agent.get('/auth/me')).status).toBe(200);

    const res = await agent.post('/auth/logout');

    expect(res.status).toBe(204);
    expect(getAuthCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get('/auth/me')).status).toBe(401);
  });
});
