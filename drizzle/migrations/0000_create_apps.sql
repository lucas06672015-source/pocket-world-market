CREATE TABLE public.apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Jogos',
  version text NOT NULL DEFAULT '1.0',
  icon_path text,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  downloads integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.apps TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.apps TO authenticated;
GRANT ALL ON public.apps TO service_role;
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
CREATE INDEX apps_owner_idx ON public.apps (owner_id, created_at DESC);
CREATE INDEX apps_created_idx ON public.apps (created_at DESC);
CREATE POLICY "Anyone can view apps" ON public.apps FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users publish own apps" ON public.apps FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "Owners update apps" ON public.apps FOR UPDATE TO authenticated USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "Owners delete apps" ON public.apps FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

CREATE OR REPLACE FUNCTION public.increment_downloads(_app_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.apps SET downloads = downloads + 1 WHERE id = _app_id;
$$;
GRANT EXECUTE ON FUNCTION public.increment_downloads(uuid) TO anon, authenticated;

CREATE POLICY "Users upload own files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('app-files','app-icons') AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete own files" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id IN ('app-files','app-icons') AND (storage.foldername(name))[1] = (select auth.uid())::text);