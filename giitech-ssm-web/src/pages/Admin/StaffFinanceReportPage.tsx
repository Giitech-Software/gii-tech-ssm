import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, Download, FileBarChart2, Printer, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  fetchStaffFinance,
  updateStaffFinanceStatus,
  type StaffFinanceData,
  type StaffPayroll,
} from "../../services/StaffFinanceService";

type PayrollFilter = "all" | StaffPayroll["status"];

const money = (value: unknown) => `GHS ${Number(value || 0).toFixed(2)}`;
const statusOf = (item: StaffPayroll): StaffPayroll["status"] => item.status || "draft";
const statusLabel: Record<StaffPayroll["status"], string> = {
  draft: "Draft · awaiting approval",
  approved: "Approved · ready for payment",
  paid: "Paid",
};
const statusClass: Record<StaffPayroll["status"], string> = {
  draft: "bg-amber-50 text-amber-800",
  approved: "bg-blue-50 text-blue-800",
  paid: "bg-emerald-50 text-emerald-800",
};
const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function StaffFinanceReportPage() {
  const { user } = useAuth();
  const [data, setData] = useState<StaffFinanceData | null>(null);
  const [period, setPeriod] = useState("");
  const [staffId, setStaffId] = useState("");
  const [status, setStatus] = useState<PayrollFilter>("all");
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
      setError(value instanceof Error ? value.message : "Unable to load staff financial records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const periods = useMemo(() => [...new Set((data?.payroll || []).map((item) => item.period).filter(Boolean))], [data]);
  const staffOptions = useMemo(() => {
    const records = [...(data?.payroll || []), ...(data?.loans || []), ...(data?.welfare || [])];
    const map = new Map<string, string>();
    records.forEach((item) => { if (item.staffId) map.set(item.staffId, item.staffName || item.staffId); });
    return [...map.entries()].sort((left, right) => left[1].localeCompare(right[1]));
  }, [data]);
  const payroll = useMemo(
    () => (data?.payroll || []).filter((item) => (!period || item.period === period) && (!staffId || item.staffId === staffId) && (status === "all" || statusOf(item) === status)),
    [data, period, staffId, status],
  );
  const welfare = useMemo(() => (data?.welfare || []).filter((item) => (!period || item.period === period) && (!staffId || item.staffId === staffId)), [data, period, staffId]);
  const loans = useMemo(() => (data?.loans || []).filter((item) => !staffId || item.staffId === staffId), [data, staffId]);
  const ssnitPayroll = useMemo(() => payroll.filter((item) => statusOf(item) !== "draft"), [payroll]);
  const approvedOrPaid = payroll.filter((item) => statusOf(item) !== "draft");
  const payrollNet = approvedOrPaid.reduce((sum, item) => sum + Number(item.netSalary || 0), 0);
  const ssnitEmployeeTotal = ssnitPayroll.reduce((sum, item) => sum + Number(item.ssnitEmployeeDeduction || 0), 0);
  const ssnitEmployerTotal = ssnitPayroll.reduce((sum, item) => sum + Number(item.ssnitEmployerContribution || 0), 0);
  const ssnitTotal = ssnitPayroll.reduce((sum, item) => sum + Number(item.ssnitTotal || 0), 0);
  const draftCount = (data?.payroll || []).filter((item) => statusOf(item) === "draft").length;
  const outstanding = (data?.loans || []).filter((item) => item.status === "active").reduce((sum, item) => sum + Number(item.balance || 0), 0);
  const welfareTotal = welfare.filter((item) => ["approved", "paid"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const changeStatus = async (item: StaffPayroll, nextStatus: "approved" | "paid") => {
    if (!user?.uid) {
      setError("Your account is not available to approve this payroll record.");
      return;
    }
    setActionId(item.id);
    setMessage("");
    setError("");
    try {
      await updateStaffFinanceStatus("staffPayroll", item.id, nextStatus, user.uid);
      setMessage(`${item.staffName}'s payroll for ${item.period} is now ${nextStatus}.`);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update the payroll status.");
    } finally {
      setActionId("");
    }
  };

  const exportCsv = () => {
    const rows = [
      ["Section", "Staff", "Period", "Gross salary", "Deductions", "Net pay", "SSNIT employee", "SSNIT employer", "SSNIT total", "Principal", "Balance", "Amount", "Status"],
      ...payroll.map((item) => ["Payroll", item.staffName, item.period, item.grossSalary, item.deductionsTotal ?? item.deductions, item.netSalary, item.ssnitEmployeeDeduction || 0, item.ssnitEmployerContribution || 0, item.ssnitTotal || 0, "", "", "", statusLabel[statusOf(item)]]),
      ...loans.map((item) => ["Loan", item.staffName, "", "", "", "", "", "", "", item.principal, item.balance, "", item.status]),
      ...welfare.map((item) => ["Welfare", item.staffName, item.period, "", "", "", "", "", "", "", "", item.amount, `${item.type} · ${item.status}`]),
    ];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `staff-finance-report-${period || "all"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="staff-finance-report-page min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Staff finance</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">Staff financial reports</h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">A controlled view of payroll, SSNIT contributions, staff loans, welfare activity, approvals, and payment readiness.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/staff-finance" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">Payroll entry</Link>
            <Link to="/admin/staff-payroll-publishing" className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">Publish to staff</Link>
            <Link to="/admin/staff-payroll-print" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"><Printer size={16} />Print payroll</Link>
            <button onClick={exportCsv} disabled={loading || !data} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"><Download size={16} />Export finance CSV</button>
          </div>
        </header>

        {message && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</p>}
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 shrink-0 text-blue-700" size={20} />
            <div>
              <h2 className="font-bold text-blue-950">Payroll workflow</h2>
              <p className="mt-1 text-sm leading-6 text-blue-900">A <strong>Draft</strong> is a payroll record that has been entered but is still awaiting review. It is not a payslip and is not visible to staff. Approve it after verification, then mark it Paid after the salary has been disbursed. Finally, publish the approved or paid report so the staff member can see it in their payroll pages.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold text-blue-950"><span className="rounded-full bg-amber-100 px-3 py-1">Draft</span><span aria-hidden="true">→</span><span className="rounded-full bg-blue-100 px-3 py-1">Approved</span><span aria-hidden="true">→</span><span className="rounded-full bg-emerald-100 px-3 py-1">Paid</span></div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <Metric label="Approved / paid net" value={money(payrollNet)} border="#2563EB" />
          <Metric label="SSNIT total contribution" value={money(ssnitTotal)} border="#0F766E" />
          <Metric label="Draft payroll records" value={draftCount} border="#F59E0B" />
          <Metric label="Active loan exposure" value={money(outstanding)} border="#8B5CF6" />
          <Metric label="Approved welfare activity" value={money(welfareTotal)} border="#10B981" />
        </div>

        <section className="rounded-xl border-2 border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="eyebrow">Payroll register</p><h2 className="mt-1 text-xl font-semibold text-slate-900">Payroll approvals and payments</h2><p className="mt-1 text-sm text-slate-500">Review each record before it becomes available as a staff payslip.</p></div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Period<select className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-normal" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="">All periods</option>{periods.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Staff member<select className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-normal" value={staffId} onChange={(event) => setStaffId(event.target.value)}><option value="">All staff members</option>{staffOptions.map(([id, name]) => <option key={id} value={id}>{name} · {id}</option>)}</select></label><label className="text-xs font-bold uppercase tracking-wide text-slate-500">Status<select className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-normal" value={status} onChange={(event) => setStatus(event.target.value as PayrollFilter)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="approved">Approved</option><option value="paid">Paid</option></select></label>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto"><table className="min-w-[900px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Staff</th><th className="p-3">Period</th><th className="p-3 text-right">Gross</th><th className="p-3 text-right">Deductions</th><th className="p-3 text-right">Net pay</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{payroll.map((item) => { const currentStatus = statusOf(item); return <tr key={item.id} className="border-t border-slate-100"><td className="p-3 font-semibold">{item.staffName}</td><td className="p-3">{item.period}</td><td className="p-3 text-right">{money(item.grossSalary)}</td><td className="p-3 text-right">{money(item.deductionsTotal ?? item.deductions)}</td><td className="p-3 text-right font-semibold">{money(item.netSalary)}</td><td className="p-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${statusClass[currentStatus]}`}>{statusLabel[currentStatus]}</span></td><td className="p-3 text-right">{currentStatus === "draft" && <button disabled={actionId === item.id} onClick={() => void changeStatus(item, "approved")} className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><CheckCircle2 size={14} />Approve</button>}{currentStatus === "approved" && <button disabled={actionId === item.id} onClick={() => void changeStatus(item, "paid")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><CheckCircle2 size={14} />Mark paid</button>}{currentStatus === "paid" && <span className="text-xs font-semibold text-emerald-700">Complete</span>}</td></tr>; })}</tbody></table>{loading && <p className="p-8 text-center text-sm text-slate-500">Loading payroll records...</p>}{!loading && !payroll.length && <p className="p-8 text-center text-sm text-slate-500">No payroll records match these filters.</p>}</div>
        </section>

        <section className="rounded-xl border-2 border-slate-200 bg-white p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="eyebrow">Internal payroll financial report</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-900">SSNIT contribution summary</h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">Employee deductions and employer contributions are included here as part of the staff financial report. This is an internal payroll record and does not submit anything to the National SSNIT Office.</p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-right text-xs sm:min-w-[380px]">
              <div className="rounded-lg bg-slate-50 p-3"><p className="font-semibold text-slate-500">Employee</p><p className="mt-1 font-bold text-slate-900">{money(ssnitEmployeeTotal)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="font-semibold text-slate-500">Employer</p><p className="mt-1 font-bold text-slate-900">{money(ssnitEmployerTotal)}</p></div>
              <div className="rounded-lg bg-teal-50 p-3"><p className="font-semibold text-teal-700">Total</p><p className="mt-1 font-bold text-teal-900">{money(ssnitTotal)}</p></div>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto"><table className="min-w-[880px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Staff</th><th className="p-3">SSNIT number</th><th className="p-3">Period</th><th className="p-3 text-right">Employee deduction</th><th className="p-3 text-right">Employer contribution</th><th className="p-3 text-right">Total contribution</th><th className="p-3">Payroll status</th></tr></thead><tbody>{ssnitPayroll.map((item) => <tr key={`ssnit-${item.id}`} className="border-t border-slate-100"><td className="p-3 font-semibold">{item.staffName}</td><td className="p-3">{item.ssnitNumber || "Not recorded"}</td><td className="p-3">{item.period}</td><td className="p-3 text-right">{money(item.ssnitEmployeeDeduction)}</td><td className="p-3 text-right">{money(item.ssnitEmployerContribution)}</td><td className="p-3 text-right font-semibold">{money(item.ssnitTotal)}</td><td className="p-3 capitalize">{statusOf(item)}</td></tr>)}</tbody></table>{!loading && !ssnitPayroll.length && <p className="p-8 text-center text-sm text-slate-500">No approved or paid SSNIT contribution records match these filters.</p>}</div>
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-xl border-2 border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Staff loans</p><h2 className="mt-1 text-xl font-semibold text-slate-900">Loan exposure register</h2></div><Link to="/admin/staff-loan-repayments" className="text-sm font-bold text-primary">Open repayments</Link></div><div className="mt-4 overflow-x-auto"><table className="min-w-[620px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Staff</th><th className="p-3">Purpose</th><th className="p-3 text-right">Principal</th><th className="p-3 text-right">Balance</th><th className="p-3">Status</th></tr></thead><tbody>{loans.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="p-3 font-semibold">{item.staffName}</td><td className="p-3">{item.purpose || "Staff loan"}</td><td className="p-3 text-right">{money(item.principal)}</td><td className="p-3 text-right font-semibold">{money(item.balance)}</td><td className="p-3 capitalize">{item.status}</td></tr>)}</tbody></table>{!loading && !loans.length && <p className="p-6 text-center text-sm text-slate-500">No staff loan records found.</p>}</div></section>
          <section className="rounded-xl border-2 border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Staff welfare</p><h2 className="mt-1 text-xl font-semibold text-slate-900">Welfare activity register</h2></div><Link to="/admin/staff-finance" className="text-sm font-bold text-primary">Manage finance records</Link></div><div className="mt-4 overflow-x-auto"><table className="min-w-[620px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Staff</th><th className="p-3">Type</th><th className="p-3">Period</th><th className="p-3 text-right">Amount</th><th className="p-3">Status</th></tr></thead><tbody>{welfare.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="p-3 font-semibold">{item.staffName}</td><td className="p-3 capitalize">{item.type}</td><td className="p-3">{item.period || "—"}</td><td className="p-3 text-right font-semibold">{money(item.amount)}</td><td className="p-3 capitalize">{item.status}</td></tr>)}</tbody></table>{!loading && !welfare.length && <p className="p-6 text-center text-sm text-slate-500">No welfare records found for this period.</p>}</div></section>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2"><WalletCards className="text-primary" size={20} /><h2 className="font-semibold text-slate-900">Related finance controls</h2></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><FinanceLink to="/admin/staff-finance" title="Staff financial records" description="Create and review payroll entries." /><FinanceLink to="/admin/staff-payroll-publishing" title="Publish staff payroll" description="Release approved reports to staff." /><FinanceLink to="/admin/staff-payroll-print" title="Printable payroll" description="Print approved and paid payroll." /></div></section>
      </div>
    </main>
  );
}

function Metric({ label, value, border }: { label: string; value: string | number; border: string }) {
  return <div className="surface surface-hover rounded-l-xl border border-l-4 border-slate-200 bg-white p-4" style={{ borderLeftColor: border }}><div className="h-2 w-8 rounded-full" style={{ backgroundColor: border }} /><p className="mt-3 text-2xl font-bold text-slate-900">{value}</p><p className="mt-1 text-sm text-slate-500">{label}</p></div>;
}

function FinanceLink({ to, title, description }: { to: string; title: string; description: string }) {
  return <Link to={to} className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-primary hover:bg-blue-50"><div className="flex items-center justify-between gap-3"><FileBarChart2 size={18} className="text-primary" /><span className="text-xs font-bold text-primary">Open</span></div><p className="mt-3 font-bold text-slate-900">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></Link>;
}
