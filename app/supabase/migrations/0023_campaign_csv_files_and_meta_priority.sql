CREATE TABLE public.csv_imports (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, nome text NOT NULL, tipo text NOT NULL CHECK(tipo IN ('sales','clicks','meta')), fingerprint text NOT NULL, periodo_inicio text NOT NULL, periodo_fim text NOT NULL, linhas int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,tipo,fingerprint), UNIQUE(id,user_id));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.csv_imports TO authenticated;
GRANT ALL ON public.csv_imports TO service_role;
ALTER TABLE public.csv_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own csv imports" ON public.csv_imports FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
ALTER TABLE public.campanha_metricas ADD COLUMN fonte text NOT NULL DEFAULT 'api' CHECK(fonte IN ('api','csv'));
ALTER TABLE public.campanha_metricas ADD COLUMN csv_import_id uuid;
ALTER TABLE public.shopee_vendas ADD COLUMN csv_import_id uuid;
ALTER TABLE public.shopee_cliques ADD COLUMN csv_import_id uuid;
ALTER TABLE public.campanha_metricas ADD CONSTRAINT metric_csv_owner FOREIGN KEY(csv_import_id,user_id) REFERENCES public.csv_imports(id,user_id);
ALTER TABLE public.shopee_vendas ADD CONSTRAINT sales_csv_owner FOREIGN KEY(csv_import_id,user_id) REFERENCES public.csv_imports(id,user_id);
ALTER TABLE public.shopee_cliques ADD CONSTRAINT clicks_csv_owner FOREIGN KEY(csv_import_id,user_id) REFERENCES public.csv_imports(id,user_id);
CREATE INDEX ON public.campanha_metricas(csv_import_id);
CREATE INDEX ON public.shopee_vendas(csv_import_id);
CREATE INDEX ON public.shopee_cliques(csv_import_id);
CREATE FUNCTION public.campaign_csv_name(_name text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT lower(regexp_replace(regexp_replace(btrim(_name),'^ca\s*\|\s*','','i'),'\s+',' ','g')) $$;
CREATE FUNCTION public.preserve_csv_metrics() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF OLD.fonte='csv' AND NEW.fonte='api' THEN RETURN NULL; END IF; RETURN NEW; END $$;
CREATE TRIGGER preserve_meta_csv_metrics BEFORE UPDATE ON public.campanha_metricas FOR EACH ROW EXECUTE FUNCTION public.preserve_csv_metrics();
CREATE FUNCTION public.import_campaign_csv(_nome text,_tipo text,_fingerprint text,_inicio text,_fim text,_rows jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE owner uuid:=auth.uid(); file_id uuid; campaign_id uuid; r record; n int;
BEGIN
 IF owner IS NULL OR _tipo NOT IN ('sales','clicks','meta') OR char_length(_nome) NOT BETWEEN 1 AND 250 OR _fingerprint !~ '^[a-f0-9]{64}$' OR _inicio !~ '^\d{4}-\d{2}-\d{2}$' OR _fim !~ '^\d{4}-\d{2}-\d{2}$' OR _inicio>_fim OR jsonb_typeof(_rows)<>'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 100000 THEN RAISE EXCEPTION 'Arquivo inválido'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':csv',0));
 INSERT INTO public.csv_imports(user_id,nome,tipo,fingerprint,periodo_inicio,periodo_fim,linhas) VALUES(owner,_nome,_tipo,_fingerprint,_inicio,_fim,jsonb_array_length(_rows)) ON CONFLICT(user_id,tipo,fingerprint) DO UPDATE SET nome=EXCLUDED.nome,periodo_inicio=EXCLUDED.periodo_inicio,periodo_fim=EXCLUDED.periodo_fim,linhas=EXCLUDED.linhas,created_at=now() RETURNING id INTO file_id;
 IF _tipo='meta' THEN
  FOR r IN SELECT * FROM jsonb_to_recordset(_rows) AS x(nome text,data text,gasto numeric,impressoes int,alcance int,frequencia numeric,cliques int,cliques_link int) LOOP
   IF btrim(coalesce(r.nome,''))='' OR char_length(r.nome)>250 OR r.data !~ '^\d{4}-\d{2}-\d{2}$' OR r.gasto<0 OR r.impressoes<0 OR r.alcance<0 OR r.frequencia<0 OR r.cliques<0 OR r.cliques_link<0 THEN RAISE EXCEPTION 'Linha Meta inválida'; END IF;
   SELECT c.id INTO campaign_id FROM public.campanhas c WHERE c.user_id=owner AND public.campaign_csv_name(c.nome)=public.campaign_csv_name(r.nome) ORDER BY (c.platform_campaign_id<>'') DESC,c.created_at,c.id LIMIT 1;
   IF campaign_id IS NULL THEN INSERT INTO public.campanhas(user_id,nome,status,sub_id_origem) VALUES(owner,btrim(r.nome),'pausada','') RETURNING id INTO campaign_id; END IF;
   INSERT INTO public.campanha_metricas(campanha_id,user_id,data,gasto,impressoes,alcance,frequencia,cliques,cliques_link,fonte,csv_import_id) VALUES(campaign_id,owner,r.data,r.gasto,r.impressoes,r.alcance,r.frequencia,r.cliques,r.cliques_link,'csv',file_id)
   ON CONFLICT(campanha_id,data) DO UPDATE SET gasto=EXCLUDED.gasto,impressoes=EXCLUDED.impressoes,alcance=EXCLUDED.alcance,frequencia=EXCLUDED.frequencia,cliques=EXCLUDED.cliques,cliques_link=EXCLUDED.cliques_link,fonte='csv',csv_import_id=file_id;
  END LOOP;
 ELSIF _tipo='sales' THEN
  INSERT INTO public.shopee_vendas(user_id,order_id,item_id,status,horario_pedido,horario_clique,produto,loja,categoria,preco,quantidade,valor_compra,comissao_liquida,tipo,canal,sub_id,csv_import_id)
  SELECT DISTINCT ON (x.order_id,x.item_id) owner,x.order_id,x.item_id,x.status,x.horario_pedido,x.horario_clique,x.produto,x.loja,x.categoria,x.preco,x.quantidade,x.valor_compra,x.comissao_liquida,x.tipo,x.canal,x.sub_id,file_id
  FROM jsonb_to_recordset(_rows) AS x(order_id text,item_id text,status text,horario_pedido timestamptz,horario_clique timestamptz,produto text,loja text,categoria text,preco numeric,quantidade int,valor_compra numeric,comissao_liquida numeric,tipo text,canal text,sub_id text)
  ON CONFLICT(user_id,order_id,item_id) DO UPDATE SET status=EXCLUDED.status,horario_pedido=EXCLUDED.horario_pedido,horario_clique=EXCLUDED.horario_clique,produto=EXCLUDED.produto,loja=EXCLUDED.loja,categoria=EXCLUDED.categoria,preco=EXCLUDED.preco,quantidade=EXCLUDED.quantidade,valor_compra=EXCLUDED.valor_compra,comissao_liquida=EXCLUDED.comissao_liquida,tipo=EXCLUDED.tipo,canal=EXCLUDED.canal,sub_id=EXCLUDED.sub_id,csv_import_id=file_id;
 ELSE
  INSERT INTO public.shopee_cliques(user_id,click_id,horario,sub_id,canal,csv_import_id) SELECT DISTINCT ON(x.click_id) owner,x.click_id,x.horario,x.sub_id,x.canal,file_id FROM jsonb_to_recordset(_rows) AS x(click_id text,horario timestamptz,sub_id text,canal text)
  ON CONFLICT(user_id,click_id) DO UPDATE SET horario=EXCLUDED.horario,sub_id=EXCLUDED.sub_id,canal=EXCLUDED.canal,csv_import_id=file_id;
 END IF;
 IF _tipo IN ('sales','meta') THEN PERFORM public.refresh_campaign_csv_metrics(); END IF;
 RETURN jsonb_build_object('id',file_id,'count',jsonb_array_length(_rows));
END $$;
REVOKE ALL ON FUNCTION public.import_campaign_csv(text,text,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_campaign_csv(text,text,text,text,text,jsonb) TO authenticated;
CREATE FUNCTION public.remove_campaign_csv_file(_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE owner uuid:=auth.uid(); BEGIN
 IF owner IS NULL OR NOT EXISTS(SELECT 1 FROM public.csv_imports WHERE id=_id AND user_id=owner) THEN RAISE EXCEPTION 'Arquivo indisponível'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text||':csv',0));
 DELETE FROM public.campanha_metricas WHERE user_id=owner AND csv_import_id=_id;
 DELETE FROM public.shopee_vendas WHERE user_id=owner AND csv_import_id=_id;
 DELETE FROM public.shopee_cliques WHERE user_id=owner AND csv_import_id=_id;
 DELETE FROM public.csv_imports WHERE user_id=owner AND id=_id;
 PERFORM public.refresh_campaign_csv_metrics();
 RETURN true; END $$;
REVOKE ALL ON FUNCTION public.remove_campaign_csv_file(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.remove_campaign_csv_file(uuid) TO authenticated;