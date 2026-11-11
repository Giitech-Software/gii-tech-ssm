import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type MobileRanking = { studentId: string; studentName: string; classId?: string; streamId?: string; average: number; position: number; streamPosition?: number; classPosition?: number };

export async function fetchAdminRankings() {
  const [studentsSnapshot, gradesSnapshot] = await Promise.all([
    getDocs(query(collection(db, "students"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "grades"), where("tenantId", "==", TENANT_ID))),
  ]);
  const names = new Map<string, { name: string; classId?: string; streamId?: string }>();
  studentsSnapshot.docs.forEach(item => { const data = item.data(); names.set(item.id, { name: String(data.displayName || data.studentName || item.id), classId: data.classId, streamId: data.streamId || data.stream }); });
  const totals = new Map<string, { sum: number; count: number }>();
  gradesSnapshot.docs.forEach(item => { const data = item.data(); const id = String(data.studentId || ""); const mark = Number(data.percentage ?? data.score); if (!id || !Number.isFinite(mark)) return; const current = totals.get(id) || { sum: 0, count: 0 }; totals.set(id, { sum: current.sum + mark, count: current.count + 1 }); });
  const ranked = [...totals.entries()].map(([studentId, value]) => ({ studentId, studentName: names.get(studentId)?.name || studentId, classId: names.get(studentId)?.classId, streamId: names.get(studentId)?.streamId, average: Math.round(value.sum / value.count) })).sort((a, b) => b.average - a.average);
  let previous = -1;
  const withOverall = ranked.map((item, index) => { const position = item.average === previous ? index : index + 1; previous = item.average; return { ...item, position }; });
  const positionFor = (items: typeof withOverall) => { let last = -1; return items.map((item, index) => { const position = item.average === last ? index : index + 1; last = item.average; return { id: item.studentId, position }; }); };
  const classPositions = new Map<string, number>();
  const streamPositions = new Map<string, number>();
  [...new Set(withOverall.map(item => item.classId).filter(Boolean))].forEach(classId => positionFor(withOverall.filter(item => item.classId === classId)).forEach(item => classPositions.set(item.id, item.position)));
  [...new Set(withOverall.map(item => `${item.classId || ""}::${item.streamId || ""}`).filter(key => !key.endsWith("::")))].forEach(key => { const [classId, streamId] = key.split("::"); positionFor(withOverall.filter(item => item.classId === classId && item.streamId === streamId)).forEach(item => streamPositions.set(item.id, item.position)); });
  return withOverall.map(item => ({ ...item, classPosition: classPositions.get(item.studentId), streamPosition: streamPositions.get(item.studentId) }));
}
