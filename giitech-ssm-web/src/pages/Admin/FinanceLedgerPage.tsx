import { useEffect, useMemo, useState } from "react";
import { Banknote, ChevronDown, ChevronUp, Download, Plus, Printer, ReceiptText, Search, Users, WalletCards } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStudentDirectory, type StudentDirectoryRecord } from "../../services/DirectoryService";
import {
  buildLedgerSummaries,
  assignFeeStructureToStudents,
  createStudentCharge,
  fetchFeePayments,
  fetchStudentCharges,
  recordFeePayment,
  type FeePayment,
  type PaymentMethod,
  type StudentCharge,
  type StudentLedgerSummary,
} from "../../services/FinanceService";
import { fetchFees, type FeeStructure } from "../../services/FeeService";
import { fetchClasses } from "../../services/ClassService";
import { fetchStreams } from "../../services/StreamService";
import { getDepartments } from "../../services/departmentService";
import { logActivity } from "../../utils/firestoreHelpers";
import { fetchPublishedStudentFees, publishStudentFees } from "../../services/StudentFeePublicationService";

const currency = (value: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(value || 0);
const ledgerFingerprint = (studentId: string, charges: StudentCharge[], payments: FeePayment[]) => JSON.stringify({
  charges: charges.filter((item) => item.studentId === studentId).map((item) => [item.id, item.description, item.amount, item.term, item.dueDate || ""]),
  payments: payments.filter((item) => item.studentId === studentId).map((item) => [item.id, item.receiptNumber, item.amount, item.term, item.paymentMethod]),
});
const currentAcademicYear = () => {
  const today = new Date();
  const start = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
  return `${start}/${start + 1}`;
};
const termOptions = ["Term 1", "Term 2", "Term 3"];
const paymentWindows = ["First week of reopening", "First month", "After midterm", "Before exams begin", "Custom deadline"];

export default function FinanceLedgerPage() {
  const { user, tenantName } = useAuth();
  const [students, setStudents] = useState<StudentDirectoryRecord[]>([]);
  const [charges, setCharges] = useState<StudentCharge[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [academicLabels, setAcademicLabels] = useState({ departments: new Map<string, string>(), classes: new Map<string, string>(), streams: new Map<string, string>(), classDepartments: new Map<string, string>(), streamClasses: new Map<string, string>() });
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ department: "", className: "", stream: "" });
  const [paymentStatus, setPaymentStatus] = useState<"all" | "paid" | "pending" | "overdue">("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [chargeForm, setChargeForm] = useState({ description: "", amount: "", academicYear: currentAcademicYear(), term: "Term 1", dueDate: "" });
  const [paymentForm, setPaymentForm] = useState({ amount: "", academicYear: currentAcademicYear(), term: "Term 1", paymentMethod: "cash" as PaymentMethod, reference: "", notes: "" });
  const [bulkForm, setBulkForm] = useState({ feeId: "", academicYear: currentAcademicYear(), term: "Term 1", paymentWindow: "Custom deadline", dueDate: "" });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [studentRecords, chargeRecords, paymentRecords, feeRecords, departmentRecords, classRecords, streamRecords] = await Promise.all([
        fetchStudentDirectory(),
        fetchStudentCharges(),
        fetchFeePayments(),
        fetchFees(),
        getDepartments(),
        fetchClasses(),
        fetchStreams(),
      ]);
      setStudents(studentRecords.filter((student) => (student.status || "active") !== "archived"));
      setCharges(chargeRecords);
      setPayments(paymentRecords);
      setFeeStructures(feeRecords);
      setAcademicLabels({
        departments: new Map(departmentRecords.map((item) => [String(item.id), String((item as { name?: string }).name || item.id)])),
        classes: new Map(classRecords.map((item) => [String((item as { classId?: string; id: string }).classId || item.id), String((item as { name?: string }).name || item.id)])),
        streams: new Map(streamRecords.map((item) => [String((item as { streamId?: string; id: string }).streamId || item.id), String((item as { name?: string }).name || item.id)])),
        classDepartments: new Map(classRecords.flatMap((item) => { const record = item as { classId?: string; id: string; departmentId?: string; departmentName?: string }; return record.departmentId || record.departmentName ? [[String(record.classId || record.id), String(record.departmentName || record.departmentId)]] : []; })),
        streamClasses: new Map(streamRecords.flatMap((item) => { const record = item as { streamId?: string; id: string; classId?: string }; return record.classId ? [[String(record.streamId || record.id), String(record.classId)]] : []; })),
      });
    } catch (loadError) {
      console.error(loadError);
      setError("Unable to load finance data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const summaries = useMemo(() => buildLedgerSummaries(charges, payments), [charges, payments]);
  const statusForStudent = (studentId: string) => {
    const summary = summaries.find(item => item.studentId === studentId);
    if (!summary || summary.balance <= 0) return "paid";
    const hasOverdueCharge = charges.some(item => item.studentId === studentId && item.dueDate && item.dueDate < new Date().toISOString().slice(0, 10) && item.amount > 0);
    return hasOverdueCharge ? "overdue" : "pending";
  };
  const filterOptions = useMemo(() => {
    const unique = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort((left, right) => left.localeCompare(right));
    const departmentOf = (student: StudentDirectoryRecord) => (student as StudentDirectoryRecord & { departmentName?: string }).departmentName || academicLabels.departments.get(String(student.departmentId)) || student.department || student.departmentId || academicLabels.classDepartments.get(String(student.classId)) || "";
    const classOf = (student: StudentDirectoryRecord) => student.className || academicLabels.classes.get(String(student.classId)) || student.class || student.classId || "";
    const streamOf = (student: StudentDirectoryRecord) => (student as StudentDirectoryRecord & { streamName?: string }).streamName || academicLabels.streams.get(String(student.streamId)) || student.stream || student.streamId || "";
    const normalized = (value: unknown) => String(value || "").trim().toLowerCase();
    const departmentStudents = students.filter((student) => !filters.department || [departmentOf(student), student.department, student.departmentId].filter(Boolean).some((value) => normalized(value) === normalized(filters.department)));
    const classStudents = departmentStudents.filter((student) => !filters.className || [classOf(student), student.class, student.classId].filter(Boolean).map(String).includes(filters.className));
    return {
      departments: unique(students.map(departmentOf)),
      classes: unique(departmentStudents.map(classOf)),
      streams: unique(classStudents.map(streamOf)),
    };
  }, [academicLabels, filters.className, filters.department, students]);
  const filteredSummaries = useMemo(() => {
    const term = search.trim().toLowerCase();
    const studentById = new Map(students.map((student) => [student.studentId, student]));
    const matches = (values: unknown[], selected: string) => !selected || values.filter(Boolean).map(value => String(value).trim()).includes(selected);
    return summaries.filter((item) => {
      const student = studentById.get(item.studentId);
      return (!term || `${item.studentName} ${item.studentId}`.toLowerCase().includes(term))
        && matches([student?.department, student?.departmentId, (student as (StudentDirectoryRecord & { departmentName?: string }) | undefined)?.departmentName, academicLabels.departments.get(String(student?.departmentId)), academicLabels.classDepartments.get(String(student?.classId))], filters.department)
        && matches([student?.class, student?.classId, student?.className, academicLabels.classes.get(String(student?.classId))], filters.className)
        && matches([student?.stream, student?.streamId, (student as (StudentDirectoryRecord & { streamName?: string }) | undefined)?.streamName, academicLabels.streams.get(String(student?.streamId))], filters.stream)
        && (paymentStatus === "all" || statusForStudent(item.studentId) === paymentStatus);
    });
  }, [academicLabels, charges, filters, paymentStatus, search, students, summaries]);
  const selectedStudent = students.find((student) => student.studentId === selectedStudentId);
  const selectedSummary: StudentLedgerSummary | undefined = summaries.find((item) => item.studentId === selectedStudentId) || (selectedStudent ? { studentId: selectedStudent.studentId, studentName: selectedStudent.displayName, charged: 0, paid: 0, balance: 0, previousBalance: 0, currentPeriod: "", currentPeriodCharged: 0, currentPeriodPaid: 0 } : undefined);
  const selectedCharges = charges.filter((item) => item.studentId === selectedStudentId);
  const selectedPayments = payments.filter((item) => item.studentId === selectedStudentId);
  const displayedSummaries = showAllStudents ? filteredSummaries : filteredSummaries.slice(0, 6);

  const printLedgerReport = (rows = filteredSummaries, title = "Student Fee Ledger") => {
    const printWindow = window.open("", "_blank")!;
    if (!printWindow) return;
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const charged = rows.reduce((sum, item) => sum + item.charged, 0);
    const paid = rows.reduce((sum, item) => sum + item.paid, 0);
    printWindow.document.write(`<html><head><title>${title}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif;color:#0f172a}header{background:#0f172a;color:#fff;padding:18px;border-radius:8px}h1{margin:0;font-size:22px}p{margin:5px 0;color:#64748b}.cards{display:flex;gap:12px;margin:18px 0}.card{flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:12px}.card strong{display:block;font-size:16px;margin-top:5px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:11px}th{background:#e2e8f0;text-transform:uppercase;font-size:10px}td:nth-child(n+3){text-align:right}@media print{header{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><header><h1>${tenantName || "School"}</h1><div>Student Fee Ledger</div></header><p>Generated: ${new Date().toLocaleDateString("en-GH")} | Students: ${rows.length}</p><div class="cards"><div class="card">Total charged<strong>${money(charged)}</strong></div><div class="card">Total collected<strong>${money(paid)}</strong></div><div class="card">Outstanding<strong>${money(charged - paid)}</strong></div></div><table><thead><tr><th>Student</th><th>Student ID</th><th>Charged</th><th>Collected</th><th>Outstanding</th></tr></thead><tbody>${rows.map(item => `<tr><td>${item.studentName}</td><td>${item.studentId}</td><td>${money(item.charged)}</td><td>${money(item.paid)}</td><td>${money(item.balance)}</td></tr>`).join("")}</tbody></table></body></html>`);
    printWindow.document.close(); printWindow.focus(); printWindow.print();
  };

  const buildReceiptDocument = (rows: typeof filteredSummaries) => {
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const directoryById = new Map(students.map((student) => [student.studentId, student]));
    const receipts = rows.map((item) => {
      const student = directoryById.get(item.studentId);
      const department = (student as (StudentDirectoryRecord & { departmentName?: string }) | undefined)?.departmentName || academicLabels.departments.get(String(student?.departmentId)) || student?.department || academicLabels.classDepartments.get(String(student?.classId)) || "-";
      const className = student?.className || academicLabels.classes.get(String(student?.classId)) || student?.class || "-";
      const studentCharges = charges.filter((charge) => charge.studentId === item.studentId);
      const studentPayments = payments.filter((payment) => payment.studentId === item.studentId);
      return `<section class="receipt"><h1>${tenantName || "School"}</h1><h2>Individual Student Fee Statement</h2><p class="date">Generated: ${new Date().toLocaleDateString("en-GH")}</p><div class="identity"><div>Student: <strong>${item.studentName}</strong></div><div>Student ID: <strong>${item.studentId}</strong></div><div>Department: <strong>${department}</strong></div><div>Class: <strong>${className}</strong></div></div><table><thead><tr><th>Fee Description</th><th>Amount</th><th>Term</th><th>Due Date</th></tr></thead><tbody>${studentCharges.map((charge) => `<tr><td>${charge.description}</td><td>${money(charge.amount)}</td><td>${charge.term}</td><td>${charge.dueDate || "-"}</td></tr>`).join("") || `<tr><td colspan="4">No charges recorded.</td></tr>`}</tbody></table><div class="totals"><p>Total Charged: <strong>${money(item.charged)}</strong></p><p>Total Paid: <strong>${money(item.paid)}</strong></p><p>Outstanding: <strong>${money(item.balance)}</strong></p></div><h3>Payment History</h3><table><thead><tr><th>Receipt</th><th>Method</th><th>Term</th><th>Amount</th></tr></thead><tbody>${studentPayments.map((payment) => `<tr><td>${payment.receiptNumber}</td><td>${payment.paymentMethod}</td><td>${payment.term}</td><td>${money(payment.amount)}</td></tr>`).join("") || `<tr><td colspan="4">No payments recorded.</td></tr>`}</tbody></table></section>`;
    }).join("");
    return `<html><head><title>${tenantName || "School"} - Student Fee Receipts</title><style>@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;margin:0;background:#fff}.receipt{width:794px;min-height:1123px;border:1px solid #555;padding:36px;margin:0 auto 20px;page-break-after:always;background:#fff}.receipt h1{font-size:19px;margin:0 0 12px;font-weight:700}.receipt h2{font-size:14px;margin:0 0 6px;font-weight:400}.date{font-size:10px;margin:0 0 18px}.identity{display:grid;grid-template-columns:1fr 1fr;gap:5px 24px;border-top:1px solid #888;border-bottom:1px solid #888;padding:10px 0;margin-bottom:18px;font-size:10px}.identity strong{font-weight:400}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:6px;text-align:left;font-size:10px}th{font-weight:700;background:#f3f3f3}.totals{margin-top:18px;font-size:10px}.totals p{margin:5px 0}.totals strong{font-weight:700}h3{font-size:12px;border-bottom:1px solid #888;padding-bottom:5px;margin-top:22px}.receipt:after{content:'Keep this statement for your records.';display:block;margin-top:35px;border-top:1px solid #aaa;padding-top:8px;font-size:9px;color:#555}</style></head><body>${receipts}</body></html>`;
  };

  const printBatchReceipts = (rows = filteredSummaries) => {
    const receiptPrintWindow = window.open("", "_blank");
    if (!receiptPrintWindow) return;
    receiptPrintWindow.document.write(buildReceiptDocument(rows));
    receiptPrintWindow.document.close(); receiptPrintWindow.focus(); receiptPrintWindow.print();
    return;
    exportBatchReceiptsPdf(rows, `student-fee-statements-${new Date().toISOString().slice(0, 10)}.pdf`, false);
    return;
    const printWindow = window.open("", "_blank")!;
    if (!printWindow) return;
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const directoryById = new Map(students.map((student) => [student.studentId, student]));
    const receipts = rows.map((item) => { const student = directoryById.get(item.studentId); const department = (student as (StudentDirectoryRecord & { departmentName?: string }) | undefined)?.departmentName || academicLabels.departments.get(String(student?.departmentId)) || student?.department || academicLabels.classDepartments.get(String(student?.classId)) || "-"; const className = student?.className || academicLabels.classes.get(String(student?.classId)) || student?.class || "-"; const studentCharges = charges.filter((charge) => charge.studentId === item.studentId); const studentPayments = payments.filter((payment) => payment.studentId === item.studentId); return `<section class="receipt"><h1>${tenantName || "School"}</h1><h2>Individual Student Fee Statement</h2><p class="date">Generated: ${new Date().toLocaleDateString("en-GH")}</p><div class="identity"><div>Student: <strong>${item.studentName}</strong></div><div>Student ID: <strong>${item.studentId}</strong></div><div>Department: <strong>${department}</strong></div><div>Class: <strong>${className}</strong></div></div><table><thead><tr><th>Fee Description</th><th>Amount</th><th>Term</th><th>Due Date</th></tr></thead><tbody>${studentCharges.map((charge) => `<tr><td>${charge.description}</td><td>${money(charge.amount)}</td><td>${charge.term}</td><td>${charge.dueDate || "-"}</td></tr>`).join("") || `<tr><td colspan="4">No charges recorded.</td></tr>`}</tbody></table><div class="totals"><p>Total Charged: <strong>${money(item.charged)}</strong></p><p>Total Paid: <strong>${money(item.paid)}</strong></p><p>Outstanding: <strong>${money(item.balance)}</strong></p></div><h3>Payment History</h3><table><thead><tr><th>Receipt</th><th>Method</th><th>Term</th><th>Amount</th></tr></thead><tbody>${studentPayments.map((payment) => `<tr><td>${payment.receiptNumber}</td><td>${payment.paymentMethod}</td><td>${payment.term}</td><td>${money(payment.amount)}</td></tr>`).join("") || `<tr><td colspan="4">No payments recorded.</td></tr>`}</tbody></table></section>`; }).join("");
    printWindow.document.write(`<html><head><title>${tenantName || "School"} - Student Fee Receipts</title><style>@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;margin:0}.receipt{min-height:260mm;border:1px solid #555;padding:18px;page-break-after:always}.receipt h1{font-size:19px;margin:0 0 12px;font-weight:700}.receipt h2{font-size:14px;margin:0 0 6px;font-weight:400}.date{font-size:10px;margin:0 0 18px}.identity{display:grid;grid-template-columns:1fr 1fr;gap:5px 24px;border-top:1px solid #888;border-bottom:1px solid #888;padding:10px 0;margin-bottom:18px;font-size:10px}.identity strong{font-weight:400}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:6px;text-align:left;font-size:10px}th{font-weight:700;background:#f3f3f3}.totals{margin-top:18px;font-size:10px}.totals p{margin:5px 0}.totals strong{font-weight:700}h3{font-size:12px;border-bottom:1px solid #888;padding-bottom:5px;margin-top:22px}.empty{font-size:10px;color:#555}.receipt:after{content:'Keep this statement for your records.';display:block;margin-top:35px;border-top:1px solid #aaa;padding-top:8px;font-size:9px;color:#555}</style></head><body>${receipts}</body></html>`);
    printWindow.document.close(); printWindow.focus(); printWindow.print();
  };

  const exportBatchReceiptsPdf = async (rows: unknown = filteredSummaries, filename = `student-fee-statements-${new Date().toISOString().slice(0, 10)}.pdf`, openForPrint = false) => {
    const receiptRows = Array.isArray(rows) ? rows : filteredSummaries;
    const source = document.createElement("div");
    source.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1";
    source.innerHTML = buildReceiptDocument(receiptRows).replace(/^<html>[\s\S]*?<body>/, "").replace(/<\/body><\/html>$/, "");
    document.body.appendChild(source);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const doc = new jsPDF();
    const pages = Array.from(source.querySelectorAll<HTMLElement>(".receipt"));
    for (const [index, page] of pages.entries()) {
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      if (index > 0) doc.addPage();
      doc.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
    }
    source.remove();
    /* receiptRows.forEach((item, index) => {
      if (index > 0) doc.addPage();
      const student = students.find((record) => record.studentId === item.studentId);
      const department = (student as (StudentDirectoryRecord & { departmentName?: string }) | undefined)?.departmentName || academicLabels.departments.get(String(student?.departmentId)) || student?.department || academicLabels.classDepartments.get(String(student?.classId)) || "-";
      const className = student?.className || academicLabels.classes.get(String(student?.classId)) || student?.class || "-";
      doc.setTextColor(15, 23, 42); doc.setFontSize(17); doc.text(tenantName || "School", 14, 18); doc.setFontSize(13); doc.text("Individual Student Fee Statement", 14, 28); doc.setFontSize(9); doc.text(`Generated: ${new Date().toLocaleDateString("en-GH")}`, 14, 36); doc.text(`Student: ${item.studentName}`, 18, 52); doc.text(`Student ID: ${item.studentId}`, 18, 61); doc.text(`Department: ${department}`, 18, 70); doc.text(`Class: ${className}`, 110, 70);
      const studentCharges = charges.filter((charge) => charge.studentId === item.studentId); const studentPayments = payments.filter((payment) => payment.studentId === item.studentId); doc.setFillColor(245, 245, 245); doc.rect(14, 78, 182, 9, "F"); doc.setTextColor(15, 23, 42); doc.text("Fee Description", 18, 84); doc.text("Amount", 105, 84); doc.text("Term", 145, 84); studentCharges.slice(0, 8).forEach((charge, chargeIndex) => { const y = 94 + chargeIndex * 7; doc.text(charge.description, 18, y); doc.text(money(charge.amount), 105, y); doc.text(charge.term, 145, y); }); const totalsY = 102 + Math.min(studentCharges.length, 8) * 7; doc.setFont("helvetica", "bold"); doc.text(`Total Charged: ${money(item.charged)}`, 18, totalsY); doc.text(`Total Paid: ${money(item.paid)}`, 18, totalsY + 8); doc.text(`Outstanding: ${money(item.balance)}`, 18, totalsY + 16); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text("Payment History", 18, totalsY + 31); studentPayments.slice(0, 6).forEach((payment, paymentIndex) => doc.text(`${payment.receiptNumber} | ${payment.paymentMethod} | ${money(payment.amount)}`, 18, totalsY + 39 + paymentIndex * 7)); doc.setFontSize(8); doc.setTextColor(100, 116, 139); doc.text(`Generated ${new Date().toLocaleDateString("en-GH")} | Keep this statement for your records.`, 18, 270);
    }); */
    if (openForPrint) {
      const url = URL.createObjectURL(doc.output("blob"));
      const printWindow = window.open(url, "_blank");
      if (printWindow) printWindow.focus();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else {
      doc.save(filename);
    }
  };

  const exportLedgerPdf = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const rows = filteredSummaries;
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const totalCharged = rows.reduce((sum, item) => sum + item.charged, 0);
    const totalCollected = rows.reduce((sum, item) => sum + item.paid, 0);
    const outstanding = totalCharged - totalCollected;
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, 297, 30, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.text(tenantName || "School", 16, 13);
    doc.setFontSize(11); doc.text("STUDENT FEE LEDGER", 16, 22);
    doc.setTextColor(15, 23, 42); doc.setFontSize(9); doc.text(`Generated: ${new Date().toLocaleDateString("en-GH")}   |   Students: ${rows.length}`, 16, 38);
    const cards = [["Total charged", totalCharged], ["Total collected", totalCollected], ["Outstanding", outstanding]];
    cards.forEach(([label, value], index) => { const x = 16 + index * 88; doc.setFillColor(index === 2 ? 255 : 239, index === 2 ? 247 : 246, index === 2 ? 237 : 255); doc.roundedRect(x, 44, 82, 18, 2, 2, "F"); doc.setFontSize(8); doc.setTextColor(71, 85, 105); doc.text(String(label), x + 5, 50); doc.setFontSize(11); doc.setTextColor(15, 23, 42); doc.text(money(Number(value)), x + 5, 58); });
    const startY = 74; const columns = [{ label: "Student", x: 16 }, { label: "Student ID", x: 100 }, { label: "Charged", x: 145 }, { label: "Collected", x: 190 }, { label: "Outstanding", x: 240 }];
    doc.setFillColor(226, 232, 240); doc.rect(14, startY - 7, 267, 10, "F"); doc.setFontSize(8); doc.setTextColor(15, 23, 42); columns.forEach(column => doc.text(column.label, column.x, startY));
    rows.forEach((item, index) => { const y = startY + 10 + index * 8; if (index % 2 === 0) { doc.setFillColor(248, 250, 252); doc.rect(14, y - 5, 267, 8, "F"); } doc.setTextColor(15, 23, 42); doc.text(String(item.studentName || "-"), 16, y); doc.text(String(item.studentId || "-"), 100, y); doc.text(money(item.charged), 145, y); doc.text(money(item.paid), 190, y); doc.text(money(item.balance), 240, y); });
    doc.setDrawColor(203, 213, 225); doc.rect(14, startY - 7, 267, Math.max(18, 10 + rows.length * 8)); doc.setFontSize(8); doc.setTextColor(100, 116, 139); doc.text("Amounts are shown in Ghana cedis. This report is generated for administrative use.", 16, 202);
    doc.save(`student-fee-ledger-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const exportStudentStatement = () => {
    if (!selectedStudent) return;
    if (selectedSummary) {
      exportBatchReceiptsPdf([selectedSummary], `${selectedStudent.studentId}-fee-statement.pdf`);
      return;
    }
    const doc = new jsPDF();
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const statementCharges = selectedCharges;
    const statementPayments = selectedPayments;
    const totalCharged = statementCharges.reduce((sum, item) => sum + item.amount, 0);
    const totalPaid = statementPayments.reduce((sum, item) => sum + item.amount, 0);
    const statementDepartment = (selectedStudent as StudentDirectoryRecord & { departmentName?: string }).departmentName || academicLabels.departments.get(String(selectedStudent.departmentId)) || selectedStudent.department || academicLabels.classDepartments.get(String(selectedStudent.classId)) || "-";
    const statementClass = selectedStudent.className || academicLabels.classes.get(String(selectedStudent.classId)) || selectedStudent.class || "-";
    doc.setTextColor(15, 23, 42); doc.setFontSize(18); doc.text(tenantName || "School", 14, 18); doc.setFontSize(14); doc.text("Individual Student Fee Statement", 14, 29); doc.setFontSize(10);
    doc.text(`Student: ${selectedStudent.displayName}`, 14, 48);
    doc.text(`Student ID: ${selectedStudent.studentId}`, 14, 56);
    doc.text(`Department: ${statementDepartment}`, 14, 64);
    doc.text(`Class: ${statementClass}`, 110, 64);
    doc.text(`Stream: ${selectedStudent.stream || selectedStudent.streamId || "-"}`, 14, 72);
    doc.setFillColor(226, 232, 240); doc.rect(12, 80, 186, 9, "F"); doc.text("Fee Description", 14, 86); doc.text("Amount", 100, 86); doc.text("Term", 140, 86); doc.text("Due Date", 170, 86);
    statementCharges.forEach((charge, index) => { const y = 97 + index * 8; doc.text(charge.description, 14, y); doc.text(money(charge.amount), 100, y); doc.text(charge.term, 140, y); doc.text(charge.dueDate || "-", 170, y); });
    const totalsY = 105 + statementCharges.length * 8;
    doc.setFont("helvetica", "bold"); doc.text(`Total Charged: ${money(totalCharged)}`, 14, totalsY); doc.text(`Total Paid: ${money(totalPaid)}`, 14, totalsY + 8); doc.text(`Outstanding: ${money(totalCharged - totalPaid)}`, 14, totalsY + 16);
    doc.setFont("helvetica", "normal");
    const paymentY = totalsY + 31; doc.text("Payment History", 14, paymentY); doc.text("Receipt", 14, paymentY + 8); doc.text("Method", 80, paymentY + 8); doc.text("Term", 135, paymentY + 8); doc.text("Amount", 170, paymentY + 8);
    statementPayments.forEach((payment, index) => { const y = paymentY + 16 + index * 8; doc.text(payment.receiptNumber, 14, y); doc.text(payment.paymentMethod, 80, y); doc.text(payment.term, 135, y); doc.text(money(payment.amount), 170, y); });
    doc.save(`${selectedStudent.studentId}-fee-statement.pdf`);
  };
  const printStudentStatement = () => {
    if (!selectedStudent) return;
    if (selectedSummary) {
      printBatchReceipts([selectedSummary]);
      return;
    }
    const printWindow = window.open("", "_blank")!;
    if (!printWindow) return;
    const money = (value: number) => `GHS ${Number(value || 0).toFixed(2)}`;
    const department = (selectedStudent as StudentDirectoryRecord & { departmentName?: string }).departmentName || academicLabels.departments.get(String(selectedStudent.departmentId)) || selectedStudent.department || academicLabels.classDepartments.get(String(selectedStudent.classId)) || "-";
    const className = selectedStudent.className || academicLabels.classes.get(String(selectedStudent.classId)) || selectedStudent.class || "-";
    const charged = selectedCharges.reduce((sum, item) => sum + item.amount, 0); const paid = selectedPayments.reduce((sum, item) => sum + item.amount, 0);
    printWindow.document.write(`<html><head><title>${selectedStudent.studentId} Fee Statement</title><style>@page{size:A4 portrait;margin:14mm}body{font-family:Arial,sans-serif;color:#0f172a}.header{background:#0f172a;color:#fff;padding:18px;border-radius:8px}.header h1{margin:0;font-size:22px}.header p{margin:7px 0 0;font-size:11px;letter-spacing:1px}.identity{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0}.identity div{border:1px solid #cbd5e1;padding:10px;border-radius:6px}.identity span{display:block;color:#64748b;font-size:9px;text-transform:uppercase}.identity strong{display:block;margin-top:5px;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left;font-size:10px}th{background:#e2e8f0;text-transform:uppercase}.totals{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}.total{border:1px solid #cbd5e1;border-radius:6px;padding:10px}.total strong{display:block;margin-top:5px;font-size:13px}.section{margin-top:20px;font-size:14px}</style></head><body><div class="header"><h1>${tenantName || "School"}</h1><p>INDIVIDUAL STUDENT FEE STATEMENT</p></div><div class="identity"><div><span>Student</span><strong>${selectedStudent.displayName}</strong></div><div><span>Student ID</span><strong>${selectedStudent.studentId}</strong></div><div><span>Department</span><strong>${department}</strong></div><div><span>Class</span><strong>${className}</strong></div></div><h3 class="section">Fee charges</h3><table><thead><tr><th>Description</th><th>Term</th><th>Due date</th><th>Amount</th></tr></thead><tbody>${selectedCharges.map(item => `<tr><td>${item.description}</td><td>${item.term}</td><td>${item.dueDate || "-"}</td><td>${money(item.amount)}</td></tr>`).join("") || `<tr><td colspan="4">No charges recorded.</td></tr>`}</tbody></table><div class="totals"><div class="total">Total charged<strong>${money(charged)}</strong></div><div class="total">Total paid<strong>${money(paid)}</strong></div><div class="total">Outstanding<strong>${money(charged - paid)}</strong></div></div><h3 class="section">Payment history</h3><table><thead><tr><th>Receipt</th><th>Method</th><th>Term</th><th>Amount</th></tr></thead><tbody>${selectedPayments.map(item => `<tr><td>${item.receiptNumber}</td><td>${item.paymentMethod}</td><td>${item.term}</td><td>${money(item.amount)}</td></tr>`).join("") || `<tr><td colspan="4">No payments recorded.</td></tr>`}</tbody></table></body></html>`);
    printWindow.document.close(); printWindow.focus(); printWindow.print();
  };
  const publishSelectedFees = async () => {
    if (!selectedStudent || !user) return;
    setPublishing(true);
    try {
      const fingerprint = ledgerFingerprint(selectedStudent.studentId, charges, payments);
      const existing = (await fetchPublishedStudentFees([selectedStudent.studentId]))[0];
      if (existing?.published && existing.ledgerFingerprint === fingerprint) {
        setNotice(`${selectedStudent.displayName}'s fee statement is already published and up to date.`);
        return;
      }
      await publishStudentFees(selectedStudent.studentId, selectedStudent.displayName, user.uid, true, fingerprint);
      setNotice(existing?.published ? `${selectedStudent.displayName}'s published fee statement was updated.` : `${selectedStudent.displayName}'s fee statement is now available in the parent and student portals.`);
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Unable to publish this student's fee statement.");
    } finally {
      setPublishing(false);
    }
  };
  const publishBatchFees = async () => {
    if (!user || !filteredSummaries.length) return;
    setPublishing(true);
    setError("");
    try {
      const directoryById = new Map(students.map((student) => [student.studentId, student]));
      const existing = await fetchPublishedStudentFees(filteredSummaries.map((summary) => summary.studentId));
      const existingById = new Map(existing.map((item) => [item.studentId, item]));
      const changed = filteredSummaries.filter((summary) => existingById.get(summary.studentId)?.ledgerFingerprint !== ledgerFingerprint(summary.studentId, charges, payments));
      if (!changed.length) {
        setNotice(`All ${filteredSummaries.length} selected fee statements are already published and up to date.`);
        return;
      }
      await Promise.all(changed.map((summary) => publishStudentFees(summary.studentId, directoryById.get(summary.studentId)?.displayName || summary.studentName, user.uid, true, ledgerFingerprint(summary.studentId, charges, payments))));
      setNotice(`${changed.length} fee statement${changed.length === 1 ? " was" : "s were"} published or updated. ${filteredSummaries.length - changed.length} already up to date.`);
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Unable to publish the selected batch.");
    } finally {
      setPublishing(false);
    }
  };

  const addCharge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || !chargeForm.description.trim() || Number(chargeForm.amount) <= 0) return;
    setSaving(true);
    try {
      const created = await createStudentCharge({
        studentId: selectedStudent.studentId,
        studentName: selectedStudent.displayName,
        classId: selectedStudent.classId,
        description: chargeForm.description.trim(),
        amount: Number(chargeForm.amount),
        academicYear: chargeForm.academicYear,
        term: chargeForm.term,
        dueDate: chargeForm.dueDate,
        createdBy: user?.uid,
      });
      await logActivity(user?.uid || "", "create_student_charge", { chargeId: created.id, studentId: selectedStudent.studentId, amount: Number(chargeForm.amount) });
      setChargeForm({ ...chargeForm, description: "", amount: "", dueDate: "" });
      await loadData();
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to create the student charge.");
    } finally {
      setSaving(false);
    }
  };

  const addPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || Number(paymentForm.amount) <= 0) return;
    setSaving(true);
    try {
      const created = await recordFeePayment({
        studentId: selectedStudent.studentId,
        studentName: selectedStudent.displayName,
        amount: Number(paymentForm.amount),
        academicYear: paymentForm.academicYear,
        term: paymentForm.term,
        paymentMethod: paymentForm.paymentMethod,
        reference: paymentForm.reference.trim(),
        notes: paymentForm.notes.trim(),
        receivedBy: user?.uid,
      });
      await logActivity(user?.uid || "", "record_fee_payment", { paymentId: created.id, receiptNumber: created.receiptNumber, studentId: selectedStudent.studentId, amount: Number(paymentForm.amount) });
      setPaymentForm({ ...paymentForm, amount: "", reference: "", notes: "" });
      await loadData();
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to record the payment.");
    } finally {
      setSaving(false);
    }
  };

  const printReceipt = (payment: FeePayment) => {
    const doc = new jsPDF();
    const amount = `GHS ${Number(payment.amount || 0).toFixed(2)}`;
    doc.setDrawColor(203, 213, 225); doc.setFillColor(15, 23, 42); doc.roundedRect(10, 10, 190, 132, 3, 3, "S");
    doc.setFillColor(15, 23, 42); doc.roundedRect(10, 10, 190, 28, 3, 3, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(17); doc.text(tenantName || "School", 18, 22);
    doc.setFontSize(11); doc.text("FEE PAYMENT RECEIPT", 18, 31);
    doc.setTextColor(15, 23, 42); doc.setFontSize(10);
    const rows = [["Receipt No.", payment.receiptNumber, "Issued", new Date().toLocaleDateString()], ["Student", `${payment.studentName} (${payment.studentId})`, "Term", payment.term], ["Academic Year", payment.academicYear, "Method", payment.paymentMethod], ["Reference", payment.reference || "-", "Amount Paid", amount]];
    rows.forEach(([label1, value1, label2, value2], index) => { const y = 52 + index * 16; doc.setDrawColor(226, 232, 240); doc.line(18, y + 5, 192, y + 5); doc.setFontSize(8); doc.setTextColor(100, 116, 139); doc.text(label1, 18, y); doc.text(label2, 112, y); doc.setFontSize(10); doc.setTextColor(15, 23, 42); doc.text(String(value1), 18, y + 5); doc.text(String(value2), 112, y + 5); });
    doc.setFillColor(239, 246, 255); doc.roundedRect(18, 118, 174, 14, 2, 2, "F"); doc.setFontSize(11); doc.setTextColor(30, 64, 175); doc.text(`Total received: ${amount}`, 24, 127);
    doc.setFontSize(8); doc.setTextColor(100, 116, 139); doc.text(`Notes: ${payment.notes || "-"}`, 18, 151); doc.text(`Generated by ${tenantName || "School"}`, 18, 158);
    doc.save(`${payment.receiptNumber}.pdf`);
  };

  const assignBulkCharges = async (event: React.FormEvent) => {
    event.preventDefault();
    const fee = feeStructures.find((item) => item.feeId === bulkForm.feeId);
    if (!fee) return;
    setSaving(true);
    setNotice("");
    try {
      const result = await assignFeeStructureToStudents(fee, students, bulkForm.academicYear, bulkForm.term, bulkForm.dueDate, bulkForm.paymentWindow, user?.uid);
      await logActivity(user?.uid || "", "assign_bulk_fee_charges", { feeId: fee.feeId, created: result.created, skipped: result.skipped, term: bulkForm.term, academicYear: bulkForm.academicYear });
      setNotice(`${result.created} charge${result.created === 1 ? "" : "s"} created. ${result.skipped} duplicate${result.skipped === 1 ? "" : "s"} skipped.`);
      await loadData();
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to assign the fee structure.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="student-fee-ledger-page w-full min-w-0 space-y-5">
      <div className="min-w-0"><p className="eyebrow">Finance operations</p><h1 className="mt-1 text-2xl font-black tracking-tight text-dark sm:text-3xl">Student fee ledger</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">Track student charges, payments, balances, and receipts.</p></div>
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <Summary icon={<WalletCards size={18} />} label="Total Charged" value={currency(summaries.reduce((sum, item) => sum + item.charged, 0))} border="#2563EB" />
        <Summary icon={<Banknote size={18} />} label="Total Collected" value={currency(summaries.reduce((sum, item) => sum + item.paid, 0))} border="#10B981" />
        <Summary icon={<ReceiptText size={18} />} label="Outstanding" value={currency(summaries.reduce((sum, item) => sum + item.balance, 0))} border="#F59E0B" />
      </div>
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><label className="relative block w-full max-w-md"><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student name or ID" className="input w-full min-w-0 pl-9" /></label><div className="flex flex-wrap gap-2"><button type="button" onClick={() => printLedgerReport()} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Printer size={16} /> Print group</button><button type="button" onClick={exportLedgerPdf} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> Export PDF</button></div></div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-4"><select value={filters.department} onChange={(event) => setFilters({ department: event.target.value, className: "", stream: "" })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All departments</option>{filterOptions.departments.map((option) => <option key={option}>{option}</option>)}</select><select value={filters.className} onChange={(event) => setFilters({ ...filters, className: event.target.value, stream: "" })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All classes</option>{filterOptions.classes.map((option) => <option key={option}>{option}</option>)}</select><select value={filters.stream} onChange={(event) => setFilters({ ...filters, stream: event.target.value })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All streams</option>{filterOptions.streams.map((option) => <option key={option}>{option}</option>)}</select><select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as typeof paymentStatus)} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="all">All payment statuses</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="overdue">Overdue</option></select></div>
          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain rounded-lg border bg-white"><table className="min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2 sm:px-3">Student</th><th className="whitespace-nowrap px-3 py-2 sm:px-3">Student ID</th><th className="whitespace-nowrap px-3 py-2 sm:px-3">Charged</th><th className="whitespace-nowrap px-3 py-2 sm:px-3">Collected</th><th className="whitespace-nowrap px-3 py-2 sm:px-3">Outstanding</th></tr></thead><tbody className="divide-y">{!loading && displayedSummaries.map((item) => <tr key={item.studentId} onClick={() => setSelectedStudentId(item.studentId)} className={`cursor-pointer border-l-4 transition-colors hover:bg-slate-50 ${selectedStudentId === item.studentId ? "border-primary bg-blue-50" : "border-transparent"}`}><td className="max-w-[220px] px-3 py-2 sm:px-3"><p className="truncate font-medium">{item.studentName}</p></td><td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500 sm:px-3">{item.studentId}</td><td className="whitespace-nowrap px-3 py-2 sm:px-3">{currency(item.charged)}</td><td className="whitespace-nowrap px-3 py-2 text-green-700 sm:px-3">{currency(item.paid)}</td><td className="whitespace-nowrap px-3 py-2 font-medium text-red-700 sm:px-3">{currency(item.balance)}</td></tr>)}{loading && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Loading ledgers...</td></tr>}{!loading && !filteredSummaries.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No ledger records yet. Assign a fee structure to create student charges.</td></tr>}</tbody></table></div>
          {!loading && filteredSummaries.length > 6 && <button type="button" onClick={() => setShowAllStudents((current) => !current)} className="inline-flex w-full items-center justify-center gap-2 rounded-md border bg-white px-3 py-2 text-sm font-semibold text-primary hover:bg-slate-50">{showAllStudents ? <><ChevronUp size={16} /> Show fewer students</> : <><ChevronDown size={16} /> Show all {filteredSummaries.length} students</>}</button>}
          <select value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">Select a student to open or create a ledger</option><option value="__GROUP__">Group / batch - all filtered students ({filteredSummaries.length})</option>{students.map((student) => <option key={student.id} value={student.studentId}>{student.displayName} ({student.studentId})</option>)}</select>
          {selectedStudentId === "__GROUP__" && <div className="mt-3 min-w-0 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm sm:p-4"><div className="mb-3 break-words font-medium text-slate-700">Group / batch selected: {filteredSummaries.length} student records</div><div className="grid min-w-0 grid-cols-2 gap-2 xl:flex xl:flex-nowrap"><button type="button" onClick={() => printLedgerReport(filteredSummaries, "Student Fee Ledger - Group Batch")} className="w-full rounded-md bg-primary px-2 py-2 text-xs font-semibold text-white sm:px-3 sm:text-sm xl:flex-1">Print group report</button><button type="button" onClick={() => printBatchReceipts(filteredSummaries)} className="w-full rounded-md border border-primary px-2 py-2 text-xs font-semibold text-primary sm:px-3 sm:text-sm xl:flex-1">Print receipts</button><button type="button" onClick={() => exportBatchReceiptsPdf()} className="w-full rounded-md border border-primary px-2 py-2 text-xs font-semibold text-primary sm:px-3 sm:text-sm xl:flex-1">Receipts PDF</button><button type="button" disabled={publishing || !filteredSummaries.length} onClick={() => void publishBatchFees()} className="w-full rounded-md border border-primary px-2 py-2 text-xs font-semibold text-primary disabled:opacity-50 sm:px-3 sm:text-sm xl:flex-1">{publishing ? "Publishing..." : "Publish batch"}</button></div></div>}
        </div>
        <div className="min-w-0 space-y-4">
          {selectedStudent ? <><div className="min-w-0 border bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="break-words font-semibold">{selectedStudent.displayName}</h2><p className="break-words text-xs text-slate-500">{selectedStudent.studentId} | Balance: {currency(selectedSummary?.balance || 0)}</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={publishing} onClick={() => void publishSelectedFees()} className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Publish to portals</button><button type="button" disabled={!selectedSummary || publishing} onClick={printStudentStatement} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Printer size={15} /> Print</button><button type="button" onClick={exportStudentStatement} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download size={15} /> Student PDF</button></div></div></div><EntryForm title="Add Charge" onSubmit={addCharge} saving={saving}><input required placeholder="Fee description (e.g. Tuition Fees)" value={chargeForm.description} onChange={(event) => setChargeForm({ ...chargeForm, description: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /><MoneyInput value={chargeForm.amount} onChange={(amount) => setChargeForm({ ...chargeForm, amount })} /><TermFields year={chargeForm.academicYear} term={chargeForm.term} onYear={(academicYear) => setChargeForm({ ...chargeForm, academicYear })} onTerm={(term) => setChargeForm({ ...chargeForm, term })} /><input type="date" value={chargeForm.dueDate} onChange={(event) => setChargeForm({ ...chargeForm, dueDate: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /></EntryForm><EntryForm title="Record Payment" onSubmit={addPayment} saving={saving}><MoneyInput value={paymentForm.amount} onChange={(amount) => setPaymentForm({ ...paymentForm, amount })} /><TermFields year={paymentForm.academicYear} term={paymentForm.term} onYear={(academicYear) => setPaymentForm({ ...paymentForm, academicYear })} onTerm={(term) => setPaymentForm({ ...paymentForm, term })} /><select value={paymentForm.paymentMethod} onChange={(event) => setPaymentForm({ ...paymentForm, paymentMethod: event.target.value as PaymentMethod })} className="w-full min-w-0 rounded-md border px-3 py-2"><option value="cash">Cash</option><option value="mobile-money">Mobile money</option><option value="bank-transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option></select><input placeholder="Reference (optional)" value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /></EntryForm></> : <p className="border bg-white p-6 text-center text-sm text-slate-500">Select a student to manage their ledger.</p>}
        </div>
      </div>
      <form onSubmit={assignBulkCharges} className="grid min-w-0 gap-3 border bg-white p-4 md:grid-cols-[minmax(0,1fr)_160px_130px_160px_auto]">
        <div className="min-w-0 md:col-span-5"><h2 className="flex items-start gap-2 font-semibold"><Users className="mt-0.5 shrink-0" size={17} /> <span>Assign Fee Structure to Matching Learners</span></h2><p className="mt-1 text-xs text-slate-500">Creates charges only for active learners whose department, class, and stream match the selected fee structure, then skips existing charges for the same period.</p></div>
        <select required value={bulkForm.feeId} onChange={(event) => setBulkForm({ ...bulkForm, feeId: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm"><option value="">Select fee structure (e.g. Tuition Fees)</option>{feeStructures.map((item) => <option key={item.id} value={item.feeId}>{item.name} | {item.departmentName || "All departments"} | {item.className || "All classes"} | {item.streamName || "All streams"} | {currency(item.amount)}</option>)}</select>
        <input required value={bulkForm.academicYear} onChange={(event) => setBulkForm({ ...bulkForm, academicYear: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm" />
        <select value={bulkForm.term} onChange={(event) => setBulkForm({ ...bulkForm, term: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm">{termOptions.map((item) => <option key={item}>{item}</option>)}</select>
        <select required value={bulkForm.paymentWindow} onChange={(event) => setBulkForm({ ...bulkForm, paymentWindow: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm">{paymentWindows.map(item => <option key={item}>{item}</option>)}</select>
        <input required type="date" value={bulkForm.dueDate} onChange={(event) => setBulkForm({ ...bulkForm, dueDate: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm" />
        <button disabled={saving} className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-60">Assign Charges</button>
      </form>
      {selectedStudent && <div className="grid min-w-0 gap-5 xl:grid-cols-2"><History title="Charges">{selectedCharges.map((item) => <HistoryRow key={item.id} title={item.description} meta={`${item.term} | ${item.academicYear}`} amount={currency(item.amount)} />)}</History><History title="Payments">{selectedPayments.map((item) => <HistoryRow key={item.id} title={item.receiptNumber} meta={`${item.paymentMethod} | ${item.term}`} amount={currency(item.amount)} action={<button title="Download receipt" onClick={() => printReceipt(item)} className="rounded-md p-2 text-primary hover:bg-primary"><Printer size={16} /></button>} />)}</History></div>}
    </div>
  );
}

function Summary({ icon, label, value, border }: { icon: React.ReactNode; label: string; value: string; border: string }) { return <div className="surface surface-hover min-w-0 rounded-l-xl border border-l-4 border-slate-200 bg-white p-4" style={{ borderLeftColor: border }}><div className="flex min-w-0 items-center gap-2"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${border}18`, color: border }}>{icon}</span><span className="min-w-0 break-words text-xs font-bold uppercase tracking-wide text-slate-500">{label}</span></div><p className="mt-3 break-words text-lg font-bold text-slate-900 sm:text-xl">{value}</p></div>; }
function EntryForm({ title, onSubmit, saving, children }: { title: string; onSubmit: (event: React.FormEvent) => void; saving: boolean; children: React.ReactNode }) { return <form onSubmit={onSubmit} className="grid min-w-0 gap-3 border bg-white p-4"><h3 className="font-semibold">{title}</h3>{children}<button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-60"><Plus size={15} />{saving ? "Saving..." : title}</button></form>; }
function MoneyInput({ value, onChange }: { value: string; onChange: (value: string) => void }) { return <input required min="0.01" step="0.01" type="number" placeholder="Amount" value={value} onChange={(event) => onChange(event.target.value)} className="w-full min-w-0 rounded-md border px-3 py-2" />; }
function TermFields({ year, term, onYear, onTerm }: { year: string; term: string; onYear: (value: string) => void; onTerm: (value: string) => void }) { return <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"><input required value={year} onChange={(event) => onYear(event.target.value)} className="w-full min-w-0 rounded-md border px-3 py-2" /> <select value={term} onChange={(event) => onTerm(event.target.value)} className="w-full min-w-0 rounded-md border px-3 py-2">{termOptions.map((item) => <option key={item}>{item}</option>)}</select></div>; }
function History({ title, children }: { title: string; children: React.ReactNode }) { return <section className="min-w-0 overflow-hidden rounded-lg border bg-white"><h2 className="border-b px-4 py-3 font-semibold">{title}</h2><div className="divide-y">{children || <p className="px-4 py-6 text-sm text-slate-500">No records yet.</p>}</div></section>; }
function HistoryRow({ title, meta, amount, action }: { title: string; meta: string; amount: string; action?: React.ReactNode }) { return <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 px-4 py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{title}</p><p className="break-words text-xs text-slate-500">{meta}</p></div><div className="flex shrink-0 items-center gap-2"><p className="whitespace-nowrap text-sm font-semibold">{amount}</p>{action}</div></div>; }
