import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../firebaseConfig";

const functions = getFunctions(app, "africa-south1");
export type MobileInstitutionalAiAnalysis = { executiveSummary: string; keyFindings: string[]; possibleCauses: string[]; positiveEffects: string[]; negativeEffects: string[]; risks: string[]; recommendations: string[]; confidence: "high" | "medium" | "low" };
export async function generateInstitutionalAiAnalysis(analytics: unknown) { const call = httpsCallable<{ analytics: unknown }, MobileInstitutionalAiAnalysis>(functions, "generateInstitutionalAiAnalysis"); return (await call({ analytics })).data; }
export async function requestInstitutionalAiAccess() { const call = httpsCallable<undefined, { status: string }>(functions, "requestInstitutionalAiAccess"); return (await call(undefined)).data; }
