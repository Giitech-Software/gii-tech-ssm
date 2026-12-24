import { formatUiDate } from "../../utils/dateFormatting";
import type { ReportCardModel } from "./reportCardTypes";

export const educationLabel = (value?: string) => ({
  preschool: "Preschool",
  lower_primary: "Lower Primary",
  upper_primary: "Upper Primary",
  jhs: "JHS",
  primary_jhs: "Primary / JHS",
  shs: "SHS",
  shts: "Senior High Technical (SHTS)",
  nvt: "NVTI / Vocational",
} as Record<string, string>)[value || ""] || "SHS";

export const isShsReport = (data: Partial<ReportCardModel>) =>
  ["shs", "shts", "nvt"].includes(String(data?.educationLevel || "").toLowerCase());

export const totalMarks = (data: Partial<ReportCardModel>) => {
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const obtained = subjects.reduce(
    (sum, subject) => sum + Number(subject.finalScore ?? subject.mark ?? 0),
    0,
  );
  return `${obtained.toFixed(2)} / ${(subjects.length * 100).toFixed(2)}`;
};

export const gradingGuide = (data: Partial<ReportCardModel>) =>
  (data.gradingBands || [])
    .map((band) => `${band.grade}: ${band.min}-${band.max} (${band.label})`)
    .join("  |  ");

export const escapePrintHtml = (value: unknown, fallback = "") => {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value ?? fallback).replace(/[&<>"']/g, (character) => entities[character]);
};

export const reportCardPrintStyles = `
  @page { size: A4 portrait; margin: 5mm 3mm; }
  * { box-sizing: border-box; }
  @media print { body { padding-inline: 2px; } .report-card { width: calc(100% - 4px); margin-inline: auto; } }
  body { font-family: Arial, sans-serif; width: 100%; max-width: 100%; min-width: 0; margin: 0; color: #102a72; font-size: 11.5px; overflow-x: visible; }
  h1 { margin: 1px 0; color: #0b3b9e; font-size: 21px; }
  .report-card { width: 100%; max-width: 100%; min-width: 0; page-break-after: always; }
  .brand { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 2px solid #f5b400; border-top: 6px solid #0b3b9e; border-bottom: 4px solid #f5b400; border-radius: 10px; background: linear-gradient(135deg,#e0f2fe 0%,#ffffff 52%,#fff7d6 100%); padding: 7px 10px; margin-bottom: 7px; }
  .brand > div { flex: 1; min-width: 0; }
  .brand-logo { flex: 0 0 52px !important; }
  .brand img { width: 52px; height: 52px; object-fit: contain; }
  .brand .student-photo { width: 52px; height: 52px; min-width: 52px; max-width: 52px; aspect-ratio: 1 / 1; border-radius: 7px; object-fit: cover; border: 2px solid #0b3b9e; }
  .student-photo-placeholder { width: 52px; min-width: 52px; max-width: 52px; height: 52px; min-height: 52px; max-height: 52px; aspect-ratio: 1 / 1; flex: 0 0 52px; display: flex; align-items: center; justify-content: center; padding: 4px; border: 2px dashed #168df5; border-radius: 7px; background: #fff; color: #16439c; font-size: 8px; font-weight: 700; text-align: center; text-transform: uppercase; }
  .brand p, .brand span, .brand small { margin: 0; color: #16439c; font-size: 11px; }
  .brand p { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; margin-bottom: 8px; padding: 4px 7px; border: 1px solid #168df5; border-radius: 7px; background: #e5f4ff; color: #102a72; }
  .meta p { min-width: 0; margin: 0; padding: 2px 8px; line-height: 1.25; border-right: 1px solid #8fc8f5; white-space: normal; overflow-wrap: anywhere; }
  .meta p:last-child { border-right: 0; }
  table { width: 100%; max-width: 100%; min-width: 0; table-layout: fixed; border-collapse: collapse; margin-bottom: 8px; page-break-inside: auto; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; page-break-after: auto; }
  th, td { border: 1px solid #ccc; padding: 4px 5px; text-align: left; overflow-wrap: anywhere; font-size: 13px; line-height: 1.2; font-weight: 600; }
  th:nth-child(1) { width: 24%; } th:nth-child(2), th:nth-child(3), th:nth-child(4) { width: 11%; } th:nth-child(5) { width: 10%; } th:nth-child(6) { width: 33%; }
  .subject-table th, th { background-color: #0b3b9e; color: #fff; border-color: #168df5; text-transform: uppercase; letter-spacing: .03em; font-size: 13.5px; font-weight: 800; }
  .subject-table td, td { border-color: #9ccdf7; }
  .metrics { display: flex; gap: 5px; margin: 6px 0; }
  .metric { min-width: 0; flex: 1; padding: 4px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; }
  .metric:nth-child(2) { border-color: #f5b400; background: #fff7d6; }
  .metric:nth-child(3) { border-color: #12a979; background: #e7fff5; }
  .metric strong { display: block; font-size: 9.5px; text-transform: uppercase; }
  .metric span { display: block; margin-top: 1px; font-size: 15px; font-weight: 700; }
  .progress { margin-top: 6px; padding: 6px 8px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; }
  .progress h3 { margin: 0 0 3px; color: #0b3b9e; font-size: 14px; }
  .progress p { margin: 2px 0; }
  .summary { font-size: 11.5px; }
  .position-row > p, .remarks-row > p { min-width: 0; overflow-wrap: anywhere; }
  .grading-guide { margin-top: 7px; padding: 6px 8px; border-top: 1px solid #94a3b8; color: #475569; font-size: 11px; line-height: 1.4; }
  .grading-guide strong { color: #102a72; }
  .footer { text-align: center; margin-top: 8px; padding: 5px; border-top: 3px solid #f5b400; background: #0b3b9e; color: #fff; font-size: 10px; }
  .footer strong { font-size: 12px; font-style: italic; }
  .section-label { display: block; margin-top: 2px; font-weight: 700; }
  .contact-line { display: block; margin-top: 2px; }
  .signature-row { display: flex; gap: 50px; margin-top: 18px; align-items: stretch; }
  .signature-block { width: 200px; min-height: 58px; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; font-size: 12.5px; }
  .signature-line { border-top: 1px solid #64748b; padding-top: 3px; }
`;

export const buildReportCardPrintSection = (data: ReportCardModel) => {
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const subjectsRows = subjects.map((subject) => `
    <tr>
      <td>${escapePrintHtml(subject.name, "-")}</td>
      <td>${escapePrintHtml(subject.classScore, "-")}</td>
      <td>${escapePrintHtml(subject.examScore ?? subject.mark, "-")}</td>
      <td>${escapePrintHtml(subject.finalScore ?? subject.mark, "-")}</td>
      <td>${escapePrintHtml(subject.grade, "-")}</td>
      <td>${escapePrintHtml(subject.remark, "-")}</td>
    </tr>`).join("");
  const schoolContact = [data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · ");
  const classPosition = data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked";
  const streamPosition = data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "Not ranked";
  const overallPosition = data.positions?.overall ? `${data.positions.overall.position}/${data.positions.overall.total}` : "Not ranked";
  const departmentName = data.departmentName || "Not applicable";
  const logo = data.schoolLogoUrl ? `<img src="${escapePrintHtml(data.schoolLogoUrl)}" alt="School logo" />` : "";
  const photo = data.studentPhotoUrl
    ? `<img class="student-photo" src="${escapePrintHtml(data.studentPhotoUrl)}" alt="Student photo" />`
    : `<div class="student-photo-placeholder">&#10005;<br/>Photo not available</div>`;
  const authorizedSignature = data.schoolSignatureUrl
    ? `<img src="${escapePrintHtml(data.schoolSignatureUrl)}" alt="Authorized signature" style="max-width:180px;max-height:55px;object-fit:contain;margin:0 auto 4px" />`
    : "";

  return `<section class="report-card">
    <div class="brand"><div class="brand-logo">${logo}</div><div><p>${escapePrintHtml(data.schoolName, "School")}</p><h1>Student Report Card</h1><span class="section-label">${escapePrintHtml(educationLabel(data.educationLevel))}</span><small class="contact-line">${escapePrintHtml(schoolContact)}</small></div>${photo}</div>
    <div class="meta">
      <p><strong>Name:</strong> ${escapePrintHtml(data.studentName, "N/A")}</p>
      <p><strong>Student ID:</strong> ${escapePrintHtml(data.studentId, "N/A")}</p>
      <p><strong>Class:</strong> ${escapePrintHtml(data.className, "N/A")} &nbsp; <strong>Stream:</strong> ${escapePrintHtml(data.streamName, "N/A")} &nbsp; <strong>Department:</strong> ${escapePrintHtml(departmentName)}</p>
      <p><strong>${escapePrintHtml(data.termName || data.term, "N/A")}</strong></p>
      <p><strong>Academic Year:</strong> ${escapePrintHtml(data.academicYear, "N/A")}</p>
    </div>
    <table><thead><tr><th>Subject</th><th>Class</th><th>Exam</th><th>Final</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${subjectsRows || `<tr><td colspan="6">No subject results recorded for this report period.</td></tr>`}</tbody></table>
    <div class="grading-guide"><strong>Grading guide:</strong> ${escapePrintHtml(gradingGuide(data) || "Configured grading scale")} <span>(${escapePrintHtml(data.classScoreWeight, "40")}% class / ${escapePrintHtml(data.examScoreWeight, "60")}% exam)</span></div>
    <div class="metrics"><div class="metric"><strong>Average</strong><span>${Number(data.average ?? data.averageGrade ?? 0).toFixed(2)}%</span></div><div class="metric"><strong>Total marks</strong><span>${escapePrintHtml(totalMarks(data))}</span></div><div class="metric"><strong>Attendance</strong><span>${escapePrintHtml(data.attendance?.present, "0")}/${escapePrintHtml(data.attendance?.total, "0")}</span></div></div>
    <div class="summary">
      <div class="position-row" style="display:flex;gap:8px;margin:4px 0 8px"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px;background:#eff6ff"><strong>Class position:</strong><br/>${escapePrintHtml(classPosition)}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #f5b400;border-radius:6px;background:#fff7d6"><strong>Stream position:</strong><br/>${escapePrintHtml(streamPosition)}</p>${isShsReport(data) ? `<p style="flex:1;margin:0;padding:6px;border:1px solid #12a979;border-radius:6px;background:#e7fff5"><strong>Overall position:</strong><br/>${escapePrintHtml(overallPosition)}</p>` : ""}</div>
      <div class="progress"><h3>Learner progress record</h3><p><strong>Strengths:</strong> ${escapePrintHtml(data.strengths || data.interests, "Not provided")}</p><p><strong>Learning needs:</strong> ${escapePrintHtml(data.weaknesses, "Not provided")}</p><p><strong>Intervention approach:</strong> ${escapePrintHtml(data.interventions, "Not provided")}</p><p><strong>Next steps:</strong> ${escapePrintHtml(data.nextSteps, "Not provided")}</p></div>
      <div class="remarks-row" style="display:flex;gap:8px;margin-top:14px;align-items:stretch"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Conduct:</strong> ${escapePrintHtml(data.conductRemark, "-")}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Attendance remark:</strong> ${escapePrintHtml(data.attendanceRemark, "-")}</p></div>
      <div class="signature-row"><div class="signature-block"><div class="signature-line"><strong>${escapePrintHtml(data.classTeacherName, "Not Assigned")}</strong><br/>Class Teacher</div></div><div class="signature-block">${authorizedSignature}<div class="signature-line"><strong>${escapePrintHtml(data.schoolHeadName, "Authorized School Official")}</strong><br/>${escapePrintHtml(data.schoolHeadTitle, "Head of School")}</div></div></div>
    </div>
    <div class="footer"><p>${data.schoolMotto ? `<strong>${escapePrintHtml(data.schoolMotto)}</strong><br/>` : ""}Generated on ${escapePrintHtml(formatUiDate(new Date()))}</p></div>
  </section>`;
};

export const buildReportCardDocument = (reports: ReportCardModel[], title: string, additionalStyles = "") =>
  `<html><head><title>${escapePrintHtml(title)}</title><style>${reportCardPrintStyles}${additionalStyles}</style></head><body>${reports.map(buildReportCardPrintSection).join("")}</body></html>`;

export const waitForReportImages = (document: Document) => new Promise<void>((resolve) => {
  const images = Array.from(document.images);
  if (!images.length) return resolve();
  let remaining = images.length;
  let settled = false;
  const finish = () => {
    remaining -= 1;
    if (remaining <= 0 && !settled) {
      settled = true;
      resolve();
    }
  };
  images.forEach((image) => {
    if (image.complete) finish();
    else {
      image.addEventListener("load", finish, { once: true });
      image.addEventListener("error", finish, { once: true });
    }
  });
  window.setTimeout(() => {
    if (!settled) {
      settled = true;
      resolve();
    }
  }, 3000);
});

export const printReportCardsWithIndividualLayout = async (reports: ReportCardModel[]) => {
  if (!reports.length) return false;
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup blocked. Please allow popups for this site.");
    return false;
  }
  const title = reports.length === 1 ? `${reports[0]?.studentName || "Student"} - Report Card` : "Student Report Cards";
  const groupPreviewStyles = reports.length > 1
    ? `@media screen { .report-card + .report-card { margin-top: 28px; padding-top: 28px; border-top: 3px solid #cbd5e1; } }`
    : "";
  printWindow.document.write(buildReportCardDocument(reports, title, groupPreviewStyles));
  printWindow.document.close();
  printWindow.focus();
  await waitForReportImages(printWindow.document);
  window.setTimeout(() => printWindow.print(), 100);
  return true;
};

export const exportReportCardsWithIndividualLayout = async (reports: ReportCardModel[], filename: string) => {
  void filename;
  return printReportCardsWithIndividualLayout(reports);
};
