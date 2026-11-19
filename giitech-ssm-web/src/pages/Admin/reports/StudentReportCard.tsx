import React, { useState, useEffect } from "react";
import { Download, Mail, MessageCircle, Printer } from "lucide-react";
import { fetchStudents } from "../../../services/StudentService";
import { fetchReportCardData } from "../../../services/ReportCardService";
import { fetchAcademicOptions } from "../../../services/DirectoryService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const currentAcademicYear = () => {
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
};

const educationLabel = (value?: string) => value === "preschool" ? "Preschool" : value === "primary_jhs" ? "Primary / JHS" : "SHS";
const isShsReport = (data: any) => data?.educationLevel === "shs";
const totalMarks = (data: any) => {
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const obtained = subjects.reduce((sum: number, subject: any) => sum + Number(subject.finalScore ?? subject.mark ?? 0), 0);
  return `${obtained.toFixed(2)} / ${(subjects.length * 100).toFixed(2)}`;
};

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
  const [reportScope, setReportScope] = useState<"individual" | "class" | "department">("individual");
  const [scopeId, setScopeId] = useState("");
  const [academicOptions, setAcademicOptions] = useState<{ classes: any[]; departments: any[] }>({ classes: [], departments: [] });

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
    if (reportScope === "class") return String(student.classId || "") === scopeId;
    return String(student.departmentId || student.department || "") === scopeId;
  }).filter((student) => student.status !== "archived");

  const generateBatchPDF = async () => {
    if (reportScope === "individual") return generatePDF();
    if (!scopeId || !scopedStudents.length) return alert("Select a department or class with learners first.");
    setLoading(true);
    try {
      const reports = (await Promise.all(scopedStudents.map((student) => fetchReportCardData(student.studentId || student.id, { academicYear, term })))).filter(Boolean) as any[];
      if (!reports.length) return alert("No report data found for the selected group.");
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      reports.forEach((data, index) => {
        if (index) doc.addPage();
        doc.setFontSize(16); doc.text(data.schoolName || "School", 14, 18); doc.text("Student Report Card", 14, 26);
        doc.setFontSize(9); doc.text([data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · "), 14, 32);
        doc.setFontSize(11); doc.text(`Name: ${data.studentName || "N/A"}`, 14, 42); doc.text(`Student ID: ${data.studentId || "N/A"}`, 14, 49); doc.text(`Class: ${data.className || "N/A"}`, 14, 56); doc.text(`${data.termName || term} · ${data.academicYear || academicYear}`, 14, 63);
        autoTable(doc, { startY: 70, margin: { left: 14, right: 14 }, styles: { fontSize: 8, cellPadding: 2 }, headStyles: { fillColor: [30, 58, 138], textColor: 255 }, head: [["Subject", "Class", "Exam", "Final", "Grade", "Remark"]], body: (data.subjects || []).map((s: any) => [s.name || "-", s.classScore ?? "-", s.examScore ?? s.mark ?? "-", s.finalScore ?? s.mark ?? "-", s.grade || "-", s.remark || "-"]) });
        const y = ((doc as any).lastAutoTable?.finalY || 70) + 9; doc.text(`Average: ${(data.average ?? 0).toFixed(2)}%`, 14, y); doc.text(`Total marks: ${totalMarks(data)}`, 14, y + 7); doc.text(`Attendance: ${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}`, 14, y + 14);
      });
      doc.save(`${scopeId}-ReportCards-${academicYear}-${term || "all-terms"}.pdf`);
    } catch (error) { console.error("Error generating batch PDF:", error); alert("Failed to export the selected reports."); } finally { setLoading(false); }
  };

  const handleBatchPrint = async () => {
    if (reportScope === "individual") return handlePrint();
    if (!scopeId || !scopedStudents.length) return alert("Select a department or class with learners first.");
    setLoading(true);
    try {
      const reports = (await Promise.all(scopedStudents.map((student) => fetchReportCardData(student.studentId || student.id, { academicYear, term })))).filter(Boolean) as any[];
      const printWindow = window.open("", "_blank"); if (!printWindow) return alert("Popup blocked. Please allow popups for this site.");
      printWindow.document.write(`<html><head><title>Batch report cards</title><style>@page{size:A4 portrait;margin:12mm}body{font-family:Arial;color:#333}section{page-break-after:always}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#eef2ff}.meta{color:#475569;font-size:12px}</style></head><body>${reports.map((data) => `<section><h1>${data.schoolName || "School"}</h1><h2>Student Report Card</h2><p class="meta">${[data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · ")}</p><p><strong>${data.studentName || "N/A"}</strong> · Student ID: ${data.studentId || "N/A"} · Class: ${data.className || "N/A"}</p><p>${data.termName || term} · ${data.academicYear || academicYear}</p><table><thead><tr><th>Subject</th><th>Class</th><th>Exam</th><th>Final</th><th>Grade</th><th>Remark</th></tr></thead><tbody>${(data.subjects || []).map((s: any) => `<tr><td>${s.name || "-"}</td><td>${s.classScore ?? "-"}</td><td>${s.examScore ?? s.mark ?? "-"}</td><td>${s.finalScore ?? s.mark ?? "-"}</td><td>${s.grade || "-"}</td><td>${s.remark || "-"}</td></tr>`).join("")}</tbody></table><p><strong>Average:</strong> ${(data.average ?? 0).toFixed(2)}% &nbsp; <strong>Total marks:</strong> ${totalMarks(data)} &nbsp; <strong>Attendance:</strong> ${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}</p></section>`).join("")}</body></html>`); printWindow.document.close(); printWindow.print();
    } catch (error) { console.error("Error printing batch reports:", error); alert("Failed to print the selected reports."); } finally { setLoading(false); }
  };

  // 🔹 Generate PDF
  const generatePDF = async () => {
    if (!selectedStudent) return alert("Please select a student first");
    setLoading(true);
    try {
      const data = await fetchReportCardData(selectedStudent, { academicYear, term });

      if (!data) {
        alert("No report data found for this student.");
        return;
      }
      setReportData(data);

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      doc.setFontSize(16);
      doc.text("Student Report Card", 14, 20);
      doc.setFontSize(9);
      doc.text([data.schoolAddress, data.schoolPhone, data.schoolContactEmail].filter(Boolean).join(" · ") || data.schoolCode || "", 14, 25);

      doc.setFontSize(12);
      doc.text(`Name: ${data.studentName || "N/A"}`, 14, 30);
      doc.text(`Student ID: ${data.studentId || "N/A"}`, 14, 38);
      doc.text(`Class: ${data.className || "N/A"}`, 14, 46);
      doc.text(`Stream: ${data.streamName || "N/A"}`, 14, 53);
      doc.text(data.termName || "N/A", 14, 54);
      doc.text(`Academic Year: ${data.academicYear || "N/A"}`, 14, 62);
      doc.text(`Position: ${data.rank ? `${data.rank} of ${data.rankedStudents}` : "N/A"}`, 110, 30);
      doc.text(`Total marks: ${totalMarks(data)}`, 110, 38);
      doc.text(`Stream: ${data.positions?.stream ? `${data.positions.stream.position} of ${data.positions.stream.total}` : "N/A"}`, 110, 46);
      if (isShsReport(data)) doc.text(`Department: ${data.positions?.department ? `${data.positions.department.position} of ${data.positions.department.total}` : "N/A"}`, 110, 54);
      doc.text(`Education level: ${educationLabel(data.educationLevel)}`, 110, 62);

      if (Array.isArray(data.subjects) && data.subjects.length > 0) {
      autoTable(doc, {
          startY: 71,
          margin: { left: 14, right: 14 },
          tableWidth: "auto",
          styles: { fontSize: 8, cellPadding: 2.5, overflow: "linebreak" },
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
        ? (doc as any).lastAutoTable.finalY + 10
        : 70;

      doc.text(`Average: ${(data.average ?? 0).toFixed(2)}%`, 14, yPos);
      doc.text(`Total marks: ${totalMarks(data)}`, 14, yPos + 8);
      doc.text(
        `Attendance: ${data.attendance?.present ?? 0}/${
          data.attendance?.total ?? 0
        }`,
        14,
        yPos + 16
      );
      doc.text(`Interest: ${data.interests || "N/A"}`, 14, yPos + 24);
      doc.text(`Conduct: ${data.conductRemark || "N/A"}`, 14, yPos + 32);
      doc.text(`Attendance remark: ${data.attendanceRemark || "N/A"}`, 14, yPos + 40);
      doc.text(`Next steps: ${data.nextSteps || "N/A"}`, 14, yPos + 48);
      if (data.schoolSignatureUrl) { doc.addImage(data.schoolSignatureUrl, "PNG", 145, yPos + 28, 42, 18); }
      doc.setFontSize(8); doc.line(14, yPos + 48, 82, yPos + 48); doc.text(data.classTeacherName || "Not assigned", 14, yPos + 54); doc.text("Class teacher", 14, yPos + 59); doc.line(118, yPos + 48, 187, yPos + 48); doc.text(data.schoolHeadName || "Authorized school official", 118, yPos + 54); doc.text(data.schoolHeadTitle || "Head of School", 118, yPos + 59);

      doc.save(`${data.studentName || "student"}_ReportCard.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate report card PDF.");
    } finally {
      setLoading(false);
    }
  };

  // 🔹 Print directly (HTML layout)
  const handlePrint = async () => {
    if (!selectedStudent) return alert("Please select a student first");

    setLoading(true);
    try {
      const data = await fetchReportCardData(selectedStudent, { academicYear, term });
      if (!data) return alert("No report card data found for this student.");

      setReportData(data);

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
            @page { size: A4 portrait; margin: 12mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; width: 100%; margin: 0; color: #333; font-size: 11px; }
            h1 { margin: 2px 0; } .brand { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 3px solid #2563eb; padding-bottom: 14px; margin-bottom: 20px; } .brand div { flex: 1; } .brand img { width: 72px; height: 72px; object-fit: contain; } .brand .student-photo { border-radius: 10px; object-fit: cover; } .brand p, .brand span, .brand small { margin: 0; color: #64748b; font-size: 12px; }
            .meta { margin-bottom: 20px; }
            table { width: 100%; table-layout: fixed; border-collapse: collapse; margin-bottom: 16px; page-break-inside: auto; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            th, td { border: 1px solid #ccc; padding: 6px; text-align: left; overflow-wrap: anywhere; }
            th:nth-child(1) { width: 24%; } th:nth-child(2), th:nth-child(3), th:nth-child(4) { width: 11%; } th:nth-child(5) { width: 10%; } th:nth-child(6) { width: 33%; }
            th { background-color: #f3f3f3; }
            .summary { font-size: 14px; }
            .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #555; }
          </style>
        </head>
        <body>
          <div class="brand"><div>${data.schoolLogoUrl ? `<img src="${data.schoolLogoUrl}" alt="School logo" />` : ""}<p>${data.schoolName}</p><h1>Student Report Card</h1><span>${educationLabel(data.educationLevel)}</span><small>${[data.schoolAddress, data.schoolPhone, data.schoolContactEmail, data.schoolCode].filter(Boolean).join(" · ")}</small></div>${data.studentPhotoUrl ? `<img class="student-photo" src="${data.studentPhotoUrl}" alt="Student photo" />` : ""}</div>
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
          <div class="summary">
            <p><strong>Average:</strong> ${(data.average ?? 0).toFixed(2)}%</p>
            <p><strong>Total marks:</strong> ${totalMarks(data)}</p>
            <p><strong>Positions:</strong> Class ${data.positions?.class ? `${data.positions.class.position}/${data.positions.class.total}` : "-"}; Stream ${data.positions?.stream ? `${data.positions.stream.position}/${data.positions.stream.total}` : "-"}${isShsReport(data) ? `; Department ${data.positions?.department ? `${data.positions.department.position}/${data.positions.department.total}` : "-"}` : ""}</p>
            <p><strong>Attendance:</strong> ${data.attendance?.present ?? 0}/${data.attendance?.total ?? 0}</p><div style="display:flex;gap:50px;margin-top:28px"><div style="width:220px;text-align:center;padding-top:55px"><div style="border-top:1px solid #64748b;padding-top:5px"><strong>${data.classTeacherName || "Not assigned"}</strong><br/>Class teacher</div></div><div style="width:220px;text-align:center">${data.schoolSignatureUrl ? `<img src="${data.schoolSignatureUrl}" alt="Authorized signature" style="max-width:180px;max-height:55px;object-fit:contain" />` : ""}<div style="border-top:1px solid #64748b;margin-top:4px;padding-top:5px"><strong>${data.schoolHeadName || "Authorized school official"}</strong><br/>${data.schoolHeadTitle || "Head of School"}</div></div></div>
            <p><strong>Interest:</strong> ${data.interests || "-"}</p><p><strong>Conduct:</strong> ${data.conductRemark || "-"}</p><p><strong>Attendance remark:</strong> ${data.attendanceRemark || "-"}</p><p><strong>Next steps:</strong> ${data.nextSteps || "-"}</p>
          </div>
          <div class="footer">
            <p>Generated on ${new Date().toLocaleDateString()}</p>
          </div>
        </body>
        </html>
      `;

      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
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
        <label className="text-sm font-semibold text-slate-700">Report scope<select value={reportScope} onChange={(e) => { const value = e.target.value as typeof reportScope; setReportScope(value); setScopeId(""); setReportData(null); }} className="input mt-1"><option value="individual">Individual learner</option><option value="class">Whole class</option><option value="department">Whole department</option></select></label>
        {reportScope !== "individual" && <label className="text-sm font-semibold text-slate-700">{reportScope === "class" ? "Class" : "Department"}<select value={scopeId} onChange={(e) => setScopeId(e.target.value)} className="input mt-1"><option value="">Select {reportScope}</option>{(reportScope === "class" ? academicOptions.classes : academicOptions.departments).map((item) => <option key={item.id || item.classId || item.departmentId} value={reportScope === "class" ? (item.classId || item.id) : (item.departmentId || item.id)}>{item.name || item.className || item.departmentName || item.id}</option>)}</select></label>}
        <label className="text-sm font-semibold text-slate-700">Learner<select
          value={selectedStudent}
          onChange={(e) => { setSelectedStudent(e.target.value); setReportData(null); setContactEmail(""); setContactPhone(""); }}
          className="input mt-1"
          disabled={reportScope !== "individual"}
        >
          <option value="">Select Student</option>
          {students.map((s) => (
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
          <Download size={16} />{loading ? "Generating..." : reportScope === "individual" ? "Export PDF" : "Export group PDF"}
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
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-blue-500 pb-4"><div className="flex min-w-0 items-center gap-3">{reportData.schoolLogoUrl ? <img src={reportData.schoolLogoUrl} alt={`${reportData.schoolName} logo`} className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1" /> : <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-400">LOGO</div>}<div><p className="text-xs font-bold uppercase tracking-widest text-primary">{reportData.schoolName}</p><h2 className="mt-1 text-lg font-bold text-dark">Student Report Card</h2><p className="text-xs font-semibold text-slate-500">{educationLabel(reportData.educationLevel)} · {reportData.termName} · {reportData.academicYear}</p><p className="mt-1 text-xs text-slate-500">{[reportData.schoolAddress, reportData.schoolPhone, reportData.schoolContactEmail, reportData.schoolCode].filter(Boolean).join(" · ")}</p></div></div>{reportData.studentPhotoUrl ? <img src={reportData.studentPhotoUrl} alt={`${reportData.studentName} profile`} className="h-20 w-20 rounded-xl border-2 border-slate-200 object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center text-[10px] font-bold uppercase text-slate-400">Photo<br />pending</div>}</div>
          <h3 className="mt-4 text-base font-bold text-slate-900">{reportData.studentName}</h3>
          <p className="text-sm text-slate-600">
            Student ID: {reportData.studentId || "N/A"} | Class: {reportData.className} | Stream: {reportData.streamName || "N/A"}{isShsReport(reportData) ? ` | Department: ${reportData.departmentName || "N/A"}` : ""} | {reportData.termName} | Academic Year: {reportData.academicYear}
          </p>

          <div className="mt-3 overflow-x-auto rounded-lg border bg-white"><table className="min-w-[680px] w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="border p-2">Subject</th>
                <th className="border p-2">Class</th><th className="border p-2">Exam</th><th className="border p-2">Final</th>
                <th className="border p-2">Grade</th>
                <th className="border p-2">Remark</th>
              </tr>
            </thead>
            <tbody>
              {reportData.subjects?.map((s: any, i: number) => (
                <tr key={i}>
                  <td className="border p-2">{s.name}</td>
                  <td className="border p-2">{s.classScore ?? "-"}</td><td className="border p-2">{s.examScore ?? s.mark}</td><td className="border p-2">{s.finalScore ?? s.mark}</td>
                  <td className="border p-2">{s.grade}</td>
                  <td className="border p-2">{s.remark}</td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="mt-3 text-sm text-slate-700">
            <p>Average: {reportData.average?.toFixed(2)}%</p>
            <p>Total marks: {totalMarks(reportData)}</p>
            <p>Class position: {reportData.rank ? `${reportData.rank} of ${reportData.rankedStudents}` : "Not ranked"}</p>
            <p>Stream position: {reportData.positions?.stream ? `${reportData.positions.stream.position} of ${reportData.positions.stream.total}` : "Not ranked"}</p>
            {isShsReport(reportData) && <p>Department position: {reportData.positions?.department ? `${reportData.positions.department.position} of ${reportData.positions.department.total}` : "Not ranked"}</p>}
            <p>Overall position: {reportData.positions?.overall ? `${reportData.positions.overall.position} of ${reportData.positions.overall.total}` : "Not ranked"}</p>
            <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4"><h3 className="font-bold text-primary">Learner progress handoff</h3><p className="mt-2"><strong>Strengths:</strong> {reportData.strengths || reportData.interests || "Not provided"}</p><p className="mt-2"><strong>Learning needs:</strong> {reportData.weaknesses || "Not provided"}</p><p className="mt-2"><strong>Intervention approach:</strong> {reportData.interventions || "Not provided"}</p><p className="mt-2"><strong>Next steps:</strong> {reportData.nextSteps || "Not provided"}</p></div><p>Conduct: {reportData.conductRemark || "Not provided"}</p><p>Attendance remark: {reportData.attendanceRemark || "Not provided"}</p>
            <p>
              Attendance: {reportData.attendance.present}/
              {reportData.attendance.total}
            </p>
            <div className="mt-8 grid gap-10 border-t border-slate-200 pt-6 sm:grid-cols-2"><div className="text-center"><div className="h-14" /><div className="border-t border-slate-500 pt-2 text-xs"><strong>{reportData.classTeacherName || "Not assigned"}</strong><br />Class teacher</div></div><div className="text-center"><div className="flex h-14 items-end justify-center">{reportData.schoolSignatureUrl && <img src={reportData.schoolSignatureUrl} alt="Authorized signature" className="max-h-14 max-w-48 object-contain" />}</div><div className="border-t border-slate-500 pt-2 text-xs"><strong>{reportData.schoolHeadName || "Authorized school official"}</strong><br />{reportData.schoolHeadTitle || "Head of School"}</div></div></div>
          </div>
        </section>
      )}
    </main>
  );
};

export default StudentReportCard;
