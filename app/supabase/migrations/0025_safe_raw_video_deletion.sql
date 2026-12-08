CREATE OR REPLACE FUNCTION public.check_audio_library_source() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND auth.role()='service_role' AND OLD.product_id IS NOT NULL AND NEW.product_id IS NULL AND (to_jsonb(NEW)-'product_id')=(to_jsonb(OLD)-'product_id') THEN RETURN NEW; END IF;
 IF split_part(NEW.audio_path,'/',1)<>NEW.user_id::text THEN RAISE EXCEPTION 'O áudio precisa pertencer à conta de origem'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.user_id AND audio_consent) AND NOT (NEW.category='ElevenLabs' AND EXISTS(SELECT 1 FROM public.produtos p WHERE p.id=NEW.product_id AND p.user_id=NEW.user_id AND p.voice_mode='elevenlabs' AND p.audio_path=NEW.audio_path)) THEN RAISE EXCEPTION 'O áudio precisa pertencer a uma pessoa com consentimento ativo'; END IF;
 RETURN NEW; END $$;
CREATE FUNCTION public.reserve_raw_video_deletion(_owner uuid,_ids uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE result jsonb; found_count int;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR cardinality(_ids) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 PERFORM id FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids) ORDER BY id FOR UPDATE;
 SELECT count(*) INTO found_count FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids);
 IF found_count<>cardinality(_ids) THEN RAISE EXCEPTION 'Vídeo não encontrado na sua conta'; END IF;
 PERFORM id FROM public.edit_jobs WHERE user_id=_owner AND product_id=ANY(_ids) ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.edit_jobs WHERE user_id=_owner AND product_id=ANY(_ids) AND status='processing') THEN RAISE EXCEPTION 'Vídeo em processamento. Aguarde a edição terminar.'; END IF;
 IF EXISTS(SELECT 1 FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids) AND (raw_path='' OR etapa IN ('Aprovado','Postado') OR pipeline IN ('Aprovado','Agendado','Postado','Prévia final') OR final_path<>'' OR zernio_post_id<>'')) THEN RAISE EXCEPTION 'Exclua apenas vídeos brutos ou na fila de edição'; END IF;
 SELECT jsonb_agg(jsonb_build_object('id',id,'raw_path',raw_path,'preview_path',preview_path,'final_path',final_path)) INTO result FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids);
 DELETE FROM public.edit_jobs WHERE user_id=_owner AND product_id=ANY(_ids);
 UPDATE public.produtos SET pipeline='Excluindo' WHERE user_id=_owner AND id=ANY(_ids);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.reserve_raw_video_deletion(uuid,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_raw_video_deletion(uuid,uuid[]) TO service_role;
CREATE FUNCTION public.finish_raw_video_deletion(_owner uuid,_ids uuid[]) RETURNS int LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE removed int;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF EXISTS(SELECT 1 FROM public.edit_jobs WHERE user_id=_owner AND product_id=ANY(_ids) AND status='processing') THEN RAISE EXCEPTION 'Vídeo em processamento. Aguarde a edição terminar.'; END IF;
 IF EXISTS(SELECT 1 FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids) AND pipeline<>'Excluindo') THEN RAISE EXCEPTION 'Exclusão não preparada'; END IF;
 UPDATE public.audio_library SET product_id=NULL WHERE user_id=_owner AND product_id IN (SELECT id FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids) AND pipeline='Excluindo');
 DELETE FROM public.edit_jobs WHERE user_id=_owner AND product_id=ANY(_ids);
 DELETE FROM public.produtos WHERE user_id=_owner AND id=ANY(_ids) AND pipeline='Excluindo';
 GET DIAGNOSTICS removed=ROW_COUNT; RETURN removed;
END $$;
REVOKE ALL ON FUNCTION public.finish_raw_video_deletion(uuid,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_raw_video_deletion(uuid,uuid[]) TO service_role;
CREATE FUNCTION public.guard_deleting_product_job() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 PERFORM id FROM public.produtos WHERE id=NEW.product_id AND user_id=NEW.user_id AND pipeline<>'Excluindo' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Vídeo indisponível para edição'; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_deleting_product_job() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.guard_deleting_product_job() TO authenticated,service_role;
CREATE TRIGGER guard_deleting_product_job BEFORE INSERT OR UPDATE ON public.edit_jobs FOR EACH ROW EXECUTE FUNCTION public.guard_deleting_product_job();