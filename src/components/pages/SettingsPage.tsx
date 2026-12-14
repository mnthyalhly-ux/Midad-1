import React, { useState } from 'react';
import { Pencil, Plus, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { ConfirmModal, Modal, PageHeader } from '../ui/Primitives';
import type { UserProfile, UserRole } from '../../types/edu';

export function SettingsPage() {
  const { t, lang } = useI18n();
  const {
    currentUser,
    isPlatformAdmin,
    fullState,
    updateInstitution,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    pushToast,
  } = useApp();

  const [name, setName] = useState(fullState.institution.name);
  const [nameFr, setNameFr] = useState(fullState.institution.nameFr);
  const [academicYear, setAcademicYear] = useState(fullState.institution.academicYear);
  const [city, setCity] = useState(fullState.institution.city);
  const [email, setEmail] = useState(fullState.institution.email);
  const [phone, setPhone] = useState(fullState.institution.phone);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState<UserRole>('teacher');
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState<UserProfile | null>(null);

  const openAddStaff = () => {
    setEditingStaff(null);
    setStaffName('');
    setStaffEmail('');
    setStaffPhone('');
    setStaffRole('teacher');
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: UserProfile) => {
    setEditingStaff(member);
    setStaffName(member.name);
    setStaffEmail(member.email);
    setStaffPhone(member.phone);
    setStaffRole(member.role);
    setStaffModalOpen(true);
  };

  const handleSaveInstitution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateInstitution({
      ...fullState.institution,
      name: name.trim(),
      nameFr: nameFr.trim() || name.trim(),
      academicYear: academicYear.trim(),
      city: city.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    pushToast(t.common.successSaved, 'success');
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.includes('@')) return;

    if (editingStaff) {
      updateStaffMember({
        ...editingStaff,
        name: staffName.trim(),
        nameFr: staffName.trim(),
        email: staffEmail.trim(),
        phone: staffPhone.trim() || editingStaff.phone,
        role: staffRole,
      });
    } else {
      addStaffMember({
        name: staffName.trim(),
        nameFr: staffName.trim(),
        email: staffEmail.trim(),
        phone: staffPhone.trim() || '+213 550 00 00 00',
        role: staffRole,
        classIds: staffRole === 'teacher' ? [fullState.classrooms[0]?.id ?? 'cls-3as-1'] : undefined,
      });
    }
    setStaffName('');
    setStaffEmail('');
    setStaffPhone('');
    setEditingStaff(null);
    setStaffModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  if (currentUser?.role !== 'director' && !isPlatformAdmin) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        <ShieldAlert className="mx-auto mb-2 h-6 w-6" />
        {t.common.noData}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Institution Profile */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t.settings.institutionProfile}
          </h2>
          <form onSubmit={handleSaveInstitution} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.settings.institutionName} (AR)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.settings.institutionName} (FR / EN)
              </label>
              <input
                type="text"
                value={nameFr}
                onChange={(e) => setNameFr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.settings.academicYear}</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.settings.city}</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.auth.emailLabel}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.students.parentPhone}</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </form>
        </section>

        {/* Staff & Permissions */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.settings.staffAndRoles}
            </h2>
            <button
              type="button"
              onClick={openAddStaff}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.settings.addStaff}</span>
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-blue-800 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>{t.settings.securityNote}</span>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {fullState.users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {lang === 'ar' ? u.name : u.nameFr}
                  </div>
                  <div className="font-mono-tabular text-xs text-slate-500">
                    {u.email} · {u.phone}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-blue-800 dark:text-blue-400">
                    {t.roles[u.role]}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditStaff(u)}
                    aria-label={`${t.common.edit} ${u.name}`}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 dark:hover:text-blue-300 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {u.id !== currentUser?.id && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStaff(u)}
                      aria-label={`${t.common.delete} ${u.name}`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={staffModalOpen}
        title={editingStaff ? t.common.edit : t.settings.addStaff}
        onClose={() => setStaffModalOpen(false)}
      >
        <form onSubmit={handleSaveStaff} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.students.fullName}</label>
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.auth.emailLabel}</label>
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.students.parentPhone}</label>
              <input
                type="text"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.landing.navRoles}</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="teacher">{t.roles.teacher}</option>
                <option value="admin">{t.roles.admin}</option>
                <option value="director">{t.roles.director}</option>
                <option value="parent">{t.roles.parent}</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStaffModalOpen(false)}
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

      <ConfirmModal
        open={Boolean(confirmDeleteStaff)}
        title={t.common.confirmDeleteTitle}
        message={t.common.confirmDeleteMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onCancel={() => setConfirmDeleteStaff(null)}
        onConfirm={() => {
          if (confirmDeleteStaff) {
            deleteStaffMember(confirmDeleteStaff.id);
            pushToast(t.common.successDeleted, 'info');
            setConfirmDeleteStaff(null);
          }
        }}
      />
    </div>
  );
}
