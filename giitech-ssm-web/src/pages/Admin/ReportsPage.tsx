// src/pages/Admin/ReportsPage.tsx
import React from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
} from "lucide-react";

const reports = [
  {
    title: "Learner Enrollment Report",
    description: "Review enrolled learners by department, class, stream, or individual learner.",
    icon: <FileText className="text-blue-600" size={36} />,
    path: "/admin/reports/student",
    color: "#2563EB",
  },
  {
    title: "Performance Report",
    description:
      "Analyze student academic performance and subject averages.",
    icon: <BarChart3 className="text-green-600" size={36} />,
    path: "/admin/reports/performance",
    color: "#10B981",
  },
  {
    title: "Attendance Report",
    description: "Track attendance patterns and absentee summaries.",
    icon: <ClipboardList className="text-orange-600" size={36} />,
    path: "/admin/reports/attendance",
    color: "#F59E0B",
  },
  {
    title: "Student Report Card",
    description: "Generate and view student report cards by term or class.",
    icon: <FileSpreadsheet className="text-purple-600" size={36} />,
    path: "/admin/reports/report-card",
    color: "#8B5CF6",
  },
];

const ReportsPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><p className="eyebrow">Insights and reporting</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Reports</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
        Access and manage all academic and administrative reports from one
        place.
      </p></div>

      {/* Report Cards Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {reports.map((report) => (
          <Link
            key={report.title}
            to={report.path}
            className="surface surface-hover rounded-l-xl border border-l-4 border-slate-200 bg-white p-5"
            style={{ borderLeftColor: report.color }}
          >
            <div className="flex flex-col items-start space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl shadow-sm" style={{ backgroundColor: `${report.color}18` }}>
                {report.icon}
              </div>
              <h2 className="text-lg font-semibold text-slate-800">
                {report.title}
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                {report.description}
              </p>
              <span className="mt-3 text-sm font-bold text-primary hover:underline">
                View Report →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default ReportsPage;
