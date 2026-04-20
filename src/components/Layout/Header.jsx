import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkbook } from '../../contexts/WorkbookContext';
import {
  BarChart3, LogOut, Download, ChevronDown,
  Save, Wifi, WifiOff, User, FileSpreadsheet
} from 'lucide-react';
import ExportModal from '../Export/ExportModal';

export default function Header() {
  const { user, logout } = useAuth();
  const { currentWorkbookName, saving, engineReady, sheetNames, sheetValues, sheetFormats } = useWorkbook();
  const [showExport, setShowExport] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <>
      <header className="flex items-center justify-between px-5 border-b"
        style={{
          height: 'var(--header-height)',
          background: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          flexShrink: 0,
        }}>
        {/* Left: Logo + Workbook name */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md flex items-center justify-center"
              style={{ background: 'var(--accent)', boxShadow: '0 0 12px rgba(245,166,35,0.3)' }}>
              <BarChart3 size={14} style={{ color: '#070c18' }} />
            </div>
            <span className="font-bold text-base" style={{ fontFamily: 'Syne, sans-serif', color: 'var(--text-primary)' }}>
              DataPortal
            </span>
          </div>

          {currentWorkbookName && (
            <>
              <div className="w-px h-5" style={{ background: 'var(--border)' }} />
              <div className="flex items-center gap-2">
                <FileSpreadsheet size={14} style={{ color: 'var(--text-muted)' }} />
                <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {currentWorkbookName}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Center: Status */}
        <div className="flex items-center gap-3">
          {engineReady && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
              style={{ background: 'var(--green-dim)', border: '1px solid rgba(45,212,160,0.2)', color: 'var(--green)' }}>
              <div className="live-dot" />
              Live
            </div>
          )}

          {saving && (
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Save size={12} className="animate-pulse" />
              Saving...
            </div>
          )}
        </div>

        {/* Right: Actions + User */}
        <div className="flex items-center gap-2">
          {engineReady && (
            <button className="btn-ghost text-sm"
              onClick={() => setShowExport(true)}>
              <Download size={14} />
              Export
            </button>
          )}

          {/* User menu */}
          <div className="relative">
            <button onClick={() => setShowUserMenu((v) => !v)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all"
              style={{
                background: showUserMenu ? 'var(--bg-hover)' : 'transparent',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}>
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: 'var(--accent)', color: '#070c18' }}>
                {userInitial}
              </div>
              <span className="text-sm hidden sm:block" style={{ color: 'var(--text-primary)' }}>
                {userName}
              </span>
              <ChevronDown size={12} style={{ color: 'var(--text-muted)' }} />
            </button>

            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div className="absolute right-0 top-full mt-2 w-52 rounded-xl overflow-hidden z-50 animate-fade-in"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', boxShadow: '0 16px 40px rgba(0,0,0,0.4)' }}>
                  <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{userName}</p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
                  </div>
                  <div className="p-1.5">
                    <button onClick={logout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors"
                      style={{ color: 'var(--red)', background: 'none', border: 'none', cursor: 'pointer' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'var(--red-dim)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'none'}>
                      <LogOut size={14} />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {showExport && (
        <ExportModal
          sheetNames={sheetNames}
          sheetValues={sheetValues}
          sheetFormats={sheetFormats}
          workbookName={currentWorkbookName}
          onClose={() => setShowExport(false)}
        />
      )}
    </>
  );
}
