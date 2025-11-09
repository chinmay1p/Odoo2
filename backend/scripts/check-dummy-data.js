import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkDummyData() {
  try {
    console.log('🔍 Checking existing dummy data...\n');

    const userCounts = await prisma.user.groupBy({
      by: ['role'],
      _count: {
        role: true
      }
    });

    const projectCount = await prisma.project.count();
    const taskCount = await prisma.task.count();
    const timesheetCount = await prisma.timesheet.count();
    const expenseCount = await prisma.expense.count();

    console.log('📊 Current database status:');
    console.log('Users by role:');
    userCounts.forEach(group => {
      console.log(`   - ${group.role}: ${group._count.role} users`);
    });

    console.log(`\nOther data:`);
    console.log(`   - Projects: ${projectCount}`);
    console.log(`   - Tasks: ${taskCount}`);
    console.log(`   - Timesheets: ${timesheetCount}`);
    console.log(`   - Expenses: ${expenseCount}`);

    const totalUsers = userCounts.reduce((sum, group) => sum + group._count.role, 0);

    if (totalUsers === 0) {
      console.log('\n❌ No users found. Database appears to be empty.');
      console.log('💡 Run: npm run seed:dummy to create dummy data');
    } else {
      console.log('\n✅ Database contains data. Dummy users exist with password: 12345678');

      // Check if our specific dummy users exist
      const sampleAdmin = await prisma.user.findUnique({ where: { email: 'adm1@gmail.com' } });
      const sampleManager = await prisma.user.findUnique({ where: { email: 'mng1@gmail.com' } });
      const sampleEmployee = await prisma.user.findUnique({ where: { email: 'emp1@gmail.com' } });

      if (sampleAdmin && sampleManager && sampleEmployee) {
        console.log('✅ Dummy data pattern detected (adm*, mng*, emp* users found)');
        console.log('\n📝 Quick login credentials:');
        console.log('   Admin: adm1@gmail.com / 12345678');
        console.log('   Manager: mng1@gmail.com / 12345678');
        console.log('   Employee: emp1@gmail.com / 12345678');
      } else {
        console.log('ℹ️  Data exists but not in expected dummy pattern');
      }
    }

  } catch (error) {
    console.error('❌ Error checking data:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDummyData();
