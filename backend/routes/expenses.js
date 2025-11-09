// import express from 'express';
// import multer from 'multer';
// import path from 'path';
// import fs from 'fs';
// import { fileURLToPath } from 'url';
// import { getPrisma } from '../utils/db.js';
// import { requireAuth, requireRole } from '../middleware/auth.js';
// import { publishEvent } from '../websocket/index.js';

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// const prismaPromise = getPrisma();
// const router = express.Router();
// router.use(requireAuth);

// // Ensure uploads directory exists
// const uploadsDir = path.join(process.cwd(), 'backend', 'uploads');
// if (!fs.existsSync(uploadsDir)) {
//   fs.mkdirSync(uploadsDir, { recursive: true });
// }

// // Configure multer with custom storage
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, uploadsDir);
//   },
//   filename: function (req, file, cb) {
//     // Generate unique filename with original extension
//     const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
//     const ext = path.extname(file.originalname);
//     cb(null, file.fieldname + '-' + uniqueSuffix + ext);
//   }
// });

// const upload = multer({
//   storage: storage,
//   limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
//   fileFilter: function (req, file, cb) {
//     // Accept images and PDFs only
//     const allowedTypes = /jpeg|jpg|png|pdf/;
//     const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
//     const mimetype = allowedTypes.test(file.mimetype);

//     if (mimetype && extname) {
//       return cb(null, true);
//     } else {
//       cb(new Error('Only images (JPEG, JPG, PNG) and PDF files are allowed!'));
//     }
//   }
// });

// // Submit expense (member + manager + admin)
// router.post('/', requireRole('ADMIN', 'MANAGER', 'MEMBER'), upload.single('receipt'), async (req, res) => {
//   try {
//     const prisma = await prismaPromise;
//     const { projectId, taskId, description, amountCents, billable } = req.body;

//     // Store the path relative to the uploads endpoint
//     const receiptPath = req.file ? `/uploads/${req.file.filename}` : null;

//     const expense = await prisma.expense.create({
//       data: {
//         userId: req.user.id,
//         projectId: projectId || null,
//         taskId: taskId || null,
//         description,
//         amountCents: Number(amountCents),
//         billable: billable === 'true' || billable === true,
//         receiptPath: receiptPath,
//         status: 'SUBMITTED', // Submit directly for approval
//       },
//       include: { user: true, project: true, task: true }
//     });

//     publishEvent({
//       type: 'expense_created',
//       projectId: expense.projectId,
//       userId: expense.userId,
//       payload: { expenseId: expense.id }
//     });

//     res.status(201).json({ expense });
//   } catch (error) {
//     console.error('Error creating expense:', error);
//     res.status(500).json({ error: 'Failed to create expense' });
//   }
// });

// // List expenses (role scope + advanced filtering)
// router.get('/', async (req, res) => {
//   const prisma = await prismaPromise;

//   // Extract query parameters for filtering
//   const {
//     search,
//     status,
//     projectId,
//     taskId,
//     userId,
//     billable,
//     amountMin,
//     amountMax,
//     createdFrom,
//     createdTo,
//     sortBy = 'createdAt',
//     sortOrder = 'desc',
//     page = '1',
//     pageSize = '50'
//   } = req.query;

//   // Base WHERE clause for role-based access
//   let baseWhere = {};

//   // MEMBER sees only their own expenses
//   if (req.user.role === 'MEMBER') {
//     baseWhere.userId = req.user.id;
//   }
//   // ADMIN, MANAGER, and SALES see all expenses
//   // SALES needs to see expenses to generate invoices for billable expenses

//   // Build dynamic filters
//   const filters = [];

//   // Search filter (description)
//   if (search && search.trim()) {
//     filters.push({
//       description: { contains: search.trim(), mode: 'insensitive' }
//     });
//   }

//   // Status filter
//   if (status && status !== 'ALL') {
//     if (status.includes(',')) {
//       // Multiple statuses
//       filters.push({ status: { in: status.split(',') } });
//     } else {
//       filters.push({ status });
//     }
//   }

//   // Project filter
//   if (projectId) {
//     if (projectId === 'NULL') {
//       filters.push({ projectId: null });
//     } else {
//       filters.push({ projectId: String(projectId) });
//     }
//   }

//   // Task filter
//   if (taskId) {
//     if (taskId === 'NULL') {
//       filters.push({ taskId: null });
//     } else {
//       filters.push({ taskId: String(taskId) });
//     }
//   }

//   // User filter (for admins/managers to filter by specific user)
//   if (userId && req.user.role !== 'MEMBER') {
//     filters.push({ userId: String(userId) });
//   }

//   // Billable filter
//   if (billable !== undefined && billable !== '' && billable !== 'ALL') {
//     filters.push({ billable: billable === 'true' });
//   }

//   // Amount range filters (convert to cents)
//   if (amountMin) {
//     filters.push({ amountCents: { gte: parseInt(amountMin) * 100 } });
//   }
//   if (amountMax) {
//     filters.push({ amountCents: { lte: parseInt(amountMax) * 100 } });
//   }

//   // Date range filters
//   if (createdFrom) {
//     filters.push({ createdAt: { gte: new Date(createdFrom) } });
//   }
//   if (createdTo) {
//     filters.push({ createdAt: { lte: new Date(createdTo) } });
//   }

//   // Combine base WHERE with filters
//   const where = filters.length > 0
//     ? { AND: [baseWhere, ...filters] }
//     : baseWhere;

//   // Pagination
//   const pageNum = parseInt(page);
//   const size = parseInt(pageSize);
//   const skip = (pageNum - 1) * size;

//   // Sorting
//   const orderBy = {};
//   if (sortBy === 'user.name') {
//     orderBy.user = { name: sortOrder };
//   } else if (sortBy === 'project.title') {
//     orderBy.project = { title: sortOrder };
//   } else {
//     orderBy[sortBy] = sortOrder;
//   }

//   const [expenses, total] = await Promise.all([
//     prisma.expense.findMany({
//       where,
//       orderBy,
//       skip,
//       take: size,
//       include: {
//         user: { select: { id: true, name: true, email: true } },
//         project: { select: { id: true, title: true } },
//         task: { select: { id: true, title: true } },
//         approvedBy: { select: { id: true, name: true } }
//       }
//     }),
//     prisma.expense.count({ where })
//   ]);

//   res.json({
//     expenses,
//     pagination: {
//       currentPage: pageNum,
//       pageSize: size,
//       totalItems: total,
//       totalPages: Math.ceil(total / size)
//     }
//   });
// });

// // Update expense status
// router.patch('/:id', async (req, res) => {
//   const prisma = await prismaPromise;
//   const { status } = req.body;
//   const expense = await prisma.expense.update({
//     where: { id: req.params.id },
//     data: { status },
//     include: { user: true, project: true, task: true, approvedBy: true }
//   });
//   publishEvent({ type: 'expense_status', projectId: expense.projectId, userId: expense.userId, payload: { expenseId: expense.id, status: expense.status } });
//   res.json({ expense });
// });

// // Approve/Reject/Reimburse with PATCH (unified endpoint)
// router.patch('/:id/approve', requireRole('ADMIN', 'MANAGER', 'SALES'), async (req, res) => {
//   const prisma = await prismaPromise;
//   const { status } = req.body; // Can be APPROVED, REJECTED, or REIMBURSED

//   // Role-based status restrictions
//   if (status === 'REIMBURSED' && !['ADMIN', 'SALES'].includes(req.user.role)) {
//     return res.status(403).json({ error: 'Only ADMIN or SALES can mark expenses as reimbursed' });
//   }

//   if ((status === 'APPROVED' || status === 'REJECTED') && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
//     return res.status(403).json({ error: 'Only ADMIN or MANAGER can approve/reject expenses' });
//   }

//   const updateData = { status };

//   // Only set approvedById for APPROVED and REJECTED statuses
//   if (status === 'APPROVED' || status === 'REJECTED') {
//     updateData.approvedById = req.user.id;
//   }

//   const exp = await prisma.expense.update({
//     where: { id: req.params.id },
//     data: updateData,
//     include: { user: true, project: true, task: true, approvedBy: true }
//   });
//   publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
//   res.json({ expense: exp });
// });

// // Legacy POST endpoints for backwards compatibility
// router.post('/:id/approve', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
//   const prisma = await prismaPromise;
//   const exp = await prisma.expense.update({
//     where: { id: req.params.id },
//     data: { status: 'APPROVED', approvedById: req.user.id },
//     include: { user: true, project: true, task: true, approvedBy: true }
//   });
//   publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
//   res.json({ expense: exp });
// });

// router.post('/:id/reject', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
//   const prisma = await prismaPromise;
//   const exp = await prisma.expense.update({
//     where: { id: req.params.id },
//     data: { status: 'REJECTED', approvedById: req.user.id },
//     include: { user: true, project: true, task: true, approvedBy: true }
//   });
//   publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
//   res.json({ expense: exp });
// });

// router.post('/:id/reimburse', requireRole('ADMIN', 'SALES'), async (req, res) => {
//   const prisma = await prismaPromise;
//   const exp = await prisma.expense.update({
//     where: { id: req.params.id },
//     data: { status: 'REIMBURSED' },
//     include: { user: true, project: true, task: true, approvedBy: true }
//   });
//   publishEvent({ type: 'expense_status', projectId: exp.projectId, userId: exp.userId, payload: { expenseId: exp.id, status: exp.status } });
//   res.json({ expense: exp });
// });

// // Download receipt endpoint
// router.get('/:id/receipt', async (req, res) => {
//   try {
//     const prisma = await prismaPromise;
//     const expense = await prisma.expense.findUnique({
//       where: { id: req.params.id },
//       include: { user: true }
//     });

//     if (!expense) {
//       return res.status(404).json({ error: 'Expense not found' });
//     }

//     // Check permissions: users can only download their own receipts unless they're ADMIN, MANAGER, or SALES
//     if (expense.userId !== req.user.id && !['ADMIN', 'MANAGER', 'SALES'].includes(req.user.role)) {
//       return res.status(403).json({ error: 'Not authorized to view this receipt' });
//     }

//     if (!expense.receiptPath) {
//       return res.status(404).json({ error: 'No receipt found for this expense' });
//     }

//     // Get the actual file path
//     const filename = path.basename(expense.receiptPath);
//     const filePath = path.join(uploadsDir, filename);

//     if (!fs.existsSync(filePath)) {
//       return res.status(404).json({ error: 'Receipt file not found' });
//     }

//     // Send file with proper headers
//     res.download(filePath, `expense-${expense.id}-receipt${path.extname(filename)}`);
//   } catch (error) {
//     console.error('Error downloading receipt:', error);
//     res.status(500).json({ error: 'Failed to download receipt' });
//   }
// });

// export default router;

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

    // Validate amount
    const amount = parseFloat(amountCents);
    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Valid amount is required' });
    }

    // Convert to cents
    const amountInCents = Math.round(amount * 100);

    // Store the path relative to the uploads endpoint
    const receiptPath = req.file ? `/uploads/${req.file.filename}` : null;

    const expense = await prisma.expense.create({
      data: {
        userId: req.user.id,
        projectId: projectId || null,
        taskId: taskId || null,
        description: description && description.trim() ? description.trim() : null,
        amountCents: amountInCents,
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

// List expenses (role scope + advanced filtering)
router.get('/', async (req, res) => {
  const prisma = await prismaPromise;

  // Extract query parameters for filtering
  const {
    search,
    status,
    projectId,
    taskId,
    userId,
    billable,
    amountMin,
    amountMax,
    createdFrom,
    createdTo,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = '1',
    pageSize = '50'
  } = req.query;

  // Base WHERE clause for role-based access
  let baseWhere = {};

  // MEMBER sees only their own expenses
  if (req.user.role === 'MEMBER') {
    baseWhere.userId = req.user.id;
  }
  // MANAGER sees only expenses from projects they manage (excludes expenses without projects)
  else if (req.user.role === 'MANAGER') {
    baseWhere.AND = [
      { projectId: { not: null } }, // Only expenses with projects
      { project: { managerId: req.user.id } } // Only their managed projects
    ];
  }
  // ADMIN and SALES see all expenses
  // SALES needs to see expenses to generate invoices for billable expenses from all projects

  // Build dynamic filters
  const filters = [];

  // Search filter (description)
  if (search && search.trim()) {
    filters.push({
      description: { contains: search.trim(), mode: 'insensitive' }
    });
  }

  // Status filter
  if (status && status !== 'ALL') {
    if (status.includes(',')) {
      // Multiple statuses
      filters.push({ status: { in: status.split(',') } });
    } else {
      filters.push({ status });
    }
  }

  // Project filter
  if (projectId) {
    if (projectId === 'NULL') {
      filters.push({ projectId: null });
    } else {
      filters.push({ projectId: String(projectId) });
    }
  }

  // Task filter
  if (taskId) {
    if (taskId === 'NULL') {
      filters.push({ taskId: null });
    } else {
      filters.push({ taskId: String(taskId) });
    }
  }

  // User filter (for admins/managers to filter by specific user)
  if (userId && req.user.role !== 'MEMBER') {
    filters.push({ userId: String(userId) });
  }

  // Billable filter
  if (billable !== undefined && billable !== '' && billable !== 'ALL') {
    filters.push({ billable: billable === 'true' });
  }

  // Amount range filters (convert to cents)
  if (amountMin) {
    filters.push({ amountCents: { gte: parseInt(amountMin) * 100 } });
  }
  if (amountMax) {
    filters.push({ amountCents: { lte: parseInt(amountMax) * 100 } });
  }

  // Date range filters
  if (createdFrom) {
    filters.push({ createdAt: { gte: new Date(createdFrom) } });
  }
  if (createdTo) {
    filters.push({ createdAt: { lte: new Date(createdTo) } });
  }

  // Combine base WHERE with filters
  const where = filters.length > 0
    ? { AND: [baseWhere, ...filters] }
    : baseWhere;

  // Pagination
  const pageNum = parseInt(page);
  const size = parseInt(pageSize);
  const skip = (pageNum - 1) * size;

  // Sorting
  const orderBy = {};
  if (sortBy === 'user.name') {
    orderBy.user = { name: sortOrder };
  } else if (sortBy === 'project.title') {
    orderBy.project = { title: sortOrder };
  } else {
    orderBy[sortBy] = sortOrder;
  }

  const [expenses, total] = await Promise.all([
    prisma.expense.findMany({
      where,
      orderBy,
      skip,
      take: size,
      include: {
        user: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, title: true } },
        task: { select: { id: true, title: true } },
        approvedBy: { select: { id: true, name: true } }
      }
    }),
    prisma.expense.count({ where })
  ]);

  res.json({
    expenses,
    pagination: {
      currentPage: pageNum,
      pageSize: size,
      totalItems: total,
      totalPages: Math.ceil(total / size)
    }
  });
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

  // Get the expense first to check project ownership
  const expense = await prisma.expense.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!expense) {
    return res.status(404).json({ error: 'Expense not found' });
  }

  // Role-based status restrictions
  if (status === 'REIMBURSED' && !['ADMIN', 'SALES'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only ADMIN or SALES can mark expenses as reimbursed' });
  }

  if ((status === 'APPROVED' || status === 'REJECTED') && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only ADMIN or MANAGER can approve/reject expenses' });
  }

  // ✅ NEW: Project manager restriction for non-admin approvals
  if (status === 'APPROVED' || status === 'REJECTED') {
    // Only allow managers to approve expenses for their projects, or admin for any expense
    if (req.user.role === 'MANAGER') {
      if (!expense.project || expense.project.managerId !== req.user.id) {
        return res.status(403).json({
          error: 'Managers can only approve expenses for projects they manage. This expense belongs to a project managed by a different manager.'
        });
      }
    }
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

  // Get the expense first to check project ownership
  const expense = await prisma.expense.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!expense) {
    return res.status(404).json({ error: 'Expense not found' });
  }

  // ✅ NEW: Project manager restriction for non-admin approvals
  if (req.user.role === 'MANAGER') {
    if (!expense.project || expense.project.managerId !== req.user.id) {
      return res.status(403).json({
        error: 'Managers can only approve expenses for projects they manage. This expense belongs to a project managed by a different manager.'
      });
    }
  }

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

  // Get the expense first to check project ownership
  const expense = await prisma.expense.findUnique({
    where: { id: req.params.id },
    include: { project: true }
  });

  if (!expense) {
    return res.status(404).json({ error: 'Expense not found' });
  }

  // ✅ NEW: Project manager restriction for non-admin rejections
  if (req.user.role === 'MANAGER') {
    if (!expense.project || expense.project.managerId !== req.user.id) {
      return res.status(403).json({
        error: 'Managers can only reject expenses for projects they manage. This expense belongs to a project managed by a different manager.'
      });
    }
  }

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

// OCR endpoint - Extract expense data from receipt image
router.post('/ocr', requireRole('ADMIN', 'MANAGER', 'MEMBER'), upload.single('receipt'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No receipt image provided' });
    }

    const { processReceipt } = await import('../utils/ocr.js');
    const filePath = path.join(uploadsDir, req.file.filename);

    // Process the receipt
    const result = await processReceipt(filePath);

    if (!result.success) {
      return res.status(400).json({
        error: result.error || 'Failed to process receipt',
        rawText: result.rawText,
      });
    }

    const { parsedData, rawText } = result;

    // Convert amount to cents
    const amountCents = parsedData.amount ? Math.round(parsedData.amount * 100) : null;

    // Format response
    const response = {
      success: true,
      extractedData: {
        amountCents: amountCents,
        amount: parsedData.amount,
        date: parsedData.date ? parsedData.date.toISOString() : null,
        merchant: parsedData.merchant,
        description: parsedData.description || parsedData.merchant,
        tax: parsedData.tax,
        subtotal: parsedData.subtotal,
        total: parsedData.total,
        itemizedTotal: parsedData.itemizedTotal,
        items: parsedData.items || [],
        itemCount: parsedData.items ? parsedData.items.length : 0,
      },
      rawText: rawText.substring(0, 1000), // Limit raw text length
      confidence: parsedData.items && parsedData.items.length > 0 ? 'high' : 'medium',
    };

    res.json(response);
  } catch (error) {
    console.error('OCR processing error:', error);
    res.status(500).json({ error: 'Failed to process receipt image', details: error.message });
  }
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
