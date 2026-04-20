import { useState, useEffect } from 'react';
import { useWorkbook } from '../../contexts/WorkbookContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  Plus, FileSpreadsheet, Clock, Trash2,
  FolderOpen, BarChart3, Upload, Search
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
}

export default function WorkbookDashboard({ onSelect }) {
  const { workbooks, loadWorkbooks, createNewWorkbook } = useWorkbook();
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState(null);

  useEffect(() => { loadWorkbooks(); }, [loadWorkbooks]);

  const filtered = workbooks.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const wb = await createNewWorkbook(newName.trim());
    if (wb) {
      setCreating(false);
      setNewName('');
      onSelect(wb.id, wb.name);
    }
  };

  const handleDelete = async (e, wbId) => {
    e.stopPropagation();
    if (!confirm('Delete this workbook and all its data? This cannot be undone.')) return;
    setDeleting(wbId);
    const { error } = await supabase.from('workbooks').delete().eq('id', wbId);
    if (error) { toast.error('Failed to delete'); }
    else { toast.success('Workbook deleted'); loadWorkbooks(); }
    setDeleting(null);
  };

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there';

  return (
    <div className="flex-1 overflow-auto" style={{ background: 'var(--bg-base)' }}>
      <div className="max-w-5xl mx-auto px-6 py-10">

        {/* Welcome header */}
        <div className="mb-10">
          <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>Welcome back,</p>
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
            {userName} 👋
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Manage your Excel workbooks or create a new portal.
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-10">
          {[
            { label: 'Workbooks', value: workbooks.length, icon: FileSpreadsheet, color: 'var(--accent)' },
            { label: 'Total Sheets', value: workbooks.reduce((s, w) => s + (w.sheet_count || 0), 0) || '—', icon: BarChart3, color: 'var(--blue)' },
            { label: 'Last Active', value: workbooks[0] ? timeAgo(workbooks[0].updated_at) : '—', icon: Clock, color: 'var(--green)' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-xl p-5"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-3">
                <Icon size={14} style={{ color }} />
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {label}
                </span>
              </div>
              <p className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Actions row */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }} />
            <input className="input-field" placeholder="Search workbooks..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '36px' }} />
          </div>
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Plus size={15} />
            New Workbook
          </button>
        </div>

        {/* Create form */}
        {creating && (
          <form onSubmit={handleCreate}
            className="mb-6 p-5 rounded-xl flex items-center gap-3 animate-slide-up"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--accent)', boxShadow: '0 0 0 1px var(--accent-dim)' }}>
            <FileSpreadsheet size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <input className="input-field flex-1" autoFocus
              placeholder="Workbook name (e.g. Q4 Budget Model)"
              value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button type="submit" className="btn-primary flex-shrink-0">Create</button>
            <button type="button" onClick={() => { setCreating(false); setNewName(''); }}
              className="btn-ghost flex-shrink-0">Cancel</button>
          </form>
        )}

        {/* Workbook grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-20 rounded-xl"
            style={{ background: 'var(--bg-surface)', border: '1px dashed var(--border)' }}>
            <FileSpreadsheet size={40} className="mx-auto mb-4" style={{ color: 'var(--text-muted)' }} />
            <p className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {search ? 'No workbooks match your search' : 'No workbooks yet'}
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              {!search && 'Create one above and upload your Excel file to get started.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((wb) => (
              <div key={wb.id}
                className="group relative p-5 rounded-xl cursor-pointer transition-all duration-200"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                }}
                onClick={() => onSelect(wb.id, wb.name)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--accent)';
                  e.currentTarget.style.boxShadow = '0 0 0 1px var(--accent-dim), 0 8px 24px rgba(0,0,0,0.3)';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.boxShadow = 'none';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}>
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: 'var(--accent-dim)', border: '1px solid rgba(245,166,35,0.2)' }}>
                    <FileSpreadsheet size={18} style={{ color: 'var(--accent)' }} />
                  </div>
                  <button
                    onClick={(e) => handleDelete(e, wb.id)}
                    disabled={deleting === wb.id}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg transition-all"
                    style={{
                      color: 'var(--text-muted)', background: 'none',
                      border: '1px solid transparent', cursor: 'pointer'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'var(--red)';
                      e.currentTarget.style.background = 'var(--red-dim)';
                      e.currentTarget.style.borderColor = 'rgba(240,96,96,0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--text-muted)';
                      e.currentTarget.style.background = 'none';
                      e.currentTarget.style.borderColor = 'transparent';
                    }}>
                    <Trash2 size={13} />
                  </button>
                </div>

                <p className="font-semibold text-sm mb-1 truncate"
                  style={{ color: 'var(--text-primary)', fontFamily: 'Syne, sans-serif' }}>
                  {wb.name}
                </p>
                <p className="text-xs flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}>
                  <Clock size={10} />
                  {timeAgo(wb.updated_at)}
                </p>

                <div className="mt-4 flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--accent)' }}>
                  <FolderOpen size={12} />
                  Open Portal
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
