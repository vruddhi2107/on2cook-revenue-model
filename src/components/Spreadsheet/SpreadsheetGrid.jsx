import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useWorkbook } from '../../contexts/WorkbookContext';
import { formatCellValue } from '../../lib/excelParser';
import { colToLetter } from './FormulaBar';

const CELL_HEIGHT        = 28;
const ROW_HEADER_WIDTH   = 48;
const DEFAULT_COL_WIDTH  = 100;
const MIN_COL_WIDTH      = 32;
const COL_HEADER_HEIGHT  = 28;

function getCellClass(cell, isHeaderRow) {
  const classes = ['cell'];
  if (!cell || cell.value === null || cell.value === undefined) return classes.join(' ');
  if (typeof cell.value === 'number') {
    classes.push('cell-number');
    if (cell.value < 0) classes.push('cell-negative');
  } else {
    classes.push('cell-string');
  }
  if (cell.isFormula) classes.push('cell-formula');
  if (typeof cell.value === 'object' && cell.value?.type === 'ERROR') classes.push('cell-error');
  if (isHeaderRow) classes.push('cell-header-row');
  return classes.join(' ');
}

export default function SpreadsheetGrid() {
  const {
    activeSheet,
    sheetValues,
    sheetFormats,
    sheetColumnWidths,
    selectedCell,
    setSelectedCell,
    updateCell,
    engineReady,
  } = useWorkbook();

  const [editingCell, setEditingCell]   = useState(null);
  const [editValue,   setEditValue]     = useState('');

  // Local per-sheet column width overrides (keyed by sheetName → array of widths)
  // Merges initial widths from the parser, then lets user drag to override
  const [localColWidths, setLocalColWidths] = useState({});

  const inputRef     = useRef(null);
  const gridRef      = useRef(null);

  // ── Resize state ─────────────────────────────────────────────────────────
  const resizeRef = useRef({
    active:    false,
    colIndex:  -1,
    startX:    0,
    startW:    0,
    sheet:     '',
  });
  const [resizingCol, setResizingCol] = useState(-1); // purely for visual highlight

  const cells   = useMemo(() => sheetValues[activeSheet]   || [], [sheetValues,   activeSheet]);
  const formats = useMemo(() => sheetFormats[activeSheet]  || [], [sheetFormats,  activeSheet]);
  const baseColWidths = useMemo(() => sheetColumnWidths[activeSheet] || [], [sheetColumnWidths, activeSheet]);

  const rowCount = cells.length;
  const colCount = useMemo(
    () => cells.reduce((max, row) => Math.max(max, row?.length || 0), 0),
    [cells]
  );

  // Merge base widths (from Excel parser) with local user overrides
  const getColWidth = useCallback((c) => {
    const overrides = localColWidths[activeSheet];
    if (overrides && overrides[c] !== undefined) return overrides[c];
    return baseColWidths[c] || DEFAULT_COL_WIDTH;
  }, [localColWidths, baseColWidths, activeSheet]);

  // First row header detection
  const isHeaderRow0 = useMemo(() => {
    if (!cells[0]) return false;
    const nonNull = cells[0].filter((c) => c?.value !== null && c?.value !== undefined && c?.value !== '');
    if (nonNull.length === 0) return false;
    return nonNull.every((c) => typeof c?.value === 'string');
  }, [cells]);

  // Focus editor on edit start
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);

  // ── Column resize handlers ────────────────────────────────────────────────
  const onResizeMouseDown = useCallback((e, colIndex) => {
    e.preventDefault();
    e.stopPropagation();
    const currentW = getColWidth(colIndex);
    resizeRef.current = {
      active:   true,
      colIndex,
      startX:   e.clientX,
      startW:   currentW,
      sheet:    activeSheet,
    };
    setResizingCol(colIndex);

    const onMouseMove = (moveEvt) => {
      if (!resizeRef.current.active) return;
      const delta = moveEvt.clientX - resizeRef.current.startX;
      const newW  = Math.max(MIN_COL_WIDTH, resizeRef.current.startW + delta);
      const { sheet, colIndex: ci } = resizeRef.current;

      setLocalColWidths((prev) => {
        const sheetWidths = [...(prev[sheet] || [])];
        sheetWidths[ci] = newW;
        return { ...prev, [sheet]: sheetWidths };
      });
    };

    const onMouseUp = () => {
      resizeRef.current.active = false;
      setResizingCol(-1);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup',  onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup',   onMouseUp);
  }, [activeSheet, getColWidth]);

  // Double-click resize handle → auto-fit column to content
  const onResizeDblClick = useCallback((e, colIndex) => {
    e.preventDefault();
    e.stopPropagation();
    // Measure widest content in this column
    let maxChars = 4; // minimum
    cells.forEach((row) => {
      const cell = row?.[colIndex];
      if (!cell) return;
      const txt = formatCellValue(cell.value, formats[0]?.[colIndex]);
      if (txt && txt.length > maxChars) maxChars = txt.length;
    });
    const autoW = Math.min(Math.max(maxChars * 8 + 16, MIN_COL_WIDTH), 400);
    const sheet = activeSheet;
    setLocalColWidths((prev) => {
      const sheetWidths = [...(prev[sheet] || [])];
      sheetWidths[colIndex] = autoW;
      return { ...prev, [sheet]: sheetWidths };
    });
  }, [cells, formats, activeSheet]);

  // ── Cell edit helpers ─────────────────────────────────────────────────────
  const startEdit = useCallback((row, col) => {
    if (!engineReady) return;
    const cell    = cells[row]?.[col];
    const formula = cell?.formula ? '=' + cell.formula : '';
    const val     = (cell?.value !== null && cell?.value !== undefined) ? String(cell.value) : '';
    setEditingCell({ row, col });
    setEditValue(formula || val);
    setSelectedCell({ row, col });
  }, [cells, engineReady, setSelectedCell]);

  const commitEdit = useCallback(() => {
    if (!editingCell) return;
    const { row, col } = editingCell;
    const currentCell  = cells[row]?.[col];
    const currentVal   = currentCell?.formula
      ? '=' + currentCell.formula
      : (currentCell?.value !== null ? String(currentCell.value ?? '') : '');
    if (editValue !== currentVal) updateCell(activeSheet, row, col, editValue);
    setEditingCell(null);
    setEditValue('');
  }, [editingCell, editValue, cells, updateCell, activeSheet]);

  const cancelEdit = useCallback(() => {
    setEditingCell(null);
    setEditValue('');
  }, []);

  // ── Keyboard navigation ───────────────────────────────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (editingCell) {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitEdit();
        setSelectedCell({ row: Math.min(editingCell.row + 1, rowCount - 1), col: editingCell.col });
      } else if (e.key === 'Escape') {
        cancelEdit();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        commitEdit();
        setSelectedCell({ row: editingCell.row, col: Math.min(editingCell.col + 1, colCount - 1) });
      }
      return;
    }

    if (!selectedCell) return;
    const { row, col } = selectedCell;

    switch (e.key) {
      case 'Enter': case 'F2':  startEdit(row, col); break;
      case 'ArrowUp':    e.preventDefault(); setSelectedCell({ row: Math.max(0, row - 1), col }); break;
      case 'ArrowDown':  e.preventDefault(); setSelectedCell({ row: Math.min(rowCount - 1, row + 1), col }); break;
      case 'ArrowLeft':  e.preventDefault(); setSelectedCell({ row, col: Math.max(0, col - 1) }); break;
      case 'ArrowRight': e.preventDefault(); setSelectedCell({ row, col: Math.min(colCount - 1, col + 1) }); break;
      case 'Tab':        e.preventDefault(); setSelectedCell({ row, col: Math.min(colCount - 1, col + 1) }); break;
      case 'Delete': case 'Backspace': updateCell(activeSheet, row, col, ''); break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          setEditingCell({ row, col });
          setEditValue(e.key);
          setSelectedCell({ row, col });
        }
    }
  }, [editingCell, selectedCell, rowCount, colCount, startEdit, commitEdit, cancelEdit, setSelectedCell, updateCell, activeSheet]);

  // ── Empty state ───────────────────────────────────────────────────────────
  if (!engineReady || rowCount === 0) {
    return (
      <div className="flex-1 flex items-center justify-center"
        style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
        {engineReady ? 'No data in this sheet.' : 'Loading…'}
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 overflow-hidden flex flex-col" style={{ background: 'var(--bg-base)' }}>
      {/* Global resize cursor while dragging */}
      {resizingCol >= 0 && (
        <style>{`* { cursor: col-resize !important; user-select: none !important; }`}</style>
      )}

      <div
        ref={gridRef}
        className="flex-1 overflow-auto outline-none"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: `${ROW_HEADER_WIDTH}px`, minWidth: `${ROW_HEADER_WIDTH}px` }} />
            {Array.from({ length: colCount }, (_, c) => (
              <col key={c} style={{ width: `${getColWidth(c)}px`, minWidth: `${MIN_COL_WIDTH}px` }} />
            ))}
          </colgroup>

          {/* ── Column headers ── */}
          <thead>
            <tr>
              {/* Corner cell */}
              <th className="corner-header"
                style={{ height: `${COL_HEADER_HEIGHT}px`, width: `${ROW_HEADER_WIDTH}px` }} />

              {Array.from({ length: colCount }, (_, c) => {
                const isActive    = selectedCell?.col === c;
                const isResizing  = resizingCol === c;
                const w           = getColWidth(c);

                return (
                  <th key={c} className="col-header"
                    style={{
                      height:     `${COL_HEADER_HEIGHT}px`,
                      width:      `${w}px`,
                      position:   'relative',
                      color:      isActive || isResizing ? 'var(--accent)' : 'var(--text-muted)',
                      background: isActive || isResizing ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                      borderRight: isResizing ? '2px solid var(--accent)' : undefined,
                    }}>
                    {colToLetter(c)}

                    {/* ── Resize handle ── */}
                    <div
                      title="Drag to resize · Double-click to auto-fit"
                      style={{
                        position:   'absolute',
                        top:        0,
                        right:      0,
                        width:      '6px',
                        height:     '100%',
                        cursor:     'col-resize',
                        zIndex:     50,
                        display:    'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onMouseDown={(e) => onResizeMouseDown(e, c)}
                      onDoubleClick={(e) => onResizeDblClick(e, c)}
                    >
                      {/* Visible grip line */}
                      <div style={{
                        width:        '2px',
                        height:       '60%',
                        borderRadius: '1px',
                        background:   isResizing ? 'var(--accent)' : 'transparent',
                        transition:   'background 0.1s',
                      }} />
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* ── Data rows ── */}
          <tbody>
            {cells.map((row, ri) => (
              <tr key={ri}>
                {/* Row header */}
                <td className="row-header col-header"
                  style={{
                    height:     `${CELL_HEIGHT}px`,
                    color:      selectedCell?.row === ri ? 'var(--accent)' : 'var(--text-muted)',
                    background: selectedCell?.row === ri ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    minWidth:   `${ROW_HEADER_WIDTH}px`,
                  }}>
                  {ri + 1}
                </td>

                {/* Data cells */}
                {Array.from({ length: colCount }, (_, ci) => {
                  const cell       = row?.[ci] || null;
                  const isSelected = selectedCell?.row === ri && selectedCell?.col === ci;
                  const isEditing  = editingCell?.row  === ri && editingCell?.col  === ci;
                  const isHdrRow   = isHeaderRow0 && ri === 0;
                  const formatStr  = formats[ri]?.[ci];
                  const displayVal = formatCellValue(cell?.value, formatStr);

                  return (
                    <td
                      key={ci}
                      className={[
                        getCellClass(cell, isHdrRow),
                        isSelected ? 'selected' : '',
                        isEditing  ? 'editing'  : '',
                      ].join(' ')}
                      style={{
                        height:   `${CELL_HEIGHT}px`,
                        maxWidth: `${getColWidth(ci)}px`,
                      }}
                      onClick={() => { if (!isEditing) setSelectedCell({ row: ri, col: ci }); }}
                      onDoubleClick={() => startEdit(ri, ci)}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          className="cell-input"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={commitEdit}
                          onKeyDown={handleKeyDown}
                          spellCheck={false}
                          autoComplete="off"
                        />
                      ) : (
                        <span title={displayVal || ''}>{displayVal}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Resize tooltip ── */}
      {resizingCol >= 0 && (
        <div style={{
          position:   'fixed',
          bottom:     '12px',
          left:       '50%',
          transform:  'translateX(-50%)',
          padding:    '4px 12px',
          borderRadius: '6px',
          fontSize:   '11px',
          fontFamily: 'JetBrains Mono, monospace',
          background: 'var(--bg-elevated)',
          border:     '1px solid var(--accent)',
          color:      'var(--accent)',
          zIndex:     9999,
          pointerEvents: 'none',
        }}>
          {colToLetter(resizingCol)} — {getColWidth(resizingCol)}px
        </div>
      )}
    </div>
  );
}
