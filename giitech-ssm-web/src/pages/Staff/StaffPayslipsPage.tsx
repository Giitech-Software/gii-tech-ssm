import { useEffect, useState } from "react";
import { Printer, ReceiptText } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import { collection, getDocs, query, where } from "firebase/firestore";
import { isStaffFinanceRecordForTenant, isStaffPayrollVisibleToStaff } from "../../services/StaffFinanceService";

type Payslip = {
  id: string;
  tenantId?: string;
  period: string;
  staffName: string;
  grossSalary: number;
  deductionsTotal?: number;
  deductions?: number;
  ssnitEmployeeDeduction?: number;
  netSalary: number;
  ssnitEmployerContribution?: number;
  status: "draft" | "approved" | "paid";
  published?: boolean;
};

const money = (value: number) => `GHS ${value.toFixed(2)}`;

export default function StaffPayslipsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Payslip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.uid) return;
    setLoading(true);
    void getDocs(query(collection(db, "staffPayroll"), where("staffId", "==", user.uid)))
      .then((snapshot) => {
        const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Payslip[];
        setItems(records.filter(isStaffFinanceRecordForTenant).filter(isStaffPayrollVisibleToStaff));
      })
      .catch(() => setError("Unable to load your published payroll reports."))
      .finally(() => setLoading(false));
  }, [user?.uid]);

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end print:hidden">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Staff services</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Payslips</h1>
          <p className="mt-1 text-sm text-slate-500">Published payroll reports available for printing or saving as PDF.</p>
        </div>
        {items.length > 0 && <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white"><Printer size={16} /> Print all</button>}
      </header>

      {error && <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700 print:hidden">{error}</p>}
      {loading && <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 print:hidden">Loading published payroll reports...</p>}

      <div className="space-y-6">
        {items.map((item) => {
          const employerCost = item.grossSalary + (item.ssnitEmployerContribution || 0);
          return <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-6 print:break-inside-avoid">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-primary"><ReceiptText size={20} /><span className="text-xs font-bold uppercase tracking-wider">ASTEM-SSM</span></div>
                <h2 className="mt-3 text-xl font-bold text-slate-900">Staff payslip · {item.period}</h2>
                <p className="mt-1 text-sm text-slate-500">{item.staffName}</p>
              </div>
              <button onClick={() => window.print()} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 print:hidden"><Printer size={16} /> Print / PDF</button>
            </div>
            <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-6">
              <Amount label="Gross salary" value={item.grossSalary} />
              <Amount label="Deductions" value={item.deductionsTotal ?? item.deductions ?? 0} />
              <Amount label="SSNIT employee" value={item.ssnitEmployeeDeduction || 0} />
              <Amount label="Net pay" value={item.netSalary} />
              <Amount label="Employer SSNIT" value={item.ssnitEmployerContribution || 0} />
              <Amount label="Employer cost" value={employerCost} />
            </div>
            <p className="mt-5 text-xs capitalize text-slate-500">Status: {item.status}</p>
          </article>;
        })}
        {!loading && !items.length && <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No published payroll reports are available yet.</p>}
      </div>
    </main>
  );
}

function Amount({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 font-bold text-slate-900">{money(value)}</p></div>;
}
