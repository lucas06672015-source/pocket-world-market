CREATE INDEX app_downloads_app_id_idx ON public.app_downloads(app_id);
CREATE INDEX app_downloads_user_created_idx ON public.app_downloads(user_id,created_at DESC);
ALTER POLICY developer_self_enroll ON public.developer_accounts WITH CHECK (user_id=(SELECT auth.uid()) AND email=((SELECT auth.jwt())->>'email'));