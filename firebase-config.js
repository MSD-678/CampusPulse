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

const firebaseConfig = {
  apiKey: "AIzaSyDHZ2x0TW62FubB_LnS3636nZRQK1YX3Kg",
  authDomain: "campuspulse-ba925.firebaseapp.com",
  projectId: "campuspulse-ba925",
  storageBucket: "campuspulse-ba925.firebasestorage.app",
  messagingSenderId: "296367135210",
  appId: "1:296367135210:web:36291b547f3cf9f5cc3a93"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const reportsRef = collection(db, "reports");

export async function addReport(data) {
  return await addDoc(reportsRef, {
    ...data,
    votes: 1,
    status: "Open",
    createdAt: serverTimestamp()
  });
}

export async function upvoteReport(id) {
  const ref = doc(db, "reports", id);
  await updateDoc(ref, { votes: increment(1) });
}

export async function updateReportStatus(id, newStatus) {
  const ref = doc(db, "reports", id);
  await updateDoc(ref, { status: newStatus });
}

export function subscribeToReports(callback) {
  const q = query(reportsRef, orderBy("votes", "desc"));
  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(items);
  });
}