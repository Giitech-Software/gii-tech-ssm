import { useEffect, useMemo, useState } from "react";
import { CalendarRange, ClipboardCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { fetchClasses } from "../../services/ClassService";
import { fetchStreams } from "../../services/StreamService";
import { getDepartments } from "../../services/departmentService";
import { matchesAcademicOption } from "../../services/DirectoryService";
import {
  createExamAssessment,
  createTerm,
  deleteExamAssessment,
  deleteTerm,
  fetchExamAssessments,
  fetchTerms,
  updateExamAssessment,
  updateTerm,
  type AcademicTerm,
  type ExamAssessment,
} from "../../services/AssessmentService";

const currentAcademicYear = () => {
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
};

interface ClassOption {
  id: string;
  classId?: string;
  className?: string;
  name?: string;
  departmentId?: string;
  departmentName?: string;
}

interface DepartmentOption {
  id: string;
  departmentId?: string;
  name?: string;
}

const emptyTerm = {
  name: "Term 1",
  academicYear: currentAcademicYear(),
  startDate: "",
  endDate: "",
  status: "planned" as AcademicTerm["status"],
};

export default function AssessmentManagementPage() {
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [exams, setExams] = useState<ExamAssessment[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [streams, setStreams] = useState<{ id: string; streamId?: string; classId?: string; name?: string }[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [termForm, setTermForm] = useState(emptyTerm);
  const [examForm, setExamForm] = useState({ name: "", departmentId: "", classIds: [] as string[], streamId: "", termId: "", startDate: "", endDate: "" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editingTermId, setEditingTermId] = useState("");
  const [editingExamRecords, setEditingExamRecords] = useState<Array<{ id: string; classId: string }>>([]);

  const loadData = async () => {
    const [termResult, examResult, classResult, departmentResult, streamResult] = await Promise.allSettled([fetchTerms(), fetchExamAssessments(), fetchClasses(), getDepartments(), fetchStreams()]);
    if (termResult.status === "fulfilled") setTerms(termResult.value);
    if (examResult.status === "fulfilled") setExams(examResult.value);
    if (classResult.status === "fulfilled") setClasses(classResult.value as ClassOption[]);
    if (departmentResult.status === "fulfilled") setDepartments(departmentResult.value as DepartmentOption[]);
    if (streamResult.status === "fulfilled") setStreams(streamResult.value as { id: string; streamId?: string; classId?: string; name?: string }[]);
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      setMessage("Unable to load assessment settings.");
    });
  }, []);

  const classNames = useMemo(
    () => new Map(classes.map((item) => [item.classId || item.id, item.name || (item as ClassOption & { className?: string }).className || item.classId || item.id])),
    [classes]
  );
  const groupedExams = useMemo(() => {
    const groups = new Map<string, { exam: ExamAssessment; ids: string[]; classIds: string[] }>();
    exams.forEach((exam) => {
      const key = [exam.name, exam.departmentId || exam.departmentName || "", exam.termId, exam.startDate, exam.endDate || "", exam.streamId || ""].join("|");
      const current = groups.get(key);
      if (current) { current.ids.push(exam.id); if (exam.classId && !current.classIds.includes(exam.classId)) current.classIds.push(exam.classId); }
      else groups.set(key, { exam, ids: [exam.id], classIds: exam.classId ? [exam.classId] : [] });
    });
    return [...groups.values()].map(({ exam, ids, classIds }) => ({ ...exam, ids, classIds }));
  }, [exams]);
  const visibleClasses = useMemo(
    () => examForm.departmentId
      ? classes.filter((item) => {
        const department = departments.find((candidate) => (candidate.departmentId || candidate.id) === examForm.departmentId);
        const value = item as ClassOption;
        return matchesAcademicOption(value.departmentId || value.departmentName, examForm.departmentId, departments as any[]) ||
          (!!department && String(value.departmentName || "").trim().toLowerCase() === String(department.name || "").trim().toLowerCase());
      })
      : classes,
    [classes, departments, examForm.departmentId]
  );

  const saveTerm = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingTermId) await updateTerm(editingTermId, termForm);
      else await createTerm(termForm);
      setTermForm(emptyTerm);
      setEditingTermId("");
      await loadData();
      setMessage(editingTermId ? "Academic term updated." : "Academic term created.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to save academic term.");
    } finally {
      setSaving(false);
    }
  };

  const editTerm = (term: AcademicTerm) => {
    setTermForm({ name: term.name, academicYear: term.academicYear, startDate: term.startDate, endDate: term.endDate, status: term.status });
    setEditingTermId(term.id);
    setMessage("Editing academic term.");
  };

  const resetExamForm = () => {
    setExamForm({ name: "", departmentId: "", classIds: [], streamId: "", termId: "", startDate: "", endDate: "" });
    setEditingExamRecords([]);
  };

  const saveExam = async (event: React.FormEvent) => {
    event.preventDefault();
    const term = terms.find((item) => item.id === examForm.termId);
    if (!term) {
      setMessage("Select an academic term before adding the exam.");
      return;
    }
    setSaving(true);
    try {
      if (!examForm.classIds.length) {
        setMessage("Select at least one class before adding the exam.");
        return;
      }
      const department = departments.find((item) => (item.departmentId || item.id) === examForm.departmentId);
      const departmentName = department?.name || "";
      const streamName = examForm.classIds.length === 1 ? streams.find(item => (item.streamId || item.id) === examForm.streamId)?.name || "" : "";
      const payload = (classId: string) => ({
        name: examForm.name,
        classId,
        classIds: examForm.classIds,
        departmentId: examForm.departmentId,
        departmentName,
        termId: examForm.termId,
        startDate: examForm.startDate,
        endDate: examForm.endDate,
        streamId: examForm.classIds.length === 1 ? examForm.streamId : "",
        streamName,
        term: term.name,
        academicYear: term.academicYear || (term as AcademicTerm & { academicYearId?: string }).academicYearId || currentAcademicYear(),
      });
      if (editingExamRecords.length) {
        const existingByClass = new Map(editingExamRecords.map((record) => [record.classId, record.id]));
        await Promise.all(examForm.classIds.map(async (classId) => {
          const existingId = existingByClass.get(classId);
          if (existingId) await updateExamAssessment(existingId, payload(classId));
          else await createExamAssessment(payload(classId));
        }));
        await Promise.all(editingExamRecords.filter((record) => !examForm.classIds.includes(record.classId)).map((record) => deleteExamAssessment(record.id)));
      } else await Promise.all(examForm.classIds.map((classId) => createExamAssessment(payload(classId))));
      resetExamForm();
      await loadData();
      setMessage(editingExamRecords.length ? "Exam assessment updated successfully." : "Exam assessment created successfully.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to create exam assessment.");
    } finally {
      setSaving(false);
    }
  };

  const editExam = (exam: typeof groupedExams[number]) => {
    const classIds = exam.classIds || [exam.classId];
    setExamForm({ name: exam.name, departmentId: exam.departmentId || "", classIds, streamId: exam.streamId || "", termId: exam.termId, startDate: exam.startDate, endDate: exam.endDate || "" });
    setEditingExamRecords((exam.ids || [exam.id]).map((id, index) => ({ id, classId: classIds[index] || exam.classId })));
    setMessage("Editing exam window.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Assessment Setup</h1>
        <p className="mt-1 text-sm text-slate-600">Configure academic terms and class exam windows.</p>
      </div>
      {message && <div role="status" className={`flex items-center rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${/Unable|Select|No classes|before adding/i.test(message) ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}><span className="mr-2 text-base" aria-hidden="true">{/Unable|Select|No classes|before adding/i.test(message) ? "!" : "✓"}</span>{message}</div>}

      <section className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <form onSubmit={saveTerm} className="space-y-3 rounded-2xl border-[3px] border-sky-600 bg-sky-50/30 p-4 shadow-lg">
          <h2 className="flex items-center gap-2 font-semibold"><CalendarRange size={18} /> {editingTermId ? "Edit Academic Term" : "New Academic Term"}</h2>
          <input required value={termForm.name} onChange={(event) => setTermForm({ ...termForm, name: event.target.value })} placeholder="Term name" className="w-full rounded-md border px-3 py-2" />
          <input required value={termForm.academicYear} onChange={(event) => setTermForm({ ...termForm, academicYear: event.target.value })} placeholder="Academic year" className="w-full rounded-md border px-3 py-2" />
          <div className="grid grid-cols-2 gap-2">
            <input required type="date" value={termForm.startDate} onChange={(event) => setTermForm({ ...termForm, startDate: event.target.value })} className="rounded-md border px-3 py-2" />
            <input required type="date" value={termForm.endDate} onChange={(event) => setTermForm({ ...termForm, endDate: event.target.value })} className="rounded-md border px-3 py-2" />
          </div>
          <select value={termForm.status} onChange={(event) => setTermForm({ ...termForm, status: event.target.value as AcademicTerm["status"] })} className="w-full rounded-md border px-3 py-2">
            <option value="planned">Planned</option><option value="active">Active</option><option value="closed">Closed</option>
          </select>
          <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50"><Plus size={16} /> {editingTermId ? "Save Term Changes" : "Add Term"}</button>
          {editingTermId && <button type="button" onClick={() => { setTermForm(emptyTerm); setEditingTermId(""); }} className="w-full rounded-md border px-3 py-2 text-sm font-medium text-slate-700">Cancel</button>}
        </form>
        <div className="overflow-x-auto rounded-2xl border-[3px] border-sky-600 bg-white shadow-lg">
          <table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Term</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{terms.map((term) => <tr key={term.id}><td className="px-4 py-3"><p className="font-medium">{term.name}</p><p className="text-xs text-slate-500">{term.academicYear}</p></td><td className="px-4 py-3">{term.startDate} to {term.endDate}</td><td className="px-4 py-3 capitalize">{term.status}</td><td className="px-4 py-3 text-right"><button title="Edit term" onClick={() => editTerm(term)} className="rounded-md p-2 text-sky-700 hover:bg-sky-50"><Pencil size={16} /></button><button title="Delete term" onClick={async () => { await deleteTerm(term.id); await loadData(); }} className="rounded-md p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button></td></tr>)}</tbody></table>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <form onSubmit={saveExam} className="space-y-3 rounded-2xl border-[3px] border-orange-600 bg-orange-50/30 p-4 shadow-lg">
          <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck size={18} /> {editingExamRecords.length ? "Edit Exam Window" : "New Exam Window"}</h2>
          <input required value={examForm.name} onChange={(event) => setExamForm({ ...examForm, name: event.target.value })} placeholder="Exam name" className="w-full rounded-md border px-3 py-2" />
          <label className="block text-sm font-semibold text-slate-700">Department<select required value={examForm.departmentId} onChange={(event) => setExamForm({ ...examForm, departmentId: event.target.value, classIds: [], streamId: "" })} className="mt-1 w-full rounded-md border px-3 py-2"><option value="">Select department</option>{departments.map((item) => <option key={item.id} value={item.departmentId || item.id}>{item.name || item.departmentId || item.id}</option>)}</select></label>
          {examForm.departmentId && <fieldset className="rounded-md border border-slate-300 bg-white p-3"><legend className="px-1 text-xs font-semibold text-slate-600">Select classes</legend>{visibleClasses.length ? <div className="max-h-40 space-y-2 overflow-y-auto">{visibleClasses.map((item) => { const id = item.classId || item.id; return <label key={item.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={examForm.classIds.includes(id)} onChange={(event) => setExamForm({ ...examForm, classIds: event.target.checked ? [...examForm.classIds, id] : examForm.classIds.filter((selectedId) => selectedId !== id), streamId: "" })} /><span>{item.name || (item as ClassOption & { className?: string }).className || item.id}</span></label>; })}</div> : <p className="text-xs text-amber-700">No classes are available for this department yet.</p>}<p className="mt-2 text-xs text-slate-500">{examForm.classIds.length} class{examForm.classIds.length === 1 ? "" : "es"} selected</p></fieldset>}
          {examForm.classIds.length === 1 && <label className="block text-sm font-semibold text-slate-700">Stream (optional)<select value={examForm.streamId} onChange={(event) => setExamForm({ ...examForm, streamId: event.target.value })} className="mt-1 w-full rounded-md border px-3 py-2"><option value="">All streams in this class</option>{streams.filter(item => item.classId === examForm.classIds[0]).map(item => <option key={item.id} value={item.streamId || item.id}>{item.name || item.streamId || item.id}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">Leave blank to include every stream.</span></label>}
          <select required value={examForm.termId} onChange={(event) => setExamForm({ ...examForm, termId: event.target.value })} className="w-full rounded-md border px-3 py-2"><option value="">Select term</option>{terms.map((term) => <option key={term.id} value={term.id}>{term.name} | {term.academicYear}</option>)}</select>
          <div className="grid grid-cols-2 gap-2"><input required type="date" value={examForm.startDate} onChange={(event) => setExamForm({ ...examForm, startDate: event.target.value })} className="rounded-md border px-3 py-2" /><input type="date" value={examForm.endDate} onChange={(event) => setExamForm({ ...examForm, endDate: event.target.value })} className="rounded-md border px-3 py-2" /></div>
          <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {saving ? "Saving Exam..." : editingExamRecords.length ? "Save Exam Changes" : "Add Exam"}</button>
          {editingExamRecords.length && <button type="button" onClick={resetExamForm} className="w-full rounded-md border px-3 py-2 text-sm font-medium text-slate-700">Cancel</button>}
        </form>
        <div className="overflow-x-auto rounded-2xl border-[3px] border-orange-600 bg-white shadow-lg">
          <table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Exam</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Classes</th><th className="px-4 py-3">Term</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{groupedExams.map((exam) => <tr key={exam.id}><td className="px-4 py-3"><p className="font-medium">{exam.name}</p><p className="text-xs text-slate-500">{exam.startDate}{exam.endDate ? ` to ${exam.endDate}` : ""}</p></td><td className="px-4 py-3">{exam.departmentName || exam.departmentId || "—"}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-1">{(exam.classIds || [exam.classId]).map(classId => <span key={classId} className="rounded-full bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700">{classNames.get(classId) || classId}</span>)}</div><p className="mt-1 text-xs text-slate-500">{(exam.classIds || [exam.classId]).length} class{(exam.classIds || [exam.classId]).length === 1 ? "" : "es"}</p></td><td className="px-4 py-3">{exam.term}<p className="text-xs text-slate-500">{exam.academicYear}</p></td><td className="px-4 py-3 text-right"><button title="Edit exam window" onClick={() => editExam(exam)} className="rounded-md p-2 text-sky-700 hover:bg-sky-50"><Pencil size={16} /></button><button title="Delete exam window" onClick={async () => { if (!window.confirm("Delete this exam window?")) return; try { await Promise.all((exam.ids || [exam.id]).map(id => deleteExamAssessment(id))); await loadData(); setMessage("Exam window deleted."); } catch (error) { console.error(error); setMessage(error instanceof Error ? error.message : "Unable to delete exam window. Deploy the updated Firestore rules and try again."); } }} className="rounded-md p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button></td></tr>)}</tbody></table>
        </div>
      </section>
    </div>
  );
}



