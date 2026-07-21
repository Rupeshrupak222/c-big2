const { prisma } = require('./db/prisma');
(async () => {
  const inactive = await prisma.user.findMany({
    where: { isActive: false },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
  console.log(`Found ${inactive.length} inactive users:\n`);
  inactive.forEach(u => console.log(`  - ${u.name} (${u.email}) [${u.role}]`));
  
  // Check if any have associated data
  for (const u of inactive) {
    const sales = await prisma.sale.count({ where: { salespersonId: u.id } });
    const enrollments = await prisma.enrollment.count({ where: { salespersonId: u.id } });
    const leads = await prisma.lead.count({ where: { salespersonId: u.id } });
    if (sales > 0 || enrollments > 0 || leads > 0) {
      console.log(`  ⚠️  ${u.name} has ${sales} sales, ${enrollments} enrollments, ${leads} leads`);
    }
  }
  console.log('\nRun the delete script only if you are sure.');
  await prisma.$disconnect();
})();
