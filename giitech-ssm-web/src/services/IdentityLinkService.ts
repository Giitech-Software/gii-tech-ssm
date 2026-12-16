import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";
import type { StudentDirectoryRecord } from "./DirectoryService";

export interface ParentDirectoryRecord {
  id: string;
  parentId: string;
  userId?: string;
  displayName: string;
  email?: string;
  studentIds: string[];
}

export async function updateParentProfile(parent: ParentDirectoryRecord, changes: { displayName: string; email?: string }) {
  await updateDoc(doc(db, "parents", parent.id), { displayName: changes.displayName.trim(), email: changes.email?.trim() || "", updatedAt: serverTimestamp() });
}

export async function deleteParentProfile(parent: ParentDirectoryRecord, students: StudentDirectoryRecord[]) {
  const batch = writeBatch(db);
  students.filter(student => parent.studentIds.includes(student.studentId || student.id)).forEach(student => batch.update(doc(db, "students", student.id), { parentId: "", updatedAt: serverTimestamp() }));
  await batch.commit();
  await deleteDoc(doc(db, "parents", parent.id));
}

export async function fetchParentDirectory(): Promise<ParentDirectoryRecord[]> {
  const snapshot = await getDocs(query(collection(db, "parents"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs
    .map((item) => {
      const data = item.data();
      return {
        id: item.id,
        parentId: data.parentId || item.id,
        userId: data.userId,
        displayName: data.displayName || data.name || "Parent",
        email: data.email,
        studentIds: data.studentIds || [],
      };
    })
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
}

export async function linkStudentToParent(
  student: StudentDirectoryRecord,
  parent: ParentDirectoryRecord,
  previousParent?: ParentDirectoryRecord
) {
  const studentId = student.studentId || student.id;
  const batch = writeBatch(db);
  batch.update(doc(db, "students", student.id), {
    parentId: parent.parentId,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, "parents", parent.id), {
    studentIds: arrayUnion(studentId),
    updatedAt: serverTimestamp(),
  });
  if (previousParent && previousParent.parentId !== parent.parentId) {
    batch.update(doc(db, "parents", previousParent.id), {
      studentIds: arrayRemove(studentId),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function unlinkStudentFromParent(student: StudentDirectoryRecord, parent: ParentDirectoryRecord) {
  const studentId = student.studentId || student.id;
  const batch = writeBatch(db);
  batch.update(doc(db, "students", student.id), {
    parentId: "",
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, "parents", parent.id), {
    studentIds: arrayRemove(studentId),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
