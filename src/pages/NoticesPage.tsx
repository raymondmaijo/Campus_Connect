import React, { useMemo, useState } from 'react';
import { Megaphone, Plus, Search } from 'lucide-react';
import { NoticeCard } from '../components/cards/NoticeCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import {
  ENGINEERING_DEPARTMENTS,
  NOTICE_CATEGORIES,
  formatDepartmentWithCode,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { NoticeCategory } from '../types/campus';

export const NoticesPage: React.FC = () => {
  const { currentUser, notices, isOrganizer, createNotice, deleteNotice } = useApp();

  const [category, setCategory] = useState<'all' | NoticeCategory>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'pinned' | 'newest' | 'oldest'>('pinned');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('official');
  const [targetDept, setTargetDept] = useState<string>('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = notices.filter((n) => {
      if (category !== 'all' && n.category !== category) return false;
      if (
        departmentFilter !== 'all' &&
        n.targetDepartments.length > 0 &&
        !n.targetDepartments.includes(departmentFilter)
      ) {
        return false;
      }
      if (q) {
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'pinned' && a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [notices, category, departmentFilter, sortBy, search]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 5 || content.trim().length < 15) {
      setFormError('Please provide a clear title and notice content (at least 15 characters).');
      return;
    }

    setSaving(true);
    const res = await createNotice({
      title: title.trim(),
      content: content.trim(),
      category: noticeCategory,
      targetDepartments: targetDept ? [targetDept] : [],
      targetDomains: [],
      isPinned,
    });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error || 'Failed to publish notice.');
      return;
    }

    setTitle('');
    setContent('');
    setTargetDept('');
    setIsPinned(false);
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Campus Notice Board</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Verified college announcements, department circulars, club updates, and urgent alerts.
          </p>
        </div>

        {isOrganizer && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'Close Composer' : 'Publish Official Notice'}
          </button>
        )}
      </div>

      {showForm && isOrganizer && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#172554]">
            Publish Campus Notice
          </h2>
          {formError && <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Notice Category</label>
              <select
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              >
                {NOTICE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">
                Target Department (optional)
              </label>
              <select
                value={targetDept}
                onChange={(e) => setTargetDept(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">All 9 Engineering Domains</option>
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {formatDepartmentWithCode(dept)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Semester 5 Mini-Project Review Schedule"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">Content</label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter complete announcement details, deadlines, and instructions..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              Pin notice to top of board
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#172554] px-5 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
            >
              {saving ? 'Publishing...' : 'Publish Notice'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'official', 'department', 'club', 'urgent'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                category === cat ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {cat === 'all' ? 'All Notices' : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter notices by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="all">All 9 B.Tech Domains</option>
            {ENGINEERING_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {formatDepartmentWithCode(d)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort notices"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'pinned' | 'newest' | 'oldest')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="pinned">Pinned &amp; Newest</option>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notices..."
              className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No notices match your filter"
          description="Try selecting All Notices or clearing your search query."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((notice) => (
            <NoticeCard
              key={notice.id}
              notice={notice}
              canDelete={
                isOrganizer &&
                (notice.authorId === currentUser?.id || currentUser?.role === 'admin')
              }
              onDelete={(id) => setDeleteTargetId(id)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this notice?"
        description="Once deleted, students will no longer see this announcement on the Notice Board."
        confirmLabel="Delete Notice"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            await deleteNotice(deleteTargetId);
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
