import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../firebaseConfig";
import { db } from "../firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
export async function getTenantTeacherAiAccess(tenantId: string) { return (await getDoc(doc(db, "aiAccess", tenantId))).data()?.teacherAiEnabled === true; }
export async function setTenantTeacherAiAccess(enabled: boolean) { const call = httpsCallable<{ enabled: boolean }, { tenantId: string; teacherAiEnabled: boolean }>(getFunctions(app), "setTenantTeacherAiAccess"); return (await call({ enabled })).data; }
