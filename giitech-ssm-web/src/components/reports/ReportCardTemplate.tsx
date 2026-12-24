import { useMemo } from "react";
import { buildReportCardDocument } from "./reportCardDocument";
import { toReportCardModel, type ReportCardModel } from "./reportCardTypes";

export type { ReportCardModel, ReportCardSubject } from "./reportCardTypes";

export default function ReportCardTemplate({ report }: { report: ReportCardModel }) {
  const normalizedReport = useMemo(() => toReportCardModel(report), [report]);
  const document = useMemo(
    () => buildReportCardDocument([normalizedReport], `${normalizedReport.studentName} - Report Card`, "html, body { width: 100%; min-width: 0; min-height: 1123px; margin: 0; padding: 0; background: #fff; } .report-card { width: 100%; max-width: 100%; min-width: 0; min-height: 1123px; padding: 19px 8px; page-break-after: auto; } @media print { body { padding-inline: 2px; } .report-card { width: calc(100% - 4px); margin-inline: auto; } }"),
    [normalizedReport],
  );

  return (
    <section className="report-card-preview surface overflow-x-auto border border-slate-200 bg-slate-100 shadow-sm">
      <iframe
        title={`${normalizedReport.studentName} report card`}
        srcDoc={document}
        className="mx-auto block h-[1123px] w-[794px] border-0 bg-white"
      />
    </section>
  );
}
