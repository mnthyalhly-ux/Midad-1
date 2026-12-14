import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileText,
  ImageDown,
  List,
  Paperclip,
  Plus,
  Printer,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import {
  buildClassTranscriptSummary,
  buildStudentTranscript,
  calculateStudentAverage,
  type MentionKey,
} from '../../utils/eduLogic';
import {
  downloadCsvFile,
  exportClassTranscriptPng,
  exportStudentTranscriptPng,
  triggerPrintPdf,
} from '../../utils/exportHelpers';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';

export function AssignmentsPage() {
  const { t, lang, meta, formatDate, formatNumber } = useI18n();
  const isRtl = meta.dir === 'rtl';
  const {
    currentUser,
    scopedState,
    fullState,
    addAssignment,
    updateAssignmentStatus,
    deleteAssignment,
    addGrade,
    deleteGrade,
    pushToast,
  } = useApp();

  const canEdit = currentUser?.role !== 'parent';
  const [tab, setTab] = useState<'assignments' | 'grades' | 'transcript'>('assignments');
  const [asgView, setAsgView] = useState<'list' | 'calendar'>('list');
  const [transcriptMode, setTranscriptMode] = useState<'student' | 'class'>('student');
  const [selectedTranscriptStudentId, setSelectedTranscriptStudentId] = useState<string>(
    scopedState.students[0]?.id ?? ''
  );
  const [selectedTranscriptClassId, setSelectedTranscriptClassId] = useState<string>(
    scopedState.classrooms[0]?.id ?? ''
  );

  // Modals
  const [asgModalOpen, setAsgModalOpen] = useState(false);
  const [gradeModalOpen, setGradeModalOpen] = useState(false);

  // Assignment form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState(scopedState.classrooms[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState(fullState.subjects[0]?.id ?? '');
  const [dueDate, setDueDate] = useState('2026-12-12');
  const [maxScore, setMaxScore] = useState('20');
  const [attachmentName, setAttachmentName] = useState('');
  const [asgErr, setAsgErr] = useState('');

  // Grade form
  const [studentId, setStudentId] = useState(scopedState.students[0]?.id ?? '');
  const [gradeSubjectId, setGradeSubjectId] = useState(fullState.subjects[0]?.id ?? '');
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [score, setScore] = useState('15');
  const [gradeMax, setGradeMax] = useState('20');
  const [gradeNote, setGradeNote] = useState('');
  const [gradeErr, setGradeErr] = useState('');

  const subjectMap = useMemo(
    () => new Map(fullState.subjects.map((s) => [s.id, s])),
    [fullState.subjects]
  );
  const classMap = useMemo(
    () => new Map(fullState.classrooms.map((c) => [c.id, c])),
    [fullState.classrooms]
  );
  const studentMap = useMemo(
    () => new Map(fullState.students.map((s) => [s.id, s])),
    [fullState.students]
  );

  const studentAverages = useMemo(() => {
    return scopedState.students.map((stu) => {
      const avg = calculateStudentAverage(scopedState.grades, stu.id);
      return {
        student: stu,
        average: avg.averageOutOf20,
        count: avg.count,
      };
    });
  }, [scopedState.students, scopedState.grades]);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate || !classId || !subjectId) {
      setAsgErr(t.common.errorRequired);
      return;
    }
    addAssignment({
      title: title.trim(),
      description: description.trim() || title.trim(),
      classId,
      subjectId,
      teacherId: currentUser?.id ?? 'user-teacher-1',
      dueDate,
      maxScore: Number(maxScore) || 20,
      attachmentName: attachmentName.trim() || undefined,
      status: 'open',
    });
    setTitle('');
    setDescription('');
    setAttachmentName('');
    setAsgErr('');
    setAsgModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const handleAddGrade = (e: React.FormEvent) => {
    e.preventDefault();
    const numericScore = Number(score);
    const numericMax = Number(gradeMax);
    if (
      !studentId ||
      !assessmentTitle.trim() ||
      Number.isNaN(numericScore) ||
      numericScore < 0 ||
      numericScore > numericMax
    ) {
      setGradeErr(t.common.errorRequired);
      return;
    }
    const stu = studentMap.get(studentId);
    const sub = subjectMap.get(gradeSubjectId);
    addGrade({
      studentId,
      subjectId: gradeSubjectId,
      classId: stu?.classId ?? scopedState.classrooms[0]?.id ?? 'cls-3as-1',
      assessmentTitle: assessmentTitle.trim(),
      score: numericScore,
      maxScore: numericMax || 20,
      coefficient: sub?.coefficient ?? 1,
      date: new Date().toISOString().slice(0, 10),
      note: gradeNote.trim() || undefined,
      teacherId: currentUser?.id ?? 'user-teacher-1',
    });
    setAssessmentTitle('');
    setGradeNote('');
    setGradeErr('');
    setGradeModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const handleExportGradebook = () => {
    downloadCsvFile(
      'edu-organize-gradebook.csv',
      [t.students.regNumber, t.assignments.student, t.students.classroom, t.assignments.average],
      studentAverages.map((row) => [
        row.student.registrationNumber,
        lang === 'ar' ? row.student.fullName : row.student.fullNameFr,
        classMap.get(row.student.classId)?.name ?? '',
        row.average !== null ? row.average : '—',
      ])
    );
    pushToast(t.assignments.exportGradesheet, 'info');
  };

  const getMentionLabel = (key: MentionKey): string => {
    switch (key) {
      case 'excellent':
        return t.assignments.mentionExcellent;
      case 'veryGood':
        return t.assignments.mentionVeryGood;
      case 'good':
        return t.assignments.mentionGood;
      case 'fair':
        return t.assignments.mentionFair;
      case 'needsSupport':
        return t.assignments.mentionNeedsSupport;
      default:
        return '—';
    }
  };

  // Auto-resolve selected student/class within current role's scopedState
  const activeTranscriptStudent = useMemo(() => {
    return (
      scopedState.students.find((s) => s.id === selectedTranscriptStudentId) ??
      scopedState.students[0] ??
      null
    );
  }, [scopedState.students, selectedTranscriptStudentId]);

  const activeTranscriptClass = useMemo(() => {
    return (
      scopedState.classrooms.find((c) => c.id === selectedTranscriptClassId) ??
      scopedState.classrooms[0] ??
      null
    );
  }, [scopedState.classrooms, selectedTranscriptClassId]);

  const studentTranscript = useMemo(() => {
    if (!activeTranscriptStudent) return null;
    return buildStudentTranscript(
      activeTranscriptStudent,
      scopedState.grades,
      fullState.subjects,
      scopedState.classrooms,
      fullState.streams
    );
  }, [
    activeTranscriptStudent,
    scopedState.grades,
    fullState.subjects,
    scopedState.classrooms,
    fullState.streams,
  ]);

  const classTranscript = useMemo(() => {
    if (!activeTranscriptClass) return null;
    return buildClassTranscriptSummary(
      activeTranscriptClass,
      scopedState.students,
      scopedState.grades,
      fullState.subjects,
      fullState.streams
    );
  }, [
    activeTranscriptClass,
    scopedState.students,
    scopedState.grades,
    fullState.subjects,
    fullState.streams,
  ]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const handleExportTranscriptPng = () => {
    const inst = scopedState.institution;
    const institutionName = lang === 'ar' ? inst.name : inst.nameFr;
    const generatedDateLabel = formatDate(todayIso);

    if (transcriptMode === 'student' && studentTranscript) {
      const stu = studentTranscript.student;
      const studentDisplayName = lang === 'ar' ? stu.fullName : stu.fullNameFr;
      const slug = (stu.registrationNumber || stu.id).replace(/[^a-zA-Z0-9_-]/g, '-');
      exportStudentTranscriptPng({
        filename: `transcript-${slug}.png`,
        isRtl,
        institutionName,
        academicYear: inst.academicYear,
        city: inst.city,
        reportTitle: t.assignments.transcriptTitleStudent,
        generatedDateLabel,
        studentName: `${t.assignments.student}: ${studentDisplayName}`,
        registrationNumber: `${t.students.regNumber}: ${stu.registrationNumber}`,
        classroomLabel: `${t.assignments.classroomTitleLabel}: ${studentTranscript.classroomName}`,
        streamLabel: `${t.assignments.streamLabel}: ${studentTranscript.streamName || studentTranscript.classroomLevel}`,
        generalAverageLabel: t.assignments.generalAverage,
        generalAverageValue:
          studentTranscript.generalAverageOutOf20 !== null
            ? `${formatNumber(studentTranscript.generalAverageOutOf20, 2)} / 20`
            : '—',
        appreciationLabel: t.assignments.appreciation,
        appreciationValue: getMentionLabel(studentTranscript.mentionKey),
        headers: {
          subject: t.timetable.subject,
          scores: t.assignments.scoresDetail,
          assessments: t.assignments.assessmentsCount,
          coefficient: t.students.coefficient,
          average: t.assignments.average,
          weighted: t.assignments.weightedScore,
          notes: t.common.notes,
        },
        rows: studentTranscript.subjectRows.map((row) => ({
          subject: lang === 'ar' ? row.subjectName : row.subjectNameFr,
          scores: row.scoresSummary || '—',
          assessments: formatNumber(row.assessmentsCount, 0),
          coefficient: formatNumber(row.coefficient, 0),
          average: `${formatNumber(row.subjectAverageOutOf20, 2)} / 20`,
          weighted: formatNumber(row.weightedPoints, 2),
          note: row.notes.join(' · ') || '—',
          averageNumeric: row.subjectAverageOutOf20,
        })),
        totals: {
          label: t.assignments.totalsLabel,
          totalCoefficients: formatNumber(studentTranscript.totalCoefficients, 0),
          totalWeightedPoints: formatNumber(studentTranscript.totalWeightedPoints, 2),
          generalAverage:
            studentTranscript.generalAverageOutOf20 !== null
              ? `${formatNumber(studentTranscript.generalAverageOutOf20, 2)} / 20`
              : '—',
        },
        signatures: {
          teacher: t.assignments.teacherSignature,
          director: t.assignments.directorSignature,
        },
        emptyText: t.assignments.noGradesForSelection,
      });
      pushToast(t.assignments.pngExported, 'success');
      return;
    }

    if (transcriptMode === 'class' && classTranscript) {
      const cls = classTranscript.classroom;
      const slug = cls.id.replace(/[^a-zA-Z0-9_-]/g, '-');
      exportClassTranscriptPng({
        filename: `class-transcript-${slug}.png`,
        isRtl,
        institutionName,
        academicYear: inst.academicYear,
        city: inst.city,
        reportTitle: t.assignments.transcriptTitleClass,
        generatedDateLabel,
        classroomName: cls.name,
        classroomLevel: `${cls.level} · ${t.students.studentsCount}: ${formatNumber(
          classTranscript.studentRows.length,
          0
        )}`,
        stats: {
          classAverageLabel: t.assignments.classAverage,
          classAverageValue:
            classTranscript.classAverageOutOf20 !== null
              ? `${formatNumber(classTranscript.classAverageOutOf20, 2)}/20`
              : '—',
          highestLabel: t.assignments.highestAverage,
          highestValue:
            classTranscript.highestAverage !== null
              ? `${formatNumber(classTranscript.highestAverage, 2)}/20`
              : '—',
          lowestLabel: t.assignments.lowestAverage,
          lowestValue:
            classTranscript.lowestAverage !== null
              ? `${formatNumber(classTranscript.lowestAverage, 2)}/20`
              : '—',
          passRateLabel: t.assignments.passRate,
          passRateValue:
            classTranscript.passRate !== null ? `${formatNumber(classTranscript.passRate, 1)}%` : '—',
        },
        headers: {
          rank: t.assignments.rank,
          regNumber: t.students.regNumber,
          student: t.assignments.student,
          subjectsCount: t.assignments.subjectsCount,
          average: t.assignments.average,
          appreciation: t.assignments.appreciation,
        },
        rows: classTranscript.studentRows.map((row) => ({
          rank: row.rank !== null ? `#${row.rank}` : '—',
          regNumber: row.student.registrationNumber,
          student: lang === 'ar' ? row.student.fullName : row.student.fullNameFr,
          subjectsCount: formatNumber(row.gradedSubjectsCount, 0),
          average:
            row.averageOutOf20 !== null ? `${formatNumber(row.averageOutOf20, 2)} / 20` : '—',
          appreciation: getMentionLabel(row.mentionKey),
          averageNumeric: row.averageOutOf20,
        })),
        signatures: {
          teacher: t.assignments.teacherSignature,
          director: t.assignments.directorSignature,
        },
        emptyText: t.assignments.noGradesForSelection,
      });
      pushToast(t.assignments.pngExported, 'success');
    }
  };

  const openStudentTranscript = (targetStudentId: string) => {
    setSelectedTranscriptStudentId(targetStudentId);
    setTranscriptMode('student');
    setTab('transcript');
  };

  // Group assignments by due date for Calendar view
  const assignmentsByDate = useMemo(() => {
    const groups = new Map<string, typeof scopedState.assignments>();
    for (const a of scopedState.assignments) {
      const list = groups.get(a.dueDate) ?? [];
      list.push(a);
      groups.set(a.dueDate, list);
    }
    return Array.from(groups.entries()).sort(([d1], [d2]) => d1.localeCompare(d2));
  }, [scopedState.assignments]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.assignments.title}
        subtitle={t.assignments.subtitle}
        actions={
          <>
            {tab !== 'transcript' && (
              <button
                type="button"
                onClick={() => setTab('transcript')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900/30 bg-blue-50/70 px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-100/80 dark:border-blue-500/40 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950 cursor-pointer whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{t.assignments.openTranscript}</span>
              </button>
            )}
            {tab === 'grades' && (
              <>
                <button
                  type="button"
                  onClick={handleExportGradebook}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.common.exportCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={triggerPrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t.common.exportPdf}</span>
                </button>
              </>
            )}
            {tab === 'transcript' && (
              <>
                <button
                  type="button"
                  onClick={triggerPrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t.assignments.printTranscript}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTranscriptPng}
                  disabled={
                    (transcriptMode === 'student' && !studentTranscript) ||
                    (transcriptMode === 'class' && !classTranscript)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span>{t.assignments.exportPng}</span>
                </button>
              </>
            )}
            {canEdit && tab === 'assignments' && (
              <button
                type="button"
                onClick={() => setAsgModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.assignments.addAssignment}</span>
              </button>
            )}
            {canEdit && tab === 'grades' && (
              <button
                type="button"
                onClick={() => setGradeModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.assignments.addGrade}</span>
              </button>
            )}
          </>
        }
      />

      {/* Tabs + View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('assignments')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'assignments'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.assignments.tabAssignments} ({scopedState.assignments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('grades')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'grades'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.assignments.tabGrades} ({scopedState.grades.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('transcript')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'transcript'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{t.assignments.tabTranscript}</span>
          </button>
        </div>

        {tab === 'assignments' && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setAsgView('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                asgView === 'list'
                  ? 'bg-blue-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>{t.assignments.viewList}</span>
            </button>
            <button
              type="button"
              onClick={() => setAsgView('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                asgView === 'calendar'
                  ? 'bg-blue-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{t.assignments.viewCalendar}</span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {tab === 'assignments' && (
        <>
          {scopedState.assignments.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : asgView === 'list' ? (
            <div className="grid gap-4 md:grid-cols-2">
              {scopedState.assignments.map((asg) => {
                const sub = subjectMap.get(asg.subjectId);
                const cls = classMap.get(asg.classId);
                return (
                  <div
                    key={asg.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {lang === 'ar' ? sub?.name : sub?.nameFr} · {cls?.name}
                        </div>
                        <span
                          className={`text-xs font-bold shrink-0 ${
                            asg.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : asg.status === 'overdue'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-blue-800 dark:text-blue-400'
                          }`}
                        >
                          {asg.status === 'completed'
                            ? t.assignments.statusCompleted
                            : asg.status === 'overdue'
                              ? t.assignments.statusOverdue
                              : t.assignments.statusOpen}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                        {asg.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {asg.description}
                      </p>
                      {asg.attachmentName && (
                        <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-blue-800 dark:text-blue-400">
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>{asg.attachmentName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.assignments.dueDate}:{' '}
                        <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                          {formatDate(asg.dueDate)}
                        </strong>
                      </span>
                      {canEdit && (
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`${t.common.status} ${asg.title}`}
                            value={asg.status}
                            onChange={(e) =>
                              updateAssignmentStatus(
                                asg.id,
                                e.target.value as 'open' | 'completed' | 'overdue'
                              )
                            }
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="open">{t.assignments.statusOpen}</option>
                            <option value="completed">{t.assignments.statusCompleted}</option>
                            <option value="overdue">{t.assignments.statusOverdue}</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              deleteAssignment(asg.id);
                              pushToast(t.common.successDeleted, 'info');
                            }}
                            aria-label={`${t.common.delete} ${asg.title}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {assignmentsByDate.map(([dateKey, list]) => (
                <div
                  key={dateKey}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="font-mono-tabular text-xs font-bold text-blue-800 dark:text-blue-400">
                    {formatDate(dateKey)}
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {list.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {classMap.get(item.classId)?.name} ·{' '}
                            {lang === 'ar'
                              ? subjectMap.get(item.subjectId)?.name
                              : subjectMap.get(item.subjectId)?.nameFr}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
                          /{item.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: GRADES & AUTO AVERAGES */}
      {tab === 'grades' && (
        <div className="space-y-6">
          {/* Student Averages Summary */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-start">{t.assignments.student}</th>
                  <th className="px-4 py-3 text-start">{t.students.classroom}</th>
                  <th className="px-4 py-3 text-end">{t.assignments.average}</th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {studentAverages.map(({ student, average }) => (
                  <tr key={student.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {lang === 'ar' ? student.fullName : student.fullNameFr}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {classMap.get(student.classId)?.name}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular font-bold">
                      {average !== null ? (
                        <span
                          dir="ltr"
                          className={`inline-block ${
                            average >= 14
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : average >= 10
                                ? 'text-blue-800 dark:text-blue-400'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {formatNumber(average, 2)} / 20
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => openStudentTranscript(student.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="h-3 w-3" />
                        <span>{t.assignments.openTranscript}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Detailed Grade Entries */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-start">{t.assignments.student}</th>
                  <th className="px-4 py-3 text-start">{t.timetable.subject}</th>
                  <th className="px-4 py-3 text-start">{t.assignments.assessment}</th>
                  <th className="px-4 py-3 text-end">{t.assignments.score}</th>
                  <th className="px-4 py-3 text-start">{t.common.notes}</th>
                  {canEdit && <th className="px-4 py-3 text-end">{t.common.actions}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scopedState.grades.map((g) => {
                  const stu = studentMap.get(g.studentId);
                  const sub = subjectMap.get(g.subjectId);
                  return (
                    <tr key={g.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {lang === 'ar' ? stu?.fullName : stu?.fullNameFr}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {lang === 'ar' ? sub?.name : sub?.nameFr}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {g.assessmentTitle} · {formatDate(g.date)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono-tabular font-bold text-slate-900 dark:text-white">
                        <span dir="ltr" className="inline-block">
                          {formatNumber(g.score, 2)} / {formatNumber(g.maxScore, 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {g.note || '—'}
                      </td>
                      {canEdit && (
                        <td className="px-4 py-3 text-end">
                          <button
                            type="button"
                            onClick={() => {
                              deleteGrade(g.id);
                              pushToast(t.common.successDeleted, 'info');
                            }}
                            aria-label={`${t.common.delete} ${g.assessmentTitle}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GRADE TRANSCRIPT (STUDENT OR CLASS) + PNG EXPORT */}
      {tab === 'transcript' && (
        <div className="space-y-5">
          {/* Selector Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setTranscriptMode('student')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    transcriptMode === 'student'
                      ? 'bg-blue-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span>{t.assignments.modeStudent}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTranscriptMode('class')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    transcriptMode === 'class'
                      ? 'bg-blue-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{t.assignments.modeClass}</span>
                </button>
              </div>

              {transcriptMode === 'student' ? (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="transcript-student-select"
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap"
                  >
                    {t.assignments.selectStudent}:
                  </label>
                  <select
                    id="transcript-student-select"
                    value={activeTranscriptStudent?.id ?? ''}
                    onChange={(e) => setSelectedTranscriptStudentId(e.target.value)}
                    className="min-w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {scopedState.students.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {lang === 'ar' ? stu.fullName : stu.fullNameFr} ·{' '}
                        {classMap.get(stu.classId)?.name ?? ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="transcript-class-select"
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap"
                  >
                    {t.assignments.selectClass}:
                  </label>
                  <select
                    id="transcript-class-select"
                    value={activeTranscriptClass?.id ?? ''}
                    onChange={(e) => setSelectedTranscriptClassId(e.target.value)}
                    className="min-w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {scopedState.classrooms.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} · {cls.level}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={triggerPrintPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{t.assignments.printTranscript}</span>
              </button>
              <button
                type="button"
                onClick={handleExportTranscriptPng}
                disabled={
                  (transcriptMode === 'student' && !studentTranscript) ||
                  (transcriptMode === 'class' && !classTranscript)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
              >
                <ImageDown className="h-3.5 w-3.5" />
                <span>{t.assignments.exportPng}</span>
              </button>
            </div>
          </div>

          {/* Printable Institutional Transcript Sheet */}
          {transcriptMode === 'student' ? (
            studentTranscript ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
                {/* Institutional Header Banner */}
                <div className="border-b-4 border-amber-400 bg-blue-950 px-6 py-5 text-white">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-lg font-extrabold tracking-tight">
                        {lang === 'ar' ? scopedState.institution.name : scopedState.institution.nameFr}
                      </div>
                      <div className="mt-1 text-xs text-blue-100">
                        {scopedState.institution.academicYear} · {scopedState.institution.city}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="text-base font-bold">{t.assignments.transcriptTitleStudent}</div>
                      <div className="mt-1 font-mono-tabular text-xs text-blue-200">
                        {formatDate(todayIso)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Student Identity & Summary */}
                <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {t.assignments.student}:{' '}
                        {lang === 'ar'
                          ? studentTranscript.student.fullName
                          : studentTranscript.student.fullNameFr}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                        <span>
                          {t.students.regNumber}:{' '}
                          <strong dir="ltr" className="font-mono-tabular text-slate-900 dark:text-slate-100">
                            {studentTranscript.student.registrationNumber}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          {t.assignments.classroomTitleLabel}:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {studentTranscript.classroomName}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          {t.assignments.streamLabel}:{' '}
                          <strong className="text-blue-900 dark:text-blue-300">
                            {studentTranscript.streamName || studentTranscript.classroomLevel || '—'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 rounded-lg border border-blue-200 bg-blue-50/80 px-5 py-3 dark:border-blue-900/60 dark:bg-blue-950/40">
                      <div>
                        <div className="text-[11px] font-semibold text-blue-800 dark:text-blue-300">
                          {t.assignments.generalAverage}
                        </div>
                        <div
                          dir="ltr"
                          className="mt-0.5 font-mono-tabular text-2xl font-extrabold text-blue-950 dark:text-blue-200"
                        >
                          {studentTranscript.generalAverageOutOf20 !== null
                            ? `${formatNumber(studentTranscript.generalAverageOutOf20, 2)} / 20`
                            : '—'}
                        </div>
                      </div>
                      <div className="h-9 w-px bg-blue-200 dark:bg-blue-900/70" />
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {t.assignments.appreciation}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                          {getMentionLabel(studentTranscript.mentionKey)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subject Breakdown Table */}
                {studentTranscript.subjectRows.length === 0 ? (
                  <div className="p-8">
                    <EmptyState title={t.assignments.noGradesForSelection} />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                        <tr>
                          <th className="px-5 py-3 text-start">{t.timetable.subject}</th>
                          <th className="px-4 py-3 text-center">{t.assignments.scoresDetail}</th>
                          <th className="px-4 py-3 text-center">{t.assignments.assessmentsCount}</th>
                          <th className="px-4 py-3 text-center">{t.students.coefficient}</th>
                          <th className="px-4 py-3 text-center">{t.assignments.average}</th>
                          <th className="px-4 py-3 text-center">{t.assignments.weightedScore}</th>
                          <th className="px-5 py-3 text-start">{t.common.notes}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {studentTranscript.subjectRows.map((row) => (
                          <tr
                            key={row.subjectId}
                            className="even:bg-slate-50/50 dark:even:bg-slate-950/30"
                          >
                            <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                              {lang === 'ar' ? row.subjectName : row.subjectNameFr}
                            </td>
                            <td className="px-4 py-3 text-center font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
                              <span dir="ltr" className="inline-block">
                                {row.scoresSummary || '—'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                              {formatNumber(row.assessmentsCount, 0)}
                            </td>
                            <td className="px-4 py-3 text-center font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {formatNumber(row.coefficient, 0)}
                            </td>
                            <td className="px-4 py-3 text-center font-mono-tabular font-bold">
                              <span
                                dir="ltr"
                                className={`inline-block ${
                                  row.subjectAverageOutOf20 >= 14
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : row.subjectAverageOutOf20 >= 10
                                      ? 'text-blue-800 dark:text-blue-400'
                                      : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {formatNumber(row.subjectAverageOutOf20, 2)} / 20
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                              {formatNumber(row.weightedPoints, 2)}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                              {row.notes.join(' · ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t-2 border-blue-200 bg-blue-50/70 text-sm font-bold text-blue-950 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-200">
                        <tr>
                          <td className="px-5 py-3.5">{t.assignments.totalsLabel}</td>
                          <td className="px-4 py-3.5 text-center">—</td>
                          <td className="px-4 py-3.5 text-center">—</td>
                          <td className="px-4 py-3.5 text-center font-mono-tabular">
                            {formatNumber(studentTranscript.totalCoefficients, 0)}
                          </td>
                          <td className="px-4 py-3.5 text-center font-mono-tabular">
                            <span dir="ltr" className="inline-block">
                              {studentTranscript.generalAverageOutOf20 !== null
                                ? `${formatNumber(studentTranscript.generalAverageOutOf20, 2)} / 20`
                                : '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center font-mono-tabular">
                            {formatNumber(studentTranscript.totalWeightedPoints, 2)}
                          </td>
                          <td className="px-5 py-3.5 text-xs">
                            {getMentionLabel(studentTranscript.mentionKey)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {/* Signature Footer */}
                <div className="grid grid-cols-2 gap-8 border-t border-slate-200 px-6 py-6 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  <div>
                    <div>{t.assignments.teacherSignature}</div>
                    <div className="mx-auto mt-8 h-px w-44 bg-slate-300 dark:bg-slate-700" />
                  </div>
                  <div>
                    <div>{t.assignments.directorSignature}</div>
                    <div className="mx-auto mt-8 h-px w-44 bg-slate-300 dark:bg-slate-700" />
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState title={t.common.noData} />
            )
          ) : classTranscript ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
              {/* Institutional Header Banner */}
              <div className="border-b-4 border-amber-400 bg-blue-950 px-6 py-5 text-white">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-lg font-extrabold tracking-tight">
                      {lang === 'ar' ? scopedState.institution.name : scopedState.institution.nameFr}
                    </div>
                    <div className="mt-1 text-xs text-blue-100">
                      {scopedState.institution.academicYear} · {scopedState.institution.city}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-base font-bold">{t.assignments.transcriptTitleClass}</div>
                    <div className="mt-1 font-mono-tabular text-xs text-blue-200">
                      {formatDate(todayIso)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Class Identity & KPI Strip */}
              <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {classTranscript.classroom.name}
                    </h3>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {classTranscript.classroom.level} · {t.students.studentsCount}:{' '}
                      <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                        {formatNumber(classTranscript.studentRows.length, 0)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {t.assignments.classAverage}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono-tabular text-base font-extrabold text-blue-900 dark:text-blue-300"
                      >
                        {classTranscript.classAverageOutOf20 !== null
                          ? `${formatNumber(classTranscript.classAverageOutOf20, 2)}/20`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {t.assignments.highestAverage}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono-tabular text-base font-extrabold text-emerald-700 dark:text-emerald-400"
                      >
                        {classTranscript.highestAverage !== null
                          ? `${formatNumber(classTranscript.highestAverage, 2)}/20`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {t.assignments.lowestAverage}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono-tabular text-base font-extrabold text-red-600 dark:text-red-400"
                      >
                        {classTranscript.lowestAverage !== null
                          ? `${formatNumber(classTranscript.lowestAverage, 2)}/20`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {t.assignments.passRate}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono-tabular text-base font-extrabold text-teal-700 dark:text-teal-400"
                      >
                        {classTranscript.passRate !== null
                          ? `${formatNumber(classTranscript.passRate, 1)}%`
                          : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Class Ranked Roster Table */}
              {classTranscript.studentRows.length === 0 ? (
                <div className="p-8">
                  <EmptyState title={t.assignments.noGradesForSelection} />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 text-center">{t.assignments.rank}</th>
                        <th className="px-4 py-3 text-start">{t.students.regNumber}</th>
                        <th className="px-4 py-3 text-start">{t.assignments.student}</th>
                        <th className="px-4 py-3 text-center">{t.assignments.subjectsCount}</th>
                        <th className="px-4 py-3 text-center">{t.assignments.average}</th>
                        <th className="px-4 py-3 text-start">{t.assignments.appreciation}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {classTranscript.studentRows.map((row) => (
                        <tr
                          key={row.student.id}
                          className="even:bg-slate-50/50 dark:even:bg-slate-950/30"
                        >
                          <td className="px-4 py-3 text-center font-mono-tabular font-bold text-blue-900 dark:text-blue-300">
                            {row.rank !== null ? `#${row.rank}` : '—'}
                          </td>
                          <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                            <span dir="ltr" className="inline-block">
                              {row.student.registrationNumber}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            <button
                              type="button"
                              onClick={() => openStudentTranscript(row.student.id)}
                              className="text-start hover:text-blue-800 hover:underline dark:hover:text-blue-300 cursor-pointer"
                            >
                              {lang === 'ar' ? row.student.fullName : row.student.fullNameFr}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                            {formatNumber(row.gradedSubjectsCount, 0)}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular font-bold">
                            {row.averageOutOf20 !== null ? (
                              <span
                                dir="ltr"
                                className={`inline-block ${
                                  row.averageOutOf20 >= 14
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : row.averageOutOf20 >= 10
                                      ? 'text-blue-800 dark:text-blue-400'
                                      : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {formatNumber(row.averageOutOf20, 2)} / 20
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {getMentionLabel(row.mentionKey)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Signature Footer */}
              <div className="grid grid-cols-2 gap-8 border-t border-slate-200 px-6 py-6 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <div>
                  <div>{t.assignments.teacherSignature}</div>
                  <div className="mx-auto mt-8 h-px w-44 bg-slate-300 dark:bg-slate-700" />
                </div>
                <div>
                  <div>{t.assignments.directorSignature}</div>
                  <div className="mx-auto mt-8 h-px w-44 bg-slate-300 dark:bg-slate-700" />
                </div>
              </div>
            </div>
          ) : (
            <EmptyState title={t.common.noData} />
          )}
        </div>
      )}

      {/* Add Assignment Modal */}
      <Modal
        open={asgModalOpen}
        title={t.assignments.addAssignment}
        onClose={() => setAsgModalOpen(false)}
      >
        <form onSubmit={handleCreateAssignment} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.assignments.assignmentTitle}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.assignments.description}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.classroom}</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {scopedState.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.subject}</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {fullState.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {lang === 'ar' ? sub.name : sub.nameFr}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.assignments.dueDate}</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.assignments.maxScore}</label>
              <input
                type="number"
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.assignments.attachment}</label>
            <input
              type="text"
              value={attachmentName}
              onChange={(e) => setAttachmentName(e.target.value)}
              placeholder="Exercice_Chapitre4.pdf"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <p className="text-[11px] text-slate-500">{t.assignments.notifyHint}</p>
          {asgErr && <p className="text-xs font-semibold text-red-600">{asgErr}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAsgModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Grade Modal */}
      <Modal
        open={gradeModalOpen}
        title={t.assignments.addGrade}
        onClose={() => setGradeModalOpen(false)}
      >
        <form onSubmit={handleAddGrade} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.assignments.student}</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {scopedState.students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {lang === 'ar' ? stu.fullName : stu.fullNameFr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.subject}</label>
              <select
                value={gradeSubjectId}
                onChange={(e) => setGradeSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {fullState.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {lang === 'ar' ? sub.name : sub.nameFr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{t.assignments.assessment}</label>
            <input
              type="text"
              value={assessmentTitle}
              onChange={(e) => setAssessmentTitle(e.target.value)}
              placeholder="اختبار الفصل الأول"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.assignments.score}</label>
              <input
                type="number"
                step="0.25"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.assignments.maxScore}</label>
              <input
                type="number"
                value={gradeMax}
                onChange={(e) => setGradeMax(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.notes}</label>
            <input
              type="text"
              value={gradeNote}
              onChange={(e) => setGradeNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {gradeErr && <p className="text-xs font-semibold text-red-600">{gradeErr}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGradeModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
