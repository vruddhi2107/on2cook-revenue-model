import * as XLSX from 'xlsx';

/**
 * Parse an Excel file and return structured data.
 * Each sheet's data is in HyperFormula-ready format:
 * 2D array where formula cells have strings starting with '='
 */
export const parseExcelFile = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, {
          type: 'array',
          cellFormula: true,
          cellDates: true,
          cellNF: true, // number formats
          cellStyles: false,
          raw: false,
        });

        const result = {
          fileName: file.name,
          sheetNames: wb.SheetNames,
          sheets: {},
        };

        wb.SheetNames.forEach((sheetName) => {
          const ws = wb.Sheets[sheetName];
          if (!ws || !ws['!ref']) {
            result.sheets[sheetName] = {
              data: [[]],
              formats: [[]],
              columnWidths: [],
              rowCount: 1,
              colCount: 1,
            };
            return;
          }

          const range = XLSX.utils.decode_range(ws['!ref']);
          const rowCount = range.e.r - range.s.r + 1;
          const colCount = range.e.c - range.s.c + 1;

          // Initialize 2D arrays
          const sheetData = Array.from({ length: rowCount }, () =>
            new Array(colCount).fill(null)
          );
          const sheetFormats = Array.from({ length: rowCount }, () =>
            new Array(colCount).fill(null)
          );

          // Fill cell data
          for (let r = range.s.r; r <= range.e.r; r++) {
            for (let c = range.s.c; c <= range.e.c; c++) {
              const ri = r - range.s.r;
              const ci = c - range.s.c;
              const cellRef = XLSX.utils.encode_cell({ r, c });
              const cell = ws[cellRef];

              if (cell) {
                // Store format string
                if (cell.z) sheetFormats[ri][ci] = cell.z;

                if (cell.f) {
                  // Has formula — pass as '=formula' string to HyperFormula
                  // HyperFormula expects the formula WITHOUT the leading '=' in some modes,
                  // but with '=' works too — test both. Keep '=' prefix.
                  sheetData[ri][ci] = '=' + cell.f;
                } else if (cell.v !== undefined && cell.v !== null) {
                  if (cell.t === 'd') {
                    // Date: store as locale string
                    sheetData[ri][ci] = cell.v instanceof Date
                      ? cell.v.toLocaleDateString('en-IN')
                      : String(cell.v);
                  } else if (cell.t === 'b') {
                    // Boolean
                    sheetData[ri][ci] = cell.v;
                  } else if (cell.t === 'n') {
                    // Number
                    sheetData[ri][ci] = typeof cell.v === 'number' ? cell.v : Number(cell.v);
                  } else {
                    // String
                    sheetData[ri][ci] = String(cell.v);
                  }
                } else {
                  sheetData[ri][ci] = null; // explicit null, never undefined
                }
              } else {
                sheetData[ri][ci] = null;
              }
            }
          }

          // Get column widths
          const colWidths = [];
          if (ws['!cols']) {
            ws['!cols'].forEach((col, i) => {
              colWidths[i] = col && col.wch ? Math.max(60, col.wch * 7) : 100;
            });
          }

          // Get merges
          const merges = (ws['!merges'] || []).map((m) => ({
            s: { r: m.s.r - range.s.r, c: m.s.c - range.s.c },
            e: { r: m.e.r - range.s.r, c: m.e.c - range.s.c },
          }));

          result.sheets[sheetName] = {
            data: sheetData,
            formats: sheetFormats,
            columnWidths: colWidths,
            merges,
            rowCount,
            colCount,
            startRow: range.s.r,
            startCol: range.s.c,
          };
        });

        resolve(result);
      } catch (err) {
        reject(new Error('Failed to parse Excel file: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Detect if a row looks like a header row (all strings, no numbers)
 */
export const isHeaderRow = (row) => {
  if (!row || row.length === 0) return false;
  const nonNull = row.filter((v) => v !== null && v !== undefined && v !== '');
  if (nonNull.length === 0) return false;
  return nonNull.every((v) => typeof v === 'string' && !v.startsWith('='));
};

/**
 * Format a cell value for display
 */
export const formatCellValue = (value, formatStr) => {
  if (value === null || value === undefined || value === '') return '';

  if (typeof value === 'object' && value?.type === 'ERROR') {
    return value.value || '#ERROR';
  }

  // Handle HyperFormula error objects
  if (typeof value === 'object' && value?.message) {
    return '#ERROR';
  }

  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';

  if (typeof value === 'number') {
    if (formatStr) {
      try {
        // Percentage
        if (formatStr.includes('%')) {
          return (value * 100).toFixed(
            (formatStr.match(/\.(\d+)%/) || ['', '2'])[1].length
          ) + '%';
        }
        // Currency
        if (formatStr.includes('$') || formatStr.includes('₹') || formatStr.includes('€') || formatStr.includes('£')) {
          const sym = formatStr.match(/[$₹€£]/)?.[0] || '$';
          const decimals = (formatStr.match(/\.0+/) || [''])[0].length - 1;
          return sym + value.toLocaleString('en-IN', {
            minimumFractionDigits: Math.max(0, decimals),
            maximumFractionDigits: Math.max(0, decimals),
          });
        }
        // Number with decimals
        const decMatch = formatStr.match(/\.0+/);
        if (decMatch) {
          return value.toLocaleString('en-IN', {
            minimumFractionDigits: decMatch[0].length - 1,
            maximumFractionDigits: decMatch[0].length - 1,
          });
        }
      } catch (_) {}
    }
    // Default number formatting
    if (Number.isInteger(value)) return value.toLocaleString('en-IN');
    return parseFloat(value.toFixed(6)).toLocaleString('en-IN');
  }

  return String(value);
};
