import { useState, useRef, useCallback } from 'react';
import { Upload, FileSpreadsheet, X, AlertCircle } from 'lucide-react';
import { useWorkbook } from '../../contexts/WorkbookContext';

export default function FileUpload({ workbookId, workbookName, onComplete }) {
  const { uploadExcelFile } = useWorkbook();
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const validateFile = (f) => {
    const valid = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    if (!valid.includes(f.type) && !f.name.match(/\.(xlsx|xls)$/i)) {
      setError('Please upload an Excel file (.xlsx or .xls)');
      return false;
    }
    if (f.size > 50 * 1024 * 1024) {
      setError('File size must be under 50 MB');
      return false;
    }
    setError('');
    return true;
  };

  const handleFile = useCallback((f) => {
    if (!f) return;
    if (validateFile(f)) setFile(f);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      await uploadExcelFile(file, workbookId, workbookName);
      if (onComplete) onComplete();
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full p-8 animate-fade-in">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'var(--accent-dim)', border: '1px solid rgba(245,166,35,0.3)' }}>
            <FileSpreadsheet size={28} style={{ color: 'var(--accent)' }} />
          </div>
          <h2 className="text-xl font-bold mb-2" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
            Upload Your Excel File
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            All tabs, formulas, and values will be preserved. The formula engine will recalculate everything live.
          </p>
        </div>

        {/* Drop zone */}
        <div
          className="relative rounded-xl p-8 text-center cursor-pointer transition-all duration-200"
          style={{
            border: `2px dashed ${dragging ? 'var(--accent)' : file ? 'var(--green)' : 'var(--border)'}`,
            background: dragging ? 'var(--accent-dim)' : file ? 'var(--green-dim)' : 'var(--bg-elevated)',
          }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !file && fileInputRef.current?.click()}
        >
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls"
            className="hidden" onChange={(e) => handleFile(e.target.files[0])} />

          {file ? (
            <div className="flex flex-col items-center gap-3">
              <FileSpreadsheet size={32} style={{ color: 'var(--green)' }} />
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{file.name}</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {(file.size / 1024).toFixed(1)} KB — Ready to upload
                </p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                className="flex items-center gap-1 text-xs px-3 py-1 rounded-lg"
                style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)', border: '1px solid var(--border)', cursor: 'pointer' }}>
                <X size={12} /> Remove
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload size={28} style={{ color: dragging ? 'var(--accent)' : 'var(--text-muted)' }} />
              <div>
                <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                  Drop your Excel file here
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  or <span style={{ color: 'var(--accent)', fontWeight: 600 }}>browse to select</span> — .xlsx, .xls up to 50MB
                </p>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 text-sm px-4 py-3 rounded-lg"
            style={{ background: 'var(--red-dim)', border: '1px solid rgba(240,96,96,0.3)', color: 'var(--red)' }}>
            <AlertCircle size={14} />
            {error}
          </div>
        )}

        <div className="mt-4 space-y-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <p className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
            All sheets and tabs are preserved exactly
          </p>
          <p className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
            Excel formulas are parsed and kept live
          </p>
          <p className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
            Changes to Inputs tab instantly cascade
          </p>
          <p className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--green)' }} />
            Everything saved to your private account
          </p>
        </div>

        <button
          className="btn-primary w-full justify-center mt-6"
          disabled={!file || uploading}
          onClick={handleUpload}
          style={{ opacity: !file || uploading ? 0.5 : 1, cursor: !file || uploading ? 'not-allowed' : 'pointer' }}>
          {uploading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Processing...
            </span>
          ) : (
            <>
              <Upload size={16} />
              Upload & Activate Portal
            </>
          )}
        </button>
      </div>
    </div>
  );
}
