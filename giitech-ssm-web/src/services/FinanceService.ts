import { addDoc, collection, getDocs, query, serverTimestamp, Timestamp, where, writeBatch, doc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import type { FeeStructure, PaymentTerm } from "./FeeService";
import type { StudentDirectoryRecord } from "./DirectoryService";
import { TENANT_ID } from "../config/tenant";

export type PaymentMethod = "cash" | "mobile-money" | "bank-transfer" | "card" | "cheque";

export interface StudentCharge {
  id: string;
  studentId: string;
  studentName: string;
  description: string;
  amount: number;
  academicYear: string;
  term: string;
  dueDate?: string;
  paymentWindow?: string;
  paymentPercentage?: number;
  paymentSchedule?: PaymentTerm[];
  departmentId?: string;
  classId?: string;
  streamId?: string;
  sourceFeeId?: string;
  createdBy?: string;
  createdAt?: Timestamp | string;
  tenantId?: string;
}

export interface FeePayment {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  reference?: string;
  notes?: string;
  academicYear: string;
  term: string;
  receivedBy?: string;
  createdAt?: Timestamp | string;
  tenantId?: string;
}

export interface StudentLedgerSummary {
  studentId: string;
  studentName: string;
  charged: number;
  paid: number;
  balance: number;
  previousBalance: number;
  currentPeriod: string;
  currentPeriodCharged: number;
  currentPeriodPaid: number;
}

export type NewStudentCharge = Omit<StudentCharge, "id" | "createdAt">;
export type NewFeePayment = Omit<FeePayment, "id" | "receiptNumber" | "createdAt">;

export interface BulkChargeResult {
  created: number;
  skipped: number;
}

const normalized = (value: unknown) => String(value ?? "").trim().toLowerCase();

const matchesScope = (studentValues: unknown[], feeValues: unknown[]) => {
  const studentOptions = studentValues.filter(Boolean).map(normalized);
  const feeOptions = feeValues.filter(Boolean).map(normalized);
  return !feeOptions.length || feeOptions.some((value) => studentOptions.includes(value));
};

export function feeAppliesToStudent(fee: FeeStructure, student: StudentDirectoryRecord) {
  const departmentMatches = matchesScope(
    [student.departmentId, student.department],
    [fee.departmentId, fee.departmentName],
  );
  const classMatches = matchesScope(
    [student.classId, student.class, student.className],
    [fee.classId, fee.className],
  );
  const streamMatches = matchesScope(
    [student.streamId, student.stream, (student as StudentDirectoryRecord & { streamName?: string }).streamName],
    [fee.streamId, fee.streamName],
  );
  return departmentMatches && classMatches && streamMatches;
}

const toMillis = (value?: Timestamp | string) =>
  value instanceof Timestamp ? value.toMillis() : new Date(value || 0).getTime();

export async function fetchStudentCharges(): Promise<StudentCharge[]> {
  const snapshot = await getDocs(collection(db, "studentCharges"));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as StudentCharge)
    .filter((item) => !item.tenantId || item.tenantId === TENANT_ID)
    .sort((left, right) => toMillis(right.createdAt) - toMillis(left.createdAt));
}

const chunkIds = (ids: string[]) => {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  return Array.from({ length: Math.ceil(uniqueIds.length / 10) }, (_, index) =>
    uniqueIds.slice(index * 10, index * 10 + 10)
  );
};

export async function fetchStudentChargesByStudentIds(studentIds: string[]): Promise<StudentCharge[]> {
  const chunks = chunkIds(studentIds);
  if (!chunks.length) return [];
  const snapshots = await Promise.all(
    chunks.map((ids) => getDocs(query(collection(db, "studentCharges"), where("studentId", "in", ids))))
  );
  return snapshots
    .flatMap((snapshot) => snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as StudentCharge))
    .filter((item) => !item.tenantId || item.tenantId === TENANT_ID)
    .sort((left, right) => toMillis(right.createdAt) - toMillis(left.createdAt));
}

export async function fetchFeePayments(): Promise<FeePayment[]> {
  const snapshot = await getDocs(collection(db, "feePayments"));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as FeePayment)
    .filter((item) => !item.tenantId || item.tenantId === TENANT_ID)
    .sort((left, right) => toMillis(right.createdAt) - toMillis(left.createdAt));
}

export async function fetchFeePaymentsByStudentIds(studentIds: string[]): Promise<FeePayment[]> {
  const chunks = chunkIds(studentIds);
  if (!chunks.length) return [];
  const snapshots = await Promise.all(
    chunks.map((ids) => getDocs(query(collection(db, "feePayments"), where("studentId", "in", ids))))
  );
  return snapshots
    .flatMap((snapshot) => snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as FeePayment))
    .filter((item) => !item.tenantId || item.tenantId === TENANT_ID)
    .sort((left, right) => toMillis(right.createdAt) - toMillis(left.createdAt));
}

export async function createStudentCharge(data: NewStudentCharge) {
  return addDoc(collection(db, "studentCharges"), { ...data, tenantId: TENANT_ID, createdAt: serverTimestamp() });
}

export async function assignFeeStructureToStudents(
  fee: FeeStructure,
  students: StudentDirectoryRecord[],
  academicYear: string,
  term: string,
  dueDate: string,
  paymentWindow = "Custom deadline",
  createdBy?: string
): Promise<BulkChargeResult> {
  const charges = await fetchStudentCharges();
  const matchingStudents = students.filter((student) => {
    const active = (student.status || "active") !== "archived";
    return active && feeAppliesToStudent(fee, student);
  });
  const duplicates = new Set(
    charges
      .filter((charge) => charge.academicYear === academicYear && charge.term === term)
      .map((charge) => `${charge.studentId}:${charge.sourceFeeId || ""}`)
  );
  const batch = writeBatch(db);
  let created = 0;
  let skipped = 0;

  matchingStudents.forEach((student) => {
    const key = `${student.studentId}:${fee.feeId}`;
    if (duplicates.has(key)) {
      skipped += 1;
      return;
    }
    batch.set(doc(collection(db, "studentCharges")), {
      tenantId: TENANT_ID,
      studentId: student.studentId,
      studentName: student.displayName,
      departmentId: student.departmentId || "",
      classId: student.classId,
      streamId: student.streamId || student.stream || "",
      sourceFeeId: fee.feeId,
      description: fee.name,
      amount: Number(fee.amount),
      academicYear,
      term,
      dueDate,
      paymentWindow,
      paymentPercentage: fee.paymentSchedule?.find((item) => item.window === paymentWindow)?.percentage || 0,
      paymentSchedule: fee.paymentSchedule || [],
      createdBy: createdBy || "",
      createdAt: serverTimestamp(),
    });
    created += 1;
  });

  if (created) await batch.commit();
  return { created, skipped };
}

export async function recordFeePayment(data: NewFeePayment) {
  const receiptNumber = `RCP-${Date.now().toString(36).toUpperCase()}`;
  const created = await addDoc(collection(db, "feePayments"), {
    ...data,
    tenantId: TENANT_ID,
    receiptNumber,
    createdAt: serverTimestamp(),
  });
  return { id: created.id, receiptNumber };
}

export function buildLedgerSummaries(charges: StudentCharge[], payments: FeePayment[]) {
  const ledgers = new Map<string, StudentLedgerSummary>();

  charges.forEach((charge) => {
    const item = ledgers.get(charge.studentId) || {
      studentId: charge.studentId,
      studentName: charge.studentName,
      charged: 0,
      paid: 0,
      balance: 0,
      previousBalance: 0,
      currentPeriod: "",
      currentPeriodCharged: 0,
      currentPeriodPaid: 0,
    };
    item.charged += Number(charge.amount) || 0;
    item.balance = item.charged - item.paid;
    ledgers.set(charge.studentId, item);
  });

  payments.forEach((payment) => {
    const item = ledgers.get(payment.studentId) || {
      studentId: payment.studentId,
      studentName: payment.studentName,
      charged: 0,
      paid: 0,
      balance: 0,
      previousBalance: 0,
      currentPeriod: "",
      currentPeriodCharged: 0,
      currentPeriodPaid: 0,
    };
    item.paid += Number(payment.amount) || 0;
    item.balance = item.charged - item.paid;
    ledgers.set(payment.studentId, item);
  });

  ledgers.forEach((item) => {
    const studentCharges = charges.filter((charge) => charge.studentId === item.studentId);
    const studentPayments = payments.filter((payment) => payment.studentId === item.studentId);
    const periods = [...new Set([...studentCharges.map((charge) => `${charge.academicYear}|${charge.term}`), ...studentPayments.map((payment) => `${payment.academicYear}|${payment.term}`)])].sort();
    const currentPeriod = periods[periods.length - 1] || "";
    const currentCharges = studentCharges.filter((charge) => `${charge.academicYear}|${charge.term}` === currentPeriod).reduce((sum, charge) => sum + Number(charge.amount || 0), 0);
    const currentPayments = studentPayments.filter((payment) => `${payment.academicYear}|${payment.term}` === currentPeriod).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    item.currentPeriod = currentPeriod.replace("|", " - ");
    item.currentPeriodCharged = currentCharges;
    item.currentPeriodPaid = currentPayments;
    item.previousBalance = item.balance - currentCharges + currentPayments;
  });

  return [...ledgers.values()].sort((left, right) => left.studentName.localeCompare(right.studentName));
}
