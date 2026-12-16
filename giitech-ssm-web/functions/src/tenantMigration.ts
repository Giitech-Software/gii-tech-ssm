import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const collections = ["users", "students", "teachers", "staff", "attendance", "staffAttendance", "attendanceFaceEnrollments", "attendanceFaceVerifications", "assignments"];

export const backfillAstemTenant = onCall({ region: "africa-south1" }, async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
  const db = getFirestore(); const profile = await db.collection("users").doc(request.auth.uid).get();
  if (!["admin", "superadmin"].includes(String(profile.data()?.role || "").toLowerCase())) throw new HttpsError("permission-denied", "Administrator access is required.");
  const tenants = await db.collection("tenants").get();
  const tenantByCode = new Map<string, string>();
  tenants.docs.forEach(item => {
    const data = item.data();
    tenantByCode.set(item.id.toLowerCase(), item.id);
    if (data.schoolCode) tenantByCode.set(String(data.schoolCode).trim().toLowerCase(), item.id);
  });
  let updated = 0;
  let skipped = 0;
  const matches = new Map<string, { tenantId: string; schoolName: string; count: number }>();
  for (const name of collections) {
    const snapshot = await db.collection(name).get();
    let batch = db.batch(); let writes = 0;
    for (const item of snapshot.docs) {
      const data = item.data();
      if (data.tenantId) continue;
      const schoolCode = String(data.schoolCode || data.schoolId || data.school || "").trim().toLowerCase();
      const resolvedTenantId = tenantByCode.get(schoolCode);
      if (!resolvedTenantId) { skipped++; continue; }
      const tenantData = tenants.docs.find(tenant => tenant.id === resolvedTenantId)?.data() || {};
      const current = matches.get(resolvedTenantId) || { tenantId: resolvedTenantId, schoolName: String(tenantData.schoolName || resolvedTenantId), count: 0 };
      current.count++;
      matches.set(resolvedTenantId, current);
      if (request.data?.preview === true) continue;
      batch.update(item.ref, { tenantId: resolvedTenantId, migratedAt: FieldValue.serverTimestamp() }); writes++; updated++;
      if (writes === 450) { await batch.commit(); batch = db.batch(); writes = 0; }
    }
    if (writes) await batch.commit();
  }
  return { updated, skipped, matches: [...matches.values()] };
});
