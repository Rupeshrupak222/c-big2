const { prisma } = require('./db/prisma');
(async () => {
  const updates = [
    { email: 'soniritumbhara@gmail.com', firebaseUid: 'THuHzI6rJLbnongYZTM7qsTq5AC3' },
    { email: 'pravallika9080@gmail.com', firebaseUid: 'dPFUnkR4zoVcsxECcy04lwjbMq62' },
    { email: 'harichandana030181@gmail.com', firebaseUid: '6EyA5TVZcIMnc1BwSWqOLJUCczy2' },
    { email: 'uligithijayanthi@gmail.com', firebaseUid: 'rAfD3o1JBybkAcKMcvRJQ023X0G2' },
    { email: 'reddygangothri20@gmail.com', firebaseUid: 'xyYuoAXHtDPxsKVDVw34m9MJQ6z2' },
  ];
  for (const u of updates) {
    try {
      await prisma.user.update({ where: { email: u.email }, data: { firebaseUid: u.firebaseUid } });
      console.log('Updated:', u.email, '->', u.firebaseUid);
    } catch (e) {
      console.log('Failed:', u.email, '-', e.message);
    }
  }
  console.log('Done! Call history and attendance will now sync for these users.');
  await prisma.$disconnect();
})();
