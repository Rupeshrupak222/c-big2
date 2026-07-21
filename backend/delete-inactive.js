const { prisma } = require('./db/prisma');
(async () => {
  const inactive = await prisma.user.findMany({
    where: { isActive: false },
    select: { id: true, name: true, email: true },
  });
  console.log(`Deleting ${inactive.length} inactive users...`);
  
  for (const u of inactive) {
    try {
      // Remove related records first
      await prisma.attendanceRecord.deleteMany({ where: { userId: u.id } });
      await prisma.leaveRequest.deleteMany({ where: { userId: u.id } });
      await prisma.employeeProfile.deleteMany({ where: { userId: u.id } });
      await prisma.user.delete({ where: { id: u.id } });
      console.log(`  ✓ Deleted: ${u.name} (${u.email})`);
    } catch (e) {
      console.log(`  ✗ Failed: ${u.name} - ${e.message.split('\n')[0]}`);
    }
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
