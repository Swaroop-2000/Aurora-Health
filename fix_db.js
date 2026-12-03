
import { initializeApp } from "firebase/app";
import { getFirestore, doc, updateDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyASPhYJM_iPfrSad_0g9cx-BgJsb_13RlI",
  projectId: "eye-disease-prediction-5b87a"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function run() {
  try {
    const userRef = doc(db, "users", "defaultUser");
    await updateDoc(userRef, {
      lastUpdatedDate: "2026-06-12" // Force it back to Friday!
    });
    console.log("Database successfully backdated to Friday!");
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}

run();

