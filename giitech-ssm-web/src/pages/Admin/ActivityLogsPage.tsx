import { useEffect, useMemo, useState } from "react";
import { Activity, RefreshCw, Search } from "lucide-react";
import { Timestamp } from "firebase/firestore";
import { fetchRecentActivityLogs, type ActivityLogRecord } from "../../services/ActivityLogService";

const formatDate = (value?: Timestamp | string) => {
  if (!value) return "-";
  const date = value instanceof Timestamp ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString();
};

const detailSummary = (details?: Record<string, unknown>) => {
  if (!details) return "-";
  const values = Object.entries(details).slice(0, 3);
  return values.length ? values.map(([key, value]) => `${key}: ${String(value)}`).join(" | ") : "-";
};

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = async () => {
    setLoading(true);
    setError("");
    try {
      setLogs(await fetchRecentActivityLogs());
    } catch (loadError) {
      console.error(loadError);
      setError("Unable to load activity logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return logs;
    return logs.filter((log) =>
      `${log.action} ${log.userId || ""} ${detailSummary(log.details)}`.toLowerCase().includes(term)
    );
  }, [logs, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">School administration and audit</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Activity logs</h1>
          <p className="mt-1 text-sm text-slate-500">Review recent administrative and profile actions.</p>
        </div>
        <button onClick={loadLogs} disabled={loading} className="flex items-center gap-2 rounded-xl border-2 border-indigo-600 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-indigo-50 disabled:opacity-60">
          <RefreshCw className={loading ? "animate-spin" : ""} size={16} /> Refresh
        </button>
      </div>
      <label className="relative block max-w-md">
        <Search className="absolute left-3 top-2.5 text-slate-400" size={17} />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search action, user, or details" className="input border-2 border-slate-300 bg-white pl-9 shadow-sm focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100" />
      </label>
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="table-container rounded-2xl border-[3px] border-indigo-600 bg-white shadow-lg">
        <table className="min-w-[760px] text-left text-sm">
          <thead className="bg-indigo-50 text-xs uppercase text-indigo-950"><tr><th className="border-b-2 border-indigo-200 px-3 py-2">Timestamp</th><th className="border-b-2 border-indigo-200 px-3 py-2">Action</th><th className="border-b-2 border-indigo-200 px-3 py-2">User</th><th className="border-b-2 border-indigo-200 px-3 py-2">Details</th></tr></thead>
          <tbody className="divide-y">
            {!loading && filteredLogs.map((log) => <tr key={log.id} className="border-b border-slate-200 leading-4 hover:bg-indigo-50/40"><td className="whitespace-nowrap bg-slate-50 px-3 py-1 text-[11px] text-slate-500">{formatDate(log.createdAt)}</td><td className="bg-white px-3 py-1 text-xs font-medium text-slate-900">{log.action.replaceAll("_", " ")}</td><td className="bg-indigo-50/30 px-3 py-1 text-[11px] text-slate-600">{log.userId || "-"}</td><td className="bg-white px-3 py-1 text-[11px] text-slate-600">{detailSummary(log.details)}</td></tr>)}
            {loading && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">Loading activity logs...</td></tr>}
            {!loading && !filteredLogs.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500"><Activity className="mx-auto mb-2" size={20} />No activity records match the search.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
