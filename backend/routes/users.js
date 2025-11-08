import express from 'express';
import bcrypt from 'bcryptjs';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
const router = express.Router();

router.use(requireAuth);

// Get current user profile
router.get('/me', async (req, res) => {
  const prisma = await getPrisma();
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, name: true, role: true } });
  res.json({ user });
});

// List users (accessible by ADMIN, MANAGER, and SALES for project/task assignment)
router.get('/', requireRole('ADMIN', 'MANAGER', 'SALES'), async (req, res) => {
  const prisma = await getPrisma();
  const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, createdAt: true } });
  res.json({ users });
});

// Admin create user
router.post('/', requireRole('ADMIN'), async (req, res) => {
  const prisma = await getPrisma();
  const { email, password, name, role } = req.body;

  // Check if user exists
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(400).json({ error: 'User already exists' });
  }

  // Hash password and create user
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hashedPassword, name, role: role || 'MEMBER' },
    select: { id: true, email: true, name: true, role: true, createdAt: true }
  });

  res.status(201).json({ user });
});

// Admin update role
router.patch('/:id/role', requireRole('ADMIN'), async (req, res) => {
  const prisma = await getPrisma();
  const { role } = req.body;
  const updated = await prisma.user.update({ where: { id: req.params.id }, data: { role } });
  res.json({ user: { id: updated.id, email: updated.email, name: updated.name, role: updated.role } });
});

export default router;
