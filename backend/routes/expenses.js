import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prismaPromise = getPrisma();
const router = express.Router();
router.use(requireAuth);

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), 'backend', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer with custom storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename with original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    // Accept images and PDFs only
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, JPG, PNG) and PDF files are allowed!'));
    }
  }
});

// Submit expense (member + manager + admin)
router.post('/', requireRole('ADMIN', 'MANAGER', 'MEMBER'), upload.single('receipt'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const { projectId, taskId, description, amountCents, billable } = req.body;

    // Store the path relative to the uploads endpoint
    const receiptPath = req.file ? `/uploads/${req.file.filename}` : null;

    const expense = await prisma.expense.create({
      data: {
        userId: req.user.id,
        projectId: projectId || null,
        taskId: taskId || null,
        description,
        amountCents: Number(amountCents),
        billable: billable === 'true' || billable === true,
        receiptPath: receiptPath,
        status: 'SUBMITTED', // Submit directly for approval
      },
      include: { user: true, project: true, task: true }
    });

    publishEvent({
      type: 'expense_created',
      projectId: expense.projectId,
      userId: expense.userId,
      payload: { expenseId: expense.id }
    });

    res.status(201).json({ expense });
  } catch (error) {
    console.error('Error creating expense:', error);
    res.status(500).json({ error: 'Failed to create expense' });
  }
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

// Download receipt endpoint
router.get('/:id/receipt', async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const expense = await prisma.expense.findUnique({
      where: { id: req.params.id },
      include: { user: true }
    });

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    // Check permissions: users can only download their own receipts unless they're ADMIN, MANAGER, or SALES
    if (expense.userId !== req.user.id && !['ADMIN', 'MANAGER', 'SALES'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorized to view this receipt' });
    }

    if (!expense.receiptPath) {
      return res.status(404).json({ error: 'No receipt found for this expense' });
    }

    // Get the actual file path
    const filename = path.basename(expense.receiptPath);
    const filePath = path.join(uploadsDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Receipt file not found' });
    }

    // Send file with proper headers
    res.download(filePath, `expense-${expense.id}-receipt${path.extname(filename)}`);
  } catch (error) {
    console.error('Error downloading receipt:', error);
    res.status(500).json({ error: 'Failed to download receipt' });
  }
});

export default router;
