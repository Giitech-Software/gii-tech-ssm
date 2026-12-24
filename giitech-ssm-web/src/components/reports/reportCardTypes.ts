export type ReportCardSubject = {
  name: string;
  mark?: number;
  classScore?: number;
  examScore?: number;
  finalScore?: number;
  grade?: string;
  remark?: string;
};

export type ReportCardModel = {
  schoolName?: string;
  schoolLogoUrl?: string;
  schoolLogoStoragePath?: string;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolContactEmail?: string;
  schoolCode?: string;
  schoolMotto?: string;
  studentName: string;
  studentId: string;
  studentPhotoUrl?: string;
  educationLevel?: string;
  className?: string;
  streamName?: string;
  departmentName?: string;
  term?: string;
  termName?: string;
  academicYear?: string;
  subjects: ReportCardSubject[];
  gradingBands?: { grade: string; label: string; min: number; max: number; points: number }[];
  classScoreWeight?: number;
  examScoreWeight?: number;
  average?: number;
  averageGrade?: number;
  rank?: number | null;
  rankedStudents?: number;
  attendance?: { present?: number; total?: number };
  positions?: {
    class?: { position: number; total: number } | null;
    stream?: { position: number; total: number } | null;
    department?: { position: number; total: number } | null;
    overall?: { position: number; total: number } | null;
  };
  interests?: string;
  strengths?: string;
  weaknesses?: string;
  interventions?: string;
  nextSteps?: string;
  conductRemark?: string;
  attendanceRemark?: string;
  classTeacherName?: string;
  schoolHeadName?: string;
  schoolHeadTitle?: string;
  schoolSignatureUrl?: string;
  schoolSignatureStoragePath?: string;
  studentPhotoStoragePath?: string;
};

export type ReportCardSource = Partial<ReportCardModel> & {
  averageGrade?: number;
  term?: string;
};

export const toReportCardModel = (source: ReportCardSource): ReportCardModel => ({
  ...source,
  studentName: String(source.studentName || "Unknown learner"),
  studentId: String(source.studentId || "N/A"),
  termName: String(source.termName || source.term || "N/A"),
  academicYear: String(source.academicYear || "N/A"),
  subjects: Array.isArray(source.subjects) ? source.subjects : [],
  average: Number(source.average ?? source.averageGrade ?? 0),
  strengths: source.strengths || source.interests,
  attendance: {
    present: Number(source.attendance?.present || 0),
    total: Number(source.attendance?.total || 0),
  },
});
