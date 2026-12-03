import { db } from './firebaseConfig.js';
import { doc, setDoc, deleteField } from 'firebase/firestore';

async function test() {
  try {
    const ref = doc(db, 'users', 'testUser123');
    await setDoc(ref, { _forceMidnightWipe: deleteField(), test: 123 }, { merge: true });
    console.log("Write SUCCESSFUL");
    process.exit(0);
  } catch (err) {
    console.error("Write FAILED:", err);
    process.exit(1);
  }
}
test();
