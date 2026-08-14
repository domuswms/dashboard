/* ============================================================
   DOMUS Commerce — Dashboard WMS — CONFIGURAÇÃO CENTRAL
   Esse é o ÚNICO arquivo que você precisa editar para ligar o
   dashboard à sua planilha. Todas as páginas (index, recebimento,
   picking, packing, expedicao) leem este arquivo.

   Cole os links de CSV publicado de cada aba (Arquivo → Compartilhar
   → Publicar na Web → selecione a aba → CSV) em CONFIG.csv.*.
   As metas em CONFIG.metas já vêm preenchidas com a calibragem
   inicial de 10–13/08/2026 — ajuste conforme a operação evoluir.
   ============================================================ */

const CONFIG = {
  csv: {
    recebimento:    "https://docs.google.com/spreadsheets/d/e/2PACX-1vREKBy8dFMMnoRUyU_zTIqdbo_EM50YAYaNLXKAVG6izow-URMaHNNWSGcU7FCU5kE4_npkCOD6Ez6S/pub?gid=1489011514&single=true&output=csv",
    armazenamento:  "COLE_O_LINK_CSV_DA_ABA_ARMAZENAMENTO_AQUI",
    picking:        "COLE_O_LINK_CSV_DA_ABA_PICKING_AQUI",
    packing:        "https://docs.google.com/spreadsheets/d/e/2PACX-1vREKBy8dFMMnoRUyU_zTIqdbo_EM50YAYaNLXKAVG6izow-URMaHNNWSGcU7FCU5kE4_npkCOD6Ez6S/pub?gid=2115645361&single=true&output=csv",
    expedicao:      "COLE_O_LINK_CSV_DA_ABA_EXPEDICAO_AQUI",
  },

  // Metas da "Calibragem inicial 10–13/08/2026". Baseadas em só 4 dias de
  // amostra — revisar depois de 2–3 semanas de série real (nota da própria
  // baseline). O valor "referencia1308" é o número observado em 13/08,
  // mostrado como contexto histórico — NUNCA como dado ao vivo.
  metas: {
    recebimento: {
      rbsFinalizadosPct:   { meta: 80,  unidade: "%",  referencia1308: "36% (4/11)" },
      volumesAbertoMax:    { meta: 20,  unidade: "vol", referencia1308: "79" },
    },
    picking: {
      concluidoAte12hPct:  { meta: 70,  unidade: "%",   referencia1308: "41,5%" },
      primeiraSeparacao:   { meta: "08:00", unidade: "hora", referencia1308: "08:32" },
      tempoMedioPorOrdem:  { meta: 2,   unidade: "min",  referencia1308: "00:41 a 03:16" },
      ordensTravadasMax:   { meta: 10,  unidade: "ordens", referencia1308: "63" },
      esperaFilaMax:       { meta: 60,  unidade: "min",  referencia1308: "usar ListarEmissao" },
    },
    packing: {
      conversaoPickingCheckoutMin: { meta: 95, unidade: "%", referencia1308: "103%" },
      primeiroCheckout:    { meta: "08:30", unidade: "hora", referencia1308: "10:38" },
      conferidoAte1730Pct: { meta: 90,  unidade: "%",   referencia1308: "67,0%" },
      ordensHoraPorPostoMin: { meta: 40, unidade: "ordens/h", referencia1308: "41,2 e 25,5" },
      fatorMultivolume:    { meta: "—", unidade: "",     referencia1308: "1,12 e 1,19" },
    },
    expedicao: {
      pacotesNaoProntoMax:      { meta: 0, unidade: "pacotes", referencia1308: "24" },
      vendasCanceladasMax:      { meta: 0, unidade: "vendas",  referencia1308: "a apurar" },
      ordensForaJanelaMax:      { meta: 0, unidade: "ordens",  referencia1308: "0" },
    },
  },

  trendDays: 14,
  calibragemNota: "Calibragem inicial sobre 10 a 13/08/2026. Quatro dias não são base estatística suficiente — revisar após 2 a 3 semanas de série.",
};
