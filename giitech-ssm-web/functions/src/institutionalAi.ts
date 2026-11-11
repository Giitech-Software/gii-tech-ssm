import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const geminiApiKey = defineSecret("GEMINI_API_KEY");
const geminiModel = defineString("GEMINI_ASSESSMENT_MODEL", { default: "gemini-2.5-flash-lite" });

const isAdminRole = (role: unknown) => ["admin", "superadmin"].includes(String(role || "").toLowerCase());

export const setTenantTeacherAiAccess = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
  const db = getFirestore(); const profile = (await db.collection("users").doc(request.auth.uid).get()).data() || {};
  if (!["admin", "superadmin"].includes(String(profile.role || "").toLowerCase())) throw new HttpsError("permission-denied", "Only school administrators can manage teacher AI access.");
  const tenantId = String(request.data?.tenantId || profile.tenantId || ""); const enabled = request.data?.enabled === true;
  if (!tenantId || (String(profile.role).toLowerCase() === "admin" && tenantId !== String(profile.tenantId || ""))) throw new HttpsError("permission-denied", "You can only manage your own school.");
  const accessRef = db.collection("aiAccess").doc(tenantId); const current = (await accessRef.get()).data() || {};
  await accessRef.set({ ...current, tenantId, teacherAiEnabled: enabled, updatedAt: FieldValue.serverTimestamp() }, { merge: true }); return { tenantId, teacherAiEnabled: enabled };
});

export const requestInstitutionalAiAccess = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
  const db = getFirestore();
  const requesterSnapshot = await db.collection("users").doc(request.auth.uid).get();
  const requester = requesterSnapshot.data() || {};
  if (String(requester.role || "").toLowerCase() !== "admin") throw new HttpsError("permission-denied", "Only tenant administrators can request access.");
  const tenantId = String(requester.tenantId || "");
  if (!tenantId) throw new HttpsError("failed-precondition", "Your account is not assigned to a school tenant.");
  const superadmins = await db.collection("users").where("role", "==", "superadmin").get();
  const requesterEmail = String(request.auth.token.email || requester.email || "");
  const requesterName = String(requester.displayName || requesterEmail || request.auth.uid);
  const batch = db.batch();
  const requestRef = db.collection("aiAccessRequests").doc(`${tenantId}_${request.auth.uid}`);
  batch.set(requestRef, { tenantId, requesterId: request.auth.uid, requesterEmail, requesterName, status: "pending", requestedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  superadmins.docs.forEach((superadmin) => {
    const email = String(superadmin.data().email || "");
    if (!email || email === requesterEmail) return;
    const messageRef = db.collection("messages").doc();
    batch.set(messageRef, { participants: [requesterEmail, email], sender: requesterEmail, recipient: email, subject: "Institutional AI access request", body: `${requesterName} has requested Gemini institutional analytics access for tenant ${tenantId}. Review and approve this request in Superadmin AI governance.`, type: "ai_access_request", tenantId, requestId: requestRef.id, read: false, readBy: [], createdAt: FieldValue.serverTimestamp() });
  });
  await batch.commit();
  return { status: "pending" };
});

export const generateInstitutionalAiAnalysis = onCall({ secrets: [geminiApiKey] }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
  const db = getFirestore();
  const userSnapshot = await db.collection("users").doc(request.auth.uid).get();
  const user = userSnapshot.data() || {};
  if (!isAdminRole(user.role) && String(user.role || "").toLowerCase() !== "teacher") throw new HttpsError("permission-denied", "Teacher or administrator access is required.");
  const tenantId = String(user.tenantId || request.data?.tenantId || "");
  if (!tenantId) throw new HttpsError("failed-precondition", "A tenant is required for institutional analysis.");
  if (String(user.role).toLowerCase() !== "superadmin") {
    const access = await db.collection("aiAccess").doc(tenantId).get();
    if (access.data()?.enabled !== true) throw new HttpsError("permission-denied", "Institutional AI access is not authorised. Contact your superadmin.");
    if (String(user.role).toLowerCase() === "teacher" && access.data()?.teacherAiEnabled !== true) throw new HttpsError("permission-denied", "Teacher AI use is disabled by your school administrator.");
  }
  const apiKey = geminiApiKey.value();
  if (!apiKey) throw new HttpsError("failed-precondition", "Gemini AI is not configured.");
  let payload = request.data?.analytics;
  if (String(user.role || "").toLowerCase() === "teacher") {
    const [grades, assignments] = await Promise.all([
      db.collection("grades").where("teacherId", "==", request.auth.uid).get(),
      db.collection("assignments").where("teacherId", "==", request.auth.uid).get(),
    ]);
    const marks = grades.docs.map(item => Number(item.data().finalScore ?? item.data().score ?? item.data().mark)).filter(Number.isFinite);
    payload = { scope: "teacher", teacherId: request.auth.uid, assignments: assignments.size, performance: { entries: marks.length, averageScore: marks.length ? Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length) : 0 }, instruction: "Analyse the assigned class and subject performance data and provide practical teaching suggestions." };
  }
  if (!payload || typeof payload !== "object") throw new HttpsError("invalid-argument", "Analytics data is required.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel.value())}:generateContent?key=${encodeURIComponent(apiKey)}`, { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: "You are an institutional education analytics adviser. Analyse only the supplied aggregate data. Do not identify or infer individual students. Clearly separate observed facts from possible causes. Provide balanced positive effects, negative effects, risks, and practical improvement actions. Do not make final disciplinary, admissions, grading, or employment decisions." }] }, contents: [{ role: "user", parts: [{ text: JSON.stringify({ tenantId, analytics: payload }) }] }], generationConfig: { responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { executiveSummary: { type: "STRING" }, keyFindings: { type: "ARRAY", items: { type: "STRING" } }, possibleCauses: { type: "ARRAY", items: { type: "STRING" } }, positiveEffects: { type: "ARRAY", items: { type: "STRING" } }, negativeEffects: { type: "ARRAY", items: { type: "STRING" } }, risks: { type: "ARRAY", items: { type: "STRING" } }, recommendations: { type: "ARRAY", items: { type: "STRING" } }, confidence: { type: "STRING", enum: ["high", "medium", "low"] } }, required: ["executiveSummary", "keyFindings", "possibleCauses", "positiveEffects", "negativeEffects", "risks", "recommendations", "confidence"], propertyOrdering: ["executiveSummary", "keyFindings", "possibleCauses", "positiveEffects", "negativeEffects", "risks", "recommendations", "confidence"] } } }) });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new HttpsError("deadline-exceeded", "The institutional analysis timed out.");
    throw new HttpsError("unavailable", "Gemini could not be reached.");
  } finally { clearTimeout(timeout); }
  if (!response.ok) throw new HttpsError("internal", `Gemini request failed with status ${response.status}.`);
  const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } };
  const text = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "{}";
  let analysis: Record<string, unknown>;
  try { analysis = JSON.parse(text) as Record<string, unknown>; } catch { throw new HttpsError("internal", "Gemini returned an invalid analysis format."); }
  await db.collection("aiInstitutionalAudit").add({ tenantId, requestedBy: request.auth.uid, model: geminiModel.value(), inputTokens: Number(result.usageMetadata?.promptTokenCount || 0), outputTokens: Number((result.usageMetadata?.candidatesTokenCount || 0) + (result.usageMetadata?.thoughtsTokenCount || 0)), createdAt: FieldValue.serverTimestamp() });
  return analysis;
});
