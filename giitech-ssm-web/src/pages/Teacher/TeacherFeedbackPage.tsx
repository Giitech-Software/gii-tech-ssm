// src/pages/Teachers/TeacherFeedbackPage.tsx
import React, { useEffect, useState } from "react";
import { db } from "../../firebaseConfig";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  query,
  where,
} from "firebase/firestore";
import { useAuth } from "../../contexts/AuthContext";
import { TENANT_ID } from "../../config/tenant";
import {
  FileText,
  MessageSquare,
  CheckCircle,
  XCircle,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";

interface Submission {
  id: string;
  studentId: string;
  assignmentTitle: string;
  fileUrl: string;
  status: string;
  feedback?: string;
  submittedAt?: any;
}

const TeacherFeedbackPage: React.FC = () => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const { user } = useAuth();

  // Fetch all submissions
  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        if (!user?.uid) return;
        const assignments = await getDocs(query(collection(db, "assignments"), where("tenantId", "==", TENANT_ID), where("teacherId", "==", user.uid)));
        const snapshots = await Promise.all(assignments.docs.map((assignment) => getDocs(query(collection(db, "submissions"), where("tenantId", "==", TENANT_ID), where("assignmentId", "==", assignment.id)))));
        const data = snapshots.flatMap((snapshot) => snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))) as Submission[];
        setSubmissions(data);
      } catch (error) {
        console.error("Error loading submissions:", error);
        toast.error("Failed to load submissions");
      } finally {
        setLoading(false);
      }
    };

    fetchSubmissions();
  }, [user]);

  // Update feedback and status
  const handleFeedbackSave = async (id: string, feedback: string) => {
    setUpdating(id);
    try {
      const docRef = doc(db, "submissions", id);
      await updateDoc(docRef, {
        feedback,
        status: feedback.trim() ? "graded" : "submitted",
      });
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, feedback, status: feedback ? "graded" : "submitted" } : s
        )
      );
      toast.success("Feedback saved");
    } catch (error) {
      console.error("Error saving feedback:", error);
      toast.error("Failed to save feedback");
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-black tracking-tight text-dark flex items-center gap-2">
          <FileText className="text-primary" /> Review Student Submissions
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Grade and provide feedback on uploaded assignments.
        </p>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border-[3px] border-violet-600 bg-white shadow-none">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <MessageSquare className="text-blue-500" /> Submissions List
          </h2>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading submissions...</div>
        ) : submissions.length === 0 ? (
          <div className="m-4 rounded-xl border-[3px] border-amber-600 bg-amber-50 p-8 text-center text-base font-bold text-amber-900">No submissions found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm text-left text-slate-700">
              <thead className="bg-slate-100 text-slate-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Assignment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Feedback</th>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b hover:bg-slate-50 transition-colors duration-150"
                  >
                    <td className="px-4 py-3 font-medium">{s.studentId}</td>
                    <td className="px-4 py-3">{s.assignmentTitle || "—"}</td>
                    <td className="px-4 py-3">
                      {s.status === "graded" ? (
                        <span className="flex items-center gap-1 text-green-600">
                          <CheckCircle size={16} /> Graded
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-yellow-600">
                          <XCircle size={16} /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 w-64">
                      <textarea
                        defaultValue={s.feedback || ""}
                        onBlur={(e) => handleFeedbackSave(s.id, e.target.value)}
                        placeholder="Write feedback..."
                        className="w-full border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-primary text-slate-700"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={s.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline font-medium"
                      >
                        View File
                      </a>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {updating === s.id ? (
                        <span className="text-slate-500 text-sm">Saving...</span>
                      ) : (
                        <button
                          onClick={() =>
                            handleFeedbackSave(
                              s.id,
                              (document.querySelector(
                                `textarea[value='${s.feedback || ""}']`
                              ) as HTMLTextAreaElement)?.value || ""
                            )
                          }
                          className="px-3 py-1 bg-primary text-white rounded-md hover:bg-primary transition flex items-center gap-1 mx-auto"
                        >
                          <Send size={14} /> Save
                        </button>
                      )}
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

export default TeacherFeedbackPage;
