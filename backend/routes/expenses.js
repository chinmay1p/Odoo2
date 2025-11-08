import express from 'express';
import multer from 'multer';
import path from 'path';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const prismaPromise = getPrisma();
const router = express.Router();
router.use(requireAuth);

const upload = multer({ dest: path.join(process.cwd(), 'backend', 'uploads'), limits: { fileSize: 5 * 1024 * 1024 } });

// Submit expense (member + manager + admin)
router.post('/', requireRole('ADMIN', 'MANAGER', 'MEMBER'), upload.single('receipt'), async (req, res) => {
  const prisma = await prismaPromise;
  const { projectId, taskId, description, amountCents, billable } = req.body;
  const expense = await prisma.expense.create({
    data: {
      userId: req.user.id,
      projectId: projectId || null,
      taskId: taskId || null,
      description,
      amountCents: Number(amountCents),
      billable: !!billable,
      receiptPath: req.file?.filename || null,
    },
    include: { user: true, project: true, task: true }
  });
  res.status(201).json({ expense });
});

// List expenses (role scope)
router.get('/', async (req, res) => {
  const prisma = await prismaPromise;
  let where = {};
  // MEMBER sees only their own expenses
  if (req.user.role === 'MEMBER') {
    where.userId = req.user.id;
  }
  // ADMIN, MANAGER, and SALES see all expenses
  // SALES needs to see expenses to generate invoices for billable expenses
  if (req.query.projectId) where.projectId = String(req.query.projectId);
  const expenses = await prisma.expense.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  res.json({ expenses });
});

// Update expense status
router.patch('/:id', async (req, res) => {
  const prisma = await prismaPromise;
  const { status } = req.body;
  const expense = await prisma.expense.update({
    where: { id: req.params.id },
    data: { status },
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  publishEvent({ type: 'expense_status', projectId: expense.projectId, userId: expense.userId, payload: { expenseId: expense.id, status: expense.status } });
  res.json({ expense });
});

// Approve/Reject/Reimburse with PATCH (unified endpoint)
router.patch('/:id/approve', requireRole('ADMIN', 'MANAGER', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const { status } = req.body; // Can be APPROVED, REJECTED, or REIMBURSED

  // Role-based status restrictions
  if (status === 'REIMBURSED' && !['ADMIN', 'SALES'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only ADMIN or SALES can mark expenses as reimbursed' });
  }

  if ((status === 'APPROVED' || status === 'REJECTED') && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only ADMIN or MANAGER can approve/reject expenses' });
  }

  const updateData = { status };

  // Only set approvedById for APPROVED and REJECTED statuses
  if (status === 'APPROVED' || status === 'REJECTED') {
    updateData.approvedById = req.user.id;
  }

  const exp = await prisma.expense.update({
    where: { id: req.params.id },
    data: updateData,
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
  res.json({ expense: exp });
});

// Legacy POST endpoints for backwards compatibility
router.post('/:id/approve', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const exp = await prisma.expense.update({
    where: { id: req.params.id },
    data: { status: 'APPROVED', approvedById: req.user.id },
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
  res.json({ expense: exp });
});

router.post('/:id/reject', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const exp = await prisma.expense.update({
    where: { id: req.params.id },
    data: { status: 'REJECTED', approvedById: req.user.id },
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
  res.json({ expense: exp });
});

router.post('/:id/reimburse', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const exp = await prisma.expense.update({
    where: { id: req.params.id },
    data: { status: 'REIMBURSED' },
    include: { user: true, project: true, task: true, approvedBy: true }
  });
  publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
  res.json({ expense: exp });
});

export default router;
