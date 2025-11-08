import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { getPrisma } from '../utils/db.js';

const hasDb = !!process.env.DATABASE_URL;

const maybe = hasDb ? test : test.skip;

maybe('auth: signup creates user and sets cookies', async () => {
  const email = `node_${Date.now()}@test.com`;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email, password: 'Password123!', name: 'Node Tester', role: 'MANAGER' });
  assert.equal(res.status, 201);
  assert.ok(res.headers['set-cookie']);
});

maybe('auth: login works with created user', async () => {
  const email = `node_${Date.now()}@test.com`;
  await request(app)
    .post('/api/auth/signup')
    .send({ email, password: 'Password123!', name: 'Node Tester 2', role: 'MEMBER' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, email);
});

test.after(async () => {
  if (!hasDb) return;
  const prisma = await getPrisma();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});
