ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS link_afiliado text NOT NULL DEFAULT '';
COMMENT ON TABLE public.shopee_credentials IS 'Encrypted owner credentials for Shopee affiliate short-link generation only; sales and clicks remain CSV-only.';
GRANT ALL ON public.shopee_credentials TO service_role;
REVOKE ALL ON public.shopee_credentials FROM anon, authenticated;
ALTER TABLE public.shopee_credentials ENABLE ROW LEVEL SECURITY;