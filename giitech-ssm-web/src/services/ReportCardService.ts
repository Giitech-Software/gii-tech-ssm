import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import type { QueryConstraint } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { calculateFinalScore, getGradingConfiguration, gradeForScore } from "./GradingConfigurationService";
import { calculateRankings } from "./RankingService";
import { fetchTermComments } from "./TermCommentsService";
import { TENANT_ID } from "../config/tenant";
import { getAcademicTerms, getAcademicYears } from "./AcademicYearService";

const inferEducationLevel = (value: unknown) => {
  const label = String(value || "").toLowerCase();
  if (/preschool|nursery|kindergarten|\bkg\b/.test(label)) return "preschool" as const;
  if (/primary|\bjhs\b|junior|basic/.test(label)) return "primary_jhs" as const;
  if (/\bshts\b|technical/.test(label)) return "shts" as const;
  if (/\bnvt\b|vocational|institute|trade/.test(label)) return "nvt" as const;
  if (/\bshs\b|senior/.test(label)) return "shs" as const;
  return undefined;
};

export interface ReportCardFilters {
  academicYear?: string;
  term?: string;
}

export const fetchReportCardData = async (studentId: string, filters: ReportCardFilters = {}) => {
  let studentDoc = await getDoc(doc(db, "students", studentId));
  if (!studentDoc.exists()) {
    const bySchoolId = await getDocs(query(
      collection(db, "students"),
      where("tenantId", "==", TENANT_ID),
      where("studentId", "==", studentId),
    ));
    if (!bySchoolId.empty) studentDoc = bySchoolId.docs[0];
  }
  if (!studentDoc.exists()) {
    console.warn("Student not found:", studentId);
    return null;
  }

  const studentData = studentDoc.data();
  // Grades are keyed by the learner's school ID, while UI selectors and some
  // older callers pass the Firestore document ID. Always query by the value
  // written by the gradebook.
  const canonicalStudentId = String(studentData.studentId || studentDoc.id);
  const tenantSnapshot = await getDoc(doc(db, "tenants", TENANT_ID));
  const tenantData = tenantSnapshot.data() || {};
  const classId = studentData.classId ?? null;
  let className = "Unassigned Class";
  let classData: Record<string, unknown> = {};
  if (classId) {
    const classDoc = await getDoc(doc(db, "classes", classId));
    if (classDoc.exists()) { classData = classDoc.data(); className = String(classData.name || className); }
  }
  let classTeacherName = String(classData.classTeacherName || classData.classTeacher || classData.teacherName || classData.headTeacher || "");
  const classTeacherId = String(classData.teacherId || classData.classTeacherId || classData.teacherUserId || "");
  if (!classTeacherName && classTeacherId) {
    const [teacherDoc, staffDoc, userDoc] = await Promise.all([
      getDoc(doc(db, "teachers", classTeacherId)),
      getDoc(doc(db, "staff", classTeacherId)),
      getDoc(doc(db, "users", classTeacherId)),
    ]);
    const teacherData = teacherDoc.exists() ? teacherDoc.data() : staffDoc.exists() ? staffDoc.data() : userDoc.exists() ? userDoc.data() : {};
    classTeacherName = String(teacherData.displayName || teacherData.name || teacherData.fullName || "");
  }
  const requestedLevel = inferEducationLevel(studentData.educationLevel) || inferEducationLevel(classData.educationLevel) || inferEducationLevel(className) || "shs";
  const overallRankingLevel = ["shs", "shts", "nvt"].includes(requestedLevel);
  const gradingConfiguration = await getGradingConfiguration(requestedLevel);

  const termName = filters.term || "All terms";
  const streamId = String(studentData.streamId || studentData.stream || "");
  const departmentId = String(studentData.departmentId || studentData.department || "");

  // Read the learner's grades first and resolve the academic-year label/ID
  // mismatch locally. Mark entry may store either value depending on the term
  // record version, while the report selector normally uses the year name.
  const gradeConstraints: QueryConstraint[] = [where("tenantId", "==", TENANT_ID), where("studentId", "==", canonicalStudentId)];
  const gradeQuery = query(collection(db, "grades"), ...gradeConstraints);
  const gradeSnapshot = await getDocs(gradeQuery);
  const academicYears = await getAcademicYears();
  const requestedYear = String(filters.academicYear || "").trim().toLowerCase();
  const matchingYearIds = new Set(academicYears.filter(year => String(year.name || "").trim().toLowerCase() === requestedYear || String(year.id).trim().toLowerCase() === requestedYear).map(year => String(year.id).toLowerCase()));
  const subjectSetupSnapshot = await getDocs(query(collection(db, "classSubjects"), where("tenantId", "==", TENANT_ID)));
  const configuredSubjects = subjectSetupSnapshot.docs
    .filter((item) => {
      const data = item.data();
      const classValues = [classId, className, classData.classId, classData.name, classData.className].filter(Boolean).map((value) => String(value).trim().toLowerCase());
      const configuredClassValues = [item.id, data.classId, data.class, data.className, ...(Array.isArray(data.classIds) ? data.classIds : [])].filter(Boolean).map((value) => String(value).trim().toLowerCase());
      return configuredClassValues.some((value) => classValues.includes(value));
    })
    .flatMap((item) => {
      const data = item.data();
      const values = Array.isArray(data.subjects) ? data.subjects : Array.isArray(data.subjectList) ? data.subjectList : [];
      return values.map((subject: unknown) => typeof subject === "string" ? subject : String((subject as { name?: string; subjectName?: string; subjectId?: string })?.name || (subject as { subjectName?: string })?.subjectName || (subject as { subjectId?: string })?.subjectId || "")).filter(Boolean);
    });
  let totalMarks = 0;
  const periodGrades = gradeSnapshot.docs.filter(item => {
    const grade = item.data();
    const gradeTerm = String(grade.term || "").trim().toLowerCase();
    const gradeYear = String(grade.academicYear || "").trim().toLowerCase();
    const termMatches = !filters.term || !gradeTerm || gradeTerm === String(filters.term).trim().toLowerCase();
    const yearMatches = !filters.academicYear || !gradeYear || gradeYear === requestedYear || matchingYearIds.has(gradeYear);
    return termMatches && yearMatches;
  });
  const gradedSubjects = periodGrades.map((item) => {
    const grade = item.data();
    const classScore = grade.classScore ?? grade.classMark;
    const examScore = grade.examScore ?? grade.examMark;
    const mark = calculateFinalScore(classScore == null ? undefined : Number(classScore), examScore == null ? undefined : Number(examScore), gradingConfiguration);
    totalMarks += mark;
    return {
      name: grade.subject || grade.subjectName || grade.assignmentTitle || "Unknown Subject",
      mark,
      classScore: classScore == null ? undefined : Number(classScore),
      examScore: examScore == null ? undefined : Number(examScore),
      finalScore: Number(grade.finalScore ?? mark),
      grade: gradeForScore(mark, gradingConfiguration.bands).grade,
      remark: gradeForScore(mark, gradingConfiguration.bands).label,
      points: gradeForScore(mark, gradingConfiguration.bands).points,
    };
  });
  const subjects = [...configuredSubjects.filter((name, index, names) => names.indexOf(name) === index && !gradedSubjects.some((subject) => subject.name === name)).map((name) => ({ name, mark: 0, finalScore: 0, grade: "—", remark: "Not yet assessed", points: 0 })), ...gradedSubjects];

  const attendanceQuery = query(collection(db, "attendance"), where("tenantId", "==", TENANT_ID), where("studentId", "==", canonicalStudentId));
  const attendanceSnapshot = await getDocs(attendanceQuery);
  const academicTermGroups = await Promise.all(academicYears.map((year) => getAcademicTerms(year.id)));
  const academicTerms = academicTermGroups.flat().map((term) => ({ ...term, academicYearName: academicYears.find((year) => year.id === term.academicYearId)?.name || "" }));
  const periodAttendance = attendanceSnapshot.docs.filter((item) => {
    const attendance = item.data();
    if (!filters.academicYear && !filters.term) return true;
    if (attendance.academicYear && filters.academicYear && String(attendance.academicYear) !== filters.academicYear) return false;
    if (attendance.term && filters.term && String(attendance.term) !== filters.term) return false;
    if (!attendance.academicYear && !attendance.term) {
      const date = String(attendance.date || "");
      const resolved = academicTerms.find((term) => date >= term.startDate && date <= term.endDate);
      if (filters.academicYear && resolved?.academicYearName !== filters.academicYear) return false;
      if (filters.term && resolved?.name !== filters.term) return false;
    }
    return true;
  });
  const presentDays = periodAttendance.filter((item) => {
    const attendance = item.data();
    return attendance.present === true || attendance.status === "Present";
  }).length;
  const rankingFilters = { academicYear: filters.academicYear, term: filters.term };
  const [classRankings, streamRankings, departmentRankings, overallRankings] = await Promise.all([
    calculateRankings({ ...rankingFilters, classId: classId || undefined }),
    streamId ? calculateRankings({ ...rankingFilters, streamId }) : Promise.resolve([]),
    departmentId ? calculateRankings({ ...rankingFilters, departmentId }) : Promise.resolve([]),
    calculateRankings(rankingFilters),
  ]);
  const ranking = classRankings.find(item => item.studentId === canonicalStudentId);
  const streamRanking = streamRankings.find(item => item.studentId === canonicalStudentId);
  const departmentRanking = departmentRankings.find(item => item.studentId === canonicalStudentId);
  const overallRanking = overallRankings.find(item => item.studentId === canonicalStudentId);
  const gpa = subjects.length ? subjects.reduce((sum, subject) => sum + subject.points, 0) / subjects.length : 0;
  const comments = filters.academicYear && filters.term ? await fetchTermComments(canonicalStudentId, filters.academicYear, filters.term) : null;

  return {
    schoolName: String(tenantData.schoolName || "ASTEM-SSM"),
    schoolLogoUrl: String(tenantData.logoUrl || ""),
    schoolLogoStoragePath: String(tenantData.logoStoragePath || `tenants/${TENANT_ID}/branding/logo`),
    schoolCode: String(tenantData.schoolCode || tenantData.code || ""),
    schoolContactEmail: String(tenantData.contactEmail || tenantData.email || ""),
    schoolPhone: String(tenantData.phone || tenantData.contactPhone || ""),
    schoolAddress: String(tenantData.address || tenantData.location || ""),
    schoolHeadName: String(tenantData.headName || tenantData.headOfSchool || ""),
    schoolHeadTitle: String(tenantData.headTitle || "Head of School"),
    schoolMotto: String(tenantData.schoolMotto || tenantData.motto || ""),
    schoolSignatureUrl: String(tenantData.signatureUrl || ""),
    schoolSignatureStoragePath: String(tenantData.signatureStoragePath || `tenants/${TENANT_ID}/branding/signature`),
    schoolSignatureContentType: String(tenantData.signatureContentType || "image/png"),
    educationLevel: gradingConfiguration.educationLevel || "shs",
    studentName: studentData.displayName || studentData.name || studentData.studentName || "Unknown",
    studentId: canonicalStudentId,
    studentEmail: studentData.email || studentData.contactEmail || "",
    studentPhone: studentData.phone || studentData.contactPhone || "",
    studentPhotoUrl: studentData.photoUrl || studentData.profilePhotoUrl || studentData.avatarUrl || "",
    studentPhotoStoragePath: String(studentData.photoStoragePath || `students/${studentDoc.id}/profile-photo`),
    className,
    classTeacherName,
    streamName: studentData.streamName || studentData.stream || streamId || "Not assigned",
    departmentName: studentData.departmentName || studentData.department || departmentId || "Not assigned",
    termName,
    academicYear: filters.academicYear || "All academic years",
    gradingBands: gradingConfiguration.bands,
    classScoreWeight: gradingConfiguration.classScoreWeight,
    examScoreWeight: gradingConfiguration.examScoreWeight,
    subjects,
    average: subjects.length ? totalMarks / subjects.length : 0,
    gpa,
    rank: ranking?.rank || null,
    rankedStudents: classRankings.length,
    positions: {
      class: ranking ? { position: ranking.rank, total: classRankings.length } : null,
      stream: streamRanking ? { position: streamRanking.rank, total: streamRankings.length } : null,
      department: departmentRanking ? { position: departmentRanking.rank, total: departmentRankings.length } : null,
    overall: overallRankingLevel && overallRanking ? { position: overallRanking.rank, total: overallRankings.length } : null,
    },
    interests: comments?.interests || studentData.interests || studentData.interest || "",
    strengths: comments?.strengths || comments?.interests || "",
    weaknesses: comments?.weaknesses || "",
    interventions: comments?.interventions || "",
    conductRemark: comments?.conductRemark || studentData.conductRemark || studentData.remarks || "",
    attendanceRemark: comments?.attendanceRemark || "",
    nextSteps: comments?.nextSteps || "",
    attendance: {
      present: presentDays,
      total: periodAttendance.length,
    },
  };
};
