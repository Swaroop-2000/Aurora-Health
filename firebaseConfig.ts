import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { initializeAuth, getReactNativePersistence, getAuth } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyASPhYJM_iPfrSad_0g9cx-BgJsb_13RlI",
  authDomain: "eye-disease-prediction-5b87a.firebaseapp.com",
  databaseURL: "https://eye-disease-prediction-5b87a-default-rtdb.firebaseio.com",
  projectId: "eye-disease-prediction-5b87a",
  storageBucket: "eye-disease-prediction-5b87a.firebasestorage.app",
  messagingSenderId: "674297555728",
  appId: "1:674297555728:web:e6ad856920729c9fab5395",
  measurementId: "G-FM8WP515BB"
};

// Initialize Firebase
let app;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (error) {
  auth = getAuth(app);
}

const db = getFirestore(app);

export { auth, db, app };
