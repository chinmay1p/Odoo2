import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Clear database function
async function clearDatabase() {
  console.log('🧹 Clearing existing data...');

  // Delete in correct order to avoid foreign key constraints
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.vendorBill.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.salesOrder.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.timesheet.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  console.log('✅ Database cleared successfully');
}

// Create users function
async function createUsers() {
  console.log('👥 Creating users...');

  const hashedPassword = await bcrypt.hash('12345678', 10);

  // Create 5 admins (adm1@gmail.com to adm5@gmail.com)
  console.log('Creating 5 admins...');
  for (let i = 1; i <= 5; i++) {
    await prisma.user.create({
      data: {
        email: `adm${i}@gmail.com`,
        password: hashedPassword,
        name: `Admin ${i}`,
        role: 'ADMIN'
      }
    });
  }

  // Create 5 managers (mng1@gmail.com to mng5@gmail.com)
  console.log('Creating 5 managers...');
  for (let i = 1; i <= 5; i++) {
    await prisma.user.create({
      data: {
        email: `mng${i}@gmail.com`,
        password: hashedPassword,
        name: `Manager ${i}`,
        role: 'MANAGER'
      }
    });
  }

  // Create 20 employees (emp1@gmail.com to emp20@gmail.com)
  console.log('Creating 20 employees...');
  for (let i = 1; i <= 20; i++) {
    await prisma.user.create({
      data: {
        email: `emp${i}@gmail.com`,
        password: hashedPassword,
        name: `Employee ${i}`,
        role: 'MEMBER'
      }
    });
  }

  // Create 2 sales users for completeness
  console.log('Creating 2 sales users...');
  for (let i = 1; i <= 2; i++) {
    await prisma.user.create({
      data: {
        email: `sales${i}@gmail.com`,
        password: hashedPassword,
        name: `Sales ${i}`,
        role: 'SALES'
      }
    });
  }

  console.log('✅ Users created successfully');
  console.log('📊 Summary:');
  console.log('   - 5 Admins: adm1@gmail.com to adm5@gmail.com');
  console.log('   - 5 Managers: mng1@gmail.com to mng5@gmail.com');
  console.log('   - 20 Employees: emp1@gmail.com to emp20@gmail.com');
  console.log('   - 2 Sales: sales1@gmail.com to sales2@gmail.com');
  console.log('   - Password for all users: 12345678');
}

// Create sample projects and data
async function createSampleData() {
  console.log('🏗️ Creating sample projects and data...');

  const users = await prisma.user.findMany();
  const managers = users.filter(u => u.role === 'MANAGER');
  const employees = users.filter(u => u.role === 'MEMBER');

  // Sample project data
  const projectTemplates = [
    {
      title: 'E-commerce Website Development',
      description: 'Build a modern e-commerce platform with React and Node.js',
      client: 'Tech Solutions Inc',
      budgetCents: 500000 // $5000
    },
    {
      title: 'Mobile App Development',
      description: 'Cross-platform mobile app using React Native',
      client: 'StartupCo',
      budgetCents: 750000 // $7500
    },
    {
      title: 'API Integration Project',
      description: 'Integrate third-party APIs and build microservices',
      client: 'Enterprise Corp',
      budgetCents: 300000 // $3000
    },
    {
      title: 'Data Analytics Dashboard',
      description: 'Business intelligence dashboard with real-time analytics',
      client: 'DataDriven Ltd',
      budgetCents: 400000 // $4000
    },
    {
      title: 'Cloud Migration Project',
      description: 'Migrate legacy systems to AWS cloud infrastructure',
      client: 'LegacySoft Inc',
      budgetCents: 800000 // $8000
    }
  ];

  // Create projects
  const projects = [];
  for (let i = 0; i < projectTemplates.length; i++) {
    const manager = managers[i % managers.length];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Math.floor(Math.random() * 60)); // Random start date within last 60 days

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 90 + Math.floor(Math.random() * 60)); // 3-5 months duration

    const project = await prisma.project.create({
      data: {
        ...projectTemplates[i],
        managerId: manager.id,
        status: 'ACTIVE',
        startDate: startDate,
        endDate: endDate
      }
    });

    projects.push(project);

    // Add team members to each project (3-6 employees per project)
    const teamSize = 3 + Math.floor(Math.random() * 4);
    const selectedEmployees = employees
      .sort(() => 0.5 - Math.random())
      .slice(0, teamSize);

    for (let j = 0; j < selectedEmployees.length; j++) {
      await prisma.projectMember.create({
        data: {
          projectId: project.id,
          userId: selectedEmployees[j].id,
          teamHead: j === 0 // First employee is team head
        }
      });
    }
  }

  // Create sample tasks for each project
  const taskTemplates = [
    'Setup project structure and dependencies',
    'Design database schema',
    'Implement user authentication',
    'Create API endpoints',
    'Build frontend components',
    'Write unit tests',
    'Set up CI/CD pipeline',
    'Performance optimization',
    'Security audit and fixes',
    'Documentation and deployment'
  ];

  for (const project of projects) {
    const projectMembers = await prisma.projectMember.findMany({
      where: { projectId: project.id },
      include: { user: true }
    });

    // Create 8-12 tasks per project
    const taskCount = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < taskCount; i++) {
      const assignee = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
      const creator = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;

      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - Math.floor(Math.random() * 30)); // Random date within last 30 days

      await prisma.task.create({
        data: {
          title: taskTemplates[i % taskTemplates.length],
          description: `Task description for ${project.title}`,
          state: ['NEW', 'IN_PROGRESS', 'DONE'][Math.floor(Math.random() * 3)],
          priority: ['LOW', 'MEDIUM', 'HIGH'][Math.floor(Math.random() * 3)],
          projectId: project.id,
          assigneeId: assignee.id,
          createdById: creator.id,
          createdAt: createdAt
        }
      });
    }
  }

  // Create sample timesheets
  for (const project of projects) {
    const projectMembers = await prisma.projectMember.findMany({
      where: { projectId: project.id },
      include: { user: true }
    });

    const tasks = await prisma.task.findMany({
      where: { projectId: project.id }
    });

    // Create timesheets for last 30 days
    for (let day = 0; day < 30; day++) {
      const date = new Date();
      date.setDate(date.getDate() - day);

      // Skip weekends
      if (date.getDay() === 0 || date.getDay() === 6) continue;

      for (const member of projectMembers) {
        // 70% chance each member logs time each day
        if (Math.random() < 0.7) {
          const hours = 2 + Math.random() * 6; // 2-8 hours
          const task = tasks.length > 0 ? tasks[Math.floor(Math.random() * tasks.length)] : null;

          await prisma.timesheet.create({
            data: {
              date: date,
              hours: Math.round(hours * 10) / 10,
              billable: Math.random() < 0.8, // 80% billable
              status: 'APPROVED',
              userId: member.user.id,
              projectId: project.id,
              taskId: task?.id || null,
              approvedById: project.managerId,
              approvedAt: new Date(date.getTime() + 24 * 60 * 60 * 1000), // Approved next day
              createdAt: date
            }
          });
        }
      }
    }
  }

  // Create sample expenses
  for (const project of projects) {
    const projectMembers = await prisma.projectMember.findMany({
      where: { projectId: project.id },
      include: { user: true }
    });

    const expenseCount = 5 + Math.floor(Math.random() * 10); // 5-15 expenses per project

    for (let i = 0; i < expenseCount; i++) {
      const member = projectMembers[Math.floor(Math.random() * projectMembers.length)].user;
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - Math.floor(Math.random() * 60)); // Random date within last 60 days

      await prisma.expense.create({
        data: {
          description: `Business expense for ${project.title}`,
          amountCents: Math.floor(Math.random() * 50000) + 5000, // $50 - $550
          billable: Math.random() < 0.6, // 60% billable
          status: 'APPROVED',
          userId: member.id,
          projectId: project.id,
          approvedById: project.managerId,
          createdAt: createdAt
        }
      });
    }
  }

  console.log(`✅ Created sample data:`)
  console.log(`   - ${projects.length} Projects`)
  console.log(`   - Tasks, Timesheets, and Expenses for each project`)
}

// Main seed function
async function main() {
  console.log('🌱 Starting database seeding...');

  try {
    // Check if dummy data already exists
    const existingAdmin = await prisma.user.findUnique({ where: { email: 'adm1@gmail.com' } });
    const existingManager = await prisma.user.findUnique({ where: { email: 'mng1@gmail.com' } });
    const existingEmployee = await prisma.user.findUnique({ where: { email: 'emp1@gmail.com' } });

    if (existingAdmin || existingManager || existingEmployee) {
      console.log('⚠️  Dummy data already exists in the database!');
      console.log('📝 Existing login credentials:');
      console.log('   Admin: adm1@gmail.com / 12345678');
      console.log('   Manager: mng1@gmail.com / 12345678');
      console.log('   Employee: emp1@gmail.com / 12345678');
      console.log('\n💡 Run npm run check:dummy to see all data');
      console.log('💡 If you want to recreate data, delete existing users first');
      return;
    }

    console.log('⚠️  This will create fresh dummy data (no existing dummy data found)\n');

    await createUsers();
    await createSampleData();

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📝 Login credentials:');
    console.log('   Admins: adm1@gmail.com to adm5@gmail.com');
    console.log('   Managers: mng1@gmail.com to mng5@gmail.com');
    console.log('   Employees: emp1@gmail.com to emp20@gmail.com');
    console.log('   Sales: sales1@gmail.com to sales2@gmail.com');
    console.log('   Password for all: 12345678');

  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}// Run the seed function
main()
  .then(() => {
    console.log('\n✅ Seeding completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Seeding failed:', error);
    process.exit(1);
  });
