import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Eye, EyeOff, FileText, Printer, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  fetchStaffFinance,
  isStaffPayrollVisibleToStaff,
  publishStaffPayroll,
  type StaffFinanceData,
  type StaffPayroll,
} from "../../services/StaffFinanceService";

const money = (value: unknown) => `GHS ${Number(value || 0).toFixed(2)}`;

export default function StaffPayrollPublishingPage() {
  const { user } = useAuth();
  const [data, setData] = useState<StaffFinanceData | null>(null);
  const [period, setPeriod] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchStaffFinance());
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load payroll records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const periods = useMemo(
    () => [...new Set((data?.payroll || []).map((item) => item.period).filter(Boolean))],
    [data],
  );
  const payroll = useMemo(
    () => (data?.payroll || []).filter((item) =>
      ["approved", "paid"].includes(item.status) && (!period || item.period === period),
    ),
    [data, period],
  );
  const publishedCount = payroll.filter(isStaffPayrollVisibleToStaff).length;
  const unpublishedCount = payroll.length - publishedCount;

  const togglePublication = async (item: StaffPayroll) => {
    if (!user?.uid) {
      setError("Your account is not available to publish payroll records.");
      return;
    }
    const nextValue = !isStaffPayrollVisibleToStaff(item);
    setActionId(item.id);
    setMessage("");
    setError("");
    try {
      await publishStaffPayroll(item.id, nextValue, user.uid);
      setMessage(nextValue
        ? `${item.staffName}'s payroll for ${item.period} is now visible in their payroll pages.`
        : `${item.staffName}'s payroll for ${item.period} has been withdrawn from staff view.`);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update payroll publication.");
    } finally {
      setActionId("");
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Staff finance</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">Publish staff payroll</h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">
              Release approved or paid payroll reports to the correct staff member's payroll pages.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/staff-finance-reports" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
              <FileText size={16} /> Finance reports
            </Link>
            <Link to="/admin/staff-payroll-print" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
              <Printer size={16} /> Print payroll
            </Link>
          </div>
        </header>

        {message && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</p>}
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex items-start gap-3">
            <Send className="mt-0.5 shrink-0 text-blue-700" size={20} />
            <div>
              <h2 className="font-bold text-blue-950">Publication control</h2>
              <p className="mt-1 text-sm leading-6 text-blue-900">
                Approval and payment are internal controls. Publishing is the separate step that makes a payroll report appear under the staff member's <strong>My Payslips</strong> and <strong>My Financial Records</strong> pages.
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-3">
          <Metric label="Eligible payroll reports" value={payroll.length} border="#2563EB" />
          <Metric label="Published to staff" value={publishedCount} border="#10B981" />
          <Metric label="Awaiting publication" value={unpublishedCount} border="#F59E0B" />
        </div>

        <section className="rounded-xl border-2 border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Payroll publication register</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-900">Staff visibility</h2>
              <p className="mt-1 text-sm text-slate-500">Only approved and paid payroll records can be published.</p>
            </div>
            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Period
              <select className="mt-1 min-w-48 rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-normal" value={period} onChange={(event) => setPeriod(event.target.value)}>
                <option value="">All periods</option>
                {periods.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="min-w-[820px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="p-3">Staff member</th><th className="p-3">Period</th><th className="p-3 text-right">Net pay</th><th className="p-3">Payroll status</th><th className="p-3">Staff visibility</th><th className="p-3 text-right">Action</th></tr>
              </thead>
              <tbody>
                {payroll.map((item) => {
                  const published = isStaffPayrollVisibleToStaff(item);
                  return <tr key={item.id} className="border-t border-slate-100">
                    <td className="p-3 font-semibold text-slate-900">{item.staffName}</td>
                    <td className="p-3 text-slate-600">{item.period}</td>
                    <td className="p-3 text-right font-semibold text-slate-900">{money(item.netSalary)}</td>
                    <td className="p-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${item.status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}>{item.status === "paid" ? "Paid" : "Approved"}</span></td>
                    <td className="p-3"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{published ? <><CheckCircle2 size={14} />Published</> : "Not published"}</span></td>
                    <td className="p-3 text-right"><button disabled={actionId === item.id} onClick={() => void togglePublication(item)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${published ? "bg-slate-600" : "bg-primary"}`}>{published ? <><EyeOff size={14} />Unpublish</> : <><Eye size={14} />Publish</>}</button></td>
                  </tr>;
                })}
              </tbody>
            </table>
            {loading && <p className="p-8 text-center text-sm text-slate-500">Loading payroll records...</p>}
            {!loading && !payroll.length && <p className="p-8 text-center text-sm text-slate-500">No approved or paid payroll records match this period.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, border }: { label: string; value: number; border: string }) {
  return <div className="rounded-xl border border-l-4 border-slate-200 bg-white p-4" style={{ borderLeftColor: border }}><p className="text-2xl font-bold text-slate-900">{value}</p><p className="mt-1 text-sm text-slate-500">{label}</p></div>;
}
