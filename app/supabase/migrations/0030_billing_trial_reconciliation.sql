ALTER TABLE public.billing_requests ALTER COLUMN created_at SET DEFAULT clock_timestamp();
CREATE INDEX billing_requests_owner_created ON public.billing_requests(user_id,created_at DESC);
CREATE INDEX billing_payments_request ON public.billing_payments(request_id);
CREATE OR REPLACE FUNCTION public.apply_billing_preapproval(_request uuid,_status text,_updated timestamptz,_next timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions; old_created timestamptz;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND OR r.method<>'card' THEN RETURN false; END IF;
 IF r.provider_updated_at IS NOT NULL AND _updated<r.provider_updated_at THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite THEN RETURN false; END IF;
 UPDATE public.billing_requests SET status=_status,provider_updated_at=_updated WHERE id=r.id;
 IF s.billing_request_id IS NOT NULL AND s.billing_request_id<>r.id THEN
  SELECT created_at INTO old_created FROM public.billing_requests WHERE id=s.billing_request_id;
  IF old_created>r.created_at THEN RETURN false; END IF;
 END IF;
 IF _status='authorized' THEN
  UPDATE public.subscriptions SET plan=r.plan,billing_source='mercadopago',billing_request_id=r.id,mp_preapproval_id=r.mp_id,mp_payer_email=r.payer_email,trial_ends_at=r.trial_end,current_period_end=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN greatest(current_period_end,r.trial_end) ELSE current_period_end END,status=CASE WHEN current_period_end>r.trial_end THEN 'active' WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN 'trial' WHEN current_period_end>now() THEN 'active' ELSE 'past_due' END WHERE user_id=r.user_id;
 ELSIF _status IN ('cancelled','canceled','paused') AND s.mp_preapproval_id=r.mp_id THEN
  UPDATE public.subscriptions SET status=CASE WHEN _status='paused' THEN 'past_due' ELSE 'canceled' END WHERE user_id=r.user_id;
 END IF; RETURN true;
END $$;