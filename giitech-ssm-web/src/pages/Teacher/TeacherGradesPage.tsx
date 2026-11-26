import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { useAuth } from "../../contexts/AuthContext";
import { TENANT_ID } from "../../config/tenant";
import toast from "react-hot-toast";
import { saveSubmissionGrade } from "../../services/GradeService";
import {
  ClipboardCheck,
  Star,
  User,
  FileText,
  Loader2,
  BarChart3,
} from "lucide-react";

interface Assignment {
  id: string;
  title: string;
  className?: string;
  classId?: string;
  subject?: string;
  academicYear?: string;
  term?: string;
  termId?: string;
}

interface Submission {
  id: string;
  studentName: string;
  studentId: string;
  assignmentId: string;
  fileUrl?: string;
  submissionUrl?: string;
  grade?: string;
  feedback?: string;
  submittedAt?: string;
}

const TeacherGradesPage: React.FC = () => {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState<string>("");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [grading, setGrading] = useState<string | null>(null);

  // ✅ Load teacher's assignments
  useEffect(() => {
    const fetchAssignments = async () => {
      if (!user?.uid) return;
      try {
        const q = query(
          collection(db, "assignments"),
          where("tenantId", "==", TENANT_ID),
          where("teacherId", "==", user?.uid),
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
        })) as Assignment[];
        setAssignments(data);
      } catch (error) {
        console.error("Error loading assignments:", error);
        toast.error("Failed to load assignments");
      }
    };
    if (user?.uid) fetchAssignments();
  }, [user]);

  // ✅ Load submissions for selected assignment
  useEffect(() => {
    const fetchSubmissions = async () => {
      if (!selectedAssignment) return;
      setLoading(true);
      try {
        const q = query(
          collection(db, "submissions"),
          where("tenantId", "==", TENANT_ID),
          where("assignmentId", "==", selectedAssignment),
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
        })) as Submission[];
        setSubmissions(data);
      } catch (error) {
        console.error("Error loading submissions:", error);
        toast.error("Failed to load submissions");
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [selectedAssignment]);

  // ✅ Handle grade & feedback save
  const handleGradeSubmit = async (
    submissionId: string,
    grade: string,
    feedback: string
  ) => {
    setGrading(submissionId);
    try {
      const assignment = assignments.find((item) => item.id === selectedAssignment);
      const submission = submissions.find((item) => item.id === submissionId);
      if (!assignment || !submission || !user) throw new Error("Unable to resolve grading context.");
      const mark = Number(grade);
      await saveSubmissionGrade(assignment, submission, mark, feedback, user.uid);
      toast.success("Grade saved!");
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submissionId ? { ...s, grade, feedback, status: "graded" } : s
        )
      );
    } catch (error) {
      console.error("Error saving grade:", error);
      toast.error(error instanceof Error ? error.message : "Failed to save grade");
    } finally {
      setGrading(null);
    }
  };

  // ✅ Calculate quick summary
  const total = submissions.length;
  const graded = submissions.filter((s) => s.grade).length;
  const avgGrade =
    graded > 0
      ? (
          submissions.reduce((sum, s) => sum + (parseFloat(s.grade || "0") || 0), 0) /
          graded
        ).toFixed(1)
      : "—";

  return (
    <div className="grade-submissions-page mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-black tracking-tight text-dark flex items-center gap-2">
          <ClipboardCheck className="text-primary" /> Grade Submissions
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Enter grades and feedback for student submissions.
        </p>
      </div>

      {/* Assignment Filter */}
      <div style={{ border: "3px solid #2563eb" }} className="grade-submissions-filter surface border-solid p-5 shadow-lg sm:p-6">
        <label className="block text-slate-700 font-semibold mb-2">
          Select Assignment:
        </label>
        <select
          value={selectedAssignment}
          onChange={(e) => setSelectedAssignment(e.target.value)}
          className="w-full rounded-lg border-2 border-blue-600 p-2"
        >
          <option value="">-- Choose Assignment --</option>
          {assignments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title} {a.className && `(${a.className})`}
            </option>
          ))}
        </select>
      </div>

      {/* Summary Cards */}
      {selectedAssignment && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <div className="grade-summary-total surface border-2 p-5">
            <BarChart3 size={24} />
            <p className="mt-2 text-sm text-slate-500">Total submissions</p>
            <h3 className="text-2xl font-black text-dark">{total}</h3>
          </div>
          <div className="grade-summary-graded surface border-2 p-5">
            <Star size={24} />
            <p className="mt-2 text-sm text-slate-500">Graded</p>
            <h3 className="text-2xl font-black text-dark">{graded}</h3>
          </div>
          <div className="grade-summary-average surface border-2 p-5">
            <ClipboardCheck size={24} />
            <p className="mt-2 text-sm text-slate-500">Average grade</p>
            <h3 className="text-2xl font-black text-dark">{avgGrade}</h3>
          </div>
        </div>
      )}

      {/* Submissions Table */}
      <div style={{ border: "3px solid #2563eb" }} className="grade-submissions-table surface overflow-hidden border-solid shadow-lg">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2 text-slate-800">
            <FileText className="text-blue-500" /> Submissions List
          </h2>
        </div>

        {!selectedAssignment ? (
          <div className="p-6 text-center text-slate-500">
            Please select an assignment to view submissions.
          </div>
        ) : loading ? (
          <div className="p-6 flex justify-center items-center text-slate-500 gap-2">
            <Loader2 className="animate-spin" /> Loading submissions...
          </div>
        ) : submissions.length === 0 ? (
          <div className="p-6 text-center text-slate-500">
            No submissions found for this assignment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm text-left text-slate-700">
              <thead className="bg-slate-100 text-slate-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Grade</th>
                  <th className="px-4 py-3">Feedback</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b hover:bg-slate-50 transition duration-150"
                  >
                    <td className="px-4 py-3 flex items-center gap-2">
                      <User size={16} className="text-slate-500" />
                      {s.studentName || s.studentId}
                    </td>
                    <td className="px-4 py-3">
                      {s.submissionUrl || s.fileUrl ? (
                        <a
                          href={s.submissionUrl || s.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          View File
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        defaultValue={s.grade || ""}
                        id={`grade-${s.id}`}
                        placeholder="Grade"
                        className="border border-slate-300 rounded-lg px-2 py-1 w-20 text-center"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        defaultValue={s.feedback || ""}
                        id={`feedback-${s.id}`}
                        placeholder="Feedback"
                        className="border border-slate-300 rounded-lg px-2 py-1 w-40"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() =>
                          handleGradeSubmit(
                            s.id,
                            (
                              document.getElementById(
                                `grade-${s.id}`
                              ) as HTMLInputElement
                            )?.value,
                            (
                              document.getElementById(
                                `feedback-${s.id}`
                              ) as HTMLInputElement
                            )?.value
                          )
                        }
                        disabled={grading === s.id}
                        className={`px-4 py-1 rounded-lg text-white ${
                          grading === s.id
                            ? "bg-slate-400 cursor-not-allowed"
                            : "bg-green-600 hover:bg-green-700"
                        }`}
                      >
                        {grading === s.id ? "Saving..." : "Save"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherGradesPage;
