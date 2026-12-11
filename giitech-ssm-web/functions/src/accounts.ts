import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { logger } from "firebase-functions";

const twilioAccountSid = defineSecret("TWILIO_ACCOUNT_SID");
const twilioAuthToken = defineSecret("TWILIO_AUTH_TOKEN");
const twilioSmsFrom = defineSecret("TWILIO_SMS_FROM");
const gmailClientId = defineSecret("GMAIL_CLIENT_ID");
const gmailClientSecret = defineSecret("GMAIL_CLIENT_SECRET");
const gmailRefreshToken = defineSecret("GMAIL_REFRESH_TOKEN");
const gmailSender = "giitechsoftems@gmail.com";
const TENANT_ID = "astem-ssm-001";

const region = "africa-south1";
const accountRoles = ["admin", "teacher", "student", "parent", "staff"] as const;
type AccountRole = (typeof accountRoles)[number];

const prefixes: Record<AccountRole, string> = {
  admin: "ADM",
  teacher: "TEA",
  student: "STU",
  parent: "PAR",
  staff: "NTS",
};

const profileCollections: Record<AccountRole, string> = {
  admin: "admins",
  teacher: "teachers",
  student: "students",
  parent: "parents",
  staff: "staff",
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function asRole(value: unknown): AccountRole {
  const role = String(value || "").toLowerCase();
  if (!accountRoles.includes(role as AccountRole)) {
    throw new HttpsError("invalid-argument", "Choose a valid account role.");
  }
  return role as AccountRole;
}

function cleanId(value: unknown) {
  const id = String(value || "").trim().toUpperCase();
  if (id && !/^[A-Z0-9_-]+$/.test(id)) {
    throw new HttpsError("invalid-argument", "User IDs may only contain letters, numbers, hyphens, and underscores.");
  }
  return id;
}

function cleanTenantId(value: unknown) {
  const id = String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!id || id.length < 3 || id.length > 40) throw new HttpsError("invalid-argument", "School code must be 3 to 40 letters or numbers.");
  return id;
}

function idToEmail(id: string, tenantId = TENANT_ID) {
  const tenant = tenantId.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return `${id.toLowerCase()}--${tenant}@astem-ssm.com`;
}

async function sendCredentialSms(phone: string, id: string, password: string) {
  const compact = phone.trim().replace(/[\s().-]/g, "");
  const normalized = compact.startsWith("0") ? `+233${compact.slice(1)}` : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) return "no-phone";
  if (!twilioAccountSid.value() || !twilioAuthToken.value() || !twilioSmsFrom.value()) return "not-configured";
  const body = `ASTEM-SSM account approved. Login ID: ${id}. Temporary password: ${password}. Sign in and reset your password after first login.`;
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid.value()}/Messages.json`, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${twilioAccountSid.value()}:${twilioAuthToken.value()}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ To: normalized, From: twilioSmsFrom.value(), Body: body }) });
  if (!response.ok) throw new Error(`SMS delivery failed with status ${response.status}.`);
  return "sent";
}

async function sendCredentialEmail(to: string, id: string, password: string, schoolName = "ASTEM-SSM", schoolCode = TENANT_ID, role = "School member") {
  if (!to || !gmailClientId.value() || !gmailClientSecret.value() || !gmailRefreshToken.value()) return "not-configured";
  const { google } = await import("googleapis");
  const authClient = new google.auth.OAuth2(gmailClientId.value(), gmailClientSecret.value());
  authClient.setCredentials({ refresh_token: gmailRefreshToken.value() });
  const gmail = google.gmail({ version: "v1", auth: authClient });
  const body = [`From: ${gmailSender}`, `To: ${to}`, `Subject: Welcome to ${schoolName}`, "Content-Type: text/plain; charset=utf-8", "", `Your ${role} account for ${schoolName} has been created.`, `School code: ${schoolCode}`, `Login ID: ${id}`, `Temporary password: ${password}`, "Please sign in and reset your password after your first login."].join("\r\n");
  await gmail.users.messages.send({ userId: "me", requestBody: { raw: Buffer.from(body).toString("base64url") } });
  return "sent";
}

async function sendPasswordResetEmail(to: string, resetLink: string) {
  if (!to || !gmailClientId.value() || !gmailClientSecret.value() || !gmailRefreshToken.value()) return "not-configured";
  const { google } = await import("googleapis");
  const authClient = new google.auth.OAuth2(gmailClientId.value(), gmailClientSecret.value());
  authClient.setCredentials({ refresh_token: gmailRefreshToken.value() });
  const gmail = google.gmail({ version: "v1", auth: authClient });
  const body = [`From: ${gmailSender}`, `To: ${to}`, "Subject: Reset your ASTEM-SSM password", "Content-Type: text/plain; charset=utf-8", "", "We received a request to reset your ASTEM-SSM password.", "", `Open this secure link to choose a new password: ${resetLink}`, "", "If you did not request this, you can safely ignore this email."].join("\r\n");
  await gmail.users.messages.send({ userId: "me", requestBody: { raw: Buffer.from(body).toString("base64url") } });
  return "sent";
}

export const requestPasswordReset = onCall({ region }, async (request) => {
  const identifier = String(asRecord(request.data).identifier || "").trim().toLowerCase();
  if (!identifier) throw new HttpsError("invalid-argument", "Enter your school ID or email address.");
  try {
    const users = getFirestore().collection("users");
    const snapshot = identifier.includes("@")
      ? await users.where("contactEmail", "==", identifier).limit(1).get()
      : await users.where("id", "==", identifier.toUpperCase()).limit(1).get();
    if (snapshot.empty) throw new HttpsError("not-found", "No account was found for that school ID or email address.");
    const profile = snapshot.docs[0].data();
    const authUser = await getAuth().getUser(String(profile.uid || snapshot.docs[0].id));
    if (!authUser.email) throw new HttpsError("failed-precondition", "This account does not have a recovery email.");
    const destination = String(profile.contactEmail || (identifier.includes("@") ? identifier : "")).trim().toLowerCase();
    if (!destination) throw new HttpsError("failed-precondition", "This account does not have a recovery email.");
    const resetLink = await getAuth().generatePasswordResetLink(authUser.email);
    if (await sendPasswordResetEmail(destination, resetLink) !== "sent") throw new HttpsError("failed-precondition", "Email delivery is not configured.");
    logger.info("Password reset link delivered", { accountId: String(profile.id || ""), destination });
    return { status: "sent" };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    const detail = error instanceof Error ? error.message : String(error);
    logger.error("Password reset delivery failed", { identifierType: identifier.includes("@") ? "email" : "school-id", error: detail });
    throw new HttpsError("internal", "We could not send the password reset email. Please try again later.");
  }
});

async function assertSuperAdmin(uid?: string) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in is required.");
  const profile = await getFirestore().collection("users").doc(uid).get();
  if (String(profile.data()?.role || "").toLowerCase() !== "superadmin") {
    throw new HttpsError("permission-denied", "Super-admin access is required.");
  }
}

async function generateAccountId(role: AccountRole, tenantId = TENANT_ID) {
  const db = getFirestore();
  const prefix = prefixes[role];
  const [users, profiles] = await Promise.all([
    db.collection("users").where("tenantId", "==", tenantId).get(),
    db.collection(profileCollections[role]).where("tenantId", "==", tenantId).get(),
  ]);
  const highestExisting = [...users.docs, ...profiles.docs].reduce((highest, item) => {
    const value = String(item.data().id || item.data()[`${role}Id`] || item.id);
    const match = role === "student" ? value.match(/^STU-\d{2}-(\d+)$/) : value.match(new RegExp(`^${prefix}(\\d+)$`));
    return Math.max(highest, match ? Number(match[1]) : 0);
  }, 0);
  const nextId = await db.runTransaction(async (transaction) => {
    const reference = db.collection("counters").doc(`${tenantId}_${prefix}`);
    const snapshot = await transaction.get(reference);
    // A counter may predate tenant isolation. When this tenant has no
    // tenant-scoped records, restart it at 001 instead of inheriting a
    // sequence consumed by another school.
    const next = highestExisting > 0 ? Math.max(Number(snapshot.data()?.last || 0), highestExisting) + 1 : 1;
    transaction.set(reference, { last: next }, { merge: true });
    const sequence = String(next).padStart(3, "0");
    return role === "student" ? `STU-${new Date().getFullYear().toString().slice(-2)}-${sequence}` : `${prefix}${sequence}`;
  });
  return nextId;
}

function profileData(role: AccountRole, id: string, uid: string, displayName: string, email: string, extra: Record<string, unknown>) {
  const base = { userId: uid, displayName, email, updatedAt: FieldValue.serverTimestamp() };
  if (role === "student") {
    const departmentId = String(extra.departmentId || extra.department || "");
    const streamId = String(extra.streamId || extra.stream || "");
    return {
      ...base,
      studentId: id,
      departmentId,
      // Keep the legacy display field in sync for screens that still read it.
      department: departmentId,
      classId: String(extra.classId || ""),
      streamId,
      // Keep the legacy stream field in sync for existing consumers.
      stream: streamId,
      parentId: String(extra.parentId || ""),
      status: "active",
    };
  }
  if (role === "teacher") {
    return { ...base, teacherId: id, departmentId: String(extra.departmentId || ""), department: String(extra.departmentId || ""), subject: String(extra.subject || ""), status: "active" };
  }
  if (role === "parent") {
    return { ...base, parentId: id, phone: String(extra.phone || ""), contactEmail: String(extra.contactEmail || ""), studentIds: Array.isArray(extra.studentIds) ? extra.studentIds.map(String) : [] };
  }
  if (role === "staff") return { ...base, staffId: id, departmentId: String(extra.departmentId || ""), department: String(extra.departmentId || ""), phone: String(extra.phone || ""), status: "active" };
  return { ...base, adminId: id };
}

const signupRoles = ["parent", "teacher", "student", "staff"] as const;
function signupRole(value: unknown): AccountRole {
  const role = String(value || "").toLowerCase();
  if (!signupRoles.includes(role as (typeof signupRoles)[number])) throw new HttpsError("invalid-argument", "Choose a valid signup role.");
  return role as AccountRole;
}

export const submitSignupRequest = onCall({ region }, async (request) => {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Create an account and verify your email before submitting a signup request.");
  const data = asRecord(request.data);
  const role = signupRole(data.role);
  const requestedTenantId = cleanTenantId(data.schoolCode);
  const displayName = String(data.displayName || "").trim();
  const phone = String(data.phone || "").trim();
  const email = String(data.email || "").trim().toLowerCase();
  const authenticatedUser = await getAuth().getUser(request.auth.uid);
  if (authenticatedUser.email?.toLowerCase() !== email) throw new HttpsError("permission-denied", "Use the same email address as your Firebase account.");
  if (!displayName) throw new HttpsError("invalid-argument", "Full name is required.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError("invalid-argument", "A valid email address is required.");
  if (role !== "student" && !phone) throw new HttpsError("invalid-argument", "Phone number is required.");
  const db = getFirestore();
  const tenantSnapshot = await db.collection("tenants").doc(requestedTenantId).get();
  if (!requestedTenantId || !tenantSnapshot.exists || tenantSnapshot.data()?.status !== "active") throw new HttpsError("not-found", "That school code is not active or does not exist.");
  const [existingProfile, existingRequest] = await Promise.all([
    db.collection("users").where("contactEmail", "==", email).limit(1).get(),
    db.collection("signupRequests").where("email", "==", email).limit(10).get(),
  ]);
  if (!existingProfile.empty || existingRequest.docs.some((item) => item.data().status === "pending")) throw new HttpsError("already-exists", "An account or pending signup request already uses this email address.");
  const reference = db.collection("signupRequests").doc();
  await reference.set({
    requestId: reference.id,
    tenantId: requestedTenantId,
    role,
    displayName,
    phone,
    email,
    authUid: request.auth.uid,
    emailVerified: authenticatedUser.emailVerified,
    extra: asRecord(data.extra),
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { requestId: reference.id, status: "pending" };
});

// Callable functions normally handle CORS automatically. Keep it explicit so
// browser preflight requests from local development and the deployed web app
// are accepted after this function is deployed.
export const fetchSignupOptions = onCall({ region, cors: true }, async (request) => {
  const db = getFirestore();
  const requestedSchoolCode = String(request.data?.schoolCode || "").trim();
  const tenantId = requestedSchoolCode ? cleanTenantId(requestedSchoolCode) : TENANT_ID;
  const read = async (name: string) => {
    const snapshot = await db.collection(name).where("tenantId", "==", tenantId).get();
    return snapshot.docs
      .map((item) => ({ id: item.id, name: String(item.data().name || item.data().title || item.id), classId: String(item.data().classId || "") }))
      .sort((left, right) => left.name.localeCompare(right.name));
  };
  const [departments, subjects, classes, streams] = await Promise.all([read("departments"), read("subjects"), read("classes"), read("streams")]);
  return { departments, subjects, classes, streams };
});

export const fetchSignupRequests = onCall({ region }, async (request) => {
  const caller = await getAdminCaller(request.auth?.uid);
  const snapshot = await getFirestore().collection("signupRequests").orderBy("createdAt", "desc").get();
  return { requests: snapshot.docs.filter((item) => caller.role === "superadmin" || !item.data().tenantId || item.data().tenantId === caller.tenantId).map((item) => ({ id: item.id, ...item.data(), tenantId: item.data().tenantId || TENANT_ID })) };
});

async function assertSuperAdminOrAdmin(uid?: string) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in is required.");
  const profile = await getFirestore().collection("users").doc(uid).get();
  if (!["admin", "superadmin"].includes(String(profile.data()?.role || "").toLowerCase())) throw new HttpsError("permission-denied", "Administrator access is required.");
}

async function getAdminCaller(uid?: string) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in is required.");
  const profile = await getFirestore().collection("users").doc(uid).get();
  const data = profile.data() || {};
  const role = String(data.role || "").toLowerCase();
  if (!["admin", "superadmin"].includes(role)) throw new HttpsError("permission-denied", "Administrator access is required.");
  return { role, tenantId: String(data.tenantId || TENANT_ID) };
}

export const decideSignupRequest = onCall({ region }, async (request) => {
  const caller = await getAdminCaller(request.auth?.uid);
  const data = asRecord(request.data);
  const requestId = String(data.requestId || "");
  const decision = String(data.decision || "").toLowerCase();
  if (!requestId || !["approve", "reject"].includes(decision)) throw new HttpsError("invalid-argument", "Invalid signup decision.");
  const db = getFirestore();
  const requestRef = db.collection("signupRequests").doc(requestId);
  const snapshot = await requestRef.get();
  if (!snapshot.exists) throw new HttpsError("not-found", "Signup request not found.");
  const signup = snapshot.data() || {};
  const auth = getAuth();
  const signupTenantId = String(signup.tenantId || TENANT_ID);
  if (caller.role !== "superadmin" && signupTenantId !== caller.tenantId) throw new HttpsError("permission-denied", "This request belongs to another school.");
  const tenantSnapshot = await db.collection("tenants").doc(signupTenantId).get();
  if (!tenantSnapshot.exists || tenantSnapshot.data()?.status !== "active") throw new HttpsError("failed-precondition", "This school is not active.");
  if (signup.status !== "pending") throw new HttpsError("failed-precondition", "This request has already been decided.");
  if (decision === "approve" && signup.authUid) {
    const applicant = await auth.getUser(String(signup.authUid));
    if (!applicant.emailVerified) throw new HttpsError("failed-precondition", "The applicant must verify their email before approval.");
  }
  if (decision === "reject") {
    await requestRef.update({ status: "rejected", decidedBy: request.auth?.uid, decidedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return { status: "rejected" };
  }
  const role = signupRole(signup.role);
  const id = cleanId(data.id) || await generateAccountId(role, signupTenantId);
  const requestedLoginEmail = idToEmail(id, signupTenantId);
  const password = String(data.password || `Astem-${Math.random().toString(36).slice(2, 8)}!`);
  if (password.length < 6) throw new HttpsError("invalid-argument", "A temporary password with at least 6 characters is required.");
  const existingApplicant = signup.authUid ? await auth.getUser(String(signup.authUid)) : null;
  const loginEmail = existingApplicant?.email?.trim().toLowerCase() || requestedLoginEmail;
  const created = existingApplicant || await auth.createUser({ email: loginEmail, password, displayName: String(signup.displayName || "School member") });
  if (existingApplicant) await auth.updateUser(existingApplicant.uid, { displayName: String(signup.displayName || "School member") });
  try {
    const extra: Record<string, unknown> = { ...asRecord(signup.extra), phone: String(signup.phone || ""), contactEmail: String(signup.email || "") };
    const batch = db.batch();
    const contactEmail = String(signup.email || "").trim().toLowerCase();
    batch.set(db.collection("users").doc(created.uid), { uid: created.uid, id, role, email: loginEmail, loginEmail, contactEmail, displayName: String(signup.displayName || "School member"), createdAt: FieldValue.serverTimestamp(), status: "active", tenantId: signupTenantId, ...extra });
    batch.set(db.collection(profileCollections[role]).doc(id), { ...profileData(role, id, created.uid, String(signup.displayName || "School member"), loginEmail, extra), email: loginEmail, loginEmail, phone: String(signup.phone || ""), contactEmail, tenantId: signupTenantId, createdAt: FieldValue.serverTimestamp() });
    if (role === "parent" && Array.isArray(extra.studentIds)) {
      for (const studentId of extra.studentIds.map(String)) batch.set(db.collection("students").doc(studentId), { parentId: id, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    batch.update(requestRef, { status: "approved", approvedUserId: created.uid, approvedAccountId: id, decidedBy: request.auth?.uid, decidedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();
    let deliveryStatus = "no-contact"; let deliveryError = ""; let emailStatus = "not-attempted"; let emailError = ""; let smsStatus = "not-attempted"; let smsError = "";
    if (existingApplicant) {
      emailStatus = "email-notification-not-required";
    } else {
      try { emailStatus = `email-${await sendCredentialEmail(String(signup.email), id, password)}`; } catch (deliveryFailure) { emailStatus = "email-failed"; emailError = deliveryFailure instanceof Error ? deliveryFailure.message : "Email delivery failed."; logger.error("Credential email delivery failed", { accountId: id, recipient: String(signup.email || ""), error: emailError }); }
    }
    if (!existingApplicant && emailStatus !== "email-sent") { try { smsStatus = `sms-${await sendCredentialSms(String(signup.phone || ""), id, password)}`; } catch (deliveryFailure) { smsStatus = "sms-failed"; smsError = deliveryFailure instanceof Error ? deliveryFailure.message : "SMS delivery failed."; logger.error("Credential SMS delivery failed", { accountId: id, phone: String(signup.phone || "").replace(/\d(?=\d{4})/g, "*") , error: smsError }); } }
    deliveryStatus = emailStatus === "email-sent" ? emailStatus : smsStatus === "sms-failed" && emailStatus === "email-failed" ? "email-failed-sms-failed" : smsStatus;
    deliveryError = [emailError && `Email: ${emailError}`, smsError && `SMS: ${smsError}`].filter(Boolean).join(" ");
    await requestRef.update({ deliveryStatus, emailStatus, emailError: emailError || null, smsStatus, smsError: smsError || null, deliveryError: deliveryError || null, deliveryUpdatedAt: FieldValue.serverTimestamp() });
    if (deliveryStatus === "email-failed-sms-failed") logger.error("All credential delivery channels failed", { accountId: id, emailStatus, smsStatus, deliveryError });
    return { status: "approved", uid: created.uid, id, temporaryPassword: password, deliveryStatus, emailStatus, emailError: emailError || undefined, smsStatus, smsError: smsError || undefined, deliveryError: deliveryError || undefined };
  } catch (error) {
    if (!existingApplicant) await auth.deleteUser(created.uid).catch(() => undefined);
    throw error;
  }
});

export const createManagedUser = onCall({ region }, async (request) => {
  await assertSuperAdminOrAdmin(request.auth?.uid);
  const data = asRecord(request.data);
  const role = asRole(data.role);
  const caller = await getFirestore().collection("users").doc(String(request.auth?.uid || "")).get();
  const callerData = caller.data() || {};
  if (String(callerData.role || "").toLowerCase() === "admin" && !["student", "staff", "teacher", "parent"].includes(role)) throw new HttpsError("permission-denied", "Tenant Administrators can provision student, teacher, parent, and staff accounts only.");
  const tenantId = String(callerData.tenantId || TENANT_ID);
  const displayName = String(data.displayName || "").trim();
  const password = String(data.password || "");
  if (!displayName) throw new HttpsError("invalid-argument", "Display name is required.");
  if (password.length < 6) throw new HttpsError("invalid-argument", "Password must contain at least 6 characters.");

  const db = getFirestore();
  const id = cleanId(data.id) || await generateAccountId(role, tenantId);
  const duplicate = await db.collection("users").where("tenantId", "==", tenantId).where("id", "==", id).limit(1).get();
  if (!duplicate.empty) throw new HttpsError("already-exists", `User ID "${id}" already exists.`);

  const email = idToEmail(id, tenantId);
  const auth = getAuth();
  let created;
  try {
    created = await auth.createUser({ email, password, displayName });
  } catch (error) {
    const code = String((error as { errorInfo?: { code?: string }; code?: string }).errorInfo?.code || (error as { code?: string }).code || "");
    if (code.includes("email-already-exists")) throw new HttpsError("already-exists", `An account already exists for User ID "${id}". Use a different ID or manage the existing account.`);
    if (code.includes("invalid-password")) throw new HttpsError("invalid-argument", "Password must contain at least 6 characters.");
    throw new HttpsError("internal", "The authentication account could not be created. Check the Functions log for details.");
  }
  try {
    const batch = db.batch();
    batch.set(db.collection("users").doc(created.uid), {
      uid: created.uid,
      id,
      role,
      email,
      displayName,
      tenantId,
      createdAt: FieldValue.serverTimestamp(),
      status: "active",
    });
    batch.set(db.collection(profileCollections[role]).doc(id), {
      ...profileData(role, id, created.uid, displayName, email, asRecord(data.extra)),
      tenantId,
      createdAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    await auth.deleteUser(created.uid).catch(() => undefined);
    throw error;
  }
  return { uid: created.uid, id, role, email, displayName };
});

export const createTenantWithAdmin = onCall({ region }, async (request) => {
  await assertSuperAdmin(request.auth?.uid);
  const data = asRecord(request.data);
  const schoolName = String(data.schoolName || "").trim();
  const tenantId = cleanTenantId(data.schoolCode);
  const adminName = String(data.adminName || "").trim();
  const adminEmail = String(data.adminEmail || "").trim().toLowerCase();
  const password = String(data.password || "");
  const phone = String(data.phone || "").trim();
  if (!schoolName) throw new HttpsError("invalid-argument", "School name is required.");
  if (!adminName) throw new HttpsError("invalid-argument", "Tenant Admin name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) throw new HttpsError("invalid-argument", "A valid Admin email is required.");
  if (password.length < 6) throw new HttpsError("invalid-argument", "The temporary password must contain at least 6 characters.");
  const db = getFirestore();
  const tenantRef = db.collection("tenants").doc(tenantId);
  if ((await tenantRef.get()).exists) throw new HttpsError("already-exists", `School code "${tenantId}" is already in use.`);
  const adminId = await generateAccountId("admin", tenantId);
  const auth = getAuth();
  const created = await auth.createUser({ email: idToEmail(adminId, tenantId), password, displayName: adminName });
  try {
    const now = FieldValue.serverTimestamp();
    const batch = db.batch();
    batch.set(tenantRef, { tenantId, schoolCode: tenantId, schoolName, contactEmail: adminEmail, phone, status: "active", createdBy: request.auth?.uid, createdAt: now, updatedAt: now });
    batch.set(db.collection("users").doc(created.uid), { uid: created.uid, id: adminId, role: "admin", email: idToEmail(adminId, tenantId), contactEmail: adminEmail, displayName: adminName, phone, tenantId, status: "active", createdAt: now, updatedAt: now });
    batch.set(db.collection("admins").doc(adminId), { ...profileData("admin", adminId, created.uid, adminName, idToEmail(adminId, tenantId), { phone, contactEmail: adminEmail }), tenantId, phone, contactEmail: adminEmail, createdAt: now });
    await batch.commit();
  } catch (error) {
    await auth.deleteUser(created.uid).catch(() => undefined);
    throw error;
  }
  let deliveryStatus = "email-not-sent";
  try {
    deliveryStatus = `email-${await sendCredentialEmail(adminEmail, adminId, password, schoolName, tenantId, "Tenant Administrator")}`;
  } catch {
    deliveryStatus = "email-failed";
  }
  return { tenantId, schoolName, adminUid: created.uid, adminId, loginEmail: idToEmail(adminId, tenantId), deliveryStatus };
});

export const manageTenants = onCall({ region }, async (request) => {
  await assertSuperAdmin(request.auth?.uid);
  const data = asRecord(request.data); const action = String(data.action || "list").toLowerCase(); const db = getFirestore();
  if (action === "list") {
    const [tenants, admins] = await Promise.all([db.collection("tenants").orderBy("schoolName").get(), db.collection("admins").get()]);
    const adminByTenant = new Map(admins.docs.filter((item) => String(item.data().tenantId || "")).map((item) => [String(item.data().tenantId), { id: item.id, ...item.data() }]));
    return { tenants: tenants.docs.map((item) => ({ id: item.id, ...item.data(), admin: adminByTenant.get(item.id) || null })) };
  }
  const tenantId = cleanTenantId(data.tenantId); const tenantRef = db.collection("tenants").doc(tenantId); const before = await tenantRef.get();
  if (!before.exists) throw new HttpsError("not-found", "School not found.");
  const actor = request.auth?.uid || ""; const now = FieldValue.serverTimestamp();
  if (action === "update") {
    const schoolName = String(data.schoolName || "").trim(); const contactEmail = String(data.contactEmail || "").trim().toLowerCase(); const phone = String(data.phone || "").trim();
    if (!schoolName || !contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new HttpsError("invalid-argument", "School name and a valid contact email are required.");
    await tenantRef.update({ schoolName, contactEmail, phone, updatedAt: now });
    await db.collection("activityLogs").add({ userId: actor, action: "update_tenant", details: { tenantId, schoolName, contactEmail, phone }, createdAt: now });
    return { status: "updated" };
  }
  if (action === "status") {
    const status = String(data.status || "").toLowerCase(); if (!["active", "suspended", "archived"].includes(status)) throw new HttpsError("invalid-argument", "Invalid school status.");
    await tenantRef.update({ status, updatedAt: now });
    await db.collection("activityLogs").add({ userId: actor, action: `tenant_${status}`, details: { tenantId, previousStatus: before.data()?.status || "active", status }, createdAt: now });
    return { status };
  }
  if (action === "reset-admin") {
    const adminSnapshot = await db.collection("admins").where("tenantId", "==", tenantId).limit(1).get(); if (adminSnapshot.empty) throw new HttpsError("not-found", "No Tenant Administrator was found.");
    const admin = adminSnapshot.docs[0].data(); const password = String(data.password || `Astem-${Math.random().toString(36).slice(2, 8)}!`); if (password.length < 6) throw new HttpsError("invalid-argument", "Password must contain at least 6 characters.");
    await getAuth().updateUser(String(admin.userId), { password });
    let deliveryStatus = "no-contact"; try { deliveryStatus = `email-${await sendCredentialEmail(String(admin.contactEmail || admin.email || ""), String(admin.adminId || adminSnapshot.docs[0].id), password, String(before.data()?.schoolName || "School"), tenantId, "Tenant Administrator")}`; } catch { deliveryStatus = "email-failed"; }
    await db.collection("activityLogs").add({ userId: actor, action: "reset_tenant_admin_password", details: { tenantId, adminId: admin.adminId || adminSnapshot.docs[0].id, deliveryStatus }, createdAt: now });
    return { status: "reset", adminId: admin.adminId || adminSnapshot.docs[0].id, temporaryPassword: password, deliveryStatus };
  }
  throw new HttpsError("invalid-argument", "Unsupported tenant management action.");
});

export const updateManagedUserRole = onCall({ region }, async (request) => {
  await assertSuperAdmin(request.auth?.uid);
  const data = asRecord(request.data);
  const uid = String(data.uid || "");
  const role = asRole(data.role);
  if (!uid) throw new HttpsError("invalid-argument", "Choose an account to update.");

  const db = getFirestore();
  const reference = db.collection("users").doc(uid);
  const snapshot = await reference.get();
  if (!snapshot.exists) throw new HttpsError("not-found", "The account profile no longer exists.");
  const current = snapshot.data() || {};
  const oldRole = String(current.role || "").toLowerCase();
  if (oldRole === "superadmin") throw new HttpsError("failed-precondition", "Super-admin roles cannot be changed here.");
  const id = String(current.id || "").trim();
  const displayName = String(current.displayName || "School member");
  const email = String(current.email || idToEmail(id, String(current.tenantId || TENANT_ID)));

  const batch = db.batch();
  batch.update(reference, { role, updatedAt: FieldValue.serverTimestamp() });
  batch.set(db.collection(profileCollections[role]).doc(id), profileData(role, id, uid, displayName, email, asRecord(data.extra)), { merge: true });
  await batch.commit();
  return { uid, id, role };
});

export const deleteManagedUser = onCall({ region }, async (request) => {
  await assertSuperAdmin(request.auth?.uid);
  const uid = String(asRecord(request.data).uid || "");
  if (!uid) throw new HttpsError("invalid-argument", "Choose an account to delete.");
  if (uid === request.auth?.uid) throw new HttpsError("failed-precondition", "You cannot delete your own signed-in account.");

  const db = getFirestore();
  const reference = db.collection("users").doc(uid);
  const snapshot = await reference.get();
  if (!snapshot.exists) throw new HttpsError("not-found", "The account profile no longer exists.");
  const profile = snapshot.data() || {};
  const role = String(profile.role || "").toLowerCase();
  if (role === "superadmin") throw new HttpsError("failed-precondition", "Super-admin accounts cannot be deleted here.");

  await getAuth().deleteUser(uid);
  const batch = db.batch();
  batch.delete(reference);
  if (accountRoles.includes(role as AccountRole)) {
    batch.set(
      db.collection(profileCollections[role as AccountRole]).doc(String(profile.id || "")),
      { loginDisabled: true, status: "archived", updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  }
  await batch.commit();
  return { uid };
});
