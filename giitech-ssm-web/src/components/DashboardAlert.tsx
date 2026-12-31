import { AlertTriangle, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { WorkflowNotification } from "../services/NotificationService";

export default function DashboardAlert({ alert, onDismiss }: { alert: WorkflowNotification; onDismiss?: () => void }) {
  const destination = `${alert.route || "/notifications"}?notification=${encodeURIComponent(alert.id)}`;
  return <div className="dashboard-alert-overlay" role="alert"><Link to={destination} className="dashboard-alert-card"><AlertTriangle className="dashboard-alert-icon shrink-0" size={23} aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block text-xs font-black uppercase tracking-[0.16em] text-red-700">Emergency alert</span><span className="mt-1 block text-base font-bold text-red-950">{alert.title}</span><span className="mt-1 block text-sm text-red-900">{alert.message}</span></span>{onDismiss && <button type="button" title="Dismiss alert" aria-label="Dismiss alert" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onDismiss(); }} className="z-10 shrink-0 rounded-full p-1 text-red-600 transition hover:bg-red-200 hover:text-red-900"><X size={19} /></button>}</Link></div>;
}
