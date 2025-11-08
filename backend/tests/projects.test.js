import request from 'supertest';
import app from '../app.js';
import { getPrisma } from '../utils/db.js';

async function createUser(role = 'MANAGER') {
  const email = `proj_${role}_${Date.now()}@test.com`;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email, password: 'Password123!', name: role + ' User', role })
    .expect(201);
  const cookies = res.headers['set-cookie'];
  return { email, cookies };
}

function authReq(cookies) {
  return request(app).set('Cookie', cookies);
}

describe('Projects CRUD', () => {
  const prismaPromise = getPrisma();
  afterAll(async () => {
    const prisma = await prismaPromise;
    await prisma.projectMember.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
  });
  test('manager can create and list project', async () => {
    const { cookies } = await createUser('MANAGER');
    const createRes = await authReq(cookies)
      .post('/api/projects')
      .send({ title: 'Test Project', budgetCents: 100000 })
      .expect(201);
    expect(createRes.body.project.title).toBe('Test Project');
    const listRes = await authReq(cookies).get('/api/projects').expect(200);
    expect(listRes.body.projects.length).toBeGreaterThan(0);
  });
});
