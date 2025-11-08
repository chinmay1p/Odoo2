import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { getPrisma } from '../utils/db.js';

const hasDb = !!process.env.DATABASE_URL;
const maybe = hasDb ? test : test.skip;

async function signup(role = 'MANAGER') {
  const email = `proj_${Date.now()}@test.com`;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email, password: 'Password123!', name: 'Proj User', role });
  return res.headers['set-cookie'];
}

maybe('projects: manager can create and list project', async () => {
  const cookies = await signup('MANAGER');
  const createRes = await request(app)
    .post('/api/projects')
    .set('Cookie', cookies)
    .send({ title: 'NodeTest Project', budgetCents: 12345 });
  assert.equal(createRes.status, 201);
  const listRes = await request(app).get('/api/projects').set('Cookie', cookies);
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.body.projects));
});

test.after(async () => {
  if (!hasDb) return;
  const prisma = await getPrisma();
  await prisma.refreshToken.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});
