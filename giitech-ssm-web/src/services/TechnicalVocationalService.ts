import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { auth } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type TechnicalRecord = { id: string; tenantId: string; [key: string]: string | number | boolean | null | undefined };
const collections = ["technicalLearners", "technicalTrades", "technicalCompetencies", "practicalAssessments", "apprenticeships", "certifications"] as const;
export type TechnicalCollection = typeof collections[number];
export const technicalCollections = collections;

export function calculateTechnicalProgress(learnerId: string, assessments: TechnicalRecord[], apprenticeships: TechnicalRecord[], competencyCount = 0) {
  const learnerAssessments = assessments.filter((item) => item.learnerId === learnerId || item.studentId === learnerId);
  const approvedAssessments = learnerAssessments.filter((item) => ["assessed", "moderated", "approved", "certified"].includes(String(item.status)));
  const scored = learnerAssessments.filter((item) => item.practicalScore != null || item.theoryScore != null);
  const scores = scored.flatMap((item) => [item.theoryScore, item.practicalScore].filter((value) => typeof value === "number") as number[]);
  const assessmentCompletion = competencyCount ? Math.min(100, Math.round((approvedAssessments.length / competencyCount) * 100)) : (learnerAssessments.length ? 100 : 0);
  const apprenticeship = apprenticeships.find((item) => item.learnerId === learnerId || item.studentId === learnerId);
  const apprenticeshipCompletion = apprenticeship?.status === "completed" || apprenticeship?.status === "approved" ? 100 : apprenticeship?.status === "in_progress" ? 50 : 0;
  const averageScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
  return { assessmentCount: learnerAssessments.length, approvedAssessmentCount: approvedAssessments.length, assessmentCompletion, apprenticeshipCompletion, averageScore, eligibleForCertification: assessmentCompletion >= 100 && apprenticeshipCompletion === 100 };
}

async function audit(action: string, collectionName: TechnicalCollection, recordId: string, details: Record<string, unknown> = {}) {
  const actor = auth.currentUser;
  if (!actor) return;
  await addDoc(collection(db, "technicalAuditLogs"), { tenantId: TENANT_ID, actorUid: actor.uid, actorEmail: actor.email || "", action, collectionName, recordId, details, createdAt: serverTimestamp() });
}

export async function fetchTechnicalRecords(collectionName: TechnicalCollection) {
  const snapshot = await getDocs(query(collection(db, collectionName), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((item) => ({ id: item.id, tenantId: TENANT_ID, ...item.data() })) as TechnicalRecord[];
}

export async function createTechnicalRecord(collectionName: TechnicalCollection, data: Record<string, unknown>) {
  const reference = await addDoc(collection(db, collectionName), { ...data, tenantId: TENANT_ID, status: data.status || "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await audit("create", collectionName, reference.id, { status: data.status || "active" });
  return reference.id;
}

export async function updateTechnicalRecord(collectionName: TechnicalCollection, id: string, data: Record<string, unknown>) {
  await updateDoc(doc(db, collectionName, id), { ...data, tenantId: TENANT_ID, updatedAt: serverTimestamp() });
  await audit("update", collectionName, id, { changedKeys: Object.keys(data), status: data.status || "" });
}

export async function deleteTechnicalRecord(collectionName: TechnicalCollection, id: string) {
  await deleteDoc(doc(db, collectionName, id));
  await audit("delete", collectionName, id);
}
