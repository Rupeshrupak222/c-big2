const { prisma } = require('./db/prisma');
(async () => {
  const updates = [
    { email: 'pradeep14102@gmail.com', firebaseUid: 'uwSx63VCX7cYmybDR5Yevl7NjDz1' },
    { email: 'saketkumarsahu0607@gmail.com', firebaseUid: 'KyQ5kwL6p8TQlap8nTtCPoQqwiD3' },
    { email: 'karthik955351@gmail.com', firebaseUid: 'RcgUyfeDMnhrpSzeS5eU1TKiYL72' },
    { email: 'satyaganesh149@gmail.com', firebaseUid: 'pPERWqbabkVjNeYJbzXpg6usxLX2' },
  ];
  for (const u of updates) {
    try {
      await prisma.user.update({ where: { email: u.email }, data: { firebaseUid: u.firebaseUid } });
      console.log('Updated:', u.email, '->', u.firebaseUid);
    } catch (e) {
      console.log('Failed:', u.email, '-', e.message);
    }
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
