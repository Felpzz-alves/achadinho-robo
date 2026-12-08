CREATE OR REPLACE FUNCTION public.ensure_product_sub_id(_product_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _owner uuid;
  _name text;
  _current text;
  _base text;
  _candidate text;
  _suffix integer := 1;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('shopee-sub-id:' || auth.uid()::text, 0));

  SELECT user_id, nome, sub_id
    INTO _owner, _name, _current
    FROM public.produtos
   WHERE id = _product_id
     AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado.';
  END IF;

  IF btrim(_current) <> '' THEN
    RETURN _current;
  END IF;

  _base := left(
    regexp_replace(
      translate(
        lower(_name),
        'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
        'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'
      ),
      '[^a-z0-9]', '', 'g'
    ),
    20
  );
  IF _base = '' THEN
    _base := 'produto';
  END IF;

  LOOP
    _candidate := CASE
      WHEN _suffix = 1 THEN _base
      ELSE left(_base, 20 - length(_suffix::text)) || _suffix::text
    END;

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.produtos
       WHERE user_id = _owner AND id <> _product_id AND lower(sub_id) = lower(_candidate)
    ) AND NOT EXISTS (
      SELECT 1 FROM public.campanhas
       WHERE user_id = _owner AND lower(sub_id) = lower(_candidate)
    ) AND NOT EXISTS (
      SELECT 1 FROM public.shopee_vendas
       WHERE user_id = _owner AND lower(sub_id) = lower(_candidate)
    ) AND NOT EXISTS (
      SELECT 1 FROM public.shopee_cliques
       WHERE user_id = _owner AND lower(sub_id) = lower(_candidate)
    );

    _suffix := _suffix + 1;
  END LOOP;

  UPDATE public.produtos
     SET sub_id = _candidate
   WHERE id = _product_id
     AND user_id = _owner
     AND btrim(sub_id) = ''
  RETURNING sub_id INTO _current;

  RETURN _current;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_product_sub_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_product_sub_id(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.ensure_product_sub_id(uuid) IS 'Preenche apenas Sub ID vazio do produto do usuário autenticado, com unicidade case-insensitive entre produtos, campanhas, vendas e cliques Shopee.';