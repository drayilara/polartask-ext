// src/lib/firebase.ts
import { initializeApp, getApps } from "firebase/app"
import { getAuth } from "firebase/auth/web-extension"
import { getFirestore } from "firebase/firestore"

// SAME config you already use
const firebaseConfig = {
  apiKey: "AIzaSyAGtg9UveMh7tNfR0tUlV4pUmxrc_I3qCI",
  authDomain: "polartask-extension.firebaseapp.com",
  projectId: "polartask-extension",
  storageBucket: "polartask-extension.firebasestorage.app",
  messagingSenderId: "704710759217",
  appId: "1:704710759217:web:ad43af5311d57ab3f29610",
  measurementId: "G-9JEGT1060G"
}

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)