import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Sample data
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
];

const taskTitles = [
  'Implement user authentication',
  'Design database schema',
  'Create API endpoints',
  'Build frontend components',
  'Write unit tests',
  'Set up CI/CD pipeline',
  'Optimize database queries',
  'Implement caching layer',
  'Add error handling',
  'Create documentation',
  'Fix security vulnerabilities',
  'Improve performance',
  'Refactor legacy code',
  'Add new features',
  'Update dependencies',
];

const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const taskStates = ['NEW', 'IN_PROGRESS', 'BLOCKED', 'DONE'];
const projectStatuses = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
const timesheetStatuses = ['SUBMITTED', 'APPROVED', 'REJECTED'];

// Generate random date within a range
function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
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

async function seedManagerData() {
  console.log('🌱 Starting comprehensive manager data seeding...');

  try {
    // Get users
    const users = await prisma.user.findMany();
    if (users.length === 0) {
      console.log('❌ No users found. Please create users first.');
      return;
    }

    const managers = users.filter((u) => u.role === 'MANAGER');
    const members = users.filter((u) => u.role === 'MEMBER');

    if (managers.length === 0) {
      console.log('❌ No managers found. Please create at least one manager.');
      return;
    }

    if (members.length === 0) {
      console.log('❌ No members found. Please create at least one member.');
      return;
    }

    console.log(`✅ Found ${managers.length} managers and ${members.length} members`);

    // Create projects for each manager
    console.log('📁 Creating projects...');
    const projects = [];
    const projectsPerManager = 5;

    for (const manager of managers) {
      for (let i = 0; i < projectsPerManager; i++) {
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
            budgetCents: Math.floor(Math.random() * 1000000) + 100000,
            status: projectStatuses[Math.floor(Math.random() * projectStatuses.length)],
            startDate: startDate,
            endDate: endDate,
            managerId: manager.id,
          },
        });
        projects.push(project);

        // Add 3-8 members to each project
        const memberCount = 3 + Math.floor(Math.random() * 6);
        const selectedMembers = members
          .sort(() => Math.random() - 0.5)
          .slice(0, memberCount);

        for (const member of selectedMembers) {
          await prisma.projectMember.create({
            data: {
              projectId: project.id,
              userId: member.id,
              teamHead: Math.random() < 0.2, // 20% chance of being team head
            },
          });
        }
      }
    }

    console.log(`✅ Created ${projects.length} projects with team members`);

    // Create tasks for each project
    console.log('📋 Creating tasks...');
    let totalTasks = 0;

    for (const project of projects) {
      const projectMembers = await prisma.projectMember.findMany({
        where: { projectId: project.id },
        include: { user: true },
      });

      if (projectMembers.length === 0) continue;

      // Create 15-30 tasks per project
      const taskCount = 15 + Math.floor(Math.random() * 16);
      const taskDates = generateDatesForMonths(6, taskCount);

      for (let i = 0; i < taskCount; i++) {
        const assignee = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const creator = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const createdAt = taskDates[i] || randomDate(
          new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
          new Date()
        );

        // Weight task states: more DONE and IN_PROGRESS, fewer NEW and BLOCKED
        const stateRand = Math.random();
        let state;
        if (stateRand < 0.2) {
          state = 'NEW';
        } else if (stateRand < 0.3) {
          state = 'BLOCKED';
        } else if (stateRand < 0.7) {
          state = 'IN_PROGRESS';
        } else {
          state = 'DONE';
        }

        const updatedAt =
          state === 'DONE'
            ? new Date(createdAt.getTime() + Math.random() * 60 * 24 * 60 * 60 * 1000)
            : createdAt;

        await prisma.task.create({
          data: {
            title: taskTitles[Math.floor(Math.random() * taskTitles.length)],
            description: `Task description for ${project.title}`,
            state: state,
            priority: priorities[Math.floor(Math.random() * priorities.length)],
            projectId: project.id,
            assigneeId: assignee.id,
            createdById: creator.id,
            createdAt: createdAt,
            updatedAt: updatedAt,
          },
        });
        totalTasks++;
      }
    }

    console.log(`✅ Created ${totalTasks} tasks`);

    // Create timesheets - distributed across last 6 months
    console.log('⏰ Creating timesheets...');
    let totalTimesheets = 0;

    for (const project of projects) {
      const projectMembers = await prisma.projectMember.findMany({
        where: { projectId: project.id },
        include: { user: true },
      });

      if (projectMembers.length === 0) continue;

      const tasks = await prisma.task.findMany({
        where: { projectId: project.id },
        take: 10, // Use some tasks for timesheet entries
      });

      // Create 50-100 timesheets per project
      const timesheetCount = 50 + Math.floor(Math.random() * 51);
      const timesheetDates = generateDatesForMonths(6, timesheetCount);

      for (let i = 0; i < timesheetCount; i++) {
        const member = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const date = timesheetDates[i] || randomDate(
          new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
          new Date()
        );

        // Most timesheets are approved
        const statusRand = Math.random();
        let status;
        if (statusRand < 0.15) {
          status = 'SUBMITTED';
        } else if (statusRand < 0.2) {
          status = 'REJECTED';
        } else {
          status = 'APPROVED';
        }

        const hours = 2 + Math.random() * 6; // 2-8 hours per day
        const billable = Math.random() < 0.8; // 80% billable

        const approvedById =
          status === 'APPROVED' || status === 'REJECTED'
            ? project.managerId
            : null;
        const approvedAt =
          status === 'APPROVED' || status === 'REJECTED'
            ? new Date(date.getTime() + Math.random() * 3 * 24 * 60 * 60 * 1000)
            : null;

        await prisma.timesheet.create({
          data: {
            date: date,
            hours: Math.round(hours * 10) / 10, // Round to 1 decimal
            billable: billable,
            status: status,
            userId: member.id,
            projectId: project.id,
            taskId: tasks.length > 0 && Math.random() < 0.7 ? tasks[Math.floor(Math.random() * tasks.length)].id : null,
            approvedById: approvedById,
            approvedAt: approvedAt,
            createdAt: date,
          },
        });
        totalTimesheets++;
      }
    }

    console.log(`✅ Created ${totalTimesheets} timesheets`);

    // Create expenses
    console.log('💰 Creating expenses...');
    let totalExpenses = 0;

    for (const project of projects) {
      const projectMembers = await prisma.projectMember.findMany({
        where: { projectId: project.id },
        include: { user: true },
      });

      if (projectMembers.length === 0) continue;

      // Create 10-25 expenses per project
      const expenseCount = 10 + Math.floor(Math.random() * 16);
      const expenseDates = generateDatesForMonths(6, expenseCount);

      for (let i = 0; i < expenseCount; i++) {
        const member = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const createdAt = expenseDates[i] || randomDate(
          new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
          new Date()
        );

        // Most expenses are approved
        const statusRand = Math.random();
        let status;
        if (statusRand < 0.1) {
          status = 'DRAFT';
        } else if (statusRand < 0.2) {
          status = 'SUBMITTED';
        } else if (statusRand < 0.25) {
          status = 'REJECTED';
        } else {
          status = 'APPROVED';
        }

        const amountCents = Math.floor(Math.random() * 50000) + 5000; // ₹50 - ₹550
        const billable = Math.random() < 0.7; // 70% billable

        const approvedById =
          status === 'APPROVED' || status === 'REJECTED'
            ? project.managerId
            : null;

        await prisma.expense.create({
          data: {
            description: `Expense for ${project.title}`,
            amountCents: amountCents,
            billable: billable,
            status: status,
            userId: member.id,
            projectId: project.id,
            approvedById: approvedById,
            createdAt: createdAt,
          },
        });
        totalExpenses++;
      }
    }

    console.log(`✅ Created ${totalExpenses} expenses`);

    // Create additional tasks for current month to show recent activity
    console.log('📊 Creating current month tasks...');
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const today = new Date();

    for (const project of projects.slice(0, 10)) {
      // Create 3-5 tasks per project for current month
      const taskCount = 3 + Math.floor(Math.random() * 3);
      const projectMembers = await prisma.projectMember.findMany({
        where: { projectId: project.id },
        include: { user: true },
      });

      if (projectMembers.length === 0) continue;

      for (let i = 0; i < taskCount; i++) {
        const assignee = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const creator = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
        const createdAt = randomDate(firstDayOfMonth, today);
        const state = ['NEW', 'IN_PROGRESS'][Math.floor(Math.random() * 2)];

        await prisma.task.create({
          data: {
            title: taskTitles[Math.floor(Math.random() * taskTitles.length)],
            description: `Recent task for ${project.title}`,
            state: state,
            priority: priorities[Math.floor(Math.random() * priorities.length)],
            projectId: project.id,
            assigneeId: assignee.id,
            createdById: creator.id,
            createdAt: createdAt,
          },
        });
        totalTasks++;
      }
    }
    console.log('✅ Created current month tasks');

    // Create timesheets for each of the last 6 months to ensure monthly hours chart has data
    console.log('📅 Creating monthly distributed timesheets...');
    const now = new Date();
    for (let monthOffset = 5; monthOffset >= 0; monthOffset--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - monthOffset + 1, 0);

      for (const project of projects) {
        const projectMembers = await prisma.projectMember.findMany({
          where: { projectId: project.id },
          include: { user: true },
        });

        if (projectMembers.length === 0) continue;

        // Create 10-20 timesheets per project per month
        const timesheetsPerMonth = 10 + Math.floor(Math.random() * 11);

        for (let i = 0; i < timesheetsPerMonth; i++) {
          const member = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
          const date = randomDate(monthStart, monthEnd);
          const hours = 2 + Math.random() * 6;
          const billable = Math.random() < 0.8;
          const status = 'APPROVED';

          await prisma.timesheet.create({
            data: {
              date: date,
              hours: Math.round(hours * 10) / 10,
              billable: billable,
              status: status,
              userId: member.id,
              projectId: project.id,
              approvedById: project.managerId,
              approvedAt: new Date(date.getTime() + Math.random() * 2 * 24 * 60 * 60 * 1000),
              createdAt: date,
            },
          });
          totalTimesheets++;
        }
      }
    }
    console.log('✅ Created monthly distributed timesheets');

    console.log('✅ Manager data seeding completed successfully!');
    console.log('📊 Summary:');
    console.log(`   - Projects: ${projects.length}`);
    console.log(`   - Tasks: ${totalTasks}`);
    console.log(`   - Timesheets: ${totalTimesheets}`);
    console.log(`   - Expenses: ${totalExpenses}`);
  } catch (error) {
    console.error('❌ Error seeding manager data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seed function
seedManagerData()
  .then(() => {
    console.log('🎉 Done! Your manager dashboard graphs should now look amazing!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Seeding failed:', error);
    process.exit(1);
  });

