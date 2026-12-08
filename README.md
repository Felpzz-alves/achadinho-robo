# Central de Achadinhos + Robô

- **`app/`**: o app que o cliente usa (antes no Lovable), com login, planos vendidos pela Kiwify e todas as abas.
  Guia para colocar no ar e vender: [app/README.md](app/README.md).
- **`robo/`** (este README): o robô que edita, dubla, posta e cuida das campanhas.

# Robô do Achadinho

Serviço que roda 24h no Railway e faz o trabalho pesado do app:

1. **Edição**: quando o cliente clica em "Enviar para edição", o robô baixa o vídeo bruto,
   deixa em 9:16 (1080x1920, 30 fps), coloca o gancho no modelo escolhido (10 modelos),
   a marca d'água com o @ do cliente mudando de lugar a cada 2,5 s e entrega a **prévia sem voz**.
2. **Dublagem**: usa a voz gravada pelo cliente, um áudio da biblioteca ou gera com a ElevenLabs
   na conta do próprio cliente (voz padrão Ana Alice). O vídeo final dura narração + 0,4 s,
   repete o bruto se precisar e sai com áudio em -14 LUFS e sem metadados.
3. **Postagem**: vídeos aprovados de quem ligou a postagem automática são agendados como Reels
   no Instagram pelo Zernio, um por horário, nos horários do cliente. Depois de publicado, o app
   mostra "Postado" com o link do Reel.

## Variáveis no Railway (aba Variables)

| Nome | De onde vem |
| --- | --- |
| `APP_URL` | endereço publicado do app (o serviço `app/` no Railway) |
| `WORKER_SECRET` | a mesma senha longa das variáveis do app |
| `ZERNIO_API_KEY` | painel do Zernio → API Keys |
| `POLL_SECONDS` | opcional, padrão 20 |

O robô não acessa o banco direto: ele conversa com o app pela rota `/api/public/worker`,
que só aceita quem tem o `WORKER_SECRET`.

O Railway detecta o `Dockerfile` sozinho. Não precisa de porta nem domínio: é um worker.

## Rodar localmente

```bash
docker build -t achadinho-robo .
docker run --env-file .env achadinho-robo
```
