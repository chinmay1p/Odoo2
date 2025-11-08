import request from 'supertest';
import app from '../app.js';
import { getPrisma } from '../utils/db.js';

describe('Auth flow', () => {
  const prismaPromise = getPrisma();
  afterAll(async () => {
    const prisma = await prismaPromise;
    await prisma.refreshToken.deleteMany();
    await prisma.user.deleteMany();
  });
  test('signup creates user and sets cookies', async () => {
    const email = `user_${Date.now()}@test.com`;
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ email, password: 'Password123!', name: 'Test User', role: 'MANAGER' })
      .expect(201);
    expect(res.body.user).toBeDefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  test('login works with created user', async () => {
    const email = `user_${Date.now()}@test.com`;
    await request(app)
      .post('/api/auth/signup')
      .send({ email, password: 'Password123!', name: 'Test User', role: 'MEMBER' })
      .expect(201);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    expect(res.body.user.email).toBe(email);
  });
});
