import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type AttendanceAnalyticsRecord = { id: string; studentId: string; studentName: string; classId: string; date: string; status?: string; present?: boolean; method?: string; term?: string; academicYear?: string };

export async function getAttendanceAnalyticsRecords() {
  const snapshot = await getDocs(query(collection(db, "attendance"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as AttendanceAnalyticsRecord));
}
