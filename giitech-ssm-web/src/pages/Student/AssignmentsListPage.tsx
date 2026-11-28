import { useEffect, useState } from "react";
import { db } from "../../firebaseConfig";
import { TENANT_ID } from "../../config/tenant";
import { useAuth } from "../../contexts/AuthContext";
import {
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import {
  Calendar,
  FileText,
  CheckCircle,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface Assignment {
  id: string;
  title: string;
  classId: string;
  dueDate?: any; // Firestore Timestamp or string
  status?: string;
  type?: "short-answer" | "objective" | "essay";
  questions?: { question: string; answer?: string; options?: string[] }[];
}

export default function AssignmentsListPage() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [className, setClassName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;

    const fetchAssignments = async () => {
      setLoading(true);
      try {
        // 1️⃣ Find student document by userId
        const studentQ = query(
          collection(db, "students"),
          where("userId", "==", user.uid)
        );
        const studentSnap = await getDocs(studentQ);

        if (studentSnap.empty) {
          setAssignments([]);
          setClassName("");
          setLoading(false);
          return;
        }

        const studentDoc = studentSnap.docs[0].data();
        const classId = studentDoc.classId;

        if (!classId) {
          setAssignments([]);
          setClassName("");
          setLoading(false);
          return;
        }

        // 2️⃣ Get class name using classId field (not doc ID)
        const classQ = query(
          collection(db, "classes"),
          where("classId", "==", classId)
        );
        const classSnap = await getDocs(classQ);
        if (!classSnap.empty) {
          const c = classSnap.docs[0].data() as any;
          setClassName(c.name || c.title || c.classId || "Unknown");
        } else {
          setClassName(classId);
        }

        // 3️⃣ Fetch assignments belonging to that class
        const assignmentQ = query(
          collection(db, "assignments"),
          where("tenantId", "==", TENANT_ID),
          where("classId", "==", classId)
        );
        const assignmentSnap = await getDocs(assignmentQ);

        const list = assignmentSnap.docs.map((d) => {
          const data = d.data() as Assignment;
          return { ...data, id: d.id };
        });
        setAssignments(list);
      } catch (err) {
        console.error("fetchAssignments error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAssignments();
  }, [user]);

  if (loading) {
    return (
      <div className="surface flex min-h-64 items-center justify-center text-sm text-slate-500">
        Loading assignments...
      </div>
    );
  }

  // 🔹 Convert Firestore timestamp or string safely
  const formatDate = (dateValue: any): string => {
    if (!dateValue) return "No due date";
    try {
      if (dateValue.toDate) {
        return dateValue.toDate().toLocaleDateString();
      } else {
        return new Date(dateValue).toLocaleDateString();
      }
    } catch {
      return "Invalid date";
    }
  };

  // 🔹 Stats
  const total = assignments.length;
  const now = new Date();
  const dueSoon = assignments.filter((a) => {
    if (!a.dueDate) return false;
    const due = a.dueDate.toDate ? a.dueDate.toDate() : new Date(a.dueDate);
    const diff = due.getTime() - now.getTime();
    return diff <= 3 * 24 * 60 * 60 * 1000 && diff > 0;
  }).length;
  const completed = assignments.filter((a) => a.status === "submitted").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><p className="eyebrow">Student portal</p><h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight text-dark">
        <FileText className="text-blue-600" /> Your Assignments
      </h1><p className="mt-2 text-sm text-slate-500">Keep track of classwork, deadlines, and submitted assignments.</p></header>

      {/* 🔹 Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard
          label="Total Assigned"
          value={total}
          icon={<FileText className="text-blue-600" size={36} />}
        />
        <StatCard
          label="Due Soon (3 days)"
          value={dueSoon}
          icon={<Clock className="text-yellow-500" size={36} />}
          color="text-yellow-600"
        />
        <StatCard
          label="Completed"
          value={completed}
          icon={<CheckCircle className="text-green-500" size={36} />}
          color="text-green-600"
        />
      </div>

      {/* 🔹 Assignment Cards */}
      {assignments.length === 0 ? (
        <div className="student-assignments-empty empty-state">
          <AlertTriangle className="mx-auto mb-3 text-yellow-500" size={40} />
          <p>No assignments found yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {assignments.map((a) => (
            <div
              key={a.id}
              className="student-assignment-card surface p-4 sm:p-5 shadow-none"
            >
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-semibold text-slate-800">
                  {a.title || "Untitled Assignment"}
                </h2>
                <CheckCircle
                  size={22}
                  className={
                    a.status === "submitted"
                      ? "text-green-500"
                      : "text-slate-300"
                  }
                />
              </div>

              <p className="text-sm text-slate-600 mb-2">
                Class:{" "}
                <span className="font-medium">
                  {className || a.classId || "Unknown"}
                </span>
              </p>

              <p className="text-sm text-slate-500 flex items-center gap-1">
                <Calendar size={16} /> {formatDate(a.dueDate)}
              </p>

              <div className="mt-4">
                <button
                  onClick={() =>
                    navigate(
                      `/student/submissions?assignmentId=${a.id}&classId=${a.classId}`
                    )
                  }
                  className="btn-primary w-full"
                >
                  View / Submit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* 🔹 Helper Components */
const StatCard = ({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color?: string;
}) => (
  <div className="student-assignment-stat surface flex items-center justify-between p-4 sm:p-5">
    <div>
      <p className="text-sm text-slate-500">{label}</p>
      <h3 className={`text-2xl font-bold ${color || "text-slate-800"}`}>
        {value}
      </h3>
    </div>
    {icon}
  </div>
);
