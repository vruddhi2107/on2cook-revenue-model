import { useState, useEffect, useCallback } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useWorkbook } from './contexts/WorkbookContext';
import LoginPage from './components/Auth/LoginPage';
import Header from './components/Layout/Header';
import WorkbookDashboard from './components/Layout/WorkbookDashboard';
import FileUpload from './components/Upload/FileUpload';
import TabBar from './components/Spreadsheet/TabBar';
import FormulaBar from './components/Spreadsheet/FormulaBar';
import SpreadsheetGrid from './components/Spreadsheet/SpreadsheetGrid';
import { ArrowLeft, UploadCloud, Loader2 } from 'lucide-react';

// ─── Full-screen loading overlay ────────────────────────────────────────────
function LoadingScreen({ message = 'Loading DataPortal…' }) {
  return (
    <div className="min-h-screen flex items-center justify-center"
      style={{ background: 'var(--bg-base)' }}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ background: 'var(--accent)', boxShadow: '0 0 40px rgba(245,166,35,0.35)' }}>
          <Loader2 size={26} className="animate-spin" style={{ color: '#070c18' }} />
        </div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{message}</p>
      </div>
    </div>
  );
}

// ─── Spreadsheet view (grid + tabs + formula bar) ───────────────────────────
function SpreadsheetView({ onBack, workbookId, workbookName }) {
  const { engineReady, isNewFile, loading } = useWorkbook();

  // manualUpload = user clicked "Re-upload" while engine already has data
  const [manualUpload, setManualUpload] = useState(false);

  // showUpload is derived from context: show whenever this is a new/empty workbook
  // OR the user manually triggered re-upload
  // Fix: use useEffect to sync with isNewFile from context (isNewFile updates async
  // after loadWorkbook finishes, so we can't rely on the initial useState value)
  const showUpload = isNewFile || manualUpload;

  // When upload completes, isNewFile goes false → automatically hides the upload screen
  useEffect(() => {
    if (!isNewFile) setManualUpload(false);
  }, [isNewFile]);

  // Show loading spinner while waiting for loadWorkbook to resolve
  if (loading) {
    return (
      <div className="flex flex-col h-screen" style={{ background: 'var(--bg-base)' }}>
        <Header />
        <LoadingScreen message="Loading workbook…" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen" style={{ background: 'var(--bg-base)' }}>
      <Header />

      {/* Sub-toolbar */}
      <div className="flex items-center gap-3 px-4 border-b"
        style={{
          height: '40px',
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border)',
          flexShrink: 0,
        }}>

        <button onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-medium"
          style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>
          <ArrowLeft size={13} />
          All Workbooks
        </button>

        <div className="w-px h-4" style={{ background: 'var(--border)' }} />

        <span className="text-xs truncate max-w-xs" style={{ color: 'var(--text-secondary)' }}>
          {workbookName}
        </span>

        <div className="flex-1" />

        {engineReady && !showUpload && (
          <button
            onClick={() => setManualUpload(true)}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
            style={{
              color: 'var(--text-muted)', background: 'none',
              border: '1px solid var(--border)', cursor: 'pointer', transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--accent)';
              e.currentTarget.style.borderColor = 'var(--accent)';
              e.currentTarget.style.background = 'var(--accent-dim)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--text-muted)';
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.background = 'none';
            }}>
            <UploadCloud size={12} />
            Re-upload File
          </button>
        )}
      </div>

      {showUpload ? (
        <FileUpload
          workbookId={workbookId}
          workbookName={workbookName}
          onComplete={() => setManualUpload(false)}
        />
      ) : (
        <>
          <FormulaBar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <SpreadsheetGrid />
            <TabBar />
          </div>
        </>
      )}
    </div>
  );
}

// ─── Root App ────────────────────────────────────────────────────────────────
export default function App() {
  const { user, loading: authLoading } = useAuth();
  const { loadWorkbook, resetWorkbook } = useWorkbook();
  const [view, setView] = useState('dashboard');
  const [activeWb, setActiveWb] = useState(null);

  if (authLoading) return <LoadingScreen />;
  if (!user) return <LoginPage />;

  const handleSelectWorkbook = async (id, name) => {
    setActiveWb({ id, name });
    setView('spreadsheet');
    // loadWorkbook handles its own loading state — SpreadsheetView watches it
    loadWorkbook(id, name);
  };

  const handleBack = () => {
    resetWorkbook();
    setActiveWb(null);
    setView('dashboard');
  };

  if (view === 'spreadsheet' && activeWb) {
    return (
      <SpreadsheetView
        onBack={handleBack}
        workbookId={activeWb.id}
        workbookName={activeWb.name}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen" style={{ background: 'var(--bg-base)' }}>
      <Header />
      <WorkbookDashboard onSelect={handleSelectWorkbook} />
    </div>
  );
}
