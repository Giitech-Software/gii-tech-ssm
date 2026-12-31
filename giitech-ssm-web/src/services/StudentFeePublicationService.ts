import { collection, doc, getDocs, query, serverTimestamp, where, setDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type StudentFeePublication = { id: string; tenantId: string; studentId: string; studentName: string; published: boolean; ledgerFingerprint?: string; publishedAt?: unknown; publishedBy?: string };

export async function publishStudentFees(studentId: string, studentName: string, publishedBy: string, published: boolean, ledgerFingerprint?: string) {
  const ref = doc(db, "studentFeePublications", `${TENANT_ID}_${studentId}`);
  await setDoc(ref, { tenantId: TENANT_ID, studentId, studentName, published, ledgerFingerprint: ledgerFingerprint || null, publishedAt: published ? serverTimestamp() : null, publishedBy: published ? publishedBy : null, updatedAt: serverTimestamp() }, { merge: true });
}

export async function fetchPublishedStudentFees(studentIds: string[]) {
  if (!studentIds.length) return [] as StudentFeePublication[];
  const result: StudentFeePublication[] = [];
  for (let index = 0; index < studentIds.length; index += 10) {
    const snapshot = await getDocs(query(collection(db, "studentFeePublications"), where("tenantId", "==", TENANT_ID), where("studentId", "in", studentIds.slice(index, index + 10)), where("published", "==", true)));
    result.push(...snapshot.docs.map(item => ({ id: item.id, ...item.data() }) as StudentFeePublication));
  }
  return result;
}
