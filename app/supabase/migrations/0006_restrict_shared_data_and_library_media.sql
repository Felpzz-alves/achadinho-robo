CREATE OR REPLACE FUNCTION public.has_active_access(_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subscriptions
    WHERE user_id = _user
      AND (status = 'active' OR (status = 'trial' AND trial_ends_at > now()))
  )
$$;

REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_active_access(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "settings read" ON public.app_settings;
CREATE POLICY "settings read" ON public.app_settings
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_active_access(auth.uid()));

DROP POLICY IF EXISTS "running read" ON public.running_ads;
CREATE POLICY "running read" ON public.running_ads
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_active_access(auth.uid()));

DROP POLICY IF EXISTS "trending read" ON public.trending_videos;
CREATE POLICY "trending read" ON public.trending_videos
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_active_access(auth.uid()));

DROP POLICY IF EXISTS "ranking read" ON public.weekly_ranking;
CREATE POLICY "ranking read" ON public.weekly_ranking
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_active_access(auth.uid()));

DROP POLICY IF EXISTS "library media read" ON storage.objects;
CREATE POLICY "library media read" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'affiliate-media'
  AND EXISTS (
    SELECT 1
    FROM public.audio_library a
    WHERE a.audio_path = objects.name
      AND (
        public.has_role(auth.uid(), 'admin')
        OR (
          a.approved
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = a.user_id AND p.audio_consent
          )
          AND EXISTS (
            SELECT 1 FROM public.subscriptions s
            WHERE s.user_id = auth.uid()
              AND s.plan IN ('Pro', 'Max')
              AND (s.status = 'active' OR (s.status = 'trial' AND s.trial_ends_at > now()))
          )
        )
      )
  )
);