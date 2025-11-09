import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Clear database function
async function clearDatabase() {
  console.log('🧹 Force clearing ALL existing data...');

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
  await prisma.product.deleteMany();
  await prisma.syncJob.deleteMany();

  console.log('✅ Database completely cleared');
}

// Create users function
async function createUsers() {
  console.log('👥 Creating fresh user data...');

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
}

// Main function
async function main() {
  console.log('🚨 MINIMAL DATABASE RESET');
  console.log('⚠️  This will PERMANENTLY DELETE ALL DATA and create only users (no sample data)!\n');

  try {
    await clearDatabase();
    await createUsers();
    // Removed createSampleData() - no projects, tasks, timesheets, or expenses

    console.log('\n🎉 Database reset completed successfully!');
    console.log('\n📝 Fresh login credentials (ready for manual testing):');
    console.log('   Admins: adm1@gmail.com to adm5@gmail.com');
    console.log('   Managers: mng1@gmail.com to mng5@gmail.com');
    console.log('   Employees: emp1@gmail.com to emp20@gmail.com');
    console.log('   Sales: sales1@gmail.com to sales2@gmail.com');
    console.log('   Password for all: 12345678');
    console.log('\n📊 Database state:');
    console.log('   - Users: 32 (5 admins, 5 managers, 20 employees, 2 sales)');
    console.log('   - Projects: 0 (ready for you to create)');
    console.log('   - Tasks: 0 (ready for you to create)');
    console.log('   - Timesheets: 0 (ready for you to create)');
    console.log('   - Expenses: 0 (ready for you to create)');
    console.log('\n💡 Use npm run check:dummy to verify the clean state');

  } catch (error) {
    console.error('❌ Error during force reset:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the force reset
main()
  .then(() => {
    console.log('\n✅ Minimal reset completed successfully! Ready for manual testing.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Reset failed:', error);
    process.exit(1);
  });
