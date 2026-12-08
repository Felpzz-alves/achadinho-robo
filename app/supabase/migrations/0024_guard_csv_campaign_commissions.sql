CREATE FUNCTION public.eligible_shopee_sale_status(_status text) RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public AS $$ SELECT coalesce(_status IN ('Pendente','Concluído'),false) $$;
REVOKE ALL ON FUNCTION public.eligible_shopee_sale_status(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.eligible_shopee_sale_status(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.refresh_campaign_csv_metrics() RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$
WITH owned_campaigns AS (
 SELECT id,user_id,lower(btrim(sub_id)) AS sub_key, CASE WHEN btrim(ativada_em)='' THEN '-infinity'::timestamptz ELSE ativada_em::timestamptz END AS activated FROM public.campanhas WHERE user_id=auth.uid()
), totals AS (
 SELECT c.id AS campanha_id,c.user_id,to_char(s.horario_pedido AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS data,sum(s.comissao_liquida) AS comissao,count(DISTINCT s.order_id)::int AS pedidos
 FROM owned_campaigns c JOIN public.shopee_vendas s ON s.user_id=c.user_id AND c.sub_key<>'' AND lower(btrim(s.sub_id))=c.sub_key AND s.horario_pedido>=c.activated
 WHERE public.eligible_shopee_sale_status(s.status)
 GROUP BY c.id,c.user_id,to_char(s.horario_pedido AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD')
), days AS (
 SELECT campanha_id,user_id,data FROM totals UNION SELECT m.campanha_id,m.user_id,m.data FROM public.campanha_metricas m JOIN owned_campaigns c ON c.id=m.campanha_id AND c.user_id=m.user_id
)
INSERT INTO public.campanha_metricas(campanha_id,user_id,data,comissao,pedidos)
SELECT d.campanha_id,d.user_id,d.data,coalesce(t.comissao,0),coalesce(t.pedidos,0) FROM days d LEFT JOIN totals t USING(campanha_id,user_id,data)
ON CONFLICT(campanha_id,data) DO UPDATE SET comissao=EXCLUDED.comissao,pedidos=EXCLUDED.pedidos;
$$;
CREATE FUNCTION public.derive_csv_campaign_commission() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 SELECT coalesce(sum(s.comissao_liquida),0),count(DISTINCT s.order_id)::int INTO NEW.comissao,NEW.pedidos
 FROM public.campanhas c JOIN public.shopee_vendas s ON s.user_id=c.user_id AND btrim(c.sub_id)<>'' AND lower(btrim(s.sub_id))=lower(btrim(c.sub_id))
 AND s.horario_pedido>=CASE WHEN btrim(c.ativada_em)='' THEN '-infinity'::timestamptz ELSE c.ativada_em::timestamptz END
 WHERE c.id=NEW.campanha_id AND c.user_id=NEW.user_id AND public.eligible_shopee_sale_status(s.status)
 AND s.horario_pedido >= (NEW.data::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
 AND s.horario_pedido < ((NEW.data::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo');
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.derive_csv_campaign_commission() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.derive_csv_campaign_commission() TO authenticated,service_role;
CREATE TRIGGER derive_shopee_csv_commission BEFORE INSERT OR UPDATE ON public.campanha_metricas FOR EACH ROW EXECUTE FUNCTION public.derive_csv_campaign_commission();