import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Label,
} from "recharts";
import {
  getAttendanceByClass,
  markAttendanceForClass,
  getStudentsByClass, // ✅ new helper (add this to AttendanceService or StudentService)
} from "../../services/AttendanceService";
import { fetchClasses } from "../../services/ClassService";
import { exportToCSV, exportToPDF } from "../Admin/reports/utils/reportExports";
import { useAuth } from "../../contexts/AuthContext";

export default function TeacherAttendancePage() {
  const { user } = useAuth();
  const [attendanceData, setAttendanceData] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [attendanceMode, setAttendanceMode] = useState<"check-in" | "check-out">("check-in");
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split("T")[0]);

  const [classOptions, setClassOptions] = useState<{ id: string; name?: string; classId?: string }[]>([]);

  useEffect(() => {
    fetchClasses()
      .then((classes) => setClassOptions(classes as { id: string; name?: string; classId?: string }[]))
      .catch((err) => {
        console.error("Failed to fetch classes:", err);
        setError("Failed to load classes.");
      });
  }, []);

  const loadAttendance = async () => {
    if (!selectedClass) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const data = await getAttendanceByClass(selectedClass);
      setAttendanceData(data || []);
    } catch (err: any) {
      console.error("Failed to fetch attendance:", err);
      setError("Failed to fetch attendance data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedClass) loadAttendance();
  }, [selectedClass]);

  const handleExportCSV = () => {
    exportToCSV(attendanceData, `Attendance_${selectedClass}`);
  };

  const handleExportPDF = () => {
    exportToPDF(attendanceData, `Attendance_${selectedClass}`);
  };

  // ✅ Start marking mode
  const handleStartMarking = async () => {
    setMarking(true);
    setMessage(null);

    try {
      setLoading(true);
      const students = await getStudentsByClass(selectedClass); // fetch from backend
      setAttendanceData(
        students.map((s: any) => ({
          studentId: s.studentId,
          studentName: s.studentName,
          date: attendanceDate,
          status: "Pending",
        }))
      );
    } catch (err) {
      console.error(err);
      setError("Failed to load students for this class.");
      setMarking(false);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Change single student’s status
  const handleStatusChange = (index: number, status: string) => {
    const updated = [...attendanceData];
    updated[index].status = status;
    setAttendanceData(updated);
  };

  // ✅ Quick Mark All
  const handleMarkAll = (status: "Present" | "Absent" | "Late" | "Excused") => {
    const updated = attendanceData.map((s) => ({
      ...s,
      status,
    }));
    setAttendanceData(updated);
  };

  // ✅ Submit attendance
  const handleSubmitAttendance = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    const records = attendanceData.filter(
      (record) => record.studentId && ["Present", "Absent", "Late", "Excused"].includes(record.status)
    );
    if (records.length !== attendanceData.length) {
      setError("Mark every student as present or absent before submitting.");
      setLoading(false);
      return;
    }
    try {
      await markAttendanceForClass(selectedClass, records, user?.uid || "", attendanceMode, attendanceDate);
      setMarking(false);
      await loadAttendance();
      setMessage("✅ Attendance submitted successfully!");
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error(err);
      setError("Failed to submit attendance.");
    } finally {
      setLoading(false);
    }
  };

  // ✅ Attendance summary
  const attendanceSummary = Object.values(
    attendanceData.reduce((acc: any, record) => {
      const { studentName, status } = record;
      if (!acc[studentName])
        acc[studentName] = { studentName, present: 0, total: 0 };
      acc[studentName].total += 1;
      if (status === "Present" || status === "Late") acc[studentName].present += 1;
      return acc;
    }, {})
  ).map((item: any) => ({
    name: item.studentName,
    attendance: ((item.present / item.total) * 100).toFixed(1),
  }));

  // ✅ Pie data
  const totalPresent = attendanceData.filter((r) => r.status === "Present").length;
  const totalLate = attendanceData.filter((r) => r.status === "Late").length;
  const totalExcused = attendanceData.filter((r) => r.status === "Excused").length;
  const totalAbsent = attendanceData.filter((r) => r.status === "Absent").length;
  const totalRecords = totalPresent + totalAbsent;
  const overallPercent = totalRecords
    ? ((totalPresent / totalRecords) * 100).toFixed(1)
    : "0";

  const pieData = [
    { name: "Present", value: totalPresent },
    { name: "Late", value: totalLate },
    { name: "Excused", value: totalExcused },
    { name: "Absent", value: totalAbsent },
  ];
  const COLORS = ["#22c55e", "#ef4444"];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><p className="eyebrow">Teaching operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">
        Attendance register
      </h1><p className="mt-1 text-sm text-slate-500">Review attendance, mark today’s register, and export class records.</p></div>

      {/* Class Selector */}
      <div className="rounded-xl border-[3px] border-amber-600 bg-white p-4 shadow-none grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="input w-full"
        >
          <option value="">Select a Class</option>
          {classOptions.map((cls) => (
            <option key={cls.id} value={cls.classId || cls.id}>
              {cls.name || cls.classId || cls.id}
            </option>
          ))}
        </select>

        <button
          onClick={loadAttendance}
          disabled={!selectedClass || loading}
          className="btn-primary w-full"
        >
          {loading ? "Loading..." : "View Attendance"}
        </button>

        <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="input w-full" aria-label="Attendance date" />

        <button
          onClick={handleStartMarking}
          disabled={!selectedClass}
          className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          Mark Attendance
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {/* Marking UI */}
      {marking && (
        <div className="teacher-attendance-marking rounded-xl border-[3px] border-emerald-600 bg-white p-4 shadow-none">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">
              Mark Attendance for {selectedClass}
            </h2>
            <div className="flex gap-2">
              <button onClick={() => setAttendanceMode("check-in")} className={`rounded-md px-3 py-1 text-sm font-semibold ${attendanceMode === "check-in" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"}`}>Check in</button>
              <button onClick={() => setAttendanceMode("check-out")} className={`rounded-md px-3 py-1 text-sm font-semibold ${attendanceMode === "check-out" ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}>Check out</button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleMarkAll("Present")}
                className="bg-green-600 text-white px-3 py-1 rounded-md hover:bg-green-700"
              >
                Mark All Present
              </button>
              <button
                onClick={() => handleMarkAll("Absent")}
                className="bg-red-600 text-white px-3 py-1 rounded-md hover:bg-red-700"
              >
                Mark All Absent
              </button>
              <button onClick={() => handleMarkAll("Excused")} className="bg-amber-500 text-white px-3 py-1 rounded-md hover:bg-amber-600">Mark All Excused</button>
            </div>
          </div>

          <table className="min-w-full">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="p-2 border">Student Name</th>
                <th className="p-2 border text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {attendanceData.map((student, index) => (
                <tr key={index} className="hover:bg-slate-50">
                  <td className="p-2 border">{student.studentName}</td>
                  <td className="p-2 border text-center">
                    <button
                      onClick={() => handleStatusChange(index, "Present")}
                      className={`px-3 py-1 rounded-md mr-2 ${
                        student.status === "Present"
                          ? "bg-green-600 text-white"
                          : "bg-slate-200"
                      }`}
                    >
                      Present
                    </button>
                    <button
                      onClick={() => handleStatusChange(index, "Absent")}
                      className={`px-3 py-1 rounded-md ${
                        student.status === "Absent"
                          ? "bg-red-600 text-white"
                          : "bg-slate-200"
                      }`}
                    >
                      Absent
                    </button>
                    <button onClick={() => handleStatusChange(index, "Late")} className={`px-3 py-1 rounded-md mr-2 ${student.status === "Late" ? "bg-amber-500 text-white" : "bg-slate-200"}`}>Late</button>
                    <button onClick={() => handleStatusChange(index, "Excused")} className={`px-3 py-1 rounded-md ${student.status === "Excused" ? "bg-blue-600 text-white" : "bg-slate-200"}`}>Excused</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mt-4 gap-3">
            <button
              onClick={() => setMarking(false)}
              className="bg-slate-300 px-4 py-2 rounded-md hover:bg-slate-400"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitAttendance}
              disabled={loading}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Submitting..." : "Submit Attendance"}
            </button>
          </div>
        </div>
      )}

      {/* Data Table + Charts */}
      {!marking && attendanceData.length > 0 && (
        <>
          {/* Table */}
          <div className="table-container rounded-xl border-[3px] border-violet-600 bg-white p-4 shadow-none">
            <table className="min-w-full">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="p-2 border">Student Name</th>
                  <th className="p-2 border">Date</th>
                  <th className="p-2 border">Status</th>
                </tr>
              </thead>
              <tbody>
                {attendanceData.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2 border">{item.studentName}</td>
                    <td className="p-2 border">{item.date}</td>
                    <td
                      className={`p-2 border font-semibold ${
                        item.status === "Present"
                          ? "text-green-600"
                          : "text-red-500"
                      }`}
                    >
                      {item.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={handleExportCSV}
                className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
              >
                Export CSV
              </button>
              <button
                onClick={handleExportPDF}
                className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
              >
                Export PDF
              </button>
            </div>
          </div>

          {/* Charts */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border-[3px] border-blue-600 bg-white p-4 shadow-none">
              <h2 className="text-lg font-semibold mb-4">
                Attendance Percentage by Student
              </h2>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={attendanceSummary}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: any) => `${v}%`} />
                  <Legend />
                  <Bar dataKey="attendance" fill="#3b82f6" name="Attendance %" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border-[3px] border-rose-600 bg-white p-4 shadow-none">
              <h2 className="text-lg font-semibold mb-4">
                Class Attendance Summary
              </h2>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={70}
                    dataKey="value"
                  >
                    {pieData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                    <Label
                      value={`${overallPercent}% Present`}
                      position="center"
                      fill="#111827"
                      style={{ fontSize: "18px", fontWeight: "600" }}
                    />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
