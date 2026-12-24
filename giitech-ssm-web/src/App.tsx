import { BrowserRouter as Router, Link, Navigate, Outlet, Route, Routes } from "react-router-dom";
import type { JSX } from "react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Login from "./pages/BrandedLogin";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import Signup from "./pages/SuperAdmin/CreateUser";
import CreatePortalAccountPage from "./pages/Admin/CreatePortalAccountPage";
import FeesPage from "./pages/Admin/FeesPage";
import FinanceLedgerPage from "./pages/Admin/FinanceLedgerPage";
import DepartmentsPage from "./pages/Admin/DepartmentsPage";
import ClassesPage from "./pages/Admin/ClassesPage";
import StreamPage from "./pages/Admin/StreamsPage";
import StudentsDirectoryPage from "./pages/Admin/StudentsDirectoryPage";
import StaffDirectoryPage from "./pages/Admin/StaffDirectoryPage";
import ParentsDirectoryPage from "./pages/Admin/ParentsDirectoryPage";
import ActivityLogsPage from "./pages/Admin/ActivityLogsPage";
import CommunicationsPage from "./pages/Admin/CommunicationsPage";
import BulkMessagingPage from "./pages/Admin/BulkMessagingPage";
import MessagingSettingsPage from "./pages/Admin/MessagingSettingsPage";
import PromotionsPage from "./pages/Admin/PromotionsPage";
import AssessmentManagementPage from "./pages/Admin/AssessmentManagementPage";
import ReportPublishingPage from "./pages/Admin/ReportPublishingPage";
import IdentityLinksPage from "./pages/Admin/IdentityLinksPage";
import TechnicalVocationalWorkspacePage from "./pages/Admin/TechnicalVocationalWorkspacePage";
import ApprenticeshipManagementPage from "./pages/Admin/ApprenticeshipManagementPage";
import TechnicalCertificationPage from "./pages/Admin/TechnicalCertificationPage";
import TechnicalVocationalReportsPage from "./pages/Admin/TechnicalVocationalReportsPage";
import TechnicalApprovalPage from "./pages/Admin/TechnicalApprovalPage";
import TechnicalEvidencePage from "./pages/Admin/TechnicalEvidencePage";
import TechnicalEligibilityPage from "./pages/Admin/TechnicalEligibilityPage";
import TechnicalAnalyticsPage from "./pages/Admin/TechnicalAnalyticsPage";
import PublicCertificateVerificationPage from "./pages/PublicCertificateVerificationPage";
import AnnouncementsPage from "./pages/Shared/AnnouncementsPage";
import CalendarPage from "./pages/Shared/CalendarPage";
import NotificationsPage from "./pages/Shared/NotificationsPage";
import UserManagementPage from "./pages/SuperAdmin/UserManagementPage";
import ReportsPage from "./pages/Admin/ReportsPage";
import StudentReport from "./pages/Admin/reports/StudentReport";
import PerformanceReport from "./pages/Admin/reports/PerformanceReport";
import AttendanceReport from "./pages/Admin/reports/AttendanceReport";
import StudentReportCard from "./pages/Admin/reports/StudentReportCard";
import SuperAdminDashboard from "./pages/SuperAdmin/SuperAdminDashboard";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import TeacherDashboard from "./pages/Teacher/TeacherDashboard";
import StudentDashboard from "./pages/Student/StudentDashboard";
import ParentDashboard from "./pages/Parent/ParentDashboard";
import StudentGradesPage from "./pages/Student/StudentGradesPage";
import StudentFeesPage from "./pages/Student/StudentFeesPage";
import StudentReportsPage from "./pages/Student/StudentReportsPage";
import StudentAttendancePage from "./pages/Student/StudentAttendancePage";
import AssignmentsListPage from "./pages/Student/AssignmentsListPage";
import SubmissionsPage from "./pages/Student/SubmissionsPage";
import ParentPerformancePage from "./pages/Parent/ParentPerformancePage";
import ParentAttendancePage from "./pages/Parent/ParentAttendancePage";
import ParentNotificationsPage from "./pages/Parent/ParentNotificationsPage";
import ParentReportsPage from "./pages/Parent/ParentReportsPage";
import ParentMessagesPage from "./pages/Parent/ParentMessagesPage";
import ParentFeesPage from "./pages/Parent/ParentFeesPage";
import TeacherAssignmentsPage from "./pages/Teacher/TeacherAssignmentsPage";
import TeacherGradesPage from "./pages/Teacher/TeacherGradesPage";
import TeacherViewSubmissionsPage from "./pages/Teacher/TeacherViewSubmissionsPage";
import GradeSummaryReportPage from "./pages/Teacher/GradeSummaryReportPage";
import TeacherAttendancePage from "./pages/Teacher/TeacherAttendancePage";
import TeacherFeedbackPage from "./pages/Teacher/TeacherFeedbackPage";
import TeacherMessagesPage from "./pages/Teacher/TeacherMessagesPage";
import TeacherExamGradesPage from "./pages/Teacher/TeacherExamGradesPage";
import SharedLayout from "./components/SharedLayout";
import AcademicYearsPage from "./pages/Admin/AcademicYearsPage";
import StaffDashboard from "./pages/Staff/StaffDashboard";
import StaffAttendancePage from "./pages/Staff/StaffAttendancePage";
import StaffIdAttendancePage from "./pages/Staff/StaffIdAttendancePage";
import AttendanceHubPage from "./pages/Staff/AttendanceHubPage";
import StaffQrVerificationPage from "./pages/Staff/StaffQrVerificationPage";
import StaffAttendanceInspectionPage from "./pages/Staff/StaffAttendanceInspectionPage";
import StaffFaceVerificationPage from "./pages/Staff/StaffFaceVerificationPage";
import StaffAttendanceDayGate from "./components/StaffAttendanceDayGate";
import StaffAttendanceReportPage from "./pages/Admin/StaffAttendanceReportPage";
import QrAttendancePage from "./pages/Shared/QrAttendancePage";
import StudentQrIdentityPage from "./pages/Admin/StudentQrIdentityPage";
import AttendanceAnalyticsV2Page from "./pages/Admin/AttendanceAnalyticsV2Page";
import EnterpriseAnalyticsPage from "./pages/Admin/EnterpriseAnalyticsPage";
import InstitutionalAiPage from "./pages/Admin/InstitutionalAiPage";
import AiGovernancePage from "./pages/SuperAdmin/AiGovernancePage";
import NotificationPreferencesPage from "./pages/Shared/NotificationPreferencesPage";
import TeacherMaterialsPage from "./pages/Teacher/TeacherMaterialsPage";
import LearningMaterialsPage from "./pages/Student/LearningMaterialsPage";
import TeacherAssessmentSummaryPage from "./pages/Teacher/TeacherAssessmentSummaryPage";
import GradingConfigurationPage from "./pages/Admin/GradingConfigurationPage";
import RankingsPage from "./pages/Admin/RankingsPage";
import PaymentIntentsPage from "./pages/Admin/PaymentIntentsPage";
import AiAssessmentReviewPage from "./pages/Teacher/AiAssessmentReviewPage";
import TeacherAiAnalysisPage from "./pages/Teacher/TeacherAiAnalysisPage";
import AiAssessmentAuditPage from "./pages/Admin/AiAssessmentAuditPage";
import AiUsageSettingsPage from "./pages/Admin/AiUsageSettingsPage";
import AiUsageReportPage from "./pages/Admin/AiUsageReportPage";
import AiCostSettingsPage from "./pages/Admin/AiCostSettingsPage";
import AiBudgetAlertsPage from "./pages/Admin/AiBudgetAlertsPage";
import AiMonthlyCostReportPage from "./pages/Admin/AiMonthlyCostReportPage";
import LibraryPage from "./pages/Admin/LibraryWorkspacePage";
import StaffFinancePage from "./pages/Admin/StaffFinancePage";
import StaffLoanRepaymentsPage from "./pages/Admin/StaffLoanRepaymentsPage";
import StaffFinanceSelfServicePage from "./pages/Staff/StaffFinancePage";
import StaffFinanceReportPage from "./pages/Admin/StaffFinanceReportPage";
import StaffPayrollPublishingPage from "./pages/Admin/StaffPayrollPublishingPage";
import StaffPayslipsPage from "./pages/Staff/StaffPayslipsPage";
import StaffPayrollPrintPage from "./pages/Admin/StaffPayrollPrintPage";
import StaffAttendanceSettingsPage from "./pages/Admin/StaffAttendanceSettingsPage";
import StaffQrIdentityPage from "./pages/Admin/StaffQrIdentityPage";
import StaffMovementReportPage from "./pages/Admin/StaffMovementReportPage";
import LibraryRecordsPage from "./pages/Student/LibraryRecordsPage";
import ClassSubjectSetupPage from "./pages/Admin/ClassSubjectSetupPage";
import TermCommentsPage from "./pages/Admin/TermCommentsPage";
import ReportApprovalPage from "./pages/Admin/ReportApprovalPage";
import ReportReadinessPage from "./pages/Admin/ReportReadinessPage";
import AttendanceFaceEnrollmentPage from "./pages/Admin/AttendanceFaceEnrollmentPage";
import AttendanceWorkspacePage from "./pages/Admin/AttendanceWorkspacePage";
import ArchivePage from "./pages/Admin/ArchivePage";
import GraduationArchivePage from "./pages/Admin/GraduationArchivePage";
import SignupPage from "./pages/Signup";
import SignupRequestsPage from "./pages/Admin/SignupRequestsPage";
import CreateSchoolPage from "./pages/SuperAdmin/CreateSchoolPage";
import SchoolManagementPage from "./pages/SuperAdmin/SchoolManagementPage";
import SchoolBrandingPage from "./pages/Admin/SchoolBrandingPage";
import AppLoadingScreen from "./components/AppLoadingScreen";
import PublicHome from "./pages/PublicHome";
import Seo from "./components/Seo";

function LoadingScreen() {
  return <AppLoadingScreen />;
}

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RoleProtectedRoute({ allowedRoles }: { allowedRoles: string[] }) {
  const { user, role, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!role || !allowedRoles.includes(role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RoleRouter() {
  const { role } = useAuth();

  switch (role) {
    case "superadmin":
      return <SuperAdminDashboard />;
    case "admin":
      return <AdminDashboard />;
    case "teacher":
      return <TeacherDashboard />;
    case "student":
      return <StudentDashboard />;
    case "parent":
      return <ParentDashboard />;
    case "staff":
      return <StaffDashboard />;
    default:
      return <div className="p-6 text-red-600">No role assigned. Contact your administrator.</div>;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<><Seo title="Sign in | ASTEM-SSM" description="Secure sign in for ASTEM-SSM school management." path="/login" /><Login /></>} />
          <Route path="/" element={<PublicHome />} />
          <Route path="/reset-password" element={<><Seo title="Reset password | ASTEM-SSM" description="Reset your ASTEM-SSM account password." path="/reset-password" /><ResetPasswordPage /></>} />
          <Route path="/verify/certificate/:certificateId" element={<PublicCertificateVerificationPage />} />
          <Route path="/signup" element={<div className="relative"><Link to="/login" className="fixed left-5 top-5 z-10 rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow">Back to login</Link><SignupPage /></div>} />

          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <SharedLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<RoleRouter />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="notification-preferences" element={<NotificationPreferencesPage />} />
            <Route path="my-attendance" element={<StaffAttendancePage />} />

            <Route element={<RoleProtectedRoute allowedRoles={["superadmin"]} />}>
              <Route path="superadmin" element={<SuperAdminDashboard />} />
              <Route path="superadmin/users" element={<UserManagementPage />} />
              <Route path="superadmin/create-user" element={<CreatePortalAccountPage />} />
              <Route path="superadmin/create-school" element={<CreateSchoolPage />} />
              <Route path="superadmin/schools" element={<SchoolManagementPage />} />
              <Route path="superadmin/ai-governance" element={<AiGovernancePage />} />
            </Route>
            <Route element={<RoleProtectedRoute allowedRoles={["admin", "superadmin"]} />}>
              <Route path="admin/create-user" element={<CreatePortalAccountPage />} />
              <Route path="admin/create-student" element={<Signup key="admin-create-student" initialRole="student" />} />
              <Route path="admin/school-branding" element={<SchoolBrandingPage />} />
            <Route path="admin/technical-vocational" element={<TechnicalVocationalWorkspacePage />} />
            <Route path="admin/apprenticeships" element={<ApprenticeshipManagementPage />} />
            <Route path="admin/technical-certifications" element={<TechnicalCertificationPage />} />
            <Route path="admin/technical-vocational-reports" element={<TechnicalVocationalReportsPage />} />
            <Route path="admin/technical-approvals" element={<TechnicalApprovalPage />} />
            <Route path="admin/technical-evidence" element={<TechnicalEvidencePage />} />
            <Route path="admin/technical-eligibility" element={<TechnicalEligibilityPage />} />
            <Route path="admin/technical-analytics" element={<TechnicalAnalyticsPage />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["staff", "teacher"]} />}>
              <Route path="staff/qr-attendance" element={<StaffAttendanceDayGate><StaffQrVerificationPage /></StaffAttendanceDayGate>} />
              <Route path="staff/face-attendance" element={<StaffAttendanceDayGate><StaffFaceVerificationPage /></StaffAttendanceDayGate>} />
              <Route path="staff/attendance-inspection" element={<StaffAttendanceInspectionPage />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["staff"]} />}>
              <Route path="staff" element={<StaffDashboard />} />
              <Route path="staff/attendance" element={<AttendanceHubPage />} />
              <Route path="staff/id-attendance" element={<StaffIdAttendancePage />} />
              <Route path="staff/messages" element={<TeacherMessagesPage />} />
              <Route path="staff/library" element={<LibraryRecordsPage />} />
              <Route path="staff/finance" element={<StaffFinanceSelfServicePage />} />
              <Route path="staff/attendance-capture" element={<StaffAttendanceDayGate><StaffAttendancePage /></StaffAttendanceDayGate>} />
              <Route path="staff/payslips" element={<StaffPayslipsPage />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["superadmin", "admin"]} />}>
              <Route path="admin" element={<AdminDashboard />} />
              <Route path="admin/departments" element={<DepartmentsPage />} />
              <Route path="admin/academic-years" element={<AcademicYearsPage />} />
              <Route path="admin/classes" element={<ClassesPage />} />
              <Route path="admin/class-subjects" element={<ClassSubjectSetupPage />} />
              <Route path="admin/term-comments" element={<TermCommentsPage />} />
              <Route path="admin/report-approval" element={<ReportApprovalPage />} />
              <Route path="admin/report-readiness" element={<ReportReadinessPage />} />
              <Route path="admin/streams" element={<StreamPage />} />
              <Route path="admin/students" element={<StudentsDirectoryPage />} />
              <Route path="admin/staff" element={<StaffDirectoryPage />} />
            <Route path="admin/parents" element={<ParentsDirectoryPage />} />
              <Route path="admin/staff-payroll-print" element={<StaffPayrollPrintPage />} />
              <Route path="admin/create-staff" element={<Signup key="admin-create-staff" initialRole="staff" />} />
              <Route path="admin/staff-attendance" element={<StaffAttendanceReportPage />} />
              <Route path="admin/attendance" element={<Navigate to="/admin/student-attendance" replace />} />
              <Route path="admin/student-attendance" element={<AttendanceWorkspacePage section="student" />} />
              <Route path="admin/staff-attendance-workspace" element={<AttendanceWorkspacePage section="staff" />} />
              <Route path="admin/attendance-administration" element={<AttendanceWorkspacePage section="administration" />} />
              <Route path="admin/take-attendance" element={<TeacherAttendancePage />} />
              <Route path="admin/archive" element={<ArchivePage />} />
              <Route path="admin/messaging-settings" element={<MessagingSettingsPage />} />
              <Route path="admin/graduation-archive" element={<GraduationArchivePage />} />
              <Route path="admin/qr-attendance" element={<QrAttendancePage />} />
              <Route path="admin/qr-identities" element={<StudentQrIdentityPage />} />
              <Route path="admin/attendance-analytics" element={<AttendanceAnalyticsV2Page />} />
              <Route path="admin/institutional-analytics" element={<EnterpriseAnalyticsPage />} />
              <Route path="admin/institutional-ai" element={<InstitutionalAiPage />} />
              <Route path="admin/grading" element={<GradingConfigurationPage />} />
              <Route path="admin/rankings" element={<RankingsPage />} />
              <Route path="admin/payment-intents" element={<PaymentIntentsPage />} />
              <Route path="admin/ai-audit" element={<AiAssessmentAuditPage />} />
              <Route path="admin/ai-settings" element={<AiUsageSettingsPage />} />
              <Route path="admin/ai-usage" element={<AiUsageReportPage />} />
              <Route path="admin/ai-costs" element={<AiCostSettingsPage />} />
              <Route path="admin/ai-alerts" element={<AiBudgetAlertsPage />} />
              <Route path="admin/ai-monthly-costs" element={<AiMonthlyCostReportPage />} />
              <Route path="admin/activity" element={<ActivityLogsPage />} />
              <Route path="admin/communications" element={<CommunicationsPage />} />
              <Route path="admin/messages" element={<TeacherMessagesPage />} />
              <Route path="admin/bulk-messaging" element={<BulkMessagingPage />} />
              <Route path="admin/promotions" element={<PromotionsPage />} />
              <Route path="admin/assessments" element={<AssessmentManagementPage />} />
              <Route path="admin/report-publishing" element={<ReportPublishingPage />} />
              <Route path="admin/identity-links" element={<IdentityLinksPage />} />
              <Route path="admin/signup-requests" element={<SignupRequestsPage />} />
              <Route path="admin/fees" element={<FeesPage />} />
              <Route path="admin/finance" element={<FinanceLedgerPage />} />
              <Route path="admin/library" element={<LibraryPage />} />
              <Route path="admin/library/add" element={<LibraryPage />} />
              <Route path="admin/library/issue" element={<LibraryPage />} />
              <Route path="admin/library/activity" element={<LibraryPage />} />
              <Route path="admin/staff-finance" element={<StaffFinancePage />} />
              <Route path="admin/staff-loan-repayments" element={<StaffLoanRepaymentsPage />} />
              <Route path="admin/staff-finance-reports" element={<StaffFinanceReportPage />} />
              <Route path="admin/staff-payroll-publishing" element={<StaffPayrollPublishingPage />} />
              <Route path="admin/staff-attendance-settings" element={<StaffAttendanceSettingsPage />} />
              <Route path="admin/staff-qr-identities" element={<StaffQrIdentityPage />} />
              <Route path="admin/staff-movement-report" element={<StaffMovementReportPage />} />
              <Route path="admin/face-enrollment" element={<AttendanceFaceEnrollmentPage />} />
              <Route path="admin/reports" element={<ReportsPage />} />
              <Route path="admin/reports/student" element={<StudentReport />} />
              <Route path="admin/reports/performance" element={<PerformanceReport />} />
              <Route path="admin/reports/attendance" element={<AttendanceReport />} />
              <Route path="admin/reports/report-card" element={<StudentReportCard />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["teacher", "admin", "superadmin"]} />}>
              <Route path="teacher" element={<TeacherDashboard />} />
              <Route path="teacher/assignments" element={<TeacherAssignmentsPage />} />
              <Route path="teacher/materials" element={<TeacherMaterialsPage />} />
              <Route path="teacher/assessment-summary" element={<TeacherAssessmentSummaryPage />} />
              <Route path="teacher/ai-review" element={<AiAssessmentReviewPage />} />
              <Route path="teacher/ai-analysis" element={<TeacherAiAnalysisPage />} />
              <Route path="teacher/submissions" element={<TeacherViewSubmissionsPage />} />
              <Route path="teacher/grades" element={<TeacherGradesPage />} />
              <Route path="teacher/exam-grades" element={<TeacherExamGradesPage />} />
              <Route path="teacher/gradebook" element={<TeacherGradesPage />} />
              <Route path="teacher/grade-summary" element={<GradeSummaryReportPage />} />
              <Route path="teacher/attendance" element={<TeacherAttendancePage />} />
            <Route path="teacher/my-attendance" element={<Navigate to="/my-attendance" replace />} />
              <Route path="teacher/learner-progress" element={<TermCommentsPage />} />
              <Route path="teacher/qr-attendance" element={<QrAttendancePage />} />
              <Route path="teacher/feedback" element={<TeacherFeedbackPage />} />
              <Route path="teacher/messages" element={<TeacherMessagesPage />} />
              <Route path="teacher/library" element={<LibraryRecordsPage />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["student"]} />}>
              <Route path="student" element={<StudentDashboard />} />
              <Route path="student/assignments" element={<AssignmentsListPage />} />
              <Route path="student/materials" element={<LearningMaterialsPage />} />
              <Route path="student/submissions" element={<SubmissionsPage />} />
              <Route path="student/grades" element={<StudentGradesPage />} />
              <Route path="student/fees" element={<StudentFeesPage />} />
              <Route path="student/reports" element={<StudentReportsPage />} />
              <Route path="student/attendance" element={<StudentAttendancePage />} />
              <Route path="student/library" element={<LibraryRecordsPage />} />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={["parent"]} />}>
              <Route path="parent" element={<ParentDashboard />} />
              <Route path="parent/performance" element={<ParentPerformancePage />} />
              <Route path="parent/attendance" element={<ParentAttendancePage />} />
              <Route path="parent/notifications" element={<ParentNotificationsPage />} />
              <Route path="parent/reports" element={<ParentReportsPage />} />
              <Route path="parent/messages" element={<ParentMessagesPage />} />
              <Route path="parent/fees" element={<ParentFeesPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
