CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL DEFAULT '',
  loja text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, loja)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'nome', ''), coalesce(NEW.raw_user_meta_data->>'loja', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL DEFAULT '', link text NOT NULL DEFAULT '', sub_id text NOT NULL DEFAULT '', palavra text NOT NULL DEFAULT '',
  hashtags text NOT NULL DEFAULT '', roteiro text NOT NULL DEFAULT '', etapa text NOT NULL DEFAULT 'Bruto', data text NOT NULL DEFAULT '',
  reel_link text NOT NULL DEFAULT '', aprovado_em text, ordem double precision, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.campanhas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  produto_id text NOT NULL DEFAULT '', produto text NOT NULL DEFAULT '', sub_id text NOT NULL DEFAULT '', link text NOT NULL DEFAULT '',
  objetivo text NOT NULL DEFAULT '', otimizacao text NOT NULL DEFAULT '', orcamento double precision NOT NULL DEFAULT 0,
  plataformas text NOT NULL DEFAULT '', publico text NOT NULL DEFAULT '', cta text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'Pausada',
  inicio text NOT NULL DEFAULT '', campanha_id text NOT NULL DEFAULT '', conjunto_id text NOT NULL DEFAULT '', anuncio_id text NOT NULL DEFAULT '',
  texto text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.referencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  produto text NOT NULL DEFAULT '', anunciante text NOT NULL DEFAULT '', inicio text NOT NULL DEFAULT '', dias integer NOT NULL DEFAULT 0,
  gancho text NOT NULL DEFAULT '', texto text NOT NULL DEFAULT '', cta text NOT NULL DEFAULT '', formato text NOT NULL DEFAULT '',
  oferta text NOT NULL DEFAULT '', observacao text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.postagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  produto_id text NOT NULL DEFAULT '', produto text NOT NULL DEFAULT '', horario text NOT NULL DEFAULT '', reel_link text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.gastos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  data text NOT NULL, sub_id text NOT NULL, valor double precision NOT NULL DEFAULT 0, cliques double precision,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.vendas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  data text NOT NULL, sub_id text NOT NULL, comissao double precision NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.aprendizados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  data text NOT NULL DEFAULT '', campanha text NOT NULL DEFAULT '', criativo text NOT NULL DEFAULT '', hipotese text NOT NULL DEFAULT '',
  alteracao text NOT NULL DEFAULT '', resultado text NOT NULL DEFAULT '', aprendizado text NOT NULL DEFAULT '', status text NOT NULL DEFAULT '',
  proxima text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.textos_anuncio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(),
  titulo text NOT NULL DEFAULT '', texto text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.configuracoes (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  orcamento double precision NOT NULL DEFAULT 34, horarios text[] NOT NULL DEFAULT ARRAY['12:00','18:00','21:00'],
  idade text NOT NULL DEFAULT '18-45', genero text NOT NULL DEFAULT 'Mulheres', legenda_template text,
  updated_at timestamptz NOT NULL DEFAULT now());

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['produtos','campanhas','referencias','postagens','gastos','vendas','aprendizados','textos_anuncio','configuracoes'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "own rows select" ON public.%I FOR SELECT TO authenticated USING (auth.uid() = user_id)', t);
    EXECUTE format('CREATE POLICY "own rows insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('CREATE POLICY "own rows update" ON public.%I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('CREATE POLICY "own rows delete" ON public.%I FOR DELETE TO authenticated USING (auth.uid() = user_id)', t);
    IF t <> 'configuracoes' THEN EXECUTE format('CREATE INDEX ON public.%I (user_id)', t); END IF;
  END LOOP;
END $$;