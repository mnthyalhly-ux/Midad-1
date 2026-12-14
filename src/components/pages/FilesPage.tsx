import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { downloadTextFile } from '../../utils/exportHelpers';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import type { DocumentFile, FileKind, UserRole } from '../../types/edu';

export function FilesPage() {
  const { t, lang, formatDate } = useI18n();
  const { currentUser, scopedState, fullState, addDocumentFile, deleteDocumentFile, pushToast } =
    useApp();

  const canUpload = currentUser?.role !== 'parent';
  const [folderMode, setFolderMode] = useState<'all' | 'class' | 'subject' | 'year'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentFile | null>(null);

  // Upload form
  const [fileName, setFileName] = useState('');
  const [fileKind, setFileKind] = useState<FileKind>('pdf');
  const [folderType, setFolderType] = useState<'class' | 'subject' | 'year'>('subject');
  const [folderName, setFolderName] = useState('الرياضيات');
  const [sizeLabel, setSizeLabel] = useState('320 KB');
  const [previewContent, setPreviewContent] = useState('');
  const [allowedRoles, setAllowedRoles] = useState<UserRole[]>([
    'director',
    'teacher',
    'admin',
    'parent',
  ]);
  const [err, setErr] = useState('');

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedState.files.filter((f) => {
      if (folderMode !== 'all' && f.folderType !== folderMode) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.folderName.toLowerCase().includes(q) ||
        f.uploadedBy.toLowerCase().includes(q)
      );
    });
  }, [scopedState.files, folderMode, searchQuery]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setSizeLabel(kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') setFileKind('image');
    else if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') setFileKind('excel');
    else if (ext === 'doc' || ext === 'docx') setFileKind('word');
    else setFileKind('pdf');
  };

  const toggleAllowedRole = (role: UserRole) => {
    setAllowedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName.trim() || !folderName.trim() || allowedRoles.length === 0) {
      setErr(t.common.errorRequired);
      return;
    }
    addDocumentFile({
      name: fileName.trim(),
      kind: fileKind,
      sizeLabel,
      folderType,
      folderName: folderName.trim(),
      academicYear: fullState.institution.academicYear,
      uploadedBy:
        lang === 'ar'
          ? currentUser?.name ?? ''
          : currentUser?.nameFr || currentUser?.name || '',
      allowedRoles,
      previewContent: previewContent.trim() || fileName.trim(),
    });
    setFileName('');
    setPreviewContent('');
    setErr('');
    setUploadOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const renderIcon = (kind: FileKind) => {
    if (kind === 'image') return <ImageIcon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />;
    if (kind === 'excel') return <FileSpreadsheet className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />;
    return <FileText className="h-5 w-5 text-blue-800 dark:text-blue-400" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.files.title}
        subtitle={t.files.subtitle}
        actions={
          canUpload ? (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.files.uploadFile}</span>
            </button>
          ) : undefined
        }
      />

      {/* Folder Grouping + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'all', label: t.common.all },
              { id: 'class', label: t.files.folderByClass },
              { id: 'subject', label: t.files.folderBySubject },
              { id: 'year', label: t.files.folderByYear },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFolderMode(item.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                folderMode === item.id
                  ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.common.search}
            aria-label={t.common.search}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pe-3 ps-9 text-xs text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* File Grid */}
      {filteredFiles.length === 0 ? (
        <EmptyState title={t.common.noData} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderIcon(file.kind)}
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {file.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <Folder className="h-3 w-3 shrink-0" />
                        <span className="truncate">{file.folderName}</span>
                        <span>·</span>
                        <span className="font-mono-tabular uppercase">{file.kind}</span>
                      </div>
                    </div>
                  </div>
                  {canUpload && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteDocumentFile(file.id);
                        pushToast(t.common.successDeleted, 'info');
                      }}
                      aria-label={`${t.common.delete} ${file.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  {t.files.uploadedBy}: {file.uploadedBy} · {formatDate(file.uploadedAt)} ·{' '}
                  <span className="font-mono-tabular">{file.sizeLabel}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(file)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t.files.preview}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      `${file.name}.txt`,
                      `${file.name}\n${file.folderName}\n\n${file.previewContent ?? ''}`
                    );
                    pushToast(t.files.download, 'info');
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.files.download}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload File Modal */}
      <Modal open={uploadOpen} title={t.files.uploadFile} onClose={() => setUploadOpen(false)}>
        <form onSubmit={handleUploadSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.files.uploadFile}</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg"
              onChange={handleFileInput}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.files.fileName}</label>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Cours_Physique_2026.pdf"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.files.fileType}</label>
              <select
                value={fileKind}
                onChange={(e) => setFileKind(e.target.value as FileKind)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="pdf">PDF</option>
                <option value="word">Word</option>
                <option value="excel">Excel</option>
                <option value="image">Image</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.files.folder}</label>
              <select
                value={folderType}
                onChange={(e) => setFolderType(e.target.value as 'class' | 'subject' | 'year')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="class">{t.files.folderByClass}</option>
                <option value="subject">{t.files.folderBySubject}</option>
                <option value="year">{t.files.folderByYear}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.files.folder}</label>
              <input
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold">{t.files.allowedRoles}</span>
            <div className="flex flex-wrap gap-3 text-xs">
              {(['director', 'teacher', 'admin', 'parent'] as UserRole[]).map((roleKey) => (
                <label key={roleKey} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowedRoles.includes(roleKey)}
                    onChange={() => toggleAllowedRole(roleKey)}
                  />
                  <span>{t.roles[roleKey]}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.notes}</label>
            <textarea
              rows={2}
              value={previewContent}
              onChange={(e) => setPreviewContent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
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

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        title={previewDoc?.name ?? ''}
        onClose={() => setPreviewDoc(null)}
      >
        {previewDoc && (
          <div className="space-y-3 text-sm">
            <div className="text-xs text-slate-500">
              {previewDoc.folderName} · {previewDoc.sizeLabel} · {previewDoc.uploadedBy} ·{' '}
              {formatDate(previewDoc.uploadedAt)}
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {previewDoc.previewContent || previewDoc.name}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
