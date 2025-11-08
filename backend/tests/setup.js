import { getPrisma } from '../utils/db.js';
afterAll(async () => {
  const prisma = await getPrisma();
  await prisma.$disconnect();
});
