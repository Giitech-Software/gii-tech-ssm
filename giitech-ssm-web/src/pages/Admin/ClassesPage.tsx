import { useEffect, useState } from "react";
import { fetchClasses, fetchClassTeachers, addClass, updateClass, assignClassTeacher, deleteClass } from "../../services/ClassService";
import { getDepartments } from "../../services/departmentService";
import { PlusCircle, Trash2, Loader2, Pencil, X } from "lucide-react";
import { formatUiDateTime } from "../../utils/dateFormatting";

export default function ClassesPage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [newClass, setNewClass] = useState({ name: "", departmentId: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // --- Load departments and classes ---
  const loadData = async () => {
    setLoading(true);
    try {
      const [deptData, classData, teacherData] = await Promise.all([
        getDepartments(),
        fetchClasses(),
        fetchClassTeachers(),
      ]);
      setDepartments(deptData);
      setClasses(classData);
      setTeachers(teacherData);
    } catch (err) {
      console.error("Error loading data:", err);
      setMessage("❌ Failed to load classes or departments");
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherChange = async (classRecord: any, teacherId: string) => {
    const teacher = teachers.find((item) => item.assignmentId === teacherId);
    try {
      await assignClassTeacher(classRecord.id, teacherId, teacher?.displayName || "");
      setClasses((current) => current.map((item) => item.id === classRecord.id
        ? { ...item, teacherId: teacherId || null, classTeacherId: teacherId || null, classTeacherName: teacher?.displayName || null }
        : item));
      setMessage("Class teacher assignment updated.");
    } catch (err) {
      console.error(err);
      setMessage("Failed to update class teacher.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // --- Add class ---
  const handleAddClass = async () => {
    if (!newClass.name.trim() || !newClass.departmentId.trim()) {
      setMessage("⚠️ Please enter Class Name and select Department");
      return;
    }

    try {
      setLoading(true);
      const department = departments.find(d => d.departmentId === newClass.departmentId);
      await addClass(newClass.name, newClass.departmentId, department?.name || '', department?.educationLevel || '');
      setNewClass({ name: "", departmentId: "" });
      setMessage("✅ Class added successfully!");
      await loadData();
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to add class");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  };

  const startEdit = (classRecord: any) => {
    setEditingId(classRecord.id);
    setNewClass({ name: classRecord.name || "", departmentId: classRecord.departmentId || "" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setNewClass({ name: "", departmentId: "" });
  };

  const handleUpdateClass = async () => {
    if (!editingId || !newClass.name.trim() || !newClass.departmentId.trim()) {
      setMessage("Please enter Class Name and select Department");
      return;
    }
    try {
      setLoading(true);
      const department = departments.find((item) => (item.departmentId || item.id) === newClass.departmentId);
      await updateClass(editingId, newClass.name, newClass.departmentId, department?.name || "", department?.educationLevel || "");
      cancelEdit();
      setMessage("Class updated successfully!");
      await loadData();
    } catch (err) {
      console.error(err);
      setMessage("Failed to update class");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  };

  // --- Delete class ---
  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this class?")) return;
    try {
      await deleteClass(id);
      setClasses(classes.filter((cls) => cls.id !== id));
      setMessage("🗑️ Class deleted");
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to delete class");
    } finally {
      setTimeout(() => setMessage(""), 3000);
    }
  };

  // --- UI ---
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><p className="eyebrow">Academic operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Manage classes</h1></div>

      {message && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm font-medium text-primary">{message}</div>
      )}

      {/* --- Add Class Form --- */}
      <div className="rounded-2xl border-[3px] border-violet-600 bg-violet-50/30 p-4 shadow-lg grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <input
          type="text"
          placeholder="Class Name"
          value={newClass.name}
          onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
          className="input min-w-[200px] flex-1 border-2 border-slate-300 bg-white shadow-sm focus:border-violet-600 focus:ring-2 focus:ring-violet-100"
        />

        <select
          value={newClass.departmentId}
          onChange={(e) => setNewClass({ ...newClass, departmentId: e.target.value })}
          className="input min-w-[200px] flex-1 border-2 border-slate-300 bg-white shadow-sm focus:border-violet-600 focus:ring-2 focus:ring-violet-100"
        >
          <option value="">Select Department</option>
          {departments.map((dept) => (
            <option key={dept.id} value={dept.departmentId || dept.id}>
              {dept.departmentId || dept.id} — {dept.name}
            </option>
          ))}
        </select>

        <button
          onClick={editingId ? handleUpdateClass : handleAddClass}
          className="btn-primary"
          disabled={loading}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : editingId ? <Pencil size={18} /> : <PlusCircle size={18} />}
          {editingId ? "Save Class" : "Add Class"}
        </button>
        {editingId && <button onClick={cancelEdit} className="rounded-xl border-2 border-slate-300 bg-white px-4 py-2 font-bold text-slate-700"><X size={18} /> Cancel</button>}
      </div>

      {/* --- Table --- */}
      {loading ? (
        <p className="text-slate-500">Loading classes...</p>
      ) : (
        <div className="table-container rounded-2xl border-[3px] border-violet-600 bg-white shadow-lg"><table className="min-w-[820px] w-full">
          <thead className="bg-violet-100 text-violet-950">
            <tr>
              <th className="border-b-2 border-violet-300 p-3 text-left">Class ID</th>
              <th className="border-b-2 border-violet-300 p-3 text-left">Class Name</th>
              <th className="border-b-2 border-violet-300 p-3 text-left">Department</th>
              <th className="border-b-2 border-violet-300 p-3 text-left">Class teacher</th>
              <th className="border-b-2 border-violet-300 p-3 text-left">Created</th>
              <th className="border-b-2 border-violet-300 p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {classes.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-slate-500">
                  No classes found.
                </td>
              </tr>
            ) : (
              classes.map((cls) => {
                const relatedDept = departments.find(
                  (d) => d.departmentId === cls.departmentId
                );
                return (
                  <tr key={cls.id} className="border-b border-slate-200 hover:bg-violet-50/50">
                    <td className="bg-slate-50 p-3 text-slate-500">{cls.classId || cls.id}</td>
                    <td className="bg-white p-3 font-semibold text-slate-800">{cls.name}</td>
                    <td className="bg-violet-50/30 p-3">
                      {relatedDept
                        ? `${relatedDept.departmentId} — ${relatedDept.name}`
                        : cls.departmentId || "—"}
                    </td>
                    <td className="bg-blue-50/30 p-3">
                      <select value={cls.teacherId || cls.classTeacherId || ""} onChange={(event) => void handleTeacherChange(cls, event.target.value)} className="w-full min-w-48 rounded-lg border border-blue-200 bg-white px-2 py-2 text-sm">
                        <option value="">Not assigned</option>
                        {teachers.map((teacher) => <option key={teacher.assignmentId} value={teacher.assignmentId}>{teacher.displayName}</option>)}
                      </select>
                    </td>
                    <td className="bg-white p-3 text-slate-600">
                      {cls.createdAt?.toDate
                        ? formatUiDateTime(cls.createdAt)
                        : "—"}
                    </td>
                    <td className="bg-white p-3">
                      <button
                        onClick={() => startEdit(cls)}
                        className="mr-3 inline-flex items-center gap-1 text-primary hover:text-blue-800"
                      >
                        <Pencil size={16} /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(cls.id)}
                        className="text-red-600 hover:text-red-800 flex items-center gap-1"
                      >
                        <Trash2 size={16} /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
