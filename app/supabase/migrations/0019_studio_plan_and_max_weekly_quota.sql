ALTER TABLE public.subscriptions DROP CONSTRAINT subscriptions_plan_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_check CHECK (plan IN ('Básico','Pro','Max','Studio'));
CREATE OR REPLACE FUNCTION public.validate_video_upload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sub public.subscriptions; current_month text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'); current_week text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','IYYY-IW');
BEGIN
IF NEW.raw_path<>'' AND (TG_OP='INSERT' OR NEW.raw_path IS DISTINCT FROM OLD.raw_path) THEN
 SELECT * INTO sub FROM public.subscriptions WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR NOT (sub.status='active' OR (sub.status='trial' AND sub.trial_ends_at>now())) THEN RAISE EXCEPTION 'Seu período de acesso terminou. Escolha um plano.'; END IF;
 IF sub.usage_month<>current_month THEN sub.videos_used_this_month:=0; END IF;
 IF sub.usage_week<>current_week THEN sub.videos_used_this_week:=0; END IF;
 IF (sub.plan='Pro' AND sub.videos_used_this_week>=20) OR (sub.plan='Max' AND sub.videos_used_this_week>=50) THEN RAISE EXCEPTION 'Limite semanal de vídeos atingido'; END IF;
 IF sub.plan='Básico' AND sub.videos_used_this_month>=10 THEN RAISE EXCEPTION 'Limite mensal de vídeos atingido'; END IF;
 UPDATE public.subscriptions SET videos_used_this_month=sub.videos_used_this_month+1,usage_month=current_month,videos_used_this_week=sub.videos_used_this_week+1,usage_week=current_week WHERE user_id=NEW.user_id;
END IF;
RETURN NEW;
END $$;
ALTER POLICY "audio paid read" ON public.audio_library USING (public.has_role(auth.uid(),'admin') OR (approved AND EXISTS (SELECT 1 FROM public.profiles WHERE id=audio_library.user_id AND audio_consent) AND EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id=auth.uid() AND plan IN ('Pro','Max','Studio') AND (status='active' OR (status='trial' AND trial_ends_at>now())))));
ALTER POLICY "library media read" ON storage.objects USING (bucket_id='affiliate-media' AND EXISTS (SELECT 1 FROM public.audio_library a WHERE a.audio_path=storage.objects.name AND (public.has_role(auth.uid(),'admin') OR (a.approved AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=a.user_id AND p.audio_consent) AND EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id=auth.uid() AND s.plan IN ('Pro','Max','Studio') AND (s.status='active' OR (s.status='trial' AND s.trial_ends_at>now())))))));