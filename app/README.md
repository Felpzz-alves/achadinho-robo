# Central de Achadinhos — app para vender pela Kiwify

O mesmo app que estava no Lovable (todas as abas: produtos e edição, postagem, campanhas, resultados,
investigador, indicações), agora no seu próprio servidor. Quem compra na Kiwify tem o plano liberado
sozinho; cancelamento, atraso, reembolso e chargeback também são tratados sozinhos.

```
Cliente compra na Kiwify ──webhook──▶ App (Railway) ──▶ Banco/login/arquivos (Supabase)
                                          ▲
                         Robô de edição (Railway, pasta robo/) — edita, dubla, posta e cuida das campanhas
```

## Passo a passo para começar a vender

Tudo abaixo é feito uma vez. Os valores sugeridos são os planos aprovados:
Básico R$ 79, Pro R$ 147, Max R$ 247 e Studio R$ 297 (semestral 10% off, anual 20% off).

### 1. Supabase (banco, login e arquivos)
1. Crie uma conta em https://supabase.com e um projeto novo (região São Paulo).
   O plano grátis serve para começar; o limite de upload dele é 50 MB por arquivo. Para vídeos maiores, use o Pro (US$ 25/mês).
2. No seu computador, dentro desta pasta `app`:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase db push
   ```
   Isso cria todas as tabelas, regras de acesso e o bucket de vídeos.
3. Em **Authentication → URL Configuration**, coloque em *Site URL* o endereço do app (passo 2) e
   adicione `https://SEU-APP/reset-password` em *Redirect URLs*.
4. Em **Authentication → SMTP Settings**, ligue um SMTP próprio (por exemplo Resend, grátis até 3.000 e-mails/mês).
   Sem isso o Supabase manda poucos e-mails por hora, e os convites de quem compra podem não chegar.
5. Em **Project Settings → API**, copie a URL, a *publishable key* e a *secret key*.

### 2. Railway (o site)
1. Crie um serviço novo a partir deste repositório, com *Root Directory* = `app`. Ele usa o `Dockerfile` daqui.
2. Em **Variables**, preencha tudo de `.env.example` (as do Supabase, `SITE_URL`, `WORKER_SECRET`,
   `USER_CREDENTIAL_ENCRYPTION_SECRET`, `ANTHROPIC_API_KEY`, `ZERNIO_API_KEY`).
   Para gerar senhas longas: `openssl rand -hex 32`.
3. Em **Settings → Networking**, gere um domínio (ou ligue o seu) e use ele no `SITE_URL` e no Supabase.

### 3. Robô de edição
O robô da raiz deste repositório continua igual. No serviço do robô no Railway, troque
`APP_URL` para o endereço novo do app e use o mesmo `WORKER_SECRET`.

### 4. Kiwify
1. Crie um produto do tipo **assinatura** para cada plano (Básico, Pro, Max, Studio), com 3 dias de teste se quiser,
   e as ofertas Mensal, Semestral e Anual. Coloque o nome do plano no nome do produto ou da oferta (ex.: "Pro Anual").
2. Em **Apps → Webhooks**, crie um webhook com a URL `https://SEU-APP/api/public/kiwify-webhook`,
   marque os produtos e os eventos: compra aprovada, compra reembolsada, chargeback, assinatura renovada,
   assinatura atrasada, assinatura cancelada e teste iniciado/cancelado. Copie o **token** do webhook.
3. No Railway, preencha:
   - `KIWIFY_WEBHOOK_TOKEN` = o token copiado
   - `KIWIFY_LINKS` = os links de checkout, assim:
     `Básico|Mensal=https://pay.kiwify.com.br/aaa,Pro|Mensal=https://pay.kiwify.com.br/bbb,...`
4. Na página de obrigado da Kiwify, coloque o link do app (`https://SEU-APP/login`) com o aviso:
   "Crie sua conta com o mesmo e-mail da compra" (quem ainda não tem conta também recebe um convite por e-mail).

### 5. Sua conta de dono
Crie sua conta no app e, no SQL Editor do Supabase, rode (troque o e-mail):
```sql
update subscriptions set sem_limite = true
where user_id = (select id from auth.users where email = 'seu@email.com');
insert into user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'seu@email.com' on conflict do nothing;
```
Se quiser que a sua chave ElevenLabs seja a "voz incluída" do Max e do Studio, conecte a chave na sua conta
e coloque o seu ID de usuário em `VOZ_INCLUIDA_USER_ID`.

## Como a liberação funciona
| Evento na Kiwify | O que acontece no app |
| --- | --- |
| Compra aprovada / renovada | Plano ativo até a próxima cobrança + 1 dia |
| Teste iniciado | Teste até a data da 1ª cobrança |
| Assinatura atrasada | Usa até o fim do período pago, depois bloqueia |
| Assinatura cancelada | Usa até o fim do período pago |
| Reembolso, chargeback, teste cancelado | Bloqueia na hora |

Cada aviso é conferido pela assinatura da Kiwify (aviso falso é recusado), registrado em `kiwify_events`
e aplicado uma vez só. O plano é reconhecido pelo nome do produto/oferta; para amarrar por ID, use `KIWIFY_PLANOS`.

## Desenvolvimento
```bash
npm install
npx supabase start        # banco local com todas as migrações (precisa de Docker)
cp .env.example .env      # preencha com os dados que o comando acima mostrar
npm run dev
npm test
```
