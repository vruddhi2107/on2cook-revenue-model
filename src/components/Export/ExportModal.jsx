import { useState } from 'react';
import { X, Download, FileSpreadsheet, FileText, CheckSquare, Square, ChevronDown } from 'lucide-react';
import { exportToExcel, exportToCSV, exportAllCSV } from '../../lib/exportHelper';
import toast from 'react-hot-toast';

export default function ExportModal({ sheetNames, sheetValues, workbookName, onClose }) {
  const [selectedSheets, setSelectedSheets] = useState(new Set(sheetNames));
  const [exportFormat, setExportFormat] = useState('xlsx'); // 'xlsx' | 'csv' | 'all-csv'
  const [exporting, setExporting] = useState(false);

  const toggleSheet = (name) => {
    setSelectedSheets((prev) => {
      const next = new Set(prev);
      if (next.has(name)) { if (next.size > 1) next.delete(name); }
      else next.add(name);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedSheets.size === sheetNames.length) {
      setSelectedSheets(new Set([sheetNames[0]]));
    } else {
      setSelectedSheets(new Set(sheetNames));
    }
  };

  const handleExport = async () => {
    if (selectedSheets.size === 0) return;
    setExporting(true);
    const toastId = toast.loading('Preparing export...');
    try {
      const sheets = sheetNames.filter((n) => selectedSheets.has(n));
      if (exportFormat === 'xlsx') {
        exportToExcel(sheets, sheetValues, workbookName || 'workbook');
        toast.success(`Exported ${sheets.length} sheet(s) to Excel`, { id: toastId });
      } else if (exportFormat === 'csv') {
        const firstName = sheets[0];
        exportToCSV(firstName, sheetValues[firstName], firstName);
        toast.success(`Exported "${firstName}" as CSV`, { id: toastId });
      } else {
        await exportAllCSV(sheets, sheetValues);
        toast.success(`Exported ${sheets.length} CSV files`, { id: toastId });
      }
      onClose();
    } catch (err) {
      toast.error('Export failed: ' + err.message, { id: toastId });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(7,12,24,0.85)', backdropFilter: 'blur(6px)' }}>
      <div className="w-full max-w-md rounded-2xl animate-slide-up"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--accent-dim)', border: '1px solid rgba(245,166,35,0.2)' }}>
              <Download size={15} style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <h2 className="font-bold text-sm" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
                Export Data
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Choose sheets and format</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5" style={{ padding: '6px' }}>
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Format selector */}
          <div>
            <label className="block text-xs font-semibold mb-2 uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}>Export Format</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'xlsx', icon: FileSpreadsheet, label: 'Excel', desc: 'All sheets in one file' },
                { id: 'csv', icon: FileText, label: 'CSV', desc: 'Active sheet only' },
                { id: 'all-csv', icon: FileText, label: 'All CSV', desc: 'One file per sheet' },
              ].map(({ id, icon: Icon, label, desc }) => (
                <button key={id} onClick={() => setExportFormat(id)}
                  className="p-3 rounded-xl text-left transition-all"
                  style={{
                    background: exportFormat === id ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    border: `1px solid ${exportFormat === id ? 'rgba(245,166,35,0.4)' : 'var(--border)'}`,
                    cursor: 'pointer',
                  }}>
                  <Icon size={16} style={{ color: exportFormat === id ? 'var(--accent)' : 'var(--text-muted)' }} />
                  <p className="text-xs font-semibold mt-1.5"
                    style={{ color: exportFormat === id ? 'var(--accent)' : 'var(--text-primary)' }}>{label}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)', fontSize: '10px' }}>{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Sheet selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Sheets ({selectedSheets.size}/{sheetNames.length})
              </label>
              <button onClick={toggleAll}
                className="text-xs font-medium"
                style={{ color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}>
                {selectedSheets.size === sheetNames.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {sheetNames.map((name) => {
                const checked = selectedSheets.has(name);
                return (
                  <button key={name} onClick={() => toggleSheet(name)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all text-left"
                    style={{
                      background: checked ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                      border: `1px solid ${checked ? 'rgba(245,166,35,0.2)' : 'var(--border)'}`,
                      cursor: 'pointer',
                    }}>
                    {checked
                      ? <CheckSquare size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      : <Square size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    }
                    <span className="text-sm truncate"
                      style={{ color: checked ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {name}
                    </span>
                    {sheetValues[name] && (
                      <span className="ml-auto text-xs flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {sheetValues[name].length} rows
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button onClick={handleExport} disabled={exporting || selectedSheets.size === 0}
              className="btn-primary flex-1 justify-center"
              style={{ opacity: exporting || selectedSheets.size === 0 ? 0.6 : 1,
                cursor: exporting || selectedSheets.size === 0 ? 'not-allowed' : 'pointer' }}>
              {exporting ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Exporting...
                </span>
              ) : (
                <>
                  <Download size={14} />
                  Export {exportFormat.toUpperCase()}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
