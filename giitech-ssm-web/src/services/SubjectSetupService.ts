import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type ClassSubjectSetup = { classId: string; subjects: string[]; updatedAt?: unknown; updatedBy?: string };
export type TeacherSubjectAssignment = { id: string; teacherId: string; teacherName: string; classId: string; subject: string; role: "subjectTeacher" };

const clean = (subjects: unknown[]) => [...new Set(subjects.map(subject => {
  if (typeof subject === "string") return subject.trim();
  if (subject && typeof subject === "object") {
    const value = subject as { name?: string; subjectName?: string; subjectId?: string };
    return String(value.name || value.subjectName || value.subjectId || "").trim();
  }
  return "";
}).filter(Boolean))].sort((a, b) => a.localeCompare(b));

export async function fetchClassSubjectSetup(classId: string, className = ""): Promise<ClassSubjectSetup> {
  const snapshot = await getDoc(doc(db, "classSubjects", classId));
  if (snapshot.exists()) {
    const data = snapshot.data();
    const subjects = clean(Array.isArray(data.subjects) ? data.subjects : Array.isArray(data.subjectList) ? data.subjectList : []);
    if (subjects.length) return { classId, subjects };
  }

  // Older class records may store the class identifier in a field while the
  // class-subject document uses a generated document ID. Resolve that legacy
  // shape as well so configured subjects still appear in the gradebook.
  const fallback = await getDocs(query(collection(db, "classSubjects"), where("tenantId", "==", TENANT_ID)));
  const normalizedClassValues = [classId, className].filter(Boolean).map(value => String(value).trim().toLowerCase());
  const record = fallback.docs.find(item => {
    const data = item.data();
    const classValues = [item.id, data.classId, data.class, data.className, ...(Array.isArray(data.classIds) ? data.classIds : [])]
      .filter(Boolean).map(value => String(value).trim().toLowerCase());
    return classValues.some(value => normalizedClassValues.includes(value));
  });
  if (!record) return { classId, subjects: [] };
  const data = record.data();
  return { classId, subjects: clean(Array.isArray(data.subjects) ? data.subjects : Array.isArray(data.subjectList) ? data.subjectList : []) };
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
