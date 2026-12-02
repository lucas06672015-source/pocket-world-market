CREATE TABLE public.developer_accounts (
 user_id uuid PRIMARY KEY,
 email text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.developer_accounts TO authenticated;
GRANT ALL ON public.developer_accounts TO service_role;
ALTER TABLE public.developer_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY developer_owner_read ON public.developer_accounts FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY developer_self_enroll ON public.developer_accounts FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND email = (SELECT auth.jwt()->>'email'));
INSERT INTO public.developer_accounts(user_id,email) SELECT DISTINCT a.owner_id,u.email FROM public.apps a JOIN auth.users u ON u.id=a.owner_id WHERE u.email IS NOT NULL ON CONFLICT DO NOTHING;
ALTER POLICY "Users publish own apps" ON public.apps WITH CHECK ((SELECT auth.uid()) = owner_id AND EXISTS (SELECT 1 FROM public.developer_accounts d WHERE d.user_id=(SELECT auth.uid())));
REVOKE INSERT, UPDATE ON public.apps FROM authenticated;
GRANT INSERT (owner_id,title,description,category,version,icon_path,file_path,file_name,file_size) ON public.apps TO authenticated;
GRANT UPDATE (title,description,category,version,icon_path,file_path,file_name,file_size) ON public.apps TO authenticated;
CREATE TABLE public.app_downloads (
 user_id uuid NOT NULL,
 app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,app_id)
);
GRANT SELECT ON public.app_downloads TO authenticated;
GRANT ALL ON public.app_downloads TO service_role;
ALTER TABLE public.app_downloads ENABLE ROW LEVEL SECURITY;
CREATE POLICY download_history_owner ON public.app_downloads FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
INSERT INTO public.app_downloads(user_id,app_id,created_at) SELECT user_id,app_id,created_at FROM public.download_rewards ON CONFLICT DO NOTHING;
REVOKE EXECUTE ON FUNCTION public.increment_downloads(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.increment_downloads(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.reward_download(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reward_download(uuid) TO service_role;
CREATE FUNCTION public.record_verified_download(_user_id uuid,_app_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE publisher uuid; affected integer; earned integer:=0;
BEGIN
 IF _user_id IS NULL THEN RAISE EXCEPTION 'Conta necessária'; END IF;
 SELECT owner_id INTO publisher FROM public.apps WHERE id=_app_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'App indisponível'; END IF;
 INSERT INTO public.app_downloads(user_id,app_id) VALUES (_user_id,_app_id) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS affected=ROW_COUNT;
 IF affected=1 AND publisher<>_user_id THEN
  UPDATE public.apps SET downloads=downloads+1 WHERE id=_app_id;
  INSERT INTO public.download_rewards(user_id,app_id) VALUES (_user_id,_app_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected=1 THEN
   earned:=10;
   INSERT INTO public.wallets(user_id,points) VALUES (_user_id,earned) ON CONFLICT(user_id) DO UPDATE SET points=public.wallets.points+earned;
  END IF;
 END IF;
 RETURN earned;
END; $$;
REVOKE EXECUTE ON FUNCTION public.record_verified_download(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_verified_download(uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.increment_downloads(uuid) IS 'DEPRECATED: replaced by server-only record_verified_download after issuing a download link';
COMMENT ON FUNCTION public.reward_download(uuid) IS 'DEPRECATED: replaced by server-only record_verified_download after issuing a download link';