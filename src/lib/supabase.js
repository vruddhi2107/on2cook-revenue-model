import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    '⚠️  Missing Supabase environment variables.\n' +
    'Create a .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.\n' +
    'See .env.example for reference.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// Auth helpers
export const signUp = async (email, password, fullName) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
    },
  });
  return { data, error };
};

export const signIn = async (email, password) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error };
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  return { error };
};

export const getUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

// Workbook CRUD
export const fetchWorkbooks = async () => {
  const { data, error } = await supabase
    .from('workbooks')
    .select('*')
    .order('updated_at', { ascending: false });
  return { data, error };
};

export const createWorkbook = async (name) => {
  // user_id MUST be explicitly set — RLS WITH CHECK requires auth.uid() = user_id
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: authError || new Error('Not authenticated') };

  const { data, error } = await supabase
    .from('workbooks')
    .insert({ name, user_id: user.id })
    .select()
    .single();
  return { data, error };
};

export const deleteWorkbook = async (id) => {
  const { error } = await supabase.from('workbooks').delete().eq('id', id);
  return { error };
};

export const renameWorkbook = async (id, name) => {
  const { data, error } = await supabase
    .from('workbooks')
    .update({ name, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  return { data, error };
};

// Sheet CRUD
export const fetchSheets = async (workbookId) => {
  const { data, error } = await supabase
    .from('sheets')
    .select('*')
    .eq('workbook_id', workbookId)
    .order('sheet_order', { ascending: true });
  return { data, error };
};

export const upsertSheet = async (workbookId, sheetName, order, cellData, metaData) => {
  // Use maybeSingle() — upsert on conflict may or may not return exactly one row
  const { data, error } = await supabase
    .from('sheets')
    .upsert(
      {
        workbook_id: workbookId,
        name: sheetName,
        sheet_order: order,
        cell_data: cellData,
        meta_data: metaData,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workbook_id,name' }
    )
    .select()
    .maybeSingle();
  return { data, error };
};

export const updateSheetCell = async (workbookId, sheetName, cellData) => {
  // Do NOT use .single() — update may return 0 rows on edge cases and would throw PGRST116
  const { error } = await supabase
    .from('sheets')
    .update({ cell_data: cellData, updated_at: new Date().toISOString() })
    .eq('workbook_id', workbookId)
    .eq('name', sheetName);
  return { error };
};

export const subscribeToSheet = (workbookId, sheetName, callback) => {
  return supabase
    .channel(`sheet:${workbookId}:${sheetName}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'sheets',
        filter: `workbook_id=eq.${workbookId}`,
      },
      (payload) => callback(payload.new)
    )
    .subscribe();
};
