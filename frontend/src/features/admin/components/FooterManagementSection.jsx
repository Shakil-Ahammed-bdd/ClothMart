// frontend/src/features/admin/components/FooterManagementSection.jsx
// Admin Dashboard -> Website Control -> Footer Management (Policies & Support) & Rich-Text Policy Pages CMS.

import { useState, useEffect, useRef } from 'react';
import {
  Link2,
  Plus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Save,
  FileText,
  Bold,
  Italic,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Image as ImageIcon,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react';
import * as adminApi from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Alert from '../../../components/common/Alert.jsx';

export default function FooterManagementSection() {
  const [links, setLinks] = useState([]);
  const [pages, setPages] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('about');
  const [pageForm, setPageForm] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Link CRUD modal state
  const [linkModal, setLinkModal] = useState({ open: false, editing: null });
  const [linkForm, setLinkForm] = useState({
    title: '',
    url: '',
    isEnabled: true,
    showOnRetail: true,
    showOnWholesale: true,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const editorRef = useRef(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [linksRes, pagesRes] = await Promise.all([
        adminApi.getAdminFooterLinks(),
        adminApi.getAdminPageContents(),
      ]);
      const linksList = Array.isArray(linksRes.data) ? linksRes.data : [];
      const pagesList = Array.isArray(pagesRes.data) ? pagesRes.data : [];
      setLinks(linksList);
      setPages(pagesList);
      const current = pagesList.find((p) => p.slug === selectedSlug) || pagesList[0];
      if (current) {
        setPageForm({ ...current });
        setSelectedSlug(current.slug);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load footer settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Sync contentEditable editor when switching page slug
  useEffect(() => {
    if (editorRef.current && pageForm) {
      editorRef.current.innerHTML = pageForm.contentHtml || '';
    }
  }, [pageForm?.slug]);

  const notifyFooterUpdated = () => {
    window.dispatchEvent(new CustomEvent('clothmart:footer-updated'));
  };

  const openAddLink = () => {
    setLinkForm({ title: '', url: '', isEnabled: true, showOnRetail: true, showOnWholesale: true });
    setLinkModal({ open: true, editing: null });
  };

  const openEditLink = (link) => {
    setLinkForm({
      title: link.title,
      url: link.url,
      isEnabled: Boolean(link.isEnabled),
      showOnRetail: Boolean(link.showOnRetail),
      showOnWholesale: Boolean(link.showOnWholesale),
    });
    setLinkModal({ open: true, editing: link });
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (linkModal.editing) {
        await adminApi.updateFooterLink(linkModal.editing.id, linkForm);
        setFeedback({ type: 'success', message: `Footer link "${linkForm.title}" updated.` });
      } else {
        await adminApi.createFooterLink(linkForm);
        setFeedback({ type: 'success', message: `Footer link "${linkForm.title}" added.` });
      }
      setLinkModal({ open: false, editing: null });
      notifyFooterUpdated();
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save footer link.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (link) => {
    try {
      await adminApi.updateFooterLink(link.id, { isEnabled: !link.isEnabled });
      notifyFooterUpdated();
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to toggle visibility.' });
    }
  };

  const handleMoveLink = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= links.length) return;
    const reordered = [...links];
    const tmp = reordered[idx];
    reordered[idx] = reordered[target];
    reordered[target] = tmp;
    setLinks(reordered);
    try {
      const res = await adminApi.reorderFooterLinks(reordered.map((l) => l.id));
      setLinks(res.data || reordered);
      notifyFooterUpdated();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to reorder links.' });
      await loadData();
    }
  };

  const handleConfirmDeleteLink = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await adminApi.deleteFooterLink(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: `Deleted "${deleteTarget.title}".` });
      notifyFooterUpdated();
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to delete link.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setSaving(true);
    try {
      const res = await adminApi.restoreDefaultFooterLinks();
      setLinks(res.data || []);
      setFeedback({ type: 'success', message: 'Default Policies & Support links restored.' });
      notifyFooterUpdated();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to restore defaults.' });
    } finally {
      setSaving(false);
    }
  };

  const execEditorCmd = (cmd, val = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
  };

  const handleInsertLink = () => {
    const url = window.prompt('Enter URL (e.g. /contact or https://clothmart.app):');
    if (url) execEditorCmd('createLink', url.trim());
  };

  const handleInsertImage = () => {
    const url = window.prompt('Enter image URL (JPG, PNG, WebP):');
    if (url) execEditorCmd('insertImage', url.trim());
  };

  const handleSavePageContent = async () => {
    if (!pageForm || saving) return;
    setSaving(true);
    try {
      const html = editorRef.current ? editorRef.current.innerHTML : pageForm.contentHtml || '';
      const res = await adminApi.saveAdminPageContent(pageForm.slug, {
        title: pageForm.title,
        subtitle: pageForm.subtitle,
        contentHtml: html,
        isPublished: pageForm.isPublished,
        showOnRetail: pageForm.showOnRetail,
        showOnWholesale: pageForm.showOnWholesale,
      });
      setPageForm(res.data);
      setPages((prev) => prev.map((p) => (p.slug === res.data.slug ? res.data : p)));
      setFeedback({ type: 'success', message: `Saved content for "${res.data.title}".` });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save page content.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-xs text-gray-500 py-4">Loading Footer Management...</p>;

  return (
    <div className="space-y-6">
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* 1. Footer Management -> Policies & Support */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Link2 size={18} className="text-pink-600" />
              Footer Management &rarr; Policies &amp; Support
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Manage footer links, order, Retail/Wholesale visibility, and enabled status. Changes persist in PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleRestoreDefaults} disabled={saving} className="text-xs gap-1.5">
              <RotateCcw size={13} /> Restore Defaults
            </Button>
            <Button type="button" size="sm" onClick={openAddLink} className="bg-gradient-to-r from-pink-600 to-amber-500 text-white text-xs font-bold gap-1.5">
              <Plus size={14} /> Add Footer Link
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase">
              <tr>
                <th className="py-2.5 px-3">Order</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">URL / Route</th>
                <th className="py-2.5 px-3">Storefronts</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {links.map((link, idx) => (
                <tr key={link.id} className="hover:bg-gray-50/60">
                  <td className="py-2.5 px-3">
                    <div className="inline-flex items-center gap-1">
                      <span className="font-bold text-gray-700 w-5">{idx + 1}</span>
                      <button type="button" onClick={() => handleMoveLink(idx, -1)} disabled={idx === 0} className="p-1 rounded border border-gray-200 disabled:opacity-30"><ArrowUp size={11} /></button>
                      <button type="button" onClick={() => handleMoveLink(idx, 1)} disabled={idx === links.length - 1} className="p-1 rounded border border-gray-200 disabled:opacity-30"><ArrowDown size={11} /></button>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-bold text-gray-900">{link.title}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-gray-600">{link.url}</td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap gap-1">
                      {link.showOnRetail && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-200">Retail</span>}
                      {link.showOnWholesale && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">Wholesale</span>}
                      {!link.showOnRetail && !link.showOnWholesale && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500">None</span>}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(link)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        link.isEnabled
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-gray-100 text-gray-500 border-gray-200'
                      }`}
                    >
                      {link.isEnabled ? <Eye size={11} /> : <EyeOff size={11} />}
                      {link.isEnabled ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button type="button" onClick={() => openEditLink(link)} className="p-1.5 text-gray-500 hover:text-purple-600" title="Edit"><Edit2 size={13} /></button>
                    <button type="button" onClick={() => setDeleteTarget(link)} className="p-1.5 text-gray-500 hover:text-red-600" title="Delete"><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Rich-Text Informational & Policy Page Content Editor */}
      {pageForm && (
        <div className="card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <FileText size={18} className="text-pink-600" />
                Policy &amp; Information Page Content Editor
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Leave content empty to keep displaying the default ClothMart page content safely.
              </p>
            </div>
            <select
              value={pageForm.slug}
              onChange={(e) => {
                const picked = pages.find((p) => p.slug === e.target.value);
                if (picked) {
                  setSelectedSlug(picked.slug);
                  setPageForm({ ...picked });
                }
              }}
              className="input py-2 text-xs w-auto font-bold"
            >
              {pages.map((p) => <option key={p.slug} value={p.slug}>{p.title} (/{p.slug})</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Page Title" value={pageForm.title || ''} onChange={(e) => setPageForm({ ...pageForm, title: e.target.value })} />
            <Input label="Page Subtitle (Optional)" value={pageForm.subtitle || ''} onChange={(e) => setPageForm({ ...pageForm, subtitle: e.target.value })} />
          </div>

          {/* Rich Text Toolbar */}
          <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
            <div className="flex flex-wrap items-center gap-1 p-2 bg-gray-50 border-b border-gray-200">
              <button type="button" onClick={() => execEditorCmd('formatBlock', 'H2')} className="p-1.5 rounded hover:bg-gray-200" title="Heading 2"><Heading2 size={14} /></button>
              <button type="button" onClick={() => execEditorCmd('formatBlock', 'H3')} className="p-1.5 rounded hover:bg-gray-200" title="Heading 3"><Heading3 size={14} /></button>
              <button type="button" onClick={() => execEditorCmd('formatBlock', 'P')} className="px-2 py-1 rounded hover:bg-gray-200 text-[11px] font-bold" title="Paragraph">P</button>
              <button type="button" onClick={() => execEditorCmd('bold')} className="p-1.5 rounded hover:bg-gray-200" title="Bold"><Bold size={14} /></button>
              <button type="button" onClick={() => execEditorCmd('italic')} className="p-1.5 rounded hover:bg-gray-200" title="Italic"><Italic size={14} /></button>
              <button type="button" onClick={() => execEditorCmd('insertUnorderedList')} className="p-1.5 rounded hover:bg-gray-200" title="Bullet List"><List size={14} /></button>
              <button type="button" onClick={() => execEditorCmd('insertOrderedList')} className="p-1.5 rounded hover:bg-gray-200" title="Numbered List"><ListOrdered size={14} /></button>
              <button type="button" onClick={handleInsertLink} className="p-1.5 rounded hover:bg-gray-200" title="Insert Link"><Link2 size={14} /></button>
              <button type="button" onClick={handleInsertImage} className="p-1.5 rounded hover:bg-gray-200" title="Insert Image URL"><ImageIcon size={14} /></button>
            </div>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className="min-h-[180px] p-4 text-sm text-gray-700 leading-relaxed focus:outline-none prose prose-sm max-w-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(pageForm.isPublished)} onChange={(e) => setPageForm({ ...pageForm, isPublished: e.target.checked })} />
                Published
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(pageForm.showOnRetail)} onChange={(e) => setPageForm({ ...pageForm, showOnRetail: e.target.checked })} />
                Show on Retail
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(pageForm.showOnWholesale)} onChange={(e) => setPageForm({ ...pageForm, showOnWholesale: e.target.checked })} />
                Show on Wholesale
              </label>
            </div>
            <Button type="button" onClick={handleSavePageContent} disabled={saving} className="bg-pink-600 hover:bg-pink-700 text-xs font-bold gap-1.5">
              <Save size={14} /> {saving ? 'Saving...' : 'Save Page Content'}
            </Button>
          </div>
        </div>
      )}

      {/* Add / Edit Footer Link Modal */}
      <Modal
        isOpen={linkModal.open}
        onClose={() => setLinkModal({ open: false, editing: null })}
        title={linkModal.editing ? `Edit Footer Link: ${linkModal.editing.title}` : 'Add Footer Link'}
        size="sm"
      >
        <form onSubmit={handleSaveLink} className="space-y-3 text-xs">
          <Input label="Link Title *" value={linkForm.title} onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })} placeholder="e.g. Size Guide" required />
          <Input label="URL / Route *" value={linkForm.url} onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })} placeholder="e.g. /size-guide" required />
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
              <input type="checkbox" checked={linkForm.isEnabled} onChange={(e) => setLinkForm({ ...linkForm, isEnabled: e.target.checked })} />
              Enabled (Visible in Footer)
            </label>
            <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
              <input type="checkbox" checked={linkForm.showOnRetail} onChange={(e) => setLinkForm({ ...linkForm, showOnRetail: e.target.checked })} />
              Show on Retail Storefront
            </label>
            <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
              <input type="checkbox" checked={linkForm.showOnWholesale} onChange={(e) => setLinkForm({ ...linkForm, showOnWholesale: e.target.checked })} />
              Show on Wholesale Storefront
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <Button type="button" variant="ghost" size="sm" onClick={() => setLinkModal({ open: false, editing: null })}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving} className="bg-pink-600 hover:bg-pink-700 font-bold">{saving ? 'Saving...' : 'Save Link'}</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Footer Link"
        size="sm"
      >
        <div className="space-y-4 text-center">
          <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle size={22} />
          </div>
          <p className="text-xs text-gray-600">
            Remove <strong>{deleteTarget?.title}</strong> ({deleteTarget?.url}) from the footer? You can restore defaults anytime.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button size="sm" disabled={saving} onClick={handleConfirmDeleteLink} className="bg-red-600 hover:bg-red-700 font-bold">
              {saving ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
