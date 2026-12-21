/* FININTCORE AI sekmesi: grafik + yorum + sohbet. Yatırım tavsiyesi vermez; motor finintcore.js içindedir. */
(function () {
  "use strict";
  const FC = window.FININTCORE;
  if (!FC) return;
  const LANG_NAMES = { tr: "TR", en: "EN", ar: "عربي" };
  const RANGE_BARS = { m1: 22, m3: 66, m6: 132, y1: 260 };
  const A = (S.ai = {
    lang: load("finint_lang", "tr"), prov: load("finint_prov", "core"), sym: load("finint_sym", null), range: load("finint_range", "m6"),
    msgs: [], draft: "", busy: false, cache: {},
  });
  if (!FC.languages.includes(A.lang)) A.lang = "tr";
  if (!["core", "fcai", "chatgpt", "claude", "gemini"].includes(A.prov)) A.prov = "core";
  if (!RANGE_BARS[A.range]) A.range = "m6";

  const dirOf = (l) => (l === "ar" ? "rtl" : "ltr");
  const locOf = (l) => (l === "tr" ? "tr-TR" : l === "ar" ? "ar-u-nu-latn" : "en-US");

  function assets() {
    const out = [];
    const add = (groups) => groups.forEach((g) => g.items.forEach((it) => { if (!it.error && S.series[it.symbol] && !out.some((x) => x.symbol === it.symbol)) out.push({ symbol: it.symbol, name: it.name, group: g.name }); }));
    add(S.market ? S.market.groups : []); add(S.disc ? S.disc.groups : []);
    return out;
  }
  function resultFor(sym) {
    const s = S.series[sym]; if (!s) return null;
    const key = sym + "|" + s.c.length + "|" + s.c[s.c.length - 1] + "|" + (A.names[sym] || "");
    if (!A.cache[key]) A.cache[key] = FC.analyze(s, { symbol: sym, name: A.names[sym] || sym });
    return A.cache[key];
  }
  A.names = {};
  function findItem(sym) {
    for (const src of [S.market, S.disc]) if (src) for (const g of src.groups) for (const it of g.items) if (it.symbol === sym && !it.error) return it;
    return null;
  }
  const rtf = (lang) => { try { return new Intl.RelativeTimeFormat(locOf(lang), { numeric: "auto" }); } catch (e) { return null; } };
  function relTime(ms, lang) {
    if (!ms) return ""; const r = rtf(lang), d = (ms - Date.now()) / 60000; if (!r) return "";
    const a = Math.abs(d); return a < 60 ? r.format(Math.round(d), "minute") : a < 1440 ? r.format(Math.round(d / 60), "hour") : r.format(Math.round(d / 1440), "day");
  }

  // ------------------------------------------------------------ grafik (SVG)
  function chartSvg(sym, r, lang) {
    const s = S.series[sym], n = s.c.length, bars = Math.min(RANGE_BARS[A.range], n), a = n - bars;
    const W = 360, padL = 6, padR = 46, pw = W - padL - padR;
    const PH = 190, VH = 36, RH = 56, gap = 6, top = 6, H = top + PH + gap + VH + gap + RH + 16;
    const ser = r.series, sl = (arr) => (arr || []).slice(a);
    const hasOHLC = !!s.o, c = s.c.slice(a), hi = hasOHLC ? s.h.slice(a) : c, lo = hasOHLC ? s.l.slice(a) : c, op = hasOHLC ? s.o.slice(a) : c;
    const sma20 = sl(ser.sma20), sma50 = sl(ser.sma50), bu = sl(ser.bbUp), bl = sl(ser.bbLow), rsi = sl(ser.rsi);
    let mn = Math.min(...lo), mx = Math.max(...hi);
    [bu, bl].forEach((arr) => arr.forEach((v) => { if (v != null) { mn = Math.min(mn, v); mx = Math.max(mx, v); } }));
    const lv = [...(r.levels.supports || []), ...(r.levels.resistances || [])].filter((x) => x.price >= mn * 0.97 && x.price <= mx * 1.03);
    lv.forEach((x) => { mn = Math.min(mn, x.price); mx = Math.max(mx, x.price); });
    const span = mx - mn || 1; mn -= span * 0.04; mx += span * 0.04;
    const X = (i) => padL + (bars <= 1 ? 0 : (i / (bars - 1)) * pw), Y = (v) => top + (1 - (v - mn) / (mx - mn)) * PH;
    const dec = mx < 10 ? 4 : mx < 1000 ? 2 : 0, fmt = (v) => v.toFixed(dec);
    const path = (arr) => { let d = "", pen = false; arr.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); pen = true; }); return d; };
    let g = "";
    for (let k = 0; k <= 3; k++) { const v = mn + ((mx - mn) * k) / 3, y = Y(v); g += `<line x1="${padL}" x2="${W - padR}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#262d38" stroke-width="0.6"/><text x="${W - padR + 4}" y="${(y + 3).toFixed(1)}" font-size="9" fill="#8b95a5">${fmt(v)}</text>`; }
    // Bollinger bandı
    const idx = bu.map((v, i) => (v != null && bl[i] != null ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 2) g += `<path d="${idx.map((i, k) => (k ? "L" : "M") + X(i).toFixed(1) + " " + Y(bu[i]).toFixed(1)).join("")}${idx.slice().reverse().map((i) => "L" + X(i).toFixed(1) + " " + Y(bl[i]).toFixed(1)).join("")}Z" fill="#5aa9ff" fill-opacity="0.08" stroke="none"/>`;
    // destek/direnç
    lv.forEach((x) => { const y = Y(x.price), res = r.levels.resistances.includes(x), col = res ? "#ff5c5c" : "#2ecc71"; g += `<line x1="${padL}" x2="${W - padR}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="1" stroke-dasharray="4 3" opacity="${x.weak ? 0.45 : 0.9}"/><text x="${W - padR + 4}" y="${(y - 2).toFixed(1)}" font-size="9" fill="${col}">${fmt(x.price)}</text>`; });
    // fiyat
    if (hasOHLC) {
      const bw = Math.max(1, Math.min(8, (pw / bars) * 0.65));
      for (let i = 0; i < bars; i++) { const up = c[i] >= op[i], col = up ? "#2ecc71" : "#ff5c5c", x = X(i), yo = Y(op[i]), yc = Y(c[i]);
        g += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(hi[i]).toFixed(1)}" y2="${Y(lo[i]).toFixed(1)}" stroke="${col}" stroke-width="1"/><rect x="${(x - bw / 2).toFixed(1)}" y="${Math.min(yo, yc).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(yc - yo)).toFixed(1)}" fill="${col}"/>`; }
    } else g += `<path d="${path(c)}" fill="none" stroke="#e6e9ee" stroke-width="1.6"/>`;
    g += `<path d="${path(sma20)}" fill="none" stroke="#f0b429" stroke-width="1.2"/><path d="${path(sma50)}" fill="none" stroke="#b07cff" stroke-width="1.2"/>`;
    // hacim
    const vy = top + PH + gap;
    if (s.v && s.v.some((x) => x > 0)) { const v = s.v.slice(a), vm = Math.max(...v) || 1, bw = Math.max(1, (pw / bars) * 0.65);
      g += v.map((x, i) => `<rect x="${(X(i) - bw / 2).toFixed(1)}" y="${(vy + VH - (x / vm) * VH).toFixed(1)}" width="${bw.toFixed(1)}" height="${((x / vm) * VH).toFixed(1)}" fill="${c[i] >= op[i] ? "#2ecc71" : "#ff5c5c"}" opacity="0.45"/>`).join(""); }
    // RSI
    const ry = vy + VH + gap, RY = (v) => ry + (1 - v / 100) * RH;
    g += `<rect x="${padL}" y="${ry}" width="${pw}" height="${RH}" fill="none" stroke="#262d38" stroke-width="0.6"/>` + [30, 70].map((v) => `<line x1="${padL}" x2="${W - padR}" y1="${RY(v).toFixed(1)}" y2="${RY(v).toFixed(1)}" stroke="#8b95a5" stroke-width="0.6" stroke-dasharray="2 3"/><text x="${W - padR + 4}" y="${(RY(v) + 3).toFixed(1)}" font-size="9" fill="#8b95a5">${v}</text>`).join("");
    let d = "", pen = false; rsi.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + RY(v).toFixed(1); pen = true; });
    g += `<path d="${d}" fill="none" stroke="#5aa9ff" stroke-width="1.3"/><text x="${padL + 3}" y="${ry + 10}" font-size="9" fill="#8b95a5">RSI</text>`;
    // tarih
    const t = s.t.slice(a), dfm = new Intl.DateTimeFormat(locOf(lang), { day: "numeric", month: "short" });
    if (t[0] && t[bars - 1]) g += `<text x="${padL}" y="${H - 3}" font-size="9" fill="#8b95a5">${esc(dfm.format(new Date(t[0])))}</text><text x="${W - padR}" y="${H - 3}" font-size="9" fill="#8b95a5" text-anchor="end">${esc(dfm.format(new Date(t[bars - 1])))}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(A.names[sym] || sym)}">${g}</svg>`;
  }

  // ------------------------------------------------------------ görünüm
  function msgHtml(m) {
    const u = FC.strings(m.lang);
    const body = m.text.split("\n").map((x) => esc(x)).join("<br>");
    return `<div class="ai-msg ${m.who}" dir="${dirOf(m.lang)}" lang="${m.lang}"><small>${esc(m.who === "me" ? u.you : u.ai)}</small>${body}</div>`;
  }

  window.viewAI = function () {
    const lang = A.lang, u = FC.strings(lang), list = assets();
    list.forEach((x) => { A.names[x.symbol] = x.name; });
    if (!A.sym || !list.some((x) => x.symbol === A.sym)) A.sym = list.length ? list[0].symbol : null;
    const head = `<div class="ai-bar"><div class="ai-lang" role="group" aria-label="Language">${FC.languages.map((l) => `<button data-ai-lang="${l}" class="${l === lang ? "on" : ""}" lang="${l}">${LANG_NAMES[l]}</button>`).join("")}</div>
      <select data-ai-sym aria-label="${esc(u.asset)}">${(() => { let h = "", gname = ""; list.forEach((x) => { if (x.group !== gname) { if (gname) h += "</optgroup>"; h += `<optgroup label="${esc(x.group)}">`; gname = x.group; } h += `<option value="${esc(x.symbol)}"${x.symbol === A.sym ? " selected" : ""}>${esc(x.name)}</option>`; }); return h + (gname ? "</optgroup>" : ""); })()}</select></div>`;
    const provNames = { core: "FININTCORE", fcai: "FININTCORE AI", chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini" };
    const provBar = `<div class="ai-prov" role="tablist" dir="ltr">${Object.keys(provNames).map((k) => `<button role="tab" aria-selected="${k === A.prov}" data-ai-prov="${k}" class="${k === A.prov ? "on" : ""}">${provNames[k]}</button>`).join("")}</div>`;
    const wrap = (inner) => `<div class="ai" dir="${dirOf(lang)}" lang="${lang}"><div class="ai-brand">✨ ${esc(u.brand)}</div><div class="ai-tag">${esc(u.tagline)}</div>${provBar}${A.prov === "core" || A.prov === "fcai" ? head : `<div class="ai-bar">${head.slice(head.indexOf("<div class=\"ai-lang\""), head.indexOf("</div>", head.indexOf("<div class=\"ai-lang\"")) + 6)}</div>`}${inner}<div class="ai-disc">${esc(u.disclaimer)}</div></div>`;
    if (A.prov === "fcai" && window.AICORE) return wrap(window.AICORE.panel(lang));
    if (A.prov !== "core" && A.prov !== "fcai" && window.AICHAT) return wrap(window.AICHAT.panel(A.prov, lang));
    if (!list.length) return wrap(`<div class="empty">${esc(S.failed && S.failed.market ? u.noData : u.loading)}</div>`);
    const r = resultFor(A.sym);
    if (!r || !r.ok) return wrap(`<div class="empty">${esc(u.noData)}</div>`);
    const n = FC.narrate(r, lang), m = n.metrics;
    const up = (r.change || 0) >= 0;
    const ranges = `<div class="ai-ranges" dir="ltr">${Object.keys(RANGE_BARS).map((k) => `<button data-ai-range="${k}" class="${k === A.range ? "on" : ""}">${esc(u.range[k])}</button>`).join("")}</div>`;
    const legend = `<div class="ai-legend" dir="${dirOf(lang)}"><span><i style="border-color:#f0b429"></i>${esc(u.legend.sma20)}</span><span><i style="border-color:#b07cff"></i>${esc(u.legend.sma50)}</span><span><i style="border-color:#5aa9ff"></i>${esc(u.legend.bands)}</span><span><i style="border-color:#2ecc71;border-top-style:dashed"></i>${esc(u.legend.level)}</span></div>`;
    const tile = (k, v, cls) => `<div><small>${esc(u.metrics[k])}</small><b${cls ? ` class="${cls}"` : ""}>${esc(String(v))}</b></div>`;
    const metrics = `<div class="ai-metrics">${tile("price", m.price + (m.d1 ? " (" + m.d1 + "%)" : ""), up ? "up" : "dn")}${tile("rsi", m.rsi)}${tile("trend", m.trend)}${tile("align", m.align)}${tile("atr", m.atrPct)}${tile("pos", m.pos)}</div>`;
    const it = findItem(A.sym), fdate = new Intl.DateTimeFormat(locOf(lang), { day: "numeric", month: "short" });
    const titleCard = `<div class="ai-title" dir="${dirOf(lang)}">${iconHtml(A.sym, A.names[A.sym] || A.sym)}<div><b>${esc(A.names[A.sym] || A.sym)}</b><small dir="ltr">${esc(A.sym)}</small></div></div>`;
    const techEv = FC.events(S.series[A.sym], lang);
    const newsList = S.disc && S.disc.news ? S.disc.news[A.sym] : null;
    const techHtml = techEv.length ? `<ul>${techEv.map((e) => `<li><small>${esc(e.ago)}${e.t ? " · " + esc(fdate.format(new Date(e.t))) : ""}</small><br>${esc(e.text)}</li>`).join("")}</ul>` : `<div class="ai-note" style="padding:0 14px 12px">${esc(u.ev.noTech)}</div>`;
    const newsHtml = !S.disc ? `<div class="ai-note" style="padding:0 14px 12px">${esc(S.discBusy ? u.loading : u.ev.noNews)}</div>`
      : newsList && newsList.length ? `<ul class="ai-news">${newsList.map((n) => `<li dir="auto"><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><br><small>${esc(n.source || "")}${n.t ? " · " + esc(relTime(n.t, lang)) : ""}</small></li>`).join("")}</ul>` : `<div class="ai-note" style="padding:0 14px 12px">${esc(u.ev.noNews)}</div>`;
    const events = `<details class="ai-ev" open><summary>${esc(u.ev.title)}</summary><div class="ai-sub">${esc(u.ev.news)}</div>${newsHtml}<div class="ai-note" style="padding:0 14px 8px">${esc(u.ev.newsNote)}</div><div class="ai-sub">${esc(u.ev.tech)}</div>${techHtml}<div class="ai-note" style="padding:0 14px 12px">${esc(u.ev.techNote)}</div></details>`;
    const summary = `<div class="ai-card"><div class="ai-head">${esc(n.headline)}</div><div class="ai-note">${esc(n.agreement.note)}</div></div>`;
    const chips = Object.keys(u.chips).map((k) => `<button data-ai-chip="${k}">${esc(u.chips[k])}</button>`).join("");
    const msgs = [`<div class="ai-msg bot" dir="${dirOf(lang)}" lang="${lang}"><small>${esc(u.ai)}</small>${esc(u.greet)}</div>`].concat(A.msgs.map(msgHtml)).join("");
    const chat = `<div class="ai-card ai-chat"><div class="ai-msgs" id="aiMsgs" aria-live="polite">${msgs}${A.busy ? `<div class="ai-msg bot"><small>${esc(u.ai)}</small>…</div>` : ""}</div><div class="ai-chips">${chips}</div>
      <form class="ai-form" data-ai-form autocomplete="off"><input id="aiIn" type="text" enterkeyhint="send" placeholder="${esc(u.placeholder)}" aria-label="${esc(u.ask)}" value="${esc(A.draft)}"><button type="submit">${esc(u.send)}</button></form></div>`;
    const li = (arr) => `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    const det = (title, arr, open) => (arr && arr.length ? `<details${open ? " open" : ""}><summary>${esc(title)}</summary>${li(arr)}</details>` : "");
    const secs = det(u.sections.highlights, n.highlights, true) + n.sections.map((x) => det(x.title, x.items, false)).join("") + det(u.ev.scen, n.scenarios, true) + det(u.sections.cautions, n.cautions, false);
    return wrap(`${titleCard}<div class="ai-card ai-chart">${ranges}${chartSvg(A.sym, r, lang)}${legend}</div>${metrics}${summary}${events}${chat}${secs}`);
  };

  window.afterRenderAI = function () { const b = document.getElementById("aiMsgs"); if (b && A.msgs.length) b.scrollTop = b.scrollHeight; if (window.AICHAT) window.AICHAT.after(); if (window.AICORE) window.AICORE.after(); };

  // ------------------------------------------------------------ olaylar
  function setLang(l) { if (!FC.languages.includes(l)) return; A.lang = l; store("finint_lang", l); }
  function openAsset(sym) { A.sym = sym; store("finint_sym", sym); }

  async function ask(q) {
    q = String(q || "").trim(); if (!q || A.busy) return;
    const lang = A.lang; A.draft = "";
    A.msgs.push({ who: "me", lang: FC.detectLang(q, lang), text: q }); A.busy = true; render();
    let a;
    try {
      a = await FC.askAsync(q, { lang, result: resultFor(A.sym), symbol: A.sym, assets: assets(), resultFor });
    } catch (e) { a = { lang, reply: FC.strings(lang).noData }; }
    if (a.assetSwitch) openAsset(a.assetSwitch);
    if (a.langSwitch) setLang(a.langSwitch);
    A.msgs.push({ who: "bot", lang: a.lang || lang, text: a.reply });
    if (A.msgs.length > 60) A.msgs.splice(0, A.msgs.length - 60);
    A.busy = false; render();
    const inp = document.getElementById("aiIn"); if (inp && matchMedia("(hover:hover)").matches) inp.focus();
  }

  document.addEventListener("click", (e) => {
    const row = e.target.closest(".row[data-sym]");
    if (row) { openAsset(row.dataset.sym); A.prov = "core"; S.tab = "ai"; store("piyasa_tab", "ai"); window.scrollTo(0, 0); render(); return; }
    const t = e.target.closest("button"); if (!t || S.tab !== "ai") return;
    if (t.dataset.aiProv) { A.prov = t.dataset.aiProv; store("finint_prov", A.prov); render(); }
    else if (t.dataset.aiLang) { setLang(t.dataset.aiLang); render(); }
    else if (t.dataset.aiRange) { A.range = t.dataset.aiRange; store("finint_range", A.range); render(); }
    else if (t.dataset.aiChip) { const u = FC.strings(A.lang); ask(u.chips[t.dataset.aiChip]); }
  });
  document.addEventListener("keydown", (e) => { const row = e.target.closest && e.target.closest(".row[data-sym]"); if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); } });
  document.addEventListener("change", (e) => { if (e.target.matches && e.target.matches("[data-ai-sym]")) { openAsset(e.target.value); render(); } });
  document.addEventListener("input", (e) => { if (e.target.id === "aiIn") A.draft = e.target.value; });
  document.addEventListener("submit", (e) => { if (e.target.matches && e.target.matches("[data-ai-form]")) { e.preventDefault(); ask(document.getElementById("aiIn").value); } });

  // Dışarıdan kullanım: window.FININT_AI.setNarrator(async ({systemPrompt, structured, question, lang}) => "metin") ile isteğe bağlı dil modeli eklenebilir (çıktı yine yasaklı ifadeler için denetlenir).
  window.FININT_AI = { core: FC, setNarrator: FC.setNarrator, clearNarrator: FC.clearNarrator };
  if (S.tab === "ai") render();
})();
