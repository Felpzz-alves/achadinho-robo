CREATE OR REPLACE FUNCTION public.has_audio_library_access(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_active_access(_user) AND EXISTS(SELECT 1 FROM public.subscriptions s WHERE s.user_id=_user AND (s.plan IN ('Pro','Max','Studio') OR s.sem_limite)) $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['produtos','campanhas','referencias','aprendizados','gastos','vendas','textos_anuncio','postagens','edit_jobs','custom_templates','style_requests','campanha_metricas','shopee_vendas','shopee_cliques','gasto_manual','csv_imports'] LOOP
 EXECUTE format('CREATE POLICY "paid insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.has_active_access(auth.uid()))',t);
 EXECUTE format('CREATE POLICY "paid update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.has_active_access(auth.uid())) WITH CHECK (public.has_active_access(auth.uid()))',t);
 EXECUTE format('CREATE POLICY "paid delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.has_active_access(auth.uid()))',t);
END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.apply_billing_preapproval(_request uuid,_status text,_updated timestamptz,_next timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND OR r.method<>'card' THEN RETURN false; END IF;
 IF r.provider_updated_at IS NOT NULL AND _updated<=r.provider_updated_at THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite THEN RETURN false; END IF;
 UPDATE public.billing_requests SET status=_status,provider_updated_at=_updated WHERE id=r.id;
 IF s.mp_preapproval_id IS NOT NULL AND s.mp_preapproval_id<>r.mp_id THEN RETURN false; END IF;
 IF s.billing_source='mercadopago' AND s.mp_preapproval_id IS NULL AND s.current_period_end>now() THEN RETURN false; END IF;
 IF _status='authorized' THEN
  UPDATE public.subscriptions SET plan=r.plan,billing_source='mercadopago',mp_preapproval_id=r.mp_id,mp_payer_email=r.payer_email,trial_ends_at=r.trial_end,current_period_end=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN greatest(current_period_end,r.trial_end) ELSE current_period_end END,status=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN 'trial' WHEN current_period_end>now() THEN 'active' ELSE 'past_due' END WHERE user_id=r.user_id;
 ELSIF _status IN ('cancelled','canceled','paused') AND s.mp_preapproval_id=r.mp_id THEN
  UPDATE public.subscriptions SET status=CASE WHEN _status='paused' THEN 'past_due' ELSE 'canceled' END WHERE user_id=r.user_id;
 END IF;
 RETURN true;
END $$;