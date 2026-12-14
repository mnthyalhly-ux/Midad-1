import React, { useMemo, useState } from 'react';
import { Download, Layers, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { parseStudentsCsv } from '../../utils/eduLogic';
import { downloadCsvFile } from '../../utils/exportHelpers';
import { ConfirmModal, EmptyState, Modal, PageHeader } from '../ui/Primitives';
import type { Classroom, StreamTrack, Student, Subject } from '../../types/edu';

type ConfirmDeleteTarget =
  | { type: 'student'; id: string; label: string }
  | { type: 'class'; id: string; label: string }
  | { type: 'stream'; id: string; label: string }
  | { type: 'subject'; id: string; label: string }
  | null;

export function StudentsPage() {
  const { t, lang, formatNumber } = useI18n();
  const {
    currentUser,
    scopedState,
    fullState,
    addStudent,
    updateStudent,
    importStudents,
    deleteStudent,
    addClassroom,
    updateClassroom,
    deleteClassroom,
    addStream,
    updateStream,
    deleteStream,
    addSubject,
    updateSubject,
    deleteSubject,
    pushToast,
  } = useApp();

  const canManageCatalog = currentUser?.role === 'director' || currentUser?.role === 'admin';
  const [tab, setTab] = useState<'students' | 'classes' | 'streams' | 'subjects'>('students');
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'reg' | 'class'>('name');

  // Modals
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Classroom | null>(null);
  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [editingStream, setEditingStream] = useState<StreamTrack | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmDeleteTarget>(null);

  // Student form
  const [fullName, setFullName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [studentClassId, setStudentClassId] = useState(scopedState.classrooms[0]?.id ?? '');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [birthDate, setBirthDate] = useState('2010-05-15');
  const [studentErr, setStudentErr] = useState('');

  // CSV import
  const [csvText, setCsvText] = useState(
    'الاسم الكامل,رقم التسجيل,ولي الأمر,الهاتف,البريد\nنور الهدى بن سعيد,EN-2026-014,عبد الكريم بن سعيد,+213 555 21 30 44,a.bensaid@famille.edu\nسامي كمال,EN-2026-015,رشيد كمال,+213 551 90 42 11,r.kamal@famille.edu'
  );
  const [csvTargetClass, setCsvTargetClass] = useState(scopedState.classrooms[0]?.id ?? '');
  const [csvErr, setCsvErr] = useState('');

  // Class form
  const [className, setClassName] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [classRoom, setClassRoom] = useState('');
  const [classCapacity, setClassCapacity] = useState('30');
  const [classStreamId, setClassStreamId] = useState(fullState.streams[0]?.id ?? '');

  // Stream form
  const [streamName, setStreamName] = useState('');
  const [streamNameFr, setStreamNameFr] = useState('');
  const [streamCode, setStreamCode] = useState('');
  const [streamDesc, setStreamDesc] = useState('');

  // Subject form
  const [subName, setSubName] = useState('');
  const [subNameFr, setSubNameFr] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subCoeff, setSubCoeff] = useState('2');

  const classMap = useMemo(
    () => new Map(fullState.classrooms.map((c) => [c.id, c])),
    [fullState.classrooms]
  );

  const streamMap = useMemo(
    () => new Map(fullState.streams.map((s) => [s.id, s])),
    [fullState.streams]
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedState.students
      .filter((s) => {
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.fullNameFr.toLowerCase().includes(q) ||
          s.registrationNumber.toLowerCase().includes(q) ||
          s.parentName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'reg') return a.registrationNumber.localeCompare(b.registrationNumber);
        if (sortBy === 'class') return a.classId.localeCompare(b.classId);
        return a.fullName.localeCompare(b.fullName);
      });
  }, [scopedState.students, query, classFilter, sortBy]);

  const openAddStudentModal = () => {
    setEditingStudent(null);
    setFullName('');
    setRegNumber('');
    setStudentClassId(scopedState.classrooms[0]?.id ?? '');
    setParentName('');
    setParentPhone('');
    setParentEmail('');
    setBirthDate('2010-05-15');
    setStudentErr('');
    setStudentModalOpen(true);
  };

  const openEditStudentModal = (stu: Student) => {
    setEditingStudent(stu);
    setFullName(stu.fullName);
    setRegNumber(stu.registrationNumber);
    setStudentClassId(stu.classId);
    setParentName(stu.parentName);
    setParentPhone(stu.parentPhone);
    setParentEmail(stu.parentEmail);
    setBirthDate(stu.birthDate);
    setStudentErr('');
    setStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !regNumber.trim() || !studentClassId) {
      setStudentErr(t.common.errorRequired);
      return;
    }
    const parts = fullName.trim().split(/\s+/);
    const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : fullName.slice(0, 2);

    if (editingStudent) {
      updateStudent({
        ...editingStudent,
        fullName: fullName.trim(),
        fullNameFr: fullName.trim(),
        registrationNumber: regNumber.trim(),
        classId: studentClassId,
        parentName: parentName.trim() || editingStudent.parentName,
        parentPhone: parentPhone.trim() || editingStudent.parentPhone,
        parentEmail: parentEmail.trim() || editingStudent.parentEmail,
        birthDate,
        avatarInitials: initials,
      });
    } else {
      addStudent({
        fullName: fullName.trim(),
        fullNameFr: fullName.trim(),
        registrationNumber: regNumber.trim(),
        classId: studentClassId,
        parentId: 'user-parent-1',
        parentName: parentName.trim() || 'ولي الأمر',
        parentPhone: parentPhone.trim() || '+213 550 00 00 00',
        parentEmail: parentEmail.trim() || 'parent@famille.edu',
        birthDate,
        avatarInitials: initials,
        status: 'active',
      });
    }
    setEditingStudent(null);
    setStudentErr('');
    setStudentModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const handleImportCsv = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseStudentsCsv(
      csvText,
      csvTargetClass || scopedState.classrooms[0]?.id || 'cls-3as-1'
    );
    if (parsed.students.length === 0) {
      setCsvErr(parsed.errors[0] || t.common.errorRequired);
      return;
    }
    importStudents(parsed.students);
    setCsvErr('');
    setCsvModalOpen(false);
    pushToast(`${t.students.importSuccess} (${parsed.students.length})`, 'success');
  };

  const handleExportStudents = () => {
    downloadCsvFile(
      'edu-organize-students.csv',
      [
        t.students.regNumber,
        t.students.fullName,
        t.students.classroom,
        t.students.parentName,
        t.students.parentPhone,
        t.students.parentEmail,
      ],
      filteredStudents.map((s) => [
        s.registrationNumber,
        lang === 'ar' ? s.fullName : s.fullNameFr,
        classMap.get(s.classId)?.name ?? s.classId,
        s.parentName,
        s.parentPhone,
        s.parentEmail,
      ])
    );
    pushToast(t.common.exportCsv, 'info');
  };

  const openAddClassModal = () => {
    setEditingClass(null);
    setClassName('');
    setClassLevel('');
    setClassRoom('');
    setClassCapacity('30');
    setClassStreamId(fullState.streams[0]?.id ?? '');
    setClassModalOpen(true);
  };

  const openEditClassModal = (cls: Classroom) => {
    setEditingClass(cls);
    setClassName(cls.name);
    setClassLevel(cls.level);
    setClassRoom(cls.room);
    setClassCapacity(String(cls.capacity));
    setClassStreamId(cls.streamId ?? fullState.streams[0]?.id ?? '');
    setClassModalOpen(true);
  };

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !classLevel.trim()) return;
    const selectedStream = streamMap.get(classStreamId);

    if (editingClass) {
      updateClassroom({
        ...editingClass,
        name: className.trim(),
        level: classLevel.trim(),
        room: classRoom.trim() || editingClass.room,
        capacity: Number(classCapacity) || 30,
        streamId: selectedStream?.id,
        streamName: selectedStream?.name,
      });
    } else {
      addClassroom({
        name: className.trim(),
        level: classLevel.trim(),
        room: classRoom.trim() || 'قاعة 105',
        capacity: Number(classCapacity) || 30,
        streamId: selectedStream?.id,
        streamName: selectedStream?.name,
        homeroomTeacherId:
          fullState.users.find((u) => u.role === 'teacher')?.id ?? 'user-teacher-1',
      });
    }
    setEditingClass(null);
    setClassModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const openAddStreamModal = () => {
    setEditingStream(null);
    setStreamName('');
    setStreamNameFr('');
    setStreamCode('');
    setStreamDesc('');
    setStreamModalOpen(true);
  };

  const openEditStreamModal = (stream: StreamTrack) => {
    setEditingStream(stream);
    setStreamName(stream.name);
    setStreamNameFr(stream.nameFr);
    setStreamCode(stream.code);
    setStreamDesc(stream.description ?? '');
    setStreamModalOpen(true);
  };

  const handleSaveStream = (e: React.FormEvent) => {
    e.preventDefault();
    if (!streamName.trim() || !streamCode.trim()) return;
    if (editingStream) {
      updateStream({
        ...editingStream,
        name: streamName.trim(),
        nameFr: streamNameFr.trim() || streamName.trim(),
        code: streamCode.trim().toUpperCase(),
        description: streamDesc.trim() || undefined,
      });
    } else {
      addStream({
        name: streamName.trim(),
        nameFr: streamNameFr.trim() || streamName.trim(),
        code: streamCode.trim().toUpperCase(),
        description: streamDesc.trim() || undefined,
      });
    }
    setEditingStream(null);
    setStreamModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const openAddSubjectModal = () => {
    setEditingSubject(null);
    setSubName('');
    setSubNameFr('');
    setSubCode('');
    setSubCoeff('2');
    setSubjectModalOpen(true);
  };

  const openEditSubjectModal = (sub: Subject) => {
    setEditingSubject(sub);
    setSubName(sub.name);
    setSubNameFr(sub.nameFr);
    setSubCode(sub.code);
    setSubCoeff(String(sub.coefficient));
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !subCode.trim()) return;
    if (editingSubject) {
      updateSubject({
        ...editingSubject,
        name: subName.trim(),
        nameFr: subNameFr.trim() || subName.trim(),
        code: subCode.trim().toUpperCase(),
        coefficient: Number(subCoeff) || 2,
      });
    } else {
      addSubject({
        name: subName.trim(),
        nameFr: subNameFr.trim() || subName.trim(),
        code: subCode.trim().toUpperCase(),
        coefficient: Number(subCoeff) || 2,
        color: 'blue',
      });
    }
    setEditingSubject(null);
    setSubjectModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const executeConfirmedDelete = () => {
    if (!confirmTarget) return;
    if (confirmTarget.type === 'student') {
      deleteStudent(confirmTarget.id);
    } else if (confirmTarget.type === 'class') {
      deleteClassroom(confirmTarget.id);
    } else if (confirmTarget.type === 'stream') {
      deleteStream(confirmTarget.id);
    } else if (confirmTarget.type === 'subject') {
      deleteSubject(confirmTarget.id);
    }
    setConfirmTarget(null);
    pushToast(t.common.successDeleted, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.students.title}
        subtitle={t.students.subtitle}
        actions={
          <>
            {tab === 'students' && (
              <>
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.common.importCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudents}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.common.exportCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={openAddStudentModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.students.addStudent}</span>
                </button>
              </>
            )}
            {tab === 'classes' && canManageCatalog && (
              <button
                type="button"
                onClick={openAddClassModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.students.addClass}</span>
              </button>
            )}
            {tab === 'streams' && canManageCatalog && (
              <button
                type="button"
                onClick={openAddStreamModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.students.addStream}</span>
              </button>
            )}
            {tab === 'subjects' && canManageCatalog && (
              <button
                type="button"
                onClick={openAddSubjectModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.students.addSubject}</span>
              </button>
            )}
          </>
        }
      />

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(['students', 'classes', 'streams', 'subjects'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === key
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {key === 'students'
              ? `${t.students.tabStudents} (${scopedState.students.length})`
              : key === 'classes'
                ? `${t.students.tabClasses} (${scopedState.classrooms.length})`
                : key === 'streams'
                  ? `${t.students.tabStreams} (${fullState.streams.length})`
                  : `${t.students.tabSubjects} (${fullState.subjects.length})`}
          </button>
        ))}
      </div>

      {/* TAB 1: STUDENTS */}
      {tab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.common.search}
                aria-label={t.common.search}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pe-3 ps-9 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label={t.students.classroom}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">{t.common.all}</option>
              {scopedState.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'reg' | 'class')}
              aria-label={t.students.sortBy}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="name">
                {t.students.sortBy}: {t.students.sortName}
              </option>
              <option value="reg">
                {t.students.sortBy}: {t.students.sortReg}
              </option>
              <option value="class">
                {t.students.sortBy}: {t.students.sortClass}
              </option>
            </select>
          </div>

          {filteredStudents.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{t.students.fullName}</th>
                    <th className="px-4 py-3 text-start">{t.students.regNumber}</th>
                    <th className="px-4 py-3 text-start">{t.students.classroom}</th>
                    <th className="px-4 py-3 text-start">{t.students.parentName}</th>
                    <th className="px-4 py-3 text-start">{t.students.parentPhone}</th>
                    <th className="px-4 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStudents.map((stu) => (
                    <tr
                      key={stu.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-900 dark:bg-blue-900/50 dark:text-blue-200">
                            {stu.avatarInitials}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {lang === 'ar' ? stu.fullName : stu.fullNameFr}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {stu.parentEmail}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span dir="ltr" className="inline-block">
                          {stu.registrationNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {classMap.get(stu.classId)?.name ?? stu.classId}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {stu.parentName}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                        <span dir="ltr" className="inline-block">
                          {stu.parentPhone}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditStudentModal(stu)}
                            aria-label={`${t.common.edit} ${stu.fullName}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 dark:hover:text-blue-300 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                type: 'student',
                                id: stu.id,
                                label: stu.fullName,
                              })
                            }
                            aria-label={`${t.common.delete} ${stu.fullName}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CLASSES */}
      {tab === 'classes' && (
        <div className="space-y-4">
          {scopedState.classrooms.length === 0 ? (
            <EmptyState
              title={t.common.noData}
              action={
                canManageCatalog ? (
                  <button
                    type="button"
                    onClick={openAddClassModal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.students.addClass}</span>
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {scopedState.classrooms.map((cls) => {
                const count = scopedState.students.filter((s) => s.classId === cls.id).length;
                const linkedStream = cls.streamId
                  ? streamMap.get(cls.streamId)?.name ?? cls.streamName
                  : cls.streamName;
                return (
                  <div
                    key={cls.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-base font-bold text-slate-900 dark:text-white">
                          {cls.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {cls.level} · {cls.room}
                        </div>
                        {linkedStream && (
                          <div className="mt-1.5 text-xs font-semibold text-blue-800 dark:text-blue-400">
                            {t.students.selectStream}: {linkedStream}
                          </div>
                        )}
                      </div>
                      {canManageCatalog && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditClassModal(cls)}
                            aria-label={`${t.common.edit} ${cls.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 dark:hover:text-blue-300 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                type: 'class',
                                id: cls.id,
                                label: cls.name,
                              })
                            }
                            aria-label={`${t.common.delete} ${cls.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <span className="font-mono-tabular font-semibold text-blue-800 dark:text-blue-400">
                        {formatNumber(count, 0)} / {formatNumber(cls.capacity, 0)}{' '}
                        {t.students.studentsCount}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STREAMS */}
      {tab === 'streams' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Layers className="h-4 w-4 text-blue-800 dark:text-blue-400 shrink-0" />
              <span>{t.students.allStreamsHint}</span>
            </div>
            {canManageCatalog && (
              <button
                type="button"
                onClick={openAddStreamModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.students.addStream}</span>
              </button>
            )}
          </div>

          {fullState.streams.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{t.students.streamName}</th>
                    <th className="px-4 py-3 text-start">{t.students.streamCode}</th>
                    <th className="px-4 py-3 text-start">{t.common.notes}</th>
                    {canManageCatalog && (
                      <th className="px-4 py-3 text-end">{t.common.actions}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fullState.streams.map((stream) => (
                    <tr
                      key={stream.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {lang === 'ar' ? stream.name : stream.nameFr}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-blue-800 dark:text-blue-400">
                        {stream.code}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {stream.description || '—'}
                      </td>
                      {canManageCatalog && (
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditStreamModal(stream)}
                              aria-label={`${t.common.edit} ${stream.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 dark:hover:text-blue-300 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmTarget({
                                  type: 'stream',
                                  id: stream.id,
                                  label: stream.name,
                                })
                              }
                              aria-label={`${t.common.delete} ${stream.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SUBJECTS */}
      {tab === 'subjects' && (
        <div className="space-y-4">
          {fullState.subjects.length === 0 ? (
            <EmptyState
              title={t.common.noData}
              action={
                canManageCatalog ? (
                  <button
                    type="button"
                    onClick={openAddSubjectModal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.students.addSubject}</span>
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{t.students.subjectName}</th>
                    <th className="px-4 py-3 text-start">{t.students.subjectCode}</th>
                    <th className="px-4 py-3 text-end">{t.students.coefficient}</th>
                    {canManageCatalog && (
                      <th className="px-4 py-3 text-end">{t.common.actions}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fullState.subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {lang === 'ar' ? sub.name : sub.nameFr}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                        {sub.code}
                      </td>
                      <td className="px-4 py-3 text-end font-mono-tabular font-bold text-blue-800 dark:text-blue-400">
                        {formatNumber(sub.coefficient, 0)}
                      </td>
                      {canManageCatalog && (
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSubjectModal(sub)}
                              aria-label={`${t.common.edit} ${sub.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 dark:hover:text-blue-300 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmTarget({
                                  type: 'subject',
                                  id: sub.id,
                                  label: sub.name,
                                })
                              }
                              aria-label={`${t.common.delete} ${sub.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={studentModalOpen}
        title={editingStudent ? t.students.editStudent : t.students.addStudent}
        onClose={() => setStudentModalOpen(false)}
      >
        <form onSubmit={handleSaveStudent} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.fullName}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.regNumber}</label>
              <input
                type="text"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="EN-2026-019"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.classroom}</label>
              <select
                value={studentClassId}
                onChange={(e) => setStudentClassId(e.target.value)}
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
              <label className="mb-1 block text-xs font-semibold">{t.students.birthDate}</label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.parentName}</label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.parentPhone}</label>
              <input
                type="text"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="+213 550 00 00 00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.parentEmail}</label>
            <input
              type="email"
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              placeholder="parent@famille.edu"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {studentErr && <p className="text-xs font-semibold text-red-600">{studentErr}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStudentModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvModalOpen}
        title={t.common.importCsv}
        onClose={() => setCsvModalOpen(false)}
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">{t.students.csvHelp}</p>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.classroom}</label>
            <select
              value={csvTargetClass}
              onChange={(e) => setCsvTargetClass(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {scopedState.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          {csvErr && <p className="text-xs font-semibold text-red-600">{csvErr}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
            >
              {t.common.importCsv}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Class Modal */}
      <Modal
        open={classModalOpen}
        title={editingClass ? t.students.editClass : t.students.addClass}
        onClose={() => setClassModalOpen(false)}
      >
        <form onSubmit={handleSaveClass} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.className}</label>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="3 ثانوي تقني رياضي"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.level}</label>
              <input
                type="text"
                required
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                placeholder="3AS"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.capacity}</label>
              <input
                type="number"
                value={classCapacity}
                onChange={(e) => setClassCapacity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.selectStream}</label>
              <select
                value={classStreamId}
                onChange={(e) => setClassStreamId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">—</option>
                {fullState.streams.map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {lang === 'ar' ? stream.name : stream.nameFr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.room}</label>
              <input
                type="text"
                value={classRoom}
                onChange={(e) => setClassRoom(e.target.value)}
                placeholder="قاعة 205"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClassModalOpen(false)}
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

      {/* Add / Edit Stream Modal */}
      <Modal
        open={streamModalOpen}
        title={editingStream ? t.students.editStream : t.students.addStream}
        onClose={() => setStreamModalOpen(false)}
      >
        <form onSubmit={handleSaveStream} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.streamName} (AR)</label>
            <input
              type="text"
              required
              value={streamName}
              onChange={(e) => setStreamName(e.target.value)}
              placeholder="هندسة كهربائية"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.students.streamName} (FR / EN)
              </label>
              <input
                type="text"
                value={streamNameFr}
                onChange={(e) => setStreamNameFr(e.target.value)}
                placeholder="Génie Électrique"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.streamCode}</label>
              <input
                type="text"
                required
                value={streamCode}
                onChange={(e) => setStreamCode(e.target.value)}
                placeholder="GE"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.streamDesc}</label>
            <input
              type="text"
              value={streamDesc}
              onChange={(e) => setStreamDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStreamModalOpen(false)}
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

      {/* Add / Edit Subject Modal */}
      <Modal
        open={subjectModalOpen}
        title={editingSubject ? t.students.editSubject : t.students.addSubject}
        onClose={() => setSubjectModalOpen(false)}
      >
        <form onSubmit={handleSaveSubject} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.subjectName} (AR)</label>
            <input
              type="text"
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="علوم الطبيعة والحياة"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t.students.subjectName} (FR / EN)
            </label>
            <input
              type="text"
              value={subNameFr}
              onChange={(e) => setSubNameFr(e.target.value)}
              placeholder="Sciences Naturelles"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.subjectCode}</label>
              <input
                type="text"
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="SVT"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.coefficient}</label>
              <input
                type="number"
                min={1}
                max={9}
                value={subCoeff}
                onChange={(e) => setSubCoeff(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubjectModalOpen(false)}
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

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={t.common.confirmDeleteTitle}
        message={
          confirmTarget
            ? `${t.common.confirmDeleteMessage} (${confirmTarget.label})`
            : t.common.confirmDeleteMessage
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={executeConfirmedDelete}
      />
    </div>
  );
}
