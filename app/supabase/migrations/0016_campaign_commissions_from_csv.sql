COMMENT ON TABLE public.shopee_credentials IS 'DEPRECATED: Shopee Open API removed; existing encrypted rows are unused. Shopee data comes only from CSV imports.';
CREATE FUNCTION public.refresh_campaign_csv_metrics() RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
WITH owned_campaigns AS (
  SELECT id,user_id,lower(btrim(sub_id)) AS sub_key,
    CASE WHEN btrim(ativada_em) = '' THEN '-infinity'::timestamptz ELSE ativada_em::timestamptz END AS activated
  FROM public.campanhas WHERE user_id=auth.uid()
), totals AS (
  SELECT c.id AS campanha_id,c.user_id,to_char(s.horario_pedido AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS data,
    sum(s.comissao_liquida) AS comissao,count(DISTINCT s.order_id)::int AS pedidos
  FROM owned_campaigns c JOIN public.shopee_vendas s ON s.user_id=c.user_id
    AND c.sub_key<>'' AND lower(btrim(s.sub_id))=c.sub_key
    AND s.horario_pedido>=c.activated
  WHERE s.status IN ('Pendente','Concluído')
  GROUP BY c.id,c.user_id,to_char(s.horario_pedido AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD')
), days AS (
  SELECT campanha_id,user_id,data FROM totals
  UNION SELECT m.campanha_id,m.user_id,m.data FROM public.campanha_metricas m
    JOIN owned_campaigns c ON c.id=m.campanha_id AND c.user_id=m.user_id
)
INSERT INTO public.campanha_metricas(campanha_id,user_id,data,comissao,pedidos)
SELECT d.campanha_id,d.user_id,d.data,coalesce(t.comissao,0),coalesce(t.pedidos,0)
FROM days d LEFT JOIN totals t USING(campanha_id,user_id,data)
ON CONFLICT(campanha_id,data) DO UPDATE SET comissao=EXCLUDED.comissao,pedidos=EXCLUDED.pedidos;
$$;
REVOKE ALL ON FUNCTION public.refresh_campaign_csv_metrics() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.refresh_campaign_csv_metrics() TO authenticated;