const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const app = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  })
}, 'del-temp');

const db = getFirestore(app);

async function main() {
  const collections = ['techTeamMembers', 'tech_team', 'team_members', 'users'];
  for (const col of collections) {
    const snap = await db.collection(col).where('email', '==', 'daiwaik@adyapan.com').get();
    if (!snap.empty) {
      for (const doc of snap.docs) {
        await doc.ref.delete();
        console.log('Deleted from', col, ':', doc.id);
      }
    } else {
      console.log(col, ': not found');
    }
  }
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
