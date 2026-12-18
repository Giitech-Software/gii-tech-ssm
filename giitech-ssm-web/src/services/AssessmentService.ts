import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";
import { calculateFinalScore, getGradingConfiguration } from "./GradingConfigurationService";

export interface AcademicTerm {
  id: string;
  name: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  status: "planned" | "active" | "closed";
}

export interface ExamAssessment {
  id: string;
  name: string;
  classId: string;
  classIds?: string[];
  termId: string;
  term: string;
  academicYear: string;
  startDate: string;
  endDate?: string;
  departmentId?: string;
  departmentName?: string;
  streamId?: string;
  streamName?: string;
}

export interface AssessmentStudent {
  id: string;
  studentId: string;
  displayName: string;
}

export interface ExamGradeEntry {
  studentId: string;
  studentName: string;
  mark: number;
  classScore?: number;
  examScore?: number;
  project1?: number;
  project2?: number;
  test1?: number;
  test2?: number;
}

export async function fetchTerms(): Promise<AcademicTerm[]> {
  const snapshot = await getDocs(query(collection(db, "terms"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as AcademicTerm)
    .sort((left, right) => right.startDate.localeCompare(left.startDate));
}

export async function createTerm(term: Omit<AcademicTerm, "id">) {
  return addDoc(collection(db, "terms"), { ...term, tenantId: TENANT_ID, createdAt: serverTimestamp() });
}

export async function deleteTerm(id: string) {
  await deleteDoc(doc(db, "terms", id));
}

export async function updateTerm(id: string, term: Partial<Omit<AcademicTerm, "id">>) {
  await updateDoc(doc(db, "terms", id), { ...term, tenantId: TENANT_ID, updatedAt: serverTimestamp() });
}

export async function fetchExamAssessments(): Promise<ExamAssessment[]> {
  const snapshot = await getDocs(query(collection(db, "exams"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as ExamAssessment)
    .sort((left, right) => right.startDate.localeCompare(left.startDate));
}

export async function createExamAssessment(exam: Omit<ExamAssessment, "id">) {
  return addDoc(collection(db, "exams"), { ...exam, tenantId: TENANT_ID, createdAt: serverTimestamp() });
}

export async function deleteExamAssessment(id: string) {
  await deleteDoc(doc(db, "exams", id));
}

export async function updateExamAssessment(id: string, exam: Partial<Omit<ExamAssessment, "id">>) {
  await updateDoc(doc(db, "exams", id), { ...exam, tenantId: TENANT_ID, updatedAt: serverTimestamp() });
}

export async function fetchAssessmentStudents(classId: string, streamId = ""): Promise<AssessmentStudent[]> {
  // Read the tenant once and filter locally. This avoids composite-index
  // failures and supports older student records that use `stream` instead of
  // the normalized `streamId` field.
  const [snapshot, classSnapshot] = await Promise.all([
    getDocs(query(collection(db, "students"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "classes"), where("tenantId", "==", TENANT_ID))),
  ]);
  const selectedClass = classSnapshot.docs.find((item) => {
    const data = item.data();
    return [item.id, data.classId, data.name, data.className].filter(Boolean).map(String).includes(String(classId));
  });
  const selectedClassValues = selectedClass ? [selectedClass.id, selectedClass.data().classId, selectedClass.data().name, selectedClass.data().className].filter(Boolean).map(value => String(value).trim().toLowerCase()) : [String(classId).trim().toLowerCase()];
  return snapshot.docs
    .map((item) => {
      const data = item.data();
      return {
        id: item.id,
        studentId: data.studentId || item.id,
        displayName: data.displayName || data.studentName || data.name || "Student",
      };
    })
    .filter((student) => {
      const data = snapshot.docs.find((item) => item.id === student.id)?.data() || {};
      const studentClassValues = [data.classId, data.className, data.class].filter(Boolean).map(value => String(value).trim().toLowerCase());
      const classMatches = studentClassValues.some((value) => selectedClassValues.includes(value));
      if (!classMatches) return false;
      if (!streamId) return true;
      const streamValues = [data.streamId, data.stream, data.streamName].filter(Boolean).map(value => String(value).trim().toLowerCase());
      const normalizedStreamId = String(streamId).trim().toLowerCase();
      const selectedStream = selectedClass?.data()?.streams?.find((item: { streamId?: string; id?: string; name?: string }) => [item.streamId, item.id, item.name].filter(Boolean).map(value => String(value).trim().toLowerCase()).includes(normalizedStreamId));
      return streamValues.includes(normalizedStreamId) || Boolean(selectedStream && streamValues.includes(String(selectedStream.name).trim().toLowerCase()));
    })
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
}

export async function fetchExamGradeEntries(examId: string, subject: string) {
  const gradeQuery = query(
    collection(db, "grades"),
    where("tenantId", "==", TENANT_ID),
    where("examId", "==", examId),
    where("subject", "==", subject)
  );
  const snapshot = await getDocs(gradeQuery);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Array<ExamGradeEntry & { id: string }>;
}

const gradeId = (examId: string, subject: string, studentId: string) =>
  `exam_${examId}_${subject.replace(/[^a-zA-Z0-9]+/g, "_")}_${studentId}`;

export async function saveExamGrades(
  exam: ExamAssessment,
  subject: string,
  entries: ExamGradeEntry[],
  teacherId: string
) {
  const cleanSubject = subject.trim();
  if (!cleanSubject) throw new Error("Subject is required.");
  if (entries.some((entry) => !Number.isFinite(entry.mark) || entry.mark < 0 || entry.mark > 100 || [entry.classScore, entry.examScore, entry.project1, entry.project2, entry.test1, entry.test2].some((value) => value != null && (!Number.isFinite(value) || value < 0 || value > 100)))) {
    throw new Error("Every mark must be between 0 and 100.");
  }

  const batch = writeBatch(db);
  const gradingConfiguration = await getGradingConfiguration();
  entries.forEach((entry) => {
    batch.set(
      doc(db, "grades", gradeId(exam.id, cleanSubject, entry.studentId)),
      {
        tenantId: TENANT_ID,
        assessmentType: "exam",
        examId: exam.id,
        examName: exam.name,
        studentId: entry.studentId,
        studentName: entry.studentName,
        classId: exam.classId,
        subject: cleanSubject,
        academicYear: exam.academicYear,
        termId: exam.termId,
        term: exam.term,
        teacherId,
        mark: entry.mark,
        score: entry.mark,
        classScore: entry.classScore,
        examScore: entry.examScore,
        project1: entry.project1,
        project2: entry.project2,
        test1: entry.test1,
        test2: entry.test2,
        finalScore: calculateFinalScore(entry.classScore, entry.examScore, gradingConfiguration),
        total: 100,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });
  await batch.commit();
}
