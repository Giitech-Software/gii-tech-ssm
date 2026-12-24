import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import type { DocumentData, QuerySnapshot } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type DirectoryStatus = "active" | "inactive" | "withdrawn" | "archived";

export interface StudentDirectoryRecord {
  id: string;
  studentId: string;
  userId?: string;
  displayName: string;
  email?: string;
  photoUrl?: string;
  profilePhotoUrl?: string;
  classId?: string;
  class?: string;
  className?: string;
  streamId?: string;
  stream?: string;
  departmentId?: string;
  department?: string;
  parentId?: string;
  gender?: string;
  dob?: string;
  admissionDate?: string;
  academicYear?: string;
  educationLevel?: string;
  status?: DirectoryStatus;
  withdrawalDate?: string;
  withdrawalReason?: string;
}

export interface StaffDirectoryRecord {
  id: string;
  collectionName: "teachers" | "staff";
  teacherId: string;
  staffId?: string;
  userId?: string;
  displayName: string;
  email?: string;
  photoUrl?: string;
  profilePhotoUrl?: string;
  departmentId?: string;
  department?: string;
  subject?: string;
  subjectId?: string;
  phone?: string;
  ssnitNumber?: string;
  attendanceEnabled?: boolean;
  attendanceRecorderEnabled?: boolean;
  status?: DirectoryStatus;
}

export interface AcademicOption {
  id: string;
  name: string;
  classId?: string;
  className?: string;
  departmentId?: string;
  departmentName?: string;
  educationLevel?: "preschool" | "lower_primary" | "upper_primary" | "jhs" | "shs" | "shts" | "nvt" | string;
  streamId?: string;
  stream?: string;
  streamName?: string;
}

const normalized = (value: unknown) => String(value ?? "").trim().toLowerCase();

export const academicOptionValues = (option: Partial<AcademicOption> | undefined) => [
  option?.id,
  option?.name,
  option?.classId,
  option?.className,
  option?.departmentId,
  option?.departmentName,
  option?.educationLevel,
  option?.streamId,
  option?.stream,
  option?.streamName,
].filter(Boolean).map(normalized);

export const matchesAcademicOption = (value: unknown, selected: string, options: AcademicOption[]) => {
  if (!selected) return true;
  const selectedValue = normalized(selected);
  const option = options.find((item) => academicOptionValues(item).includes(selectedValue));
  if (!option) return normalized(value) === selectedValue;
  return academicOptionValues(option).includes(normalized(value));
};

const mapDocs = <T,>(snapshot: QuerySnapshot<DocumentData>) =>
  snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as T[];

export async function fetchStudentDirectory(): Promise<StudentDirectoryRecord[]> {
  return mapDocs<StudentDirectoryRecord>(await getDocs(query(collection(db, "students"), where("tenantId", "==", TENANT_ID)))).filter(item => item.status !== "archived");
}

export async function fetchStaffDirectory(): Promise<StaffDirectoryRecord[]> {
  const [teachersResult, staffResult, usersResult] = await Promise.allSettled([
    getDocs(query(collection(db, "teachers"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "staff"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID))),
  ]);
  const userProfiles = usersResult.status === "fulfilled"
    ? mapDocs<Record<string, unknown>>(usersResult.value)
    : [];
  const linkedStaffRecord = (item: StaffDirectoryRecord): StaffDirectoryRecord => {
    const identifiers = [item.id, item.staffId, item.teacherId, item.email].filter(Boolean).map(normalized);
    const profile = userProfiles.find((candidate) => {
      const profileIdentifiers = [candidate.id, candidate.uid, candidate.userId, candidate.staffId, candidate.teacherId, candidate.email]
        .filter(Boolean)
        .map(normalized);
      return identifiers.some((identifier) => profileIdentifiers.includes(identifier));
    });
    return {
      ...item,
      userId: item.userId || String(profile?.uid || profile?.userId || profile?.id || "") || undefined,
      email: item.email || String(profile?.email || "") || undefined,
    };
  };
  const records = [
    ...(teachersResult.status === "fulfilled" ? mapDocs<StaffDirectoryRecord>(teachersResult.value).map(item => linkedStaffRecord({ ...item, collectionName: "teachers" as const })) : []),
    ...(staffResult.status === "fulfilled" ? mapDocs<StaffDirectoryRecord>(staffResult.value).map(item => linkedStaffRecord({ ...item, collectionName: "staff" as const, teacherId: item.teacherId || item.staffId || item.id })) : []),
  ];
  if (!records.length) {
    let users;
    try {
      users = await getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID)));
    } catch (error) {
      const uid = getAuth().currentUser?.uid;
      const profile = uid ? (await getDoc(doc(db, "users", uid))).data() : undefined;
      if (!profile?.tenantId) {
        throw new Error(`Your account is missing a tenant assignment. Ask a super administrator to set tenantId to ${TENANT_ID} on your users/${uid || "<uid>"} profile.`);
      }
      if (!isAdministratorRole(profile.role) && profile.attendanceRecorderEnabled !== true) {
        throw new Error(`This account does not have staff attendance recording permission. Ask an administrator to enable it on this profile.`);
      }
      if (profile.tenantId !== TENANT_ID) {
        throw new Error(`This account belongs to tenant "${String(profile.tenantId)}", but this app is configured for "${TENANT_ID}".`);
      }
      throw error;
    }
    records.push(...mapDocs<StaffDirectoryRecord>(users).filter(item => ["teacher", "staff"].includes(String((item as StaffDirectoryRecord & { role?: string }).role || "").toLowerCase())).map(item => ({ ...item, id: item.userId || item.id, userId: item.userId || item.id, collectionName: "staff" as const, teacherId: item.teacherId || item.staffId || item.id })));
  }
  return [...new Map(records.map(item => [item.userId || item.id, item])).values()].filter(item => item.status !== "archived");
}

function isAdministratorRole(role: unknown) {
  return ["admin", "superadmin"].includes(String(role || "").toLowerCase());
}

export async function fetchAcademicOptions() {
  const [departmentResult, classResult, streamResult] = await Promise.allSettled([
    getDocs(query(collection(db, "departments"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "classes"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "streams"), where("tenantId", "==", TENANT_ID))),
  ]);

  const departments = departmentResult.status === "fulfilled" ? mapDocs<AcademicOption>(departmentResult.value) : [];
  const classes = classResult.status === "fulfilled" ? mapDocs<AcademicOption>(classResult.value) : [];
  const departmentById = new Map(departments.map(item => [String(item.departmentId || item.id), item]));
  classes.forEach(item => {
    const department = departmentById.get(String(item.departmentId || ""));
    if (department?.educationLevel) item.educationLevel = department.educationLevel;
  });
  const streams = streamResult.status === "fulfilled" ? mapDocs<AcademicOption>(streamResult.value) : [];
  // Older class records store streams inside the class document. Merge those
  // records so report filters work regardless of which stream schema exists.
  classes.forEach((item) => {
    const embedded = (item as AcademicOption & { streams?: { streamId?: string; id?: string; name?: string }[] }).streams || [];
    embedded.forEach((stream) => {
      const id = String(stream.streamId || stream.id || "");
      if (id && !streams.some((existing) => existing.streamId === id || existing.id === id || existing.name === stream.name)) {
        streams.push({ id, streamId: id, name: String(stream.name || id), classId: item.classId || item.id });
      }
    });
  });

  return {
    departments,
    classes,
    streams,
  };
}

export async function updateStudentProfile(
  id: string,
  changes: Partial<StudentDirectoryRecord>
) {
  const profile = { ...changes };
  delete profile.id;
  await updateDoc(doc(db, "students", id), { ...profile, updatedAt: serverTimestamp() });
}

export async function graduateStudentClass(classId: string, graduationYear: string, archivedBy: string) {
  const students = (await getDocs(collection(db, "students"))).docs.filter((item) => {
    const data = item.data();
    return data.classId === classId && data.status !== "archived";
  });
  await Promise.all(students.map((student) => updateDoc(student.ref, {
    status: "archived",
    lifecycleStatus: "graduated",
    graduationClassId: classId,
    graduationYear,
    graduationArchivedAt: serverTimestamp(),
    graduationArchivedBy: archivedBy,
    updatedAt: serverTimestamp(),
  })));
  return students.length;
}

export async function withdrawStudent(id: string, withdrawnBy: string, reason = "") {
  await updateDoc(doc(db, "students", id), {
    status: "withdrawn",
    lifecycleStatus: "withdrawn",
    withdrawalDate: new Date().toISOString().slice(0, 10),
    withdrawalReason: reason.trim(),
    withdrawnBy,
    updatedAt: serverTimestamp(),
  });
}

export async function updateStaffProfile(
  id: string,
  changes: Partial<StaffDirectoryRecord>
) {
  const profile = { ...changes };
  delete profile.id;
  const collectionName = profile.collectionName || "teachers";
  delete profile.collectionName;
  let userId = profile.userId;
  await updateDoc(doc(db, collectionName, id), { ...profile, updatedAt: serverTimestamp() });
  if (!userId && Object.prototype.hasOwnProperty.call(profile, "attendanceRecorderEnabled") && profile.email) {
    const users = await getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID)));
    const identifiers = [profile.email, profile.staffId, profile.teacherId, id].filter(Boolean).map(value => String(value).toLowerCase());
    const match = users.docs.find(item => {
      const data = item.data();
      return [item.id, data.email, data.staffId, data.teacherId, data.id].filter(Boolean).some(value => identifiers.includes(String(value).toLowerCase()));
    });
    userId = match?.id;
  }
  if (userId && Object.prototype.hasOwnProperty.call(profile, "attendanceRecorderEnabled")) {
    await updateDoc(doc(db, "users", String(userId)), { attendanceRecorderEnabled: profile.attendanceRecorderEnabled, updatedAt: serverTimestamp() });
  }
}
