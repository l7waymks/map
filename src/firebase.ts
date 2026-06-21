import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAu2iWAA8WmMdkMRAC95FneRF-oV8Hafh4",
  authDomain: "corded-principle-5dzmz.firebaseapp.com",
  projectId: "corded-principle-5dzmz",
  storageBucket: "corded-principle-5dzmz.firebasestorage.app",
  messagingSenderId: "716619948402",
  appId: "1:716619948402:web:ef17bf117c131e1e1dbdeb"
};

const app = initializeApp(firebaseConfig);

// Initialize Firestore with the specific custom database ID provided in the config
export const db = getFirestore(app, "ai-studio-ca385af0-d7d1-4e5a-90f0-6ed01800913a");
