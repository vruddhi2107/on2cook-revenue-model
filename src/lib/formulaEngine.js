import HyperFormula from 'hyperformula';

let hf = null;

/**
 * Initialize HyperFormula with parsed Excel data.
 * sheetsData: { sheetName: { data: [[...]], ... } }
 */
export const initEngine = (sheetsData) => {
  // Build sheets object for HyperFormula
  const sheets = {};
  Object.entries(sheetsData).forEach(([name, { data }]) => {
    sheets[name] = data.map((row) => row.map((cell) => (cell === undefined ? null : cell)));
  });

  try {
    hf = HyperFormula.buildFromSheets(sheets, {
      licenseKey: 'gpl-v3',
      precisionRounding: 10,
      useColumnIndex: false,
    });
  } catch (err) {
    console.error('HyperFormula bulk init error, trying sheet-by-sheet:', err);
    hf = HyperFormula.buildEmpty({ licenseKey: 'gpl-v3', precisionRounding: 10 });
    Object.entries(sheets).forEach(([name, data]) => {
      try {
        // addSheet returns the numeric sheet id
        const sheetId = hf.addSheet(name);
        hf.setSheetContent(sheetId, data);
      } catch (e) {
        console.warn(`Could not load sheet "${name}":`, e.message);
      }
    });
  }

  return hf;
};

export const getEngine = () => hf;

export const destroyEngine = () => {
  if (hf) {
    hf.destroy();
    hf = null;
  }
};

/**
 * Get all computed values for a sheet.
 * Returns: { value, formula, isFormula }[][]
 */
export const getSheetValues = (sheetName) => {
  if (!hf) return [];
  const sheetId = hf.getSheetId(sheetName);
  if (sheetId === undefined) return [];

  const dims = hf.getSheetDimensions(sheetId);
  const rows = Math.max(dims.height, 1);
  const cols = Math.max(dims.width, 1);
  const result = [];

  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const addr = { sheet: sheetId, row: r, col: c };
      let value;
      try {
        value = hf.getCellValue(addr);
      } catch {
        value = null;
      }
      let formula = null;
      try {
        formula = hf.getCellFormula(addr);
      } catch {
        formula = null;
      }
      row.push({
        value,
        formula: formula || null,
        isFormula: !!formula,
      });
    }
    result.push(row);
  }

  return result;
};

/**
 * Set a cell's content and return all affected cells.
 * Returns: { sheetName: [[...]] } of recalculated values
 */
export const setCellAndRecalc = (sheetName, row, col, content) => {
  if (!hf) return null;
  const sheetId = hf.getSheetId(sheetName);
  if (sheetId === undefined) return null;

  try {
    // Convert string numbers to actual numbers
    let parsedContent = content;
    if (typeof content === 'string' && content !== '' && !content.startsWith('=')) {
      const num = Number(content.replace(/,/g, ''));
      if (!isNaN(num) && content.trim() !== '') {
        parsedContent = num;
      }
    }

    hf.setCellContents({ sheet: sheetId, row, col }, [[parsedContent]]);
    return true;
  } catch (err) {
    console.error('Error setting cell:', err);
    return false;
  }
};

/**
 * Serialize all sheets data for storage in Supabase.
 * Returns: { sheetName: data[][] }
 */
export const serializeAllSheets = () => {
  if (!hf) return {};
  const result = {};
  hf.getSheetNames().forEach((name) => {
    const sheetId = hf.getSheetId(name);
    const dims = hf.getSheetDimensions(sheetId);
    const data = [];
    for (let r = 0; r < dims.height; r++) {
      const row = [];
      for (let c = 0; c < dims.width; c++) {
        const addr = { sheet: sheetId, row: r, col: c };
        let formula = null;
        try { formula = hf.getCellFormula(addr); } catch {}
        let value = null;
        try { value = hf.getCellValue(addr); } catch {}
        // Store formula string if formula, else raw value
        row.push(formula ? '=' + formula : value);
      }
      data.push(row);
    }
    result[name] = data;
  });
  return result;
};

/**
 * Get sheet names from the engine
 */
export const getSheetNames = () => {
  if (!hf) return [];
  return hf.getSheetNames();
};
