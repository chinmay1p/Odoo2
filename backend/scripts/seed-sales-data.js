import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Expanded sample data
const clients = [
  'Acme Corporation',
  'TechStart Inc',
  'Global Solutions Ltd',
  'Digital Innovations',
  'Enterprise Systems',
  'Cloud Services Co',
  'Data Analytics Pro',
  'Software Solutions',
  'Web Development Hub',
  'Mobile Apps Inc',
  'AI Solutions Group',
  'Blockchain Technologies',
  'Cybersecurity Experts',
  'FinTech Innovations',
  'Healthcare Systems',
  'Education Platform',
  'E-commerce Giant',
  'Social Media Platform',
  'Gaming Studio',
  'Media Company',
];

const projectNames = [
  'Website Redesign',
  'Mobile App Development',
  'Cloud Migration',
  'Data Analytics Platform',
  'E-commerce Solution',
  'API Integration',
  'Security Audit',
  'Performance Optimization',
  'UI/UX Redesign',
  'Backend Refactoring',
  'Microservices Architecture',
  'DevOps Implementation',
  'Machine Learning Model',
  'Payment Gateway Integration',
  'Content Management System',
  'Customer Portal',
  'Admin Dashboard',
  'Mobile Backend',
  'Real-time Analytics',
  'Automated Testing Suite',
];

const statuses = ['DRAFT', 'POSTED', 'PAID', 'CANCELLED'];

// Generate random date within a range
function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Generate random amount in cents with realistic distribution
function randomAmount(min = 10000, max = 500000) {
  // Use a weighted distribution - more smaller amounts, fewer large amounts
  const rand = Math.random();
  if (rand < 0.5) {
    // 50% chance: small amounts (10k - 100k)
    return Math.floor(Math.random() * (100000 - 10000 + 1)) + 10000;
  } else if (rand < 0.8) {
    // 30% chance: medium amounts (100k - 300k)
    return Math.floor(Math.random() * (300000 - 100000 + 1)) + 100000;
  } else {
    // 20% chance: large amounts (300k - 500k)
    return Math.floor(Math.random() * (max - 300000 + 1)) + 300000;
  }
}

// Generate dates evenly distributed across months
function generateDatesForMonths(monthsBack, count) {
  const dates = [];
  const now = new Date();
  
  for (let i = 0; i < count; i++) {
    const monthOffset = Math.floor((i / count) * monthsBack);
    const date = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
    const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const randomDay = Math.floor(Math.random() * daysInMonth) + 1;
    dates.push(new Date(date.getFullYear(), date.getMonth(), randomDay));
  }
  
  return dates.sort((a, b) => a.getTime() - b.getTime());
}

async function seedSalesData() {
  console.log('🌱 Starting comprehensive sales data seeding...');

  try {
    // Get or create users
    const users = await prisma.user.findMany();
    if (users.length === 0) {
      console.log('❌ No users found. Please create users first.');
      return;
    }
    console.log(`✅ Found ${users.length} users`);

    const manager = users.find((u) => u.role === 'MANAGER') || users[0];

    // Create or get projects
    let projects = await prisma.project.findMany();

    if (projects.length < 20) {
      console.log('📁 Creating projects...');
      const projectsToCreate = 20 - projects.length;

      for (let i = 0; i < projectsToCreate; i++) {
        const client = clients[Math.floor(Math.random() * clients.length)];
        const projectName = projectNames[Math.floor(Math.random() * projectNames.length)];
        const startDate = randomDate(
          new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
          new Date()
        );
        const endDate = new Date(startDate.getTime() + 90 * 24 * 60 * 60 * 1000);

        const project = await prisma.project.create({
          data: {
            title: `${projectName} - ${client}`,
            description: `Comprehensive project for ${client}`,
            client: client,
            budgetCents: randomAmount(50000, 1000000),
            status: ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'][
              Math.floor(Math.random() * 4)
            ],
            startDate: startDate,
            endDate: endDate,
            managerId: manager.id,
          },
        });
        projects.push(project);
      }
      console.log(`✅ Created ${projectsToCreate} new projects`);
    }

    console.log(`✅ Using ${projects.length} projects`);

    // Create Sales Orders - distributed across last 12 months
    console.log('📦 Creating sales orders...');
    const salesOrderCount = 100;
    const salesOrderDates = generateDatesForMonths(12, salesOrderCount);

    for (let i = 0; i < salesOrderCount; i++) {
      const project = projects[Math.floor(Math.random() * projects.length)];
      const createdAt = salesOrderDates[i] || randomDate(
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
        new Date()
      );

      // Weight status distribution: more POSTED and PAID, fewer DRAFT and CANCELLED
      const statusRand = Math.random();
      let status;
      if (statusRand < 0.15) {
        status = 'DRAFT';
      } else if (statusRand < 0.25) {
        status = 'CANCELLED';
      } else if (statusRand < 0.65) {
        status = 'POSTED';
      } else {
        status = 'PAID';
      }

      let postedAt = null;
      let paidAt = null;

      if (status === 'POSTED' || status === 'PAID') {
        postedAt = new Date(createdAt.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000);
      }
      if (status === 'PAID') {
        paidAt = new Date(postedAt.getTime() + Math.random() * 45 * 24 * 60 * 60 * 1000);
      }

      await prisma.salesOrder.create({
        data: {
          number: `SO-${String(i + 1).padStart(6, '0')}`,
          projectId: project.id,
          totalCents: randomAmount(20000, 400000),
          status: status,
          postedAt: postedAt,
          paidAt: paidAt,
          createdAt: createdAt,
        },
      });
    }
    console.log(`✅ Created ${salesOrderCount} sales orders`);

    // Create Invoices - distributed across last 12 months with more in recent months
    console.log('🧾 Creating invoices...');
    const invoiceCount = 150;
    const invoiceDates = generateDatesForMonths(12, invoiceCount);

    for (let i = 0; i < invoiceCount; i++) {
      const project = projects[Math.floor(Math.random() * projects.length)];
      const createdAt = invoiceDates[i] || randomDate(
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
        new Date()
      );

      // Weight status distribution: more PAID invoices
      const statusRand = Math.random();
      let status;
      if (statusRand < 0.1) {
        status = 'DRAFT';
      } else if (statusRand < 0.15) {
        status = 'CANCELLED';
      } else if (statusRand < 0.5) {
        status = 'POSTED';
      } else {
        status = 'PAID';
      }

      let postedAt = null;
      let paidAt = null;

      if (status === 'POSTED' || status === 'PAID') {
        postedAt = new Date(createdAt.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000);
      }
      if (status === 'PAID') {
        paidAt = new Date(postedAt.getTime() + Math.random() * 30 * 24 * 60 * 60 * 1000);
      }

      await prisma.invoice.create({
        data: {
          number: `INV-${String(i + 1).padStart(6, '0')}`,
          projectId: project.id,
          totalCents: randomAmount(15000, 450000),
          status: status,
          postedAt: postedAt,
          paidAt: paidAt,
          createdAt: createdAt,
        },
      });
    }
    console.log(`✅ Created ${invoiceCount} invoices`);

    // Create Vendor Bills - distributed across last 6 months
    console.log('💳 Creating vendor bills...');
    const vendorBillCount = 80;
    const vendorBillDates = generateDatesForMonths(6, vendorBillCount);

    for (let i = 0; i < vendorBillCount; i++) {
      const project = projects[Math.floor(Math.random() * projects.length)];
      const createdAt = vendorBillDates[i] || randomDate(
        new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
        new Date()
      );

      // Most vendor bills are POSTED or PAID
      const statusRand = Math.random();
      let status;
      if (statusRand < 0.2) {
        status = 'DRAFT';
      } else if (statusRand < 0.6) {
        status = 'POSTED';
      } else {
        status = 'PAID';
      }

      let postedAt = null;
      let paidAt = null;

      if (status === 'POSTED' || status === 'PAID') {
        postedAt = new Date(createdAt.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000);
      }
      if (status === 'PAID') {
        paidAt = new Date(postedAt.getTime() + Math.random() * 30 * 24 * 60 * 60 * 1000);
      }

      await prisma.vendorBill.create({
        data: {
          number: `VB-${String(i + 1).padStart(6, '0')}`,
          projectId: project.id,
          totalCents: randomAmount(5000, 200000),
          status: status,
          postedAt: postedAt,
          paidAt: paidAt,
          createdAt: createdAt,
        },
      });
    }
    console.log(`✅ Created ${vendorBillCount} vendor bills`);

    // Create additional invoices for current month to show recent activity
    console.log('📊 Creating current month invoices for better visualization...');
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const today = new Date();

    for (let i = 0; i < 15; i++) {
      const project = projects[Math.floor(Math.random() * projects.length)];
      const createdAt = randomDate(firstDayOfMonth, today);
      const status = ['POSTED', 'PAID'][Math.floor(Math.random() * 2)];
      const postedAt = new Date(createdAt.getTime() + Math.random() * 3 * 24 * 60 * 60 * 1000);
      const paidAt = status === 'PAID' ? new Date(postedAt.getTime() + Math.random() * 10 * 24 * 60 * 60 * 1000) : null;

      await prisma.invoice.create({
        data: {
          number: `INV-CM-${String(i + 1).padStart(4, '0')}`,
          projectId: project.id,
          totalCents: randomAmount(20000, 300000),
          status: status,
          postedAt: postedAt,
          paidAt: paidAt,
          createdAt: createdAt,
        },
      });
    }
    console.log('✅ Created 15 current month invoices');

    // Create invoices for each of the last 12 months to ensure monthly revenue chart has data
    console.log('📅 Creating monthly distributed invoices...');
    const now = new Date();
    for (let monthOffset = 11; monthOffset >= 0; monthOffset--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - monthOffset + 1, 0);
      
      // Create 5-10 invoices per month
      const invoicesPerMonth = 5 + Math.floor(Math.random() * 6);
      
      for (let i = 0; i < invoicesPerMonth; i++) {
        const project = projects[Math.floor(Math.random() * projects.length)];
        const createdAt = randomDate(monthStart, monthEnd);
        const status = ['POSTED', 'PAID'][Math.floor(Math.random() * 2)];
        const postedAt = new Date(createdAt.getTime() + Math.random() * 5 * 24 * 60 * 60 * 1000);
        const paidAt = status === 'PAID' ? new Date(postedAt.getTime() + Math.random() * 20 * 24 * 60 * 60 * 1000) : null;

        await prisma.invoice.create({
          data: {
            number: `INV-M${monthOffset}-${String(i + 1).padStart(3, '0')}`,
            projectId: project.id,
            totalCents: randomAmount(25000, 350000),
            status: status,
            postedAt: postedAt,
            paidAt: paidAt,
            createdAt: createdAt,
          },
        });
      }
    }
    console.log('✅ Created monthly distributed invoices');

    // Create invoices for top clients to make revenue-by-client chart look good
    console.log('👥 Creating client-focused invoices...');
    const topClients = clients.slice(0, 10);
    for (const client of topClients) {
      const clientProjects = projects.filter((p) => p.client === client);
      if (clientProjects.length === 0) continue;

      // Create 8-15 invoices per top client
      const invoicesPerClient = 8 + Math.floor(Math.random() * 8);
      for (let i = 0; i < invoicesPerClient; i++) {
        const project = clientProjects[Math.floor(Math.random() * clientProjects.length)];
        const createdAt = randomDate(
          new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
          new Date()
        );
        const status = ['POSTED', 'PAID'][Math.floor(Math.random() * 2)];
        const postedAt = new Date(createdAt.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000);
        const paidAt = status === 'PAID' ? new Date(postedAt.getTime() + Math.random() * 30 * 24 * 60 * 60 * 1000) : null;

        await prisma.invoice.create({
          data: {
            number: `INV-${client.substring(0, 3).toUpperCase()}-${String(i + 1).padStart(4, '0')}`,
            projectId: project.id,
            totalCents: randomAmount(30000, 400000),
            status: status,
            postedAt: postedAt,
            paidAt: paidAt,
            createdAt: createdAt,
          },
        });
      }
    }
    console.log('✅ Created client-focused invoices');

    console.log('✅ Sales data seeding completed successfully!');
    console.log('📊 Summary:');
    console.log(`   - Projects: ${projects.length}`);
    console.log(`   - Sales Orders: ${salesOrderCount}`);
    console.log(`   - Invoices: ${invoiceCount + 15 + 12 * 7 + 10 * 10} (approx)`);
    console.log(`   - Vendor Bills: ${vendorBillCount}`);
  } catch (error) {
    console.error('❌ Error seeding sales data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seed function
seedSalesData()
  .then(() => {
    console.log('🎉 Done! Your graphs should now look amazing!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Seeding failed:', error);
    process.exit(1);
  });
