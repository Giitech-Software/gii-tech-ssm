import ReportCardTemplate from "./reports/ReportCardTemplate";
import type { PublishedStudentReport } from "../services/ReportPublicationService";

export default function PublishedReportCard({ report }: { report: PublishedStudentReport }) {
  return <ReportCardTemplate report={report} />;
}
