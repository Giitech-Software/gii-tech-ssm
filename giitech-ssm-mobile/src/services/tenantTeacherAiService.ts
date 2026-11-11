import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../firebaseConfig";
const functions = getFunctions(app, "africa-south1");
export async function setTenantTeacherAiAccess(enabled: boolean) { const call = httpsCallable<{ enabled: boolean }, { tenantId: string; teacherAiEnabled: boolean }>(functions, "setTenantTeacherAiAccess"); return (await call({ enabled })).data; }
