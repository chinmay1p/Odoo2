import express from 'express';
import multer from 'multer';
import path from 'path';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const prismaPromise = getPrisma();
const router = express.Router();

router.use(requireAuth);

const upload = multer({
  dest: path.join(process.cwd(), 'backend', 'uploads'),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Create task (Manager/Admin)
router.post('/', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { projectId, title, description, assigneeId, dueDate, priority } = req.body;
  const task = await prisma.task.create({
    data: {
      projectId,
      title,
      description,
      assigneeId: assigneeId || null,
      dueDate: dueDate ? new Date(dueDate) : null,
      priority,
      createdById: req.user.id,
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true } },
      project: { select: { id: true, title: true } }
    }
  });
  publishEvent({ type: 'task_update', projectId, payload: { taskId: task.id, state: task.state } });
  res.status(201).json({ task });
});

// List tasks for project with advanced filtering
router.get('/project/:projectId', async (req, res) => {
  const prisma = await prismaPromise;
  
  // Extract query parameters for filtering
  const { 
    search, 
    state, 
    priority, 
    assigneeId,
    createdById,
    dueDateFrom, 
    dueDateTo,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = '1',
    pageSize = '100'
  } = req.query;

  // Build dynamic filters
  const filters = [{ projectId: req.params.projectId }];

  // Search filter (title, description)
  if (search && search.trim()) {
    filters.push({
      OR: [
        { title: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } }
      ]
    });
  }

  // State filter
  if (state && state !== 'ALL') {
    filters.push({ state });
  }

  // Priority filter
  if (priority && priority !== 'ALL') {
    filters.push({ priority });
  }

  // Assignee filter
  if (assigneeId) {
    if (assigneeId === 'UNASSIGNED') {
      filters.push({ assigneeId: null });
    } else {
      filters.push({ assigneeId });
    }
  }

  // Created by filter
  if (createdById) {
    filters.push({ createdById });
  }

  // Due date range filters
  if (dueDateFrom) {
    filters.push({ dueDate: { gte: new Date(dueDateFrom) } });
  }
  if (dueDateTo) {
    filters.push({ dueDate: { lte: new Date(dueDateTo) } });
  }

  const where = { AND: filters };

  // Pagination
  const pageNum = parseInt(page);
  const size = parseInt(pageSize);
  const skip = (pageNum - 1) * size;

  // Sorting
  const orderBy = {};
  if (sortBy === 'assignee.name') {
    orderBy.assignee = { name: sortOrder };
  } else {
    orderBy[sortBy] = sortOrder;
  }

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy,
      skip,
      take: size,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true } },
        project: { select: { id: true, title: true } }
      }
    }),
    prisma.task.count({ where })
  ]);

  res.json({ 
    tasks,
    pagination: {
      currentPage: pageNum,
      pageSize: size,
      totalItems: total,
      totalPages: Math.ceil(total / size)
    }
  });
});

// Update task (Manager/Admin) or member limited state change
router.patch('/:id', async (req, res) => {
  const prisma = await prismaPromise;
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task) return res.status(404).json({ error: 'Not found' });
  const { title, description, assigneeId, state, priority, dueDate } = req.body;
  let data = {};
  if (['ADMIN', 'MANAGER'].includes(req.user.role)) {
    data = { title, description, assigneeId, state, priority, dueDate: dueDate ? new Date(dueDate) : null };
  } else if (req.user.role === 'MEMBER') {
    // Members can only update state
    data = { state };
  }
  const updated = await prisma.task.update({
    where: { id: task.id },
    data,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true } },
      project: { select: { id: true, title: true } }
    }
  });
  publishEvent({ type: 'task_update', projectId: updated.projectId, payload: { taskId: updated.id, state: updated.state } });
  res.json({ task: updated });
});

// Upload attachment
router.post('/:id/attachments', upload.single('file'), async (req, res) => {
  const prisma = await prismaPromise;
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task) return res.status(404).json({ error: 'Not found' });
  if (!req.file) return res.status(400).json({ error: 'No file' });
  const att = await prisma.attachment.create({
    data: {
      taskId: task.id,
      path: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedById: req.user.id,
    },
  });
  res.status(201).json({ attachment: att });
});

export default router;
