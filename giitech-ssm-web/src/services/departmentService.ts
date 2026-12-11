import { db } from "../firebaseConfig";
import {
  doc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  collection,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { generateDepartmentId } from "../utils/idGenerator";
import { TENANT_ID } from "../config/tenant";

const DEPARTMENTS_COLLECTION = "departments";
export type SchoolSection = "preschool" | "lower_primary" | "upper_primary" | "jhs" | "shs" | "shts" | "nvt";

export const getDepartments = async () => {
  const snapshot = await getDocs(query(collection(db, DEPARTMENTS_COLLECTION), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const addDepartment = async (name: string, head: string, educationLevel: SchoolSection = "shs") => {
  if (!name.trim()) throw new Error("Department name is required");

  const newId = await generateDepartmentId(TENANT_ID);

  await setDoc(doc(db, DEPARTMENTS_COLLECTION, newId), {
    id: newId,
    name,
    head,
    educationLevel,
    tenantId: TENANT_ID,
    createdAt: serverTimestamp(),
  });
};

export const updateDepartment = async (id: string, name: string, head: string, educationLevel: SchoolSection = "shs") => {
  const ref = doc(db, DEPARTMENTS_COLLECTION, id);
  await updateDoc(ref, { name, head, educationLevel, tenantId: TENANT_ID });
};

export const deleteDepartment = async (id: string) => {
  const ref = doc(db, DEPARTMENTS_COLLECTION, id);
  await deleteDoc(ref);
};
