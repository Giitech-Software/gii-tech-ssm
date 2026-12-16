import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";
import { attendanceDayStatus, getAttendanceCalendar, localDateString } from "./AttendancePeriodService";

export type StaffAttendanceRecord = {
  id: string;
  staffId: string;
  date: string;
  term?: string;
  academicYear?: string;
  status: "present" | "absent" | "late";
  note?: string;
  checkInAt?: string;
  checkOutAt?: string;
  movementEvents?: Array<{ type: "out" | "in"; time: string; reason?: string; earlyDeparture?: boolean }>;
  userId?: string;
  verificationMethod?: "web-session" | "webauthn" | "qr" | "facial" | "biometric" | "qr+biometric" | "rekognition-face-match";
  verifiedAt?: string;
  recordedBy?: string;
  recordedFor?: string;
};
export type StaffVerificationMethod = "biometric" | "qr" | "facial";
export type StaffAttendanceSettings = { startTime: string; closingTime: string; graceMinutes: number; staffQrEnabled: boolean; staffBiometricEnabled: boolean; verificationMode: "biometric" | "qr" | "facial" | "both" | "disabled"; verificationMethods?: StaffVerificationMethod[]; lateReasons?: string[]; earlyReasons?: string[]; staffIdCheckEnabled: boolean; staffIdCheckAllEnabled?: boolean; staffIdCheckInEnabled?: boolean; staffIdCheckOutEnabled?: boolean; wifiBssidCheckEnabled: boolean; allowedWifiBssids: string[] };
export function selectedVerificationMethods(settings: Partial<StaffAttendanceSettings>): StaffVerificationMethod[] { if (Array.isArray(settings.verificationMethods)) return settings.verificationMethods; if (settings.verificationMode === "both") return ["biometric", "qr"]; if (settings.verificationMode === "disabled" || !settings.verificationMode) return []; return [settings.verificationMode]; }

export async function getStaffAttendanceSettings(): Promise<StaffAttendanceSettings> { const snapshot = await getDoc(doc(db, "staffAttendanceSettings", "default")); const settings = ({ startTime: "08:00", closingTime: "16:00", graceMinutes: 15, staffQrEnabled: false, staffBiometricEnabled: true, verificationMode: "biometric", verificationMethods: ["biometric"], lateReasons: ["Transport delay", "Medical appointment", "Family emergency", "Official school duty", "Permission granted", "Other"], earlyReasons: ["Medical appointment", "Family emergency", "Official school duty", "Permission granted", "Transport arrangement", "Other"], staffIdCheckEnabled: true, wifiBssidCheckEnabled: false, allowedWifiBssids: [], ...(snapshot.data() || {}) }) as StaffAttendanceSettings; return { ...settings, verificationMethods: selectedVerificationMethods(settings) }; }
export async function saveStaffAttendanceSettings(settings: StaffAttendanceSettings) { await setDoc(doc(db, "staffAttendanceSettings", "default"), { ...settings, updatedAt: serverTimestamp() }, { merge: true }); }

export async function getStaffAttendance(staffId: string, userId = getAuth().currentUser?.uid || "") {
  // Self-attendance reads are scoped by the authenticated UID. Keeping this
  // query to userId avoids legacy tenant/role fields making Firestore reject it.
  const filters = userId ? [where("userId", "==", userId)] : [where("tenantId", "==", TENANT_ID), where("staffId", "==", staffId)];
  let snapshot;
  try { snapshot = await getDocs(query(collection(db, "staffAttendance"), ...filters)); } catch (error) { console.error("[staff-attendance] read failed", { code: (error as { code?: string })?.code, message: error instanceof Error ? error.message : String(error), query: userId ? { userId } : { tenantId: TENANT_ID, staffId }, currentUserId: getAuth().currentUser?.uid }); throw error; }
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as StaffAttendanceRecord));
}

export async function getStaffIdentity(userId: string) {
  // The user's own profile is always readable by the user and avoids
  // permission failures caused by legacy role records missing tenantId.
  const userSnapshot = await getDoc(doc(db, "users", userId));
  const data = userSnapshot.data() || {};
  if (data.tenantId && data.tenantId !== TENANT_ID) throw new Error("This account belongs to another school.");
  return {
    staffId: String(data.id || data.staffId || data.teacherId || userId),
    displayName: String(data.displayName || "Staff member"),
    userId,
    attendanceEnabled: data.attendanceEnabled !== false,
  };
}

export async function saveStaffAttendance(staffId: string, date: string, status: StaffAttendanceRecord["status"], note: string, userId = staffId, verificationMethod: StaffAttendanceRecord["verificationMethod"] = "web-session") {
  const dayStatus = attendanceDayStatus(date, await getAttendanceCalendar());
  if (!dayStatus.allowed) throw new Error(dayStatus.reason);
  const reference = doc(db, "staffAttendance", `${staffId}_${date}`); const existing = await getDoc(reference); if (existing.data()?.checkInAt) throw new Error("Your attendance has already been checked in for today.");
  const settings = await getStaffAttendanceSettings(); const now = new Date(); const current = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`; const startMinutes = Number(settings.startTime.split(":")[0]) * 60 + Number(settings.startTime.split(":")[1]); const currentMinutes = now.getHours() * 60 + now.getMinutes(); const computedStatus = currentMinutes > startMinutes + settings.graceMinutes && status === "present" ? "late" : status;
  try { await setDoc(reference, {
    tenantId: TENANT_ID,
    staffId,
    userId,
    date,
    status: computedStatus,
    checkInAt: current,
    note: note.trim(),
    verificationMethod,
    verifiedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  }, { merge: true }); } catch (error) { console.error("[staff-attendance] check-in failed", { code: (error as { code?: string })?.code, message: error instanceof Error ? error.message : String(error), path: reference.path, staffId, userId, date, verificationMethod }); throw error; }
}

export async function recordStaffAttendanceOnBehalf(staffId: string, action: "check-in" | "check-out", note: string, actorId: string, date = localDateString()) {
  if (!staffId || !actorId) throw new Error("A staff member and recording administrator are required.");
  const dayStatus = attendanceDayStatus(date, await getAttendanceCalendar());
  if (!dayStatus.allowed) throw new Error(dayStatus.reason);
  const reference = doc(db, "staffAttendance", `${staffId}_${date}`);
  const existing = await getDoc(reference);
  const now = new Date().toISOString();
  if (action === "check-in" && existing.data()?.checkInAt) throw new Error("This staff member has already checked in today.");
  if (action === "check-out" && !existing.data()?.checkInAt) throw new Error("Check-in must be recorded before check-out.");
  await setDoc(reference, { tenantId: TENANT_ID, staffId, userId: existing.data()?.userId || staffId, date, ...(action === "check-in" ? { status: "present", checkInAt: now.slice(11, 16) } : { checkOutAt: now.slice(11, 16) }), note: note.trim(), verificationMethod: "web-session", recordedBy: actorId, recordedFor: staffId, updatedAt: serverTimestamp() }, { merge: true });
}

export async function recordStaffMovement(staffId: string, date: string, type: "out" | "in", reason: string, userId = staffId) { const dayStatus = attendanceDayStatus(date, await getAttendanceCalendar()); if (!dayStatus.allowed) throw new Error(dayStatus.reason); const settings = await getStaffAttendanceSettings(); const reference = doc(db, "staffAttendance", `${staffId}_${date}`); const existing = await getDoc(reference); const existingData = existing.data(); if (!existingData?.checkInAt) throw new Error("Check-in must be recorded before check-out or return."); const now = new Date(); const currentMinutes = now.getHours() * 60 + now.getMinutes(); const closingMinutes = Number(settings.closingTime.split(":")[0]) * 60 + Number(settings.closingTime.split(":")[1]); const events = (existingData.movementEvents || []) as StaffAttendanceRecord["movementEvents"]; try { await setDoc(reference, { tenantId: TENANT_ID, staffId, userId, date, ...(type === "out" ? { checkOutAt: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` } : {}), movementEvents: [...(events || []), { type, time: now.toISOString(), reason: reason.trim(), earlyDeparture: type === "out" && currentMinutes < closingMinutes }], updatedAt: serverTimestamp() }, { merge: true }); } catch (error) { console.error("[staff-attendance] movement failed", { code: (error as { code?: string })?.code, message: error instanceof Error ? error.message : String(error), path: reference.path, staffId, userId, date, type }); throw error; } }

export async function getAllStaffAttendance() {
  const snapshot = await getDocs(query(collection(db, "staffAttendance"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as StaffAttendanceRecord));
}
