ALTER TABLE public.profiles ADD COLUMN codigo_indicacao text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)), ADD COLUMN indicado_por uuid;
CREATE UNIQUE INDEX profiles_referral_code_unique ON public.profiles(codigo_indicacao);
CREATE INDEX profiles_referrer_index ON public.profiles(indicado_por);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_no_self_referral CHECK (indicado_por IS NULL OR indicado_por <> id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_referrer_fk FOREIGN KEY (indicado_por) REFERENCES public.profiles(id);
CREATE FUNCTION public.protect_referral_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF TG_OP='INSERT' THEN
 IF current_user IN ('authenticated','anon') THEN NEW.codigo_indicacao:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); NEW.indicado_por:=NULL; END IF;
ELSIF NEW.codigo_indicacao IS DISTINCT FROM OLD.codigo_indicacao OR NEW.indicado_por IS DISTINCT FROM OLD.indicado_por THEN
 RAISE EXCEPTION 'Os dados de indicação não podem ser alterados';
END IF;
RETURN NEW;
END $$;
CREATE TRIGGER protect_referral_fields BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_referral_fields();
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referrer uuid;
BEGIN
 SELECT id INTO referrer FROM public.profiles WHERE codigo_indicacao=upper(trim(coalesce(NEW.raw_user_meta_data->>'referral_code',''))) AND id<>NEW.id;
 INSERT INTO public.profiles(id,nome,loja,audio_consent,indicado_por) VALUES(NEW.id,coalesce(NEW.raw_user_meta_data->>'nome',''),coalesce(NEW.raw_user_meta_data->>'loja',''),coalesce((NEW.raw_user_meta_data->>'audio_consent')::boolean,false),referrer) ON CONFLICT(id) DO NOTHING;
 INSERT INTO public.subscriptions(user_id) VALUES(NEW.id) ON CONFLICT(user_id) DO NOTHING;
 RETURN NEW;
END $$;
CREATE FUNCTION public.referral_dashboard() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('code',p.codigo_indicacao,'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('nome',CASE WHEN trim(r.nome)='' THEN 'Pessoa indicada' ELSE left(split_part(trim(r.nome),' ',1),12)||' ***' END,'plano',s.plan,'status',CASE WHEN s.status='active' THEN 'Ativo' WHEN s.status='trial' AND s.trial_ends_at>now() THEN 'Teste grátis' ELSE 'Cancelado' END,'data',r.created_at) ORDER BY r.created_at DESC) FROM public.profiles r LEFT JOIN public.subscriptions s ON s.user_id=r.id WHERE r.indicado_por=auth.uid()),'[]'::jsonb)) FROM public.profiles p WHERE p.id=auth.uid();
$$;
REVOKE ALL ON FUNCTION public.referral_dashboard() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.referral_dashboard() TO authenticated;
CREATE OR REPLACE FUNCTION public.validate_video_upload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sub public.subscriptions; current_month text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'); current_week text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','IYYY-IW');
BEGIN
IF NEW.raw_path<>'' AND (TG_OP='INSERT' OR NEW.raw_path IS DISTINCT FROM OLD.raw_path) THEN
 SELECT * INTO sub FROM public.subscriptions WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR NOT (sub.status='active' OR (sub.status='trial' AND sub.trial_ends_at>now())) THEN RAISE EXCEPTION 'Seu período de acesso terminou. Escolha um plano.'; END IF;
 IF sub.usage_month<>current_month THEN sub.videos_used_this_month:=0; END IF;
 IF sub.usage_week<>current_week THEN sub.videos_used_this_week:=0; END IF;
 IF sub.plan='Studio' AND sub.videos_used_this_week>=300 THEN RAISE EXCEPTION 'Limite de uso justo atingido (300 vídeos/semana)'; END IF;
 IF (sub.plan='Pro' AND sub.videos_used_this_week>=20) OR (sub.plan='Max' AND sub.videos_used_this_week>=50) THEN RAISE EXCEPTION 'Limite semanal de vídeos atingido'; END IF;
 IF sub.plan='Básico' AND sub.videos_used_this_month>=10 THEN RAISE EXCEPTION 'Limite mensal de vídeos atingido'; END IF;
 UPDATE public.subscriptions SET videos_used_this_month=sub.videos_used_this_month+1,usage_month=current_month,videos_used_this_week=sub.videos_used_this_week+1,usage_week=current_week WHERE user_id=NEW.user_id;
END IF;
RETURN NEW;
END $$;