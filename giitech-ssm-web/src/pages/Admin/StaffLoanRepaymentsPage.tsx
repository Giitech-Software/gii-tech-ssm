import { useCallback, useEffect, useState } from "react";
import { Banknote, CheckCircle2, CircleDollarSign, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStaffFinance, recordStaffLoanRepayment, type StaffLoan } from "../../services/StaffFinanceService";

const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;

export default function StaffLoanRepaymentsPage() {
  const { user } = useAuth();
  const [loans, setLoans] = useState<StaffLoan[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const finance = await fetchStaffFinance();
      setLoans(finance.loans.filter((loan) => loan.status === "active" && Number(loan.balance) > 0));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load staff loan records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (loan: StaffLoan) => {
    const amount = Number(amounts[loan.id]);
    if (!user?.uid) {
      setError("Your account is not available to record a repayment.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a repayment amount greater than zero.");
      return;
    }

    setSavingId(loan.id);
    setMessage("");
    setError("");
    try {
      await recordStaffLoanRepayment(loan, amount, user.uid);
      setAmounts((current) => ({ ...current, [loan.id]: "" }));
      setMessage(`Repayment recorded for ${loan.staffName}.`);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to record the repayment.");
    } finally {
      setSavingId("");
    }
  };

  const total = loans.reduce((sum, loan) => sum + Number(loan.balance || 0), 0);

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Staff finance</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">Loan repayments</h1>
            <p className="mt-1 text-sm text-slate-500">Record installments and maintain an accurate outstanding balance for every staff loan.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/staff-finance-reports" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">Finance reports</Link>
            <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Refresh</button>
          </div>
        </header>

        {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</div>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <Metric icon={<Banknote />} label="Active loans" value={loans.length} border="#2563EB" />
          <Metric icon={<CircleDollarSign />} label="Outstanding balance" value={money(total)} border="#F59E0B" />
          <Metric icon={<CheckCircle2 />} label="Control status" value="Audited" border="#10B981" />
        </div>

        <section className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {loading && <p className="p-10 text-center text-sm text-slate-500">Loading active staff loans...</p>}
          {!loading && loans.map((loan, index) => <div key={loan.id} className="grid gap-4 border-l-4 p-5 md:grid-cols-[1fr_auto] md:items-center" style={{ borderLeftColor: ["#2563EB", "#10B981", "#F59E0B", "#8B5CF6"][index % 4] }}>
            <div>
              <p className="font-semibold text-slate-900">{loan.staffName}</p>
              <p className="mt-1 text-sm text-slate-500">{loan.purpose || "Staff loan"} · Installment {money(loan.installment)}</p>
              <p className="mt-2 text-sm font-bold text-amber-700">Remaining: {money(loan.balance)}</p>
            </div>
            <div className="flex min-w-0 gap-2">
              <input className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary md:w-40 md:flex-none" type="number" min="0.01" max={loan.balance} step="0.01" placeholder="Amount" value={amounts[loan.id] || ""} onChange={(event) => setAmounts((current) => ({ ...current, [loan.id]: event.target.value }))} disabled={savingId === loan.id} />
              <button onClick={() => void save(loan)} disabled={savingId === loan.id} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingId === loan.id ? "Saving..." : "Record"}</button>
            </div>
          </div>)}
          {!loading && !loans.length && <p className="p-10 text-center text-sm text-slate-500">No active staff loans require repayment.</p>}
        </section>
      </div>
    </main>
  );
}

function Metric({ icon, label, value, border }: { icon: React.ReactNode; label: string; value: string | number; border: string }) {
  return <div className="min-w-0 rounded-xl border border-l-4 border-slate-200 bg-white p-3 shadow-sm sm:p-5" style={{ borderLeftColor: border }}>
    <div className="flex h-9 w-9 items-center justify-center rounded-xl sm:h-10 sm:w-10" style={{ backgroundColor: `${border}18`, color: border }}>{icon}</div>
    <p className="mt-3 break-words text-xl font-black text-dark sm:text-2xl">{value}</p>
    <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">{label}</p>
  </div>;
}
