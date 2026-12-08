-- Preços menores: Max passa a 50 e Studio a 100 vídeos por semana (mesma regra de antes, só os limites mudam).
CREATE OR REPLACE FUNCTION public.validate_video_upload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sub public.subscriptions; lim integer; current_month text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'); current_week text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','IYYY-IW');
BEGIN
IF NEW.raw_path<>'' AND (TG_OP='INSERT' OR NEW.raw_path IS DISTINCT FROM OLD.raw_path) THEN
 SELECT * INTO sub FROM public.subscriptions WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR NOT public.has_active_access(NEW.user_id) THEN RAISE EXCEPTION 'Seu período de acesso terminou. Escolha um plano.'; END IF;
 IF sub.usage_month<>current_month THEN sub.videos_used_this_month:=0; END IF;
 IF sub.usage_week<>current_week THEN sub.videos_used_this_week:=0; END IF;
 lim := CASE sub.plan WHEN 'Básico' THEN 10 WHEN 'Pro' THEN 20 WHEN 'Max' THEN 50 WHEN 'Studio' THEN 100 ELSE 10 END;
 IF NOT sub.sem_limite AND sub.videos_used_this_week>=lim THEN RAISE EXCEPTION 'Limite semanal de vídeos atingido (% por semana)', lim; END IF;
 UPDATE public.subscriptions SET videos_used_this_month=sub.videos_used_this_month+1,usage_month=current_month,videos_used_this_week=sub.videos_used_this_week+1,usage_week=current_week WHERE user_id=NEW.user_id;
END IF; RETURN NEW; END $$;