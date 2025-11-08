import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('ADMIN'));

// Admin Dashboard KPIs - All data across the system
router.get('/dashboard/kpis', async (req, res) => {
  try {
    const prisma = await getPrisma();

    const [
      totalUsers,
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      totalInvoices,
      totalRevenue,
      pendingApprovals,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.project.count({ where: { status: 'ACTIVE' } }),
      prisma.task.count(),
      prisma.task.count({ where: { state: 'DONE' } }),
      prisma.invoice.count({ where: { status: { in: ['POSTED', 'PAID'] } } }),
      prisma.invoice.aggregate({
        _sum: { totalCents: true },
        where: { status: { in: ['POSTED', 'PAID'] } },
      }),
      Promise.all([
        prisma.timesheet.count({ where: { status: 'SUBMITTED' } }),
        prisma.expense.count({ where: { status: 'SUBMITTED' } }),
      ]).then(([timesheets, expenses]) => timesheets + expenses),
    ]);

    res.json({
      totalUsers,
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      totalInvoices,
      totalRevenueCents: totalRevenue._sum.totalCents || 0,
      pendingApprovals,
    });
  } catch (error) {
    console.error('Error fetching admin KPIs:', error);
    res.status(500).json({ error: 'Failed to fetch admin KPIs' });
  }
});

// Users by Role
router.get('/analytics/users-by-role', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const roleCounts = await prisma.user.groupBy({
      by: ['role'],
      _count: { id: true },
    });

    const data = roleCounts.map((item) => ({
      role: item.role,
      count: item._count.id,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching users by role:', error);
    res.status(500).json({ error: 'Failed to fetch users by role' });
  }
});

// Monthly Revenue (same as sales)
router.get('/analytics/monthly-revenue', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const months = [];
    const now = new Date();

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const revenue = await prisma.invoice.aggregate({
        _sum: { totalCents: true },
        where: {
          status: { in: ['POSTED', 'PAID'] },
          postedAt: {
            gte: date,
            lt: nextMonth,
          },
        },
      });

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        revenue: revenue._sum.totalCents || 0,
      });
    }

    res.json({ data: months });
  } catch (error) {
    console.error('Error fetching monthly revenue:', error);
    res.status(500).json({ error: 'Failed to fetch monthly revenue data' });
  }
});

// Revenue by Client (same as sales)
router.get('/analytics/revenue-by-client', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const invoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['POSTED', 'PAID'] },
        postedAt: { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
      },
      include: {
        project: {
          select: { client: true },
        },
      },
    });

    const clientRevenue = {};
    invoices.forEach((inv) => {
      const client = inv.project?.client || 'No Client';
      clientRevenue[client] = (clientRevenue[client] || 0) + inv.totalCents;
    });

    const data = Object.entries(clientRevenue)
      .map(([client, revenue]) => ({ client, revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    res.json({ data });
  } catch (error) {
    console.error('Error fetching revenue by client:', error);
    res.status(500).json({ error: 'Failed to fetch revenue by client data' });
  }
});

// Invoice Status Breakdown (same as sales)
router.get('/analytics/invoice-status', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const statusCounts = await prisma.invoice.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalCents: true },
    });

    const data = statusCounts.map((item) => ({
      status: item.status,
      count: item._count.id,
      amount: item._sum.totalCents || 0,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching invoice status:', error);
    res.status(500).json({ error: 'Failed to fetch invoice status data' });
  }
});

// Sales Pipeline (same as sales)
router.get('/analytics/sales-pipeline', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const pipeline = await prisma.salesOrder.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalCents: true },
    });

    const data = pipeline.map((item) => ({
      status: item.status,
      count: item._count.id,
      amount: item._sum.totalCents || 0,
    }));

    res.json({ data });
  } catch (error) {
    console.error('Error fetching sales pipeline:', error);
    res.status(500).json({ error: 'Failed to fetch sales pipeline data' });
  }
});

// Revenue vs Expenses (same as sales)
router.get('/analytics/revenue-vs-expenses', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const [revenue, expenses] = await Promise.all([
        prisma.invoice.aggregate({
          _sum: { totalCents: true },
          where: {
            status: { in: ['POSTED', 'PAID'] },
            postedAt: { gte: date, lt: nextMonth },
          },
        }),
        prisma.vendorBill.aggregate({
          _sum: { totalCents: true },
          where: {
            status: { in: ['POSTED', 'PAID'] },
            postedAt: { gte: date, lt: nextMonth },
          },
        }),
      ]);

      months.push({
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        revenue: revenue._sum.totalCents || 0,
        expenses: expenses._sum.totalCents || 0,
      });
    }

    res.json({ data: months });
  } catch (error) {
    console.error('Error fetching revenue vs expenses:', error);
    res.status(500).json({ error: 'Failed to fetch revenue vs expenses data' });
  }
});

// Projects by Status
router.get('/analytics/projects-by-status', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const statusCounts = await prisma.project.groupBy({
      by: ['status'],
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
    const stateCounts = await prisma.task.groupBy({
      by: ['state'],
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

// All Pending Approvals
router.get('/analytics/pending-approvals', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const [pendingTimesheets, pendingExpenses] = await Promise.all([
      prisma.timesheet.findMany({
        where: { status: 'SUBMITTED' },
        include: {
          user: { select: { id: true, name: true } },
          project: { select: { id: true, title: true } },
        },
        take: 20,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.expense.findMany({
        where: { status: 'SUBMITTED' },
        include: {
          user: { select: { id: true, name: true } },
          project: { select: { id: true, title: true } },
        },
        take: 20,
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

// Recent Activity Summary
router.get('/analytics/recent-activity', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const [recentProjects, recentTasks, recentInvoices] = await Promise.all([
      prisma.project.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          manager: { select: { name: true } },
          _count: { select: { tasks: true, members: true } },
        },
      }),
      prisma.task.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { title: true } },
          assignee: { select: { name: true } },
        },
      }),
      prisma.invoice.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { title: true, client: true } },
        },
      }),
    ]);

    res.json({
      recentProjects,
      recentTasks,
      recentInvoices,
    });
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({ error: 'Failed to fetch recent activity' });
  }
});

export default router;

