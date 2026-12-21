"use strict";
/* Piyasa Ajanım (mobil): analiz motoru + arayüz. Hepsi telefonda çalışır; API anahtarı gerekmez. */

// ------------------------------------------------------------------ takip listesi
const GROUPS = [
  ["BIST", [["XU100.IS", "BIST 100", "BIST"], ["THYAO.IS", "THY", "BIST"], ["GARAN.IS", "Garanti BBVA", "BIST"],
            ["AKBNK.IS", "Akbank", "BIST"], ["ASELS.IS", "Aselsan", "BIST"], ["EREGL.IS", "Ereğli Demir Çelik", "BIST"]]],
  ["Döviz & Emtia", [["USDTRY=X", "USD/TRY", "TRY"], ["EURTRY=X", "EUR/TRY", "TRY"], ["GC=F", "Altın (ons)", "ALTIN"],
                     ["BZ=F", "Brent Petrol", "PETROL"], ["DX-Y.NYB", "Dolar Endeksi (DXY)", "DXY"]]],
  ["Kripto", [["BTC-USD", "Bitcoin", "KRIPTO"], ["ETH-USD", "Ethereum", "KRIPTO"], ["SOL-USD", "Solana", "KRIPTO"]]],
  ["ABD Piyasası", [["^GSPC", "S&P 500", "ABD"], ["^IXIC", "Nasdaq", "ABD"], ["^VIX", "VIX (Korku Endeksi)", "VIX"],
                    ["^TNX", "ABD 10Y Tahvil Faizi", "FAIZ"], ["NVDA", "Nvidia", "ABD"], ["AAPL", "Apple", "ABD"]]],
];
const SCENARIO_ASSETS = [["XU100.IS", "BIST"], ["USDTRY=X", "TRY"], ["BTC-USD", "KRIPTO"], ["GC=F", "ALTIN"]];
const KEY_NAMES = { BIST: "Borsa İstanbul", TRY: "TL / kur", KRIPTO: "Kripto", ALTIN: "Altın", PETROL: "Petrol", ABD: "ABD hisseleri", DXY: "Dolar endeksi" };
const SYMBOL_RE = /^[A-Za-z0-9.^=\-]{1,20}$/;

// ------------------------------------------------------------------ haber kuralları
// w: önem (3 yüksek, 2 orta, 1 düşük) · risk: +1 risk iştahını artırır, -1 azaltır · ctx: başlıkta geçen varlığa göre yön
const RULES = [
  { ad: "Faiz indirimi", w: 3, risk: 1, pat: "faiz indir|faiz kes|rate cut|cuts? (interest )?rates|dovish|easing",
    etki: "Faiz indirimi beklentisi risk iştahını ve hisseleri destekler, doları baskılayabilir.",
    assets: { BIST: 1, KRIPTO: 1, ALTIN: 1, ABD: 1, DXY: -1 } },
  { ad: "Faiz artırımı / sıkı para politikası", w: 3, risk: -1, pat: "faiz art[ıi]r|rate hike|raises? (interest )?rates|hawkish|higher for longer",
    etki: "Sıkı para politikası riskli varlıklar için baskı yaratır, doları destekler.",
    assets: { BIST: -1, KRIPTO: -1, ALTIN: -1, ABD: -1, DXY: 1 } },
  { ad: "Merkez bankası / karar günü", w: 3, risk: 0, pat: "\\bfed\\b|fomc|tcmb|merkez bankas|\\bppk\\b|powell|karahan|ecb\\b|lagarde",
    etki: "Karar ve konuşma günlerinde fiyat oynaklığı artar; sürpriz yönü belirler.", assets: {} },
  { ad: "Enflasyon verisi", w: 2, risk: 0, pat: "enflasyon|inflation|\\bcpi\\b|\\bppi\\b|t[üu]fe|[üu]fe\\b",
    etki: "Enflasyon verisi faiz beklentilerini değiştirir: beklentiden yüksekse risk varlıklarına negatif, düşükse pozitif.", assets: {} },
  { ad: "Jeopolitik gerilim", w: 3, risk: -1, pat: "sava[sş]|sald[ıi]r[ıi]|çat[ıi][sş]ma|gerilim|füze|missile|\\bwar\\b|airstrike|sanction|yapt[ıi]r[ıi]m|tension",
    etki: "Jeopolitik gerilimde genelde altın ve petrol yükselir, hisse ve kripto zayıflar.",
    assets: { ALTIN: 1, PETROL: 1, BIST: -1, KRIPTO: -1, ABD: -1 } },
  { ad: "Gerilim azalması", w: 3, risk: 1, pat: "ate[sş]kes|ceasefire|peace deal|bar[ıi][sş] anla[sş]mas|de-?escalat|gerilim(?: ?i)? azal",
    etki: "Gerilimin azalması risk iştahını artırır; altın ve petrol genelde geri çekilir.",
    assets: { ALTIN: -1, PETROL: -1, BIST: 1, KRIPTO: 1, ABD: 1 } },
  { ad: "Petrol / OPEC", w: 2, risk: 0, pat: "opec|petrol|brent|oil price|crude",
    etki: "Petrol hareketi enflasyon ve TL üzerinde etkili; THY gibi enerji maliyeti yüksek hisseleri etkiler.", assets: {} },
  { ad: "Kripto olumsuz gelişme", w: 2, risk: 0,
    pat: "(crypto|kripto|bitcoin|exchange|borsa).{0,40}(hack|exploit|ban|yasak|liquidat|tasfiye|lawsuit|dava)|(hack|exploit|yasak|liquidation).{0,40}(crypto|kripto|bitcoin)",
    etki: "Kripto piyasasında güven kaybı yaratabilecek bir gelişme.", assets: { KRIPTO: -1 } },
  { ad: "Kripto gündemi", w: 1, risk: 0, pat: "bitcoin|ethereum|kripto|crypto|\\betf\\b", etki: "Kripto ile ilgili gündem.", assets: {} },
  { ad: "Güçlü yükseliş / rekor", w: 2, risk: 1, ctx: 1, pat: "rekor k[ıi]r|record high|all-time high|\\brally\\b|surge|soar|y[üu]kseli[sş]e ge[çc]|jump",
    etki: "Güçlü yükseliş haberi; momentum var ama aşırı ısınma riski de artar.", assets: {} },
  { ad: "Sert düşüş / panik", w: 3, risk: -1, ctx: -1, pat: "crash|plunge|sell-?off|tumble|sert d[üu][sş]|çöküş|panik|krizi?\\b|crisis|devre kesici|slump",
    etki: "Sert düşüş veya panik haberi; kısa vadede oynaklık ve risk kaçışı artabilir.", assets: {} },
  { ad: "Ticaret savaşı / gümrük vergisi", w: 2, risk: -1, pat: "tariff|g[üu]mr[üu]k vergi|trade war|ticaret sava",
    etki: "Gümrük vergisi ve ticaret gerilimi küresel büyüme beklentilerini ve riskli varlıkları baskılar.",
    assets: { BIST: -1, ABD: -1, KRIPTO: -1 } },
  { ad: "Kur / TL gelişmesi", w: 2, risk: 0, pat: "dolar/tl|usd/try|kur şoku|deval[üu]asyon|lira (?:slump|record|weak)|dolar rekor|tl'?de de[ğg]er kayb",
    etki: "TL'de sert hareket olasılığı; ithalatçı ve dövizli borcu olan şirketler etkilenir.", assets: { TRY: 1 } },
  { ad: "Bilanço / kâr", w: 1, risk: 0, pat: "bilanço|earnings|net kâr|net kar|profit|revenue",
    etki: "Bilanço haberi, ilgili hissede tek başına fiyat hareketi yaratabilir.", assets: {} },
];
const CTX_WORDS = {
  BIST: "borsa|bist|xu100|hisse|istanbul", KRIPTO: "bitcoin|\\bbtc\\b|crypto|kripto|ethereum|\\beth\\b",
  ALTIN: "gold|alt[ıi]n", PETROL: "\\boil\\b|petrol|brent|crude", TRY: "dolar|lira|\\btl\\b|kur\\b",
  ABD: "s&p|nasdaq|wall street|\\bdow\\b|stocks?\\b|us stocks",
};
RULES.forEach((r) => { r.rx = new RegExp(r.pat, "i"); });
const CTX_RX = Object.fromEntries(Object.entries(CTX_WORDS).map(([k, v]) => [k, new RegExp(v, "i")]));

// ------------------------------------------------------------------ yardımcılar
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n, d = 2) => (n == null || isNaN(n) ? "–" : Number(n).toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pdec = (p) => (p < 10 ? 4 : 2);
const fpct = (x) => (x == null ? "–" : `%${x >= 0 ? "+" : ""}${nf(x, 2)}`);
const pctChange = (a, b) => (b ? Math.round(((a - b) / b) * 10000) / 100 : null);
const pc = (x) => (x == null ? `<span class="sub">–</span>` : `<span class="${x >= 0 ? "up" : "down"}">${fpct(x)}</span>`);
// Türkiye saatiyle, her cihazda aynı biçim: "15.12 22:13" ve "22:13"
const partsFmt = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Istanbul" });
const parts = (d) => Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
const timeFmt = { format: (d) => { const p = parts(d); return `${p.day}.${p.month} ${p.hour}:${p.minute}`; } };
const clockFmt = { format: (d) => { const p = parts(d); return `${p.hour}:${p.minute}`; } };

function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* depolama kapalı olabilir */ } }
function load(key, def) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; } }

// ------------------------------------------------------------------ göstergeler
const sma = (c, n) => (c.length >= n ? c.slice(-n).reduce((a, b) => a + b, 0) / n : null);
function rsi(c, n = 14) {
  if (c.length < n + 1) return null;
  let g = 0, l = 0;
  for (let i = c.length - n; i < c.length; i++) { const d = c[i] - c[i - 1]; g += Math.max(d, 0); l += Math.max(-d, 0); }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
function dailyVol(c, n = 20) {
  if (c.length < n + 1) return null;
  const r = [];
  for (let i = c.length - n; i < c.length; i++) if (c[i - 1]) r.push(c[i] / c[i - 1] - 1);
  if (r.length <= 3) return null;
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length);
}

function parseQuote(symbol, name, key, raw) {
  const out = { symbol, name, key };
  try {
    const res = raw.chart.result[0];
    const closes = res.indicators.quote[0].close.filter((c) => c != null);
    const meta = res.meta || {};
    const price = meta.regularMarketPrice || closes[closes.length - 1];
    if (!isFinite(price)) throw new Error("fiyat yok");
    const prev = closes.length >= 2 ? closes[closes.length - 2] : meta.chartPreviousClose;
    const weekRef = closes.length >= 6 ? closes[closes.length - 6] : closes[0];
    const monthRef = closes.length >= 22 ? closes[closes.length - 22] : closes[0];
    const r = rsi(closes);
    Object.assign(out, {
      price, day: pctChange(price, prev), week: pctChange(price, weekRef), month: pctChange(price, monthRef),
      spark: closes.slice(-22).map((c) => Math.round(c * 1e4) / 1e4),
      rsi: r == null ? null : Math.round(r * 10) / 10, sma20: sma(closes, 20), sma50: sma(closes, 50), vol: dailyVol(closes),
    });
  } catch (e) { out.error = "veri alınamadı"; }
  return out;
}

// FININTCORE için mum serisi (zaman, açılış, yüksek, düşük, kapanış, hacim). Eski veri biçiminde yalnızca kapanış olabilir.
function extractSeries(raw) {
  try {
    const res = raw.chart.result[0], q = res.indicators.quote[0], n = q.close.length;
    const ts = res.timestamp || [];
    const has = (k) => Array.isArray(q[k]) && q[k].length === n;
    const hasT = ts.length === n, o = has("open"), h = has("high"), l = has("low"), v = has("volume");
    const out = { t: [], c: [] }; if (o && h && l) { out.o = []; out.h = []; out.l = []; } if (v) out.v = [];
    const r4 = (x) => Math.round(x * 1e4) / 1e4;
    for (let i = 0; i < n; i++) {
      const c = q.close[i]; if (c == null || !isFinite(c)) continue;
      out.c.push(r4(c)); out.t.push(hasT ? ts[i] * 1000 : null);
      if (out.o) { out.o.push(q.open[i] == null ? r4(c) : r4(q.open[i])); out.h.push(q.high[i] == null ? r4(c) : r4(q.high[i])); out.l.push(q.low[i] == null ? r4(c) : r4(q.low[i])); }
      if (out.v) out.v.push(q.volume[i] == null ? 0 : Math.round(q.volume[i]));
    }
    return out.c.length >= 2 ? out : null;
  } catch (e) { return null; }
}

// ------------------------------------------------------------------ haberler
function classify(title) {
  const t = title.replace(/İ/g, "i");
  const hits = RULES.filter((r) => r.rx.test(t));
  if (!hits.length) return { importance: 0, tags: [], etki: [], assets: {}, risk: 0 };
  const ctx = Object.keys(CTX_RX).filter((k) => CTX_RX[k].test(t));
  const assets = {}; const etki = []; let risk = 0;
  for (const r of hits) {
    for (const [k, d] of Object.entries(r.assets)) assets[k] = (assets[k] || 0) + d;
    if (r.ctx) for (const k of ctx) assets[k] = (assets[k] || 0) + r.ctx;
    if (r.risk) risk += r.risk;
    etki.push(r.etki);
  }
  const w = Math.max(...hits.map((r) => r.w));
  return { importance: w + (hits.length > 1 ? 0.5 : 0), tags: hits.map((r) => r.ad), etki: etki.slice(0, 2), assets, risk: Math.max(-1, Math.min(1, risk)) };
}

function parseFeed(xmlText) {
  const items = [];
  try {
    const doc = new DOMParser().parseFromString(xmlText, "text/xml");
    doc.querySelectorAll("item").forEach((it) => {
      let title = (it.querySelector("title")?.textContent || "").trim();
      const link = (it.querySelector("link")?.textContent || "").trim();
      const source = (it.querySelector("source")?.textContent || "").trim();
      if (source && title.endsWith(" - " + source)) title = title.slice(0, -source.length - 3);
      const dt = new Date(it.querySelector("pubDate")?.textContent || "");
      if (title) items.push({ title, link, source, dt: isNaN(dt) ? null : dt });
    });
  } catch (e) { /* bozuk yanıt: boş liste */ }
  return items.slice(0, 12);
}

function buildNews(feeds, now = new Date()) {
  const seen = new Set(); const merged = [];
  for (const batch of feeds) for (const n of batch) {
    const k = n.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").slice(0, 60);
    if (seen.has(k)) continue;
    seen.add(k); merged.push(n);
  }
  merged.sort((a, b) => (b.dt ? b.dt.getTime() : 0) - (a.dt ? a.dt.getTime() : 0));
  return merged.slice(0, 40).map((n) => ({
    title: n.title, link: n.link, source: n.source, ...classify(n.title),
    time: n.dt ? timeFmt.format(n.dt) : "", age_h: n.dt ? Math.round(((now - n.dt) / 36e5) * 10) / 10 : 99,
  }));
}

// ------------------------------------------------------------------ analiz motoru
function assess(it) {
  const p = it.price, s20 = it.sma20, s50 = it.sma50;
  let score = 0; const notes = [];
  if (s20) score += p > s20 ? 1 : -1;
  if (s20 && s50) score += s20 > s50 ? 1 : -1;
  const wk = it.week;
  if (wk != null) score += wk > 1 ? 1 : wk < -1 ? -1 : 0;
  const r = it.rsi;
  if (r != null) {
    if (r >= 70) { notes.push(`RSI ${Math.round(r)}: aşırı alım bölgesinde (gösterge eşiğinin üstünde)`); score -= 0.5; }
    else if (r <= 30) { notes.push(`RSI ${Math.round(r)}: aşırı satım bölgesinde (gösterge eşiğinin altında)`); score += 0.5; }
  }
  if (it.vol && it.day != null && it.vol > 0 && Math.abs(it.day / (it.vol * 100)) >= 2) {
    notes.push(`Günlük hareket (${fpct(it.day)}) normalin çok üstünde`);
  }
  const label = score >= 2.5 ? "Teknik yapı: belirgin yukarı yönlü" : score >= 1 ? "Teknik yapı: yukarı yönlü" : score <= -2.5 ? "Teknik yapı: belirgin aşağı yönlü" : score <= -1 ? "Teknik yapı: aşağı yönlü" : "Teknik yapı: yatay / kararsız";
  return { score, label, notes };
}

function riskAppetite(flat, newsRisk) {
  let score = 0; const why = [];
  const vix = flat["^VIX"];
  if (vix) {
    if (vix.price > 25) { score -= 2; why.push(`VIX ${nf(vix.price, 1)} ile yüksek (korku var)`); }
    else if (vix.price > 20) { score -= 1; why.push(`VIX ${nf(vix.price, 1)} ile yükselmiş`); }
    else if (vix.price < 15) { score += 1; why.push(`VIX ${nf(vix.price, 1)} ile düşük (sakin piyasa)`); }
    if ((vix.day || 0) > 10) { score -= 1; why.push("VIX bugün sert yükseldi"); }
  }
  for (const [sym, nm] of [["^GSPC", "S&P 500"], ["BTC-USD", "Bitcoin"]]) {
    const it = flat[sym];
    if (it && it.day != null) {
      if (it.day > 0.5) { score += 1; why.push(`${nm} yükselişte (${fpct(it.day)})`); }
      else if (it.day < -0.5) { score -= 1; why.push(`${nm} düşüşte (${fpct(it.day)})`); }
    }
  }
  if (newsRisk) { score += newsRisk; why.push("Haber akışı risk iştahını " + (newsRisk > 0 ? "destekliyor" : "baskılıyor")); }
  const label = score >= 2 ? "Güçlü" : score === 1 ? "Olumlu" : score <= -2 ? "Zayıf" : score === -1 ? "Olumsuz" : "Karışık";
  return { score, label, why };
}

function buildAnalysis(market, news, now = new Date()) {
  const flat = {};
  market.groups.forEach((g) => g.items.forEach((it) => { if (!it.error) flat[it.symbol] = it; }));
  const assessed = {};
  Object.entries(flat).forEach(([s, it]) => { assessed[s] = assess(it); });

  const keyNews = {};
  const impNews = news.items.filter((n) => n.importance >= 2);
  for (const n of impNews) {
    const wt = n.age_h <= 24 ? 1 : 0.5;
    for (const [k, d] of Object.entries(n.assets)) if (d) keyNews[k] = (keyNews[k] || 0) + (d > 0 ? 1 : -1) * wt;
  }
  let newsRisk = 0;
  const recent = impNews.filter((n) => n.age_h <= 24 && n.risk);
  if (recent.length) { const s = recent.reduce((a, n) => a + n.risk, 0); newsRisk = s >= 2 ? 1 : s <= -2 ? -1 : 0; }
  const risk = riskAppetite(flat, newsRisk);

  const topNews = [...impNews].sort((a, b) => b.importance - a.importance || a.age_h - b.age_h).slice(0, 6).map((n) => ({
    title: n.title, link: n.link, source: n.source, time: n.time, importance: n.importance >= 3 ? "Yüksek" : "Orta",
    tags: n.tags, etki: n.etki,
    etkilenen: Object.entries(n.assets).filter(([k, d]) => d && KEY_NAMES[k]).map(([k]) => ({ ad: KEY_NAMES[k] })),
  }));
  const movers = Object.values(flat).filter((it) => it.day != null && it.symbol !== "^TNX").sort((a, b) => Math.abs(b.day) - Math.abs(a.day)).slice(0, 4);

  const summary = [`Risk iştahı: ${risk.label.toLowerCase()}.` + (risk.why.length ? " " + risk.why.slice(0, 3).join("; ") + "." : "")];
  if (movers.length) summary.push("Öne çıkan hareketler: " + movers.map((m) => `${m.name} ${fpct(m.day)}`).join(", ") + ".");
  summary.push(topNews.length
    ? `Son 2 günde piyasayı oynatabilecek ${impNews.length} haber tespit edildi; en önemlisi: “${topNews[0].title}”.`
    : "Şu an piyasayı belirgin şekilde oynatacak bir haber tespit edilmedi.");

  const scenarios = [];
  for (const [sym, key] of SCENARIO_ASSETS) {
    const it = flat[sym]; if (!it) continue;
    const a = assessed[sym];
    const net = keyNews[key] || 0;
    const vol = it.vol || 0.01;
    const why = [...a.notes];
    if (net >= 1) why.push("Haber akışında bu varlıkla ilişkili olumlu başlıklar öne çıkıyor"); else if (net <= -1) why.push("Haber akışında bu varlıkla ilişkili olumsuz başlıklar öne çıkıyor");
    scenarios.push({ name: it.name, symbol: sym, price: it.price, label: a.label, low: it.price * (1 - vol), high: it.price * (1 + vol), why });
  }

  const assets = market.groups.map((g) => ({
    group: g.name,
    items: g.items.filter((it) => !it.error && !["^VIX", "^TNX"].includes(it.symbol)).map((it) => ({ name: it.name, label: assessed[it.symbol].label, rsi: it.rsi })),
  }));

  const watch = []; const seenTags = new Set();
  for (const n of impNews) for (const t of n.tags) {
    if (["Merkez bankası / karar günü", "Enflasyon verisi", "Petrol / OPEC"].includes(t) && !seenTags.has(t)) {
      seenTags.add(t); watch.push(`${t}: haber akışında öne çıkıyor. Açıklama saatlerinde oynaklık artabilir.`);
    }
  }
  for (const it of Object.values(flat)) {
    if (it.rsi != null && !["^VIX", "^TNX"].includes(it.symbol) && (it.rsi >= 70 || it.rsi <= 30)) {
      watch.push(`${it.name}: RSI ${Math.round(it.rsi)} (${it.rsi >= 70 ? "aşırı alım" : "aşırı satım"} bölgesi).`);
    }
  }
  const vix = flat["^VIX"];
  if (vix && vix.price > 20) watch.push(`VIX ${nf(vix.price, 1)}: korku endeksi yüksek, global risk iştahını izle.`);
  const usd = flat["USDTRY=X"];
  if (usd && usd.day != null && Math.abs(usd.day) >= 1) watch.push(`USD/TRY bugün ${fpct(usd.day)} oynadı, TL tarafında olağandışı hareket var.`);
  if (!watch.length) watch.push("Belirgin bir uyarı yok; ana başlıklar: haber akışı ve VIX.");

  return { updated: clockFmt.format(now), risk, summary, keyNews: topNews, scenarios, assets, watch: watch.slice(0, 8) };
}

function buildPrompt(market, news) {
  const L = ["Aşağıdaki güncel piyasa verisine ve haberlere bakarak kısa vadeli (1-3 gün) bir analiz yap. BIST, USD/TRY, altın ve Bitcoin için verilerin ve teknik göstergelerin ne gösterdiğini yorumla; piyasayı oynatabilecek haberleri ve ilişkili varlıkları açıkla. Sadece bu verilere dayan, uydurma. Fiyat tahmini, hedef fiyat, olasılık yüzdesi veya al/sat/tut önerisi verme; yatırım tavsiyesi verme.", "",
    `Zaman (Türkiye): ${timeFmt.format(new Date())}`, "", "FİYATLAR (gün / hafta / ay):"];
  market.groups.forEach((g) => g.items.forEach((it) => {
    if (it.error) return;
    L.push(`- ${it.name}: ${nf(it.price, 4)} | ${fpct(it.day)} / ${fpct(it.week)} / ${fpct(it.month)}` + (it.rsi != null ? ` | RSI ${it.rsi}` : ""));
  }));
  L.push("", "SON HABER BAŞLIKLARI:");
  news.items.slice(0, 25).forEach((n) => L.push(`- [${n.time}] ${n.title} (${n.source})`));
  return L.join("\n");
}

// ------------------------------------------------------------------ veri çekme
const S = { tab: load("piyasa_tab", "piyasa"), market: null, news: null, analysis: null, newsFilter: "hepsi", marketAt: 0, newsAt: 0, stale: false, busy: false, custom: load("piyasa_ozel", []), series: load("finint_series", {}), disc: load("finint_disc", null), discBusy: false, discErr: "", evren: load("finint_evren", null), icons: load("finint_icons", true) };

function allSymbols() {
  const groups = GROUPS.map(([name, items]) => ({ name, items: items.map(([symbol, nm, key]) => ({ symbol, name: nm, key })) }));
  if (S.custom.length) groups.push({ name: "Özel", items: S.custom.map((c) => ({ symbol: c.symbol, name: c.name || c.symbol, key: "OZEL" })) });
  return groups;
}

// ------------------------------------------------------------------ veri katmanı (kendi sunucumuz yok)
// Tarayıcılar Yahoo Finance ve Google News'ten doğrudan veri çekemez (CORS engeli). Bu yüzden istekler, herkese açık
// ücretsiz "CORS aracı" servislerinden geçirilir. Bu servislerin istek sınırı düşüktür: istekleri yavaşlatır,
// çalışan servisi hatırlar, çalışmayanı atlarız. İstersen Ayarlar'dan kendi aracı adresini de girebilirsin.
const PROXIES = [
  { id: "ct", f: (u) => "https://api.codetabs.com/v1/proxy/?quest=" + encodeURIComponent(u) },
  { id: "ao", f: (u) => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u) },
  { id: "cp", f: (u) => "https://corsproxy.io/?url=" + encodeURIComponent(u) },
];
const MAX_PARALLEL = 3, TRY_TIMEOUT_MS = 8000;
const GAP_MS = { ct: 250, ao: 3100, cp: 600, own: 250 }; // allorigins dakikada ~20 isteğe izin veriyor
const NET = { active: 0, queue: [], nextSlot: 0, good: load("piyasa_px", "") };

// En fazla 3 istek aynı anda; iki isteğin başlangıcı arasında, çalışan servisin sınırına uygun bir bekleme.
function netGate(fn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      NET.active++;
      const slot = Math.max(Date.now(), NET.nextSlot);
      NET.nextSlot = slot + (GAP_MS[NET.good] || 250);
      if (slot > Date.now()) await new Promise((r) => setTimeout(r, slot - Date.now()));
      fn().then(resolve, reject).finally(() => { NET.active--; const nx = NET.queue.shift(); if (nx) nx(); });
    };
    if (NET.active < MAX_PARALLEL) run(); else NET.queue.push(run);
  });
}

function proxyList() {
  const list = [];
  const own = load("piyasa_proxy", "");
  if (typeof own === "string" && own.includes("{url}")) list.push({ id: "own", f: (u) => own.replace("{url}", encodeURIComponent(u)) });
  PROXIES.forEach((p) => list.push(p));
  list.sort((a, b) => (a.id === NET.good ? -1 : 0) - (b.id === NET.good ? -1 : 0));
  return list;
}

// Hedef adresi sırayla her aracıdan dener; ilk geçerli yanıtı döndürür, hiçbiri olmazsa null.
async function viaProxy(target, isValid) {
  for (const p of proxyList()) {
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), TRY_TIMEOUT_MS);
    try {
      const r = await fetch(p.f(target), { signal: ctl.signal, cache: "no-store" });
      if (!r.ok) continue;
      const t = await r.text();
      if (isValid(t)) { if (NET.good !== p.id) { NET.good = p.id; store("piyasa_px", p.id); } return t; }
    } catch (e) { /* bu aracı yanıt vermedi, sıradakini dene */ }
    finally { clearTimeout(tm); }
  }
  return null;
}

const isYahoo = (t) => { const x = t.trim(); return x.startsWith("{") && x.includes('"chart"'); };
const isRss = (t) => t.includes("<item>") || t.includes("<item ");

async function quote(sym, gateState) {
  if (gateState.open) return null; // hiçbir aracı çalışmıyor: kalan istekleri boşuna bekletme
  const t = await viaProxy(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1y`, isYahoo);
  if (t) { gateState.ok++; try { return JSON.parse(t); } catch (e) { return null; } }
  gateState.fail++;
  if (!gateState.ok && gateState.fail >= 4) gateState.open = true;
  return null;
}

async function fetchQuotes(symbols) {
  const st = { ok: 0, fail: 0, open: false };
  const res = await Promise.all(symbols.map((s) => netGate(() => quote(s, st))));
  const map = {};
  symbols.forEach((s, i) => { map[s] = res[i]; });
  return map;
}

// ------------------------------------------------------------------ hazır veri (GitHub'ın topladığı dosya)
// Fiyat ve haberleri GitHub her 15 dakikada bir toplayıp depodaki "veri" dalına yazar (bkz. OKU-BENI.md).
// Uygulama önce bu dosyayı okur; olmazsa yukarıdaki aracı servislere döner.
const SNAP = { err: "", at: 0 };
function snapshotUrl() {
  const own = load("piyasa_snap_url", "");
  if (typeof own === "string" && /^https:\/\//.test(own)) return own;
  const h = location.hostname;
  if (h.endsWith(".github.io")) {
    const repo = location.pathname.split("/")[1];
    if (repo) return `https://raw.githubusercontent.com/${h.split(".")[0]}/${repo}/veri/veri.json`;
  }
  return null;
}
async function fetchSnapshot() {
  const u = snapshotUrl();
  if (!u) { SNAP.err = "adres belirlenemedi"; return null; }
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(u + (u.includes("?") ? "&" : "?") + "t=" + Math.floor(Date.now() / 60000), { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) { SNAP.err = r.status === 404 ? "veri dosyası henüz oluşmamış (GitHub'da Actions → Veri Topla çalıştı mı?)" : "HTTP " + r.status; return null; }
    const j = await r.json();
    if (!j || !j.quotes || !j.at) { SNAP.err = "veri dosyası bozuk"; return null; }
    SNAP.err = ""; SNAP.at = j.at;
    return j;
  } catch (e) { SNAP.err = "veri dosyasına ulaşılamadı"; return null; }
  finally { clearTimeout(tm); }
}

async function loadMarket(snap) {
  const groups = allSymbols();
  const symbols = groups.flatMap((g) => g.items.map((i) => i.symbol));
  const map = {};
  if (snap) {
    // Hazır veri dosyasında olanlar oradan; dosyada hiç yer almayanlar (kendi eklediğin semboller) aracı servislerle, en fazla 15 sn beklenerek
    symbols.forEach((s) => { if (snap.quotes[s]) map[s] = snap.quotes[s]; });
    const extra = symbols.filter((s) => !(s in snap.quotes));
    if (extra.length) Object.assign(map, await Promise.race([fetchQuotes(extra), new Promise((r) => setTimeout(() => r({}), 15000))]));
  } else {
    Object.assign(map, await fetchQuotes(symbols));
  }
  const out = groups.map((g) => ({ name: g.name, items: g.items.map((i) => parseQuote(i.symbol, i.name, i.key, map[i.symbol])) }));
  const ok = out.some((g) => g.items.some((i) => !i.error));
  if (!ok) throw new Error("piyasa verisi alınamadı");
  const series = {}; symbols.forEach((s) => { const x = map[s] ? extractSeries(map[s]) : null; if (x) series[s] = x; });
  return { groups: out, at: snap ? snap.at : 0, series };
}

const NEWS_QUERIES = [
  ["borsa istanbul OR dolar TL OR TCMB faiz kararı", "tr"],
  ["Türkiye ekonomi enflasyon", "tr"],
  ["Fed interest rate OR inflation OR stock market", "en"],
  ["bitcoin OR crypto market", "en"],
  ["oil prices OR gold prices OR geopolitics markets", "en"],
];

async function loadNews(snap) {
  if (snap && Array.isArray(snap.feeds) && snap.feeds.some(Boolean)) {
    const items = buildNews(snap.feeds.map((x) => (x ? parseFeed(x) : [])));
    if (items.length) return { items, at: snap.at };
  }
  const feeds = await Promise.all(NEWS_QUERIES.map(([q, lang]) => netGate(async () => {
    const loc = lang === "tr" ? { hl: "tr", gl: "TR", ceid: "TR:tr" } : { hl: "en-US", gl: "US", ceid: "US:en" };
    const u = "https://news.google.com/rss/search?" + new URLSearchParams({ q: q + " when:2d", ...loc });
    const t = await viaProxy(u, isRss);
    return t ? parseFeed(t) : [];
  })));
  const items = buildNews(feeds);
  if (!items.length) throw new Error("haber alınamadı");
  return { items, at: 0 };
}

async function loadAll() {
  if (S.busy) return;
  S.busy = true; $("#refresh").classList.add("spin");
  const snap = await fetchSnapshot();
  const [m, n] = await Promise.allSettled([loadMarket(snap), loadNews(snap)]);
  const now = Date.now();
  if (m.status === "fulfilled") {
    const { series, ...mk } = m.value; S.market = mk; S.marketAt = mk.at || now;
    if (series && Object.keys(series).length) { S.series = { ...S.series, ...series }; store("finint_series", S.series); }
  }
  if (n.status === "fulfilled") { S.news = n.value; S.newsAt = n.value.at || now; }
  S.failed = { market: m.status !== "fulfilled", news: n.status !== "fulfilled" };
  // 90 dakikadan eski veri ya da başarısız yükleme: uyarı göster
  S.stale = S.failed.market || S.failed.news || now - Math.min(S.marketAt || 0, S.newsAt || 0) > 90 * 60000;
  if (S.market && S.news) {
    S.analysis = buildAnalysis(S.market, S.news);
    store("piyasa_snap", { market: S.market, news: S.news, marketAt: S.marketAt, newsAt: S.newsAt });
  }
  S.busy = false; $("#refresh").classList.remove("spin");
  render();
  if (S.tab === "kesfet" || S.tab === "ai") ensureDisc();
}

// ------------------------------------------------------------------ arayüz
function spark(vals, up) {
  if (!vals || vals.length < 2) return "";
  const w = 64, h = 26, mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - ((v - mn) / r) * h).toFixed(1)}`).join(" ");
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${up ? "#2ecc71" : "#ff5c5c"}" stroke-width="1.6" points="${pts}"/></svg>`;
}

// ---- simgeler: şirketlerde site simgesi (Google favicon servisi), olmazsa/kapalıysa baş harf; FOREX'te bayrak
function evMap() {
  const m = {};
  if (S.evren) { Object.entries(S.evren.main || {}).forEach(([k, v]) => { m[k] = v; }); (S.evren.groups || []).forEach((g) => g.items.forEach((it) => { m[it.symbol] = it; })); }
  return m;
}
function initials(name) {
  const w = String(name || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return (w.length >= 2 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)).toLocaleUpperCase("tr");
}
function iconHtml(symbol, name) {
  const e = evMap()[symbol] || {};
  const txt = e.flag || e.glyph || initials(name);
  const small = e.flag ? " flag" : txt.length > 2 ? " sm" : "";
  const img = S.icons && e.domain && /^[a-z0-9.-]+$/i.test(e.domain)
    ? `<img src="https://www.google.com/s2/favicons?domain=${esc(e.domain)}&sz=64" alt="" loading="lazy" referrerpolicy="no-referrer" onload="if(this.naturalWidth<32)this.remove()" onerror="this.remove()">` : "";
  return `<span class="ico${small}" aria-hidden="true">${esc(txt)}${img}</span>`;
}
async function loadEvren() {
  try {
    const r = await fetch("evren.json", { cache: "no-cache" }); if (!r.ok) return;
    const j = await r.json(); if (!j || !j.groups) return;
    S.evren = j; store("finint_evren", j); render();
  } catch (e) { /* çevrimdışı: kayıtlı liste kullanılır */ }
}

function rowHtml(it) {
  return it.error
    ? `<div class="row"><div class="l"><div class="nm">${esc(it.name)}</div><div class="sub">${esc(it.error)}</div></div></div>`
    : `<div class="row tap" data-sym="${esc(it.symbol)}" role="button" tabindex="0">${iconHtml(it.symbol, it.name)}<div class="l"><div class="nm">${esc(it.name)}</div>
        <div class="sub">hafta ${pc(it.week)} · ay ${pc(it.month)}${it.rsi != null ? " · RSI " + Math.round(it.rsi) : ""}</div></div>
        ${spark(it.spark, (it.month || 0) >= 0)}
        <div class="r"><div class="pr">${nf(it.price, pdec(it.price))}</div><div class="chg">${pc(it.day)}</div></div></div>`;
}

function viewMarket() {
  if (!S.market) return S.failed && S.failed.market ? `<div class="empty">Veriler alınamadı. Hazır veri dosyası okunamadı ve yedek servislere de ulaşılamadı. Birkaç dakika sonra sağ üstteki yenile düğmesine bas.</div>` : `<div class="empty">Piyasa verisi bekleniyor…</div>`;
  return `<div class="sub" style="margin-bottom:6px">Bir satıra dokun: grafik, önemli olaylar ve senaryolar açılır.</div>` + S.market.groups.map((g) => `<h2>${esc(g.name)}</h2>` + g.items.map(rowHtml).join("")).join("");
}

// ---- Keşfet: orta ölçekli şirketler ve FOREX (hazır veri dosyası kesfet.json, yalnızca bu sekme açılınca yüklenir)
function discoverUrl() {
  const u = snapshotUrl();
  return u && /veri\.json$/.test(u) ? u.replace(/veri\.json$/, "kesfet.json") : null;
}
async function loadDisc() {
  if (S.discBusy) return;
  const u = discoverUrl(); if (!u) { S.discErr = "adres belirlenemedi"; return; }
  S.discBusy = true; S.discErr = ""; if (S.tab === "kesfet" || S.tab === "ai") render();
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(u + "?t=" + Math.floor(Date.now() / 60000), { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(r.status === 404 ? "veri dosyası henüz oluşmamış (GitHub'da Actions → Veri Topla bir kez çalışmalı)" : "HTTP " + r.status);
    const j = await r.json(); if (!j || !j.quotes || !j.at) throw new Error("veri dosyası bozuk");
    const evr = S.evren || {}, series = {};
    const groups = (evr.groups || []).map((g) => ({ name: g.name, items: g.items.map((i) => {
      const raw = j.quotes[i.symbol]; const x = raw ? extractSeries(raw) : null; if (x) series[i.symbol] = x;
      return parseQuote(i.symbol, i.name, "KESFET", raw);
    }) }));
    if (!groups.some((g) => g.items.some((i) => !i.error))) throw new Error("veri dosyasında fiyat yok");
    S.disc = { at: j.at, groups, news: j.news || {} }; S.discAt = Date.now();
    S.series = { ...S.series, ...series }; store("finint_series", S.series); store("finint_disc", S.disc);
  } catch (e) { S.discErr = e && e.name === "AbortError" ? "zaman aşımı" : (e && e.message) || "yüklenemedi"; }
  clearTimeout(tm); S.discBusy = false; render();
}
function ensureDisc() { if (!S.discBusy && (!S.disc || !S.discAt || Date.now() - S.discAt > 10 * 60000)) loadDisc(); }

function viewDiscover() {
  if (!S.disc) return S.discBusy || !S.discErr ? `<div class="empty">Yükleniyor…</div>` : `<div class="empty">Veri alınamadı: ${esc(S.discErr)}.<br><button class="btn ghost" id="discRetry" style="margin-top:10px">Tekrar dene</button></div>`;
  const age = Math.max(0, Math.round((Date.now() - S.disc.at) / 60000));
  return `<div class="sub" style="margin-bottom:6px">Orta ölçekli şirketler yaklaşık olarak seçilmiştir; piyasa değerleri zamanla değişir. Veri ${age} dk önce toplandı. Bir satıra dokun: grafik, önemli olaylar ve senaryolar açılır.${S.discErr ? ` <span class="warn">Yenilenemedi: ${esc(S.discErr)}</span>` : ""}</div>`
    + S.disc.groups.map((g) => `<h2>${esc(g.name)}</h2>` + g.items.map(rowHtml).join("")).join("");
}

function viewNews() {
  if (!S.news) return S.failed && S.failed.news ? `<div class="empty">Veriler alınamadı. Hazır veri dosyası okunamadı ve yedek servislere de ulaşılamadı. Birkaç dakika sonra sağ üstteki yenile düğmesine bas. Nedeni görmek için Ayarlar → Veri kaynağı bölümüne bak.</div>` : `<div class="empty">Haberler bekleniyor…</div>`;
  const items = S.news.items.filter((n) => S.newsFilter === "hepsi" || n.importance >= 2);
  return `<div class="chips"><button class="chip ${S.newsFilter === "hepsi" ? "on" : ""}" data-filter="hepsi">Tümü</button>
      <button class="chip ${S.newsFilter === "onemli" ? "on" : ""}" data-filter="onemli">Önemli</button></div>
    <div class="card news">${items.length ? items.map((n) => `<div class="item">
      ${n.importance >= 3 ? '<span class="badge hi">önemli</span>' : n.importance >= 2 ? '<span class="badge mid">dikkat</span>' : ""}
      <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a>
      <div class="sub">${esc(n.source)} · ${esc(n.time)}${n.tags.length ? " · " + esc(n.tags.join(", ")) : ""}</div></div>`).join("") : `<div class="empty">Bu filtrede haber yok.</div>`}</div>`;
}

function viewAnalysis() {
  const a = S.analysis;
  if (!a) return S.failed && (S.failed.market || S.failed.news) ? `<div class="empty">Veriler alınamadı. Hazır veri dosyası okunamadı ve yedek servislere de ulaşılamadı. Birkaç dakika sonra sağ üstteki yenile düğmesine bas. Nedeni görmek için Ayarlar → Veri kaynağı bölümüne bak.</div>` : `<div class="empty">Analiz için veri bekleniyor…</div>`;
  const cls = ["Güçlü", "Olumlu"].includes(a.risk.label) ? "good" : ["Zayıf", "Olumsuz"].includes(a.risk.label) ? "bad" : "mid";
  return `<div class="card"><div>Risk iştahı: <span class="risk ${cls}">${esc(a.risk.label)}</span> <span class="sub">${esc(a.updated)}</span></div>
      <ul class="l">${[...a.risk.why, ...a.summary.slice(1)].map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>
    <h2>Piyasayı oynatabilecek haberler</h2>
    <div class="sub" style="margin:-4px 2px 8px">Haber başlığındaki anahtar kelimelere göre otomatik sınıflandırılır. "→" satırları genel piyasa bilgisidir, her olayda geçerli olmaz.</div>
    <div class="card news">${a.keyNews.length ? a.keyNews.map((n) => `<div class="item">
      <span class="badge ${n.importance === "Yüksek" ? "hi" : "mid"}">${n.importance}</span>
      <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a>
      <div class="sub">${esc(n.source)} · ${esc(n.time)}</div>
      ${n.etki.map((e) => `<div class="sub">→ ${esc(e)}</div>`).join("")}
      ${n.etkilenen.length ? `<div class="sub">İlişkili varlıklar: ${n.etkilenen.map((x) => esc(x.ad)).join(" · ")}</div>` : ""}</div>`).join("") : `<div class="sub">Şu an belirgin bir haber yok.</div>`}</div>
    <h2>Teknik görünüm (geçmiş verilere dayalı)</h2>
    ${a.scenarios.map((s) => `<div class="scn"><div class="t"><span>${esc(s.name)}</span><span>${nf(s.price, pdec(s.price))}</span></div>
      <div class="sub">${esc(s.label)}</div>
      <div class="sub">Son dönem oynaklığına göre tipik günlük hareket aralığı: ${nf(s.low, pdec(s.price))} – ${nf(s.high, pdec(s.price))} <i>(geçmişe dayalı, fiyat tahmini değildir)</i></div>
      <ul class="l sub">${s.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>`).join("")}
    <h2>İzlenecekler</h2><div class="card"><ul class="l">${a.watch.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>
    <details class="card"><summary>Tüm varlıkların teknik durumu</summary>${a.assets.map((g) => `<div class="sub" style="margin-top:8px"><b>${esc(g.group)}</b></div>
      <table class="t">${g.items.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.label)}</td><td class="sub">${i.rsi != null ? "RSI " + Math.round(i.rsi) : ""}</td></tr>`).join("")}</table>`).join("")}</details>
    <p class="sub">Bu bölüm geçmiş fiyatlardan hesaplanan göstergeleri özetler. Fiyat tahmini veya yatırım tavsiyesi değildir.</p>`;
}

let installEvt = null;
const APP_VER = "s10";
S.fb = { type: "fikir", text: "", status: "", kind: "", last: 0, busy: false };
function fbCard() {
  const A = window.FININT_AUTH;
  if (!(A && A.enabled && A.user)) return "";
  const f = S.fb, sel = (v) => (f.type === v ? " selected" : "");
  const col = f.kind === "err" ? "color:var(--down)" : f.kind === "ok" ? "color:var(--up)" : "";
  return `<h2>Fikir / hata bildir</h2><div class="card">
    <label class="sub" for="fbType">Tür</label>
    <select class="txt" id="fbType" style="width:100%;margin:4px 0 8px"><option value="fikir"${sel("fikir")}>💡 Fikir / öneri</option><option value="hata"${sel("hata")}>🐞 Hata</option><option value="diger"${sel("diger")}>💬 Diğer</option></select>
    <label class="sub" for="fbMsg">Mesajın (en fazla 1000 karakter)</label>
    <textarea class="txt" id="fbMsg" rows="5" maxlength="1000" placeholder="Ne gördün, ne bekliyordun, hangi ekranda?" style="width:100%;margin:4px 0 8px;min-height:110px;font:inherit;resize:vertical">${esc(f.text)}</textarea>
    <button class="btn" id="fbSend" style="width:100%"${f.busy ? " disabled" : ""}>${f.busy ? "Gönderiliyor…" : "Gönder"}</button>
    <div class="sub" id="fbStatus" role="status" aria-live="polite" style="margin-top:6px;${col}">${esc(f.status)}</div>
    <div class="sub" style="margin-top:6px">Yatırım tavsiyesi talep etme; şifre, kart bilgisi gibi kişisel veri yazma. Mesajın hesabınla ve uygulama sürümüyle birlikte kaydedilir.</div></div>`;
}
async function sendFeedback() {
  const f = S.fb, A = window.FININT_AUTH, text = (f.text || "").trim();
  const set = (status, kind) => { f.status = status; f.kind = kind; const el = document.getElementById("fbStatus"); if (el) { el.textContent = status; el.style.color = kind === "err" ? "var(--down)" : kind === "ok" ? "var(--up)" : ""; } };
  const btn = (busy) => { f.busy = busy; const b = document.getElementById("fbSend"); if (b) { b.disabled = busy; b.textContent = busy ? "Gönderiliyor…" : "Gönder"; } };
  if (f.busy) return;
  if (text.length < 5) return set("Mesaj en az 5 karakter olmalı.", "err");
  if (Date.now() - f.last < 30000) return set("Yeni bir mesaj göndermeden önce biraz bekle.", "err");
  if (!A || !A.client) return set("Gönderilemedi. Sayfayı yenileyip tekrar dene.", "err");
  btn(true); set("", "");
  try {
    const { error } = await A.client.from("geri_bildirim").insert({ tur: f.type, mesaj: text, surum: APP_VER, sekme: S.tab });
    if (error) throw error;
    f.text = ""; f.last = Date.now();
    const ta = document.getElementById("fbMsg"); if (ta) ta.value = "";
    set("Teşekkürler, mesajın bize ulaştı. 💖", "ok");
  } catch (e) {
    const c = String((e && e.code) || ""), st = e && e.status;
    const msg = String((e && e.message) || "");
    set(c === "42P01" || c === "PGRST205" || st === 404 ? "Geri bildirim servisi henüz hazır değil. Biraz sonra tekrar dene."
      : c === "23514" ? "Mesaj geçersiz: 5 ile 1000 karakter arasında olmalı."
      : c === "42501" && /row-level security/i.test(msg) ? "Mesaj güvenlik kuralına takıldı. Çıkış yapıp tekrar giriş yap. Sürerse bildir (kod 42501)."
      : c === "42501" ? "Geri bildirim izni henüz verilmemiş (yönetici ayarı eksik, kod 42501)."
      : st === 401 || c === "PGRST301" || c === "PGRST303" || /jwt/i.test(msg) ? "Oturumun süresi dolmuş olabilir. Çıkış yapıp tekrar giriş yap."
      : /fetch|network/i.test(msg) ? "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene."
      : "Gönderilemedi. Biraz sonra tekrar dene." + (c ? " (kod " + c + ")" : st ? " (kod " + st + ")" : ""), "err");
  }
  btn(false);
}
document.addEventListener("input", (e) => { if (e.target && e.target.id === "fbMsg") S.fb.text = e.target.value; });
document.addEventListener("change", (e) => { if (e.target && e.target.id === "fbType") S.fb.type = e.target.value; });
function viewSettings() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const au = window.FININT_AUTH && window.FININT_AUTH.enabled && window.FININT_AUTH.user
    ? `<h2>Hesap</h2><div class="card"><div class="sub">Giriş yapılan hesap</div><div style="font-weight:600;word-break:break-all;margin:2px 0 10px">${esc(window.FININT_AUTH.email())}</div><button class="btn ghost" id="signOut" style="width:100%">Çıkış yap</button><div class="sub" style="margin-top:6px">Çıkış yaptığında bu cihazda kayıtlı yapay zekâ anahtarların da silinir.</div></div>` : "";
  const coreCard = `<h2>FININTCORE AI</h2><div class="card"><div style="font-weight:600">FININTCORE AI sohbeti</div><div class="sub" style="margin:4px 0 10px">FININT'e bağlı, ayrı bir yapay zekâ sohbet uygulaması (insan değildir). Yatırım tavsiyesi vermez; grafik ve kavramları anlamana yardım eder.</div><a class="btn" href="finintcore/" style="display:block;text-align:center;text-decoration:none">Sohbeti aç</a></div>`;
  return au + coreCard + fbCard() + `<h2>Simgeler</h2><div class="card"><button class="btn ghost" id="icoTog" style="width:100%">Şirket simgeleri: ${S.icons ? "açık" : "kapalı"}</button><div class="sub" style="margin-top:6px">Açıkken şirket simgeleri Google'ın favicon servisinden yüklenir (hangi şirketlere baktığın Google'a görünür). Kapalıyken yalnızca baş harfler gösterilir.</div></div>
    <h2>Uygulamayı yükle</h2><div class="card">
      ${standalone ? `<div class="sub">Uygulama zaten ana ekranda açık. 👍</div>`
        : installEvt ? `<button class="btn" id="install">Ana ekrana ekle</button>`
        : ios ? `<div class="sub">iPhone: Safari'de alttaki <b>Paylaş</b> düğmesine bas, <b>Ana Ekrana Ekle</b>'yi seç.</div>`
        : `<div class="sub">Android: Chrome'da sağ üstteki <b>⋮</b> menüsünden <b>Uygulamayı yükle</b> veya <b>Ana ekrana ekle</b>'yi seç.</div>`}</div>
    <h2>Özel semboller</h2><div class="card">
      <div class="flex"><input class="txt" id="symIn" placeholder="ör. SASA.IS, TSLA, XRP-USD" autocapitalize="characters" autocomplete="off"><button class="btn" id="symAdd">Ekle</button></div>
      <div class="sub" id="symMsg" style="margin-top:6px">BIST hisseleri için sonuna .IS ekle (SASA.IS).</div>
      ${S.custom.map((c) => `<div class="flex" style="justify-content:space-between"><span>${esc(c.symbol)}</span><button class="x" data-rm="${esc(c.symbol)}" aria-label="Kaldır">×</button></div>`).join("")}</div>
    <h2>Veri kaynağı</h2><div class="card">
      <div class="sub">Veriler önce GitHub'ın topladığı hazır dosyadan okunur. O yoksa ücretsiz genel aracı servislere dönülür; bunlar bazen yavaşlar veya sınıra takılır. Yedek için kendi aracı adresin varsa içinde <b>{url}</b> geçecek şekilde yaz (ör. https://benim-araci.example/?u={url}). Boş bırakırsan hazır servisler kullanılır.</div>
      <div class="flex" style="margin-top:8px"><input class="txt" id="pxIn" placeholder="boş = hazır servisler" value="${esc(load("piyasa_proxy", "") || "")}" autocomplete="off" autocapitalize="off"><button class="btn" id="pxSave">Kaydet</button></div>
      <div class="sub" style="margin-top:8px"><b>Hazır veri:</b> ${SNAP.err ? `<span class="err">${esc(SNAP.err)}</span>` : SNAP.at ? "son dosya " + esc(timeFmt.format(new Date(SNAP.at))) + " (" + Math.max(0, Math.round((Date.now() - SNAP.at) / 60000)) + " dk önce)" : "henüz okunmadı"}</div>
      <div class="sub" id="pxMsg" style="margin-top:6px">Yedek servislerden son çalışan: ${esc(NET.good ? ({ ct: "codetabs", ao: "allorigins", cp: "corsproxy", own: "kendi adresin" }[NET.good] || NET.good) : "henüz yok")}</div></div>
    <h2>Daha derin yorum için</h2><div class="card">
      <button class="btn ghost" id="copyAI" style="width:100%">Claude için veriyi kopyala</button>
      <div class="sub" id="copyMsg" style="margin-top:6px">Güncel veriyi kopyalayıp ücretsiz Claude sohbetine yapıştırarak sohbet şeklinde yorum isteyebilirsin.</div></div>
    <h2>Hakkında</h2><div class="card"><div class="sub">Piyasa Ajanım · Veriler Yahoo Finance ve Google News'ten, GitHub üzerinde 15 dakikada bir toplanarak gelir; gecikmeli veya eksik olabilir. Analiz kural tabanlıdır (trend, RSI, oynaklık, haber başlığındaki anahtar kelimeler). Bu uygulama bilgilendirme amaçlıdır; yatırım tavsiyesi, fiyat tahmini veya al/sat önerisi içermez. Geçmiş veriler geleceğin garantisi değildir. <a href="kosullar.html" style="color:var(--accent)">Kullanım şartları</a> · <a href="gizlilik.html" style="color:var(--accent)">Gizlilik</a></div></div>`;
}

function render() {
  const view = $("#view");
  const y = window.scrollY;
  view.innerHTML = S.tab === "piyasa" ? viewMarket() : S.tab === "haber" ? viewNews() : S.tab === "analiz" ? viewAnalysis() : S.tab === "kesfet" ? viewDiscover() : S.tab === "ai" ? (window.viewAI ? window.viewAI() : "") : viewSettings();
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === S.tab));
  let upd = S.marketAt ? "Piyasa " + clockFmt.format(new Date(S.marketAt)) : (S.failed && S.failed.market ? "veri alınamadı" : "yükleniyor…");
  if (S.newsAt) upd += " · Haber " + clockFmt.format(new Date(S.newsAt));
  $("#upd").innerHTML = esc(upd) + (S.stale ? ` <span class="warn">· eski veri olabilir</span>` : "");
  view.insertAdjacentHTML("beforeend", `<p class="sub disc">FININT bilgilendirme amaçlıdır; yatırım tavsiyesi vermez. Veriler gecikmeli veya hatalı olabilir. <a href="kosullar.html">Şartlar</a></p>`);
  window.scrollTo(0, y);
  if (S.tab === "ai" && window.afterRenderAI) window.afterRenderAI();
}

// ------------------------------------------------------------------ olaylar
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; store("piyasa_tab", S.tab); window.scrollTo(0, 0); render(); if (S.tab === "kesfet" || S.tab === "ai") ensureDisc(); }
  else if (t.id === "discRetry") { S.discAt = 0; loadDisc(); }
  else if (t.id === "fbSend") { sendFeedback(); }
  else if (t.id === "signOut") { window.FININT_AUTH.signOut(); }
  else if (t.id === "icoTog") { S.icons = !S.icons; store("finint_icons", S.icons); render(); }
  else if (t.dataset.filter) { S.newsFilter = t.dataset.filter; render(); }
  else if (t.id === "refresh") loadAll();
  else if (t.id === "install" && installEvt) { installEvt.prompt(); installEvt = null; render(); }
  else if (t.dataset.rm) { S.custom = S.custom.filter((c) => c.symbol !== t.dataset.rm); store("piyasa_ozel", S.custom); render(); loadAll(); }
  else if (t.id === "symAdd") {
    const sym = ($("#symIn").value || "").trim().toUpperCase(); const msg = $("#symMsg");
    if (!SYMBOL_RE.test(sym)) { msg.innerHTML = `<span class="err">Geçersiz sembol.</span>`; return; }
    if (S.custom.length >= 8) { msg.innerHTML = `<span class="err">En fazla 8 özel sembol eklenebilir.</span>`; return; }
    if (S.custom.some((c) => c.symbol === sym) || GROUPS.some(([, it]) => it.some((x) => x[0] === sym))) { msg.textContent = "Bu sembol zaten listede."; return; }
    msg.textContent = "Kontrol ediliyor…";
    const map = await fetchQuotes([sym]);
    if (parseQuote(sym, sym, "OZEL", map[sym]).error) { msg.innerHTML = `<span class="err">Veri bulunamadı. Yahoo Finance sembolü gir (SASA.IS, TSLA, XRP-USD).</span>`; return; }
    S.custom.push({ symbol: sym, name: sym }); store("piyasa_ozel", S.custom); render(); loadAll();
  }
  else if (t.id === "pxSave") {
    const v = ($("#pxIn").value || "").trim(); const msg = $("#pxMsg");
    if (v && !(/^https:\/\//i.test(v) && v.includes("{url}"))) { msg.innerHTML = `<span class="err">Adres https:// ile başlamalı ve {url} içermeli.</span>`; return; }
    store("piyasa_proxy", v); NET.good = ""; msg.textContent = v ? "Kaydedildi, veriler yenileniyor…" : "Hazır servisler kullanılacak, veriler yenileniyor…"; loadAll();
  }
  else if (t.id === "copyAI") {
    const msg = $("#copyMsg");
    if (!S.market || !S.news) { msg.textContent = "Önce veriler yüklenmeli."; return; }
    try { await navigator.clipboard.writeText(buildPrompt(S.market, S.news)); msg.innerHTML = `Kopyalandı. <a href="https://claude.ai/new" target="_blank" rel="noopener" style="color:var(--accent)">Claude'u aç</a> ve yapıştır.`; }
    catch (err) { msg.textContent = "Kopyalanamadı; tarayıcı izin vermedi."; }
  }
});
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (S.tab === "ayar") render(); });
const authOpen = () => !(window.FININT_AUTH && window.FININT_AUTH.pending); // giriş yapılmadan hiçbir veri isteği atılmaz
document.addEventListener("visibilitychange", () => { if (authOpen() && document.visibilityState === "visible" && Date.now() - S.marketAt > 120000) loadAll(); });
setInterval(() => { if (authOpen() && document.visibilityState === "visible") loadAll(); }, 300000); // ücretsiz aracı servisleri yormamak için 5 dk

// ------------------------------------------------------------------ başlat
if (typeof document !== "undefined" && document.getElementById("view")) {
  const snap = load("piyasa_snap", null);
  if (snap && snap.market && snap.news) {
    S.market = snap.market; S.news = snap.news; S.marketAt = snap.marketAt; S.newsAt = snap.newsAt; S.stale = true;
    try { S.analysis = buildAnalysis(S.market, S.news); } catch (e) { /* eski kayıt bozuksa yoksay */ }
  }
  const AUTH = window.FININT_AUTH || { enabled: false, pending: false, whenReady: (fn) => fn() };
  AUTH.whenReady(() => { S.booted = true; render(); loadAll(); loadEvren(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
