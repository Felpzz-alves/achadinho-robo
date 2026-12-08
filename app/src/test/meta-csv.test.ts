import { describe, expect, it } from "vitest";
import { campaignNameKey, parseMetaCsv, metaCsvPeriod } from "@/lib/meta-csv";

describe("Meta Ads CSV parser", () => {
  it("maps Portuguese headers, semicolons and Brazilian amounts", () => {
    const rows = parseMetaCsv('Nome da campanha;Dia;Valor usado (BRL);Impressões;Alcance;Frequência;Cliques (todos);Cliques no link;CPC (custo por clique no link);CTR (taxa de cliques no link)\nCA | Vestido;2026-11-20;R$ 1.234,56;2.000;1.000;2,00;40;20;61,73;1,00');
    expect(rows).toEqual([{ nome: "CA | Vestido", data: "2026-11-20", gasto: 1234.56, impressoes: 2000, alcance: 1000, frequencia: 2, cliques: 40, cliques_link: 20, cpc: 61.73, ctr: 1 }]);
  });
  it("maps English comma-separated exports, quoted campaign names and numbers", () => {
    const rows = parseMetaCsv('Campaign name,Day,Amount spent (BRL),Impressions,Reach,Frequency,Clicks (all),Link clicks,CPC,CTR\n"Shoes, blue",2026-11-21,"1,234.56","2,000",1000,2,40,20,61.73,1');
    expect(rows[0]).toMatchObject({ nome: "Shoes, blue", gasto: 1234.56, impressoes: 2000, data: "2026-11-21" });
  });
  it("attributes period totals to report end and accepts daily reporting starts", () => {
    const totals = parseMetaCsv('Campaign name;Reporting starts;Reporting ends;Amount spent\nDress;2026-11-01;2026-11-21;42,50');
    expect(totals[0]).toMatchObject({ data: "2026-11-21", gasto: 42.5 });
    expect(metaCsvPeriod('Campaign name;Reporting starts;Reporting ends;Amount spent\nDress;2026-11-01;2026-11-21;42,50', totals)).toEqual({ start: "2026-11-01", end: "2026-11-21" });
    expect(parseMetaCsv('Nome da campanha;Início dos relatórios;Valor usado (BRL)\nBlusa;20/11/2026;20')[0]?.data).toBe("2026-11-20");
  });
  it("replaces normalized campaign/day duplicates instead of summing and preserves separate days", () => {
    expect(campaignNameKey(" CA |   Meu  Anúncio ")).toBe("meu anúncio");
    const rows = parseMetaCsv('Nome da campanha;Dia;Valor usado (BRL)\nCA | Vestido;2026-11-20;10\n vestido ;2026-11-20;25\nVestido;2026-11-21;7');
    expect(rows.map((r) => [r.data, r.gasto])).toEqual([["2026-11-20", 25], ["2026-11-21", 7]]);
  });
  it("rejects missing campaign/date/spend and invalid numeric data", () => {
    for (const csv of ['Day,Amount spent\n2026-11-20,20', 'Campaign name,Day\nDress,2026-11-20', 'Campaign name,Amount spent\nDress,20', 'Campaign name,Day,Amount spent\nDress,2026-02-30,20', 'Campaign name,Day,Amount spent\nDress,2026-11-20,bad']) expect(() => parseMetaCsv(csv)).toThrow();
  });
});