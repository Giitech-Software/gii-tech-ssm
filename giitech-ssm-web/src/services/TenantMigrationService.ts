import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../firebaseConfig";

const functions = getFunctions(app, "africa-south1");
export async function backfillAstemTenant(preview = false) {
  return (await httpsCallable<{ preview: boolean }, { updated: number; skipped: number; matches: { tenantId: string; schoolName: string; count: number }[] }>(functions, "backfillAstemTenant")({ preview })).data;
}
