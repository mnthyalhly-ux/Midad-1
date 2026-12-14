import type {
  AttendanceRecord,
  Classroom,
  EduDatabaseState,
  GradeEntry,
  SessionSlot,
  StreamTrack,
  Student,
  Subject,
  UserProfile,
} from '../types/edu';

export interface SessionConflict {
  conflictingSessionId: string;
  reason: 'teacher' | 'room' | 'class';
}

export function timeToMinutes(time: string): number {
  const [hStr, mStr] = time.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  if (eA <= sA || eB <= sB) return false;
  return sA < eB && sB < eA;
}

export function detectSessionConflicts(
  candidate: Omit<SessionSlot, 'id'> & { id?: string },
  existingSessions: SessionSlot[]
): SessionConflict[] {
  const conflicts: SessionConflict[] = [];

  for (const session of existingSessions) {
    if (candidate.id && session.id === candidate.id) continue;
    if (session.day !== candidate.day) continue;
    if (!timesOverlap(candidate.startTime, candidate.endTime, session.startTime, session.endTime)) {
      continue;
    }

    if (session.teacherId === candidate.teacherId) {
      conflicts.push({ conflictingSessionId: session.id, reason: 'teacher' });
    }
    if (session.room.trim().toLowerCase() === candidate.room.trim().toLowerCase()) {
      conflicts.push({ conflictingSessionId: session.id, reason: 'room' });
    }
    if (session.classId === candidate.classId) {
      conflicts.push({ conflictingSessionId: session.id, reason: 'class' });
    }
  }

  return conflicts;
}

export function getTodayAndNextSession(
  sessions: SessionSlot[],
  dayOfWeek: number,
  currentTime: string
): { todaySessions: SessionSlot[]; nextSession: SessionSlot | null } {
  const normalizedDay = dayOfWeek >= 0 && dayOfWeek <= 5 ? dayOfWeek : 0;
  const todaySessions = sessions
    .filter((s) => s.day === normalizedDay)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const nowMinutes = timeToMinutes(currentTime);
  const nextSession =
    todaySessions.find((s) => timeToMinutes(s.startTime) >= nowMinutes) ??
    todaySessions[0] ??
    null;

  return { todaySessions, nextSession };
}

export function calculateStudentAverage(
  grades: GradeEntry[],
  studentId: string
): { averageOutOf20: number | null; count: number } {
  const studentGrades = grades.filter((g) => g.studentId === studentId && g.maxScore > 0);
  if (studentGrades.length === 0) {
    return { averageOutOf20: null, count: 0 };
  }

  let weightedSum = 0;
  let totalCoeff = 0;
  for (const g of studentGrades) {
    const coeff = g.coefficient > 0 ? g.coefficient : 1;
    const normalized20 = (g.score / g.maxScore) * 20;
    weightedSum += normalized20 * coeff;
    totalCoeff += coeff;
  }

  const avg = totalCoeff > 0 ? Math.round((weightedSum / totalCoeff) * 100) / 100 : null;
  return { averageOutOf20: avg, count: studentGrades.length };
}

export type MentionKey =
  | 'excellent'
  | 'veryGood'
  | 'good'
  | 'fair'
  | 'needsSupport'
  | 'none';

export interface StudentTranscriptSubjectRow {
  subjectId: string;
  subjectName: string;
  subjectNameFr: string;
  subjectCode: string;
  coefficient: number;
  assessmentsCount: number;
  scores: { assessmentTitle: string; score: number; maxScore: number }[];
  scoresSummary: string;
  subjectAverageOutOf20: number;
  weightedPoints: number;
  notes: string[];
}

export interface StudentTranscriptData {
  student: Student;
  classroomName: string;
  classroomLevel: string;
  streamName: string;
  subjectRows: StudentTranscriptSubjectRow[];
  totalCoefficients: number;
  totalWeightedPoints: number;
  generalAverageOutOf20: number | null;
  mentionKey: MentionKey;
}

export interface ClassTranscriptStudentRow {
  student: Student;
  rank: number | null;
  gradedSubjectsCount: number;
  assessmentsCount: number;
  averageOutOf20: number | null;
  mentionKey: MentionKey;
}

export interface ClassTranscriptData {
  classroom: Classroom;
  studentRows: ClassTranscriptStudentRow[];
  classAverageOutOf20: number | null;
  highestAverage: number | null;
  lowestAverage: number | null;
  gradedStudentsCount: number;
  passCount: number;
  passRate: number | null;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getMentionKey(averageOutOf20: number | null): MentionKey {
  if (averageOutOf20 === null) return 'none';
  if (averageOutOf20 >= 16) return 'excellent';
  if (averageOutOf20 >= 14) return 'veryGood';
  if (averageOutOf20 >= 12) return 'good';
  if (averageOutOf20 >= 10) return 'fair';
  return 'needsSupport';
}

export function buildStudentTranscript(
  student: Student,
  grades: GradeEntry[],
  subjects: Subject[],
  classrooms: Classroom[],
  streams: StreamTrack[] = []
): StudentTranscriptData {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const classroom = classrooms.find((c) => c.id === student.classId);
  const resolvedStreamName =
    classroom?.streamName ||
    streams.find((s) => s.id === classroom?.streamId)?.name ||
    classroom?.level ||
    '';

  const studentGrades = grades.filter((g) => g.studentId === student.id && g.maxScore > 0);
  const groupedBySubject = new Map<string, GradeEntry[]>();
  for (const grade of studentGrades) {
    const list = groupedBySubject.get(grade.subjectId) ?? [];
    list.push(grade);
    groupedBySubject.set(grade.subjectId, list);
  }

  const subjectRows: StudentTranscriptSubjectRow[] = [];
  for (const [subjectId, entries] of groupedBySubject.entries()) {
    const subject = subjectMap.get(subjectId);
    const coefficient =
      (subject?.coefficient && subject.coefficient > 0 ? subject.coefficient : entries[0]?.coefficient) || 1;
    const normalizedSum = entries.reduce((acc, g) => acc + (g.score / g.maxScore) * 20, 0);
    const subjectAverageOutOf20 = roundToTwo(normalizedSum / entries.length);
    const weightedPoints = roundToTwo(subjectAverageOutOf20 * coefficient);
    const notes = entries
      .map((e) => e.note?.trim())
      .filter((n): n is string => Boolean(n));
    const scores = entries.map((e) => ({
      assessmentTitle: e.assessmentTitle,
      score: e.score,
      maxScore: e.maxScore,
    }));
    const scoresSummary = scores.map((s) => `${s.score}/${s.maxScore}`).join(' · ');

    subjectRows.push({
      subjectId,
      subjectName: subject?.name ?? subjectId,
      subjectNameFr: subject?.nameFr ?? subject?.name ?? subjectId,
      subjectCode: subject?.code ?? '',
      coefficient,
      assessmentsCount: entries.length,
      scores,
      scoresSummary,
      subjectAverageOutOf20,
      weightedPoints,
      notes,
    });
  }

  // Sort subjects consistently by coefficient descending, then name
  subjectRows.sort((a, b) => b.coefficient - a.coefficient || a.subjectName.localeCompare(b.subjectName));

  const totalCoefficients = subjectRows.reduce((acc, row) => acc + row.coefficient, 0);
  const totalWeightedPoints = roundToTwo(subjectRows.reduce((acc, row) => acc + row.weightedPoints, 0));
  const generalAverageOutOf20 =
    totalCoefficients > 0 ? roundToTwo(totalWeightedPoints / totalCoefficients) : null;

  return {
    student,
    classroomName: classroom?.name ?? '',
    classroomLevel: classroom?.level ?? '',
    streamName: resolvedStreamName,
    subjectRows,
    totalCoefficients,
    totalWeightedPoints,
    generalAverageOutOf20,
    mentionKey: getMentionKey(generalAverageOutOf20),
  };
}

export function buildClassTranscriptSummary(
  classroom: Classroom,
  students: Student[],
  grades: GradeEntry[],
  subjects: Subject[],
  streams: StreamTrack[] = []
): ClassTranscriptData {
  const classStudents = students.filter((s) => s.classId === classroom.id);

  const rawRows = classStudents.map((student) => {
    const transcript = buildStudentTranscript(student, grades, subjects, [classroom], streams);
    const assessmentsCount = transcript.subjectRows.reduce((acc, r) => acc + r.assessmentsCount, 0);
    return {
      student,
      gradedSubjectsCount: transcript.subjectRows.length,
      assessmentsCount,
      averageOutOf20: transcript.generalAverageOutOf20,
      mentionKey: transcript.mentionKey,
    };
  });

  rawRows.sort((a, b) => {
    if (a.averageOutOf20 === null && b.averageOutOf20 === null) {
      return a.student.fullName.localeCompare(b.student.fullName);
    }
    if (a.averageOutOf20 === null) return 1;
    if (b.averageOutOf20 === null) return -1;
    if (b.averageOutOf20 !== a.averageOutOf20) {
      return b.averageOutOf20 - a.averageOutOf20;
    }
    return a.student.fullName.localeCompare(b.student.fullName);
  });

  let lastAvg: number | null = null;
  let lastRank = 0;
  const studentRows: ClassTranscriptStudentRow[] = rawRows.map((row, idx) => {
    if (row.averageOutOf20 === null) {
      return { ...row, rank: null };
    }
    const rank = lastAvg !== null && row.averageOutOf20 === lastAvg ? lastRank : idx + 1;
    lastAvg = row.averageOutOf20;
    lastRank = rank;
    return { ...row, rank };
  });

  const gradedAverages = studentRows
    .map((r) => r.averageOutOf20)
    .filter((v): v is number => v !== null);
  const gradedStudentsCount = gradedAverages.length;
  const classAverageOutOf20 =
    gradedStudentsCount > 0
      ? roundToTwo(gradedAverages.reduce((acc, v) => acc + v, 0) / gradedStudentsCount)
      : null;
  const highestAverage = gradedStudentsCount > 0 ? Math.max(...gradedAverages) : null;
  const lowestAverage = gradedStudentsCount > 0 ? Math.min(...gradedAverages) : null;
  const passCount = gradedAverages.filter((v) => v >= 10).length;
  const passRate =
    gradedStudentsCount > 0 ? Math.round((passCount / gradedStudentsCount) * 1000) / 10 : null;

  return {
    classroom,
    studentRows,
    classAverageOutOf20,
    highestAverage,
    lowestAverage,
    gradedStudentsCount,
    passCount,
    passRate,
  };
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  attendanceRate: number;
  repeatedAbsenceStudentIds: string[];
}

export function calculateAttendanceSummary(
  records: AttendanceRecord[],
  repeatThreshold = 3
): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  const absenceCountByStudent = new Map<string, number>();

  for (const rec of records) {
    if (rec.status === 'present') present += 1;
    else if (rec.status === 'absent') {
      absent += 1;
      absenceCountByStudent.set(
        rec.studentId,
        (absenceCountByStudent.get(rec.studentId) ?? 0) + 1
      );
    } else if (rec.status === 'late') late += 1;
    else if (rec.status === 'excused') excused += 1;
  }

  const total = records.length;
  const attendedCount = present + late;
  const attendanceRate = total > 0 ? Math.round((attendedCount / total) * 1000) / 10 : 100;

  const repeatedAbsenceStudentIds: string[] = [];
  for (const [studentId, count] of absenceCountByStudent.entries()) {
    if (count >= repeatThreshold) {
      repeatedAbsenceStudentIds.push(studentId);
    }
  }

  return {
    present,
    absent,
    late,
    excused,
    total,
    attendanceRate,
    repeatedAbsenceStudentIds,
  };
}

export interface ParsedCsvResult {
  students: Omit<Student, 'id'>[];
  errors: string[];
}

export function parseStudentsCsv(csvText: string, defaultClassId: string): ParsedCsvResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { students: [], errors: ['CSV content is empty'] };
  }

  const students: Omit<Student, 'id'>[] = [];
  const errors: string[] = [];

  // Detect optional header row
  const firstRowLower = lines[0].toLowerCase();
  const startIndex =
    firstRowLower.includes('name') ||
    firstRowLower.includes('الاسم') ||
    firstRowLower.includes('nom') ||
    firstRowLower.includes('reg')
      ? 1
      : 0;

  for (let i = startIndex; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const fullName = cols[0] ?? '';
    const registrationNumber = cols[1] || `STU-${new Date().getFullYear()}-${String(i + 100).padStart(3, '0')}`;
    const parentName = cols[2] || 'ولي الأمر';
    const parentPhone = cols[3] || '+213 550 000 000';
    const parentEmail = cols[4] || `parent.${i}@edu-organize.edu`;
    const classId = cols[5] || defaultClassId;

    if (!fullName || fullName.length < 2) {
      errors.push(`Row ${i + 1}: missing valid student name`);
      continue;
    }

    const parts = fullName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase();

    students.push({
      registrationNumber,
      fullName,
      fullNameFr: fullName,
      classId,
      parentId: 'user-parent-1',
      parentName,
      parentPhone,
      parentEmail,
      birthDate: '2010-05-15',
      avatarInitials: initials,
      status: 'active',
    });
  }

  return { students, errors };
}

export function generateCsvContent(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  return `\uFEFF${lines.join('\n')}`;
}

export function getScopedStateForUser(
  state: EduDatabaseState,
  user: UserProfile
): EduDatabaseState {
  if (user.role === 'director' || user.role === 'admin') {
    return state;
  }

  if (user.role === 'teacher') {
    const allowedClassIds = new Set(user.classIds ?? []);
    const classrooms = state.classrooms.filter((c) => allowedClassIds.has(c.id));
    const students = state.students.filter((s) => allowedClassIds.has(s.classId));
    const studentIdSet = new Set(students.map((s) => s.id));
    const sessions = state.sessions.filter(
      (s) => s.teacherId === user.id || allowedClassIds.has(s.classId)
    );
    const attendance = state.attendance.filter((a) => allowedClassIds.has(a.classId));
    const assignments = state.assignments.filter(
      (a) => a.teacherId === user.id || allowedClassIds.has(a.classId)
    );
    const grades = state.grades.filter(
      (g) => g.teacherId === user.id || studentIdSet.has(g.studentId)
    );
    const announcements = state.announcements.filter(
      (ann) =>
        ann.targetScope === 'all' ||
        (ann.targetScope === 'role' && ann.targetId === 'teacher') ||
        (ann.targetScope === 'class' && ann.targetId && allowedClassIds.has(ann.targetId))
    );
    const files = state.files.filter((f) => f.allowedRoles.includes('teacher'));
    const messages = state.messages.filter(
      (m) => m.senderId === user.id || m.recipientId === user.id
    );
    const tasks = state.tasks.filter(
      (t) => t.assigneeId === user.id || t.createdBy === user.id || t.teamScope === 'teachers'
    );

    return {
      ...state,
      classrooms,
      students,
      sessions,
      attendance,
      assignments,
      grades,
      announcements,
      files,
      messages,
      tasks,
    };
  }

  // Parent / Student strict scope: only their children's classes and records
  const childIds = new Set(user.studentIds ?? []);
  const students = state.students.filter((s) => childIds.has(s.id));
  const childClassIds = new Set(students.map((s) => s.classId));

  return {
    ...state,
    classrooms: state.classrooms.filter((c) => childClassIds.has(c.id)),
    students,
    sessions: state.sessions.filter((s) => childClassIds.has(s.classId)),
    attendance: state.attendance.filter((a) => childIds.has(a.studentId)),
    assignments: state.assignments.filter((a) => childClassIds.has(a.classId)),
    grades: state.grades.filter((g) => childIds.has(g.studentId)),
    announcements: state.announcements.filter(
      (ann) =>
        ann.targetScope === 'all' ||
        (ann.targetScope === 'role' && ann.targetId === 'parent') ||
        (ann.targetScope === 'class' && ann.targetId && childClassIds.has(ann.targetId))
    ),
    files: state.files.filter(
      (f) => f.allowedRoles.includes('parent') && (!f.classId || childClassIds.has(f.classId))
    ),
    messages: state.messages.filter(
      (m) => m.senderId === user.id || m.recipientId === user.id
    ),
    tasks: [],
  };
}
