const { prisma } = require('./db/prisma');
(async () => {
  const updates = [
    { email: 'shubhanshukanthariya@gmail.com', firebaseUid: 'ef6yyANDISVkoBW1DIp8gfowh5L2' },
    { email: 'abhitoshsingh7988@gmail.com', firebaseUid: 'vDXdNM588eVZEmOakwTE9FPs9TB3' },
    { email: 'naninaninani17913@gmail.com', firebaseUid: '5cKRLKAT73dybcKtbeAFB0cKSdt2' },
    { email: 'mrkmanojkumar0033@gmail.com', firebaseUid: 'Exf1jqQL2KTOftHujoAdY3hgCCB2' },
    { email: 'ap8039222@gmail.com', firebaseUid: 'AH754osyFMOoicYd5gc9gNVFd3G3' },
    { email: 'himanshushekharsinghsengar@gmail.com', firebaseUid: 'xgeJQMQ4WoSdJnqwP2nOoZlCj292' },
  ];
  for (const u of updates) {
    try {
      await prisma.user.update({ where: { email: u.email }, data: { firebaseUid: u.firebaseUid } });
      console.log('Updated:', u.email);
    } catch (e) {
      console.log('Failed:', u.email, '-', e.message.split('\n')[0]);
    }
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
