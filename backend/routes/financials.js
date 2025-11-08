import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const prismaPromise = getPrisma();
const router = express.Router();

router.use(requireAuth);

// --- Sales Orders ---
router.post('/sales-orders', requireRole('ADMIN', 'SALES', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { number, projectId, totalCents } = req.body;
  const so = await prisma.salesOrder.create({ data: { number, projectId: projectId || null, totalCents: Number(totalCents || 0) } });
  res.status(201).json({ salesOrder: so });
});

router.get('/sales-orders', async (req, res) => {
  const prisma = await prismaPromise;
  const items = await prisma.salesOrder.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ salesOrders: items });
});

router.post('/sales-orders/:id/post', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const so = await prisma.salesOrder.update({ where: { id: req.params.id }, data: { status: 'POSTED', postedAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: so.projectId, payload: { doc: 'SO', id: so.id, status: so.status } });
  res.json({ salesOrder: so });
});

router.post('/sales-orders/:id/pay', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const so = await prisma.salesOrder.update({ where: { id: req.params.id }, data: { status: 'PAID', paidAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: so.projectId, payload: { doc: 'SO', id: so.id, status: so.status } });
  res.json({ salesOrder: so });
});

// --- Invoices ---
router.post('/invoices', requireRole('ADMIN', 'SALES', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { number, projectId, totalCents } = req.body;
  const inv = await prisma.invoice.create({ data: { number, projectId: projectId || null, totalCents: Number(totalCents || 0) } });
  res.status(201).json({ invoice: inv });
});

router.get('/invoices', async (req, res) => {
  const prisma = await prismaPromise;
  const items = await prisma.invoice.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ invoices: items });
});

router.post('/invoices/:id/post', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: 'POSTED', postedAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: inv.projectId, payload: { doc: 'INV', id: inv.id, status: inv.status } });
  res.json({ invoice: inv });
});

router.post('/invoices/:id/pay', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: 'PAID', paidAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: inv.projectId, payload: { doc: 'INV', id: inv.id, status: inv.status } });
  res.json({ invoice: inv });
});

// --- Purchase Orders ---
router.post('/purchase-orders', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { number, projectId, totalCents } = req.body;
  const po = await prisma.purchaseOrder.create({ data: { number, projectId: projectId || null, totalCents: Number(totalCents || 0) } });
  res.status(201).json({ purchaseOrder: po });
});

router.get('/purchase-orders', async (req, res) => {
  const prisma = await prismaPromise;
  const items = await prisma.purchaseOrder.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ purchaseOrders: items });
});

// --- Vendor Bills ---
router.post('/vendor-bills', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const { number, projectId, totalCents } = req.body;
  const vb = await prisma.vendorBill.create({ data: { number, projectId: projectId || null, totalCents: Number(totalCents || 0) } });
  res.status(201).json({ vendorBill: vb });
});

router.get('/vendor-bills', async (req, res) => {
  const prisma = await prismaPromise;
  const items = await prisma.vendorBill.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ vendorBills: items });
});

// Finance KPIs
router.get('/dashboard/kpis', requireRole('ADMIN', 'SALES', 'MANAGER'), async (req, res) => {
  const prisma = await prismaPromise;
  const [revMonth, receivables, overdue, vendorBills, invoices] = await Promise.all([
    prisma.invoice.aggregate({ _sum: { totalCents: true }, where: { status: { in: ['POSTED', 'PAID'] }, postedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } } }),
    prisma.invoice.aggregate({ _sum: { totalCents: true }, where: { status: 'POSTED' } }),
    prisma.invoice.aggregate({ _count: true, where: { status: 'POSTED', postedAt: { lt: new Date(Date.now() - 30 * 86400000) } } }),
    prisma.vendorBill.aggregate({ _sum: { totalCents: true }, where: { status: { in: ['POSTED'] } } }),
    prisma.invoice.findMany({ take: 10, orderBy: { createdAt: 'desc' } }),
  ]);
  res.json({
    revenueMonthCents: revMonth._sum.totalCents || 0,
    receivablesCents: receivables._sum.totalCents || 0,
    overdueInvoices: overdue._count || 0,
    pendingVendorBillsCents: vendorBills._sum.totalCents || 0,
    recentInvoices: invoices,
  });
});

export default router;
