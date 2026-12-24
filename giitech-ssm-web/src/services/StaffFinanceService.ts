import { addDoc, collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { TENANT_ID } from "../config/tenant";

export type StaffPayroll = { id: string; tenantId?: string; staffId: string; staffName: string; period: string; grossSalary: number; allowance?: number; deductions: number; taxIdentificationNumber?: string; ssnitNumber?: string; welfareDeduction?: number; taxDeduction?: number; ssnitEmployeeRate?: number; ssnitEmployerRate?: number; ssnitEmployeeDeduction?: number; ssnitEmployerContribution?: number; ssnitTotal?: number; deductionsTotal?: number; netSalary: number; status: "draft" | "approved" | "paid"; published?: boolean; publishedAt?: unknown; publishedBy?: string; approvedBy?: string; approvedAt?: unknown; paidAt?: unknown };
export type StaffLoan = { id: string; tenantId?: string; staffId: string; staffName: string; principal: number; balance: number; installment: number; purpose: string; status: "pending" | "active" | "settled" | "declined" };
export type StaffWelfare = { id: string; tenantId?: string; staffId: string; staffName: string; type: "contribution" | "claim"; amount: number; period: string; status: "pending" | "approved" | "paid" | "rejected"; notes?: string };
export type StaffFinanceData = { payroll: StaffPayroll[]; loans: StaffLoan[]; welfare: StaffWelfare[] };

export const isStaffFinanceRecordForTenant = (item: { tenantId?: string }) =>
  !item.tenantId || item.tenantId === TENANT_ID;

export const isStaffPayrollVisibleToStaff = (item: Pick<StaffPayroll, "status" | "published">) =>
  ["approved", "paid"].includes(item.status) && item.published !== false;

export async function fetchStaffFinance(): Promise<StaffFinanceData> {
  const [payroll, loans, welfare] = await Promise.all([
    getDocs(query(collection(db, "staffPayroll"), orderBy("period", "desc"))),
    getDocs(query(collection(db, "staffLoans"), orderBy("createdAt", "desc"))),
    getDocs(query(collection(db, "staffWelfare"), orderBy("createdAt", "desc"))),
  ]);
  return {
    payroll: (payroll.docs.map((item) => ({ id: item.id, ...item.data() })) as StaffPayroll[]).filter(isStaffFinanceRecordForTenant),
    loans: (loans.docs.map((item) => ({ id: item.id, ...item.data() })) as StaffLoan[]).filter(isStaffFinanceRecordForTenant),
    welfare: (welfare.docs.map((item) => ({ id: item.id, ...item.data() })) as StaffWelfare[]).filter(isStaffFinanceRecordForTenant),
  };
}

export async function createStaffPayroll(input: Omit<StaffPayroll, "id" | "netSalary" | "status">) {
  const period = input.period.trim();
  if (!input.staffId || !period) throw new Error("Staff member and payroll period are required.");

  // A staff member may only have one payroll record per period. This check also
  // protects records created before the duplicate-safe flow was introduced.
  const existing = await getDocs(query(
    collection(db, "staffPayroll"),
    where("staffId", "==", input.staffId),
    where("period", "==", period),
    limit(1),
  ));
  if (!existing.empty) {
    throw new Error("A payroll record already exists for this staff member and period.");
  }

  const employeeRate = input.ssnitEmployeeRate ?? 5.5; const employerRate = input.ssnitEmployerRate ?? 13; const employeeDeduction = input.ssnitEmployeeDeduction ?? Number((input.grossSalary * employeeRate / 100).toFixed(2)); const employerContribution = Number((input.grossSalary * employerRate / 100).toFixed(2));
  const taxDeduction = Math.max(0, Number(input.taxDeduction || 0));
  const welfareDeduction = Math.max(0, Number(input.welfareDeduction || 0));
  const deductionsTotal = input.deductions + taxDeduction + employeeDeduction + welfareDeduction;
  const allowance = Number(input.allowance || 0);
  await addDoc(collection(db, "staffPayroll"), { ...input, tenantId: TENANT_ID, allowance, period, taxDeduction, welfareDeduction, ssnitEmployeeRate: employeeRate, ssnitEmployerRate: employerRate, ssnitEmployeeDeduction: employeeDeduction, ssnitEmployerContribution: employerContribution, ssnitTotal: employeeDeduction + employerContribution, deductionsTotal, netSalary: input.grossSalary + allowance - deductionsTotal, status: "draft", published: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function createStaffLoan(input: Omit<StaffLoan, "id" | "balance" | "status">) {
  await addDoc(collection(db, "staffLoans"), { ...input, tenantId: TENANT_ID, balance: input.principal, status: "pending", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function createStaffWelfare(input: Omit<StaffWelfare, "id" | "status">) {
  await addDoc(collection(db, "staffWelfare"), { ...input, tenantId: TENANT_ID, status: "pending", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateStaffFinanceStatus(collectionName: "staffPayroll" | "staffLoans" | "staffWelfare", id: string, status: string, actorId: string) {
  const update = { status, tenantId: TENANT_ID, approvedBy: actorId, approvedAt: serverTimestamp(), updatedAt: serverTimestamp() };
  await updateDoc(doc(db, collectionName, id), update);
}

export async function publishStaffPayroll(id: string, published: boolean, actorId: string) {
  await updateDoc(doc(db, "staffPayroll", id), {
    tenantId: TENANT_ID,
    published,
    publishedAt: published ? serverTimestamp() : null,
    publishedBy: published ? actorId : null,
    updatedAt: serverTimestamp(),
  });
}

export async function recordStaffLoanRepayment(loan: StaffLoan, amount: number, actorId: string) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Repayment must be greater than zero.");
  }

  const loanRef = doc(db, "staffLoans", loan.id);
  const repaymentRef = doc(collection(db, "staffLoanRepayments"));
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(loanRef);
    if (!snapshot.exists()) throw new Error("This staff loan no longer exists.");
    const current = snapshot.data() as StaffLoan;
    if (current.tenantId && current.tenantId !== TENANT_ID) throw new Error("This loan belongs to another school.");
    if (current.status !== "active") throw new Error("Only active loans can receive repayments.");

    const currentBalance = Number(current.balance || 0);
    if (amount > currentBalance) throw new Error("Repayment cannot exceed the current outstanding balance.");
    const remaining = Math.max(0, currentBalance - amount);
    transaction.set(repaymentRef, {
      tenantId: TENANT_ID,
      loanId: loan.id,
      staffId: current.staffId || loan.staffId,
      staffName: current.staffName || loan.staffName,
      amount,
      recordedBy: actorId,
      createdAt: serverTimestamp(),
    });
    transaction.update(loanRef, {
      tenantId: TENANT_ID,
      balance: remaining,
      status: remaining === 0 ? "settled" : "active",
      updatedAt: serverTimestamp(),
    });
  });
}
