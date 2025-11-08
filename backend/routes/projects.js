import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';
const router = express.Router();

router.use(requireAuth);

// Create project (Admin + Manager)
router.post('/', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await getPrisma();
  const { title, description, client, budgetCents, startDate, endDate, managerId } = req.body;
  const project = await prisma.project.create({
    data: { title, description, client, budgetCents: budgetCents || 0, startDate: startDate ? new Date(startDate) : null, endDate: endDate ? new Date(endDate) : null, managerId: managerId || req.user.id },
    include: {
      manager: { select: { id: true, name: true, email: true } },
      _count: { select: { tasks: true, timesheets: true, members: true } }
    }
  });
  publishEvent({ type: 'project_progress', projectId: project.id, payload: { projectId: project.id, status: project.status } });
  res.status(201).json({ project });
});

// List projects (role filters)
router.get('/', async (req, res) => {
  const prisma = await getPrisma();
  let where = {};

  // ADMIN and SALES see all projects
  if (req.user.role === 'ADMIN' || req.user.role === 'SALES') {
    where = {};
  }
  // MANAGER sees projects they manage OR are members of
  else if (req.user.role === 'MANAGER') {
    where = {
      OR: [
        { managerId: req.user.id },
        { members: { some: { userId: req.user.id } } }
      ]
    };
  }
  // MEMBER sees only projects they are assigned to
  else if (req.user.role === 'MEMBER') {
    where = { members: { some: { userId: req.user.id } } };
  }

  const projects = await prisma.project.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      manager: { select: { id: true, name: true } },
      _count: { select: { tasks: true, timesheets: true, members: true } }
    }
  });

  res.json({ projects });
});

// Get single project with members and tasks summary
router.get('/:id', async (req, res) => {
  const prisma = await getPrisma();
  const project = await prisma.project.findUnique({ where: { id: req.params.id }, include: { manager: true, members: { include: { user: { select: { id: true, name: true, role: true } } } }, tasks: true } });
  if (!project) return res.status(404).json({ error: 'Not found' });
  res.json({ project });
});

// Update project
router.patch('/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await getPrisma();
  const { title, description, client, budgetCents, status, startDate, endDate } = req.body;
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: { title, description, client, budgetCents, status, startDate: startDate ? new Date(startDate) : null, endDate: endDate ? new Date(endDate) : null },
    include: {
      manager: { select: { id: true, name: true, email: true } },
      _count: { select: { tasks: true, timesheets: true, members: true } }
    }
  });
  publishEvent({ type: 'project_progress', projectId: project.id, payload: { projectId: project.id, status: project.status } });
  res.json({ project });
});

// Add member
router.post('/:id/members', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { userId, teamHead } = req.body;

    // Check if user exists
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if project exists
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Check if member already exists
    const existing = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: req.params.id,
          userId: userId
        }
      }
    });

    if (existing) {
      return res.status(400).json({ error: 'User is already a member of this project' });
    }

    // Create member
    const member = await prisma.projectMember.create({
      data: {
        projectId: req.params.id,
        userId,
        teamHead: !!teamHead
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    });

    res.status(201).json({ member });
  } catch (error) {
    console.error('Failed to add member:', error);
    res.status(500).json({ error: 'Failed to add member to project' });
  }
});

// Remove member
router.delete('/:id/members/:userId', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await getPrisma();
  await prisma.projectMember.delete({ where: { projectId_userId: { projectId: req.params.id, userId: req.params.userId } } });
  res.json({ success: true });
});

export default router;
