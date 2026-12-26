// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  increment,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDHZ2x0TW62FubB_LnS3636nZRQK1YX3Kg",
  authDomain: "campuspulse-ba925.firebaseapp.com",
  projectId: "campuspulse-ba925",
  storageBucket: "campuspulse-ba925.firebasestorage.app",
  messagingSenderId: "296367135210",
  appId: "1:296367135210:web:36291b547f3cf9f5cc3a93"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const reportsRef = collection(db, "reports");

// 1. Add a new campus issue pin
export async function addReport(data) {
  return await addDoc(reportsRef, {
    ...data,
    votes: 1,
    status: "Open",
    createdAt: serverTimestamp()
  });
}

// 2. Upvote an existing pin (+1)
export async function upvoteReport(id) {
  const ref = doc(db, "reports", id);
  await updateDoc(ref, { votes: increment(1) });
}

// 3. Admin updates status (Open -> In Progress -> Fixed)
export async function updateReportStatus(id, newStatus) {
  const ref = doc(db, "reports", id);
  await updateDoc(ref, { status: newStatus });
}

// 4. Real-time listener for both index.html and admin.html
export function subscribeToReports(callback) {
  const q = query(reportsRef, orderBy("votes", "desc"));
  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(items);
  });
}