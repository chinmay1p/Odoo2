import express from 'express';
import PDFDocument from 'pdfkit';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishEvent } from '../websocket/index.js';

const prismaPromise = getPrisma();
const router = express.Router();

router.use(requireAuth);

// --- Sales Orders ---
router.post('/sales-orders', requireRole('ADMIN', 'SALES'), async (req, res) => {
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

router.post('/sales-orders/:id/post', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const so = await prisma.salesOrder.update({ where: { id: req.params.id }, data: { status: 'POSTED', postedAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: so.projectId, payload: { doc: 'SO', id: so.id, status: so.status } });
  res.json({ salesOrder: so });
});

router.post('/sales-orders/:id/pay', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const so = await prisma.salesOrder.update({ where: { id: req.params.id }, data: { status: 'PAID', paidAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: so.projectId, payload: { doc: 'SO', id: so.id, status: so.status } });
  res.json({ salesOrder: so });
});

// --- Invoices ---
router.post('/invoices', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const { number, projectId, totalCents } = req.body;
  const inv = await prisma.invoice.create({ data: { number, projectId: projectId || null, totalCents: Number(totalCents || 0) } });
  res.status(201).json({ invoice: inv });
});

router.get('/invoices', async (req, res) => {
  const prisma = await prismaPromise;
  const items = await prisma.invoice.findMany({
    include: {
      project: {
        include: { manager: true }
      }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json({ invoices: items });
});

// Get project-wise invoice summary
router.get('/project-wise-invoices', async (req, res) => {
  try {
    const prisma = await prismaPromise;

    // Get all projects with their invoices
    const projects = await prisma.project.findMany({
      include: {
        manager: {
          select: { id: true, name: true }
        },
        invoices: {
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { title: 'asc' }
    });

    // Calculate summary for each project
    const projectSummaries = projects.map(project => {
      const invoices = project.invoices || [];

      const totalAmount = invoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
      const paidAmount = invoices
        .filter(inv => inv.status === 'PAID')
        .reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
      const draftAmount = invoices
        .filter(inv => inv.status === 'DRAFT')
        .reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
      const postedAmount = invoices
        .filter(inv => inv.status === 'POSTED')
        .reduce((sum, inv) => sum + (inv.totalCents || 0), 0);

      const invoiceDates = invoices
        .map(inv => new Date(inv.createdAt))
        .filter(date => !isNaN(date));

      return {
        id: project.id,
        title: project.title,
        client: project.client,
        status: project.status,
        manager: project.manager,
        budgetCents: project.budgetCents,
        invoiceCount: invoices.length,
        totalAmountCents: totalAmount,
        paidAmountCents: paidAmount,
        draftAmountCents: draftAmount,
        postedAmountCents: postedAmount,
        pendingAmountCents: totalAmount - paidAmount,
        latestInvoiceDate: invoiceDates.length > 0
          ? new Date(Math.max(...invoiceDates))
          : null,
        firstInvoiceDate: invoiceDates.length > 0
          ? new Date(Math.min(...invoiceDates))
          : null,
        invoices: invoices
      };
    });

    res.json({ projectSummaries });
  } catch (error) {
    console.error('Error fetching project-wise invoices:', error);
    res.status(500).json({ error: 'Failed to fetch project-wise invoices' });
  }
});

router.post('/invoices/:id/post', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: 'POSTED', postedAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: inv.projectId, payload: { doc: 'INV', id: inv.id, status: inv.status } });
  res.json({ invoice: inv });
});

router.post('/invoices/:id/pay', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: 'PAID', paidAt: new Date() } });
  publishEvent({ type: 'invoice_state', projectId: inv.projectId, payload: { doc: 'INV', id: inv.id, status: inv.status } });
  res.json({ invoice: inv });
});

// Generate invoice from expenses
router.post('/invoices/generate-from-expenses', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const { expenseIds, projectId } = req.body;

    if (!expenseIds || !Array.isArray(expenseIds) || expenseIds.length === 0) {
      return res.status(400).json({ error: 'expenseIds array is required' });
    }

    // Fetch the expenses to validate and calculate total
    const expenses = await prisma.expense.findMany({
      where: {
        id: { in: expenseIds },
        status: 'APPROVED',
        billable: true
      },
      include: { user: true, project: true }
    });

    if (expenses.length === 0) {
      return res.status(400).json({ error: 'No valid billable expenses found' });
    }

    // Calculate total from expenses
    const totalCents = expenses.reduce((sum, exp) => sum + exp.amountCents, 0);

    // Use the first expense's project or the provided projectId
    const invoiceProjectId = projectId || expenses[0].projectId;

    // Generate invoice number
    const invoiceCount = await prisma.invoice.count();
    const invoiceNumber = `INV-${String(invoiceCount + 1).padStart(5, '0')}`;

    // Create the invoice
    const invoice = await prisma.invoice.create({
      data: {
        number: invoiceNumber,
        projectId: invoiceProjectId,
        totalCents: totalCents,
        status: 'DRAFT'
      }
    });

    publishEvent({
      type: 'invoice_created',
      projectId: invoiceProjectId,
      payload: { invoiceId: invoice.id, expenseCount: expenses.length }
    });

    res.status(201).json({
      invoice,
      expenseCount: expenses.length,
      message: `Invoice created from ${expenses.length} expense(s)`
    });
  } catch (error) {
    console.error('Error generating invoice from expenses:', error);
    res.status(500).json({ error: 'Failed to generate invoice' });
  }
});

// Download invoice as PDF
router.get('/invoices/:id/pdf', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const invoice = await prisma.invoice.findUnique({
      where: { id: req.params.id },
      include: { project: true }
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Get related expenses if generated from expenses
    const expenses = await prisma.expense.findMany({
      where: {
        projectId: invoice.projectId,
        billable: true,
        status: 'APPROVED'
      },
      include: { user: true }
    });

    // Create PDF document
    const doc = new PDFDocument({ margin: 50 });

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.number}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Company Header
    doc.fontSize(20).text('OneFlow', { align: 'left' });
    doc.fontSize(10).text('Project Management System', { align: 'left' });
    doc.moveDown();

    // Invoice Title
    doc.fontSize(24).text('INVOICE', { align: 'center' });
    doc.moveDown();

    // Invoice Details
    doc.fontSize(12).text(`Invoice Number: ${invoice.number}`, { align: 'left' });
    doc.text(`Invoice Date: ${new Date(invoice.createdAt).toLocaleDateString()}`);
    doc.text(`Status: ${invoice.status}`);

    if (invoice.project) {
      doc.text(`Project: ${invoice.project.title}`);
      if (invoice.project.client) {
        doc.text(`Client: ${invoice.project.client}`);
      }
    }

    if (invoice.postedAt) {
      doc.text(`Posted Date: ${new Date(invoice.postedAt).toLocaleDateString()}`);
    }

    if (invoice.paidAt) {
      doc.text(`Paid Date: ${new Date(invoice.paidAt).toLocaleDateString()}`);
    }

    doc.moveDown(2);

    // Line items section
    if (expenses.length > 0) {
      doc.fontSize(14).text('Line Items:', { underline: true });
      doc.moveDown(0.5);

      // Table header
      const tableTop = doc.y;
      doc.fontSize(10)
        .text('Date', 50, tableTop, { width: 80 })
        .text('Description', 140, tableTop, { width: 200 })
        .text('Employee', 350, tableTop, { width: 100 })
        .text('Amount', 460, tableTop, { width: 90, align: 'right' });

      doc.moveDown();

      // Draw line
      doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
      doc.moveDown(0.5);

      // Line items
      let yPosition = doc.y;
      expenses.forEach((expense) => {
        if (yPosition > 700) {
          doc.addPage();
          yPosition = 50;
        }

        doc.fontSize(9)
          .text(new Date(expense.createdAt).toLocaleDateString(), 50, yPosition, { width: 80 })
          .text(expense.description || 'N/A', 140, yPosition, { width: 200 })
          .text(expense.user?.name || 'N/A', 350, yPosition, { width: 100 })
          .text(`₹${(expense.amountCents / 100).toFixed(2)}`, 460, yPosition, { width: 90, align: 'right' });

        yPosition += 25;
        doc.y = yPosition;
      });

      doc.moveDown();
      doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
      doc.moveDown(0.5);
    }

    // Total section
    doc.fontSize(14)
      .text('Total Amount:', 350, doc.y, { width: 100 })
      .text(`₹${(invoice.totalCents / 100).toFixed(2)}`, 460, doc.y, { width: 90, align: 'right' });

    doc.moveDown(3);

    // Footer
    doc.fontSize(10)
      .text('Thank you for your business!', { align: 'center' });

    doc.fontSize(8)
      .text('This is a computer-generated invoice', { align: 'center', color: 'gray' });

    // Finalize PDF
    doc.end();
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ error: 'Failed to generate PDF' });
  }
});

// --- Purchase Orders ---
router.post('/purchase-orders', requireRole('ADMIN'), async (req, res) => {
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
router.post('/vendor-bills', requireRole('ADMIN'), async (req, res) => {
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
router.get('/dashboard/kpis', requireRole('ADMIN', 'SALES'), async (req, res) => {
  const prisma = await prismaPromise;
  const [revMonth, receivables, overdue, vendorBills, invoices] = await Promise.all([
    prisma.invoice.aggregate({ _sum: { totalCents: true }, where: { status: { in: ['POSTED', 'PAID'] }, postedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } } }),
    prisma.invoice.aggregate({ _sum: { totalCents: true }, where: { status: 'POSTED' } }),
    prisma.invoice.aggregate({ _count: true, where: { status: 'POSTED', postedAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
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

// Sales Analytics - Monthly Revenue
router.get('/analytics/monthly-revenue', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const months = [];
    const now = new Date();

    // Get last 12 months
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

// Sales Analytics - Revenue by Client
router.get('/analytics/revenue-by-client', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const invoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['POSTED', 'PAID'] },
        postedAt: { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) }, // Last year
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
      .slice(0, 10); // Top 10 clients

    res.json({ data });
  } catch (error) {
    console.error('Error fetching revenue by client:', error);
    res.status(500).json({ error: 'Failed to fetch revenue by client data' });
  }
});

// Sales Analytics - Invoice Status Breakdown
router.get('/analytics/invoice-status', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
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

// Sales Analytics - Sales Pipeline (Sales Orders by Status)
router.get('/analytics/sales-pipeline', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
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

// Sales Analytics - Revenue vs Expenses (Last 6 months)
router.get('/analytics/revenue-vs-expenses', requireRole('ADMIN', 'SALES'), async (req, res) => {
  try {
    const prisma = await prismaPromise;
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

// Generate combined invoice PDF for a project
router.get('/projects/:projectId/combined-invoice', async (req, res) => {
  try {
    const prisma = await prismaPromise;
    const { projectId } = req.params;

    // Get project with invoices
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        manager: { select: { name: true, email: true } },
        invoices: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (!project.invoices || project.invoices.length === 0) {
      return res.status(400).json({
        error: 'No invoices found for this project. Please create invoices before downloading the combined PDF.'
      });
    }

    // Create PDF document
    const doc = new PDFDocument({ margin: 50 });

    // Set response headers for PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="combined_invoices_${project.title.replace(/[^a-z0-9]/gi, '_')}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // PDF Header
    doc.fontSize(20).text('Combined Invoice Report', { align: 'center' });
    doc.moveDown();

    // Project Information
    doc.fontSize(14).text(`Project: ${project.title}`, { underline: true });
    doc.fontSize(12)
       .text(`Client: ${project.client || 'N/A'}`)
       .text(`Manager: ${project.manager?.name || 'N/A'}`)
       .text(`Status: ${project.status}`)
       .text(`Budget: ₹${(project.budgetCents / 100).toFixed(2)}`);

    doc.moveDown();

    // Summary Section
    const totalAmount = project.invoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
    const paidInvoices = project.invoices.filter(inv => inv.status === 'PAID');
    const paidAmount = paidInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
    const pendingAmount = totalAmount - paidAmount;

    doc.fontSize(14).text('Invoice Summary:', { underline: true });
    doc.fontSize(12)
       .text(`Total Invoices: ${project.invoices.length}`)
       .text(`Total Amount: ₹${(totalAmount / 100).toFixed(2)}`)
       .text(`Paid Amount: ₹${(paidAmount / 100).toFixed(2)}`)
       .text(`Pending Amount: ₹${(pendingAmount / 100).toFixed(2)}`);

    doc.moveDown();

    // Invoice Details Table
    doc.fontSize(14).text('Invoice Details:', { underline: true });
    doc.moveDown(0.5);

    // Table headers
    const tableTop = doc.y;
    const col1 = 50;  // Invoice #
    const col2 = 150; // Status
    const col3 = 250; // Amount
    const col4 = 350; // Date
    const col5 = 450; // Days Old

    doc.fontSize(10)
       .text('Invoice #', col1, tableTop, { width: 90 })
       .text('Status', col2, tableTop, { width: 90 })
       .text('Amount', col3, tableTop, { width: 90 })
       .text('Date', col4, tableTop, { width: 90 })
       .text('Days Old', col5, tableTop, { width: 90 });

    // Draw header line
    doc.moveTo(col1, tableTop + 15)
       .lineTo(col5 + 90, tableTop + 15)
       .stroke();

    let rowTop = tableTop + 25;

    // Invoice rows
    project.invoices.forEach((invoice, index) => {
      const daysOld = Math.floor((new Date() - new Date(invoice.createdAt)) / (1000 * 60 * 60 * 24));

      doc.fontSize(9)
         .text(invoice.number || `INV-${invoice.id}`, col1, rowTop, { width: 90 })
         .text(invoice.status, col2, rowTop, { width: 90 })
         .text(`₹${(invoice.totalCents / 100).toFixed(2)}`, col3, rowTop, { width: 90 })
         .text(new Date(invoice.createdAt).toLocaleDateString(), col4, rowTop, { width: 90 })
         .text(daysOld.toString(), col5, rowTop, { width: 90 });

      rowTop += 20;

      // Add new page if needed
      if (rowTop > 700) {
        doc.addPage();
        rowTop = 50;
      }
    });

    // Footer
    doc.fontSize(8)
       .text(`Generated on ${new Date().toLocaleString()}`, 50, 750, { align: 'center' });

    // Finalize PDF
    doc.end();

  } catch (error) {
    console.error('Error generating combined invoice PDF:', error);
    res.status(500).json({ error: 'Failed to generate combined invoice PDF' });
  }
});

export default router;
