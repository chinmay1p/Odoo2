import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';
import { parseRepoString, validateRepository } from '../utils/github.js';
const router = express.Router();

router.use(requireAuth);

// Create project (Admin + Manager)
router.post('/', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const prisma = await getPrisma();
    const {
      title,
      description,
      client,
      budgetCents,
      startDate,
      endDate,
      managerId,
      githubRepo,
      githubAutoCreateIssues,
      githubDefaultLabels,
      githubDefaultMilestone,
    } = req.body;

    // Parse and validate GitHub repository if provided
    let githubRepoOwner = null;
    let githubRepoName = null;

    if (githubRepo && typeof githubRepo === 'string' && githubRepo.trim()) {
      const repoInfo = parseRepoString(githubRepo.trim());
      if (!repoInfo) {
        return res.status(400).json({
          error:
            'Invalid GitHub repository format. Use "owner/repo" or "https://github.com/owner/repo"',
        });
      }

      // Validate repository exists and is accessible (only if GITHUB_TOKEN is set)
      try {
        const validation = await validateRepository(repoInfo.owner, repoInfo.repo);
        if (!validation.valid) {
          // If GitHub is not configured, allow creation but log warning
          if (validation.error && validation.error.includes('GitHub client not initialized')) {
            console.warn(
              'GitHub repository validation skipped: GitHub token not configured. Repository will be saved without validation.'
            );
            githubRepoOwner = repoInfo.owner;
            githubRepoName = repoInfo.repo;
          } else {
            return res.status(400).json({
              error: `Repository validation failed: ${validation.error}`,
            });
          }
        } else {
          githubRepoOwner = repoInfo.owner;
          githubRepoName = repoInfo.repo;
        }
      } catch (error) {
        // If validation fails due to missing token, allow creation
        console.warn('GitHub validation error:', error.message);
        githubRepoOwner = repoInfo.owner;
        githubRepoName = repoInfo.repo;
      }
    }

    // Normalize GitHub settings
    const normalizedAutoCreateIssues = githubAutoCreateIssues === true || githubAutoCreateIssues === 'true';
    const normalizedLabels = Array.isArray(githubDefaultLabels)
      ? githubDefaultLabels.filter((label) => label && typeof label === 'string')
      : githubDefaultLabels && typeof githubDefaultLabels === 'string'
        ? githubDefaultLabels.split(',').map((l) => l.trim()).filter(Boolean)
        : [];
    const normalizedMilestone =
      githubDefaultMilestone && typeof githubDefaultMilestone === 'string'
        ? githubDefaultMilestone.trim() || null
        : null;

    const project = await prisma.project.create({
      data: {
        title,
        description,
        client,
        budgetCents: budgetCents || 0,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        managerId: managerId || req.user.id,
        githubRepoOwner,
        githubRepoName,
        githubAutoCreateIssues: normalizedAutoCreateIssues,
        githubDefaultLabels: normalizedLabels,
        githubDefaultMilestone: normalizedMilestone,
      },
      include: {
        manager: { select: { id: true, name: true, email: true } },
        _count: { select: { tasks: true, timesheets: true, members: true } },
      },
    });
    publishEvent({
      type: 'project_progress',
      projectId: project.id,
      payload: { projectId: project.id, status: project.status },
    });
    res.status(201).json({ project });
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: error.message || 'Failed to create project' });
  }
});

// List projects (role filters + advanced filtering)
router.get('/', async (req, res) => {
  const prisma = await getPrisma();

  // Extract query parameters for filtering
  const {
    search,
    status,
    client,
    managerId,
    startDateFrom,
    startDateTo,
    endDateFrom,
    endDateTo,
    budgetMin,
    budgetMax,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = '1',
    pageSize = '50'
  } = req.query;

  // Base WHERE clause for role-based access
  let baseWhere = {};

  // ADMIN and SALES see all projects
  if (req.user.role === 'ADMIN' || req.user.role === 'SALES') {
    baseWhere = {};
  }
  // MANAGER sees projects they manage OR are members of
  else if (req.user.role === 'MANAGER') {
    baseWhere = {
      OR: [
        { managerId: req.user.id },
        { members: { some: { userId: req.user.id } } }
      ]
    };
  }
  // MEMBER sees only projects they are assigned to
  else if (req.user.role === 'MEMBER') {
    baseWhere = { members: { some: { userId: req.user.id } } };
  }

  // Build dynamic filters
  const filters = [];

  // Search filter (title, description, client)
  if (search && search.trim()) {
    filters.push({
      OR: [
        { title: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } },
        { client: { contains: search.trim(), mode: 'insensitive' } }
      ]
    });
  }

  // Status filter
  if (status && status !== 'ALL') {
    filters.push({ status });
  }

  // Client filter
  if (client && client.trim()) {
    filters.push({ client: { contains: client.trim(), mode: 'insensitive' } });
  }

  // Manager filter
  if (managerId) {
    filters.push({ managerId });
  }

  // Date range filters
  if (startDateFrom) {
    filters.push({ startDate: { gte: new Date(startDateFrom) } });
  }
  if (startDateTo) {
    filters.push({ startDate: { lte: new Date(startDateTo) } });
  }
  if (endDateFrom) {
    filters.push({ endDate: { gte: new Date(endDateFrom) } });
  }
  if (endDateTo) {
    filters.push({ endDate: { lte: new Date(endDateTo) } });
  }

  // Budget range filters
  if (budgetMin) {
    filters.push({ budgetCents: { gte: parseInt(budgetMin) * 100 } });
  }
  if (budgetMax) {
    filters.push({ budgetCents: { lte: parseInt(budgetMax) * 100 } });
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
  if (sortBy === 'manager.name') {
    orderBy.manager = { name: sortOrder };
  } else {
    orderBy[sortBy] = sortOrder;
  }

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy,
      skip,
      take: size,
      include: {
        manager: { select: { id: true, name: true } },
        tasks: { select: { state: true } },
        _count: { select: { tasks: true, timesheets: true, members: true, invoices: true } }
      }
    }),
    prisma.project.count({ where })
  ]);

  // Add task completion statistics to each project
  const projectsWithProgress = projects.map(project => {
    const totalTasks = project.tasks.length;
    const completedTasks = project.tasks.filter(t => t.state === 'DONE').length;
    const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Remove tasks array from response, keep only statistics
    const { tasks, ...projectData } = project;

    return {
      ...projectData,
      taskStats: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: project.tasks.filter(t => t.state === 'IN_PROGRESS').length,
        blocked: project.tasks.filter(t => t.state === 'BLOCKED').length,
        new: project.tasks.filter(t => t.state === 'NEW').length,
        progressPercentage
      }
    };
  });

  res.json({
    projects: projectsWithProgress,
    pagination: {
      currentPage: pageNum,
      pageSize: size,
      totalItems: total,
      totalPages: Math.ceil(total / size)
    }
  });
});

// Get single project with members and tasks summary
router.get('/:id', async (req, res) => {
  const prisma = await getPrisma();
  const project = await prisma.project.findUnique({
    where: { id: req.params.id },
    include: {
      manager: true,
      members: { include: { user: { select: { id: true, name: true, role: true } } } },
      tasks: { select: { id: true, title: true, state: true, priority: true, dueDate: true, assigneeId: true } },
      _count: { select: { tasks: true, timesheets: true, members: true, invoices: true } }
    }
  });
  if (!project) return res.status(404).json({ error: 'Not found' });

  // Add task completion statistics
  const totalTasks = project.tasks.length;
  const completedTasks = project.tasks.filter(t => t.state === 'DONE').length;
  const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const projectWithStats = {
    ...project,
    taskStats: {
      total: totalTasks,
      completed: completedTasks,
      inProgress: project.tasks.filter(t => t.state === 'IN_PROGRESS').length,
      blocked: project.tasks.filter(t => t.state === 'BLOCKED').length,
      new: project.tasks.filter(t => t.state === 'NEW').length,
      progressPercentage
    }
  };

  res.json({ project: projectWithStats });
});

// Update project
router.patch('/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await getPrisma();
  const { title, description, client, budgetCents, status, startDate, endDate, managerId } = req.body;
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: {
      title,
      description,
      client,
      budgetCents,
      status,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      ...(managerId !== undefined && { managerId })
    },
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
