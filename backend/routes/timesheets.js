import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const prismaPromise = getPrisma();
const router = express.Router();

router.use(requireAuth);

// Member logs time
router.post('/', requireRole('ADMIN', 'MANAGER', 'MEMBER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { projectId, taskId, date, hours, billable } = req.body;
  const ts = await prisma.timesheet.create({
    data: { userId: req.user.id, projectId, taskId: taskId || null, date: new Date(date), hours: Number(hours || 0), billable: !!billable },
    include: { project: true, task: true, user: true }
  });
  res.status(201).json({ timesheet: ts });
});

// List my timesheets or project
router.get('/', async (req, res) => {
  const prisma = await prismaPromise;
  const { projectId, userId } = req.query;
  const where = {};
  if (projectId) where.projectId = String(projectId);
  if (userId) where.userId = String(userId);
  if (!projectId && !userId) where.userId = req.user.id;
  const items = await prisma.timesheet.findMany({
    where,
    orderBy: { date: 'desc' },
    include: { project: true, task: true, user: true, approvedBy: true }
  });
  res.json({ timesheets: items });
});

// Update timesheet (for status changes like submitting)
router.patch('/:id', async (req, res) => {
  const prisma = await prismaPromise;
  const { status } = req.body;
  const updated = await prisma.timesheet.update({
    where: { id: req.params.id },
    data: { status },
    include: { project: true, task: true, user: true, approvedBy: true }
  });
  res.json({ timesheet: updated });
});

// Approve/Reject (Manager only for their projects) - using PATCH with status in body
router.patch('/:id/approve', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { status } = req.body; // Can be APPROVED or REJECTED

  // Get the timesheet first to check project ownership
  const timesheet = await prisma.timesheet.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!timesheet) {
    return res.status(404).json({ error: 'Timesheet not found' });
  }

  // Only allow managers to approve timesheets for their projects, or admin for any project
  if (req.user.role !== 'ADMIN' && timesheet.project.managerId !== req.user.id) {
    return res.status(403).json({ error: 'Only the project manager can approve this timesheet' });
  }

  const approved = await prisma.timesheet.update({
    where: { id: req.params.id },
    data: { status, approvedById: req.user.id, approvedAt: new Date() },
    include: { project: true, task: true, user: true, approvedBy: true }
  });
  publishEvent({ type: 'timesheet_approval', projectId: approved.projectId, userId: approved.userId, payload: { timesheetId: approved.id, status: approved.status } });
  res.json({ timesheet: approved });
});

router.post('/:id/approve', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;

  // Get the timesheet first to check project ownership
  const timesheet = await prisma.timesheet.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!timesheet) {
    return res.status(404).json({ error: 'Timesheet not found' });
  }

  // Only allow managers to approve timesheets for their projects, or admin for any project
  if (req.user.role !== 'ADMIN' && timesheet.project.managerId !== req.user.id) {
    return res.status(403).json({ error: 'Only the project manager can approve this timesheet' });
  }

  const approved = await prisma.timesheet.update({
    where: { id: req.params.id },
    data: { status: 'APPROVED', approvedById: req.user.id, approvedAt: new Date() },
    include: { project: true, task: true, user: true, approvedBy: true }
  });
  publishEvent({ type: 'timesheet_approval', projectId: approved.projectId, userId: approved.userId, payload: { timesheetId: approved.id, status: approved.status } });
  res.json({ timesheet: approved });
});

router.post('/:id/reject', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;

  // Get the timesheet first to check project ownership
  const timesheet = await prisma.timesheet.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!timesheet) {
    return res.status(404).json({ error: 'Timesheet not found' });
  }

  // Only allow managers to reject timesheets for their projects, or admin for any project
  if (req.user.role !== 'ADMIN' && timesheet.project.managerId !== req.user.id) {
    return res.status(403).json({ error: 'Only the project manager can reject this timesheet' });
  }

  const rejected = await prisma.timesheet.update({
    where: { id: req.params.id },
    data: { status: 'REJECTED', approvedById: req.user.id, approvedAt: new Date() },
    include: { project: true, task: true, user: true, approvedBy: true }
  });
  publishEvent({ type: 'timesheet_approval', projectId: rejected.projectId, userId: rejected.userId, payload: { timesheetId: rejected.id, status: rejected.status } });
  res.json({ timesheet: rejected });
});

// Analytics summary
router.get('/analytics/summary', async (req, res) => {
  const prisma = await prismaPromise;
  const { projectId, userId } = req.query;
  const where = {};
  if (projectId) where.projectId = String(projectId);
  if (userId) where.userId = String(userId);
  const records = await prisma.timesheet.findMany({ where });
  const total = records.reduce((a, r) => a + r.hours, 0);
  const billable = records.filter((r) => r.billable).reduce((a, r) => a + r.hours, 0);
  const billablePct = total ? Math.round((billable / total) * 100) : 0;
  const complianceRate = 100; // placeholder: no expected schedule reference
  res.json({ totalHours: total, billablePct, complianceRate });
});

export default router;
