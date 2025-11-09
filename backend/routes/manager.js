import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('ADMIN', 'MANAGER'));

// Manager Dashboard KPIs
router.get('/dashboard/kpis', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    // Get projects managed by this user
    const where = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    // Get project IDs first
    const projectIds = await prisma.project.findMany({
      where,
      select: { id: true },
    }).then((projects) => projects.map((p) => p.id));

    const [
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      teamMembers,
      pendingTimesheets,
      pendingExpenses,
      totalBudget,
    ] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.count({ where: { ...where, status: 'ACTIVE' } }),
      prisma.task.count({ where: { projectId: { in: projectIds } } }),
      prisma.task.count({ where: { projectId: { in: projectIds }, state: 'DONE' } }),
      prisma.projectMember.findMany({
        where: { projectId: { in: projectIds } },
        select: { userId: true },
        distinct: ['userId'],
      }).then((members) => members.length),
      prisma.timesheet.count({
        where: { projectId: { in: projectIds }, status: 'SUBMITTED' },
      }),
      prisma.expense.count({
        where: {
          AND: [
            { projectId: { not: null } }, // Only expenses with projects
            { project: { managerId: userId } }, // Only projects managed by this user
            { status: 'SUBMITTED' }
          ]
        },
      }),
      prisma.project.aggregate({
        where,
        _sum: { budgetCents: true },
      }),
    ]);

    res.json({
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      teamMembers,
      pendingTimesheets,
      pendingExpenses,
      totalBudgetCents: totalBudget._sum.budgetCents || 0,
    });
  } catch (error) {
    console.error('Error fetching manager KPIs:', error);
    res.status(500).json({ error: 'Failed to fetch manager KPIs' });
  }
});

// Projects by Status
router.get('/analytics/projects-by-status', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const where = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    const statusCounts = await prisma.project.groupBy({
      by: ['status'],
      where,
      _count: { id: true },
      _sum: { budgetCents: true },
    });

    const data = statusCounts.map((item) => ({
      status: item.status,
      count: item._count.id,
      budget: item._sum.budgetCents || 0,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching projects by status:', error);
    res.status(500).json({ error: 'Failed to fetch projects by status' });
  }
});

// Tasks by State
router.get('/analytics/tasks-by-state', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    const projectIds = await prisma.project
      .findMany({
        where: projectWhere,
        select: { id: true },
      })
      .then((projects) => projects.map((p) => p.id));

    const stateCounts = await prisma.task.groupBy({
      by: ['state'],
      where: { projectId: { in: projectIds } },
      _count: { id: true },
    });

    const data = stateCounts.map((item) => ({
      state: item.state,
      count: item._count.id,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching tasks by state:', error);
    res.status(500).json({ error: 'Failed to fetch tasks by state' });
  }
});

// Tasks by Priority
router.get('/analytics/tasks-by-priority', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    const projectIds = await prisma.project
      .findMany({
        where: projectWhere,
        select: { id: true },
      })
      .then((projects) => projects.map((p) => p.id));

    const priorityCounts = await prisma.task.groupBy({
      by: ['priority'],
      where: { projectId: { in: projectIds } },
      _count: { id: true },
    });

    const data = priorityCounts.map((item) => ({
      priority: item.priority,
      count: item._count.id,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching tasks by priority:', error);
    res.status(500).json({ error: 'Failed to fetch tasks by priority' });
  }
});

// Team Performance - Hours logged by team member (last 30 days)
router.get('/analytics/team-performance', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    const projectIds = await prisma.project
      .findMany({
        where: projectWhere,
        select: { id: true },
      })
      .then((projects) => projects.map((p) => p.id));

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const timesheets = await prisma.timesheet.findMany({
      where: {
        projectId: { in: projectIds },
        date: { gte: thirtyDaysAgo },
        status: 'APPROVED',
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    const memberHours = {};
    timesheets.forEach((ts) => {
      const memberId = ts.user.id;
      const memberName = ts.user.name;
      if (!memberHours[memberId]) {
        memberHours[memberId] = { name: memberName, hours: 0, billableHours: 0 };
      }
      memberHours[memberId].hours += ts.hours;
      if (ts.billable) {
        memberHours[memberId].billableHours += ts.hours;
      }
    });

    const data = Object.values(memberHours)
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 10); // Top 10 performers

    res.json({ data });
  } catch (error) {
    console.error('Error fetching team performance:', error);
    res.status(500).json({ error: 'Failed to fetch team performance' });
  }
});

// Monthly Hours Logged (last 6 months)
router.get('/analytics/monthly-hours', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    // Get project IDs once
    const projectIds = await prisma.project
      .findMany({
        where: projectWhere,
        select: { id: true },
      })
      .then((projects) => projects.map((p) => p.id));

    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const [hours, billableHours] = await Promise.all([
        prisma.timesheet.aggregate({
          _sum: { hours: true },
          where: {
            projectId: { in: projectIds },
            date: { gte: date, lt: nextMonth },
            status: 'APPROVED',
          },
        }),
        prisma.timesheet.aggregate({
          _sum: { hours: true },
          where: {
            projectId: { in: projectIds },
            date: { gte: date, lt: nextMonth },
            status: 'APPROVED',
            billable: true,
          },
        }),
      ]);

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        totalHours: hours._sum.hours || 0,
        billableHours: billableHours._sum.hours || 0,
      });
    }

    res.json({ data: months });
  } catch (error) {
    console.error('Error fetching monthly hours:', error);
    res.status(500).json({ error: 'Failed to fetch monthly hours' });
  }
});

// Project Progress Over Time (Tasks completed per month)
router.get('/analytics/project-progress', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    // Get project IDs once
    const projectIds = await prisma.project
      .findMany({
        where: projectWhere,
        select: { id: true },
      })
      .then((projects) => projects.map((p) => p.id));

    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const [completedTasks, createdTasks] = await Promise.all([
        prisma.task.count({
          where: {
            projectId: { in: projectIds },
            state: 'DONE',
            updatedAt: { gte: date, lt: nextMonth },
          },
        }),
        prisma.task.count({
          where: {
            projectId: { in: projectIds },
            createdAt: { gte: date, lt: nextMonth },
          },
        }),
      ]);

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        completed: completedTasks,
        created: createdTasks,
      });
    }

    res.json({ data: months });
  } catch (error) {
    console.error('Error fetching project progress:', error);
    res.status(500).json({ error: 'Failed to fetch project progress' });
  }
});

// Top Projects by Task Count
router.get('/analytics/top-projects', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    const projectWhere = {
      OR: [{ managerId: userId }, { members: { some: { userId: userId } } }],
    };

    const projects = await prisma.project.findMany({
      where: projectWhere,
      include: {
        _count: {
          select: {
            tasks: true,
            members: true,
            timesheets: true,
          },
        },
      },
      take: 20,
    });

    // Sort by task count and take top 10
    projects.sort((a, b) => b._count.tasks - a._count.tasks);
    const topProjects = projects.slice(0, 10);

    const data = topProjects.map((p) => ({
      title: p.title,
      client: p.client || 'No Client',
      taskCount: p._count.tasks,
      memberCount: p._count.members,
      timesheetCount: p._count.timesheets,
      status: p.status,
      budget: p.budgetCents,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching top projects:', error);
    res.status(500).json({ error: 'Failed to fetch top projects' });
  }
});

// Pending Approvals - Only for projects managed by this manager
router.get('/analytics/pending-approvals', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const userId = req.user.id;

    // Only get projects managed by this user (not member projects)
    const managedProjectIds = await prisma.project.findMany({
      where: { managerId: userId }, // Only projects they manage
      select: { id: true }
    }).then(projects => projects.map(p => p.id));

    const [pendingTimesheets, pendingExpenses] = await Promise.all([
      prisma.timesheet.findMany({
        where: {
          projectId: { in: managedProjectIds },
          status: 'SUBMITTED',
        },
        include: {
          user: { select: { id: true, name: true } },
          project: { select: { id: true, title: true } },
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.expense.findMany({
        where: {
          AND: [
            { projectId: { not: null } }, // Only expenses with projects
            { project: { managerId: userId } }, // Only projects managed by this user
            { status: 'SUBMITTED' }
          ]
        },
        include: {
          user: { select: { id: true, name: true } },
          project: { select: { id: true, title: true } },
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      timesheets: pendingTimesheets,
      expenses: pendingExpenses,
    });
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    res.status(500).json({ error: 'Failed to fetch pending approvals' });
  }
});

export default router;

