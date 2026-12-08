ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS billing_request_id uuid REFERENCES public.billing_requests(id);
REVOKE ALL ON public.billing_requests,public.billing_payments FROM anon;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.billing_requests,public.billing_payments FROM authenticated;
CREATE OR REPLACE FUNCTION public.apply_billing_payment(_request uuid,_payment text,_status text,_amount numeric) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions; previous public.billing_payments; new_end timestamptz; old_created timestamptz;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite OR _amount<>r.amount THEN RETURN false; END IF;
 IF s.billing_request_id IS NOT NULL AND s.billing_request_id<>r.id THEN
  SELECT created_at INTO old_created FROM public.billing_requests WHERE id=s.billing_request_id;
  IF old_created>r.created_at THEN RETURN false; END IF;
 END IF;
 SELECT * INTO previous FROM public.billing_payments WHERE payment_id=_payment FOR UPDATE;
 IF FOUND AND previous.request_id<>r.id THEN RETURN false; END IF;
 IF _status='approved' THEN
  IF FOUND THEN RETURN false; END IF;
  new_end := greatest(coalesce(s.current_period_end,now()),now()) + make_interval(months=>r.months);
  INSERT INTO public.billing_payments(payment_id,user_id,request_id,status,amount,period_end) VALUES(_payment,r.user_id,r.id,'approved',_amount,new_end);
  UPDATE public.subscriptions SET plan=r.plan,status=CASE WHEN s.status='canceled' AND r.method='card' AND s.mp_preapproval_id=r.mp_id THEN 'canceled' ELSE 'active' END,current_period_end=new_end,billing_source='mercadopago',billing_request_id=r.id,mp_payer_email=r.payer_email,mp_preapproval_id=CASE WHEN r.method='card' THEN r.mp_id ELSE NULL END WHERE user_id=r.user_id;
  UPDATE public.billing_requests SET status=CASE WHEN r.method='card' AND s.status='canceled' AND s.mp_preapproval_id=r.mp_id THEN 'cancelled' WHEN r.method='card' THEN 'authorized' ELSE 'approved' END WHERE id=r.id;
  RETURN true;
 ELSIF _status IN ('refunded','charged_back') AND previous.status='approved' THEN
  UPDATE public.billing_payments SET status=_status WHERE payment_id=_payment;
  IF s.current_period_end=previous.period_end AND s.billing_source='mercadopago' THEN UPDATE public.subscriptions SET status='canceled',current_period_end=now() WHERE user_id=r.user_id; END IF;
  RETURN true;
 ELSIF _status='rejected' AND r.method='card' AND s.mp_preapproval_id=r.mp_id AND s.status<>'canceled' THEN
  UPDATE public.subscriptions SET status='past_due' WHERE user_id=r.user_id; RETURN true;
 END IF; RETURN false;
END $$;
CREATE OR REPLACE FUNCTION public.apply_billing_preapproval(_request uuid,_status text,_updated timestamptz,_next timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions; old_created timestamptz;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND OR r.method<>'card' THEN RETURN false; END IF;
 IF r.provider_updated_at IS NOT NULL AND _updated<=r.provider_updated_at THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite THEN RETURN false; END IF;
 UPDATE public.billing_requests SET status=_status,provider_updated_at=_updated WHERE id=r.id;
 IF s.billing_request_id IS NOT NULL AND s.billing_request_id<>r.id THEN
  SELECT created_at INTO old_created FROM public.billing_requests WHERE id=s.billing_request_id;
  IF old_created>r.created_at THEN RETURN false; END IF;
 END IF;
 IF _status='authorized' THEN
  UPDATE public.subscriptions SET plan=r.plan,billing_source='mercadopago',billing_request_id=r.id,mp_preapproval_id=r.mp_id,mp_payer_email=r.payer_email,trial_ends_at=r.trial_end,current_period_end=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN greatest(current_period_end,r.trial_end) ELSE current_period_end END,status=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN 'trial' WHEN current_period_end>now() THEN 'active' ELSE 'past_due' END WHERE user_id=r.user_id;
 ELSIF _status IN ('cancelled','canceled','paused') AND s.mp_preapproval_id=r.mp_id THEN
  UPDATE public.subscriptions SET status=CASE WHEN _status='paused' THEN 'past_due' ELSE 'canceled' END WHERE user_id=r.user_id;
 END IF; RETURN true;
END $$;