import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassTranscriptSummary,
  buildStudentTranscript,
  calculateAttendanceSummary,
  calculateStudentAverage,
  detectSessionConflicts,
  generateCsvContent,
  getMentionKey,
  getScopedStateForUser,
  getTodayAndNextSession,
  parseStudentsCsv,
} from './eduLogic';
import type {
  AttendanceRecord,
  Classroom,
  EduDatabaseState,
  GradeEntry,
  SessionSlot,
  Student,
  Subject,
} from '../types/edu';

test('detectSessionConflicts catches teacher, room, and class overlaps', () => {
  const existing: SessionSlot[] = [
    {
      id: 's1',
      day: 1,
      startTime: '08:00',
      endTime: '09:30',
      classId: 'c1',
      subjectId: 'sub1',
      teacherId: 't1',
      room: 'B101',
    },
  ];

  const overlapTeacher = detectSessionConflicts(
    {
      day: 1,
      startTime: '09:00',
      endTime: '10:30',
      classId: 'c2',
      subjectId: 'sub1',
      teacherId: 't1',
      room: 'B202',
    },
    existing
  );
  assert.equal(overlapTeacher.length, 1);
  assert.equal(overlapTeacher[0].reason, 'teacher');

  const overlapRoomAndClass = detectSessionConflicts(
    {
      day: 1,
      startTime: '08:30',
      endTime: '09:00',
      classId: 'c1',
      subjectId: 'sub2',
      teacherId: 't2',
      room: 'b101',
    },
    existing
  );
  assert.equal(overlapRoomAndClass.length, 2);

  const nonOverlapping = detectSessionConflicts(
    {
      day: 1,
      startTime: '09:30',
      endTime: '11:00',
      classId: 'c1',
      subjectId: 'sub1',
      teacherId: 't1',
      room: 'B101',
    },
    existing
  );
  assert.equal(nonOverlapping.length, 0);
});

test('getTodayAndNextSession returns sorted schedule and upcoming slot', () => {
  const sessions: SessionSlot[] = [
    {
      id: 's2',
      day: 2,
      startTime: '10:00',
      endTime: '11:30',
      classId: 'c1',
      subjectId: 'sub1',
      teacherId: 't1',
      room: 'A1',
    },
    {
      id: 's1',
      day: 2,
      startTime: '08:00',
      endTime: '09:30',
      classId: 'c1',
      subjectId: 'sub2',
      teacherId: 't1',
      room: 'A1',
    },
  ];

  const { todaySessions, nextSession } = getTodayAndNextSession(sessions, 2, '09:00');
  assert.equal(todaySessions[0].id, 's1');
  assert.equal(nextSession?.id, 's2');
});

test('calculateStudentAverage computes weighted average normalized to /20', () => {
  const grades: GradeEntry[] = [
    {
      id: 'g1',
      studentId: 'st1',
      subjectId: 'sub1',
      classId: 'c1',
      assessmentTitle: 'Math',
      score: 16,
      maxScore: 20,
      coefficient: 3,
      date: '2026-11-10',
      teacherId: 't1',
    },
    {
      id: 'g2',
      studentId: 'st1',
      subjectId: 'sub2',
      classId: 'c1',
      assessmentTitle: 'Physics',
      score: 6,
      maxScore: 10, // equivalent to 12/20
      coefficient: 1,
      date: '2026-11-12',
      teacherId: 't1',
    },
  ];
  // (16*3 + 12*1) / 4 = 60 / 4 = 15
  const result = calculateStudentAverage(grades, 'st1');
  assert.equal(result.averageOutOf20, 15);
  assert.equal(result.count, 2);
});

test('calculateAttendanceSummary flags repeated absences', () => {
  const records: AttendanceRecord[] = [
    { id: '1', studentId: 'st1', classId: 'c1', date: '2026-11-01', status: 'absent', recordedBy: 't1' },
    { id: '2', studentId: 'st1', classId: 'c1', date: '2026-11-02', status: 'absent', recordedBy: 't1' },
    { id: '3', studentId: 'st1', classId: 'c1', date: '2026-11-03', status: 'absent', recordedBy: 't1' },
    { id: '4', studentId: 'st2', classId: 'c1', date: '2026-11-03', status: 'present', recordedBy: 't1' },
  ];
  const summary = calculateAttendanceSummary(records, 3);
  assert.equal(summary.absent, 3);
  assert.equal(summary.present, 1);
  assert.equal(summary.attendanceRate, 25);
  assert.deepEqual(summary.repeatedAbsenceStudentIds, ['st1']);
});

test('parseStudentsCsv and generateCsvContent handle Arabic/French rosters', () => {
  const csv = 'الاسم,رقم التسجيل,ولي الأمر,الهاتف\nسارة بن علي,REG-01,أحمد بن علي,0551234567\nYacine Kaci,REG-02,Karim Kaci,0559876543';
  const parsed = parseStudentsCsv(csv, 'class-1');
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.students.length, 2);
  assert.equal(parsed.students[0].fullName, 'سارة بن علي');
  assert.equal(parsed.students[1].classId, 'class-1');

  const out = generateCsvContent(['Name', 'Note'], [['Sara, Ali', 'Good']]);
  assert.ok(out.startsWith('\uFEFF'));
  assert.ok(out.includes('"Sara, Ali"'));
});

test('getScopedStateForUser strictly isolates teacher and parent visibility', () => {
  const mockState = {
    institution: { id: 'i1', name: 'Test', nameFr: 'Test', academicYear: '2026', city: 'Algiers', email: 'a@b.c', phone: '123' },
    users: [],
    classrooms: [
      { id: 'c1', name: 'C1', level: 'L1', room: 'R1', capacity: 30, homeroomTeacherId: 't1' },
      { id: 'c2', name: 'C2', level: 'L2', room: 'R2', capacity: 30, homeroomTeacherId: 't2' },
    ],
    streams: [],
    subjects: [],
    students: [
      { id: 'st1', registrationNumber: '1', fullName: 'A', fullNameFr: 'A', classId: 'c1', parentId: 'p1', parentName: 'P1', parentPhone: '1', parentEmail: 'p1@e.c', birthDate: '2010-01-01', avatarInitials: 'AA', status: 'active' },
      { id: 'st2', registrationNumber: '2', fullName: 'B', fullNameFr: 'B', classId: 'c2', parentId: 'p2', parentName: 'P2', parentPhone: '2', parentEmail: 'p2@e.c', birthDate: '2010-01-01', avatarInitials: 'BB', status: 'active' },
    ],
    sessions: [],
    attendance: [],
    assignments: [],
    grades: [],
    events: [],
    tasks: [],
    announcements: [],
    messages: [],
    files: [],
    notifications: [],
    demoRequests: [],
  } as EduDatabaseState;

  const teacherScoped = getScopedStateForUser(mockState, {
    id: 't1',
    name: 'T1',
    nameFr: 'T1',
    email: 't1@e.c',
    role: 'teacher',
    phone: '1',
    classIds: ['c1'],
  });
  assert.equal(teacherScoped.students.length, 1);
  assert.equal(teacherScoped.students[0].id, 'st1');

  const parentScoped = getScopedStateForUser(mockState, {
    id: 'p2',
    name: 'P2',
    nameFr: 'P2',
    email: 'p2@e.c',
    role: 'parent',
    phone: '2',
    studentIds: ['st2'],
  });
  assert.equal(parentScoped.students.length, 1);
  assert.equal(parentScoped.students[0].id, 'st2');
  assert.equal(parentScoped.classrooms.length, 1);
  assert.equal(parentScoped.classrooms[0].id, 'c2');
});

test('buildStudentTranscript computes subject averages, weighted totals, and mentions', () => {
  const classrooms: Classroom[] = [
    { id: 'c1', name: '3AS-1', level: '3AS', room: 'B1', capacity: 30, homeroomTeacherId: 't1' },
  ];
  const subjects: Subject[] = [
    { id: 'sub-math', name: 'الرياضيات', nameFr: 'Mathématiques', code: 'MATH', coefficient: 5, color: 'blue' },
    { id: 'sub-phy', name: 'الفيزياء', nameFr: 'Physique', code: 'PHY', coefficient: 3, color: 'emerald' },
  ];
  const student: Student = {
    id: 'st1',
    registrationNumber: 'EDU-001',
    fullName: 'ياسين قاسي',
    fullNameFr: 'Yacine Kaci',
    classId: 'c1',
    parentId: 'p1',
    parentName: 'كريم قاسي',
    parentPhone: '0550000001',
    parentEmail: 'p1@edu.dz',
    birthDate: '2009-04-12',
    avatarInitials: 'YK',
    status: 'active',
  };
  const grades: GradeEntry[] = [
    {
      id: 'g1',
      studentId: 'st1',
      subjectId: 'sub-math',
      classId: 'c1',
      assessmentTitle: 'Quiz',
      score: 14,
      maxScore: 20,
      coefficient: 5,
      date: '2026-11-01',
      note: 'جيد',
      teacherId: 't1',
    },
    {
      id: 'g2',
      studentId: 'st1',
      subjectId: 'sub-math',
      classId: 'c1',
      assessmentTitle: 'Exam',
      score: 18,
      maxScore: 20,
      coefficient: 5,
      date: '2026-11-10',
      note: 'ممتاز',
      teacherId: 't1',
    },
    {
      id: 'g3',
      studentId: 'st1',
      subjectId: 'sub-phy',
      classId: 'c1',
      assessmentTitle: 'Lab',
      score: 6,
      maxScore: 10, // normalized 12/20
      coefficient: 3,
      date: '2026-11-12',
      teacherId: 't1',
    },
  ];

  // Math avg = (14+18)/2 = 16, weighted = 16*5 = 80
  // Physics avg = 12, weighted = 12*3 = 36
  // Total coeff = 8, total weighted = 116, general avg = 116/8 = 14.5
  const transcript = buildStudentTranscript(student, grades, subjects, classrooms, [
    { id: 'str-sci', name: 'علوم تجريبية', nameFr: 'Sciences Expérimentales', code: 'SE' },
  ]);
  assert.equal(transcript.classroomName, '3AS-1');
  assert.equal(transcript.streamName, '3AS');
  assert.equal(transcript.subjectRows.length, 2);
  assert.equal(transcript.subjectRows[0].subjectId, 'sub-math');
  assert.equal(transcript.subjectRows[0].scoresSummary, '14/20 · 18/20');
  assert.equal(transcript.subjectRows[0].subjectAverageOutOf20, 16);
  assert.equal(transcript.subjectRows[0].weightedPoints, 80);
  assert.equal(transcript.subjectRows[1].subjectAverageOutOf20, 12);
  assert.equal(transcript.totalCoefficients, 8);
  assert.equal(transcript.totalWeightedPoints, 116);
  assert.equal(transcript.generalAverageOutOf20, 14.5);
  assert.equal(transcript.mentionKey, 'veryGood');

  assert.equal(getMentionKey(17), 'excellent');
  assert.equal(getMentionKey(12.5), 'good');
  assert.equal(getMentionKey(10), 'fair');
  assert.equal(getMentionKey(8.5), 'needsSupport');
  assert.equal(getMentionKey(null), 'none');
});

test('buildClassTranscriptSummary ranks students, handles ties, and computes class KPIs', () => {
  const classroom: Classroom = {
    id: 'c1',
    name: '3AS-1',
    level: '3AS',
    room: 'B1',
    capacity: 30,
    homeroomTeacherId: 't1',
  };
  const subjects: Subject[] = [
    { id: 'sub-math', name: 'الرياضيات', nameFr: 'Mathématiques', code: 'MATH', coefficient: 2, color: 'blue' },
  ];
  const students: Student[] = [
    {
      id: 'st1',
      registrationNumber: 'EDU-01',
      fullName: 'أمين',
      fullNameFr: 'Amine',
      classId: 'c1',
      parentId: 'p1',
      parentName: 'P1',
      parentPhone: '1',
      parentEmail: 'p1@e.c',
      birthDate: '2010-01-01',
      avatarInitials: 'AM',
      status: 'active',
    },
    {
      id: 'st2',
      registrationNumber: 'EDU-02',
      fullName: 'سارة',
      fullNameFr: 'Sara',
      classId: 'c1',
      parentId: 'p2',
      parentName: 'P2',
      parentPhone: '2',
      parentEmail: 'p2@e.c',
      birthDate: '2010-01-01',
      avatarInitials: 'SA',
      status: 'active',
    },
    {
      id: 'st3',
      registrationNumber: 'EDU-03',
      fullName: 'مهدي',
      fullNameFr: 'Mehdi',
      classId: 'c1',
      parentId: 'p3',
      parentName: 'P3',
      parentPhone: '3',
      parentEmail: 'p3@e.c',
      birthDate: '2010-01-01',
      avatarInitials: 'ME',
      status: 'active',
    },
  ];
  const grades: GradeEntry[] = [
    {
      id: 'g1',
      studentId: 'st1',
      subjectId: 'sub-math',
      classId: 'c1',
      assessmentTitle: 'Exam',
      score: 9,
      maxScore: 20,
      coefficient: 2,
      date: '2026-11-10',
      teacherId: 't1',
    },
    {
      id: 'g2',
      studentId: 'st2',
      subjectId: 'sub-math',
      classId: 'c1',
      assessmentTitle: 'Exam',
      score: 17,
      maxScore: 20,
      coefficient: 2,
      date: '2026-11-10',
      teacherId: 't1',
    },
  ];

  const summary = buildClassTranscriptSummary(classroom, students, grades, subjects);
  assert.equal(summary.studentRows.length, 3);
  assert.equal(summary.studentRows[0].student.id, 'st2');
  assert.equal(summary.studentRows[0].rank, 1);
  assert.equal(summary.studentRows[1].student.id, 'st1');
  assert.equal(summary.studentRows[1].rank, 2);
  assert.equal(summary.studentRows[2].student.id, 'st3');
  assert.equal(summary.studentRows[2].rank, null);
  assert.equal(summary.gradedStudentsCount, 2);
  assert.equal(summary.classAverageOutOf20, 13);
  assert.equal(summary.highestAverage, 17);
  assert.equal(summary.lowestAverage, 9);
  assert.equal(summary.passCount, 1);
  assert.equal(summary.passRate, 50);
});
