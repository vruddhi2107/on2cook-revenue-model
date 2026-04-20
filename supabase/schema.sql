-- ============================================================
-- DataPortal — Supabase Schema  (v2 — fixed)
-- Run this entire block in Supabase SQL Editor
-- Dashboard → SQL Editor → New query → paste → Run
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ────────────────────────────────────────────
-- 1. WORKBOOKS
-- ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.workbooks (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  sheet_count INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at on any row change
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS workbooks_updated_at ON public.workbooks;
CREATE TRIGGER workbooks_updated_at
  BEFORE UPDATE ON public.workbooks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.workbooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workbooks_select" ON public.workbooks;
DROP POLICY IF EXISTS "workbooks_insert" ON public.workbooks;
DROP POLICY IF EXISTS "workbooks_update" ON public.workbooks;
DROP POLICY IF EXISTS "workbooks_delete" ON public.workbooks;

CREATE POLICY "workbooks_select" ON public.workbooks
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "workbooks_insert" ON public.workbooks
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "workbooks_update" ON public.workbooks
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "workbooks_delete" ON public.workbooks
  FOR DELETE USING (auth.uid() = user_id);


-- ────────────────────────────────────────────
-- 2. SHEETS
-- ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sheets (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workbook_id  UUID NOT NULL REFERENCES public.workbooks(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  sheet_order  INTEGER NOT NULL DEFAULT 0,
  cell_data    JSONB NOT NULL DEFAULT '[]'::jsonb,
  meta_data    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Named constraint so upsert onConflict can target it by column list
  CONSTRAINT sheets_workbook_id_name_key UNIQUE (workbook_id, name)
);

DROP TRIGGER IF EXISTS sheets_updated_at ON public.sheets;
CREATE TRIGGER sheets_updated_at
  BEFORE UPDATE ON public.sheets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Keep workbook.sheet_count in sync
CREATE OR REPLACE FUNCTION public.sync_sheet_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.workbooks
  SET sheet_count = (
    SELECT COUNT(*) FROM public.sheets
    WHERE workbook_id = COALESCE(NEW.workbook_id, OLD.workbook_id)
  ),
  updated_at = NOW()
  WHERE id = COALESCE(NEW.workbook_id, OLD.workbook_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS sheets_count_sync ON public.sheets;
CREATE TRIGGER sheets_count_sync
  AFTER INSERT OR DELETE ON public.sheets
  FOR EACH ROW EXECUTE FUNCTION public.sync_sheet_count();

-- RLS
ALTER TABLE public.sheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sheets_select" ON public.sheets;
DROP POLICY IF EXISTS "sheets_insert" ON public.sheets;
DROP POLICY IF EXISTS "sheets_update" ON public.sheets;
DROP POLICY IF EXISTS "sheets_delete" ON public.sheets;

CREATE POLICY "sheets_select" ON public.sheets
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.workbooks w WHERE w.id = sheets.workbook_id AND w.user_id = auth.uid())
  );

CREATE POLICY "sheets_insert" ON public.sheets
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.workbooks w WHERE w.id = workbook_id AND w.user_id = auth.uid())
  );

CREATE POLICY "sheets_update" ON public.sheets
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.workbooks w WHERE w.id = sheets.workbook_id AND w.user_id = auth.uid())
  );

CREATE POLICY "sheets_delete" ON public.sheets
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.workbooks w WHERE w.id = sheets.workbook_id AND w.user_id = auth.uid())
  );


-- ────────────────────────────────────────────
-- 3. REALTIME
-- Supabase requires RLS + publication to be enabled
-- ────────────────────────────────────────────
ALTER PUBLICATION supabase_realtime ADD TABLE public.sheets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.workbooks;


-- ────────────────────────────────────────────
-- 4. INDEXES
-- ────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_workbooks_user_id   ON public.workbooks(user_id);
CREATE INDEX IF NOT EXISTS idx_workbooks_updated   ON public.workbooks(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sheets_workbook_id  ON public.sheets(workbook_id);
CREATE INDEX IF NOT EXISTS idx_sheets_order        ON public.sheets(workbook_id, sheet_order);


-- ────────────────────────────────────────────
-- Done! Schema ready.
-- ────────────────────────────────────────────
