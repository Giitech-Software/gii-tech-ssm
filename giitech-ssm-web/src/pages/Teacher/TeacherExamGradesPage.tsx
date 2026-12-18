import { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, Save } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import {
  fetchAssessmentStudents,
  fetchExamAssessments,
  fetchExamGradeEntries,
  saveExamGrades,
  type AssessmentStudent,
  type ExamAssessment,
} from "../../services/AssessmentService";
import { fetchClassSubjectSetup, fetchTeacherSubjectAssignments, type TeacherSubjectAssignment } from "../../services/SubjectSetupService";
import { calculateFinalScore, getGradingConfiguration, type GradingConfiguration } from "../../services/GradingConfigurationService";
import { fetchClasses } from "../../services/ClassService";
import { fetchStreams } from "../../services/StreamService";

export default function TeacherExamGradesPage() {
  const { user, role } = useAuth();
  const [exams, setExams] = useState<ExamAssessment[]>([]);
  const [examId, setExamId] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const [subject, setSubject] = useState("");
  const [configuredSubjects, setConfiguredSubjects] = useState<string[]>([]);
  const [students, setStudents] = useState<AssessmentStudent[]>([]);
  const [project1, setProject1] = useState<Record<string, string>>({});
  const [project2, setProject2] = useState<Record<string, string>>({});
  const [test1, setTest1] = useState<Record<string, string>>({});
  const [test2, setTest2] = useState<Record<string, string>>({});
  const [examScores, setExamScores] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState<GradingConfiguration>({ id: "default", name: "Default", bands: [], classScoreWeight: 40, examScoreWeight: 60 });
  const [classNames, setClassNames] = useState<Record<string, string>>({});
  const [streamNames, setStreamNames] = useState<Record<string, string>>({});
  const [streamClassIds, setStreamClassIds] = useState<Record<string, string>>({});
  const [subjectAssignments, setSubjectAssignments] = useState<TeacherSubjectAssignment[]>([]);
  const [classTeacherIds, setClassTeacherIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const selectedExam = useMemo(() => exams.find((item) => item.id === examId), [examId, exams]);
  // The role is stored in the AuthContext profile, not on Firebase's
  // Auth.User object. Reading user.role therefore always returned undefined
  // and hid every configured assessment from administrators.
  const canViewAllExams = role === "admin" || role === "superadmin";
  const accessibleExams = useMemo(() => exams.filter(exam => {
    if (canViewAllExams) return true;
    if (!user?.uid) return false;
    const examClassId = String(exam.classId || "");
    return classTeacherIds[examClassId] === user.uid || subjectAssignments.some(item => String(item.teacherId) === user.uid && String(item.classId) === examClassId);
  }), [exams, subjectAssignments, classTeacherIds, user?.uid, canViewAllExams]);
  const departments = useMemo(() => [...new Set(accessibleExams.flatMap(exam => [exam.departmentId, exam.departmentName].filter(Boolean).map(String)))].sort(), [accessibleExams]);
  const departmentExams = useMemo(() => accessibleExams.filter(exam => !departmentFilter || [exam.departmentId, exam.departmentName].filter(Boolean).map(String).includes(departmentFilter)), [accessibleExams, departmentFilter]);
  const classes = useMemo(() => [...new Set(departmentExams.map(exam => String(exam.classId || "")).filter(Boolean))].sort((left, right) => (classNames[left] || left).localeCompare(classNames[right] || right)), [departmentExams, classNames]);
  const classExams = useMemo(() => departmentExams.filter(exam => !classFilter || String(exam.classId || "") === classFilter), [departmentExams, classFilter]);
  const streams = useMemo(() => {
    const configured = Object.keys(streamNames).filter(streamId => {
      const ownerClassId = streamClassIds[streamId];
      return !ownerClassId || ownerClassId === classFilter || classNames[ownerClassId] === classFilter;
    });
    const inAssessments = classExams.map(exam => String(exam.streamId || "")).filter(Boolean);
    return [...new Set([...configured, ...inAssessments])].sort((left, right) => (streamNames[left] || left).localeCompare(streamNames[right] || right));
  }, [classExams, streamNames, streamClassIds, classFilter, classNames]);
  // An empty assessment stream means that the assessment applies to every
  // stream in the selected class. Keep it visible when a specific stream is
  // selected so the assessment can still be used for mark entry.
  const visibleExams = useMemo(() => classExams.filter(exam => !streamFilter || !exam.streamId || String(exam.streamId) === streamFilter), [classExams, streamFilter]);

  useEffect(() => {
    void getGradingConfiguration().then(setGrading).catch(() => undefined);
    void Promise.all([fetchClasses(), fetchStreams(), fetchTeacherSubjectAssignments()]).then(([classes, streams, assignments]) => {
      setClassNames(Object.fromEntries(classes.map((item: any) => [String(item.classId || item.id), String(item.name || item.classId || item.id)])));
      setStreamNames(Object.fromEntries(streams.map((item: any) => [String(item.streamId || item.id), String(item.name || item.streamId || item.id)])));
      setStreamClassIds(Object.fromEntries(streams.map((item: any) => [String(item.streamId || item.id), String(item.classId || "")])));
      setSubjectAssignments(assignments);
      setClassTeacherIds(Object.fromEntries(classes.map((item: any) => [String(item.classId || item.id), String(item.teacherId || item.classTeacherId || "")] )));
    }).catch(() => undefined);
    fetchExamAssessments()
      .then(setExams)
      .catch((error) => {
        console.error(error);
        setMessage("Unable to load exam assessments.");
      });
  }, []);

  const canEnterClass = (classId: string) => Boolean(user?.uid && (classTeacherIds[classId] === user.uid || subjectAssignments.some(item => item.teacherId === user.uid && item.classId === classId)));
  const allowedSubjects = (classId: string, subjects = configuredSubjects) => {
    // Administrators can enter marks for any configured subject, even when a
    // subject teacher has not yet been assigned to it.
    if (canViewAllExams || classTeacherIds[classId] === user?.uid) return subjects;
    return subjects.filter(item => subjectAssignments.some(assignment => assignment.teacherId === user?.uid && assignment.classId === classId && assignment.subject.toLowerCase() === item.toLowerCase()));
  };

  useEffect(() => {
    if (!selectedExam) {
      setStudents([]);
      return;
    }
    setLoading(true);
    // Use the page filter when the assessment covers all streams. Otherwise
    // fall back to the stream explicitly configured on the assessment.
    fetchAssessmentStudents(selectedExam.classId, streamFilter || selectedExam.streamId || "")
      .then(setStudents)
      .catch((error) => {
        console.error(error);
        setMessage("Unable to load students for this exam.");
      })
      .finally(() => setLoading(false));
  }, [selectedExam, streamFilter]);

  useEffect(() => {
    if (!selectedExam) {
      setConfiguredSubjects([]);
      setSubject("");
      return;
    }

    void fetchClassSubjectSetup(selectedExam.classId, classNames[selectedExam.classId] || "")
      .then(result => {
        // Filter the freshly loaded setup, rather than the previous
        // configuredSubjects state. The previous implementation used stale
        // state here, which hid subjects from subject teachers on first load.
        const subjects = allowedSubjects(selectedExam.classId, result.subjects);
        setConfiguredSubjects(subjects);
        setSubject(current => subjects.some(item => item.toLowerCase() === current.toLowerCase()) ? current : subjects[0] || "");
        if (!subjects.length && canEnterClass(selectedExam.classId)) setMessage("No subject has been assigned to you for this class yet.");
      })
      .catch(() => {
        setConfiguredSubjects([]);
        setSubject("");
      });
  }, [selectedExam, subjectAssignments, classTeacherIds, user?.uid]);

  const loadExistingMarks = async () => {
    if (!selectedExam || !subject.trim()) return;
    setLoading(true);
    try {
      const entries = await fetchExamGradeEntries(selectedExam.id, subject.trim());
      setProject1(Object.fromEntries(entries.map((entry) => [entry.studentId, entry.project1 == null ? "" : String(entry.project1)])));
      setProject2(Object.fromEntries(entries.map((entry) => [entry.studentId, entry.project2 == null ? "" : String(entry.project2)])));
      setTest1(Object.fromEntries(entries.map((entry) => [entry.studentId, entry.test1 == null ? "" : String(entry.test1)])));
      setTest2(Object.fromEntries(entries.map((entry) => [entry.studentId, entry.test2 == null ? "" : String(entry.test2)])));
      setExamScores(Object.fromEntries(entries.map((entry) => [entry.studentId, entry.examScore == null ? "" : String(entry.examScore)])));
      setMessage(entries.length ? "Existing marks loaded." : "No marks recorded for this subject yet.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to load existing marks.");
    } finally {
      setLoading(false);
    }
  };

  const saveMarks = async () => {
    if (!selectedExam || !user || !subject.trim()) return;
    const entries = students
      .filter((student) => [project1[student.studentId], project2[student.studentId], test1[student.studentId], test2[student.studentId], examScores[student.studentId]].some(value => value !== undefined && value !== ""))
      .map((student) => ({
        studentId: student.studentId,
        studentName: student.displayName,
        mark: finalScore(student.studentId),
        classScore: classScore(student.studentId),
        examScore: examScores[student.studentId] === "" ? undefined : Number(examScores[student.studentId]),
        project1: value(project1, student.studentId),
        project2: value(project2, student.studentId),
        test1: value(test1, student.studentId),
        test2: value(test2, student.studentId),
      }));
    if (!entries.length) {
      setMessage("Enter at least one mark before saving.");
      return;
    }
    setLoading(true);
    try {
      await saveExamGrades(selectedExam, subject, entries, user.uid);
      setMessage(`${entries.length} exam mark${entries.length === 1 ? "" : "s"} saved.`);
    } catch (error) {
      console.error(error);
      setMessage(error instanceof Error ? error.message : "Unable to save exam marks.");
    } finally {
      setLoading(false);
    }
  };

  const value = (values: Record<string, string>, id: string) => values[id] === undefined || values[id] === "" ? undefined : Number(values[id]);
  const classScore = (id: string) => {
    const values = [value(project1, id), value(project2, id), value(test1, id), value(test2, id)].filter((item): item is number => item != null);
    if (!values.length) return undefined;
    const p1 = value(project1, id) || 0;
    const p2 = value(project2, id) || 0;
    const t1 = value(test1, id) || 0;
    const t2 = value(test2, id) || 0;
    // Component entries are recorded using their allocated marks: P1 / P2 are
    // out of 30 each and Tests 1 / 2 are out of 20 each. Normalize their total
    // to a 100-point class score before applying the configured 40/60 weights.
    return Number((p1 + p2 + t1 + t2).toFixed(2));
  };
  const finalScore = (id: string) => calculateFinalScore(classScore(id), value(examScores, id), grading);
  // The save handler performs the final blank-entry validation. The button
  // should become usable as soon as the complete entry context is loaded,
  // including when a legitimate mark is 0.
  const canSaveMarks = Boolean(selectedExam && subject.trim() && students.length && !loading);
  const assessmentLabel = (exam: ExamAssessment) => {
    const classLabel = classNames[exam.classId] || exam.classId || "All classes";
    const streamId = String((exam as ExamAssessment & { streamId?: string }).streamId || "");
    const streamLabel = streamId ? ` · ${streamNames[streamId] || streamId}` : "";
    return `${exam.name} | ${classLabel}${streamLabel} | ${exam.term} | ${exam.academicYear}`;
  };
  const focusGradeCell = (row: number, column: number) => {
    const target = document.querySelector<HTMLInputElement>(`[data-grade-cell="${row}-${column}"]`);
    target?.focus();
    target?.select();
  };
  const handleGradeKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, row: number, column: number) => {
    if (!(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key))) return;
    const nextRow = event.key === "ArrowUp" ? row - 1 : event.key === "ArrowDown" ? row + 1 : row;
    const nextColumn = event.key === "ArrowLeft" ? column - 1 : event.key === "ArrowRight" ? column + 1 : column;
    const boundedRow = Math.max(0, Math.min(students.length - 1, nextRow));
    const boundedColumn = Math.max(0, Math.min(4, nextColumn));
    if (boundedRow !== row || boundedColumn !== column) {
      event.preventDefault();
      focusGradeCell(boundedRow, boundedColumn);
    }
  };

  return (
    <div className="learner-gradebook-page space-y-5">
      <div>
        <p className="eyebrow">Academic records</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Learner gradebook</h1>
        <p className="mt-2 text-sm text-slate-500">Record the aggregate class score and examination score for each learner. The final score follows the configured grading weights.</p>
      </div>
      {message && <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-primary">{message}</p>}
      <section className="gradebook-controls surface grid gap-3 p-4 md:grid-cols-3">
        <select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setClassFilter(""); setStreamFilter(""); setExamId(""); }} className="rounded-md border px-3 py-2">
          <option value="">All departments</option>
          {departments.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={classFilter} onChange={(event) => { setClassFilter(event.target.value); setStreamFilter(""); setExamId(""); }} className="rounded-md border px-3 py-2" disabled={!departmentFilter}>
          <option value="">All classes</option>
          {classes.map(item => <option key={item} value={item}>{classNames[item] || item}</option>)}
        </select>
        <select value={streamFilter} onChange={(event) => { setStreamFilter(event.target.value); setExamId(""); }} className="rounded-md border px-3 py-2" disabled={!classFilter}>
          <option value="">All streams</option>
          {streams.map(item => <option key={item} value={item}>{streamNames[item] || item}</option>)}
        </select>
        <select value={examId} onChange={(event) => { setExamId(event.target.value); }} className="rounded-md border px-3 py-2 md:col-span-2">
          <option value="">Select exam assessment</option>
          {visibleExams.map((exam) => <option key={exam.id} value={exam.id}>{assessmentLabel(exam)}</option>)}
        </select>
        <select value={subject} onChange={(event) => { setSubject(event.target.value); }} disabled={!configuredSubjects.length} className="rounded-md border px-3 py-2 disabled:cursor-not-allowed disabled:bg-slate-100">
          <option value="">{configuredSubjects.length ? "Select configured subject" : "No subjects configured for this class"}</option>
          {configuredSubjects.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <button disabled={!selectedExam || !subject.trim() || loading} onClick={loadExistingMarks} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-primary disabled:opacity-50">Load Marks</button>
      </section>
      <section className="gradebook-results table-container">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck size={18} /> Subject results</h2>
          <button disabled={!canSaveMarks} onClick={saveMarks} title={canSaveMarks ? "Save entered marks" : "Select an assessment and subject, load learners, then enter at least one mark"} className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-white transition-colors ${canSaveMarks ? "bg-primary hover:bg-blue-800" : "cursor-not-allowed bg-slate-300 text-slate-500"}`}><Save size={16} /> Save Marks</button>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="whitespace-nowrap px-4 py-3">Student</th><th className="w-28 whitespace-nowrap px-4 py-3">Project 1</th><th className="w-28 whitespace-nowrap px-4 py-3">Project 2</th><th className="w-28 whitespace-nowrap px-4 py-3">Test 1</th><th className="w-28 whitespace-nowrap px-4 py-3">Test 2</th><th className="w-28 whitespace-nowrap px-4 py-3">Class score</th><th className="w-28 whitespace-nowrap px-4 py-3">Exam score</th><th className="w-28 whitespace-nowrap px-4 py-3">Final score</th></tr></thead>
          <tbody className="divide-y">
            {students.map((student, row) => <tr key={student.studentId}><td className="px-4 py-3"><p className="font-medium">{student.displayName}</p><p className="text-xs text-slate-500">{student.studentId}</p></td>{([[project1, setProject1, 30], [project2, setProject2, 30], [test1, setTest1, 20], [test2, setTest2, 20]] as const).map(([values, setter, maximum], index) => <td key={index} className="px-4 py-3"><input data-grade-cell={`${row}-${index}`} onKeyDown={(event) => handleGradeKeyDown(event, row, index)} type="number" min="0" max={maximum} value={values[student.studentId] || ""} onChange={(event) => setter({ ...values, [student.studentId]: event.target.value })} className="w-full rounded-md border px-3 py-2" /><span className="text-[10px] text-slate-400">/{maximum}</span></td>)}<td className="px-4 py-3"><output className="font-semibold">{classScore(student.studentId) ?? "-"}</output><span className="text-[10px] text-slate-400">/100</span></td><td className="px-4 py-3"><input data-grade-cell={`${row}-4`} onKeyDown={(event) => handleGradeKeyDown(event, row, 4)} type="number" min="0" max="100" value={examScores[student.studentId] || ""} onChange={(event) => setExamScores({ ...examScores, [student.studentId]: event.target.value })} className="w-full rounded-md border px-3 py-2" /></td><td className="px-4 py-3"><output className="font-semibold text-primary">{finalScore(student.studentId) || "-"}</output></td></tr>)}
            {!loading && !students.length && <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Select an exam assessment to load its class list.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
