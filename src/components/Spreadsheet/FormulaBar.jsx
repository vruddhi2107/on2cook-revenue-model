import { useWorkbook } from '../../contexts/WorkbookContext';
import { FunctionSquare } from 'lucide-react';

// Convert 0-indexed col to Excel letter (A, B, ..., Z, AA, AB, ...)
export const colToLetter = (col) => {
  let letter = '';
  while (col >= 0) {
    letter = String.fromCharCode(65 + (col % 26)) + letter;
    col = Math.floor(col / 26) - 1;
  }
  return letter;
};

export default function FormulaBar() {
  const { selectedCell, activeSheet, sheetValues } = useWorkbook();

  const cellRef = selectedCell
    ? `${colToLetter(selectedCell.col)}${selectedCell.row + 1}`
    : '';

  const cellData = selectedCell && sheetValues[activeSheet]
    ? sheetValues[activeSheet][selectedCell.row]?.[selectedCell.col]
    : null;

  const displayContent = cellData?.formula
    ? '=' + cellData.formula
    : (cellData?.value !== null && cellData?.value !== undefined)
      ? String(cellData.value)
      : '';

  return (
    <div className="flex items-center border-b"
      style={{
        height: 'var(--formula-height)',
        background: 'var(--bg-surface)',
        borderColor: 'var(--border)',
        flexShrink: 0,
      }}>
      {/* Cell reference box */}
      <div className="flex items-center justify-center border-r px-3 font-mono text-xs font-semibold"
        style={{
          minWidth: '80px',
          height: '100%',
          borderColor: 'var(--border)',
          color: 'var(--accent)',
          background: 'var(--bg-elevated)',
        }}>
        {cellRef || '—'}
      </div>

      {/* Fx icon */}
      <div className="flex items-center px-3 border-r"
        style={{ height: '100%', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
        <FunctionSquare size={14} />
      </div>

      {/* Formula / value display */}
      <div className="flex-1 px-3 font-mono text-xs overflow-hidden"
        style={{
          color: displayContent.startsWith('=') ? '#a0c8ff' : 'var(--text-primary)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
        {displayContent || (selectedCell ? '' : 'Select a cell to view its value or formula')}
      </div>
    </div>
  );
}
