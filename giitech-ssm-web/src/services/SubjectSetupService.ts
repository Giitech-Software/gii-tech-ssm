import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type ClassSubjectSetup = { classId: string; subjects: string[]; updatedAt?: unknown; updatedBy?: string };
export type TeacherSubjectAssignment = { id: string; teacherId: string; teacherName: string; classId: string; subject: string; role: "subjectTeacher" };

const clean = (subjects: string[]) => [...new Set(subjects.map(subject => subject.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

export async function fetchClassSubjectSetup(classId: string): Promise<ClassSubjectSetup> {
  const snapshot = await getDoc(doc(db, "classSubjects", classId));
  return { classId, subjects: snapshot.exists() ? clean((snapshot.data().subjects as string[]) || []) : [] };
}

export async function saveClassSubjectSetup(classId: string, subjects: string[], updatedBy: string) {
  const normalized = clean(subjects);
  if (!classId) throw new Error("Class is required.");
  if (!normalized.length) throw new Error("Add at least one subject.");
  await setDoc(doc(db, "classSubjects", classId), { tenantId: TENANT_ID, classId, subjects: normalized, updatedBy, updatedAt: serverTimestamp() }, { merge: true });
}

export async function fetchAllClassSubjectSetups() {
  const snapshot = await getDocs(collection(db, "classSubjects"));
  return snapshot.docs.map(item => ({ classId: item.id, subjects: clean((item.data().subjects as string[]) || []) }));
}

const assignmentId = (teacherId: string, classId: string, subject: string) => `${teacherId}_${classId}_${subject.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

export async function fetchTeacherSubjectAssignments(teacherId?: string) {
  const base = collection(db, "teacherSubjectAssignments");
  const snapshot = await getDocs(teacherId
    ? query(base, where("tenantId", "==", TENANT_ID), where("teacherId", "==", teacherId))
    : query(base, where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as TeacherSubjectAssignment));
}

export async function saveTeacherSubjectAssignments(classId: string, assignments: Array<{ teacherId: string; teacherName: string; subject: string }>, updatedBy: string) {
  const existing = await getDocs(query(collection(db, "teacherSubjectAssignments"), where("tenantId", "==", TENANT_ID), where("classId", "==", classId)));
  const next = new Map(assignments.filter(item => item.teacherId && item.subject.trim()).map(item => [assignmentId(item.teacherId, classId, item.subject), item]));
  await Promise.all(existing.docs.map(item => deleteDoc(item.ref)));
  await Promise.all([...next.entries()].map(([id, item]) => setDoc(doc(db, "teacherSubjectAssignments", id), { tenantId: TENANT_ID, classId, ...item, subject: item.subject.trim(), role: "subjectTeacher", updatedBy, updatedAt: serverTimestamp() })));
}

export function missingRequiredSubjects(requiredSubjects: string[], recordedSubjects: string[]) {
  const recorded = new Set(recordedSubjects.map(subject => subject.trim().toLowerCase()));
  return requiredSubjects.filter(subject => !recorded.has(subject.toLowerCase()));
}
