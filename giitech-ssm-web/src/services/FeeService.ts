import { db } from "../firebaseConfig";
import {
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  limit,
  updateDoc,
} from "firebase/firestore";
import { TENANT_ID } from "../config/tenant";

export interface FeeStructure {
  id: string;
  feeId: string;
  name: string;
  amount: number;
  departmentId?: string | null;
  departmentName?: string;
  classId?: string | null;
  className?: string;
  streamId?: string | null;
  streamName?: string;
  tenantId?: string;
  paymentSchedule?: PaymentTerm[];
}

export type PaymentTerm = { window: string; percentage: number; dueDate?: string };

export interface FeeScope {
  departmentId?: string | null;
  departmentName?: string;
  classId?: string | null;
  className?: string;
  streamId?: string | null;
  streamName?: string;
  paymentSchedule?: PaymentTerm[];
}

// 🔹 Fetch all fees
export const fetchFees = async (): Promise<FeeStructure[]> => {
  const querySnapshot = await getDocs(collection(db, "fees"));
  const fees = querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as FeeStructure[];
  return fees.filter((fee) => !fee.tenantId || fee.tenantId === TENANT_ID);
};

// 🔹 Generate next fee ID (like FEE001, FEE002)
const generateNextFeeId = async (): Promise<string> => {
  const feesRef = collection(db, "fees");
  const q = query(feesRef, orderBy("feeId", "desc"), limit(1));
  const snapshot = await getDocs(q);

  if (!snapshot.empty) {
    const lastId = snapshot.docs[0].data().feeId;
    const num = parseInt(lastId.replace("FEE", ""), 10) + 1;
    return `FEE${String(num).padStart(3, "0")}`;
  }
  return "FEE001";
};

// 🔹 Add new fee
export const addFee = async (
  name: string,
  amount: number,
  scope: FeeScope,
) => {
  const nextId = await generateNextFeeId();
  const newFee = {
    tenantId: TENANT_ID,
    feeId: nextId,
    name,
    amount,
    departmentId: scope.departmentId || null,
    departmentName: scope.departmentName || "",
    classId: scope.classId || null,
    className: scope.className || "",
    streamId: scope.streamId || null,
    streamName: scope.streamName || "",
    paymentSchedule: scope.paymentSchedule || [],
    createdAt: new Date(),
  };
  await addDoc(collection(db, "fees"), newFee);
};

// 🔹 Delete fee
export const deleteFee = async (feeId: string) => {
  const feesSnapshot = await getDocs(collection(db, "fees"));
  const target = feesSnapshot.docs.find(
    (doc) => doc.data().feeId === feeId
  );
  if (target) await deleteDoc(doc(db, "fees", target.id));
};

// 🔹 Update fee
export const updateFee = async (
  feeId: string,
  updatedData: {
    name?: string;
    amount?: number;
    departmentId?: string | null;
    departmentName?: string;
    classId?: string | null;
    className?: string;
    streamId?: string | null;
    streamName?: string;
  }
) => {
  const feesSnapshot = await getDocs(collection(db, "fees"));
  const target = feesSnapshot.docs.find(
    (doc) => doc.data().feeId === feeId
  );

  if (!target) throw new Error("Fee not found");

  await updateDoc(doc(db, "fees", target.id), {
    ...updatedData,
    tenantId: TENANT_ID,
    updatedAt: new Date(),
  });
};
