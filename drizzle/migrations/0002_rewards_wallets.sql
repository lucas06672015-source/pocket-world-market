CREATE TABLE public.wallets (user_id uuid PRIMARY KEY, points bigint NOT NULL DEFAULT 0 CHECK(points >= 0), credits bigint NOT NULL DEFAULT 0 CHECK(credits >= 0));
GRANT SELECT ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallet_owner_read ON public.wallets FOR SELECT TO authenticated USING(user_id = (select auth.uid()));
CREATE TABLE public.download_rewards (user_id uuid NOT NULL, app_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id, app_id));
GRANT SELECT ON public.download_rewards TO authenticated;
GRANT ALL ON public.download_rewards TO service_role;
ALTER TABLE public.download_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY reward_owner_read ON public.download_rewards FOR SELECT TO authenticated USING(user_id = (select auth.uid()));
CREATE FUNCTION public.reward_download(_app_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := auth.uid(); publisher uuid; affected integer; earned integer := 0;
BEGIN
 IF caller IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
 SELECT owner_id INTO publisher FROM public.apps WHERE id = _app_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'App não encontrado'; END IF;
 INSERT INTO public.wallets(user_id) VALUES(caller) ON CONFLICT DO NOTHING;
 IF publisher <> caller THEN
  INSERT INTO public.download_rewards(user_id, app_id) VALUES(caller, _app_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected = 1 THEN earned := 10; UPDATE public.wallets SET points = points + earned WHERE user_id = caller; END IF;
 END IF;
 RETURN earned;
END; $$;
REVOKE EXECUTE ON FUNCTION public.reward_download(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reward_download(uuid) TO authenticated;
CREATE FUNCTION public.exchange_points() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := auth.uid(); affected integer;
BEGIN
 IF caller IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
 UPDATE public.wallets SET points = points - 100, credits = credits + 1 WHERE user_id = caller AND points >= 100;
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected = 0 THEN RAISE EXCEPTION 'Você precisa de 100 pontos'; END IF;
 RETURN 1;
END; $$;
REVOKE EXECUTE ON FUNCTION public.exchange_points() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exchange_points() TO authenticated;