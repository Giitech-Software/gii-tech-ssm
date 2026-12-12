// src/services/StudentService.ts
import { db } from "../firebaseConfig";
import {
  collection,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  getDoc,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { TENANT_ID } from "../config/tenant";

const STUDENTS_COLLECTION = "students";

/**
 * Fetch all students
 */
export const fetchStudents = async () => {
  const snapshot = await getDocs(query(collection(db, STUDENTS_COLLECTION), where("tenantId", "==", TENANT_ID)));
  const records = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  if (records.length) return records;

  // Some older accounts were provisioned in users before their directory
  // profile was created. Keep the report useful by falling back to the same
  // tenant-scoped user records.
  try {
    const usersSnapshot = await getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID)));
    return usersSnapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((item: any) => String(item.role || "").toLowerCase() === "student");
  } catch (error) {
    // Teachers may read student profiles but are not allowed to enumerate the
    // users collection. An empty directory is preferable to blocking the page
    // when the legacy fallback is unavailable.
    console.warn("Student user fallback unavailable", error);
    return records;
  }
};

/**
 * Fetch a single student by ID
 */
export const fetchStudentById = async (studentId: string) => {
  const ref = doc(db, STUDENTS_COLLECTION, studentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Student not found");
  return { id: snap.id, ...snap.data() };
};

/**
 * Add a new student
 */
export const addStudent = async (data: any) => {
  const docRef = await addDoc(collection(db, STUDENTS_COLLECTION), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

/**
 * Update existing student
 */
export const updateStudent = async (studentId: string, data: any) => {
  const ref = doc(db, STUDENTS_COLLECTION, studentId);
  await updateDoc(ref, data);
};

/**
 * Delete student
 */
export const deleteStudent = async (studentId: string) => {
  const ref = doc(db, STUDENTS_COLLECTION, studentId);
  await updateDoc(ref, { status: "archived", loginDisabled: true, archivedAt: serverTimestamp() });
};

