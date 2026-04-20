import { useWorkbook } from '../../contexts/WorkbookContext';
import { FileSpreadsheet, Layers } from 'lucide-react';

const TAB_COLORS = [
  '#f68e5f', '#a78bfa', '#2dd4a0', '#f06060',
  '#c084fc', '#f9a47e', '#ffd93d', '#6bcb77',
];

export default function TabBar() {
  const { sheetNames, activeSheet, setActiveSheet } = useWorkbook();

  if (!sheetNames || sheetNames.length === 0) return null;

  return (
    <div className="flex items-stretch border-t overflow-x-auto"
      style={{
        height: 'var(--tab-height)',
        background: 'var(--bg-elevated)',
        borderColor: 'var(--border)',
        flexShrink: 0,
      }}>
      {/* Icon */}
      <div className="flex items-center px-3 border-r"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
        <Layers size={13} />
      </div>

      {/* Tabs */}
      {sheetNames.map((name, i) => {
        const isActive = name === activeSheet;
        const color = TAB_COLORS[i % TAB_COLORS.length];
        return (
          <button key={name} onClick={() => setActiveSheet(name)}
            className="tab-btn"
            style={{
              color: isActive ? color : 'var(--text-muted)',
              background: isActive ? 'var(--bg-surface)' : 'var(--bg-elevated)',
              borderTop: isActive ? `2px solid ${color}` : '2px solid transparent',
              marginTop: 0,
              fontWeight: isActive ? 600 : 400,
            }}>
            <span className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ background: isActive ? color : 'var(--border)', transition: 'background 0.15s' }} />
            <span className="truncate max-w-[140px]">{name}</span>
          </button>
        );
      })}

      {/* Spacer */}
      <div className="flex-1 border-r" style={{ borderColor: 'transparent' }} />
    </div>
  );
}
