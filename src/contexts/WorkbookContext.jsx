import {
  createContext, useContext, useReducer, useCallback,
  useRef, useEffect, useMemo
} from 'react';
import toast from 'react-hot-toast';
import { parseExcelFile } from '../lib/excelParser';
import {
  initEngine, getSheetValues, setCellAndRecalc,
  destroyEngine, serializeAllSheets
} from '../lib/formulaEngine';
import {
  supabase, fetchWorkbooks, createWorkbook,
  fetchSheets, upsertSheet, updateSheetCell
} from '../lib/supabase';

const WorkbookContext = createContext(null);

const initialState = {
  workbooks: [],
  currentWorkbookId: null,
  currentWorkbookName: null,
  sheetNames: [],
  activeSheet: null,
  sheetValues: {},
  sheetFormats: {},
  sheetColumnWidths: {},
  selectedCell: null,
  loading: false,
  saving: false,
  engineReady: false,
  isNewFile: false,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_SAVING': return { ...state, saving: action.payload };
    case 'SET_WORKBOOKS': return { ...state, workbooks: action.payload };
    case 'SET_WORKBOOK': return {
      ...state,
      currentWorkbookId: action.payload.id,
      currentWorkbookName: action.payload.name,
    };
    case 'SET_SHEET_NAMES': return { ...state, sheetNames: action.payload };
    case 'SET_ACTIVE_SHEET': return { ...state, activeSheet: action.payload };
    case 'SET_ALL_SHEET_VALUES': return { ...state, sheetValues: action.payload };
    case 'SET_FORMATS': return { ...state, sheetFormats: action.payload };
    case 'SET_COLUMN_WIDTHS': return { ...state, sheetColumnWidths: action.payload };
    case 'SET_SELECTED_CELL': return { ...state, selectedCell: action.payload };
    case 'SET_ENGINE_READY': return { ...state, engineReady: action.payload };
    case 'SET_IS_NEW_FILE': return { ...state, isNewFile: action.payload };
    case 'RESET': return { ...initialState, workbooks: state.workbooks };
    default: return state;
  }
}

export const WorkbookProvider = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Use a ref for state so callbacks always see latest values without stale closures
  const saveTimer = useRef(null);
  const realtimeSubs = useRef([]);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // ─── Workbook list ───────────────────────────────────────────────────────
  const loadWorkbooks = useCallback(async () => {
    const { data, error } = await fetchWorkbooks();
    if (error) { console.error('fetchWorkbooks error:', error); return; }
    if (data) dispatch({ type: 'SET_WORKBOOKS', payload: data });
  }, []);

  useEffect(() => {
    loadWorkbooks();
    return () => {
      destroyEngine();
      realtimeSubs.current.forEach((sub) => supabase.removeChannel(sub));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Refresh all computed sheet values from HyperFormula ────────────────
  const refreshAllValues = useCallback((names) => {
    const allValues = {};
    names.forEach((name) => {
      allValues[name] = getSheetValues(name);
    });
    dispatch({ type: 'SET_ALL_SHEET_VALUES', payload: allValues });
  }, []);

  // ─── Realtime subscription ───────────────────────────────────────────────
  // IMPORTANT: defined BEFORE loadWorkbook/uploadExcelFile so they can reference it
  const setupRealtimeSubscription = useCallback((workbookId) => {
    realtimeSubs.current.forEach((sub) => supabase.removeChannel(sub));
    realtimeSubs.current = [];

    const channel = supabase
      .channel(`workbook:${workbookId}:${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'sheets', filter: `workbook_id=eq.${workbookId}` },
        (_payload) => { /* can reload from another session here */ }
      )
      .subscribe();

    realtimeSubs.current.push(channel);
  }, []);

  // ─── Load existing workbook from Supabase ───────────────────────────────
  const loadWorkbook = useCallback(async (workbookId, workbookName) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_ENGINE_READY', payload: false });
    dispatch({ type: 'SET_IS_NEW_FILE', payload: false });
    dispatch({ type: 'SET_WORKBOOK', payload: { id: workbookId, name: workbookName } });
    destroyEngine();

    try {
      const { data: sheets, error } = await fetchSheets(workbookId);
      if (error) throw error;

      if (!sheets || sheets.length === 0) {
        dispatch({ type: 'SET_IS_NEW_FILE', payload: true });
        return;
      }

      const sorted = [...sheets].sort((a, b) => a.sheet_order - b.sheet_order);
      const sheetsData = {};
      const formats = {};
      const columnWidths = {};

      sorted.forEach((sheet) => {
        sheetsData[sheet.name] = { data: Array.isArray(sheet.cell_data) ? sheet.cell_data : [[]] };
        formats[sheet.name] = sheet.meta_data?.formats || [[]];
        columnWidths[sheet.name] = sheet.meta_data?.columnWidths || [];
      });

      const names = sorted.map((s) => s.name);

      initEngine(sheetsData);
      refreshAllValues(names);

      dispatch({ type: 'SET_SHEET_NAMES', payload: names });
      dispatch({ type: 'SET_ACTIVE_SHEET', payload: names[0] });
      dispatch({ type: 'SET_FORMATS', payload: formats });
      dispatch({ type: 'SET_COLUMN_WIDTHS', payload: columnWidths });
      dispatch({ type: 'SET_ENGINE_READY', payload: true });

      setupRealtimeSubscription(workbookId);
    } catch (err) {
      console.error('loadWorkbook error:', err);
      toast.error('Failed to load: ' + (err.message || String(err)));
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [refreshAllValues, setupRealtimeSubscription]);

  // ─── Upload & parse Excel file ──────────────────────────────────────────
  const uploadExcelFile = useCallback(async (file, workbookId, workbookName) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_ENGINE_READY', payload: false });
    const toastId = toast.loading('Parsing Excel file…');
    destroyEngine();

    try {
      const parsed = await parseExcelFile(file);
      toast.loading(`Initializing engine for ${parsed.sheetNames.length} sheets…`, { id: toastId });
      initEngine(parsed.sheets);

      toast.loading('Saving to database…', { id: toastId });
      for (let i = 0; i < parsed.sheetNames.length; i++) {
        const name = parsed.sheetNames[i];
        const sheet = parsed.sheets[name];
        const { error } = await upsertSheet(workbookId, name, i, sheet.data, {
          formats: sheet.formats || [[]],
          columnWidths: sheet.columnWidths || [],
        });
        if (error) throw new Error(`Failed saving sheet "${name}": ${error.message}`);
      }

      refreshAllValues(parsed.sheetNames);

      const formats = {};
      const columnWidths = {};
      parsed.sheetNames.forEach((name) => {
        formats[name] = parsed.sheets[name].formats || [[]];
        columnWidths[name] = parsed.sheets[name].columnWidths || [];
      });

      dispatch({ type: 'SET_WORKBOOK', payload: { id: workbookId, name: workbookName } });
      dispatch({ type: 'SET_SHEET_NAMES', payload: parsed.sheetNames });
      dispatch({ type: 'SET_ACTIVE_SHEET', payload: parsed.sheetNames[0] });
      dispatch({ type: 'SET_FORMATS', payload: formats });
      dispatch({ type: 'SET_COLUMN_WIDTHS', payload: columnWidths });
      dispatch({ type: 'SET_ENGINE_READY', payload: true });
      dispatch({ type: 'SET_IS_NEW_FILE', payload: false });

      setupRealtimeSubscription(workbookId);
      toast.success(`✓ ${parsed.sheetNames.length} sheets loaded`, { id: toastId });
      loadWorkbooks().catch(() => {});
    } catch (err) {
      console.error('uploadExcelFile error:', err);
      toast.error('Upload failed: ' + (err.message || String(err)), { id: toastId });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [refreshAllValues, setupRealtimeSubscription, loadWorkbooks]);

  // ─── Debounced save ─────────────────────────────────────────────────────
  const scheduleSave = useCallback((workbookId, sheetName, cellData) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    dispatch({ type: 'SET_SAVING', payload: true });

    saveTimer.current = setTimeout(async () => {
      try {
        const { error } = await updateSheetCell(workbookId, sheetName, cellData);
        if (error) throw error;
      } catch (err) {
        console.error('Auto-save error:', err);
        toast.error('Auto-save failed');
      } finally {
        dispatch({ type: 'SET_SAVING', payload: false });
      }
    }, 800);
  }, []);

  // ─── Cell update — triggers full recalculation ──────────────────────────
  const updateCell = useCallback((sheetName, row, col, value) => {
    const ok = setCellAndRecalc(sheetName, row, col, value);
    if (ok === false) { toast.error('Invalid formula or value'); return; }

    // Use ref to always have latest sheetNames without stale closure
    refreshAllValues(stateRef.current.sheetNames);

    const wbId = stateRef.current.currentWorkbookId;
    if (wbId) {
      const serialized = serializeAllSheets();
      scheduleSave(wbId, sheetName, serialized[sheetName] || [[]]);
    }
  }, [refreshAllValues, scheduleSave]);

  // ─── Create workbook ────────────────────────────────────────────────────
  const createNewWorkbook = useCallback(async (name) => {
    const { data, error } = await createWorkbook(name);
    if (error) {
      console.error('createWorkbook error:', error);
      toast.error('Failed to create: ' + (error.message || String(error)));
      return null;
    }
    await loadWorkbooks();
    return data;
  }, [loadWorkbooks]);

  // ─── Setters ────────────────────────────────────────────────────────────
  const setActiveSheet = useCallback((name) => {
    dispatch({ type: 'SET_ACTIVE_SHEET', payload: name });
    dispatch({ type: 'SET_SELECTED_CELL', payload: null });
  }, []);

  const setSelectedCell = useCallback((cell) => {
    dispatch({ type: 'SET_SELECTED_CELL', payload: cell });
  }, []);

  const resetWorkbook = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    realtimeSubs.current.forEach((sub) => supabase.removeChannel(sub));
    realtimeSubs.current = [];
    destroyEngine();
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo(() => ({
    ...state,
    loadWorkbooks,
    loadWorkbook,
    uploadExcelFile,
    updateCell,
    setActiveSheet,
    setSelectedCell,
    createNewWorkbook,
    resetWorkbook,
    refreshAllValues,
  }), [
    state,
    loadWorkbooks, loadWorkbook, uploadExcelFile, updateCell,
    setActiveSheet, setSelectedCell, createNewWorkbook,
    resetWorkbook, refreshAllValues,
  ]);

  return (
    <WorkbookContext.Provider value={value}>
      {children}
    </WorkbookContext.Provider>
  );
};

export const useWorkbook = () => {
  const ctx = useContext(WorkbookContext);
  if (!ctx) throw new Error('useWorkbook must be used within WorkbookProvider');
  return ctx;
};
