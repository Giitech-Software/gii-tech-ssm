import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type TechnicalRecord = { id: string; tenantId: string; [key: string]: unknown };
const collections = ["technicalLearners", "technicalTrades", "technicalCompetencies", "practicalAssessments", "apprenticeships", "certifications"] as const;
export type TechnicalCollection = typeof collections[number];
export const technicalCollections = collections;

export async function fetchTechnicalRecords(collectionName: TechnicalCollection) {
  const snapshot = await getDocs(query(collection(db, collectionName), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((item) => ({ id: item.id, tenantId: TENANT_ID, ...item.data() })) as TechnicalRecord[];
}

export async function createTechnicalRecord(collectionName: TechnicalCollection, data: Record<string, unknown>) {
  const reference = await addDoc(collection(db, collectionName), { ...data, tenantId: TENANT_ID, status: data.status || "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return reference.id;
}

export async function updateTechnicalRecord(collectionName: TechnicalCollection, id: string, data: Record<string, unknown>) {
  await updateDoc(doc(db, collectionName, id), { ...data, tenantId: TENANT_ID, updatedAt: serverTimestamp() });
}

export async function deleteTechnicalRecord(collectionName: TechnicalCollection, id: string) {
  await deleteDoc(doc(db, collectionName, id));
}
