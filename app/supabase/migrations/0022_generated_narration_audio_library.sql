ALTER TABLE public.audio_library ADD COLUMN IF NOT EXISTS texto text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.has_audio_library_access(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.subscriptions s WHERE s.user_id=_user AND (s.plan IN ('Pro','Max','Studio') OR s.sem_limite) AND (s.status='active' OR (s.status='trial' AND s.trial_ends_at>now()))) $$;
REVOKE ALL ON FUNCTION public.has_audio_library_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_audio_library_access(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.check_audio_library_source() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF split_part(NEW.audio_path,'/',1)<>NEW.user_id::text THEN RAISE EXCEPTION 'O áudio precisa pertencer à conta de origem'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.user_id AND audio_consent) AND NOT (NEW.category='ElevenLabs' AND EXISTS(SELECT 1 FROM public.produtos p WHERE p.id=NEW.product_id AND p.user_id=NEW.user_id AND p.voice_mode='elevenlabs' AND p.audio_path=NEW.audio_path)) THEN RAISE EXCEPTION 'O áudio precisa pertencer a uma pessoa com consentimento ativo'; END IF;
 RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.save_generated_narration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.voice_mode='elevenlabs' AND NEW.audio_path<>'' AND NEW.audio_path IS DISTINCT FROM OLD.audio_path THEN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.audio_path,0));
 INSERT INTO public.audio_library(user_id,product_id,title,category,duration,audio_path,approved,texto)
 SELECT NEW.user_id,NEW.id,COALESCE(NULLIF(btrim(NEW.nome),''),'Narração'),'ElevenLabs',0,NEW.audio_path,true,COALESCE(NEW.roteiro,'') WHERE NOT EXISTS(SELECT 1 FROM public.audio_library WHERE audio_path=NEW.audio_path);
 END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.save_generated_narration() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER generated_narration_library AFTER UPDATE OF audio_path ON public.produtos FOR EACH ROW EXECUTE FUNCTION public.save_generated_narration();
INSERT INTO public.audio_library(user_id,product_id,title,category,duration,audio_path,approved,texto)
SELECT DISTINCT ON (p.audio_path) p.user_id,p.id,COALESCE(NULLIF(btrim(p.nome),''),'Narração'),'ElevenLabs',0,p.audio_path,true,COALESCE(p.roteiro,'') FROM public.produtos p WHERE p.voice_mode='elevenlabs' AND p.audio_path<>'' AND split_part(p.audio_path,'/',1)=p.user_id::text AND NOT EXISTS(SELECT 1 FROM public.audio_library a WHERE a.audio_path=p.audio_path) ORDER BY p.audio_path,p.created_at;
UPDATE public.audio_library a SET texto=p.roteiro FROM public.produtos p WHERE a.product_id=p.id AND a.audio_path=p.audio_path AND p.voice_mode='elevenlabs' AND a.texto='';
ALTER POLICY "audio paid read" ON public.audio_library USING (public.has_role(auth.uid(),'admin') OR (approved AND public.has_audio_library_access(auth.uid()) AND (user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=audio_library.user_id AND p.audio_consent))));
ALTER POLICY "library media read" ON storage.objects USING (bucket_id='affiliate-media' AND EXISTS(SELECT 1 FROM public.audio_library a WHERE a.audio_path=name AND (public.has_role(auth.uid(),'admin') OR (a.approved AND public.has_audio_library_access(auth.uid()) AND (a.user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=a.user_id AND p.audio_consent))))));
CREATE OR REPLACE FUNCTION public.validate_library_audio_reuse() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.voice_mode='biblioteca' AND NEW.audio_path<>'' AND (TG_OP='INSERT' OR NEW.audio_path IS DISTINCT FROM OLD.audio_path OR NEW.voice_mode IS DISTINCT FROM OLD.voice_mode) THEN
 IF NOT public.has_audio_library_access(NEW.user_id) THEN RAISE EXCEPTION 'Disponível a partir do Pro'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audio_library a WHERE a.audio_path=NEW.audio_path AND a.approved AND (a.user_id=NEW.user_id OR EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=a.user_id AND p.audio_consent))) THEN RAISE EXCEPTION 'Áudio indisponível para esta conta'; END IF;
 END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.validate_library_audio_reuse() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER library_audio_reuse_guard BEFORE INSERT OR UPDATE OF audio_path,voice_mode ON public.produtos FOR EACH ROW EXECUTE FUNCTION public.validate_library_audio_reuse();