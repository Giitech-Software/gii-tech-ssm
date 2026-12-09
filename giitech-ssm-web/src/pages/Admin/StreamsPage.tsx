import { useEffect, useState } from "react";
import { fetchStreams, addStream, updateStream, deleteStream } from "../../services/StreamService";
import { fetchClasses } from "../../services/ClassService"; // ✅ link to classes
import { PlusCircle, Trash2, Loader2, Pencil, X } from "lucide-react";

export default function StreamPage() {
  const [streams, setStreams] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [newStream, setNewStream] = useState({ name: "", classId: "" });
  const [classFilter, setClassFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // --- Load Streams and Classes ---
  const loadStreams = async () => {
    setLoading(true);
    try {
      const [streamsData, classesData] = await Promise.all([
        fetchStreams(),
        fetchClasses(),
      ]);
      setStreams(streamsData);
      setClasses(classesData);
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to load streams or classes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStreams();
  }, []);

  const filteredStreams = classFilter
    ? streams.filter((stream) => stream.classId === classFilter)
    : streams;

  // --- Add Stream ---
  const handleAddStream = async () => {
    if (!newStream.name.trim() || !newStream.classId.trim()) {
      setMessage("⚠️ Please select both Stream Name and Class");
      return;
    }

    try {
      setLoading(true);
      await addStream(newStream.name, newStream.classId);
      setNewStream({ name: "", classId: "" });
      setMessage("✅ Stream added successfully!");
      await loadStreams();
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to add stream");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  };

  const startEdit = (stream: any) => {
    setEditingId(stream.id);
    setNewStream({ name: stream.name || "", classId: stream.classId || "" });
    setMessage(`Editing ${stream.streamId || stream.id}`);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setNewStream({ name: "", classId: "" });
  };

  const handleUpdateStream = async () => {
    if (!editingId || !newStream.name.trim() || !newStream.classId.trim()) {
      setMessage("Please select both Stream Name and Class");
      return;
    }
    try {
      setLoading(true);
      await updateStream(editingId, newStream.name, newStream.classId);
      cancelEdit();
      setMessage("Stream updated successfully!");
      await loadStreams();
    } catch (err) {
      console.error(err);
      setMessage("Failed to update stream");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  };

  // --- Delete Stream ---
  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this stream?")) return;
    try {
      await deleteStream(id);
      setStreams(streams.filter((s) => s.id !== id));
      setMessage("🗑️ Stream deleted");
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to delete stream");
    } finally {
      setTimeout(() => setMessage(""), 3000);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><p className="eyebrow">Academic operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Manage streams</h1><p className="mt-1 text-sm text-slate-500">Organize streams within each class.</p></div>

      {message && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm font-medium text-primary">{message}</div>
      )}

      {/* --- Add Stream Form --- */}
      <div className="grid gap-3 rounded-2xl border-[3px] border-emerald-600 bg-emerald-50/30 p-4 shadow-lg md:grid-cols-[1fr_1fr_auto] md:items-end">
        <input
          type="text"
          placeholder="Stream Name"
          value={newStream.name}
          onChange={(e) => setNewStream({ ...newStream, name: e.target.value })}
          className="input border-2 border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />

        <select
          value={newStream.classId}
          onChange={(e) => setNewStream({ ...newStream, classId: e.target.value })}
          className="input border-2 border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        >
          <option value="">Select Class</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.classId}>
              {cls.classId} — {cls.name}
            </option>
          ))}
        </select>

        <button
          onClick={editingId ? handleUpdateStream : handleAddStream}
          className="btn-primary"
          disabled={loading}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : editingId ? <Pencil size={18} /> : <PlusCircle size={18} />}
          {editingId ? "Save Stream" : "Add Stream"}
        </button>
        {editingId && <button onClick={cancelEdit} className="rounded-xl border-2 border-slate-300 bg-white px-4 py-2 font-bold text-slate-700"><X size={18} /> Cancel</button>}
      </div>

      {/* --- Table --- */}
      {loading ? (
        <p className="text-slate-500">Loading streams...</p>
      ) : (
        <div>
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
          <label htmlFor="stream-class-filter" className="text-sm font-bold text-slate-700">Filter by class</label>
          <select id="stream-class-filter" value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="input min-w-64 border-2 border-slate-300 bg-white">
            <option value="">All classes</option>
            {classes.map((cls) => {
              const classId = cls.classId || cls.id;
              return <option key={classId} value={classId}>{classId} — {cls.name}</option>;
            })}
          </select>
          <span className="text-sm text-slate-500">{filteredStreams.length} stream{filteredStreams.length === 1 ? "" : "s"}</span>
        </div>
        <div className="table-container rounded-2xl border-[3px] border-emerald-600 bg-white shadow-lg"><table className="min-w-[820px] w-full">
          <thead className="bg-emerald-100 text-emerald-950">
            <tr>
              <th className="border-b-2 border-emerald-300 p-3 text-left">Stream ID</th>
              <th className="border-b-2 border-emerald-300 p-3 text-left">Stream Name</th>
              <th className="border-b-2 border-emerald-300 p-3 text-left">Class</th>
              <th className="border-b-2 border-emerald-300 p-3 text-left">Created</th>
              <th className="border-b-2 border-emerald-300 p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredStreams.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-slate-500">
                  {classFilter ? "No streams found for this class." : "No streams found."}
                </td>
              </tr>
            ) : (
              filteredStreams.map((stream) => {
                const relatedClass = classes.find(
                  (cls) => cls.classId === stream.classId
                );
                return (
                  <tr key={stream.id} className="border-b border-slate-200 hover:bg-emerald-50/50">
                    <td className="bg-slate-50 p-3 text-slate-500">{stream.streamId || stream.id}</td>
                    <td className="bg-white p-3 font-semibold text-slate-800">{editingId === stream.id ? <input autoFocus value={newStream.name} onChange={(event) => setNewStream({ ...newStream, name: event.target.value })} className="input w-full border-2 border-emerald-400 bg-white" /> : stream.name}</td>
                    <td className="bg-emerald-50/30 p-3">
                      {editingId === stream.id ? <select value={newStream.classId} onChange={(event) => setNewStream({ ...newStream, classId: event.target.value })} className="input w-full border-2 border-emerald-400 bg-white">{classes.map((cls) => { const classId = cls.classId || cls.id; return <option key={classId} value={classId}>{classId} — {cls.name}</option>; })}</select> : relatedClass
                        ? `${relatedClass.classId} — ${relatedClass.name}`
                        : stream.classId || "—"}
                    </td>
                    <td className="bg-white p-3 text-slate-600">
                      {stream.createdAt?.toDate
                        ? stream.createdAt.toDate().toLocaleString()
                        : "—"}
                    </td>
                    <td className="bg-white p-3">
                      {editingId === stream.id ? <><button type="button" onClick={() => void handleUpdateStream()} disabled={loading} className="mr-2 rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white disabled:opacity-50">Save</button><button type="button" onClick={cancelEdit} className="mr-2 rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100"><X size={16} /></button></> : <button
                        type="button"
                        onClick={() => startEdit(stream)}
                        className="mr-3 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold text-primary hover:bg-blue-50 hover:text-blue-800"
                      >
                        <Pencil size={16} /> Edit
                      </button>}
                      <button
                        onClick={() => handleDelete(stream.id)}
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
        </table></div></div>
      )}
    </div>
  );
}
