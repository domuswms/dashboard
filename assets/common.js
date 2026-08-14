/* ============================================================
   DOMUS Commerce — Dashboard WMS — utilidades compartilhadas
   Usado por index.html, recebimento.html, picking.html,
   packing.html e expedicao.html. Não precisa editar este arquivo
   para configurar o dashboard — isso fica em assets/config.js.
   ============================================================ */

function isPlaceholder(url) { return !url || url.indexOf("COLE_O_LINK") !== -1; }

async function fetchCSV(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    // "HTTP 400" sozinho não diz nada. Na prática, no Google Sheets publicado,
    // quase sempre é gid de aba que não existe mais (planilha nova/aba
    // recriada) ou aba que deixou de estar publicada.
    const gid = (url.match(/[?&]gid=(\d+)/) || [])[1];
    if (res.status === 400 || res.status === 404) {
      throw new Error(
        `HTTP ${res.status} — o Google não encontrou essa aba publicada` +
        (gid ? ` (gid=${gid})` : "") + ". Normalmente é porque a planilha foi " +
        "recriada (cada aba ganha um gid novo) ou a aba deixou de estar publicada. " +
        "Refaça Arquivo → Compartilhar → Publicar na Web para essa aba, em CSV, " +
        "e cole o link novo em assets/config.js."
      );
    }
    throw new Error("HTTP " + res.status + " ao buscar o CSV publicado.");
  }
  const text = await res.text();
  return parseCSV(text);
}

// parser CSV simples (RFC4180: aspas e vírgulas dentro de campo)
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ""; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === '\r') { /* ignore */ }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ""));
}

function findHeaderRow(rows, firstColName) {
  for (let i = 0; i < rows.length; i++) {
    if ((rows[i][0] || "").trim().toLowerCase() === firstColName.toLowerCase()) return i;
  }
  return -1;
}

function rowsToObjects(rows, headerIdx) {
  const headers = rows[headerIdx].map(h => h.trim());
  const out = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0] || !r[0].trim()) continue;
    const obj = {};
    headers.forEach((h, idx) => obj[h] = (r[idx] || "").trim());
    out.push(obj);
  }
  return out;
}

// Data + hora opcional em coluna separada. Usa o parser flexível
// (aceita DD/MM, MM/DD e ISO) em vez de assumir só DD/MM.
function parseBrDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  if (timeStr !== undefined && timeStr !== null && String(timeStr).trim()) {
    const soData = String(dateStr).trim().split(" ")[0];
    return parseDateFlexible(soData + " " + String(timeStr).trim());
  }
  return parseDateFlexible(dateStr);
}

/* ------------------------------------------------------------
   parseNum — converte número vindo do CSV publicado.
   O Google Sheets publica no formato do IDIOMA DA PLANILHA: em
   pt-BR, "43.199,77" (ponto = milhar, vírgula = decimal). O
   Number() nativo do JS devolve NaN nesse formato — era isso que
   zerava os KPIs de Recebimento. Aqui a regra é: se aparecem os
   dois separadores, o ÚLTIMO é o decimal (funciona para pt-BR e
   en-US); se só aparece vírgula, ela é o decimal.
   ------------------------------------------------------------ */
function parseNum(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim();
  if (!s) return null;
  s = s.replace(/R\$/gi, "").replace(/[\s ]/g, ""); // tira "R$" e espaços
  if (!s || !/\d/.test(s)) return null;

  const temVirgula = s.indexOf(",") !== -1;
  const temPonto = s.indexOf(".") !== -1;

  if (temVirgula && temPonto) {
    // o separador que aparece por último é o decimal
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (temVirgula) {
    s = s.replace(/,/g, s.split(",").length > 2 ? "" : ".");
  } else if (temPonto && s.split(".").length > 2) {
    s = s.replace(/\./g, ""); // 1.234.567 = milhar
  }

  const n = Number(s);
  return isNaN(n) ? null : n;
}

/* ------------------------------------------------------------
   parseDateFlexible — aceita os formatos que o Sheets pode
   devolver, em vez de só "DD/MM/AAAA HH:MM:SS":
     13/08/2026 19:58:09   (pt-BR)
     8/13/2026 19:58:09    (en-US)
     2026-08-13 19:58:09   (ISO, com espaço ou "T")
   Quando o primeiro número é > 12 (ou o segundo é), dá para saber
   com certeza qual é o dia e qual é o mês; no caso ambíguo
   (ex.: 05/08) assume DD/MM, que é o padrão da operação.
   ------------------------------------------------------------ */
function parseDateFlexible(str) {
  if (!str) return null;
  const s = String(str).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));

  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const a = +m[1], b = +m[2];
    let dia, mes;
    if (a > 12) { dia = a; mes = b; }
    else if (b > 12) { dia = b; mes = a; }
    else { dia = a; mes = b; }
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    return new Date(+m[3], mes - 1, dia, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  return null;
}

// mantido por compatibilidade — agora delega para o parser flexível
function parseBrDateTimeSec(str) { return parseDateFlexible(str); }

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function fmtDateKey(d) { return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); }
function fmtDateLabel(d) { return String(d.getDate()).padStart(2,"0") + "/" + String(d.getMonth()+1).padStart(2,"0"); }
function fmtHHMM(d) { return String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0"); }
function isSameDay(a, b) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }

let RANGE_DAYS = 7;
function inRange(date) {
  if (RANGE_DAYS === 0) return true;
  if (!date) return false;
  // RANGE_DAYS conta INCLUINDO hoje: 1 = só hoje, 7 = hoje + 6 dias atrás.
  // (antes descontava RANGE_DAYS cheio, então "Hoje" trazia hoje E ontem)
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - (RANGE_DAYS - 1));
  cutoff.setHours(0, 0, 0, 0);
  return date >= cutoff;
}

function setupFilterBar(onChange) {
  const bar = document.getElementById("filterBar");
  if (!bar) return;
  bar.addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    bar.querySelectorAll("button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    RANGE_DAYS = Number(btn.getAttribute("data-range"));
    onChange();
  });
}

// ---------- agregações ----------

function dailyTrend(items, valueFn, days) {
  const map = new Map();
  items.forEach(it => {
    const key = fmtDateKey(it.end || it.date);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(valueFn(it));
  });
  const today = new Date(); today.setHours(0,0,0,0);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = fmtDateKey(d);
    const vals = map.get(key) || [];
    const avg = vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : null;
    out.push({ date: d, avg, count: vals.length });
  }
  return out;
}

function avgOf(arr) { return arr.length ? arr.reduce((a,b)=>a+b,0) / arr.length : null; }

// Mediana entre bipagens: agrupa por operador, ordena por horário, calcula
// deltas entre bipagens consecutivas (ignora gaps > 10min).
function ritmoBipagens(items) {
  const byOp = new Map();
  items.forEach(it => {
    if (!byOp.has(it.operador)) byOp.set(it.operador, []);
    byOp.get(it.operador).push(it.date);
  });
  const deltas = [];
  byOp.forEach(datas => {
    datas.sort((a, b) => a - b);
    for (let i = 1; i < datas.length; i++) {
      const seg = (datas[i] - datas[i - 1]) / 1000;
      if (seg > 0 && seg <= 600) deltas.push(seg);
    }
  });
  return median(deltas);
}

function statusFor(value, meta, direction) {
  // direction: "max" (bom = valor baixo, ex.: tempo, ordens travadas) ou
  // "min" (bom = valor alto, ex.: % concluído, ordens/hora)
  if (value == null || meta == null) return "neutral";
  if (direction === "min") {
    if (value >= meta) return "good";
    if (value >= meta * 0.7) return "warning";
    return "critical";
  }
  // direction === "max"
  if (value <= meta) return "good";
  if (value <= meta * 1.5) return "warning";
  return "critical";
}
function statusLabel(s) { return { good: "Dentro da meta", warning: "Atenção", critical: "Crítico", neutral: "Sem dados", info: "Informativo", blocked: "Bloqueado" }[s]; }

// ---------- render: sparkline SVG ----------

function renderTrendChart(container, data, color, unit, label) {
  const w = 560, h = 160, padL = 34, padR = 10, padT = 14, padB = 24;
  const vals = data.filter(d => d.avg != null).map(d => d.avg);
  const maxV = vals.length ? Math.max(...vals) * 1.15 : 1;
  const minV = 0;
  const x = i => padL + (i / (data.length - 1)) * (w - padL - padR);
  const y = v => padT + (1 - (v - minV) / (maxV - minV || 1)) * (h - padT - padB);

  let path = "", area = "";
  const pts = [];
  data.forEach((d, i) => {
    if (d.avg == null) return;
    pts.push([x(i), y(d.avg), d]);
  });
  pts.forEach(([px, py], i) => { path += (i === 0 ? "M" : "L") + px.toFixed(1) + "," + py.toFixed(1) + " "; });
  if (pts.length) {
    area = "M" + pts[0][0].toFixed(1) + "," + (h-padB).toFixed(1) + " ";
    pts.forEach(([px, py]) => area += "L" + px.toFixed(1) + "," + py.toFixed(1) + " ");
    area += "L" + pts[pts.length-1][0].toFixed(1) + "," + (h-padB).toFixed(1) + " Z";
  }

  const gridLines = [0, 0.5, 1].map(f => {
    const gy = padT + f * (h - padT - padB);
    const val = (maxV * (1 - f)).toFixed(1);
    return `<line x1="${padL}" x2="${w-padR}" y1="${gy}" y2="${gy}" stroke="var(--gridline)" stroke-width="1"/>
            <text x="${padL-6}" y="${gy+3}" font-size="10" fill="var(--text-muted)" text-anchor="end">${val}</text>`;
  }).join("");

  const dots = pts.map(([px,py,d], i) => `<circle data-i="${i}" cx="${px}" cy="${py}" r="8" fill="transparent" class="hover-dot"/>
            <circle cx="${px}" cy="${py}" r="4" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`).join("");

  const xLabels = data.map((d,i) => i % Math.ceil(data.length/6) === 0
    ? `<text x="${x(i)}" y="${h-6}" font-size="10" fill="var(--text-muted)" text-anchor="middle">${fmtDateLabel(d.date)}</text>` : "").join("");

  container.innerHTML = `<div class="chart-holder">
    <svg class="chart" viewBox="0 0 ${w} ${h}">
      ${gridLines}
      <path d="${area}" fill="${color}" opacity="0.12"/>
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
      ${xLabels}
    </svg>
  </div>`;

  const tooltip = document.getElementById("tooltip");
  container.querySelectorAll(".hover-dot").forEach(dot => {
    dot.addEventListener("mousemove", e => {
      const i = Number(dot.getAttribute("data-i"));
      const d = pts[i][2];
      const rect = container.getBoundingClientRect();
      tooltip.style.left = (rect.left + pts[i][0] / w * rect.width) + "px";
      tooltip.style.top = (rect.top + pts[i][1] / h * rect.height + window.scrollY) + "px";
      tooltip.style.opacity = 1;
      tooltip.textContent = fmtDateLabel(d.date) + " — " + (d.avg != null ? d.avg.toFixed(1) + " " + unit : "sem dados") + " (" + d.count + " reg.)";
    });
    dot.addEventListener("mouseleave", () => tooltip.style.opacity = 0);
  });
}

// ---------- render: ranking horizontal ----------

function renderRanking(container, ranked, color, unit, metricLabel) {
  if (!ranked.length) { container.innerHTML = `<div class="setup-msg">Sem dados no período selecionado.</div>`; return; }
  const max = Math.max(...ranked.map(r => r.value));
  const medals = ["🥇","🥈","🥉"];
  let html = "";
  ranked.slice(0, 8).forEach((r, i) => {
    const pct = max ? (r.value / max * 100) : 0;
    html += `<div class="bar-row">
      <div class="name">${medals[i] || ""} ${r.name}</div>
      <div class="track"><div class="fill" style="width:${pct}%;background:${color}"></div></div>
      <div class="val">${typeof r.value === "number" ? r.value.toFixed(r.value % 1 === 0 ? 0 : 1) : r.value}</div>
    </div>`;
  });
  container.innerHTML = `<div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px">${metricLabel}</div>` + html;
}

// ---------- render: card KPI ----------
// spec: { id, label, value, unit, sub, color, status, metaLine, blocked, blockedReason }
function renderKPICard(containerId, spec) {
  const el = document.createElement("div");
  el.className = "kpi-card" + (spec.blocked ? " is-blocked" : "");
  el.style.setProperty("--accent", spec.color || "var(--brand-primary)");

  if (spec.blocked) {
    el.innerHTML = `
      <div class="label"><span>${spec.label}</span><span class="badge blocked">Bloqueado</span></div>
      <div class="value" style="font-size:18px;color:var(--text-muted)">—</div>
      <div class="sub">${spec.blockedReason || "Sem fonte de dados ainda."}</div>`;
  } else {
    const valueTxt = spec.value != null
      ? (typeof spec.value === "string" ? spec.value : spec.value.toFixed(1)) + (spec.unit ? " " + spec.unit : "")
      : "—";
    el.innerHTML = `
      <div class="label"><span>${spec.label}</span><span class="badge ${spec.status || 'neutral'}">${statusLabel(spec.status || 'neutral')}</span></div>
      <div class="value">${valueTxt}</div>
      <div class="sub">${spec.sub || ""}</div>
      ${spec.metaLine ? `<div class="meta-line">${spec.metaLine}</div>` : ""}`;
  }
  document.getElementById(containerId).appendChild(el);
}

function metaLineFor(metaSpec) {
  if (!metaSpec) return "";
  return `Meta inicial: ${metaSpec.meta}${metaSpec.unidade && metaSpec.unidade !== "hora" ? " " + metaSpec.unidade : ""} · Referência 13/08: ${metaSpec.referencia1308}`;
}

function setupMessage(name, gid) {
  return `<div class="setup-msg">Ainda não configurado. Publique a aba <b>${name}</b> da planilha como CSV
    (Arquivo → Compartilhar → Publicar na Web → selecione a aba → CSV) e cole o link em
    <code>CONFIG.csv.${gid}</code>, no arquivo <code>assets/config.js</code>.</div>`;
}

/* ------------------------------------------------------------
   Painel de diagnóstico — mostra o que realmente chegou do CSV.
   Serve para descobrir rapidamente se o problema é o link, o
   cabeçalho, o formato de número ou o formato de data, sem
   precisar abrir o console do navegador.
   ------------------------------------------------------------ */
function renderDiagnostico(containerId, info) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const linhas = [];
  linhas.push(["Linhas no CSV", info.totalRows != null ? info.totalRows : "—"]);
  linhas.push(["Linha do cabeçalho", info.headerIdx != null && info.headerIdx >= 0 ? info.headerIdx + 1 : "não encontrado"]);
  linhas.push(["Colunas detectadas", info.headers ? info.headers.length : "—"]);
  linhas.push(["Registros lidos", info.parsed != null ? info.parsed : "—"]);
  if (info.dropped != null) linhas.push(["Descartados (data inválida)", info.dropped]);
  if (info.amostraData) linhas.push(["Exemplo de data lida", info.amostraData]);
  if (info.amostraNum) linhas.push(["Exemplo de número lido", info.amostraNum]);
  if (info.periodo) linhas.push(["Período dos dados", info.periodo]);

  el.innerHTML = `<details class="diag">
    <summary>Diagnóstico dos dados (abrir se algum número parecer errado)</summary>
    <table>${linhas.map(([k, v]) => `<tr><td>${k}</td><td><b>${v}</b></td></tr>`).join("")}</table>
    ${info.headers ? `<div class="diag-cols">Cabeçalhos: ${info.headers.join(" · ")}</div>` : ""}
  </details>`;
}

function renderCalibragemBanner() {
  const el = document.getElementById("calibragemBanner");
  if (el) el.textContent = "⚠ " + CONFIG.calibragemNota;
}

// Atualização automática: refaz a busca dos CSVs a cada 15 minutos.
function scheduleAutoRefresh(loadFn) {
  const AUTO_REFRESH_MS = 15 * 60 * 1000;
  setInterval(loadFn, AUTO_REFRESH_MS);
}
