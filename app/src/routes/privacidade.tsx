import { createFileRoute, Link } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { seo } from "@/components/kit";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    ...seo(
      "Política de Privacidade",
      "Como a Central de Achadinhos coleta, usa e protege os seus dados, em português e conforme a LGPD.",
    ),
    meta: [
      { title: "Política de Privacidade — Central de Achadinhos" },
      { name: "description", content: "Como a Central de Achadinhos coleta, usa e protege os seus dados, em português e conforme a LGPD." },
      { property: "og:title", content: "Política de Privacidade — Central de Achadinhos" },
      { property: "og:description", content: "Como a Central de Achadinhos coleta, usa e protege os seus dados, em português e conforme a LGPD." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacidade,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
      <div className="mt-2 grid gap-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function Privacidade() {
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground md:flex">
        <Brand />
        <div>
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            Sua privacidade<br /><span className="text-primary">levada a sério.</span>
          </h1>
          <p className="mt-4 max-w-sm opacity-80">
            Política de Privacidade da Central de Achadinhos, escrita em português simples e conforme a LGPD.
          </p>
        </div>
        <div className="text-xs opacity-60">Atualizada em 24/11/2026</div>
      </div>

      <div className="flex flex-col justify-center bg-background px-5 py-10">
        <div className="mx-auto w-full max-w-2xl">
          <div className="mb-8 rounded-2xl bg-sidebar p-4 text-sidebar-foreground md:hidden">
            <Brand />
          </div>

          <h2 className="font-display text-3xl font-extrabold leading-tight text-foreground md:hidden">
            Política de Privacidade
          </h2>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            Atualizada em 24/11/2026.
          </p>

          <Section title="Quem somos">
            <p>
              A <strong className="text-foreground">Central de Achadinhos</strong> é um aplicativo web para afiliados da
              Shopee: organiza vídeos, roteiros, legendas, postagens, campanhas e resultados num só lugar.
              Esta política explica quais dados coletamos, por que coletamos e quais são os seus direitos.
            </p>
          </Section>

          <Section title="Dados que coletamos">
            <ul className="grid gap-1.5 list-disc pl-5">
              <li><strong className="text-foreground">Cadastro e conta:</strong> nome, e-mail e WhatsApp quando informado em formulário de anúncio.</li>
              <li><strong className="text-foreground">Dados de uso do app:</strong> páginas e recursos acessados, cliques, configurações e histórico de operação.</li>
              <li><strong className="text-foreground">Arquivos enviados:</strong> vídeos brutos, áudios, imagens e legendas que você sobe para edição.</li>
              <li><strong className="text-foreground">Relatórios importados:</strong> planilhas CSV de vendas e cliques da Shopee e de campanhas do Meta.</li>
              <li><strong className="text-foreground">Contas conectadas:</strong> Instagram, Meta e Shopee, guardadas como tokens criptografados no nosso servidor.</li>
            </ul>
          </Section>

          <Section title="Para que usamos">
            <ul className="grid gap-1.5 list-disc pl-5">
              <li>Criar e manter a sua conta.</li>
              <li>Prestar o serviço: gerar roteiros, legendas, narração, agendar postagens e mostrar seus resultados.</li>
              <li>Enviar o Kit e comunicações sobre o app (novidades, avisos de operação).</li>
              <li>Cobrança das assinaturas pela Kiwify.</li>
              <li>Suporte e resolução de problemas.</li>
            </ul>
          </Section>

          <Section title="Compartilhamento">
            <p>
              Só compartilhamos dados com os operadores necessários para o app funcionar:
              <strong className="text-foreground"> Kiwify</strong> (pagamentos),
              <strong className="text-foreground"> Meta/Instagram</strong> (publicações e anúncios),
              <strong className="text-foreground"> Shopee</strong> (links e relatórios de afiliado),
              <strong className="text-foreground"> ElevenLabs</strong> (geração de narração) e
              <strong className="text-foreground"> provedores de hospedagem</strong> que guardam a aplicação.
            </p>
            <p><strong className="text-foreground">Nunca vendemos os seus dados.</strong></p>
          </Section>

          <Section title="Armazenamento e segurança">
            <p>
              Os dados ficam em bancos de dados e armazenamento de arquivos com acesso controlado: cada conta só enxerga
              os próprios registros. Tokens de integração são guardados criptografados e as mídias ficam em área privada,
              com links temporários. Limitamos o acesso interno e apagamos o que deixa de ser necessário.
              Nenhuma transmissão na internet é 100% livre de risco, por isso também orientamos que você use uma senha
              exclusiva e não compartilhe o acesso da sua conta.
            </p>
          </Section>

          <Section title="Direitos do titular">
            <p>Conforme a LGPD, você pode pedir a qualquer momento:</p>
            <ul className="grid gap-1.5 list-disc pl-5">
              <li>Acesso aos seus dados;</li>
              <li>Correção de dados incompletos, inexatos ou desatualizados;</li>
              <li>Exclusão dos seus dados e da sua conta;</li>
              <li>Revogação do consentimento dado;</li>
              <li>Sair da lista de WhatsApp respondendo <strong className="text-foreground">SAIR</strong> para a nossa conta.</li>
            </ul>
            <p>Para exercer qualquer um desses direitos, fale com a gente pelos canais abaixo.</p>
          </Section>

          <Section title="Cookies e tecnologias de navegação">
            <p>
              Usamos apenas cookies essenciais: um para lembrar se o menu lateral está aberto ou fechado e o armazenamento
              local da sessão, para manter você logada. Sem eles, o app não funciona direito.
            </p>
          </Section>

          <Section title="Contato">
            <p>
              Dúvidas, pedidos e solicitações de direitos: fale com a gente no Instagram
              {" "}<a className="text-primary underline underline-offset-2" href="https://instagram.com/ofertantemaluco" target="_blank" rel="noreferrer">@ofertantemaluco</a>.
            </p>
          </Section>

          <div className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
            Última atualização: 24/11/2026.
            {" "}
            <Link to="/login" className="text-primary hover:underline">Voltar para o login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
