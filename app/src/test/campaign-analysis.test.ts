import { describe, it, expect } from "vitest";
import {
  parseShopeeSales,
  parseShopeeClicks,
  salesTotals,
  cookieBuckets,
  hourBuckets,
  moneyResult,
  trafficSpend,
  dayBounds,
  dateSchema,
  campaignInputSchema,
  conversionRows,
  eligibleSale,
  excludedSalesTotals,
  groupSales,
  soldProducts,
  safeAdText,
  type Sale,
  type AdCampaign,
  type Metric,
  type ManualSpend,
} from "@/lib/campaign-analysis";
const base: Sale = {
  id: "s",
  user_id: "u",
  csv_import_id: null,
  order_id: "order1",
  item_id: "item1",
  status: "Pendente",
  horario_pedido: "2026-11-21T12:00:00-03:00",
  horario_clique: "2026-11-20T12:00:00-03:00",
  produto: "Blusa",
  loja: "Loja",
  categoria: "Moda",
  preco: 20,
  quantidade: 2,
  valor_compra: 40,
  comissao_liquida: 5,
  tipo: "direta",
  canal: "Instagram",
  sub_id: "blusa-1",
};
const csv =
  "ID do pedido;Status do Pedido;Horário do pedido;Tempo de Clique;ID do item;Nome do Item;Nome da Loja;Categoria Global L1;Preço(R$);Qtd;Valor de Compra(R$);Comissão líquida do afiliado(R$);Tipo de atribuição;Canal;Sub_id1;Sub_id2;Sub_id3;Sub_id4;Sub_id5\n123;Concluído;21/11/2026 12:30:00;20/11/2026 12:00:00;456;Blusa;Loja;Moda;20,00;2;40,00;5,50;Ordered in Same Shop;Instagram;blusa;;teste;;";
describe("análise de vendas Shopee", () => {
  it("fora do cálculo separa cancelados e não pagos, deduplicando pedidos e somando seus itens", () => {
    const sales: Sale[] = [
      base,
      { ...base, status: "Concluído", order_id: "completed" },
      { ...base, status: "Cancelado", order_id: "cancelled", valor_compra: 30, comissao_liquida: 3 },
      { ...base, status: "Cancelado", order_id: "cancelled", item_id: "item2", valor_compra: 20, comissao_liquida: 2 },
      { ...base, status: "Não pago", order_id: "unpaid", valor_compra: 70, comissao_liquida: 7 },
    ];
    expect(excludedSalesTotals(sales)).toEqual([
      { status: "Cancelado", pedidos: 1, vendas: 50, comissao: 5 },
      { status: "Não pago", pedidos: 1, vendas: 70, comissao: 7 },
    ]);
    expect(salesTotals(sales).comissao).toBe(10);
  });
  it("o filtro compartilhado aceita exclusivamente Pendente e Concluído", () => {
    for (const status of ["Pendente", "Concluído"])
      expect(eligibleSale({ status })).toBe(true);
    for (const status of ["Cancelado", "Não pago", "Reembolsado", "", "Outro"])
      expect(eligibleSale({ status })).toBe(false);
  });
  it("comissão líquida, Sub ID, canal, produto e categoria somam só as comissões elegíveis", () => {
    const sales: Sale[] = [
      { ...base, comissao_liquida: 1.25 },
      { ...base, order_id: "completed", status: "Concluído", comissao_liquida: 2.75 },
      { ...base, order_id: "cancelled", status: "Cancelado", comissao_liquida: 100 },
      { ...base, order_id: "unpaid", status: "Não pago", comissao_liquida: 200 },
    ];
    expect(salesTotals(sales).comissao).toBe(4);
    for (const key of ["sub_id", "canal", "categoria"] as const)
      expect(groupSales(sales, key).map((group) => group.comissao)).toEqual([4]);
    expect(soldProducts(sales).map((product) => product.comissao)).toEqual([4]);
    expect(conversionRows(sales)).toEqual([{ sub_id: "blusa-1", comissao: 4, pedidos: 2 }]);
  });
  it("importa cabeçalhos em português, valores brasileiros e cinco Sub IDs", () => {
    const r = parseShopeeSales(csv)[0];
    expect(r).toMatchObject({
      order_id: "123",
      item_id: "456",
      sub_id: "blusa-teste",
      comissao_liquida: 5.5,
      valor_compra: 40,
      quantidade: 2,
      tipo: "direta",
      status: "Concluído",
      horario_pedido: "2026-11-21T15:30:00.000Z",
    });
  });
  it("classifica atribuição de outra loja como indireta", () => {
    expect(
      parseShopeeSales(csv.replace("Ordered in Same Shop", "Ordered in Different Shop"))[0]?.tipo,
    ).toBe("indireta");
  });
  it("cliques têm identidade estável para reimportação", () => {
    const text =
      "ID do clique;Horário do clique;Canal;Sub_id1;Sub_id2\nc1;21/11/2026 12:00;Instagram;blusa;teste";
    expect(parseShopeeClicks(text)[0]).toEqual({
      click_id: "c1",
      horario: "2026-11-21T15:00:00.000Z",
      canal: "Instagram",
      sub_id: "blusa-teste",
    });
    expect(parseShopeeClicks(text)).toEqual(parseShopeeClicks(text));
  });
  it("conta pedidos únicos sem contar cada item como pedido", () => {
    const r = salesTotals([
      base,
      { ...base, item_id: "item2" },
      { ...base, order_id: "o2", status: "Cancelado" },
      { ...base, order_id: "o3", status: "Não pago" },
    ]);
    expect(r.pedidos).toBe(1);
    expect(r.ativos).toBe(1);
    expect(r.comissao).toBe(10);
    expect(r.vendas).toBe(80);
    expect(r.statuses["Cancelado"]).toBe(1);
    expect(r.statuses["Não pago"]).toBe(1);
  });
  it("pedidos, vendas e diretas/indiretas excluem status fora de Pendente e Concluído", () => {
    const r = salesTotals([
      base,
      { ...base, order_id: "o2", status: "Concluído", valor_compra: 30, comissao_liquida: 4 },
      { ...base, order_id: "o3", status: "Cancelado", valor_compra: 99, comissao_liquida: 9 },
      { ...base, order_id: "o4", status: "Não pago", valor_compra: 77, comissao_liquida: 7 },
      {
        ...base,
        order_id: "o5",
        status: "Pendente",
        tipo: "indireta",
        valor_compra: 50,
        comissao_liquida: 6,
      },
    ]);
    expect(r.pedidos).toBe(3);
    expect(r.vendas).toBe(120);
    expect(r.comissao).toBe(15);
    expect(r.diretas).toEqual({ pedidos: 2, comissao: 9, vendas: 70 });
    expect(r.indiretas).toEqual({ pedidos: 1, comissao: 6, vendas: 50 });
    expect(r.statuses).toEqual({ Pendente: 2, Concluído: 1, "Não pago": 1, Cancelado: 1 });
    const c = cookieBuckets([
      base,
      { ...base, order_id: "o9", status: "Cancelado" },
      { ...base, order_id: "o10", status: "Não pago" },
    ]);
    expect(c[0]?.pedidos).toBe(1);
    expect(c[0]?.comissao).toBe(5);
  });
  it("soma somente Pendente e Concluído na comissão", () => {
    expect(
      salesTotals([
        base,
        { ...base, status: "Concluído" },
        { ...base, status: "Não pago" },
        { ...base, status: "Cancelado" },
      ]).comissao,
    ).toBe(10);
  });
  it("primeiro dia de cookie inclui exatamente 24h e dia 7 até 168h", () => {
    const r = cookieBuckets([
      base,
      { ...base, order_id: "o2", horario_clique: "2026-11-20T11:59:59-03:00" },
      { ...base, order_id: "o7", horario_clique: "2026-11-14T12:00:00-03:00" },
      { ...base, order_id: "o8", horario_clique: "2026-11-14T11:59:59-03:00" },
    ]);
    expect(r[0]?.pedidos).toBe(1);
    expect(r[1]?.pedidos).toBe(1);
    expect(r[6]?.pedidos).toBe(1);
  });
  it("pedidos por hora usa São Paulo e exclui cancelados", () => {
    const r = hourBuckets([base, { ...base, status: "Cancelado", order_id: "o2" }]);
    expect(r).toHaveLength(24);
    expect(r[12]?.pedidos).toBe(1);
    expect(r[15]?.pedidos).toBe(0);
  });
  it("imposto Meta é exatamente 12,15%", () => {
    expect(moneyResult(100, 100).impostoMeta).toBeCloseTo(12.15);
  });
  it("lucro desconta tráfego, imposto Meta e NF da comissão", () => {
    expect(moneyResult(200, 100, 10).lucro).toBeCloseTo(67.85);
    expect(moneyResult(200, 100, 10).nf).toBe(20);
  });
  it("ROI é comissão sobre gasto mais imposto Meta", () => {
    expect(moneyResult(200, 100, 10).roi).toBeCloseTo(200 / 112.15);
    expect(moneyResult(200, 0).roi).toBeNull();
  });
  it("gasto automático só usa campanhas do Sub ID e período, manual prevalece", () => {
    const campaigns = [
      { id: "a", sub_id: "blusa-1" },
      { id: "b", sub_id: "outro" },
    ] as AdCampaign[];
    const metrics = [
      { campanha_id: "a", data: "2026-11-21", gasto: 20 },
      { campanha_id: "b", data: "2026-11-21", gasto: 99 },
      { campanha_id: "a", data: "2026-11-20", gasto: 88 },
    ] as Metric[];
    expect(
      trafficSpend("blusa-1", "2026-11-21", "2026-11-21", true, campaigns, metrics, []).valor,
    ).toBe(20);
    expect(
      trafficSpend("blusa-1", "2026-11-21", "2026-11-21", false, campaigns, metrics, []).valor,
    ).toBe(0);
    expect(
      trafficSpend("blusa-1", "2026-11-21", "2026-11-21", true, campaigns, metrics, [
        { sub_id: "blusa-1", data: "2026-11-21", valor: 7 },
      ] as ManualSpend[]).valor,
    ).toBe(7);
  });
  it("conversões são agregadas por Sub ID com pedidos únicos", () => {
    expect(
      conversionRows([
        base,
        { ...base, item_id: "item2" },
        { ...base, order_id: "cancel", status: "Cancelado" },
      ]),
    ).toEqual([{ sub_id: "blusa-1", comissao: 10, pedidos: 1 }]);
  });
  it("limites do dia são meia-noite de São Paulo e datas inválidas são recusadas", () => {
    expect(dayBounds("2026-11-21")).toEqual({
      start: "2026-11-21T00:00:00-03:00",
      end: "2026-11-22T03:00:00.000Z",
    });
    expect(dateSchema.safeParse("2026-02-30").success).toBe(false);
  });
});
describe("pedidos de campanha", () => {
  const form = {
    produto_id: "12345678-1234-1234-1234-123456789abc",
    nome: "CA | Blusa | teste",
    sub_id: "teste",
    link_url: "https://s.shopee.com.br/teste",
    titulo: "Conheça a blusa",
    texto: "Confira este achadinho na Shopee.",
    orcamento_diario: 25,
    idade_min: 18,
    idade_max: 45,
    genero: "female",
  };
  it("orçamento mínimo é R$ 6 e padrão da tela R$ 25", () => {
    expect(campaignInputSchema.parse(form).orcamento_diario).toBe(25);
    expect(campaignInputSchema.safeParse({ ...form, orcamento_diario: 5.99 }).success).toBe(false);
    expect(campaignInputSchema.safeParse({ ...form, orcamento_diario: 6 }).success).toBe(true);
  });
  it("título tem até 40 caracteres", () => {
    expect(campaignInputSchema.safeParse({ ...form, titulo: "a".repeat(40) }).success).toBe(true);
    expect(campaignInputSchema.safeParse({ ...form, titulo: "a".repeat(41) }).success).toBe(false);
  });
  it("idade mínima é 18 e faixa invertida não é aceita", () => {
    expect(campaignInputSchema.safeParse({ ...form, idade_min: 17 }).success).toBe(false);
    expect(campaignInputSchema.safeParse({ ...form, idade_max: 18, idade_min: 45 }).success).toBe(
      false,
    );
    expect(campaignInputSchema.parse(form)).toMatchObject({
      idade_min: 18,
      idade_max: 45,
      genero: "female",
    });
  });
  it("texto de anúncio recusa grafia disfarçada e promessa de preço", () => {
    expect(safeAdText("Coment4 que envi0 o l!nk")).toBe(false);
    expect(safeAdText("Por R$ 10, preço garantido")).toBe(false);
    expect(safeAdText(form.texto)).toBe(true);
  });
});
