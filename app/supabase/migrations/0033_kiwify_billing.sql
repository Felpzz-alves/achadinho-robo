-- Cobrança pela Kiwify: a compra (ou renovação) chega pelo webhook e libera o plano pelo e-mail do comprador.
-- Quem compra antes de criar a conta fica em kiwify_access e recebe o plano ao se cadastrar com o mesmo e-mail.

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS kiwify_subscription_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS kiwify_email text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.kiwify_access (
  email text PRIMARY KEY CHECK (email = lower(email) AND email <> ''),
  plan text NOT NULL CHECK (plan IN ('Básico','Pro','Max','Studio')),
  status text NOT NULL CHECK (status IN ('trial','active','past_due','canceled')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  subscription_id text NOT NULL DEFAULT '',
  order_id text NOT NULL DEFAULT '',
  event_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.kiwify_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kiwify_access FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.kiwify_access TO service_role;

CREATE TABLE IF NOT EXISTS public.kiwify_events (
  dedupe_key text PRIMARY KEY,
  event text NOT NULL DEFAULT '',
  order_id text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  plan text NOT NULL DEFAULT '',
  result text NOT NULL DEFAULT 'received',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.kiwify_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kiwify_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.kiwify_events TO service_role;

-- Copia o estado da Kiwify para a assinatura da conta com esse e-mail (se a conta já existir).
CREATE OR REPLACE FUNCTION public.sync_kiwify_subscription(_email text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE k public.kiwify_access; uid uuid;
BEGIN
  SELECT * INTO k FROM public.kiwify_access WHERE email = lower(_email);
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT id INTO uid FROM auth.users WHERE lower(email) = k.email ORDER BY created_at LIMIT 1;
  IF uid IS NULL THEN RETURN NULL; END IF;
  UPDATE public.subscriptions SET
    plan = k.plan,
    status = k.status,
    trial_ends_at = coalesce(k.trial_ends_at, trial_ends_at),
    current_period_end = k.current_period_end,
    billing_source = 'kiwify',
    kiwify_subscription_id = k.subscription_id,
    kiwify_email = k.email
  WHERE user_id = uid AND NOT sem_limite;
  RETURN uid;
END $$;
REVOKE ALL ON FUNCTION public.sync_kiwify_subscription(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_kiwify_subscription(text) TO service_role;

-- Aplica um evento verificado da Kiwify. Eventos mais antigos que o último aplicado são ignorados
-- (a Kiwify pode reenviar ou entregar fora de ordem).
CREATE OR REPLACE FUNCTION public.apply_kiwify_access(
  _email text, _plan text, _status text, _trial_ends_at timestamptz, _period_end timestamptz,
  _subscription_id text, _order_id text, _event_at timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prev public.kiwify_access; e text := lower(trim(_email));
BEGIN
  IF e = '' OR _plan NOT IN ('Básico','Pro','Max','Studio') OR _status NOT IN ('trial','active','past_due','canceled') THEN
    RAISE EXCEPTION 'Evento da Kiwify inválido';
  END IF;
  SELECT * INTO prev FROM public.kiwify_access WHERE email = e FOR UPDATE;
  IF FOUND AND _event_at < prev.event_at THEN
    RETURN public.sync_kiwify_subscription(e);
  END IF;
  INSERT INTO public.kiwify_access AS a (email, plan, status, trial_ends_at, current_period_end, subscription_id, order_id, event_at, updated_at)
  VALUES (e, _plan, _status, _trial_ends_at, _period_end, coalesce(_subscription_id, ''), coalesce(_order_id, ''), _event_at, now())
  ON CONFLICT (email) DO UPDATE SET
    plan = excluded.plan, status = excluded.status, trial_ends_at = excluded.trial_ends_at,
    current_period_end = excluded.current_period_end, subscription_id = excluded.subscription_id,
    order_id = excluded.order_id, event_at = excluded.event_at, updated_at = now();
  RETURN public.sync_kiwify_subscription(e);
END $$;
REVOKE ALL ON FUNCTION public.apply_kiwify_access(text, text, text, timestamptz, timestamptz, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_kiwify_access(text, text, text, timestamptz, timestamptz, text, text, timestamptz) TO service_role;

-- Quem comprou antes de criar a conta recebe o plano no cadastro. O nome "zz_" faz este gatilho
-- rodar depois do on_auth_user_created, que cria a linha em subscriptions.
CREATE OR REPLACE FUNCTION public.apply_kiwify_on_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email IS NOT NULL THEN PERFORM public.sync_kiwify_subscription(NEW.email); END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.apply_kiwify_on_signup() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zz_apply_kiwify_access ON auth.users;
CREATE TRIGGER zz_apply_kiwify_access AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.apply_kiwify_on_signup();

-- Acesso: planos da Kiwify valem até o fim do período pago, como os do Mercado Pago.
CREATE OR REPLACE FUNCTION public.has_active_access(_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions WHERE user_id = _user AND (
      sem_limite
      OR (status IN ('trial','trialing') AND trial_ends_at > now())
      OR (status = 'active' AND (billing_source NOT IN ('mercadopago','kiwify') OR current_period_end > now()))
      OR (status IN ('past_due','canceled') AND current_period_end > now())
    )
  )
$$;
REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_active_access(uuid) TO authenticated, service_role;
