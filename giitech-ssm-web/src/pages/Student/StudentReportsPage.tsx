import { useEffect, useState } from "react";
import { Download, FileText, Printer } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { LoadingState } from "../../components/LoadingState";
import ReportCardTemplate from "../../components/reports/ReportCardTemplate";
import { exportReportCardsWithIndividualLayout, printReportCardsWithIndividualLayout } from "../../components/reports/reportCardDocument";
import { toReportCardModel } from "../../components/reports/reportCardTypes";
import { fetchStudentProfileByUserId } from "../../services/AcademicRecordService";
import { fetchPublishedReportsByStudentIds, type PublishedStudentReport } from "../../services/ReportPublicationService";

type PortalReport = PublishedStudentReport & {
  strengths?: string;
  weaknesses?: string;
  interventions?: string;
};

export default function StudentReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<PortalReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<PortalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingReportId, setDownloadingReportId] = useState("");

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const student = await fetchStudentProfileByUserId(user.uid);
        const studentId = String(student?.studentId || "").trim();
        if (!studentId) {
          setReports([]);
          return;
        }
        const released = await fetchPublishedReportsByStudentIds([studentId]);
        const studentReports = released.filter((report) => String(report.studentId) === studentId) as PortalReport[];
        setReports(studentReports);
        setSelectedReport(studentReports[0] || null);
      } catch (loadError) {
        console.error(loadError);
        setError(loadError instanceof Error ? loadError.message : "Unable to load released reports.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const download = async (report: PortalReport) => {
    setDownloadingReportId(report.id);
    setError("");
    try {
      await exportReportCardsWithIndividualLayout(
        [toReportCardModel(report)],
        `${report.studentName.replace(/[^a-z0-9]+/gi, "_")}_${report.term}_Report_Card.pdf`,
      );
    } catch (downloadError) {
      console.error(downloadError);
      setError(downloadError instanceof Error ? downloadError.message : "Unable to open the report card print dialog.");
    } finally {
      setDownloadingReportId("");
    }
  };

  const print = (report: PortalReport) => printReportCardsWithIndividualLayout([toReportCardModel(report)]);

  return (
    <main className="space-y-6">
      <header>
        <p className="eyebrow">Student portal</p>
        <h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight text-dark"><FileText size={24} />My report cards</h1>
        <p className="mt-2 text-sm text-slate-500">View the same released report card prepared by the school.</p>
      </header>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? <LoadingState label="Loading reports..." /> : reports.length ? (
        <>
          <section className="surface overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-sm font-bold text-slate-800">Released report cards</p>
              <p className="mt-1 text-xs text-slate-500">{reports.length} report{reports.length === 1 ? "" : "s"} available.</p>
            </div>
            <div className="divide-y divide-slate-100">
              {reports.map((report) => (
                <div key={report.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <h2 className="font-black text-dark">{report.term} · {report.academicYear}</h2>
                    <p className="mt-1 text-sm text-slate-500">{report.className || "Not assigned"} · {report.subjects?.length || 0} subjects · Average {Number(report.averageGrade || 0).toFixed(2)}%</p>
                  </div>
                  <button onClick={() => setSelectedReport(report)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white"><FileText size={16} />View report</button>
                </div>
              ))}
            </div>
          </section>

          {selectedReport && (
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-black text-dark">{selectedReport.term} · {selectedReport.academicYear}</h2>
                <div className="flex gap-2">
                  <button disabled={downloadingReportId === selectedReport.id} onClick={() => void download(selectedReport)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"><Download size={16} />{downloadingReportId === selectedReport.id ? "Preparing PDF..." : "Download PDF"}</button>
                  <button onClick={() => print(selectedReport)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white"><Printer size={16} />Print</button>
                </div>
              </div>
              <ReportCardTemplate report={toReportCardModel(selectedReport)} />
            </section>
          )}
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No released reports are available yet.</p>
      )}
    </main>
  );
}
