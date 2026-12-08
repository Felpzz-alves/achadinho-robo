ALTER TABLE public.subscriptions ADD COLUMN videos_used_this_week integer NOT NULL DEFAULT 0, ADD COLUMN usage_week text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.validate_video_upload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sub public.subscriptions; current_month text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'); current_week text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','IYYY-IW');
BEGIN
IF NEW.raw_path<>'' AND (TG_OP='INSERT' OR NEW.raw_path IS DISTINCT FROM OLD.raw_path) THEN
 SELECT * INTO sub FROM public.subscriptions WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR NOT (sub.status='active' OR (sub.status='trial' AND sub.trial_ends_at>now())) THEN RAISE EXCEPTION 'Seu período de acesso terminou. Escolha um plano.'; END IF;
 IF sub.usage_month<>current_month THEN sub.videos_used_this_month:=0; END IF;
 IF sub.usage_week<>current_week THEN sub.videos_used_this_week:=0; END IF;
 IF sub.plan='Pro' AND sub.videos_used_this_week>=20 THEN RAISE EXCEPTION 'Limite semanal de vídeos atingido'; END IF;
 IF sub.plan='Básico' AND sub.videos_used_this_month>=10 THEN RAISE EXCEPTION 'Limite mensal de vídeos atingido'; END IF;
 UPDATE public.subscriptions SET videos_used_this_month=sub.videos_used_this_month+1,usage_month=current_month,videos_used_this_week=sub.videos_used_this_week+1,usage_week=current_week WHERE user_id=NEW.user_id;
END IF;
RETURN NEW;
END $$;