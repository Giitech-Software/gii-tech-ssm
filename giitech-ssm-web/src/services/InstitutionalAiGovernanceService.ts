import { collection, doc, getDocs, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";

export type AiAccessRequest = { id: string; tenantId: string; requesterId: string; requesterName?: string; requesterEmail?: string; status: "pending" | "approved" | "rejected"; requestedAt?: unknown; };
export type AiTenantAccess = { tenantId: string; enabled: boolean; dailyLimit: number; monthlyBudget: number; updatedAt?: unknown; };
export async function fetchAiAccessRequests() { const snapshot = await getDocs(query(collection(db, "aiAccessRequests"), orderBy("requestedAt", "desc"))); return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as AiAccessRequest)); }
export async function fetchAiTenantAccess() { const snapshot = await getDocs(collection(db, "aiAccess")); return snapshot.docs.map(item => ({ tenantId: item.id, ...item.data() } as AiTenantAccess)); }
export async function decideAiAccess(request: AiAccessRequest, status: "approved" | "rejected") { await setDoc(doc(db, "aiAccessRequests", request.id), { status, updatedAt: serverTimestamp() }, { merge: true }); if (status === "approved") await setDoc(doc(db, "aiAccess", request.tenantId), { tenantId: request.tenantId, enabled: true, dailyLimit: 100, monthlyBudget: 0, updatedAt: serverTimestamp() }, { merge: true }); }
export async function saveAiTenantAccess(access: AiTenantAccess) { await setDoc(doc(db, "aiAccess", access.tenantId), { ...access, updatedAt: serverTimestamp() }, { merge: true }); }
export async function fetchAiInstitutionalAudit() { const snapshot = await getDocs(query(collection(db, "aiInstitutionalAudit"), orderBy("createdAt", "desc"))); return snapshot.docs.slice(0, 50).map(item => ({ id: item.id, ...item.data() })); }
