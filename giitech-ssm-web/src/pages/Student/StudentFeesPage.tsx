import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStudentProfileByUserId } from "../../services/AcademicRecordService";
import { fetchStudentChargesByStudentIds, fetchFeePaymentsByStudentIds, buildLedgerSummaries } from "../../services/FinanceService";
import { fetchPublishedStudentFees } from "../../services/StudentFeePublicationService";

const money = (value: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(value || 0);
export default function StudentFeesPage() {
  const { user } = useAuth(); const [data, setData] = useState<{ name: string; summary: ReturnType<typeof buildLedgerSummaries>[number] } | null>(null); const [published, setPublished] = useState(false); const [loading, setLoading] = useState(true);
  useEffect(() => { if (!user) return; void (async () => { try { const profile = await fetchStudentProfileByUserId(user.uid); if (!profile) return; const releases = await fetchPublishedStudentFees([profile.studentId]); setPublished(Boolean(releases.length)); if (!releases.length) return; const [charges, payments] = await Promise.all([fetchStudentChargesByStudentIds([profile.studentId]), fetchFeePaymentsByStudentIds([profile.studentId])]); setData({ name: profile.displayName || profile.studentId, summary: buildLedgerSummaries(charges, payments)[0] }); } finally { setLoading(false); } })(); }, [user]);
  if (loading) return <main className="surface p-8 text-center text-slate-500">Loading fee statement...</main>;
  return <main className="mx-auto max-w-4xl space-y-6"><header><p className="eyebrow">Student portal</p><h1 className="mt-1 text-3xl font-black text-dark">My fee statement</h1><p className="mt-2 text-sm text-slate-500">View fee information released by your school.</p></header>{!published || !data ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No fee statement has been published for your account yet.</p> : <section className="surface p-6"><h2 className="text-xl font-black">{data.name}</h2><div className="mt-5 grid gap-3 sm:grid-cols-3"><Metric label="Total charged" value={money(data.summary.charged)} /><Metric label="Total paid" value={money(data.summary.paid)} /><Metric label="Outstanding" value={money(data.summary.balance)} /></div></section>}</main>;
}
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><p className="mt-2 text-lg font-black text-dark">{value}</p></div>; }
