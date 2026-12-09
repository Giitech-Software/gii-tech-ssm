// services/classService.ts
import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import {
  generateClassId,
  generateStreamId,
} from "../utils/idGenerator";
import { TENANT_ID } from "../config/tenant";

/**
 * ✅ Fetch all classes with their department names and streams
 */
export const fetchClasses = async () => {
  const snapshot = await getDocs(query(collection(db, "classes"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
};

export const fetchClassTeachers = async () => {
  const [teacherSnapshot, userSnapshot] = await Promise.all([
    getDocs(query(collection(db, "teachers"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID))),
  ]);
  const records = new Map<string, any>();
  teacherSnapshot.docs.forEach((item) => records.set(item.id, { id: item.id, ...item.data() }));
  userSnapshot.docs.forEach((item) => {
    const data = item.data();
    if (data.role === "teacher") records.set(item.id, { id: item.id, ...data });
  });
  return [...records.values()].map((item) => ({
    ...item,
    assignmentId: item.userId || item.teacherId || item.id,
    displayName: item.displayName || item.name || item.fullName || item.email || item.userId || item.id,
  }));
};

export const assignClassTeacher = async (classId: string, teacherId: string, teacherName: string) => {
  await setDoc(doc(db, "classes", classId), {
    teacherId: teacherId || null,
    classTeacherId: teacherId || null,
    classTeacherName: teacherName || null,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

/**
 * ✅ Add a new class under a department
 */
export const addClass = async (
  name: string,
  departmentId: string,
  departmentName: string,
  educationLevel = ""
) => {
  if (!name.trim()) throw new Error("Class name is required");

  const classId = await generateClassId(TENANT_ID);

  await setDoc(doc(db, "classes", classId), {
    classId,
    name,
    departmentId,
    departmentName,
    educationLevel,
    createdAt: serverTimestamp(),
    streams: [],
    tenantId: TENANT_ID,
  });
};

export const updateClass = async (
  classId: string,
  name: string,
  departmentId: string,
  departmentName: string,
  educationLevel = "",
) => {
  if (!name.trim()) throw new Error("Class name is required");
  await setDoc(doc(db, "classes", classId), {
    name: name.trim(),
    departmentId,
    departmentName,
    educationLevel,
    tenantId: TENANT_ID,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

/**
 * ✅ Add a stream under a specific class
 */
export const addStream = async (classId: string, streamName: string) => {
  if (!streamName.trim()) throw new Error("Stream name is required");

  const streamId = await generateStreamId(TENANT_ID);
  const classRef = doc(db, "classes", classId);
  const classSnap = await getDoc(classRef);

  if (!classSnap.exists()) throw new Error("Class not found");

  const classData = classSnap.data();
  const updatedStreams = [
    ...(classData.streams || []),
    { streamId, name: streamName },
  ];

  await setDoc(classRef, { ...classData, streams: updatedStreams }, { merge: true });
};

/**
 * ✅ Delete a class by ID
 */
export const deleteClass = async (classId: string) => {
  await deleteDoc(doc(db, "classes", classId));
};
