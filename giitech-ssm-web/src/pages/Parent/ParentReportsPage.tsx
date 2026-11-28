import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { exportToCSV, exportToPDF } from "../Admin/reports/utils/reportExports";
import { getParentProfileByUserId } from "../../services/ParentService";
import { LoadingState } from "../../components/LoadingState";
import {
  fetchPublishedReportsByStudentIds,
  type PublishedStudentReport,
} from "../../services/ReportPublicationService";

export default function ParentReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<PublishedStudentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const loadReports = async () => {
      try {
        const parent = await getParentProfileByUserId(user.uid);
        setReports(await fetchPublishedReportsByStudentIds(parent?.studentIds || []));
      } catch (loadError) {
        console.error(loadError);
        setError("Unable to load released reports.");
      } finally {
        setLoading(false);
      }
    };
    loadReports();
  }, [user]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Family portal</p><h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight text-dark"><FileText size={24} /> Released reports</h1>
          <p className="mt-2 text-sm text-slate-500">View term report snapshots released by the school.</p>
        </div>
        <div className="flex gap-2">
          <button disabled={!reports.length} onClick={() => exportToCSV(reports, "Released_Student_Reports")} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><Download size={16} /> CSV</button>
          <button disabled={!reports.length} onClick={() => exportToPDF(reports, "Released_Student_Reports")} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"><Download size={16} /> PDF</button>
        </div>
      </div>
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <LoadingState label="Loading reports..." /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {reports.map((report) => (
            <article key={report.id} className="parent-released-report-card surface rounded-xl border-[3px] border-dashed border-violet-600 bg-white p-4 shadow-none">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                <div className="flex items-center gap-3">{report.studentPhotoUrl ? <img src={report.studentPhotoUrl} alt={`${report.studentName} profile`} className="h-12 w-12 rounded-lg border border-slate-200 object-cover" /> : <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[9px] font-bold uppercase text-slate-400">Photo</div>}<div><p className="font-semibold text-slate-900">{report.studentName}</p><p className="text-xs text-slate-500">{report.studentId} | {report.className}</p><p className="text-[11px] text-slate-400">{report.schoolName || "School report"} · {report.educationLevel === "primary_jhs" ? "Primary / JHS" : report.educationLevel === "preschool" ? "Preschool" : "SHS"}</p></div></div>
                <div className="text-right"><p className="text-sm font-medium">{report.term}</p><p className="text-xs text-slate-500">{report.academicYear}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3 py-3 text-sm">
                <div><p className="text-xs uppercase text-slate-500">Average</p><p className="text-xl font-bold text-primary">{report.averageGrade.toFixed(2)}%</p></div>
                <div><p className="text-xs uppercase text-slate-500">Attendance</p><p className="text-xl font-bold text-slate-900">{report.attendance.present}/{report.attendance.total}</p></div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Mark</th><th className="px-3 py-2">Grade</th></tr></thead><tbody className="divide-y">{report.subjects.map((subject) => <tr key={subject.name}><td className="px-3 py-2">{subject.name}</td><td className="px-3 py-2">{subject.mark}</td><td className="px-3 py-2">{subject.grade}</td></tr>)}</tbody></table>
              </div>
            </article>
          ))}
          {!reports.length && <p className="xl:col-span-2 rounded-xl border-[3px] border-dashed border-amber-600 bg-amber-50 p-8 text-center text-amber-900">No released reports are available yet.</p>}
        </div>
      )}
    </div>
  );
}
