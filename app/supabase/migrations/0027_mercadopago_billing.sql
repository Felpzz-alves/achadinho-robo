ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS current_period_end timestamptz, ADD COLUMN IF NOT EXISTS mp_preapproval_id text, ADD COLUMN IF NOT EXISTS mp_payer_email text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS billing_source text NOT NULL DEFAULT '';
CREATE TABLE public.billing_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), plan text NOT NULL CHECK(plan IN ('Básico','Pro','Max','Studio')), period text NOT NULL CHECK(period IN ('Mensal','Anual')), method text NOT NULL CHECK(method IN ('card','pix')), amount numeric(12,2) NOT NULL CHECK(amount>0), months integer NOT NULL CHECK(months IN (1,12)), payer_email text NOT NULL, status text NOT NULL DEFAULT 'creating', attempt integer NOT NULL DEFAULT 1, mp_id text UNIQUE, init_point text NOT NULL DEFAULT '', qr_code text NOT NULL DEFAULT '', qr_base64 text NOT NULL DEFAULT '', expires_at timestamptz, trial_end timestamptz NOT NULL DEFAULT now()+interval '3 days', provider_updated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.billing_requests TO authenticated; GRANT ALL ON public.billing_requests TO service_role;
ALTER TABLE public.billing_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner billing reads" ON public.billing_requests FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE TABLE public.billing_payments (payment_id text PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id), request_id uuid NOT NULL REFERENCES public.billing_requests(id), status text NOT NULL, amount numeric(12,2) NOT NULL, period_end timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.billing_payments TO authenticated; GRANT ALL ON public.billing_payments TO service_role;
ALTER TABLE public.billing_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner payment reads" ON public.billing_payments FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.reserve_billing_request(_user uuid,_plan text,_period text,_method text,_amount numeric,_months integer,_email text) RETURNS public.billing_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.subscriptions; r public.billing_requests;
BEGIN
 SELECT * INTO s FROM public.subscriptions WHERE user_id=_user FOR UPDATE;
 IF NOT FOUND OR s.sem_limite THEN RAISE EXCEPTION 'Esta conta não pode ser cobrada.'; END IF;
 IF s.mp_preapproval_id IS NOT NULL AND s.status IN ('active','trial','past_due') THEN RAISE EXCEPTION 'Cancele sua assinatura atual antes de iniciar outra cobrança.'; END IF;
 SELECT * INTO r FROM public.billing_requests WHERE user_id=_user AND status IN ('creating','pending') ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
  IF r.plan<>_plan OR r.period<>_period OR r.method<>_method OR r.payer_email<>_email THEN RAISE EXCEPTION 'Existe um pagamento pendente. Abra ou cancele esse pagamento antes de escolher outro.'; END IF;
  RETURN r;
 END IF;
 INSERT INTO public.billing_requests(user_id,plan,period,method,amount,months,payer_email) VALUES(_user,_plan,_period,_method,_amount,_months,_email) RETURNING * INTO r;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.reserve_billing_request(uuid,text,text,text,numeric,integer,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.reserve_billing_request(uuid,text,text,text,numeric,integer,text) TO service_role;
CREATE OR REPLACE FUNCTION public.apply_billing_payment(_request uuid,_payment text,_status text,_amount numeric) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions; previous public.billing_payments; new_end timestamptz;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite OR _amount<>r.amount THEN RETURN false; END IF;
 SELECT * INTO previous FROM public.billing_payments WHERE payment_id=_payment FOR UPDATE;
 IF FOUND AND previous.request_id<>r.id THEN RETURN false; END IF;
 IF _status='approved' THEN
  IF FOUND THEN RETURN false; END IF;
  new_end := greatest(coalesce(s.current_period_end,now()),now()) + make_interval(months=>r.months);
  INSERT INTO public.billing_payments(payment_id,user_id,request_id,status,amount,period_end) VALUES(_payment,r.user_id,r.id,'approved',_amount,new_end);
  UPDATE public.subscriptions SET plan=r.plan,status=CASE WHEN s.status='canceled' AND r.method='card' AND s.mp_preapproval_id=r.mp_id THEN 'canceled' ELSE 'active' END,current_period_end=new_end,billing_source='mercadopago',mp_payer_email=r.payer_email,mp_preapproval_id=CASE WHEN r.method='card' THEN r.mp_id ELSE NULL END WHERE user_id=r.user_id;
  UPDATE public.billing_requests SET status=CASE WHEN r.method='card' THEN 'authorized' ELSE 'approved' END WHERE id=r.id;
  RETURN true;
 ELSIF _status IN ('refunded','charged_back') AND previous.status='approved' THEN
  UPDATE public.billing_payments SET status=_status WHERE payment_id=_payment;
  IF s.current_period_end=previous.period_end AND s.billing_source='mercadopago' THEN UPDATE public.subscriptions SET status='canceled',current_period_end=now() WHERE user_id=r.user_id; END IF;
  RETURN true;
 ELSIF _status='rejected' AND r.method='card' AND s.mp_preapproval_id=r.mp_id AND s.status<>'canceled' THEN
  UPDATE public.subscriptions SET status='past_due' WHERE user_id=r.user_id; RETURN true;
 END IF;
 RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.apply_billing_payment(uuid,text,text,numeric) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.apply_billing_payment(uuid,text,text,numeric) TO service_role;
CREATE OR REPLACE FUNCTION public.apply_billing_preapproval(_request uuid,_status text,_updated timestamptz,_next timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.billing_requests; s public.subscriptions;
BEGIN
 SELECT * INTO r FROM public.billing_requests WHERE id=_request FOR UPDATE; IF NOT FOUND OR r.method<>'card' THEN RETURN false; END IF;
 IF r.provider_updated_at IS NOT NULL AND _updated<=r.provider_updated_at THEN RETURN false; END IF;
 SELECT * INTO s FROM public.subscriptions WHERE user_id=r.user_id FOR UPDATE; IF NOT FOUND OR s.sem_limite THEN RETURN false; END IF;
 IF s.mp_preapproval_id IS NOT NULL AND s.mp_preapproval_id<>r.mp_id THEN RETURN false; END IF;
 UPDATE public.billing_requests SET status=_status,provider_updated_at=_updated WHERE id=r.id;
 IF _status='authorized' THEN
  UPDATE public.subscriptions SET plan=r.plan,billing_source='mercadopago',mp_preapproval_id=r.mp_id,mp_payer_email=r.payer_email,trial_ends_at=r.trial_end,status=CASE WHEN r.trial_end>now() AND NOT EXISTS(SELECT 1 FROM public.billing_payments WHERE request_id=r.id AND status='approved') THEN 'trial' WHEN current_period_end>now() THEN 'active' ELSE 'past_due' END WHERE user_id=r.user_id;
 ELSIF _status IN ('cancelled','canceled','paused') AND s.mp_preapproval_id=r.mp_id THEN
  UPDATE public.subscriptions SET status=CASE WHEN _status='paused' THEN 'past_due' ELSE 'canceled' END WHERE user_id=r.user_id;
 END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_billing_preapproval(uuid,text,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.apply_billing_preapproval(uuid,text,timestamptz,timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.has_active_access(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.subscriptions WHERE user_id=_user AND (sem_limite OR (status IN ('trial','trialing') AND trial_ends_at>now()) OR (status='active' AND (billing_source<>'mercadopago' OR current_period_end>now())) OR (status IN ('past_due','canceled') AND current_period_end>now()))); $$;
CREATE OR REPLACE FUNCTION public.validate_video_upload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sub public.subscriptions; lim integer; current_month text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'); current_week text := to_char(now() AT TIME ZONE 'America/Sao_Paulo','IYYY-IW');
BEGIN
IF NEW.raw_path<>'' AND (TG_OP='INSERT' OR NEW.raw_path IS DISTINCT FROM OLD.raw_path) THEN
 SELECT * INTO sub FROM public.subscriptions WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND OR NOT public.has_active_access(NEW.user_id) THEN RAISE EXCEPTION 'Seu período de acesso terminou. Escolha um plano.'; END IF;
 IF sub.usage_month<>current_month THEN sub.videos_used_this_month:=0; END IF;
 IF sub.usage_week<>current_week THEN sub.videos_used_this_week:=0; END IF;
 lim := CASE sub.plan WHEN 'Básico' THEN 10 WHEN 'Pro' THEN 20 WHEN 'Max' THEN 100 WHEN 'Studio' THEN 150 ELSE 10 END;
 IF NOT sub.sem_limite AND sub.videos_used_this_week>=lim THEN RAISE EXCEPTION 'Limite semanal de vídeos atingido (% por semana)', lim; END IF;
 UPDATE public.subscriptions SET videos_used_this_month=sub.videos_used_this_month+1,usage_month=current_month,videos_used_this_week=sub.videos_used_this_week+1,usage_week=current_week WHERE user_id=NEW.user_id;
END IF; RETURN NEW; END $$;