-- No Lovable Cloud o bucket foi criado fora das migrações; numa instalação nova ele precisa existir.
INSERT INTO storage.buckets (id, name, public)
VALUES ('affiliate-media', 'affiliate-media', false)
ON CONFLICT (id) DO NOTHING;
