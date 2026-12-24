import { useEffect, useMemo, useState } from "react";
import { Banknote, ChevronDown, ChevronUp, Download, Plus, Printer, ReceiptText, Search, Users, WalletCards } from "lucide-react";
import jsPDF from "jspdf";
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
} from "../../services/FinanceService";
import { fetchFees, type FeeStructure } from "../../services/FeeService";
import { logActivity } from "../../utils/firestoreHelpers";
import { publishStudentFees } from "../../services/StudentFeePublicationService";

const currency = (value: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(value || 0);
const currentAcademicYear = () => {
  const today = new Date();
  const start = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
  return `${start}/${start + 1}`;
};
const termOptions = ["Term 1", "Term 2", "Term 3"];

export default function FinanceLedgerPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentDirectoryRecord[]>([]);
  const [charges, setCharges] = useState<StudentCharge[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ department: "", className: "", stream: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [chargeForm, setChargeForm] = useState({ description: "", amount: "", academicYear: currentAcademicYear(), term: "Term 1", dueDate: "" });
  const [paymentForm, setPaymentForm] = useState({ amount: "", academicYear: currentAcademicYear(), term: "Term 1", paymentMethod: "cash" as PaymentMethod, reference: "", notes: "" });
  const [bulkForm, setBulkForm] = useState({ feeId: "", academicYear: currentAcademicYear(), term: "Term 1", dueDate: "" });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [studentRecords, chargeRecords, paymentRecords, feeRecords] = await Promise.all([
        fetchStudentDirectory(),
        fetchStudentCharges(),
        fetchFeePayments(),
        fetchFees(),
      ]);
      setStudents(studentRecords.filter((student) => (student.status || "active") !== "archived"));
      setCharges(chargeRecords);
      setPayments(paymentRecords);
      setFeeStructures(feeRecords);
    } catch (loadError) {
      console.error(loadError);
      setError("Unable to load finance data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const summaries = useMemo(() => buildLedgerSummaries(charges, payments), [charges, payments]);
  const filterOptions = useMemo(() => {
    const unique = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort((left, right) => left.localeCompare(right));
    return {
      departments: unique(students.map((student) => student.department || student.departmentId || "")),
      classes: unique(students.map((student) => student.className || student.class || student.classId || "")),
      streams: unique(students.map((student) => student.stream || student.streamId || "")),
    };
  }, [students]);
  const filteredSummaries = useMemo(() => {
    const term = search.trim().toLowerCase();
    const studentById = new Map(students.map((student) => [student.studentId, student]));
    const matches = (value: string | undefined, selected: string) => !selected || value === selected;
    return summaries.filter((item) => {
      const student = studentById.get(item.studentId);
      return (!term || `${item.studentName} ${item.studentId}`.toLowerCase().includes(term))
        && matches(student?.department || student?.departmentId, filters.department)
        && matches(student?.className || student?.class || student?.classId, filters.className)
        && matches(student?.stream || student?.streamId, filters.stream);
    });
  }, [filters, search, students, summaries]);
  const selectedStudent = students.find((student) => student.studentId === selectedStudentId);
  const selectedSummary = summaries.find((item) => item.studentId === selectedStudentId);
  const selectedCharges = charges.filter((item) => item.studentId === selectedStudentId);
  const selectedPayments = payments.filter((item) => item.studentId === selectedStudentId);
  const displayedSummaries = showAllStudents ? filteredSummaries : filteredSummaries.slice(0, 6);

  const exportLedgerPdf = () => {
    const doc = new jsPDF();
    const totalCharged = summaries.reduce((sum, item) => sum + item.charged, 0);
    const totalCollected = summaries.reduce((sum, item) => sum + item.paid, 0);
    doc.setFontSize(18); doc.text("ASTEM Smart School Manager", 14, 18);
    doc.setFontSize(13); doc.text("Student Fee Ledger", 14, 28);
    doc.setFontSize(10); doc.text(`Generated: ${new Date().toLocaleDateString("en-GH")}`, 14, 36);
    doc.text(`Total Charged: ${currency(totalCharged)}   Total Collected: ${currency(totalCollected)}   Outstanding: ${currency(totalCharged - totalCollected)}`, 14, 44);
    displayedSummaries.forEach((item, index) => {
      const y = 56 + index * 10;
      doc.text(`${item.studentName} (${item.studentId})`, 14, y);
      doc.text(`Charged: ${currency(item.charged)}   Collected: ${currency(item.paid)}   Outstanding: ${currency(item.balance)}`, 90, y);
    });
    doc.save(`student-fee-ledger-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const exportStudentStatement = () => {
    if (!selectedStudent) return;
    const doc = new jsPDF();
    const statementCharges = selectedCharges;
    const statementPayments = selectedPayments;
    const totalCharged = statementCharges.reduce((sum, item) => sum + item.amount, 0);
    const totalPaid = statementPayments.reduce((sum, item) => sum + item.amount, 0);
    doc.setFontSize(18); doc.text("ASTEM Smart School Manager", 14, 18);
    doc.setFontSize(14); doc.text("Individual Student Fee Statement", 14, 29);
    doc.setFontSize(10);
    doc.text(`Student: ${selectedStudent.displayName}`, 14, 41);
    doc.text(`Student ID: ${selectedStudent.studentId}`, 14, 49);
    doc.text(`Department: ${selectedStudent.department || selectedStudent.departmentId || "-"}`, 14, 57);
    doc.text(`Class: ${selectedStudent.className || selectedStudent.class || selectedStudent.classId || "-"}`, 14, 65);
    doc.text(`Stream: ${selectedStudent.stream || selectedStudent.streamId || "-"}`, 14, 73);
    doc.text("Fee Description", 14, 87); doc.text("Amount", 100, 87); doc.text("Term", 140, 87); doc.text("Due Date", 170, 87);
    statementCharges.forEach((charge, index) => { const y = 95 + index * 8; doc.text(charge.description, 14, y); doc.text(currency(charge.amount), 100, y); doc.text(charge.term, 140, y); doc.text(charge.dueDate || "-", 170, y); });
    const totalsY = 103 + statementCharges.length * 8;
    doc.setFont("helvetica", "bold"); doc.text(`Total Charged: ${currency(totalCharged)}`, 14, totalsY); doc.text(`Total Paid: ${currency(totalPaid)}`, 14, totalsY + 8); doc.text(`Outstanding: ${currency(totalCharged - totalPaid)}`, 14, totalsY + 16);
    doc.setFont("helvetica", "normal");
    const paymentY = totalsY + 31; doc.text("Payment History", 14, paymentY); doc.text("Receipt", 14, paymentY + 8); doc.text("Method", 80, paymentY + 8); doc.text("Term", 135, paymentY + 8); doc.text("Amount", 170, paymentY + 8);
    statementPayments.forEach((payment, index) => { const y = paymentY + 16 + index * 8; doc.text(payment.receiptNumber, 14, y); doc.text(payment.paymentMethod, 80, y); doc.text(payment.term, 135, y); doc.text(currency(payment.amount), 170, y); });
    doc.save(`${selectedStudent.studentId}-fee-statement.pdf`);
  };
  const publishSelectedFees = async () => {
    if (!selectedStudent || !user) return;
    await publishStudentFees(selectedStudent.studentId, selectedStudent.displayName, user.uid, true);
    setNotice(`${selectedStudent.displayName}'s fee statement is now available in the parent and student portals.`);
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
    doc.setFontSize(18); doc.text("ASTEM Smart School Manager", 14, 18);
    doc.setFontSize(13); doc.text("Fee Payment Receipt", 14, 29);
    doc.setFontSize(10);
    const rows = [
      ["Receipt", payment.receiptNumber], ["Student", `${payment.studentName} (${payment.studentId})`],
      ["Academic Year", payment.academicYear], ["Term", payment.term], ["Payment Method", payment.paymentMethod],
      ["Reference", payment.reference || "-"], ["Amount Paid", currency(payment.amount)], ["Notes", payment.notes || "-"],
    ];
    rows.forEach(([label, value], index) => doc.text(`${label}: ${value}`, 14, 44 + index * 8));
    doc.text("Generated by ASTEM", 14, 116);
    doc.save(`${payment.receiptNumber}.pdf`);
  };

  const assignBulkCharges = async (event: React.FormEvent) => {
    event.preventDefault();
    const fee = feeStructures.find((item) => item.feeId === bulkForm.feeId);
    if (!fee) return;
    setSaving(true);
    setNotice("");
    try {
      const result = await assignFeeStructureToStudents(fee, students, bulkForm.academicYear, bulkForm.term, bulkForm.dueDate, user?.uid);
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
          <div className="flex flex-wrap items-center justify-between gap-3"><label className="relative block w-full max-w-md"><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student name or ID" className="input w-full min-w-0 pl-9" /></label><div className="flex flex-wrap gap-2"><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Printer size={16} /> Print group</button><button type="button" onClick={exportLedgerPdf} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> Export PDF</button></div></div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-3"><select value={filters.department} onChange={(event) => setFilters({ ...filters, department: event.target.value })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All departments</option>{filterOptions.departments.map((option) => <option key={option}>{option}</option>)}</select><select value={filters.className} onChange={(event) => setFilters({ ...filters, className: event.target.value })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All classes</option>{filterOptions.classes.map((option) => <option key={option}>{option}</option>)}</select><select value={filters.stream} onChange={(event) => setFilters({ ...filters, stream: event.target.value })} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">All streams</option>{filterOptions.streams.map((option) => <option key={option}>{option}</option>)}</select></div>
          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain rounded-lg border bg-white"><table className="min-w-[560px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3 sm:px-4">Student</th><th className="whitespace-nowrap px-3 py-3 sm:px-4">Charged</th><th className="whitespace-nowrap px-3 py-3 sm:px-4">Collected</th><th className="whitespace-nowrap px-3 py-3 sm:px-4">Outstanding</th></tr></thead><tbody className="divide-y">{!loading && displayedSummaries.map((item) => <tr key={item.studentId} onClick={() => setSelectedStudentId(item.studentId)} className={`cursor-pointer hover:bg-primary ${selectedStudentId === item.studentId ? "bg-primary" : ""}`}><td className="max-w-[220px] px-3 py-3 sm:px-4"><p className="break-words font-medium">{item.studentName}</p><p className="text-xs text-slate-500">{item.studentId}</p></td><td className="whitespace-nowrap px-3 py-3 sm:px-4">{currency(item.charged)}</td><td className="whitespace-nowrap px-3 py-3 text-green-700 sm:px-4">{currency(item.paid)}</td><td className="whitespace-nowrap px-3 py-3 font-medium text-red-700 sm:px-4">{currency(item.balance)}</td></tr>)}{loading && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">Loading ledgers...</td></tr>}{!loading && !filteredSummaries.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No ledger records yet. Assign a fee structure to create student charges.</td></tr>}</tbody></table></div>
          {!loading && filteredSummaries.length > 6 && <button type="button" onClick={() => setShowAllStudents((current) => !current)} className="inline-flex w-full items-center justify-center gap-2 rounded-md border bg-white px-3 py-2 text-sm font-semibold text-primary hover:bg-slate-50">{showAllStudents ? <><ChevronUp size={16} /> Show fewer students</> : <><ChevronDown size={16} /> Show all {filteredSummaries.length} students</>}</button>}
          <select value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)} className="w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm"><option value="">Select a student to open or create a ledger</option>{students.map((student) => <option key={student.id} value={student.studentId}>{student.displayName} ({student.studentId})</option>)}</select>
        </div>
        <div className="min-w-0 space-y-4">
          {selectedStudent ? <><div className="min-w-0 border bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="break-words font-semibold">{selectedStudent.displayName}</h2><p className="break-words text-xs text-slate-500">{selectedStudent.studentId} | Balance: {currency(selectedSummary?.balance || 0)}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void publishSelectedFees()} className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-white">Publish to portals</button><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Printer size={15} /> Print</button><button type="button" onClick={exportStudentStatement} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download size={15} /> Student PDF</button></div></div></div><EntryForm title="Add Charge" onSubmit={addCharge} saving={saving}><input required placeholder="Fee description (e.g. Tuition Fees)" value={chargeForm.description} onChange={(event) => setChargeForm({ ...chargeForm, description: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /><MoneyInput value={chargeForm.amount} onChange={(amount) => setChargeForm({ ...chargeForm, amount })} /><TermFields year={chargeForm.academicYear} term={chargeForm.term} onYear={(academicYear) => setChargeForm({ ...chargeForm, academicYear })} onTerm={(term) => setChargeForm({ ...chargeForm, term })} /><input type="date" value={chargeForm.dueDate} onChange={(event) => setChargeForm({ ...chargeForm, dueDate: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /></EntryForm><EntryForm title="Record Payment" onSubmit={addPayment} saving={saving}><MoneyInput value={paymentForm.amount} onChange={(amount) => setPaymentForm({ ...paymentForm, amount })} /><TermFields year={paymentForm.academicYear} term={paymentForm.term} onYear={(academicYear) => setPaymentForm({ ...paymentForm, academicYear })} onTerm={(term) => setPaymentForm({ ...paymentForm, term })} /><select value={paymentForm.paymentMethod} onChange={(event) => setPaymentForm({ ...paymentForm, paymentMethod: event.target.value as PaymentMethod })} className="w-full min-w-0 rounded-md border px-3 py-2"><option value="cash">Cash</option><option value="mobile-money">Mobile money</option><option value="bank-transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option></select><input placeholder="Reference (optional)" value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2" /></EntryForm></> : <p className="border bg-white p-6 text-center text-sm text-slate-500">Select a student to manage their ledger.</p>}
        </div>
      </div>
      <form onSubmit={assignBulkCharges} className="grid min-w-0 gap-3 border bg-white p-4 md:grid-cols-[minmax(0,1fr)_160px_130px_160px_auto]">
        <div className="min-w-0 md:col-span-5"><h2 className="flex items-start gap-2 font-semibold"><Users className="mt-0.5 shrink-0" size={17} /> <span>Assign Fee Structure to Matching Learners</span></h2><p className="mt-1 text-xs text-slate-500">Creates charges only for active learners whose department, class, and stream match the selected fee structure, then skips existing charges for the same period.</p></div>
        <select required value={bulkForm.feeId} onChange={(event) => setBulkForm({ ...bulkForm, feeId: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm"><option value="">Select fee structure (e.g. Tuition Fees)</option>{feeStructures.map((item) => <option key={item.id} value={item.feeId}>{item.name} | {item.departmentName || "All departments"} | {item.className || "All classes"} | {item.streamName || "All streams"} | {currency(item.amount)}</option>)}</select>
        <input required value={bulkForm.academicYear} onChange={(event) => setBulkForm({ ...bulkForm, academicYear: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm" />
        <select value={bulkForm.term} onChange={(event) => setBulkForm({ ...bulkForm, term: event.target.value })} className="w-full min-w-0 rounded-md border px-3 py-2 text-sm">{termOptions.map((item) => <option key={item}>{item}</option>)}</select>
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
