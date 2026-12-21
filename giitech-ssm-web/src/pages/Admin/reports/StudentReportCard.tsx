import React, { useState, useEffect } from "react";
import { Download, Mail, MessageCircle, Printer } from "lucide-react";
import { fetchStudents } from "../../../services/StudentService";
import { fetchReportCardData } from "../../../services/ReportCardService";
import { fetchAcademicOptions, matchesAcademicOption } from "../../../services/DirectoryService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";
import { formatUiDate } from "../../../utils/dateFormatting";

const currentAcademicYear = () => {
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
};

const educationLabel = (value?: string) => ({ preschool: "Preschool", lower_primary: "Lower Primary", upper_primary: "Upper Primary", jhs: "JHS", primary_jhs: "Primary / JHS", shs: "SHS", shts: "Senior High Technical (SHTS)", nvt: "NVTI / Vocational" } as Record<string, string>)[value || ""] || "SHS";
const isShsReport = (data: any) => ["shs", "shts", "nvt"].includes(String(data?.educationLevel || "").toLowerCase());
const totalMarks = (data: any) => {
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const obtained = subjects.reduce((sum: number, subject: any) => sum + Number(subject.finalScore ?? subject.mark ?? 0), 0);
  return `${obtained.toFixed(2)} / ${(subjects.length * 100).toFixed(2)}`;
};
const gradingGuide = (data: any) => (data.gradingBands || []).map((band: any) => `${band.grade}: ${band.min}-${band.max} (${band.label})`).join("  |  ");

const escapePrintHtml = (value: unknown, fallback = "") => {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? fallback).replace(/[&<>"']/g, (character) => entities[character]);
};

const reportCardPrintStyles = `
  @page { size: A4 portrait; margin: 5mm 4mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, sans-serif; width: 100%; margin: 0; color: #102a72; font-size: 10.5px; border-top: 4px solid #0b3b9e; }
  h1 { margin: 1px 0; color: #0b3b9e; font-size: 21px; }
  .report-card { page-break-after: always; }
  .brand { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 2px solid #f5b400; border-top: 6px solid #0b3b9e; border-bottom: 4px solid #f5b400; border-radius: 10px; background: linear-gradient(135deg,#e0f2fe 0%,#ffffff 52%,#fff7d6 100%); padding: 7px 10px; margin-bottom: 7px; }
  .brand > div { flex: 1; }
  .brand-logo { flex: 0 0 52px !important; }
  .brand img { width: 52px; height: 52px; object-fit: contain; }
  .brand .student-photo { width: 52px; height: 52px; min-width: 52px; max-width: 52px; aspect-ratio: 1 / 1; border-radius: 7px; object-fit: cover; border: 2px solid #0b3b9e; }
  .student-photo-placeholder { width: 52px; min-width: 52px; max-width: 52px; height: 52px; min-height: 52px; max-height: 52px; aspect-ratio: 1 / 1; flex: 0 0 52px; display: flex; align-items: center; justify-content: center; padding: 4px; border: 2px dashed #168df5; border-radius: 7px; background: #fff; color: #16439c; font-size: 8px; font-weight: 700; text-align: center; text-transform: uppercase; }
  .brand p, .brand span, .brand small { margin: 0; color: #16439c; font-size: 10px; }
  .brand p { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; margin-bottom: 8px; padding: 4px 7px; border: 1px solid #168df5; border-radius: 7px; background: #e5f4ff; color: #102a72; }
  .meta p { margin: 0; padding: 2px 8px; line-height: 1.25; border-right: 1px solid #8fc8f5; white-space: nowrap; }
  .meta p:last-child { border-right: 0; }
  table { width: 100%; table-layout: fixed; border-collapse: collapse; margin-bottom: 8px; page-break-inside: auto; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; page-break-after: auto; }
  th, td { border: 1px solid #ccc; padding: 3.5px 4px; text-align: left; overflow-wrap: anywhere; }
  th:nth-child(1) { width: 24%; } th:nth-child(2), th:nth-child(3), th:nth-child(4) { width: 11%; } th:nth-child(5) { width: 10%; } th:nth-child(6) { width: 33%; }
  .subject-table th, th { background-color: #0b3b9e; color: #fff; border-color: #168df5; text-transform: uppercase; letter-spacing: .03em; }
  .subject-table td, td { border-color: #9ccdf7; }
  .metrics { display: flex; gap: 5px; margin: 6px 0; }
  .metric { flex: 1; padding: 4px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; }
  .metric:nth-child(2) { border-color: #f5b400; background: #fff7d6; }
  .metric:nth-child(3) { border-color: #12a979; background: #e7fff5; }
  .metric strong { display: block; font-size: 8.5px; text-transform: uppercase; }
  .metric span { display: block; margin-top: 1px; font-size: 13px; font-weight: 700; }
  .progress { margin-top: 6px; padding: 6px 8px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; }
  .progress h3 { margin: 0 0 3px; color: #0b3b9e; font-size: 12px; }
  .progress p { margin: 2px 0; }
  .summary { font-size: 10.5px; }
  .grading-guide { margin-top: 7px; padding: 6px 8px; border-top: 1px solid #94a3b8; color: #475569; font-size: 10px; line-height: 1.4; }
  .grading-guide strong { color: #102a72; }
  .footer { text-align: center; margin-top: 8px; padding: 5px; border-top: 3px solid #f5b400; background: #0b3b9e; color: #fff; font-size: 9px; }
  .footer strong { font-size: 11px; font-style: italic; }
  .section-label { display: block; margin-top: 2px; font-weight: 700; }
  .contact-line { display: block; margin-top: 2px; }
  .signature-row { display: flex; gap: 50px; margin-top: 10px; align-items: stretch; }
  .signature-block { width: 200px; min-height: 48px; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; }
  .signature-line { border-top: 1px solid #64748b; padding-top: 3px; }
`;

const buildReportCardPrintSection = (data: any) => {
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const subjectsRows = subjects.map((subject: any) => `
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
      <p><strong>Class:</strong> ${escapePrintHtml(data.className, "N/A")} &nbsp; <strong>Stream:</strong> ${escapePrintHtml(data.streamName, "N/A")} &nbsp; <strong>Department:</strong> ${escapePrintHtml(isShsReport(data) ? data.departmentName : "Not applicable", "N/A")}</p>
      <p><strong>${escapePrintHtml(data.termName, "N/A")}</strong></p>
      <p><strong>Academic Year:</strong> ${escapePrintHtml(data.academicYear, "N/A")}</p>
    </div>
    <table><thead><tr><th>Subject</th><th>Class</th><th>Exam</th><th>Final</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${subjectsRows}</tbody></table>
    <div class="grading-guide"><strong>Grading guide:</strong> ${escapePrintHtml(gradingGuide(data) || "Configured grading scale")} <span>(${escapePrintHtml(data.classScoreWeight, "40")}% class / ${escapePrintHtml(data.examScoreWeight, "60")}% exam)</span></div>
    <div class="metrics"><div class="metric"><strong>Average</strong><span>${Number(data.average ?? 0).toFixed(2)}%</span></div><div class="metric"><strong>Total marks</strong><span>${escapePrintHtml(totalMarks(data))}</span></div><div class="metric"><strong>Attendance</strong><span>${escapePrintHtml(data.attendance?.present, "0")}/${escapePrintHtml(data.attendance?.total, "0")}</span></div></div>
    <div class="summary">
      <div class="position-row" style="display:flex;gap:8px;margin:4px 0 8px"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px;background:#eff6ff"><strong>Class position:</strong><br/>${escapePrintHtml(classPosition)}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #f5b400;border-radius:6px;background:#fff7d6"><strong>Stream position:</strong><br/>${escapePrintHtml(streamPosition)}</p>${isShsReport(data) ? `<p style="flex:1;margin:0;padding:6px;border:1px solid #12a979;border-radius:6px;background:#e7fff5"><strong>Overall position:</strong><br/>${escapePrintHtml(overallPosition)}</p>` : ""}</div>
      <div class="progress"><h3>Learner progress record</h3><p><strong>Strengths:</strong> ${escapePrintHtml(data.strengths || data.interests, "Not provided")}</p><p><strong>Learning needs:</strong> ${escapePrintHtml(data.weaknesses, "Not provided")}</p><p><strong>Intervention approach:</strong> ${escapePrintHtml(data.interventions, "Not provided")}</p><p><strong>Next steps:</strong> ${escapePrintHtml(data.nextSteps, "Not provided")}</p></div>
      <div style="display:flex;gap:8px;margin-top:14px;align-items:stretch"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Conduct:</strong> ${escapePrintHtml(data.conductRemark, "-")}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Attendance remark:</strong> ${escapePrintHtml(data.attendanceRemark, "-")}</p></div>
      <div class="signature-row"><div class="signature-block"><div class="signature-line"><strong>${escapePrintHtml(data.classTeacherName, "Not Assigned")}</strong><br/>Class Teacher</div></div><div class="signature-block">${authorizedSignature}<div class="signature-line"><strong>${escapePrintHtml(data.schoolHeadName, "Authorized School Official")}</strong><br/>${escapePrintHtml(data.schoolHeadTitle, "Head of School")}</div></div></div>
    </div>
    <div class="footer"><p>${data.schoolMotto ? `<strong>${escapePrintHtml(data.schoolMotto)}</strong><br/>` : ""}Generated on ${escapePrintHtml(formatUiDate(new Date()))}</p></div>
  </section>`;
};

const imageUrlToDataUrl = async (url: unknown) => {
  const source = String(url || "");
  if (!source || source.startsWith("data:")) return source;
  try {
    const response = await fetch(source, { mode: "cors" });
    if (!response.ok) return source;
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || source));
      reader.onerror = () => resolve(source);
      reader.readAsDataURL(blob);
    });
  } catch {
    return source;
  }
};

const prepareReportForExport = async (report: any) => {
  const [schoolLogoUrl, studentPhotoUrl, schoolSignatureUrl] = await Promise.all([
    imageUrlToDataUrl(report.schoolLogoUrl),
    imageUrlToDataUrl(report.studentPhotoUrl),
    imageUrlToDataUrl(report.schoolSignatureUrl),
  ]);
  return { ...report, schoolLogoUrl, studentPhotoUrl, schoolSignatureUrl };
};

const buildReportCardDocument = (reports: any[], title: string, additionalStyles = "") =>
  `<html><head><title>${escapePrintHtml(title)}</title><style>${reportCardPrintStyles}${additionalStyles}</style></head><body>${reports.map(buildReportCardPrintSection).join("")}</body></html>`;

const printReportCardsWithIndividualLayout = (reports: any[]) => {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup blocked. Please allow popups for this site.");
    return false;
  }
  const title = reports.length === 1 ? `${reports[0]?.studentName || "Student"} - Report Card` : "Student Report Cards";
  printWindow.document.write(buildReportCardDocument(reports, title));
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 300);
  return true;
};

const exportReportCardsWithIndividualLayout = async (reports: any[], filename: string) => {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "794px";
  iframe.style.height = "1123px";
  iframe.style.border = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  try {
    const exportReports = await Promise.all(reports.map(prepareReportForExport));
    const title = exportReports.length === 1 ? `${exportReports[0]?.studentName || "Student"} - Report Card` : "Student Report Cards";
    const exportStyles = `html, body { width: 794px; min-height: 1123px; margin: 0; padding: 0; background: #fff; } body { padding: 19px 15px; border-top: 4px solid #0b3b9e; } .report-card { width: 764px; min-height: 1085px; border-top: 0; }`;
    const html = buildReportCardDocument(exportReports, title, exportStyles);
    const frameDocument = iframe.contentDocument;
    if (!frameDocument) throw new Error("Unable to create the report export document.");
    frameDocument.open();
    frameDocument.write(html);
    frameDocument.close();

    await new Promise<void>((resolve) => {
      const images = Array.from(frameDocument.images);
      if (!images.length) return resolve();
      let remaining = images.length;
      const done = () => { remaining -= 1; if (remaining <= 0) resolve(); };
      images.forEach((image) => {
        if (image.complete) done();
        else {
          image.addEventListener("load", done, { once: true });
          image.addEventListener("error", done, { once: true });
        }
      });
    });
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    const sections = Array.from(frameDocument.querySelectorAll<HTMLElement>(".report-card"));
    if (!sections.length) throw new Error("No report cards were available for export.");
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    for (const [index, section] of sections.entries()) {
      if (index) doc.addPage();
      const canvas = await html2canvas(section, { backgroundColor: "#ffffff", scale: 2, useCORS: true, logging: false, width: section.scrollWidth, height: section.scrollHeight, windowWidth: section.scrollWidth });
      const imageData = canvas.toDataURL("image/jpeg", 0.96);
      const scale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
      const imageWidth = canvas.width * scale;
      const imageHeight = canvas.height * scale;
      doc.addImage(imageData, "JPEG", (pageWidth - imageWidth) / 2, (pageHeight - imageHeight) / 2, imageWidth, imageHeight, undefined, "FAST");
    }
    doc.save(filename);
  } finally {
    iframe.remove();
  }
};

/* const renderProfessionalReportPage = (doc: jsPDF, data: any) => {
  doc.setFillColor(255, 247, 214); doc.rect(0, 0, 210, 31, "F");
  doc.setFillColor(11, 59, 158); doc.rect(0, 0, 210, 5, "F");
  doc.setTextColor(11, 59, 158); doc.setFontSize(16); doc.setFont("helvetica", "bold");
  if (data.schoolLogoUrl) { try { doc.addImage(data.schoolLogoUrl, "PNG", 14, 7, 24, 20); } catch {} }
  doc.setDrawColor(22, 141, 245); doc.setLineWidth(0.7);
  if (data.studentPhotoUrl) { try { const photoUrl = String(data.studentPhotoUrl); const photoFormat = /(?:data:image\/png|\.png(?:$|\?))/i.test(photoUrl) ? "PNG" : /(?:data:image\/webp|\.webp(?:$|\?))/i.test(photoUrl) ? "WEBP" : "JPEG"; doc.addImage(photoUrl, photoFormat, 172, 4, 24, 24); doc.roundedRect(172, 4, 24, 24, 2, 2); } catch { doc.roundedRect(172, 4, 24, 24, 2, 2); doc.line(174, 6, 194, 26); doc.line(194, 6, 174, 26); doc.setFontSize(5); doc.setTextColor(22, 67, 148); doc.text("PHOTO NOT AVAILABLE", 184, 17, { align: "center" }); } } else { doc.roundedRect(172, 4, 24, 24, 2, 2); doc.line(174, 6, 194, 26); doc.line(194, 6, 174, 26); doc.setFontSize(5); doc.setTextColor(22, 67, 148); doc.text("PHOTO NOT AVAILABLE", 184, 17, { align: "center" }); }
  doc.text(data.schoolName || "School", 42, 12); doc.setFontSize(15); doc.text("Student Report Card", 42, 23);
  doc.setTextColor(16, 42, 114); doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text([data.schoolAddress, data.schoolPhone, data.schoolContactEmail].filter(Boolean).join(" · ") || data.schoolCode || "", 42, 41);
  doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, 45, 182, 23, 3, 3, "FD");
  doc.setFontSize(13); doc.text(`Name: ${data.studentName || "N/A"}`, 18, 53); doc.text(`Student ID: ${data.studentId || "N/A"}`, 18, 61); doc.text(`Class: ${data.className || "N/A"}`, 112, 53); doc.text(`Stream: ${data.streamName || "N/A"}`, 112, 61); doc.text(`${data.termName || "N/A"} · ${data.academicYear || "N/A"}`, 18, 67);
  if (Array.isArray(data.subjects) && data.subjects.length > 0) autoTable(doc, { startY: 75, margin: { left: 14, right: 14 }, tableWidth: "auto", styles: { fontSize: 7, cellPadding: 1.5, overflow: "linebreak", minCellHeight: 4 }, headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold" }, alternateRowStyles: { fillColor: [248, 250, 252] }, head: [["Subject", "Class", "Exam", "Final", "Grade", "Remark"]], body: data.subjects.map((s: any) => [s.name || "-", s.classScore?.toString() ?? "-", s.examScore?.toString() ?? s.mark?.toString() ?? "-", s.finalScore?.toString() ?? s.mark?.toString() ?? "-", s.grade || "-", s.remark || "-"]) }); else doc.text("No subjects found.", 14, 76);
  const yPos = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : 70;
  doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(255, 247, 214); doc.setDrawColor(245, 180, 0); doc.roundedRect(60, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(231, 255, 245); doc.setDrawColor(18, 169, 121); doc.roundedRect(106, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(255, 241, 242); doc.setDrawColor(239, 68, 68); doc.roundedRect(152, yPos - 5, 44, 16, 2, 2, "FD"); doc.setTextColor(16, 42, 114); doc.setFontSize(8);
  doc.text("AVERAGE", 17, yPos); doc.text(`${Number(data.average ?? 0).toFixed(2)}%`, 17, yPos + 7); doc.text("TOTAL MARKS", 63, yPos); doc.text(totalMarks(data), 63, yPos + 7); doc.text("ATTENDANCE", 109, yPos); doc.text(`${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}`, 109, yPos + 7); doc.text("CLASS POSITION", 155, yPos); doc.text(data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked", 155, yPos + 7);
  const classPosition = data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked"; const streamPosition = data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "Not ranked"; const overallPosition = data.positions?.overall ? `${data.positions.overall.position}/${data.positions.overall.total}` : "Not ranked";
  doc.setFillColor(239, 246, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos + 13, 58, 15, 2, 2, "FD"); doc.setFillColor(255, 247, 214); doc.setDrawColor(245, 180, 0); doc.roundedRect(76, yPos + 13, 58, 15, 2, 2, "FD"); doc.setFillColor(231, 255, 245); doc.setDrawColor(18, 169, 121); doc.roundedRect(138, yPos + 13, 58, 15, 2, 2, "FD"); doc.setTextColor(16, 42, 114); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text("CLASS POSITION", 18, yPos + 19); doc.text("STREAM POSITION", 80, yPos + 19); if (isShsReport(data)) doc.text("OVERALL POSITION", 142, yPos + 19); doc.setFont("helvetica", "normal"); doc.text(classPosition, 18, yPos + 25); doc.text(streamPosition, 80, yPos + 25); if (isShsReport(data)) doc.text(overallPosition, 142, yPos + 25);
  doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos + 31, 182, 33, 2, 2, "FD"); doc.setTextColor(11, 59, 158); doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.text("LEARNER PROGRESS HANDOFF", 18, yPos + 38); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(16, 42, 114); doc.text(`Strengths: ${data.strengths || data.interests || "Not provided"}`, 18, yPos + 45); doc.text(`Learning needs: ${data.weaknesses || "Not provided"}`, 18, yPos + 51); doc.text(`Intervention: ${data.interventions || "Not provided"}`, 18, yPos + 57); doc.text(`Next steps: ${data.nextSteps || "Not provided"}`, 105, yPos + 45);
  doc.setFontSize(9); doc.text(`Conduct: ${data.conductRemark || "N/A"}`, 14, yPos + 75); doc.text(`Attendance remark: ${data.attendanceRemark || "N/A"}`, 105, yPos + 75); if (data.schoolSignatureUrl) { try { const signatureFormat = data.schoolSignatureContentType === "image/jpeg" || data.schoolSignatureContentType === "image/jpg" ? "JPEG" : "PNG"; doc.addImage(data.schoolSignatureUrl, signatureFormat, 145, yPos + 85, 42, 18); } catch {} }
  doc.setFontSize(9); doc.line(14, yPos + 86, 82, yPos + 86); doc.text(data.classTeacherName || "Not Assigned", 14, yPos + 91); doc.text("Class Teacher", 14, yPos + 97); doc.line(128, yPos + 86, 197, yPos + 86); doc.text(data.schoolHeadName || "Authorized School Official", 128, yPos + 91); doc.text(data.schoolHeadTitle || "Head of School", 128, yPos + 97); doc.setFontSize(7); doc.setTextColor(71, 85, 105); doc.text(`Grading guide (${data.classScoreWeight ?? 40}% class / ${data.examScoreWeight ?? 60}% exam): ${gradingGuide(data) || "Configured grading scale"}`, 14, doc.internal.pageSize.getHeight() - 18, { maxWidth: 182 }); if (data.schoolMotto) { doc.setFontSize(8); doc.setFont("helvetica", "italic"); doc.text(data.schoolMotto, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: "center" }); }
}; */

const StudentReportCard: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any | null>(null);
  const [academicYear, setAcademicYear] = useState(currentAcademicYear());
  const [term, setTerm] = useState("Term 1");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [studentLoadError, setStudentLoadError] = useState("");
  const [reportScope, setReportScope] = useState<"individual" | "class" | "stream" | "department">("individual");
  const [scopeId, setScopeId] = useState("");
  const [academicOptions, setAcademicOptions] = useState<{ classes: any[]; departments: any[]; streams: any[] }>({ classes: [], departments: [], streams: [] });
  const [filterDepartment, setFilterDepartment] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterStream, setFilterStream] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [studentList, options] = await Promise.all([fetchStudents(), fetchAcademicOptions()]);
        setStudents(studentList);
        setAcademicOptions(options);
      } catch (error) {
        console.error("Error fetching students:", error);
        setStudentLoadError("Unable to load learners. Refresh the page and try again.");
      }
    };
    load();
  }, []);

  const scopedStudents = students.filter((student) => {
    if (reportScope === "individual") return student.studentId === selectedStudent || student.id === selectedStudent;
    if (reportScope === "class") return matchesAcademicOption(student.classId || student.class || student.className, scopeId, academicOptions.classes);
    if (reportScope === "stream") return matchesAcademicOption(student.streamId || student.stream || student.streamName, scopeId, academicOptions.streams);
    return matchesAcademicOption(student.departmentId || student.department, scopeId, academicOptions.departments);
  }).filter((student) => student.status !== "archived");
  const filteredLearners = students.filter((student) => student.status !== "archived")
    .filter((student) => matchesAcademicOption(student.departmentId || student.department, filterDepartment, academicOptions.departments))
    .filter((student) => matchesAcademicOption(student.classId || student.class || student.className, filterClass, academicOptions.classes))
    .filter((student) => matchesAcademicOption(student.streamId || student.stream || student.streamName, filterStream, academicOptions.streams));

  const generateBatchPDF = async () => {
    return handleBatchPrint();
    if (reportScope === "individual") return generatePDF();
    if (!scopeId || !scopedStudents.length) return alert("Select a department, class, or stream with learners first.");
    setLoading(true);
    try {
      const reports = (await Promise.all(scopedStudents.map((student) => fetchReportCardData(student.studentId || student.id, { academicYear, term })))).filter(Boolean) as any[];
      if (!reports.length) return alert("No report data found for the selected group.");
      await exportReportCardsWithIndividualLayout(reports, `${scopeId}-ReportCards-${academicYear}-${term || "all-terms"}.pdf`);
      return;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      reports.forEach((data, index) => {
        if (index) doc.addPage();
        doc.setFillColor(255, 247, 214); doc.rect(0, 0, 210, 31, "F"); doc.setFillColor(11, 59, 158); doc.rect(0, 0, 210, 5, "F"); if (data.schoolLogoUrl) { try { doc.addImage(data.schoolLogoUrl, "PNG", 14, 7, 24, 20); } catch { /* keep batch PDF generation available */ } } doc.setTextColor(11, 59, 158); doc.setFontSize(16); doc.setFont("helvetica", "bold"); doc.text(data.schoolName || "School", 42, 18); doc.setFontSize(14); doc.text("Student Report Card", 42, 27); doc.setTextColor(16, 42, 114);
        doc.setFontSize(9); doc.text([data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · "), 42, 41);
        doc.setFontSize(11); doc.text(`Name: ${data.studentName || "N/A"}`, 14, 42); doc.text(`Student ID: ${data.studentId || "N/A"}`, 14, 49); doc.text(`Class: ${data.className || "N/A"}`, 14, 56); doc.text(`${data.termName || term} · ${data.academicYear || academicYear}`, 14, 63);
        autoTable(doc, { startY: 75, margin: { left: 14, right: 14 }, styles: { fontSize: 8, cellPadding: 2 }, headStyles: { fillColor: [30, 58, 138], textColor: 255 }, head: [["Subject", "Class", "Exam", "Final", "Grade", "Remark"]], body: (data.subjects || []).map((s: any) => [s.name || "-", s.classScore ?? "-", s.examScore ?? s.mark ?? "-", s.finalScore ?? s.mark ?? "-", s.grade || "-", s.remark || "-"]) });
        const y = ((doc as any).lastAutoTable?.finalY || 70) + 9; doc.setFontSize(9); doc.text(`Average: ${(data.average ?? 0).toFixed(2)}%`, 14, y); doc.text(`Total marks: ${totalMarks(data)}`, 78, y); doc.text(`Attendance: ${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}`, 140, y); const classPosition = data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked"; const streamPosition = data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "Not ranked"; const overallPosition = data.positions?.overall ? `${data.positions.overall.position}/${data.positions.overall.total}` : "Not ranked"; doc.setFillColor(239, 246, 255); doc.roundedRect(14, y + 6, 58, 15, 2, 2, "FD"); doc.setFillColor(255, 247, 214); doc.roundedRect(76, y + 6, 58, 15, 2, 2, "FD"); doc.setFillColor(231, 255, 245); doc.roundedRect(138, y + 6, 58, 15, 2, 2, "FD"); doc.setTextColor(16, 42, 114); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text("CLASS POSITION", 18, y + 12); doc.text("STREAM POSITION", 80, y + 12); if (isShsReport(data)) doc.text("OVERALL POSITION", 142, y + 12); doc.setFont("helvetica", "normal"); doc.text(classPosition, 18, y + 18); doc.text(streamPosition, 80, y + 18); if (isShsReport(data)) doc.text(overallPosition, 142, y + 18);
      });
      doc.save(`${scopeId}-ReportCards-${academicYear}-${term || "all-terms"}.pdf`);
    } catch (error) { console.error("Error generating batch PDF:", error); alert("Failed to export the selected reports."); } finally { setLoading(false); }
  };

  const handleBatchPrint = async () => {
    if (reportScope === "individual") return handlePrint();
    if (!scopeId || !scopedStudents.length) return alert("Select a department, class, or stream with learners first.");
    setLoading(true);
    try {
      const reports = (await Promise.all(scopedStudents.map((student) => fetchReportCardData(student.studentId || student.id, { academicYear, term })))).filter(Boolean) as any[];
      if (!reports.length) return alert("No report data found for the selected group.");
      printReportCardsWithIndividualLayout(reports);
      return;
      /*
      const printWindow = window.open("", "_blank"); if (!printWindow) return alert("Popup blocked. Please allow popups for this site.");
      printWindow.document.write(`<html><head><title>Batch report cards</title><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#102a72;background:#fff}section{page-break-after:always;min-height:277mm}.brand{display:flex;align-items:center;gap:14px;padding:12px 14px;border:3px solid #0b3b9e;border-top-width:9px;border-bottom:6px solid #f5b400;border-radius:14px;background:#fff7d6}.brand-logo{width:68px;height:68px;object-fit:contain;flex:0 0 68px}.brand-copy{flex:1}.brand-copy h1{margin:0;color:#0b3b9e;font-size:24px}.brand-copy p{margin:0 0 3px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.brand-copy small{display:block;margin-top:5px;color:#475569;font-size:10px}.student-photo,.student-photo-placeholder{width:72px;height:72px;min-width:72px;max-width:72px;min-height:72px;max-height:72px;object-fit:cover;border:3px solid #0b3b9e;border-radius:10px}.student-photo-placeholder{display:flex;align-items:center;justify-content:center;border-style:dashed;font-size:9px;font-weight:700;text-align:center;text-transform:uppercase;color:#16439c}.meta-band{margin-top:10px;padding:9px 12px;border:2px solid #168df5;border-radius:10px;background:#e5f4ff;font-size:12px;font-weight:700}.meta-band span{margin-right:12px}table{width:100%;border-collapse:separate;border-spacing:0;overflow:hidden;margin-top:14px;border:2px solid #0b3b9e;border-radius:10px}th,td{border-right:1px solid #b5d9f7;border-bottom:1px solid #b5d9f7;padding:6px;text-align:left;font-size:10px}th{background:#0b3b9e;color:#fff;font-size:11px;text-transform:uppercase}th:last-child,td:last-child{border-right:0}tr:last-child td{border-bottom:0}.metrics{display:flex;gap:8px;margin-top:12px}.metric{flex:1;padding:8px;border:2px solid #168df5;border-radius:10px;background:#e5f4ff;text-align:center}.metric:nth-child(2){border-color:#f5b400;background:#fff7d6}.metric:nth-child(3){border-color:#12a979;background:#e7fff5}.metric:nth-child(4){border-color:#ef4444;background:#fff1f2}.metric strong{display:block;font-size:9px;text-transform:uppercase}.metric span{display:block;margin-top:3px;font-size:15px;font-weight:700}.progress{margin-top:12px;padding:9px 12px;border:2px solid #168df5;border-radius:10px;background:#f5fbff}.progress h3{margin:0 0 5px;font-size:15px}.progress p{margin:3px 0;font-size:10px}.remarks{margin-top:10px;font-size:11px}.signatures{display:flex;justify-content:space-between;gap:32px;margin-top:30px}.signature{width:220px;text-align:center;border-top:2px solid #0b3b9e;padding-top:5px;font-weight:700;font-size:11px}.motto{margin-top:28px;padding:8px 12px;border-top:5px solid #0b3b9e;background:#0b3b9e;color:#fff;font-style:italic;font-size:14px}</style></head><body>${reports.map((data) => `<section><div class="brand">${data.schoolLogoUrl ? `<img class="brand-logo" src="${data.schoolLogoUrl}" alt="School logo" />` : `<div class="brand-logo"></div>`}<div class="brand-copy"><p>${data.schoolName || "School"}</p><h1>Student Report Card</h1><small>${educationLabel(data.educationLevel)} · ${data.termName || term} · ${data.academicYear || academicYear}<br/>${[data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · ")}</small></div>${data.studentPhotoUrl ? `<img class="student-photo" src="${data.studentPhotoUrl}" alt="Student photo" />` : `<div class="student-photo-placeholder">Student photo</div>`}</div><div class="meta-band"><span>Student: ${data.studentName || "N/A"}</span><span>ID: ${data.studentId || "N/A"}</span><span>Class: ${data.className || "N/A"}</span></div><table><thead><tr><th>Subject</th><th>Class</th><th>Exam</th><th>Final</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${(data.subjects || []).map((s: any) => `<tr><td>${s.name || "-"}</td><td>${s.classScore ?? "-"}</td><td>${s.examScore ?? s.mark ?? "-"}</td><td>${s.finalScore ?? s.mark ?? "-"}</td><td>${s.grade || "-"}</td><td>${s.remark || "-"}</td></tr>`).join("")}</tbody></table><div class="metrics"><div class="metric"><strong>Average</strong><span>${(data.average ?? 0).toFixed(2)}%</span></div><div class="metric"><strong>Total marks</strong><span>${totalMarks(data)}</span></div><div class="metric"><strong>Attendance</strong><span>${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}</span></div><div class="metric"><strong>Class position</strong><span>${data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked"}</span></div></div><div class="progress"><h3>Learner progress handoff</h3><p><strong>Strengths:</strong> ${data.interest || "-"}</p><p><strong>Learning needs:</strong> ${data.learningNeeds || "-"}</p><p><strong>Intervention approach:</strong> ${data.interventionApproach || "-"}</p><p><strong>Next steps:</strong> ${data.nextSteps || "-"}</p></div><p class="remarks"><strong>Conduct:</strong> ${data.conduct || "-"} &nbsp; | &nbsp; <strong>Attendance remark:</strong> ${data.attendanceRemark || "-"}</p><div class="signatures"><div class="signature">${data.classTeacherName || "Not Assigned"}<br/>Class Teacher</div><div class="signature">${data.schoolHeadName || "Authorized School Official"}<br/>${data.schoolHeadTitle || "Head of School"}</div></div>${data.schoolMotto ? `<div class="motto">${data.schoolMotto}</div>` : ""}</section>`).join("")}</body></html>`); printWindow.document.close(); printWindow.print();
      */
    } catch (error) { console.error("Error printing batch reports:", error); alert("Failed to print the selected reports."); } finally { setLoading(false); }
  };

  // ðŸ”¹ Generate PDF
  const generatePDF = async () => {
    if (!selectedStudent) return alert("Please select a student first");
    setLoading(true);
    try {
      const data = await fetchReportCardData(selectedStudent, { academicYear, term }) as any;

      if (!data) {
        alert("No report data found for this student.");
        return;
      }
      setReportData(data);

      await exportReportCardsWithIndividualLayout([data], `${data.studentName || "student"}_ReportCard.pdf`);
      return;

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      doc.setFillColor(255, 247, 214); doc.rect(0, 0, 210, 31, "F");
      doc.setFillColor(11, 59, 158); doc.rect(0, 0, 210, 5, "F");
      doc.setTextColor(11, 59, 158); doc.setFontSize(16); doc.setFont("helvetica", "bold"); if (data.schoolLogoUrl) { try { doc.addImage(data.schoolLogoUrl, "PNG", 14, 7, 24, 20); } catch {} }
      doc.setDrawColor(22, 141, 245); doc.setLineWidth(0.7); if (data.studentPhotoUrl) { try { const photoUrl = String(data.studentPhotoUrl); const photoFormat = /(?:data:image\/png|\.png(?:$|\?))/i.test(photoUrl) ? "PNG" : /(?:data:image\/webp|\.webp(?:$|\?))/i.test(photoUrl) ? "WEBP" : "JPEG"; doc.addImage(photoUrl, photoFormat, 172, 4, 24, 24); doc.roundedRect(172, 4, 24, 24, 2, 2); } catch { doc.roundedRect(172, 4, 24, 24, 2, 2); doc.line(174, 6, 194, 26); doc.line(194, 6, 174, 26); doc.setFontSize(5); doc.setTextColor(22, 67, 148); doc.text("PHOTO NOT AVAILABLE", 184, 17, { align: "center" }); } } else { doc.roundedRect(172, 4, 24, 24, 2, 2); doc.line(174, 6, 194, 26); doc.line(194, 6, 174, 26); doc.setFontSize(5); doc.setTextColor(22, 67, 148); doc.text("PHOTO NOT AVAILABLE", 184, 17, { align: "center" }); }
      doc.text(data.schoolName || "School", 42, 12); doc.setFontSize(15); doc.text("Student Report Card", 42, 23);
      doc.setTextColor(16, 42, 114); doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text([data.schoolAddress, data.schoolPhone, data.schoolContactEmail].filter(Boolean).join(" · ") || data.schoolCode || "", 42, 41);

      doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, 45, 182, 23, 3, 3, "FD");

      doc.setFontSize(13);
      doc.text(`Name: ${data.studentName || "N/A"}`, 18, 53); doc.text(`Student ID: ${data.studentId || "N/A"}`, 18, 61); doc.text(`Class: ${data.className || "N/A"}`, 112, 53); doc.text(`Stream: ${data.streamName || "N/A"}`, 112, 61); doc.text(`${data.termName || "N/A"} · ${data.academicYear || "N/A"}`, 18, 67);

      if (Array.isArray(data.subjects) && data.subjects.length > 0) {
      autoTable(doc, {
          startY: 75,
          margin: { left: 14, right: 14 },
          tableWidth: "auto",
          styles: { fontSize: 7, cellPadding: 1.5, overflow: "linebreak", minCellHeight: 4 },
          headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold" },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          head: [["Subject", "Class", "Exam", "Final", "Grade", "Remark"]],
          body: data.subjects.map((s: any) => [
            s.name || "-",
            s.classScore?.toString() ?? "-",
            s.examScore?.toString() ?? s.mark?.toString() ?? "-",
            s.finalScore?.toString() ?? s.mark?.toString() ?? "-",
            s.grade || "-",
            s.remark || "-",
          ]),
        });
      } else {
        doc.text("No subjects found.", 14, 76);
      }

      const yPos = (doc as any).lastAutoTable?.finalY
        ? (doc as any).lastAutoTable.finalY + 6
        : 70;

      doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(255, 247, 214); doc.setDrawColor(245, 180, 0); doc.roundedRect(60, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(231, 255, 245); doc.setDrawColor(18, 169, 121); doc.roundedRect(106, yPos - 5, 43, 16, 2, 2, "FD"); doc.setFillColor(255, 241, 242); doc.setDrawColor(239, 68, 68); doc.roundedRect(152, yPos - 5, 44, 16, 2, 2, "FD"); doc.setTextColor(16, 42, 114); doc.setFontSize(8);
      doc.text("AVERAGE", 17, yPos); doc.text(`${Number(data.average ?? 0).toFixed(2)}%`, 17, yPos + 7); doc.text("TOTAL MARKS", 63, yPos); doc.text(totalMarks(data), 63, yPos + 7); doc.text("ATTENDANCE", 109, yPos); doc.text(`${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}`, 109, yPos + 7); doc.text("CLASS POSITION", 155, yPos); doc.text(data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked", 155, yPos + 7);
      const classPosition = data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked";
      const streamPosition = data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "Not ranked";
      const overallPosition = data.positions?.overall ? `${data.positions.overall.position}/${data.positions.overall.total}` : "Not ranked";
      doc.setFillColor(239, 246, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos + 13, 58, 15, 2, 2, "FD"); doc.setFillColor(255, 247, 214); doc.setDrawColor(245, 180, 0); doc.roundedRect(76, yPos + 13, 58, 15, 2, 2, "FD"); doc.setFillColor(231, 255, 245); doc.setDrawColor(18, 169, 121); doc.roundedRect(138, yPos + 13, 58, 15, 2, 2, "FD"); doc.setTextColor(16, 42, 114); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text("CLASS POSITION", 18, yPos + 19); doc.text("STREAM POSITION", 80, yPos + 19); if (isShsReport(data)) doc.text("OVERALL POSITION", 142, yPos + 19); doc.setFont("helvetica", "normal"); doc.text(classPosition, 18, yPos + 25); doc.text(streamPosition, 80, yPos + 25); if (isShsReport(data)) doc.text(overallPosition, 142, yPos + 25);
      doc.setFillColor(229, 244, 255); doc.setDrawColor(22, 141, 245); doc.roundedRect(14, yPos + 31, 182, 33, 2, 2, "FD"); doc.setTextColor(11, 59, 158); doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.text("LEARNER PROGRESS HANDOFF", 18, yPos + 38); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(16, 42, 114); doc.text(`Strengths: ${data.strengths || data.interests || "Not provided"}`, 18, yPos + 45); doc.text(`Learning needs: ${data.weaknesses || "Not provided"}`, 18, yPos + 51); doc.text(`Intervention: ${data.interventions || "Not provided"}`, 18, yPos + 57); doc.text(`Next steps: ${data.nextSteps || "Not provided"}`, 105, yPos + 45);
      doc.setFontSize(9); doc.text(`Conduct: ${data.conductRemark || "N/A"}`, 14, yPos + 75); doc.text(`Attendance remark: ${data.attendanceRemark || "N/A"}`, 105, yPos + 75);
      if (data.schoolSignatureUrl) {
        try {
          const signatureFormat = data.schoolSignatureContentType === "image/jpeg" || data.schoolSignatureContentType === "image/jpg" ? "JPEG" : "PNG";
          doc.addImage(data.schoolSignatureUrl, signatureFormat, 145, yPos + 85, 42, 18);
        } catch (signatureError) { console.warn("Unable to add school signature to PDF", signatureError); }
      }
      doc.setFontSize(9); doc.line(14, yPos + 86, 82, yPos + 86); doc.text(data.classTeacherName || "Not Assigned", 14, yPos + 91); doc.text("Class Teacher", 14, yPos + 97); doc.line(128, yPos + 86, 197, yPos + 86); doc.text(data.schoolHeadName || "Authorized School Official", 128, yPos + 91); doc.text(data.schoolHeadTitle || "Head of School", 128, yPos + 97);
      doc.setFontSize(7); doc.setTextColor(71, 85, 105); doc.text(`Grading guide (${data.classScoreWeight ?? 40}% class / ${data.examScoreWeight ?? 60}% exam): ${gradingGuide(data) || "Configured grading scale"}`, 14, doc.internal.pageSize.getHeight() - 18, { maxWidth: 182 });
      if (data.schoolMotto) { doc.setFontSize(8); doc.setFont("helvetica", "italic"); doc.text(data.schoolMotto, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: "center" }); doc.setFont("helvetica", "normal"); }

      doc.save(`${data.studentName || "student"}_ReportCard.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate report card PDF.");
    } finally {
      setLoading(false);
    }
  };

  // ðŸ”¹ Print directly (HTML layout)
  const handlePrint = async () => {
    if (!selectedStudent) return alert("Please select a student first");

    setLoading(true);
    try {
      const data = await fetchReportCardData(selectedStudent, { academicYear, term }) as any;
      if (!data) return alert("No report card data found for this student.");

      setReportData(data);
      printReportCardsWithIndividualLayout([data]);
      return;
      /*
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        alert("Popup blocked. Please allow popups for this site.");
        return;
      }

      const subjectsRows = data.subjects
        .map(
          (s: any) => `
            <tr>
              <td>${s.name}</td>
              <td>${s.classScore ?? "-"}</td><td>${s.examScore ?? s.mark}</td><td>${s.finalScore ?? s.mark}</td>
              <td>${s.grade}</td>
              <td>${s.remark}</td>
            </tr>`
        )
        .join("");

      const html = `
        <html>
        <head>
          <title>${data.studentName} - Report Card</title>
          <style>
            @page { size: A4 portrait; margin: 5mm 4mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; width: 100%; margin: 0; color: #102a72; font-size: 10.5px; border-top: 4px solid #0b3b9e; }
            h1 { margin: 1px 0; color: #0b3b9e; font-size: 21px; } .brand { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 2px solid #0b3b9e; border-top: 6px solid #0b3b9e; border-bottom: 4px solid #f5b400; border-radius: 10px; background: linear-gradient(135deg,#e0f2fe 0%,#ffffff 52%,#fff7d6 100%); padding: 7px 10px; margin-bottom: 7px; } .brand > div { flex: 1; } .brand-logo { flex: 0 0 52px !important; } .brand img { width: 52px; height: 52px; object-fit: contain; } .brand .student-photo { width: 52px; height: 52px; min-width: 52px; max-width: 52px; aspect-ratio: 1 / 1; border-radius: 7px; object-fit: cover; border: 2px solid #0b3b9e; } .student-photo-placeholder { width: 52px; min-width: 52px; max-width: 52px; height: 52px; min-height: 52px; max-height: 52px; aspect-ratio: 1 / 1; flex: 0 0 52px; display: flex; align-items: center; justify-content: center; padding: 4px; border: 2px dashed #168df5; border-radius: 7px; background: #fff; color: #16439c; font-size: 8px; font-weight: 700; text-align: center; text-transform: uppercase; } .brand p, .brand span, .brand small { margin: 0; color: #16439c; font-size: 10px; } .brand p { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
            .meta { display: flex; flex-wrap: wrap; align-items: center; margin-bottom: 8px; padding: 4px 7px; border: 1px solid #168df5; border-radius: 7px; background: #e5f4ff; color: #102a72; } .meta p { margin: 0; padding: 2px 8px; line-height: 1.25; border-right: 1px solid #8fc8f5; white-space: nowrap; } .meta p:last-child { border-right: 0; }
            table { width: 100%; table-layout: fixed; border-collapse: collapse; margin-bottom: 8px; page-break-inside: auto; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            th, td { border: 1px solid #ccc; padding: 3.5px 4px; text-align: left; overflow-wrap: anywhere; }
            th:nth-child(1) { width: 24%; } th:nth-child(2), th:nth-child(3), th:nth-child(4) { width: 11%; } th:nth-child(5) { width: 10%; } th:nth-child(6) { width: 33%; }
            .subject-table th, th { background-color: #0b3b9e; color: #fff; border-color: #168df5; text-transform: uppercase; letter-spacing: .03em; } .subject-table td, td { border-color: #9ccdf7; }
            .metrics { display: flex; gap: 5px; margin: 6px 0; } .metric { flex: 1; padding: 4px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; } .metric:nth-child(2) { border-color: #f5b400; background: #fff7d6; } .metric:nth-child(3) { border-color: #12a979; background: #e7fff5; } .metric strong { display: block; font-size: 8.5px; text-transform: uppercase; } .metric span { display: block; margin-top: 1px; font-size: 13px; font-weight: 700; } .progress { margin-top: 6px; padding: 6px 8px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; } .progress h3 { margin: 0 0 3px; color: #0b3b9e; font-size: 12px; } .progress p { margin: 2px 0; } .summary { font-size: 10.5px; } .summary > p { display: inline-block; vertical-align: top; width: 48%; min-height: 25px; margin: 2px .7% 4px 0; padding: 4px; border: 1px solid #168df5; border-radius: 6px; background: #e5f4ff; } .summary > p:nth-child(2) { border-color: #f5b400; background: #fff7d6; } .summary > p:nth-child(n+3) { width: 48%; background: #f8fbff; }
            .grading-guide { margin-top: 7px; padding: 4px 6px; border-top: 1px solid #94a3b8; color: #475569; font-size: 8px; line-height: 1.3; } .grading-guide strong { color: #102a72; } .footer { text-align: center; margin-top: 8px; padding: 5px; border-top: 3px solid #f5b400; background: #0b3b9e; color: #fff; font-size: 9px; } .footer strong { font-size: 11px; font-style: italic; } .section-label { display: block; margin-top: 2px; font-weight: 700; } .contact-line { display: block; margin-top: 2px; }
            .signature-row { display: flex; gap: 50px; margin-top: 10px; align-items: stretch; } .signature-block { width: 200px; min-height: 48px; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; } .signature-line { border-top: 1px solid #64748b; padding-top: 3px; }
          </style>
        </head>
        <body>
          <div class="brand"><div class="brand-logo">${data.schoolLogoUrl ? `<img src="${data.schoolLogoUrl}" alt="School logo" />` : ""}</div><div><p>${data.schoolName || "School"}</p><h1>Student Report Card</h1><span class="section-label">${educationLabel(data.educationLevel)}</span><small class="contact-line">${[data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · ")}</small></div>${data.studentPhotoUrl ? `<img class="student-photo" src="${data.studentPhotoUrl}" alt="Student photo" />` : `<div class="student-photo-placeholder">✕<br/>Photo not available</div>`}</div>
          <div class="meta">
            <p><strong>Name:</strong> ${data.studentName}</p>
            <p><strong>Student ID:</strong> ${data.studentId || "N/A"}</p>
            <p><strong>Class:</strong> ${data.className} &nbsp; <strong>Stream:</strong> ${data.streamName || "N/A"} &nbsp; <strong>Department:</strong> ${isShsReport(data) ? (data.departmentName || "N/A") : "Not applicable"}</p>
            <p><strong>${data.termName}</strong></p>
            <p><strong>Academic Year:</strong> ${data.academicYear}</p>
          </div>
          <table>
            <thead>
              <tr><th>Subject</th><th>Class</th><th>Exam</th><th>Final</th><th>Grade</th><th>Remark</th></tr>
            </thead>
            <tbody>${subjectsRows}</tbody>
          </table>
          <div class="grading-guide" style="font-size:10px;line-height:1.4;padding:6px 8px"><strong>Grading guide:</strong> ${gradingGuide(data) || "Configured grading scale"} <span>(${data.classScoreWeight ?? 40}% class / ${data.examScoreWeight ?? 60}% exam)</span></div>
          <div class="metrics"><div class="metric"><strong>Average</strong><span>${(data.average ?? 0).toFixed(2)}%</span></div><div class="metric"><strong>Total marks</strong><span>${totalMarks(data)}</span></div><div class="metric"><strong>Attendance</strong><span>${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}</span></div></div><div class="summary">
            <div class="position-row" style="display:flex;gap:8px;margin:4px 0 8px"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px;background:#eff6ff"><strong>Class position:</strong><br/>${data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "Not ranked"}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #f5b400;border-radius:6px;background:#fff7d6"><strong>Stream position:</strong><br/>${data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "Not ranked"}</p>${isShsReport(data) ? `<p style="flex:1;margin:0;padding:6px;border:1px solid #12a979;border-radius:6px;background:#e7fff5"><strong>Overall position:</strong><br/>${data.positions?.overall ? `${data.positions.overall.position}/${data.positions.overall.total}` : "Not ranked"}</p>` : ""}</div>
            <div class="progress"><h3>Learner progress record</h3><p><strong>Strengths:</strong> ${data.strengths || data.interests || "Not provided"}</p><p><strong>Learning needs:</strong> ${data.weaknesses || "Not provided"}</p><p><strong>Intervention approach:</strong> ${data.interventions || "Not provided"}</p><p><strong>Next steps:</strong> ${data.nextSteps || "Not provided"}</p></div><div style="display:flex;gap:8px;margin-top:14px;align-items:stretch"><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Conduct:</strong> ${data.conductRemark || "-"}</p><p style="flex:1;margin:0;padding:6px;border:1px solid #168df5;border-radius:6px"><strong>Attendance remark:</strong> ${data.attendanceRemark || "-"}</p></div>
            <div class="signature-row"><div class="signature-block"><div class="signature-line"><strong>${data.classTeacherName || "Not Assigned"}</strong><br/>Class Teacher</div></div><div class="signature-block">${data.schoolSignatureUrl ? `<img src="${data.schoolSignatureUrl}" alt="Authorized signature" style="max-width:180px;max-height:55px;object-fit:contain;margin:0 auto 4px" />` : ""}<div class="signature-line"><strong>${data.schoolHeadName || "Authorized School Official"}</strong><br/>${data.schoolHeadTitle || "Head of School"}</div></div></div>
          </div>
          <div class="footer">
            <p>${data.schoolMotto ? `<strong>${data.schoolMotto}</strong><br/>` : ""}Generated on ${formatUiDate(new Date())}</p>
          </div>
        </body>
        </html>
      `;

      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
      */
    } catch (error) {
      console.error("Error printing report:", error);
      alert("Failed to print report.");
    } finally {
      setLoading(false);
    }
  };

  const getReportContact = async () => {
    if (!selectedStudent) return alert("Please select a student first");
    setLoading(true);
    try {
      const data = reportData || await fetchReportCardData(selectedStudent, { academicYear, term });
      if (!data) return alert("No report card data found for this student.");
      setReportData(data);
      return data;
    } catch (error) {
      console.error("Error preparing report contact:", error);
      alert("Failed to prepare report contact.");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleEmail = async () => {
    const data = await getReportContact();
    if (!data) return;
    const recipient = contactEmail.trim() || data.studentEmail;
    if (!recipient) return alert("Enter an email address for this student first.");
      const subject = `${data.studentName || "Student"} report card - ${data.termName || term}`;
      const body = [
        `Student Report Card`,
        `Name: ${data.studentName || "N/A"}`,
        `Class: ${data.className || "N/A"}`,
        `Term: ${data.termName || "N/A"}`,
        `Academic Year: ${data.academicYear || "N/A"}`,
        `Average: ${(data.average ?? 0).toFixed(2)}%`,
        `Total marks: ${totalMarks(data)}`,
      ].join("\n");
    window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleWhatsApp = async () => {
    const data = await getReportContact();
    if (!data) return;
    const recipient = (contactPhone.trim() || data.studentPhone || "").replace(/[^\d+]/g, "");
    if (!recipient) return alert("Enter a phone number for this student first.");
    const body = `Student report card for ${data.studentName || "Student"} - ${data.termName || term}. Average: ${(data.average ?? 0).toFixed(2)}%, Total marks: ${totalMarks(data)}.`;
    window.open(`https://wa.me/${recipient.replace(/^\+/, "")}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <main className="report-card-page mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">
        Student Report Card
      </h1><p className="mt-2 text-sm text-slate-500">Generate, preview, export, or print a learner’s term report card.</p></header>

      {studentLoadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{studentLoadError}</p>}

      {/* Filters */}
      <section className="report-card-controls surface border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="report-controls-heading">
        <div className="mb-4"><h2 id="report-controls-heading" className="font-bold text-dark">Report controls</h2><p className="mt-1 text-xs text-slate-500">Select a learner and reporting period, then choose an output.</p></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="text-sm font-semibold text-slate-700">Report scope<select value={reportScope} onChange={(e) => { const value = e.target.value as typeof reportScope; setReportScope(value); setScopeId(""); setReportData(null); }} className="input mt-1"><option value="individual">Individual learner</option><option value="class">Whole class</option><option value="stream">Whole stream</option><option value="department">Whole department</option></select></label>
        {reportScope !== "individual" && <label className="text-sm font-semibold text-slate-700">{reportScope === "class" ? "Class" : reportScope === "stream" ? "Stream" : "Department"}<select value={scopeId} onChange={(e) => setScopeId(e.target.value)} className="input mt-1"><option value="">Select {reportScope}</option>{(reportScope === "class" ? academicOptions.classes : reportScope === "stream" ? academicOptions.streams : academicOptions.departments).map((item) => <option key={item.id || item.classId || item.streamId || item.departmentId} value={reportScope === "class" ? (item.classId || item.id) : reportScope === "stream" ? (item.streamId || item.id) : (item.departmentId || item.id)}>{item.name || item.className || item.streamName || item.departmentName || item.id}</option>)}</select></label>}
        {reportScope === "individual" && <>
        <label className="text-sm font-semibold text-slate-700">Department<select value={filterDepartment} onChange={(e) => { setFilterDepartment(e.target.value); setFilterClass(""); setFilterStream(""); setSelectedStudent(""); }} className="input mt-1"><option value="">All departments</option>{academicOptions.departments.map((item) => <option key={item.id || item.departmentId || item.name} value={item.departmentId || item.id || item.name}>{item.name || item.departmentName || item.department || item.departmentId || item.id}</option>)}</select></label>
        <label className="text-sm font-semibold text-slate-700">Class<select value={filterClass} onChange={(e) => { setFilterClass(e.target.value); setFilterStream(""); setSelectedStudent(""); }} className="input mt-1"><option value="">All classes</option>{academicOptions.classes.filter((item) => !filterDepartment || students.some((student) => matchesAcademicOption(student.departmentId || student.department, filterDepartment, academicOptions.departments) && matchesAcademicOption(student.classId || student.class || student.className, item.classId || item.id || item.name, academicOptions.classes))).map((item) => <option key={item.id || item.classId || item.name} value={item.classId || item.id || item.name}>{item.name || item.className || item.class || item.classId || item.id}</option>)}</select></label>
        <label className="text-sm font-semibold text-slate-700">Stream<select value={filterStream} onChange={(e) => { setFilterStream(e.target.value); setSelectedStudent(""); }} className="input mt-1"><option value="">All streams</option>{academicOptions.streams.filter((item) => !filterClass || matchesAcademicOption(item.classId || item.class || item.className, filterClass, academicOptions.classes)).map((item) => <option key={item.id || item.streamId || item.name} value={item.streamId || item.id || item.name}>{item.name || item.streamName || item.stream || item.streamId || item.id}</option>)}</select></label>
        </>}
        <label className="text-sm font-semibold text-slate-700">Learner<select
          value={selectedStudent}
          onChange={(e) => { setSelectedStudent(e.target.value); setReportData(null); setContactEmail(""); setContactPhone(""); }}
          className="input mt-1"
          disabled={reportScope !== "individual"}
        >
          <option value="">Select Student</option>
          {filteredLearners.map((s) => (
            <option key={s.studentId || s.id} value={s.studentId || s.id}>
              {s.displayName || s.name || s.studentName || s.studentId || s.id}
            </option>
          ))}
        </select></label>

        <label className="text-sm font-semibold text-slate-700">Academic year<input
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          className="input"
          placeholder="e.g. 2026/2027"
        /></label>

        <label className="text-sm font-semibold text-slate-700">Term<select value={term} onChange={(e) => setTerm(e.target.value)} className="input mt-1">
          <option value="">All terms</option>
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
        </select></label>

        <label className="text-sm font-semibold text-slate-700">Recipient email<input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} type="email" className="input mt-1" placeholder="Enter email address if needed" /></label>
        <label className="text-sm font-semibold text-slate-700">Recipient WhatsApp number<input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} type="tel" className="input mt-1" placeholder="Enter WhatsApp number if needed" /></label>

        </div>
        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="mb-3 text-sm font-bold text-dark">Report actions</p>
          <div className="flex flex-wrap gap-3">

        <button
          onClick={() => void generateBatchPDF()}
          disabled={loading}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white sm:w-auto ${
            loading
              ? "bg-slate-400 cursor-not-allowed"
              : "bg-primary hover:bg-primary-dark"
          }`}
        >
          <Download size={16} />{loading ? "Preparing..." : reportScope === "individual" ? "Export / Save PDF" : "Export / Save group PDF"}
        </button>

        <button
          onClick={() => void handleBatchPrint()}
          disabled={loading}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white sm:w-auto ${
            loading
              ? "bg-slate-400 cursor-not-allowed"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          <Printer size={16} />{loading ? "Printing..." : reportScope === "individual" ? "Print" : "Print group"}
        </button>

        <button
          onClick={() => void handleEmail()}
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
        >
          <Mail size={16} />
          Send email
        </button>

        <button
          onClick={() => void handleWhatsApp()}
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
        >
          <MessageCircle size={16} />
          WhatsApp
        </button>
          </div>
        </div>
      </section>

      {/* Inline Preview */}
      {reportData && (
        <section className="report-card-preview surface overflow-hidden border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-blue-500 pb-4"><div className="flex min-w-0 items-center gap-3">{reportData.schoolLogoUrl ? <img src={reportData.schoolLogoUrl} alt={`${reportData.schoolName} logo`} className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1" /> : <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-400">LOGO</div>}<div><p className="text-xs font-bold uppercase tracking-widest text-primary">{reportData.schoolName}</p><h2 className="mt-1 text-lg font-bold text-dark">Student Report Card</h2><p className="text-xs font-semibold text-slate-500">{educationLabel(reportData.educationLevel)} · {reportData.termName} · {reportData.academicYear}</p><p className="mt-1 text-xs text-slate-500">{[reportData.schoolAddress, reportData.schoolPhone, reportData.schoolContactEmail, reportData.schoolCode].filter(Boolean).join(" · ")}</p></div></div>{reportData.studentPhotoUrl ? <img src={reportData.studentPhotoUrl} alt={`${reportData.studentName} profile`} className="aspect-square h-20 w-20 shrink-0 rounded-xl border-2 border-slate-200 object-cover" /> : <div className="h-20 w-20 rounded-xl border-2 border-dashed border-slate-300 bg-white" aria-label="Student photo placeholder">Student photo</div>}</div>
          <h3 className="mt-4 text-base font-bold text-slate-900">{reportData.studentName}</h3>
          <p className="text-sm text-slate-600">
            Student ID: {reportData.studentId || "N/A"} | Class: {reportData.className} | Stream: {reportData.streamName || "N/A"}{isShsReport(reportData) ? ` | Department: ${reportData.departmentName || "N/A"}` : ""} | {reportData.termName} | Academic Year: {reportData.academicYear}
          </p>

          <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="min-w-[680px] w-full text-sm">
            <thead className="bg-primary text-white">
              <tr>
                <th className="border p-2">Subject</th>
                <th className="border p-2">Class</th><th className="border p-2">Exam</th><th className="border p-2">Final</th>
                <th className="border p-2">Grade</th>
                <th className="border p-2">Remark</th>
              </tr>
            </thead>
            <tbody>
              {reportData.subjects?.length ? reportData.subjects.map((s: any, i: number) => (
                <tr key={i} className="border-b odd:bg-white even:bg-slate-50/70 hover:bg-blue-50/40">
                  <td className="border p-2">{s.name}</td>
                  <td className="border p-2">{s.classScore ?? "-"}</td><td className="border p-2">{s.examScore ?? s.mark}</td><td className="border p-2">{s.finalScore ?? s.mark}</td>
                  <td className="border p-2">{s.grade}</td>
                  <td className="border p-2">{s.remark}</td>
                </tr>
              )) : <tr><td colSpan={6} className="p-6 text-center text-slate-500">No subject results recorded for this report period.</td></tr>}
            </tbody>
          </table></div>

          <div className="mt-3 border-t border-slate-300 pt-2 text-[10px] text-slate-500"><strong className="text-slate-700">Grading guide:</strong> {gradingGuide(reportData) || "Configured grading scale"} <span>({reportData.classScoreWeight ?? 40}% class / {reportData.examScoreWeight ?? 60}% exam)</span></div>
          <div className="mt-5 text-sm text-slate-700">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><div className="rounded-xl border border-blue-100 bg-blue-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Average</p><p className="mt-1 text-xl font-black text-primary">{Number(reportData.average || 0).toFixed(2)}%</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total marks</p><p className="mt-1 text-lg font-black text-slate-800">{totalMarks(reportData)}</p></div><div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Attendance</p><p className="mt-1 text-lg font-black text-emerald-700">{reportData.attendance?.present ?? 0}/{reportData.attendance?.total ?? 0}</p></div></div>
            <div className="mt-4 grid gap-1 sm:grid-cols-2"><p>Class position: {reportData.positions?.class ? `${reportData.positions.class.position} of ${reportData.positions.class.total}` : "Not ranked"}</p><p>Stream position: {reportData.positions?.stream ? `${reportData.positions.stream.position} of ${reportData.positions.stream.total}` : "Not ranked"}</p>{isShsReport(reportData) && <p>Overall position: {reportData.positions?.overall ? `${reportData.positions.overall.position} of ${reportData.positions.overall.total}` : "Not ranked"}</p>}</div>
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4"><h3 className="font-bold text-primary">Learner progress handoff</h3><p className="mt-2"><strong>Strengths:</strong> {reportData.strengths || reportData.interests || "Not provided"}</p><p className="mt-2"><strong>Learning needs:</strong> {reportData.weaknesses || "Not provided"}</p><p className="mt-2"><strong>Intervention approach:</strong> {reportData.interventions || "Not provided"}</p><p className="mt-2"><strong>Next steps:</strong> {reportData.nextSteps || "Not provided"}</p></div><p>Conduct: {reportData.conductRemark || "Not provided"}</p><p>Attendance remark: {reportData.attendanceRemark || "Not provided"}</p>
            <div className="mt-8 grid gap-10 border-t border-slate-200 pt-6 sm:grid-cols-2"><div className="text-center"><div className="h-14" /><div className="border-t border-slate-500 pt-2 text-xs"><strong>{reportData.classTeacherName || "Not Assigned"}</strong><br />Class Teacher</div></div><div className="text-center"><div className="flex h-14 items-end justify-center">{reportData.schoolSignatureUrl && <img src={reportData.schoolSignatureUrl} alt="Authorized signature" className="max-h-14 max-w-48 object-contain" />}</div><div className="border-t border-slate-500 pt-2 text-xs"><strong>{reportData.schoolHeadName || "Authorized School Official"}</strong><br />{reportData.schoolHeadTitle || "Head of School"}</div></div></div>
          </div>
        </section>
      )}
  </main>);
};

export default StudentReportCard;












