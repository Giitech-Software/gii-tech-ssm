import { useEffect, useState } from "react";
import {
  getDepartments,
  addDepartment,
  updateDepartment,
  deleteDepartment,
} from "../../services/departmentService";

const DepartmentsPage = () => {
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [head, setHead] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const data = await getDepartments();
      setDepartments(data);
    } catch (err) {
      console.error("Error fetching departments:", err);
      alert("Error fetching departments. Check permissions or Firestore rules.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return alert("Please enter a department name.");

    try {
      if (editingId) {
        await updateDepartment(editingId, name, head);
        alert("Department updated successfully!");
      } else {
        await addDepartment(name, head);
        alert("Department added successfully!");
      }

      setName("");
      setHead("");
      setEditingId(null);
      await fetchDepartments();
    } catch (err: any) {
      console.error("Error saving department:", err);
      alert(`Failed to save department: ${err.message}`);
    }
  };

  const handleEdit = (dept: any) => {
    setEditingId(dept.id);
    setName(dept.name);
    setHead(dept.head);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this department?")) return;
    try {
      await deleteDepartment(id);
      await fetchDepartments();
      alert("Department deleted.");
    } catch (err: any) {
      alert(`Failed to delete department: ${err.message}`);
    }
  };

  if (loading) return <div className="p-4">Loading departments...</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><p className="eyebrow">Academic operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Manage departments</h1><p className="mt-1 text-sm text-slate-500">Maintain departments and their responsible heads.</p></div>

      {/* Form */}
      <form onSubmit={handleAddOrUpdate} className="rounded-2xl border-[3px] border-indigo-600 bg-indigo-50/30 p-4 shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Department Name"
            className="input border-2 border-slate-300 bg-white shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <input
            type="text"
            value={head}
            onChange={(e) => setHead(e.target.value)}
            placeholder="Department Head"
            className="input border-2 border-slate-300 bg-white shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <button
          type="submit"
          className="btn-primary"
        >
          {editingId ? "Save Changes" : "Add Department"}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setName("");
              setHead("");
            }}
            className="ml-2 text-slate-500 hover:underline"
          >
            Cancel
          </button>
        )}
      </form>

      {/* Table */}
      <div className="table-container rounded-2xl border-[3px] border-slate-600 bg-white shadow-lg"><table className="min-w-[720px]">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="border-b-2 border-slate-300 bg-slate-100 p-2 text-xs uppercase tracking-wide text-slate-600">ID</th>
            <th className="border-b-2 border-slate-300 bg-slate-100 p-2 text-xs uppercase tracking-wide text-slate-600">Name</th>
            <th className="border-b-2 border-slate-300 bg-slate-100 p-2 text-xs uppercase tracking-wide text-slate-600">Head</th>
            <th className="border-b-2 border-slate-300 bg-slate-100 p-2 text-xs uppercase tracking-wide text-slate-600">Actions</th>
          </tr>
        </thead>
        <tbody>
          {departments.map((dept) => (
            <tr key={dept.id} className="border-b border-slate-200 hover:bg-indigo-50/40">
              <td className="bg-slate-50 p-2 text-sm text-slate-500">{dept.id}</td>
              <td className="bg-white p-2 font-semibold text-slate-800">{dept.name}</td>
              <td className="bg-indigo-50/30 p-2 text-slate-700">{dept.head || "-"}</td>
              <td className="bg-white p-2">
                <button
                  onClick={() => handleEdit(dept)}
                  className="text-blue-500 hover:underline mr-2"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(dept.id)}
                  className="text-red-500 hover:underline"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {departments.length === 0 && (
            <tr>
              <td colSpan={4} className="p-3 text-center text-slate-500">
                No departments found.
              </td>
            </tr>
          )}
        </tbody>
      </table></div>
    </div>
  );
};

export default DepartmentsPage;
