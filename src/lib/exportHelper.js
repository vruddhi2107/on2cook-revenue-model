import * as XLSX from 'xlsx';
import { getSheetValues } from './formulaEngine';

/**
 * Export selected sheets to Excel file
 */
export const exportToExcel = (sheetNames, allSheetData, fileName = 'export') => {
  const wb = XLSX.utils.book_new();

  sheetNames.forEach((sheetName) => {
    const cells = allSheetData[sheetName] || getSheetValues(sheetName);
    if (!cells || cells.length === 0) return;

    // Build 2D array of computed values
    const rows = cells.map((row) =>
      row.map((cell) => {
        if (!cell) return '';
        const val = cell.value;
        if (val === null || val === undefined) return '';
        if (typeof val === 'object' && val?.type === 'ERROR') return '#ERROR';
        return val;
      })
    );

    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31)); // Excel limit
  });

  const safeName = fileName.replace(/[^a-zA-Z0-9_\-. ]/g, '_');
  XLSX.writeFile(wb, `${safeName}_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

/**
 * Export a single sheet to CSV
 */
export const exportToCSV = (sheetName, cells, fileName = 'export') => {
  if (!cells || cells.length === 0) return;

  const rows = cells.map((row) =>
    row
      .map((cell) => {
        if (!cell) return '';
        const val = cell.value;
        if (val === null || val === undefined) return '';
        const str = String(val);
        // Escape commas and quotes
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      })
      .join(',')
  );

  const csv = rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sheetName}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * Export all sheets as individual CSV files in a zip
 */
export const exportAllCSV = async (sheetNames, allSheetData) => {
  // Export each sheet as CSV with tab name prefix
  for (const sheetName of sheetNames) {
    const cells = allSheetData[sheetName];
    if (cells) {
      exportToCSV(sheetName, cells, sheetName);
      // Small delay between downloads
      await new Promise((r) => setTimeout(r, 300));
    }
  }
};
