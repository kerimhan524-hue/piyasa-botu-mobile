/*! FININTCORE AI v1.0.0 — grafik ve teknik gösterge yorumcusu (TR/EN/AR). Yatırım tavsiyesi vermez. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FININTCORE = factory();
})(typeof self !== "undefined" ? self : this, function () {
"use strict";
// ===== 01-util.js
// ---------------------------------------------------------------- util
const VERSION = "1.0.0";
const LANGS = ["tr", "en", "ar"];
const isNum = (x) => typeof x === "number" && isFinite(x);
const lastOf = (a, k = 1) => a[a.length - k];
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const stdev = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length || 1)); };
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const pctChange = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? (a / b - 1) * 100 : null);
// değerlerin yüzde kaçı v'ye eşit veya küçük
const percentileRank = (arr, v) => { const a = arr.filter(isNum); return a.length ? (a.filter((x) => x <= v).length / a.length) * 100 : null; };

const LOCALE = { tr: "tr-TR", en: "en-US", ar: "ar-u-nu-latn" }; // Arapçada rakamlar Latin (1234) kalır: fiyat okumak daha kolay
const _nf = {};
function nfmt(lang, dec) {
  const k = lang + dec;
  return _nf[k] || (_nf[k] = new Intl.NumberFormat(LOCALE[lang] || "en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }));
}
const priceDec = (p) => (Math.abs(p) >= 10 ? 2 : Math.abs(p) >= 1 ? 4 : 6);
const F = (lang) => ({
  n: (x, d = 2) => (isNum(x) ? nfmt(lang, d).format(x) : "–"),
  price: (x) => (isNum(x) ? nfmt(lang, priceDec(x)).format(x) : "–"),
  pct: (x, d = 1) => (isNum(x) ? nfmt(lang, d).format(Math.abs(x)) : "–"),
  spct: (x, d = 1) => (isNum(x) ? (x >= 0 ? "+" : "−") + nfmt(lang, d).format(Math.abs(x)) : "–"),
});

// Arapça sayı-ad uyumu: 1 / 2 / 3-10 / 11+
function arCount(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}

// Ham seriyi temizle: null kapanışları at, eksik o/h/l'yi kapanışla doldur, hacmi sayıya çevir
function sanitize(series) {
  const s = series || {};
  const c0 = s.c || s.close || [];
  const out = { t: [], o: [], h: [], l: [], c: [], v: [] };
  const g = (k, k2, i) => (s[k] || s[k2] || [])[i];
  for (let i = 0; i < c0.length; i++) {
    const c = c0[i];
    if (!isNum(c)) continue;
    let o = g("o", "open", i), h = g("h", "high", i), l = g("l", "low", i);
    o = isNum(o) ? o : c; h = isNum(h) ? h : Math.max(o, c); l = isNum(l) ? l : Math.min(o, c);
    h = Math.max(h, o, c); l = Math.min(l, o, c);
    const v = g("v", "volume", i);
    out.t.push(g("t", "timestamp", i) || null); out.o.push(o); out.h.push(h); out.l.push(l); out.c.push(c); out.v.push(isNum(v) && v > 0 ? v : 0);
  }
  const n = out.c.length;
  out.n = n;
  out.hasOHLC = n > 0 && out.c.filter((x, i) => out.h[i] > out.l[i]).length >= 0.8 * n && out.o.some((x, i) => x !== out.c[i]);
  out.hasVolume = n > 0 && out.v.filter((x) => x > 0).length >= 0.7 * n;
  out.hasTime = out.t.filter(Boolean).length >= 0.9 * n && n > 0;
  return out;
}

// ===== 02-indicators.js
// ---------------------------------------------------------------- göstergeler
// Tüm diziler girdiyle aynı uzunlukta döner; hesaplanamayan başlangıç noktaları null'dır.
function smaArr(a, n) {
  const out = new Array(a.length).fill(null);
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    s += a[i];
    if (i >= n) s -= a[i - n];
    if (i >= n - 1) out[i] = s / n;
  }
  return out;
}
function emaArr(a, n, start = 0) {
  const out = new Array(a.length).fill(null);
  if (a.length - start < n) return out;
  const k = 2 / (n + 1);
  let prev = 0;
  for (let i = start; i < start + n; i++) prev += a[i];
  prev /= n;
  out[start + n - 1] = prev;
  for (let i = start + n; i < a.length; i++) { prev = a[i] * k + prev * (1 - k); out[i] = prev; }
  return out;
}
// Wilder RSI
function rsiArr(c, n = 14) {
  const out = new Array(c.length).fill(null);
  if (c.length < n + 1) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; g += Math.max(d, 0); l += Math.max(-d, 0); }
  g /= n; l /= n;
  out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < c.length; i++) {
    const d = c[i] - c[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
function macdArr(c, fast = 12, slow = 26, sig = 9) {
  const ef = emaArr(c, fast), es = emaArr(c, slow);
  const macd = c.map((_, i) => (ef[i] != null && es[i] != null ? ef[i] - es[i] : null));
  const first = macd.findIndex((x) => x != null);
  const signal = new Array(c.length).fill(null);
  if (first >= 0 && c.length - first >= sig) {
    const part = macd.slice(first);
    const e = emaArr(part, sig);
    e.forEach((x, i) => { signal[first + i] = x; });
  }
  const hist = macd.map((m, i) => (m != null && signal[i] != null ? m - signal[i] : null));
  return { macd, signal, hist };
}
function bollingerArr(c, n = 20, k = 2) {
  const mid = smaArr(c, n);
  const up = new Array(c.length).fill(null), low = up.slice(), pctB = up.slice(), bw = up.slice();
  for (let i = n - 1; i < c.length; i++) {
    const sd = stdev(c.slice(i - n + 1, i + 1));
    up[i] = mid[i] + k * sd; low[i] = mid[i] - k * sd;
    pctB[i] = up[i] === low[i] ? 0.5 : (c[i] - low[i]) / (up[i] - low[i]);
    bw[i] = mid[i] ? (up[i] - low[i]) / mid[i] : null;
  }
  return { mid, up, low, pctB, bw };
}
// Wilder ATR
function atrArr(h, l, c, n = 14) {
  const out = new Array(c.length).fill(null);
  if (c.length < n + 1) return out;
  const tr = [null];
  for (let i = 1; i < c.length; i++) tr.push(Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
  let a = 0;
  for (let i = 1; i <= n; i++) a += tr[i];
  a /= n; out[n] = a;
  for (let i = n + 1; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; }
  return out;
}

// ===== 03-levels.js
// ---------------------------------------------------------------- tepe/dip ve seviyeler
// k mum solunda ve sağında daha yüksek (alçak) olmayan noktalar = salınım tepesi (dibi)
function pivots(h, l, k) {
  const hi = [], lo = [];
  for (let i = k; i < h.length - k; i++) {
    let isH = true, isL = true;
    for (let j = 1; j <= k; j++) {
      if (!(h[i] > h[i - j] && h[i] >= h[i + j])) isH = false;
      if (!(l[i] < l[i - j] && l[i] <= l[i + j])) isL = false;
    }
    if (isH) hi.push({ i, p: h[i] });
    if (isL) lo.push({ i, p: l[i] });
  }
  return { hi, lo };
}
// yakın fiyatlı pivotları kümele: { price, touches, lastIdx }
function cluster(piv, tol, n) {
  const sorted = piv.slice().sort((a, b) => a.p - b.p);
  const groups = [];
  for (const x of sorted) {
    const g = groups[groups.length - 1];
    if (g && x.p - g.top <= tol) { g.items.push(x); g.top = x.p; } else groups.push({ items: [x], top: x.p });
  }
  return groups.map((g) => ({
    price: mean(g.items.map((x) => x.p)),
    touches: g.items.length,
    lastIdx: Math.max(...g.items.map((x) => x.i)),
    // yeni ve çok temas edilen seviyeler daha önemli
    weight: g.items.length + g.items.reduce((s, x) => s + x.i / n, 0) / g.items.length,
  }));
}
function findLevels(S, atr) {
  const n = S.n, price = lastOf(S.c);
  const k = n >= 80 ? 3 : 2;
  const { hi, lo } = pivots(S.h, S.l, k);
  const tol = Math.max((atr || 0) * 0.5, price * 0.004);
  const all = cluster(hi.concat(lo), tol, n); // destek ve direnç aynı seviyeyi paylaşabilir (rol değiştirir)
  const above = all.filter((x) => x.price > price + tol * 0.25).sort((a, b) => a.price - b.price);
  const below = all.filter((x) => x.price < price - tol * 0.25).sort((a, b) => b.price - a.price);
  const pick = (arr) => arr.map((x) => ({ price: x.price, touches: x.touches, distPct: ((x.price / price) - 1) * 100, weak: x.touches < 2 })).slice(0, 3);
  const lookback = Math.min(n, 252);
  const hh = Math.max(...S.h.slice(-lookback)), ll = Math.min(...S.l.slice(-lookback));
  return {
    pivotsHigh: hi, pivotsLow: lo,
    resistances: pick(above), supports: pick(below),
    periodHigh: hh, periodLow: ll, periodBars: lookback,
    rangePos: hh > ll ? ((price - ll) / (hh - ll)) * 100 : 50,
  };
}

// ===== 04-candles.js
// ---------------------------------------------------------------- mum formasyonları (son 3 mum)
// Her formasyon yalnızca grafikte ne olduğunu tanımlar; geleceğe dair bir iddia taşımaz.
function detectCandles(S, atr) {
  if (!S.hasOHLC) return [];
  const out = [];
  const n = S.n;
  const a = atr || 0;
  for (let back = 0; back < Math.min(3, n - 1); back++) {
    const i = n - 1 - back, p = i - 1;
    const o = S.o[i], h = S.h[i], l = S.l[i], c = S.c[i];
    const range = h - l;
    if (range <= 0) continue;
    const body = Math.abs(c - o), up = h - Math.max(o, c), dn = Math.min(o, c) - l;
    const add = (id) => out.push({ id, barsAgo: back });
    // önce uzun gölgeli mumlar (çekiç / kayan yıldız türü), sonra doji, sonra güçlü gövde
    if (dn >= range * 0.6 && up <= range * 0.2) add("long_lower");
    else if (up >= range * 0.6 && dn <= range * 0.2) add("long_upper");
    else if (body <= range * 0.1) add("doji");
    else if (body >= range * 0.8 && (!a || body >= a * 1.2)) add(c > o ? "strong_bull" : "strong_bear");
    // yutan formasyonlar
    const po = S.o[p], pc = S.c[p], pBody = Math.abs(pc - po);
    if (pBody > 0 && body > pBody) {
      if (c > o && pc < po && c >= po && o <= pc) add("bull_engulf");
      if (c < o && pc > po && c <= po && o >= pc) add("bear_engulf");
    }
    if (h < S.h[p] && l > S.l[p]) add("inside");
    // boşluk
    const gap = o - S.c[p];
    if (Math.abs(gap) > Math.max(a * 0.5, S.c[p] * 0.003)) add(gap > 0 ? "gap_up" : "gap_down");
  }
  // aynı formasyonu tekrar etme (en yeniyi tut)
  const seen = new Set();
  return out.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

// ===== 05-analyze.js
// ---------------------------------------------------------------- analiz: dilden bağımsız, yapılandırılmış bulgular
const MIN_BARS = 20;

function volumeFindings(S) {
  if (!S.hasVolume || S.n < 21) return null;
  const v = S.v, n = S.n;
  const avg20 = mean(v.slice(-21, -1)); // son mum hariç 20 mum
  if (!avg20) return null;
  const ratio = v[n - 1] / avg20;
  const dir = S.c[n - 1] >= S.c[n - 2] ? "up" : "down";
  const avg5 = mean(v.slice(-5));
  return { ratio, dir, state: ratio >= 1.5 ? "high" : ratio <= 0.6 ? "low" : "normal", trend5v20: avg5 / avg20 };
}

function analyze(series, opts = {}) {
  const S = sanitize(series);
  const meta = { symbol: opts.symbol || "", name: opts.name || opts.symbol || "" };
  const base = { version: VERSION, ...meta, bars: S.n, hasOHLC: S.hasOHLC, hasVolume: S.hasVolume };
  if (S.n < MIN_BARS) return { ...base, ok: false, reason: "insufficient_data", minBars: MIN_BARS };

  const n = S.n, c = S.c, price = lastOf(c);
  const sma20 = smaArr(c, 20), sma50 = smaArr(c, 50), sma200 = smaArr(c, 200);
  const rsi = rsiArr(c, 14), macd = macdArr(c), bb = bollingerArr(c, 20, 2), atr = atrArr(S.h, S.l, c, 14);
  const atrNow = lastOf(atr);
  const lv = findLevels(S, atrNow);
  const s20 = lastOf(sma20), s50 = lastOf(sma50), s200 = lastOf(sma200);

  // ---- trend
  const k = n >= 80 ? 3 : 2;
  const hi2 = lv.pivotsHigh.slice(-2), lo2 = lv.pivotsLow.slice(-2);
  let structure = null;
  if (hi2.length === 2 && lo2.length === 2) {
    const hh = hi2[1].p > hi2[0].p, hl = lo2[1].p > lo2[0].p;
    structure = hh && hl ? "hh_hl" : !hh && !hl ? "lh_ll" : "mixed";
  }
  const slope20 = sma20[n - 6] != null ? pctChange(s20, sma20[n - 6]) : null; // 5 mumda %
  let score = 0, max = 0;
  const add = (cond, w = 1) => { if (cond == null) return; max += w; score += cond ? w : -w; };
  add(price > s20); max += 0; // fiyat/SMA20 her zaman var
  if (s50 != null) { add(price > s50); add(s20 > s50); }
  if (slope20 != null) add(slope20 > 0);
  if (structure && structure !== "mixed") add(structure === "hh_hl", 1.5);
  else if (structure === "mixed") max += 1.5;
  const ratio = max ? score / max : 0;
  const state = ratio >= 0.5 ? "up" : ratio <= -0.5 ? "down" : "sideways";
  const strength = Math.abs(ratio) >= 0.8 ? 3 : Math.abs(ratio) >= 0.5 ? 2 : 1;
  let cross = null;
  for (let b = 0; b < 10 && n - 2 - b >= 0 && sma50[n - 1 - b] != null && sma50[n - 2 - b] != null; b++) {
    const now = sma20[n - 1 - b] - sma50[n - 1 - b], prev = sma20[n - 2 - b] - sma50[n - 2 - b];
    if (prev <= 0 && now > 0) { cross = { type: "up", barsAgo: b }; break; }
    if (prev >= 0 && now < 0) { cross = { type: "down", barsAgo: b }; break; }
  }
  const trend = { state, strength, ratio, structure, slope20, cross,
    vs: { sma20: s20, above20: price > s20, sma50: s50, above50: s50 != null ? price > s50 : null, sma200: s200, above200: s200 != null ? price > s200 : null } };

  // ---- momentum
  const r = lastOf(rsi);
  const zone = r == null ? null : r >= 70 ? "overbought" : r >= 60 ? "strong" : r > 40 ? "neutral" : r > 30 ? "weak" : "oversold";
  const rsiPrev = rsi[n - 6];
  const mNow = lastOf(macd.macd), sNow = lastOf(macd.signal), hNow = lastOf(macd.hist), hPrev = macd.hist[n - 2];
  let macdCross = null;
  for (let b = 0; b < 5 && n - 2 - b >= 0 && macd.hist[n - 1 - b] != null && macd.hist[n - 2 - b] != null; b++) {
    const now = macd.hist[n - 1 - b], prev = macd.hist[n - 2 - b];
    if (prev <= 0 && now > 0) { macdCross = { type: "up", barsAgo: b }; break; }
    if (prev >= 0 && now < 0) { macdCross = { type: "down", barsAgo: b }; break; }
  }
  // fiyat-RSI uyumsuzluğu: son iki tepe / dip
  let divergence = null;
  if (r != null) {
    const near = (arr) => arr.filter((x) => x.i >= n - 45 && rsi[x.i] != null).slice(-2);
    const ph = near(lv.pivotsHigh), pl = near(lv.pivotsLow);
    if (ph.length === 2 && n - 1 - ph[1].i <= 15 && ph[1].i - ph[0].i >= 5 && ph[1].p > ph[0].p * 1.003 && rsi[ph[1].i] < rsi[ph[0].i] - 3) divergence = "bearish";
    else if (pl.length === 2 && n - 1 - pl[1].i <= 15 && pl[1].i - pl[0].i >= 5 && pl[1].p < pl[0].p * 0.997 && rsi[pl[1].i] > rsi[pl[0].i] + 3) divergence = "bullish";
  }
  const momentum = {
    rsi: r, zone, rsiChange5: rsiPrev != null && r != null ? r - rsiPrev : null,
    macd: mNow == null ? null : { value: mNow, signal: sNow, hist: hNow, bull: hNow > 0, aboveZero: mNow > 0, histRising: hPrev != null ? hNow > hPrev : null, cross: macdCross },
    roc20: n > 20 ? pctChange(price, c[n - 21]) : null, divergence,
  };

  // ---- oynaklık
  const atrPctSeries = atr.map((a, i) => (a != null ? (a / c[i]) * 100 : null)).filter(isNum).slice(-120);
  const atrPct = atrNow != null ? (atrNow / price) * 100 : null;
  const atrPctile = atrPct != null && atrPctSeries.length >= 20 ? percentileRank(atrPctSeries, atrPct) : null;
  const bwSeries = bb.bw.filter(isNum).slice(-120), bwNow = lastOf(bb.bw);
  const bwPctile = bwNow != null && bwSeries.length >= 30 ? percentileRank(bwSeries, bwNow) : null;
  const pctB = lastOf(bb.pctB);
  const volatility = {
    atr: atrNow, atrPct, atrPctile,
    regime: atrPctile == null ? null : atrPctile >= 80 ? "high" : atrPctile <= 20 ? "low" : "normal",
    bandwidthPctile: bwPctile, squeeze: bwPctile != null && bwPctile <= 15,
    pctB, band: pctB == null ? null : pctB > 1 ? "above_upper" : pctB >= 0.85 ? "near_upper" : pctB < 0 ? "below_lower" : pctB <= 0.15 ? "near_lower" : "inside",
  };

  // ---- hacim, mumlar, seri, geri çekilme
  const volume = volumeFindings(S);
  const candles = detectCandles(S, atrNow);
  let streakN = 0, streakDir = null;
  for (let i = n - 1; i > 0; i--) {
    const d = c[i] - c[i - 1];
    const dir = d > 0 ? "up" : d < 0 ? "down" : null;
    if (!dir || (streakDir && dir !== streakDir)) break;
    streakDir = dir; streakN++;
  }
  const win = Math.min(n, 60);
  const recent = c.slice(-win), peak = Math.max(...recent), peakIdx = recent.lastIndexOf(peak);
  const drawdown = { fromHighPct: pctChange(price, peak), barsSinceHigh: win - 1 - peakIdx, window: win };

  // ---- uyum (confluence): göstergeler aynı yönü mü gösteriyor?
  let bull = 0, bear = 0;
  const vote = (cond, w) => { if (cond === true) bull += w; else if (cond === false) bear += w; };
  vote(state === "up" ? true : state === "down" ? false : null, 2);
  vote(price > s20, 1);
  if (momentum.macd) vote(momentum.macd.bull, 1);
  if (r != null) vote(r >= 70 || r <= 30 ? null : r > 50, 1);
  if (structure && structure !== "mixed") vote(structure === "hh_hl", 1);
  const net = bull - bear;
  const label = net >= 3 ? "bullish" : net <= -3 ? "bearish" : "mixed";
  const confidence = label === "mixed" || n < 40 ? "low" : Math.abs(net) >= 5 && n >= 100 ? "high" : "medium";
  const alignment = { bull, bear, net, label, confidence };

  // ---- koşullu senaryo seviyeleri
  const R = lv.resistances, Sx = lv.supports;
  const scenarios = {
    r1: R[0] || null, r2: R[1] || (lv.periodHigh > (R[0] ? R[0].price : price) * 1.002 ? { price: lv.periodHigh, touches: 1, distPct: pctChange(lv.periodHigh, price) } : null),
    s1: Sx[0] || null, s2: Sx[1] || (lv.periodLow < (Sx[0] ? Sx[0].price : price) * 0.998 ? { price: lv.periodLow, touches: 1, distPct: pctChange(lv.periodLow, price) } : null),
  };

  // ---- öne çıkanlar (okuyucunun önce görmesi gerekenler)
  const hl = [];
  const hlAdd = (id, w, p = {}) => hl.push({ id, w, ...p });
  if (divergence) hlAdd("divergence", 9, { kind: divergence });
  if (volatility.squeeze) hlAdd("squeeze", 8);
  if (cross && cross.barsAgo <= 5) hlAdd("ma_cross", 8, cross);
  if (macdCross && macdCross.barsAgo <= 2) hlAdd("macd_cross", 6, macdCross);
  if (zone === "overbought" || zone === "oversold") hlAdd("rsi_extreme", 7, { zone });
  if (volume && volume.state === "high") hlAdd("volume_spike", 6);
  if (candles.length && candles[0].barsAgo === 0) hlAdd("candle", 5, { id2: candles[0].id });
  const nearLvl = (x) => x && Math.abs(x.distPct) <= Math.max(1, (atrPct || 1) * 1.2);
  if (nearLvl(R[0])) hlAdd("near_resistance", 6);
  if (nearLvl(Sx[0])) hlAdd("near_support", 6);
  if (volatility.band === "above_upper" || volatility.band === "below_lower") hlAdd("band_break", 5, { band: volatility.band });
  if (streakN >= 4) hlAdd("streak", 4, { dir: streakDir, n: streakN });
  hl.sort((a, b) => b.w - a.w);

  return {
    ...base, ok: true,
    asOf: S.hasTime ? lastOf(S.t) : null,
    price, change: { d1: pctChange(price, c[n - 2]), d5: n > 5 ? pctChange(price, c[n - 6]) : null, d20: momentum.roc20 },
    trend, momentum, volatility, levels: lv, volume, candles,
    streak: streakN >= 2 ? { dir: streakDir, n: streakN } : null, drawdown,
    alignment, scenarios, highlights: hl.slice(0, 3),
    data: { sma50: s50 != null, sma200: s200 != null, enoughForBands: bwPctile != null, bars: n },
    // grafik çizimi için hesaplanmış diziler (arayüz kullanır)
    series: { sma20, sma50, sma200, rsi, bbUp: bb.up, bbLow: bb.low, bbMid: bb.mid, macd: macd.macd, signal: macd.signal, hist: macd.hist },
  };
}

// ===== 05b-events.js
// ---------------------------------------------------------------- teknik olaylar (son mumlarda gözlenen, yön tahmini içermeyen olaylar)
const EVENT_ORDER = ["break_up", "break_down", "big_up", "big_down", "gap_up", "gap_down", "sma_cross_up", "sma_cross_down", "macd_up", "macd_down", "rsi_ob_in", "rsi_ob_out", "rsi_os_in", "rsi_os_out", "vol_spike"];

function detectEvents(series, opts = {}) {
  const s = sanitize(series), n = s.n, look = opts.lookback || 40, max = opts.max || 8;
  if (n < 30) return [];
  const { c, h, l, v, o } = s;
  const s20 = smaArr(c, 20), s50 = smaArr(c, 50), rs = rsiArr(c, 14), mc = macdArr(c), at = atrArr(h, l, c, 14);
  const out = [];
  for (let i = Math.max(1, n - look); i < n; i++) {
    const back = n - 1 - i, t = s.t[i];
    const push = (type, extra) => out.push(Object.assign({ type, back, t }, extra));
    const ok2 = (a) => a[i] != null && a[i - 1] != null;
    if (ok2(s20) && ok2(s50)) {
      if (s20[i - 1] <= s50[i - 1] && s20[i] > s50[i]) push("sma_cross_up");
      else if (s20[i - 1] >= s50[i - 1] && s20[i] < s50[i]) push("sma_cross_down");
    }
    if (ok2(mc.macd) && ok2(mc.signal)) {
      if (mc.macd[i - 1] <= mc.signal[i - 1] && mc.macd[i] > mc.signal[i]) push("macd_up");
      else if (mc.macd[i - 1] >= mc.signal[i - 1] && mc.macd[i] < mc.signal[i]) push("macd_down");
    }
    if (ok2(rs)) {
      if (rs[i - 1] <= 70 && rs[i] > 70) push("rsi_ob_in", { value: rs[i] });
      else if (rs[i - 1] > 70 && rs[i] <= 70) push("rsi_ob_out", { value: rs[i] });
      if (rs[i - 1] >= 30 && rs[i] < 30) push("rsi_os_in", { value: rs[i] });
      else if (rs[i - 1] < 30 && rs[i] >= 30) push("rsi_os_out", { value: rs[i] });
    }
    if (i >= 20) {
      let hh = -Infinity, ll = Infinity;
      for (let j = i - 20; j < i; j++) { hh = Math.max(hh, h[j]); ll = Math.min(ll, l[j]); }
      if (c[i] > hh && c[i - 1] <= hh) push("break_up", { level: hh });
      else if (c[i] < ll && c[i - 1] >= ll) push("break_down", { level: ll });
    }
    const atrPct = at[i - 1] != null ? (at[i - 1] / c[i - 1]) * 100 : null;
    const ret = ((c[i] - c[i - 1]) / c[i - 1]) * 100;
    if (atrPct && Math.abs(ret) >= 2.5 * atrPct && Math.abs(ret) >= 1) push(ret > 0 ? "big_up" : "big_down", { value: ret, mult: Math.abs(ret) / atrPct });
    if (s.hasOHLC && atrPct) {
      const gap = ((o[i] - c[i - 1]) / c[i - 1]) * 100;
      if (Math.abs(gap) >= Math.max(1, 1.5 * atrPct)) push(gap > 0 ? "gap_up" : "gap_down", { value: gap });
    }
    if (s.hasVolume && v[i] > 0 && i >= 20) {
      let sum = 0, k = 0; for (let j = i - 20; j < i; j++) if (v[j] > 0) { sum += v[j]; k++; }
      if (k >= 10 && v[i] >= 2.5 * (sum / k)) push("vol_spike", { mult: v[i] / (sum / k) });
    }
  }
  out.sort((a, b) => a.back - b.back || EVENT_ORDER.indexOf(a.type) - EVENT_ORDER.indexOf(b.type));
  return out.slice(0, max);
}

function narrateEvents(series, lang, opts) {
  const L = LANGS.includes(lang) ? lang : "tr", C = CATALOG[L], f = F(L);
  return detectEvents(series, opts).map((e) => ({ type: e.type, back: e.back, t: e.t || null, ago: C.ago(e.back), text: C.ev[e.type](e, f) }));
}

// ===== 06-i18n-tr.js
// ---------------------------------------------------------------- Türkçe
const TR = {
  lang: "tr", dir: "ltr", name: "Türkçe",
  ui: {
    ev: { title: "Önemli olaylar", tech: "Grafikteki teknik olaylar", techNote: "Son 40 mumda göstergelerde gözlenen olaylar; yön tahmini değildir.", noTech: "Son 40 mumda dikkat çeken bir teknik olay yok.", news: "Son haberler", noNews: "Bu varlık için güncel haber bulunamadı.", newsNote: "Başlıklar kaynağın dilindedir; içerikleri doğrulanmamıştır ve bu uygulamanın görüşünü yansıtmaz.", scen: "Senaryolar (tahmin değildir)" },
    brand: "FININTCORE AI", tagline: "Grafik ve gösterge yorumcusu · yatırım tavsiyesi vermez",
    asset: "Varlık", range: { m1: "1A", m3: "3A", m6: "6A", y1: "1Y" }, ask: "FININTCORE AI'ye sor",
    placeholder: "Örn. RSI ne diyor? Destek ve direnç nerede?", send: "Gönder", you: "Sen", ai: "FININTCORE",
    noData: "Bu varlık için yeterli grafik verisi yok.", loading: "Veriler yükleniyor…",
    chips: { summary: "Özetle", trend: "Trend nedir?", momentum: "RSI / MACD ne diyor?", volatility: "Oynaklık nasıl?", levels: "Destek ve direnç?", scenarios: "Koşullu senaryolar", risk: "Nelere dikkat etmeli?" },
    metrics: { price: "Fiyat", rsi: "RSI(14)", trend: "Trend", align: "Uyum", atr: "ATR %", pos: "Aralık konumu" },
    legend: { sma20: "SMA20", sma50: "SMA50", bands: "Bollinger", level: "Seviye" },
    sections: { highlights: "Öne çıkanlar", trend: "Trend", momentum: "Momentum", volatility: "Oynaklık", levels: "Seviyeler", volume: "Hacim", other: "Diğer gözlemler", candles: "Mum formasyonları", scenarios: "Koşullu senaryolar", cautions: "Dikkat edilecekler" },
  },
  trendNoun: { up_strong: "güçlü yükseliş eğilimi", up: "yükseliş eğilimi", down_strong: "güçlü düşüş eğilimi", down: "düşüş eğilimi", side: "yatay seyir" },
  trendShort: { up: "Yükseliş", down: "Düşüş", sideways: "Yatay" },
  alignText: { bullish: "göstergeler ağırlıklı olarak yukarı yönlü uyumlu", bearish: "göstergeler ağırlıklı olarak aşağı yönlü uyumlu", mixed: "göstergeler karışık sinyal veriyor" },
  confText: { high: "Yüksek", medium: "Orta", low: "Düşük" },
  confNote: "Uyum düzeyi, göstergelerin birbirini teyit etme derecesidir; sonucun gerçekleşme olasılığı anlamına gelmez.",
  headline: (r, f, p) => `${r.name}: grafikte ${p.trend} görülüyor; ${p.align}.`,
  ago: (b) => (b === 0 ? "son mumda" : `${b} mum önce`),
  ev: {
    sma_cross_up: () => "SMA20, SMA50'yi yukarı yönlü kesti.",
    sma_cross_down: () => "SMA20, SMA50'yi aşağı yönlü kesti.",
    macd_up: () => "MACD, sinyal çizgisini yukarı yönlü kesti.",
    macd_down: () => "MACD, sinyal çizgisini aşağı yönlü kesti.",
    rsi_ob_in: (e, f) => `RSI(14) 70'in üzerine çıktı (aşırı alım bölgesi), değer ${f.n(e.value, 1)}.`,
    rsi_ob_out: () => "RSI(14) 70'in altına geri döndü.",
    rsi_os_in: (e, f) => `RSI(14) 30'un altına indi (aşırı satım bölgesi), değer ${f.n(e.value, 1)}.`,
    rsi_os_out: () => "RSI(14) 30'un üzerine geri çıktı.",
    break_up: (e, f) => `Fiyat son 20 mumun en yüksek seviyesinin (${f.price(e.level)}) üzerinde kapandı.`,
    break_down: (e, f) => `Fiyat son 20 mumun en düşük seviyesinin (${f.price(e.level)}) altında kapandı.`,
    big_up: (e, f) => `Sert yükseliş mumu: ${f.spct(e.value, 1)}% (olağan oynaklığın yaklaşık ${f.n(e.mult, 1)} katı).`,
    big_down: (e, f) => `Sert düşüş mumu: ${f.spct(e.value, 1)}% (olağan oynaklığın yaklaşık ${f.n(e.mult, 1)} katı).`,
    vol_spike: (e, f) => `Hacim, son 20 mumluk ortalamanın ${f.n(e.mult, 1)} katına çıktı.`,
    gap_up: (e, f) => `Yukarı yönlü boşlukla açıldı (${f.spct(e.value, 1)}%).`,
    gap_down: (e, f) => `Aşağı yönlü boşlukla açıldı (${f.spct(e.value, 1)}%).`,
  },
  trend: {
    vsMa: (r, f) => { const v = r.trend.vs; return `Fiyat SMA20'nin (${f.price(v.sma20)}) ${v.above20 ? "üzerinde" : "altında"}${v.sma50 != null ? `, SMA50'nin (${f.price(v.sma50)}) ${v.above50 ? "üzerinde" : "altında"}` : ""}.`; },
    slope: (r) => `SMA20 son 5 mumda ${r.trend.slope20 > 0 ? "yukarı" : "aşağı"} eğimli.`,
    structure: (k) => ({ hh_hl: "Son tepe ve dipler öncekilerden yüksek (yükselen tepe-dip yapısı).", lh_ll: "Son tepe ve dipler öncekilerden düşük (alçalan tepe-dip yapısı).", mixed: "Tepe ve dip yapısı karışık; net bir yön oluşmamış." })[k],
    cross: (c, f, ago) => `SMA20, SMA50'yi ${ago} ${c.type === "up" ? "yukarı" : "aşağı"} yönlü kesti.`,
    sma200: (r, f) => `Fiyat SMA200'ün (${f.price(r.trend.vs.sma200)}) ${r.trend.vs.above200 ? "üzerinde" : "altında"}; bu, uzun vadeli yapı için kullanılan bir referanstır.`,
  },
  momentum: {
    rsi: (r, f) => `RSI(14) ${f.n(r.momentum.rsi, 1)}: ${({
      overbought: "aşırı alım bölgesinde (70 üzeri). Bu, fiyatın kısa vadede yukarı doğru gerildiğini gösterir, tek başına dönüş sinyali değildir.",
      strong: "güçlü momentum bölgesinde.", neutral: "nötr bölgede.", weak: "zayıf momentum bölgesinde.",
      oversold: "aşırı satım bölgesinde (30 altı). Bu, fiyatın kısa vadede aşağı doğru gerildiğini gösterir, tek başına dönüş sinyali değildir.",
    })[r.momentum.zone]}`,
    rsiSlope: (r) => `RSI son 5 mumda ${r.momentum.rsiChange5 >= 0 ? "yükseldi" : "geriledi"}.`,
    macd: (r) => { const m = r.momentum.macd; return `MACD çizgisi sinyal çizgisinin ${m.bull ? "üzerinde" : "altında"}${m.histRising == null ? "" : `; histogram ${m.histRising ? "güçleniyor" : "zayıflıyor"}`}.`; },
    macdCross: (c, f, ago) => `MACD, sinyal çizgisini ${ago} ${c.type === "up" ? "yukarı" : "aşağı"} yönlü kesti.`,
    divergence: (k) => (k === "bearish" ? "Fiyat yeni tepe yaparken RSI daha düşük bir tepe yapmış (negatif uyumsuzluk). Bu, yükseliş ivmesinin yavaşlıyor olabileceğine işaret edebilir." : "Fiyat yeni dip yaparken RSI daha yüksek bir dip yapmış (pozitif uyumsuzluk). Bu, düşüş ivmesinin yavaşlıyor olabileceğine işaret edebilir."),
    roc: (r, f) => `Son 20 mumda fiyat ${f.spct(r.momentum.roc20)}% değişti.`,
  },
  vol: {
    atr: (r, f) => `Ortalama gerçek aralık (ATR) fiyatın yaklaşık %${f.n(r.volatility.atrPct, 2)}'i; oynaklık kendi geçmişine göre ${({ low: "düşük", normal: "normal", high: "yüksek" })[r.volatility.regime] || "normal"}.`,
    squeeze: (r, f) => `Bollinger bant genişliği kendi geçmişinin en dar %${f.n(Math.max(1, Math.round(r.volatility.bandwidthPctile)), 0)}'lik diliminde (sıkışma). Bu tür dönemler çoğunlukla daha hareketli bir döneme geçişle izlenir, ancak yönü önceden göstermez.`,
    band: (k) => ({ above_upper: "Fiyat Bollinger üst bandının üzerinde; fiyat kendi ortalamasından belirgin biçimde uzaklaşmış.", near_upper: "Fiyat Bollinger üst bandına yakın.", below_lower: "Fiyat Bollinger alt bandının altında; fiyat kendi ortalamasından belirgin biçimde uzaklaşmış.", near_lower: "Fiyat Bollinger alt bandına yakın.", inside: "Fiyat Bollinger bantlarının içinde, orta bölgede." })[k],
  },
  levels: {
    res: (x, f) => `En yakın direnç bölgesi: ${f.price(x.price)} (fiyattan %${f.pct(x.distPct)} uzakta, ${x.touches} temas${x.weak ? ", zayıf" : ""}).`,
    sup: (x, f) => `En yakın destek bölgesi: ${f.price(x.price)} (fiyattan %${f.pct(x.distPct)} uzakta, ${x.touches} temas${x.weak ? ", zayıf" : ""}).`,
    range: (r, f) => `Fiyat, son ${r.levels.periodBars} mumluk aralığın (${f.price(r.levels.periodLow)} – ${f.price(r.levels.periodHigh)}) %${f.n(r.levels.rangePos, 0)}'inde${r.levels.rangePos >= 90 ? "; aralığın üst ucuna yakın" : r.levels.rangePos <= 10 ? "; aralığın alt ucuna yakın" : ""}.`,
    none: "Belirgin bir destek veya direnç kümesi tespit edilemedi.",
  },
  volume: {
    high: (v, f) => `Son mum hacmi 20 mumluk ortalamanın ${f.n(v.ratio, 1)} katı; ilgi yüksek.`,
    low: (v, f) => `Hacim ortalamanın altında (${f.n(v.ratio, 1)} kat); hareketlerin hacimle teyidi zayıf kalabilir.`,
    normal: (v, f) => `Hacim 20 mumluk ortalamaya yakın (${f.n(v.ratio, 1)} kat); olağan dışı bir ilgi görünmüyor.`,
    dir: (d) => (d === "up" ? "Bu hacim yukarı yönlü bir mumla birlikte geldi." : "Bu hacim aşağı yönlü bir mumla birlikte geldi."),
  },
  candle: {
    doji: (ago) => `Doji (${ago}): açılış ve kapanış birbirine çok yakın; alıcı ile satıcı arasındaki kararsızlığı gösteren bir formasyon.`,
    long_lower: (ago) => `Uzun alt gölgeli mum (${ago}): seans içinde fiyat düşmüş, sonra alımla toparlanmış.`,
    long_upper: (ago) => `Uzun üst gölgeli mum (${ago}): seans içinde fiyat yükselmiş, sonra satışla geri çekilmiş.`,
    strong_bull: (ago) => `Güçlü gövdeli yükseliş mumu (${ago}): fiyat gün boyu alıcıların lehine ilerlemiş.`,
    strong_bear: (ago) => `Güçlü gövdeli düşüş mumu (${ago}): fiyat gün boyu satıcıların lehine ilerlemiş.`,
    bull_engulf: (ago) => `Yükseliş yutan formasyonu (${ago}): son mum, önceki düşüş mumunun gövdesini tamamen kapsıyor.`,
    bear_engulf: (ago) => `Düşüş yutan formasyonu (${ago}): son mum, önceki yükseliş mumunun gövdesini tamamen kapsıyor.`,
    inside: (ago) => `İç mum (${ago}): mum, bir önceki mumun fiyat aralığı içinde kaldı; sıkışma ve karar bekleme olarak okunur.`,
    gap_up: (ago) => `Yukarı fiyat boşluğu (${ago}): açılış, önceki kapanışın belirgin biçimde üzerinde.`,
    gap_down: (ago) => `Aşağı fiyat boşluğu (${ago}): açılış, önceki kapanışın belirgin biçimde altında.`,
  },
  streak: (dir, n) => `Üst üste ${n} mumdur ${dir === "up" ? "yükselişle" : "düşüşle"} kapanış var.`,
  drawdown: (r, f) => `Fiyat, son ${r.drawdown.window} mumun zirvesinin %${f.pct(r.drawdown.fromHighPct)} altında (zirve ${r.drawdown.barsSinceHigh === 0 ? "son mumda" : r.drawdown.barsSinceHigh + " mum önce"}).`,
  scenario: {
    aboveRes: (r, f) => `Fiyat ${f.price(r.scenarios.r1.price)} direncinin üzerinde kapanış yaparsa teknik yapı güçlenmiş okunur${r.scenarios.r2 ? `; bir sonraki izlenecek bölge ${f.price(r.scenarios.r2.price)}` : ""}.`,
    belowSup: (r, f) => `Fiyat ${f.price(r.scenarios.s1.price)} desteğinin altında kapanış yaparsa teknik yapı zayıflamış okunur${r.scenarios.s2 ? `; bir sonraki izlenecek bölge ${f.price(r.scenarios.s2.price)}` : ""}.`,
    inside: (r, f) => `Fiyat ${f.price(r.scenarios.s1.price)} ile ${f.price(r.scenarios.r1.price)} arasında kaldıkça yatay seyir sürüyor sayılır.`,
  },
  caution: {
    generic: "Teknik göstergeler yalnızca geçmiş fiyatlara dayanır; haber, bilanço ve makroekonomik gelişmeleri içermez.",
    mixed: "Göstergeler birbiriyle çelişiyor; bu nedenle okuma net değil.",
    shortData: "Geçmiş veri kısa olduğundan bazı göstergeler (SMA50, SMA200, bant geçmişi) hesaplanamadı veya daha az güvenilir.",
    highVol: "Oynaklık yüksek; fiyat iki yönde de sert hareket edebilir.",
    rsiExtreme: "RSI uç bölgelerde uzun süre kalabilir; tek başına yön göstergesi değildir.",
    squeeze: "Sıkışma dönemlerinde çıkışın yönü önceden bilinemez; sahte hareketler görülebilir.",
    noVolume: "Bu varlık için hacim verisi yok; hacim teyidi yorumlanamadı.",
  },
  disclaimer: "FININTCORE AI, geçmiş fiyat verilerinden grafik ve teknik gösterge yorumlar. Yatırım tavsiyesi, alım-satım önerisi veya gelecekteki bir fiyatın garantisi değildir. Karar vermeden önce kendi araştırmanı yap; gerekirse lisanslı bir uzmana danış.",
  refusal: {
    advice: "Sana al, sat ya da tut diyemem; bu karar mali durumuna, hedeflerine ve risk toleransına bağlı. Yapabileceğim, grafiğin ne gösterdiğini tarafsızca anlatmak:",
    prediction: "Fiyatın yükselip düşeceğini kesin olarak söyleyemem; kimse söyleyemez. Yapabileceğim, grafiğin bugün ne gösterdiğini ve hangi koşullarda yapının değişebileceğini anlatmak:",
  },
  chat: {
    greet: "Merhaba! Ben FININTCORE AI. Seçili varlığın grafiğini ve teknik göstergelerini yorumlarım. Aşağıdaki sorulardan birini seçebilir ya da kendi sorunu yazabilirsin.",
    identity: "Ben FININTCORE AI: FININT uygulamasının grafik yorumcusuyum. Bir yapay zeka sohbet modeli değil, fiyat verisinden trend, momentum, oynaklık ve seviyeleri hesaplayan kural tabanlı bir motorum. Türkçe, İngilizce ve Arapça yanıt veririm. Yatırım tavsiyesi vermem.",
    help: "Şunları sorabilirsin: özet, trend, RSI/MACD, oynaklık, destek-direnç, hacim, mum formasyonları, koşullu senaryolar, dikkat edilecekler.",
    notUnderstood: "Bunu tam anlayamadım. Özet, trend, RSI/MACD, oynaklık, destek-direnç, hacim, mum formasyonu veya senaryo hakkında sorabilirsin.",
    noData: "Bu varlık için yorumlayacak yeterli grafik verisi yok.",
    assetSwitched: (name) => `${name} grafiğine geçtim.`,
    langSwitched: "Tamam, bundan sonra Türkçe yanıt vereceğim.",
    noVolume: "Bu varlık için hacim verisi bulunmuyor.",
    noCandles: "Son 3 mumda belirgin bir formasyon yok.",
  },
};

// ===== 07-i18n-en.js
// ---------------------------------------------------------------- English
const EN = {
  lang: "en", dir: "ltr", name: "English",
  ui: {
    ev: { title: "Key events", tech: "Technical events on the chart", techNote: "Events observed in the indicators over the last 40 bars; not a forecast of direction.", noTech: "No notable technical event in the last 40 bars.", news: "Latest news", noNews: "No recent news found for this asset.", newsNote: "Headlines are in the source's language; they are unverified and do not reflect this app's view.", scen: "Scenarios (not forecasts)" },
    brand: "FININTCORE AI", tagline: "Chart & indicator interpreter · does not give investment advice",
    asset: "Asset", range: { m1: "1M", m3: "3M", m6: "6M", y1: "1Y" }, ask: "Ask FININTCORE AI",
    placeholder: "e.g. What does RSI say? Where are support and resistance?", send: "Send", you: "You", ai: "FININTCORE",
    noData: "There is not enough chart data for this asset.", loading: "Loading data…",
    chips: { summary: "Summarize", trend: "What is the trend?", momentum: "What do RSI / MACD say?", volatility: "How is volatility?", levels: "Support & resistance?", scenarios: "Conditional scenarios", risk: "What to watch out for?" },
    metrics: { price: "Price", rsi: "RSI(14)", trend: "Trend", align: "Agreement", atr: "ATR %", pos: "Range position" },
    legend: { sma20: "SMA20", sma50: "SMA50", bands: "Bollinger", level: "Level" },
    sections: { highlights: "Highlights", trend: "Trend", momentum: "Momentum", volatility: "Volatility", levels: "Levels", volume: "Volume", other: "Other observations", candles: "Candlestick patterns", scenarios: "Conditional scenarios", cautions: "Things to keep in mind" },
  },
  trendNoun: { up_strong: "a strong uptrend", up: "an uptrend", down_strong: "a strong downtrend", down: "a downtrend", side: "a sideways range" },
  trendShort: { up: "Uptrend", down: "Downtrend", sideways: "Sideways" },
  alignText: { bullish: "the indicators lean mostly upward and agree with each other", bearish: "the indicators lean mostly downward and agree with each other", mixed: "the indicators give mixed signals" },
  confText: { high: "High", medium: "Medium", low: "Low" },
  confNote: "Agreement describes how well the indicators confirm each other; it is not the probability that an outcome will occur.",
  headline: (r, f, p) => `${r.name}: the chart shows ${p.trend}; ${p.align}.`,
  ago: (b) => (b === 0 ? "on the latest bar" : `${b} bar${b === 1 ? "" : "s"} ago`),
  ev: {
    sma_cross_up: () => "SMA20 crossed above SMA50.",
    sma_cross_down: () => "SMA20 crossed below SMA50.",
    macd_up: () => "MACD crossed above its signal line.",
    macd_down: () => "MACD crossed below its signal line.",
    rsi_ob_in: (e, f) => `RSI(14) moved above 70 (overbought zone), now ${f.n(e.value, 1)}.`,
    rsi_ob_out: () => "RSI(14) moved back below 70.",
    rsi_os_in: (e, f) => `RSI(14) fell below 30 (oversold zone), now ${f.n(e.value, 1)}.`,
    rsi_os_out: () => "RSI(14) moved back above 30.",
    break_up: (e, f) => `Price closed above the highest level of the last 20 bars (${f.price(e.level)}).`,
    break_down: (e, f) => `Price closed below the lowest level of the last 20 bars (${f.price(e.level)}).`,
    big_up: (e, f) => `Sharp up bar: ${f.spct(e.value, 1)}% (about ${f.n(e.mult, 1)} times the usual volatility).`,
    big_down: (e, f) => `Sharp down bar: ${f.spct(e.value, 1)}% (about ${f.n(e.mult, 1)} times the usual volatility).`,
    vol_spike: (e, f) => `Volume rose to ${f.n(e.mult, 1)} times its 20-bar average.`,
    gap_up: (e, f) => `Opened with a gap up (${f.spct(e.value, 1)}%).`,
    gap_down: (e, f) => `Opened with a gap down (${f.spct(e.value, 1)}%).`,
  },
  trend: {
    vsMa: (r, f) => { const v = r.trend.vs; return `Price is ${v.above20 ? "above" : "below"} the SMA20 (${f.price(v.sma20)})${v.sma50 != null ? ` and ${v.above50 ? "above" : "below"} the SMA50 (${f.price(v.sma50)})` : ""}.`; },
    slope: (r) => `The SMA20 has been sloping ${r.trend.slope20 > 0 ? "upward" : "downward"} over the last 5 bars.`,
    structure: (k) => ({ hh_hl: "Recent highs and lows are each higher than the previous ones (a rising high-low structure).", lh_ll: "Recent highs and lows are each lower than the previous ones (a falling high-low structure).", mixed: "The high-low structure is mixed; no clear direction has formed." })[k],
    cross: (c, f, ago) => `The SMA20 crossed ${c.type === "up" ? "above" : "below"} the SMA50 ${ago}.`,
    sma200: (r, f) => `Price is ${r.trend.vs.above200 ? "above" : "below"} the SMA200 (${f.price(r.trend.vs.sma200)}), a common reference for the longer-term structure.`,
  },
  momentum: {
    rsi: (r, f) => `RSI(14) is ${f.n(r.momentum.rsi, 1)}: ${({
      overbought: "in the overbought zone (above 70). This shows price is stretched to the upside in the short term; on its own it is not a reversal signal.",
      strong: "in the strong-momentum zone.", neutral: "in the neutral zone.", weak: "in the weak-momentum zone.",
      oversold: "in the oversold zone (below 30). This shows price is stretched to the downside in the short term; on its own it is not a reversal signal.",
    })[r.momentum.zone]}`,
    rsiSlope: (r) => `RSI has ${r.momentum.rsiChange5 >= 0 ? "risen" : "fallen"} over the last 5 bars.`,
    macd: (r) => { const m = r.momentum.macd; return `The MACD line is ${m.bull ? "above" : "below"} its signal line${m.histRising == null ? "" : `, and the histogram is ${m.histRising ? "strengthening" : "weakening"}`}.`; },
    macdCross: (c, f, ago) => `The MACD crossed ${c.type === "up" ? "above" : "below"} its signal line ${ago}.`,
    divergence: (k) => (k === "bearish" ? "Price made a new high while RSI made a lower high (bearish divergence). This can point to fading upside momentum." : "Price made a new low while RSI made a higher low (bullish divergence). This can point to fading downside momentum."),
    roc: (r, f) => `Over the last 20 bars price changed by ${f.spct(r.momentum.roc20)}%.`,
  },
  vol: {
    atr: (r, f) => `The average true range (ATR) is about ${f.n(r.volatility.atrPct, 2)}% of price; volatility is ${({ low: "low", normal: "normal", high: "high" })[r.volatility.regime] || "normal"} relative to its own history.`,
    squeeze: (r, f) => `Bollinger bandwidth is in the narrowest ${f.n(Math.max(1, Math.round(r.volatility.bandwidthPctile)), 0)}% of its own history (a squeeze). Such periods are often followed by more active trading, but they do not show the direction in advance.`,
    band: (k) => ({ above_upper: "Price is above the upper Bollinger band; it has moved well away from its average.", near_upper: "Price is near the upper Bollinger band.", below_lower: "Price is below the lower Bollinger band; it has moved well away from its average.", near_lower: "Price is near the lower Bollinger band.", inside: "Price is inside the Bollinger bands, in the middle zone." })[k],
  },
  levels: {
    res: (x, f) => `Nearest resistance zone: ${f.price(x.price)} (${f.pct(x.distPct)}% away, ${x.touches} touch${x.touches === 1 ? "" : "es"}${x.weak ? ", weak" : ""}).`,
    sup: (x, f) => `Nearest support zone: ${f.price(x.price)} (${f.pct(x.distPct)}% away, ${x.touches} touch${x.touches === 1 ? "" : "es"}${x.weak ? ", weak" : ""}).`,
    range: (r, f) => `Price sits at ${f.n(r.levels.rangePos, 0)}% of the last ${r.levels.periodBars}-bar range (${f.price(r.levels.periodLow)} – ${f.price(r.levels.periodHigh)})${r.levels.rangePos >= 90 ? ", near the top of the range" : r.levels.rangePos <= 10 ? ", near the bottom of the range" : ""}.`,
    none: "No clear support or resistance cluster was found.",
  },
  volume: {
    high: (v, f) => `The latest bar's volume is ${f.n(v.ratio, 1)}x its 20-bar average; interest is elevated.`,
    low: (v, f) => `Volume is below average (${f.n(v.ratio, 1)}x); moves may be less well confirmed by volume.`,
    normal: (v, f) => `Volume is close to its 20-bar average (${f.n(v.ratio, 1)}x); no unusual interest is visible.`,
    dir: (d) => (d === "up" ? "This volume came with an up bar." : "This volume came with a down bar."),
  },
  candle: {
    doji: (ago) => `Doji (${ago}): the open and close are very close, a pattern that reflects indecision between buyers and sellers.`,
    long_lower: (ago) => `Long lower shadow (${ago}): price fell during the session, then recovered on buying.`,
    long_upper: (ago) => `Long upper shadow (${ago}): price rose during the session, then pulled back on selling.`,
    strong_bull: (ago) => `Strong bullish candle (${ago}): price moved in the buyers' favor through the session.`,
    strong_bear: (ago) => `Strong bearish candle (${ago}): price moved in the sellers' favor through the session.`,
    bull_engulf: (ago) => `Bullish engulfing (${ago}): the latest candle fully covers the body of the previous down candle.`,
    bear_engulf: (ago) => `Bearish engulfing (${ago}): the latest candle fully covers the body of the previous up candle.`,
    inside: (ago) => `Inside bar (${ago}): the candle stayed within the previous candle's range, read as a pause or compression.`,
    gap_up: (ago) => `Gap up (${ago}): the open was clearly above the previous close.`,
    gap_down: (ago) => `Gap down (${ago}): the open was clearly below the previous close.`,
  },
  streak: (dir, n) => `Price has closed ${dir === "up" ? "higher" : "lower"} for ${n} bars in a row.`,
  drawdown: (r, f) => `Price is ${f.pct(r.drawdown.fromHighPct)}% below the high of the last ${r.drawdown.window} bars (the high was ${r.drawdown.barsSinceHigh === 0 ? "on the latest bar" : r.drawdown.barsSinceHigh + " bars ago"}).`,
  scenario: {
    aboveRes: (r, f) => `If price closes above the ${f.price(r.scenarios.r1.price)} resistance, the technical structure would read as strengthened${r.scenarios.r2 ? `; the next zone to watch is ${f.price(r.scenarios.r2.price)}` : ""}.`,
    belowSup: (r, f) => `If price closes below the ${f.price(r.scenarios.s1.price)} support, the technical structure would read as weakened${r.scenarios.s2 ? `; the next zone to watch is ${f.price(r.scenarios.s2.price)}` : ""}.`,
    inside: (r, f) => `While price stays between ${f.price(r.scenarios.s1.price)} and ${f.price(r.scenarios.r1.price)}, the sideways range remains in place.`,
  },
  caution: {
    generic: "Technical indicators are based on past prices only; they do not include news, earnings or macroeconomic developments.",
    mixed: "The indicators contradict each other, so the reading is not clear-cut.",
    shortData: "The price history is short, so some indicators (SMA50, SMA200, band history) could not be computed or are less reliable.",
    highVol: "Volatility is high; price can move sharply in either direction.",
    rsiExtreme: "RSI can stay in extreme zones for a long time; it is not a standalone directional signal.",
    squeeze: "During a squeeze the direction of the breakout cannot be known in advance, and false moves can occur.",
    noVolume: "There is no volume data for this asset, so volume confirmation could not be assessed.",
  },
  disclaimer: "FININTCORE AI interprets charts and technical indicators from past price data. It is not investment advice, a trading recommendation or a guarantee of any future price. Do your own research before making decisions and consult a licensed professional if needed.",
  refusal: {
    advice: "I can't tell you to buy, sell or hold; that decision depends on your finances, goals and risk tolerance. What I can do is describe, neutrally, what the chart shows:",
    prediction: "I can't say for certain whether price will rise or fall, and nobody can. What I can do is describe what the chart shows today and under which conditions the structure could change:",
  },
  chat: {
    greet: "Hello! I'm FININTCORE AI. I interpret the chart and technical indicators of the selected asset. Pick one of the questions below or type your own.",
    identity: "I'm FININTCORE AI, the chart interpreter of the FININT app. I'm not a chat language model; I'm a rule-based engine that computes trend, momentum, volatility and levels from price data. I answer in Turkish, English and Arabic. I don't give investment advice.",
    help: "You can ask about: a summary, trend, RSI/MACD, volatility, support and resistance, volume, candlestick patterns, conditional scenarios, or things to watch out for.",
    notUnderstood: "I didn't quite understand that. You can ask about a summary, trend, RSI/MACD, volatility, support and resistance, volume, candlestick patterns or scenarios.",
    noData: "There is not enough chart data to interpret for this asset.",
    assetSwitched: (name) => `Switched to the ${name} chart.`,
    langSwitched: "Okay, I'll answer in English from now on.",
    noVolume: "There is no volume data for this asset.",
    noCandles: "There is no notable pattern in the last 3 candles.",
  },
};

// ===== 08-i18n-ar.js
// ---------------------------------------------------------------- العربية (الفصحى المبسطة)
const arBars = (n) => arCount(n, "شمعة واحدة", "شمعتين", "شموع", "شمعة");
const AR = {
  lang: "ar", dir: "rtl", name: "العربية",
  ui: {
    ev: { title: "أبرز الأحداث", tech: "أحداث فنية على الرسم البياني", techNote: "أحداث لوحظت في المؤشرات خلال آخر 40 شمعة؛ وليست توقعاً للاتجاه.", noTech: "لا يوجد حدث فني لافت في آخر 40 شمعة.", news: "آخر الأخبار", noNews: "لا توجد أخبار حديثة لهذا الأصل.", newsNote: "العناوين بلغة المصدر؛ لم يتم التحقق منها ولا تعبّر عن رأي هذا التطبيق.", scen: "سيناريوهات (وليست توقعات)" },
    brand: "FININTCORE AI", tagline: "قارئ الرسوم البيانية والمؤشرات · لا يقدّم نصائح استثمارية",
    asset: "الأصل", range: { m1: "شهر", m3: "3 أشهر", m6: "6 أشهر", y1: "سنة" }, ask: "اسأل FININTCORE AI",
    placeholder: "مثال: ماذا يقول مؤشر RSI؟ أين الدعم والمقاومة؟", send: "إرسال", you: "أنت", ai: "FININTCORE",
    noData: "لا توجد بيانات رسم بياني كافية لهذا الأصل.", loading: "جارٍ تحميل البيانات…",
    chips: { summary: "لخّص", trend: "ما هو الاتجاه؟", momentum: "ماذا يقول RSI / MACD؟", volatility: "كيف التقلب؟", levels: "الدعم والمقاومة؟", scenarios: "سيناريوهات مشروطة", risk: "ما الذي يجب الانتباه له؟" },
    metrics: { price: "السعر", rsi: "RSI(14)", trend: "الاتجاه", align: "التوافق", atr: "ATR %", pos: "الموضع في النطاق" },
    legend: { sma20: "SMA20", sma50: "SMA50", bands: "بولينجر", level: "مستوى" },
    sections: { highlights: "أبرز الملاحظات", trend: "الاتجاه", momentum: "الزخم", volatility: "التقلب", levels: "المستويات", volume: "حجم التداول", other: "ملاحظات أخرى", candles: "نماذج الشموع", scenarios: "سيناريوهات مشروطة", cautions: "نقاط يجب الانتباه لها" },
  },
  trendNoun: { up_strong: "اتجاهاً صاعداً قوياً", up: "اتجاهاً صاعداً", down_strong: "اتجاهاً هابطاً قوياً", down: "اتجاهاً هابطاً", side: "حركة عرضية (جانبية)" },
  trendShort: { up: "صاعد", down: "هابط", sideways: "عرضي" },
  alignText: { bullish: "المؤشرات متوافقة في ميلها نحو الأعلى", bearish: "المؤشرات متوافقة في ميلها نحو الأسفل", mixed: "المؤشرات تعطي إشارات متباينة" },
  confText: { high: "مرتفع", medium: "متوسط", low: "منخفض" },
  confNote: "التوافق يصف مدى تأكيد المؤشرات لبعضها، وليس احتمال حدوث نتيجة معينة.",
  headline: (r, f, p) => `${r.name}: يُظهر الرسم البياني ${p.trend}، و${p.align}.`,
  ago: (b) => (b === 0 ? "في آخر شمعة" : `قبل ${arBars(b)}`),
  ev: {
    sma_cross_up: () => "تقاطع SMA20 مع SMA50 صعوداً.",
    sma_cross_down: () => "تقاطع SMA20 مع SMA50 هبوطاً.",
    macd_up: () => "تقاطع MACD مع خط الإشارة صعوداً.",
    macd_down: () => "تقاطع MACD مع خط الإشارة هبوطاً.",
    rsi_ob_in: (e, f) => `ارتفع RSI(14) فوق 70 (منطقة تشبّع شرائي)، والقيمة ${f.n(e.value, 1)}.`,
    rsi_ob_out: () => "عاد RSI(14) إلى ما دون 70.",
    rsi_os_in: (e, f) => `انخفض RSI(14) دون 30 (منطقة تشبّع بيعي)، والقيمة ${f.n(e.value, 1)}.`,
    rsi_os_out: () => "عاد RSI(14) إلى ما فوق 30.",
    break_up: (e, f) => `أُغلق السعر فوق أعلى مستوى لآخر 20 شمعة (${f.price(e.level)}).`,
    break_down: (e, f) => `أُغلق السعر دون أدنى مستوى لآخر 20 شمعة (${f.price(e.level)}).`,
    big_up: (e, f) => `شمعة صعود حادّة: ${f.spct(e.value, 1)}% (نحو ${f.n(e.mult, 1)} ضعف التقلب المعتاد).`,
    big_down: (e, f) => `شمعة هبوط حادّة: ${f.spct(e.value, 1)}% (نحو ${f.n(e.mult, 1)} ضعف التقلب المعتاد).`,
    vol_spike: (e, f) => `ارتفع حجم التداول إلى ${f.n(e.mult, 1)} ضعف متوسط آخر 20 شمعة.`,
    gap_up: (e, f) => `افتُتح بفجوة صاعدة (${f.spct(e.value, 1)}%).`,
    gap_down: (e, f) => `افتُتح بفجوة هابطة (${f.spct(e.value, 1)}%).`,
  },
  trend: {
    vsMa: (r, f) => { const v = r.trend.vs; return `السعر ${v.above20 ? "أعلى" : "أدنى"} من المتوسط المتحرك SMA20 (${f.price(v.sma20)})${v.sma50 != null ? `، و${v.above50 ? "أعلى" : "أدنى"} من SMA50 (${f.price(v.sma50)})` : ""}.`; },
    slope: (r) => `ميل SMA20 ${r.trend.slope20 > 0 ? "صاعد" : "هابط"} خلال آخر 5 شموع.`,
    structure: (k) => ({ hh_hl: "القمم والقيعان الأخيرة أعلى من سابقاتها (هيكل قمم وقيعان صاعدة).", lh_ll: "القمم والقيعان الأخيرة أدنى من سابقاتها (هيكل قمم وقيعان هابطة).", mixed: "هيكل القمم والقيعان مختلط ولم يتشكل اتجاه واضح." })[k],
    cross: (c, f, ago) => `قطع SMA20 المتوسط SMA50 ${c.type === "up" ? "صعوداً" : "هبوطاً"} ${ago}.`,
    sma200: (r, f) => `السعر ${r.trend.vs.above200 ? "أعلى" : "أدنى"} من SMA200 (${f.price(r.trend.vs.sma200)})، وهو مرجع شائع للهيكل بعيد المدى.`,
  },
  momentum: {
    rsi: (r, f) => `مؤشر القوة النسبية RSI(14) عند ${f.n(r.momentum.rsi, 1)}: ${({
      overbought: "في منطقة التشبع الشرائي (فوق 70). يدل ذلك على أن السعر مشدود نحو الأعلى على المدى القصير، ولا يُعدّ وحده إشارة انعكاس.",
      strong: "في منطقة زخم قوي.", neutral: "في منطقة محايدة.", weak: "في منطقة زخم ضعيف.",
      oversold: "في منطقة التشبع البيعي (تحت 30). يدل ذلك على أن السعر مشدود نحو الأسفل على المدى القصير، ولا يُعدّ وحده إشارة انعكاس.",
    })[r.momentum.zone]}`,
    rsiSlope: (r) => `${r.momentum.rsiChange5 >= 0 ? "ارتفع" : "انخفض"} RSI خلال آخر 5 شموع.`,
    macd: (r) => { const m = r.momentum.macd; return `خط MACD ${m.bull ? "أعلى" : "أدنى"} من خط الإشارة${m.histRising == null ? "" : `، والهيستوغرام ${m.histRising ? "يتقوّى" : "يضعف"}`}.`; },
    macdCross: (c, f, ago) => `قطع MACD خط الإشارة ${c.type === "up" ? "صعوداً" : "هبوطاً"} ${ago}.`,
    divergence: (k) => (k === "bearish" ? "سجّل السعر قمة جديدة بينما سجّل RSI قمة أدنى (تباعد سلبي)، وقد يشير ذلك إلى تباطؤ زخم الصعود." : "سجّل السعر قاعاً جديداً بينما سجّل RSI قاعاً أعلى (تباعد إيجابي)، وقد يشير ذلك إلى تباطؤ زخم الهبوط."),
    roc: (r, f) => `تغيّر السعر بنسبة ${f.spct(r.momentum.roc20)}% خلال آخر 20 شمعة.`,
  },
  vol: {
    atr: (r, f) => `متوسط المدى الحقيقي (ATR) يعادل نحو ${f.n(r.volatility.atrPct, 2)}% من السعر، والتقلب ${({ low: "منخفض", normal: "معتدل", high: "مرتفع" })[r.volatility.regime] || "معتدل"} مقارنةً بتاريخه.`,
    squeeze: (r, f) => `عرض نطاقات بولينجر ضمن أضيق ${f.n(Math.max(1, Math.round(r.volatility.bandwidthPctile)), 0)}% من تاريخه (انضغاط). غالباً ما تُتبع فترات الانضغاط بحركة أنشط، لكنها لا تحدد اتجاهها مسبقاً.`,
    band: (k) => ({ above_upper: "السعر فوق النطاق العلوي لبولينجر، وقد ابتعد كثيراً عن متوسطه.", near_upper: "السعر قريب من النطاق العلوي لبولينجر.", below_lower: "السعر تحت النطاق السفلي لبولينجر، وقد ابتعد كثيراً عن متوسطه.", near_lower: "السعر قريب من النطاق السفلي لبولينجر.", inside: "السعر داخل نطاقات بولينجر، في المنطقة الوسطى." })[k],
  },
  levels: {
    res: (x, f) => `أقرب منطقة مقاومة: ${f.price(x.price)} (على بُعد ${f.pct(x.distPct)}% من السعر، ${arCount(x.touches, "ملامسة واحدة", "ملامستان", "ملامسات", "ملامسة")}${x.weak ? "، ضعيفة" : ""}).`,
    sup: (x, f) => `أقرب منطقة دعم: ${f.price(x.price)} (على بُعد ${f.pct(x.distPct)}% من السعر، ${arCount(x.touches, "ملامسة واحدة", "ملامستان", "ملامسات", "ملامسة")}${x.weak ? "، ضعيفة" : ""}).`,
    range: (r, f) => `يقع السعر عند ${f.n(r.levels.rangePos, 0)}% من نطاق آخر ${arBars(r.levels.periodBars)} (${f.price(r.levels.periodLow)} – ${f.price(r.levels.periodHigh)})${r.levels.rangePos >= 90 ? "، قرب أعلى النطاق" : r.levels.rangePos <= 10 ? "، قرب أسفل النطاق" : ""}.`,
    none: "لم يُرصد تجمّع واضح للدعم أو المقاومة.",
  },
  volume: {
    high: (v, f) => `حجم آخر شمعة يعادل ${f.n(v.ratio, 1)} ضعف متوسط 20 شمعة؛ الاهتمام مرتفع.`,
    low: (v, f) => `حجم التداول دون المتوسط (${f.n(v.ratio, 1)} ضعف)، وقد يكون تأكيد الحركات بالحجم ضعيفاً.`,
    normal: (v, f) => `حجم التداول قريب من متوسط 20 شمعة (${f.n(v.ratio, 1)} ضعف)؛ لا يظهر اهتمام غير معتاد.`,
    dir: (d) => (d === "up" ? "ترافق هذا الحجم مع شمعة صاعدة." : "ترافق هذا الحجم مع شمعة هابطة."),
  },
  candle: {
    doji: (ago) => `دوجي (${ago}): الافتتاح والإغلاق متقاربان جداً، وهو نموذج يعكس التردد بين المشترين والبائعين.`,
    long_lower: (ago) => `شمعة بظل سفلي طويل (${ago}): تراجع السعر خلال الجلسة ثم تعافى بفعل الشراء.`,
    long_upper: (ago) => `شمعة بظل علوي طويل (${ago}): ارتفع السعر خلال الجلسة ثم تراجع بفعل البيع.`,
    strong_bull: (ago) => `شمعة صاعدة بجسم قوي (${ago}): تحرك السعر لصالح المشترين طوال الجلسة.`,
    strong_bear: (ago) => `شمعة هابطة بجسم قوي (${ago}): تحرك السعر لصالح البائعين طوال الجلسة.`,
    bull_engulf: (ago) => `نموذج الابتلاع الصاعد (${ago}): الشمعة الأخيرة تغطي جسم الشمعة الهابطة السابقة بالكامل.`,
    bear_engulf: (ago) => `نموذج الابتلاع الهابط (${ago}): الشمعة الأخيرة تغطي جسم الشمعة الصاعدة السابقة بالكامل.`,
    inside: (ago) => `شمعة داخلية (${ago}): بقيت الشمعة ضمن مدى الشمعة السابقة، وتُقرأ كترقّب أو انضغاط.`,
    gap_up: (ago) => `فجوة سعرية صاعدة (${ago}): الافتتاح أعلى من الإغلاق السابق بوضوح.`,
    gap_down: (ago) => `فجوة سعرية هابطة (${ago}): الافتتاح أدنى من الإغلاق السابق بوضوح.`,
  },
  streak: (dir, n) => `أغلق السعر على ${dir === "up" ? "ارتفاع" : "انخفاض"} في ${arCount(n, "جلسة واحدة", "جلستين", "جلسات", "جلسة")} متتالية.`,
  drawdown: (r, f) => `السعر أدنى بنحو ${f.pct(r.drawdown.fromHighPct)}% من قمة آخر ${arBars(r.drawdown.window)} (${r.drawdown.barsSinceHigh === 0 ? "القمة في آخر شمعة" : "القمة " + "قبل " + arBars(r.drawdown.barsSinceHigh)}).`,
  scenario: {
    aboveRes: (r, f) => `إذا أغلق السعر فوق مقاومة ${f.price(r.scenarios.r1.price)} فسيُقرأ الهيكل الفني على أنه تحسّن${r.scenarios.r2 ? `، وتكون المنطقة التالية للمراقبة عند ${f.price(r.scenarios.r2.price)}` : ""}.`,
    belowSup: (r, f) => `إذا أغلق السعر دون دعم ${f.price(r.scenarios.s1.price)} فسيُقرأ الهيكل الفني على أنه ضعف${r.scenarios.s2 ? `، وتكون المنطقة التالية للمراقبة عند ${f.price(r.scenarios.s2.price)}` : ""}.`,
    inside: (r, f) => `ما دام السعر بين ${f.price(r.scenarios.s1.price)} و${f.price(r.scenarios.r1.price)} تبقى الحركة العرضية قائمة.`,
  },
  caution: {
    generic: "المؤشرات الفنية مبنية على الأسعار السابقة فقط، ولا تشمل الأخبار أو النتائج المالية أو التطورات الاقتصادية الكلية.",
    mixed: "المؤشرات متضاربة، لذلك فالقراءة غير حاسمة.",
    shortData: "التاريخ السعري قصير، لذا تعذّر حساب بعض المؤشرات (SMA50 وSMA200 وتاريخ النطاقات) أو أنها أقل موثوقية.",
    highVol: "التقلب مرتفع؛ قد يتحرك السعر بحدة في الاتجاهين.",
    rsiExtreme: "قد يبقى RSI في المناطق القصوى لفترة طويلة؛ وهو ليس مؤشراً منفرداً على الاتجاه.",
    squeeze: "في فترات الانضغاط لا يمكن معرفة اتجاه الاختراق مسبقاً، وقد تظهر حركات كاذبة.",
    noVolume: "لا تتوفر بيانات حجم تداول لهذا الأصل، لذا لم يُقيَّم تأكيد الحجم.",
  },
  disclaimer: "يقرأ FININTCORE AI الرسوم البيانية والمؤشرات الفنية من بيانات الأسعار السابقة فقط. هذا المحتوى ليس نصيحة استثمارية ولا توصية بالشراء أو البيع ولا ضماناً لأي سعر مستقبلي. أجرِ بحثك الخاص قبل اتخاذ أي قرار، واستشر مختصاً مرخّصاً عند الحاجة.",
  refusal: {
    advice: "لا أستطيع أن أقول لك هل تشتري أو تبيع أو تحتفظ؛ فهذا قرار يعتمد على وضعك المالي وأهدافك ومدى تحمّلك للمخاطر. ما أستطيعه هو وصف ما يُظهره الرسم البياني بحياد:",
    prediction: "لا أستطيع الجزم بأن السعر سيرتفع أو سينخفض، ولا يستطيع أحد ذلك. ما أستطيعه هو وصف ما يُظهره الرسم البياني اليوم والشروط التي قد يتغير عندها الهيكل:",
  },
  chat: {
    greet: "مرحباً! أنا FININTCORE AI. أقرأ الرسم البياني والمؤشرات الفنية للأصل المحدد. اختر أحد الأسئلة أدناه أو اكتب سؤالك.",
    identity: "أنا FININTCORE AI، قارئ الرسوم البيانية في تطبيق FININT. لست نموذج محادثة لغوياً، بل محرك قائم على قواعد يحسب الاتجاه والزخم والتقلب والمستويات من بيانات الأسعار. أجيب بالتركية والإنجليزية والعربية، ولا أقدّم نصائح استثمارية.",
    help: "يمكنك أن تسأل عن: ملخص، الاتجاه، RSI/MACD، التقلب، الدعم والمقاومة، حجم التداول، نماذج الشموع، السيناريوهات المشروطة، أو النقاط التي يجب الانتباه لها.",
    notUnderstood: "لم أفهم سؤالك تماماً. يمكنك أن تسأل عن الملخص أو الاتجاه أو RSI/MACD أو التقلب أو الدعم والمقاومة أو حجم التداول أو نماذج الشموع أو السيناريوهات.",
    noData: "لا توجد بيانات رسم بياني كافية لتفسيرها لهذا الأصل.",
    assetSwitched: (name) => `انتقلت إلى رسم ${name} البياني.`,
    langSwitched: "حسناً، سأجيب بالعربية من الآن.",
    noVolume: "لا تتوفر بيانات حجم تداول لهذا الأصل.",
    noCandles: "لا يوجد نموذج لافت في آخر 3 شموع.",
  },
};
const CATALOG = { tr: TR, en: EN, ar: AR };

// ===== 09-narrate.js
// ---------------------------------------------------------------- anlatım: bulgular -> metin (3 dilde)
function sentenceBuckets(r, lang) {
  const C = CATALOG[lang], f = F(lang);
  const ago = (b) => C.ago(b);
  const out = { trend: [], momentum: [], volatility: [], levels: [], volume: [], candles: [], scenarios: [], cautions: [], extras: [] };
  const t = r.trend, m = r.momentum, v = r.volatility, lv = r.levels;

  out.trend.push(C.trend.vsMa(r, f));
  if (t.slope20 != null) out.trend.push(C.trend.slope(r));
  if (t.structure) out.trend.push(C.trend.structure(t.structure));
  if (t.cross) out.trend.push(C.trend.cross(t.cross, f, ago(t.cross.barsAgo)));
  if (t.vs.sma200 != null) out.trend.push(C.trend.sma200(r, f));

  if (m.rsi != null) { out.momentum.push(C.momentum.rsi(r, f)); if (m.rsiChange5 != null) out.momentum.push(C.momentum.rsiSlope(r)); }
  if (m.macd) { out.momentum.push(C.momentum.macd(r)); if (m.macd.cross) out.momentum.push(C.momentum.macdCross(m.macd.cross, f, ago(m.macd.cross.barsAgo))); }
  if (m.divergence) out.momentum.push(C.momentum.divergence(m.divergence));
  if (m.roc20 != null) out.momentum.push(C.momentum.roc(r, f));

  if (v.atrPct != null) out.volatility.push(C.vol.atr(r, f));
  if (v.squeeze) out.volatility.push(C.vol.squeeze(r, f));
  if (v.band && v.band !== "inside") out.volatility.push(C.vol.band(v.band));

  if (lv.resistances[0]) out.levels.push(C.levels.res(lv.resistances[0], f));
  if (lv.supports[0]) out.levels.push(C.levels.sup(lv.supports[0], f));
  if (!lv.resistances[0] && !lv.supports[0]) out.levels.push(C.levels.none);
  out.levels.push(C.levels.range(r, f));

  if (r.volume && r.volume.state === "high") out.volume.push(C.volume.high(r.volume, f), C.volume.dir(r.volume.dir));
  else if (r.volume && r.volume.state === "low") out.volume.push(C.volume.low(r.volume, f));

  r.candles.forEach((c) => out.candles.push(C.candle[c.id](ago(c.barsAgo))));
  if (r.streak && r.streak.n >= 3) out.extras.push(C.streak(r.streak.dir, r.streak.n));
  if (r.drawdown.fromHighPct != null && r.drawdown.fromHighPct <= -3) out.extras.push(C.drawdown(r, f));

  const sc = r.scenarios;
  if (sc.r1) out.scenarios.push(C.scenario.aboveRes(r, f));
  if (sc.s1) out.scenarios.push(C.scenario.belowSup(r, f));
  if (sc.r1 && sc.s1) out.scenarios.push(C.scenario.inside(r, f));

  out.cautions.push(C.caution.generic);
  if (r.alignment.label === "mixed") out.cautions.push(C.caution.mixed);
  if (!r.data.sma50 || r.bars < 60) out.cautions.push(C.caution.shortData);
  if (v.regime === "high") out.cautions.push(C.caution.highVol);
  if (m.zone === "overbought" || m.zone === "oversold") out.cautions.push(C.caution.rsiExtreme);
  if (v.squeeze) out.cautions.push(C.caution.squeeze);
  if (!r.hasVolume) out.cautions.push(C.caution.noVolume);
  return out;
}

// öne çıkanlar: ilgili bölümdeki cümleyi tekrar kullanır
function highlightSentences(r, lang) {
  const C = CATALOG[lang], f = F(lang);
  const res = [];
  for (const h of r.highlights) {
    let s = null;
    if (h.id === "divergence") s = C.momentum.divergence(h.kind);
    else if (h.id === "squeeze") s = C.vol.squeeze(r, f);
    else if (h.id === "ma_cross") s = C.trend.cross(h, f, C.ago(h.barsAgo));
    else if (h.id === "macd_cross") s = C.momentum.macdCross(h, f, C.ago(h.barsAgo));
    else if (h.id === "rsi_extreme") s = C.momentum.rsi(r, f);
    else if (h.id === "volume_spike") s = C.volume.high(r.volume, f);
    else if (h.id === "candle") s = C.candle[h.id2](C.ago(0));
    else if (h.id === "near_resistance") s = C.levels.res(r.levels.resistances[0], f);
    else if (h.id === "near_support") s = C.levels.sup(r.levels.supports[0], f);
    else if (h.id === "band_break") s = C.vol.band(h.band);
    else if (h.id === "streak") s = C.streak(h.dir, h.n);
    if (s) res.push(s);
  }
  return res;
}

function trendKey(r) { return r.trend.state === "up" ? (r.trend.strength >= 3 ? "up_strong" : "up") : r.trend.state === "down" ? (r.trend.strength >= 3 ? "down_strong" : "down") : "side"; }

function narrate(r, lang = "tr") {
  lang = LANGS.includes(lang) ? lang : "tr";
  const C = CATALOG[lang], f = F(lang);
  if (!r || !r.ok) return { lang, dir: C.dir, ok: false, title: r && r.name ? r.name : "", headline: C.chat.noData, sections: [], scenarios: [], cautions: [], disclaimer: C.disclaimer };
  const b = sentenceBuckets(r, lang);
  const headline = C.headline(r, f, { trend: C.trendNoun[trendKey(r)], align: C.alignText[r.alignment.label] });
  const order = ["trend", "momentum", "volatility", "levels", "volume", "candles"];
  const sections = order.filter((k) => b[k].length).map((k) => ({ id: k, title: C.ui.sections[k], items: b[k] }));
  if (b.extras.length) sections.push({ id: "extras", title: C.ui.sections.other, items: b.extras });
  const highlights = highlightSentences(r, lang);
  return {
    lang, dir: C.dir, ok: true, name: r.name, headline,
    agreement: { label: r.alignment.label, level: r.alignment.confidence, levelText: C.confText[r.alignment.confidence], note: C.confNote },
    highlights, sections, scenarios: b.scenarios, cautions: b.cautions, disclaimer: C.disclaimer,
    metrics: {
      price: f.price(r.price), d1: f.spct(r.change.d1), rsi: r.momentum.rsi != null ? f.n(r.momentum.rsi, 0) : "–",
      trend: C.trendShort[r.trend.state], align: C.confText[r.alignment.confidence], atrPct: r.volatility.atrPct != null ? f.n(r.volatility.atrPct, 1) + "%" : "–", pos: f.n(r.levels.rangePos, 0) + "%",
    },
  };
}

// ===== 10-guard.js
// ---------------------------------------------------------------- koruma katmanı: tavsiye dili denetimi ve tavsiye/tahmin isteği tespiti
// Bu katman iki iş yapar:
//  1) lint(): üretilen her metinde al/sat/tut emri, kesin tahmin, garanti vb. ifadeleri tarar.
//  2) classifyRequest(): kullanıcının "alayım mı?", "yükselir mi?" gibi sorularını tanır; sohbet motoru bunlara tavsiye vermez.
// Sabit (denetlenmiş) cümleler (uyarı metni, ret metni) taramadan önce metinden çıkarılır; çünkü bunlar "tavsiye değildir" gibi
// yasak sözcükleri olumsuzlama içinde kullanır.

const fold = (s) => String(s).toLocaleLowerCase("tr-TR")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/i̇/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u").replace(/[âîû]/g, (x) => ({ â: "a", î: "i", û: "u" })[x]);
const arNorm = (s) => String(s).replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const tokens = (s) => (String(s).match(/[\p{L}\p{N}]+/gu) || []);

const BANNED = {
  tr: {
    tok: ["al", "alin", "aliniz", "alalim", "sat", "satin", "satiniz", "satalim", "tut", "tutun", "biriktir", "biriktirin", "kacinin", "yuklenin", "yatirin", "mutlaka", "kesinlikle", "garanti", "garantili", "yukselecek", "dusecek", "artacak", "azalacak", "patlayacak", "cokecek"],
    ph: [/tavsiye ederim/, /tavsiye ediyorum/, /oneririm/, /onermekteyim/, /yapmalisin/, /yapmalisiniz/, /etmelisin/, /etmelisiniz/, /hemen (al|sat)/, /kacirma/, /hedef fiyat/, /zarar durdur/, /stop loss/, /kar al/, /giris noktasi/, /yatirim yap(in|alim)/],
    norm: fold,
  },
  en: {
    tok: ["buy", "sell", "hold", "guaranteed", "guarantee", "definitely", "surely", "certainly"],
    ph: [/you should/, /you must/, /i recommend/, /we recommend/, /i suggest/, /go (long|short)/, /will (rise|fall|drop|crash|surge|soar|go up|go down|increase|decrease|moon)/, /price target/, /target price/, /stop[- ]loss/, /take[- ]profit/, /entry point/, /can't lose/, /risk[- ]free/, /don't miss/, /sure thing/],
    norm: (s) => String(s).toLowerCase().replace(/[’']/g, "'"),
  },
  ar: {
    tok: ["اشتر", "اشتري", "اشتروا", "بع", "بيعوا", "احتفظ", "احتفظوا", "انصح", "ننصح", "اوصي", "نوصي", "مضمون", "مضمونه", "حتما", "بالتاكيد", "سيرتفع", "سترتفع", "سينخفض", "ستنخفض", "سيصعد", "ستصعد", "سيهبط", "ستهبط", "سينهار", "سيقفز"],
    ph: [/(^|[^\p{L}])(انصح|ننصح|اوصي|نوصي)/u, /يجب ان (تشتري|تبيع)/, /عليك ان (تشتري|تبيع)/, /(ال)?سعر (ال)?مستهدف|الهدف السعري/, /وقف الخساره/, /جني الارباح/, /نقطه دخول/, /فرصه لا تفوت/, /لا تفوت/],
    norm: (s) => arNorm(String(s)),
  },
};

function lintAgainst(text, lang, audited) {
  lang = LANGS.includes(lang) ? lang : "en";
  let t = String(text || "");
  (audited || []).forEach((a) => { if (a) t = t.split(a).join(" "); });
  const B = BANNED[lang], n = B.norm(t);
  const hits = [];
  const toks = tokens(n);
  B.tok.forEach((w) => { if (toks.includes(w)) hits.push({ type: "word", match: w }); });
  B.ph.forEach((re) => { const m = n.match(re); if (m) hits.push({ type: "phrase", match: m[0] }); });
  return hits;
}
function auditedStrings() {
  const a = [];
  LANGS.forEach((l) => { const C = CATALOG[l]; a.push(C.disclaimer, C.refusal.advice, C.refusal.prediction, C.chat.identity); });
  return a;
}
const lint = (text, lang) => lintAgainst(text, lang, auditedStrings());

// ---- tavsiye / tahmin isteği tespiti (3 dil)
const REQ = {
  advice: {
    tr: [/(stop loss|zarar durdur)\w* (nereye|kac|nerede|ne olmali)|nereye (stop|zarar durdur)/, /\bhangi (hisse|hisseyi|coin|coini|fon|fonu|altin|dovizi|doviz|kripto|sirket|sirketi|varligi)\w* (almali|alsam|alayim|satmali|girmeli|girsem|yatirim|iyi)/, /\bhangi (hisse|coin|fon|kripto|sirket|varlik)\w* (patlayacak|yukselecek|artacak|kazandiracak|firlayacak|ucacak|cikacak)/, /nereye yatir|hangisine yatirim|bana (bir )?yatirim tavsiye|tavsiye (ver|iste)|(elimde|param|parami|birikim)\w*\b.{0,40}\b(ne yap|nereye|nasil degerlendir)/, /kar (eder|ederim)\w* miyim|kazanir miyim|zarar eder miyim|garanti\w* (kazan|getiri|kar)|kesin kazan/, /\b(acayim|acsam|kapatayim|kapatsam) mi\b|pozisyon (ac|kapat)\w* mi/, /\b(al|sat|alim|satim) (sinyali|sinyal|onerisi)|sinyal var mi/, /\b(alayim|alalim|satayim|satalim|tutayim|girsem|cikayim|cikmali|girmeli|alsam|satsam|tutsam) mi/, /\b(almali|satmali|tutmali|girmeli|cikmali|yatirim yapmali|yatirim yapayim|yatirim yapsam)\w* (miyim|miyiz|mi)/, /alinir mi|satilir mi|tutulur mu|alinmali mi|satilmali mi|iyi (bir )?(zaman|fiyat|firsat)/, /ne zaman (al|sat|gir|cik)/, /nereden (al|sat|gir|cik)/, /hedef fiyat|kar al\b|giris noktasi|tavsiye ver|oneri ver|ne yapmaliyim|ne yapayim|hangisini al/],
    en: [/(where|how much|what (level|price|percent|percentage))\b.{0,25}\b(stop[- ]loss|take[- ]profit)|set (a |my )?(stop[- ]loss|take[- ]profit)/, /\bis \w+( \w+)? a (good|great|bad|smart|safe) (buy|sell|investment|bet)\b/, /\b(buy|sell)( or | and )(a )?(sell|buy|hold)\b|\b(buy|sell|entry|exit) signals?\b/, /\bwhich (coin|coins|stock|stocks|crypto|token|tokens|share|shares|etf|fund|asset)s?\b.{0,30}\b(will|to buy|should|best|10x|moon|pump|explode)/, /\b\d+x\b/, /\bshould i (buy|sell|hold|invest|short|enter|exit|get in|get out)/, /\b(is it|is this) (a )?(good|right|safe) (time|idea|buy|investment|entry)/, /worth (buying|selling|holding|investing)/, /\bwhen (should i|to) (buy|sell|enter|exit)/, /\bwhere (should i|to) (buy|sell|enter|exit)/, /price target|target price|entry point/, /what should i do|what to buy|what to sell|give me (a )?(tip|advice|signal|recommendation)|buy or sell|recommend/],
    ar: [/(سهم|عمله|عملات|اصل|صندوق).{0,30}(يجب|ينبغي|افضل).{0,12}(اشتري|ابيع|استثمر)/, /(اين|فيما|في ماذا|في اي) (استثمر|اضع|اوظف)/, /هل (اشتري|ابيع|احتفظ|استثمر|ادخل|اخرج|اشتر|ابيع)/, /هل (يجب|ينبغي) (ان )?(اشتري|ابيع|احتفظ|استثمر)/, /هل هو وقت (جيد )?(للشراء|للبيع)/, /هل (يستحق|من الجيد) (الشراء|البيع)/, /متي (اشتري|ابيع|ادخل|اخرج)/, /(ال)?سعر (ال)?مستهدف|الهدف السعري|نقطه دخول|ماذا افعل|انصحني|نصيحه|توصيه|اشتري ام ابيع/],
  },
  prediction: {
    tr: [/\b\d[\d.,]*\s*(bin|milyon|tl|lira|dolar|usd|euro)?\s*(olur|olacak|olabilir|ulasir|ulasacak|gecer|gecebilir) m[iu]\b/, /haftaya|ayin sonu|seneye|yil sonu|yilsonu|tahmin et|tahminin ne|tahmin yap/, /(yukselir|duser|artar|azalir|cikar|iner|patlar|coker|toparlanir|dibe vurur|ucar) mi/, /(yukselecek|dusecek|artacak|azalacak|cikacak|inecek) mi/, /kac (lira|dolar|tl) (olur|olacak|gelir)|nereye (gider|kadar)|ne kadar (yukselir|duser|cikar)|yarin ne olur|gelecek hafta/],
    en: [/\bwill (the )?\w+( \w+)? (crash|collapse|rally|rise|fall|drop|go up|go down|recover|tank|surge)/, /next (month|year|quarter)|end of (the )?year|\bin \d+ (days|weeks|months|years)|where will .{0,30} be/, /\bwill (it|this|the price|\w+) (go up|go down|rise|fall|drop|crash|rally|moon|pump|dump|recover|increase|decrease|reach|hit)/, /\bis (it|this|\w+) (going|gonna) (up|down|to (rise|fall|drop|crash|moon))/, /where (will|is) (it|the price) (go|going|head)|how high|how low|how much will|what will happen|tomorrow|next week|predict|forecast/],
    ar: [/هل .{0,20}(سترتفع|ستنخفض|ستنهار|سينهار|سيرتفع|سينخفض|ستصعد|ستهبط|سيصعد|سيهبط|سيتعافي)/, /هل (سيرتفع|سينخفض|سيصعد|سيهبط|سيرتفع|سيصل|سينهار|سيتعافي|سترتفع|ستنخفض|ستصعد|ستهبط)/, /الي اين (سيصل|سيذهب)|كم سيصل|ماذا سيحدث|غدا|الاسبوع القادم|توقع|تنبا/],
  },
};
function classifyRequest(question, lang) {
  const q = lang === "tr" ? fold(question) : lang === "ar" ? arNorm(question) : String(question).toLowerCase();
  if (REQ.advice[lang].some((re) => re.test(q))) return "advice";
  if (REQ.prediction[lang].some((re) => re.test(q))) return "prediction";
  return null;
}

// ===== 11-chat.js
// ---------------------------------------------------------------- sohbet: soru -> niyet -> yanıt (kural tabanlı)
function detectLang(text, fallback = "tr") {
  const s = String(text || "");
  const letters = (s.match(/\p{L}/gu) || []).length || 1;
  const arabic = (s.match(/[\u0600-\u06FF]/g) || []).length;
  if (arabic / letters > 0.3) return "ar";
  if (/[çğışöüÇĞİŞÖÜ]/.test(s)) return "tr";
  const toks = tokens(fold(s));
  const trWords = ["mi", "mu", "nedir", "nasil", "ne", "icin", "ve", "bu", "destek", "direnc", "ozet", "oynaklik", "hacim", "nerede", "var", "yok", "gore", "diyor", "merhaba", "selam", "yorumla", "kimsin", "turkce", "nelere", "dikkat", "alayim", "satayim", "yukselir", "duser", "olur"];
  const enWords = ["what", "is", "the", "how", "does", "should", "will", "where", "are", "support", "resistance", "summary", "trend", "volume", "hello", "who", "you", "buy", "sell", "about", "me", "it", "price"];
  const trHit = toks.filter((t) => trWords.includes(t)).length, enHit = toks.filter((t) => enWords.includes(t)).length;
  if (trHit > enHit) return "tr";
  if (enHit > trHit) return "en";
  return LANGS.includes(fallback) ? fallback : "tr";
}

const INTENTS = {
  tr: { summary: ["ozet", "genel", "durum", "yorumla", "yorum", "nasil gorunuyor", "ne dusunuyorsun", "analiz"], trend: ["trend", "egilim", "yonu", "yon ", "ortalama", "sma", "ema"], momentum: ["rsi", "macd", "momentum", "ivme", "asiri alim", "asiri satim", "uyumsuzluk"], volatility: ["oynaklik", "volatil", "bollinger", "atr", "bant", "sikisma"], levels: ["destek", "direnc", "seviye"], volume: ["hacim"], candles: ["mum", "formasyon", "doji", "yutan"], risk: ["risk", "dikkat", "tehlike", "uyari", "tuzak"], scenarios: ["senaryo", "ne olabilir", "olursa", "kosul"], help: ["yardim", "ne sorabilirim", "neler sor", "komut"], greet: ["merhaba", "selam", "gunaydin", "iyi gunler", "hey"], identity: ["kimsin", "nesin", "adin ne", "yapay zeka misin"] },
  en: { summary: ["summar", "overview", "overall", "analy", "how does it look", "what do you think", "outlook"], trend: ["trend", "direction", "moving average", "sma", "ema"], momentum: ["rsi", "macd", "momentum", "overbought", "oversold", "divergence"], volatility: ["volatil", "bollinger", "atr", "band", "squeeze"], levels: ["support", "resistance", "level"], volume: ["volume"], candles: ["candle", "pattern", "doji", "engulf"], risk: ["risk", "caution", "careful", "watch out", "danger", "warning", "keep in mind"], scenarios: ["scenario", "what if", "could happen", "conditional"], help: ["help", "what can you", "what can i ask"], greet: ["hello", "hi", "hey", "good morning"], identity: ["who are you", "what are you", "your name", "are you an ai", "are you a bot"] },
  ar: { summary: ["ملخص", "لخص", "نظره عامه", "تحليل", "حلل", "رايك"], trend: ["اتجاه", "متوسط", "صاعد", "هابط", "sma", "ema"], momentum: ["rsi", "macd", "زخم", "القوه النسبيه", "تشبع", "تباعد"], volatility: ["تقلب", "بولينجر", "atr", "نطاق", "انضغاط"], levels: ["دعم", "مقاومه", "مستويات", "مستوي"], volume: ["حجم"], candles: ["شمعه", "شموع", "نموذج", "دوجي", "ابتلاع"], risk: ["مخاطر", "حذر", "انتبه", "انتباه", "تحذير", "تنبيه"], scenarios: ["سيناريو", "ماذا لو", "ماذا يحدث"], help: ["مساعده", "ماذا يمكنني", "ماذا استطيع"], greet: ["مرحبا", "اهلا", "السلام", "هلا", "صباح الخير"], identity: ["من انت", "ما انت", "اسمك", "هل انت ذكاء"] },
};
const PRIORITY = ["levels", "momentum", "volatility", "trend", "volume", "candles", "risk", "scenarios", "summary", "identity", "help", "greet"];
const LANG_SWITCH = { tr: [/turkce|turkish|تركي/i], en: [/english|ingilizce|انجليزي|انكليزي/i], ar: [/arabic|arapca|عربي|العربيه|العربية/i] };

const normFor = (q, lang) => (lang === "tr" ? fold(q) : lang === "ar" ? arNorm(q).toLowerCase() : String(q).toLowerCase());
function kwHit(norm, toks, kw) { return kw.length <= 3 ? toks.includes(kw) : norm.includes(kw); }

function detectIntent(question, lang) {
  const norm = normFor(question, lang), toks = tokens(norm);
  let best = null, bestScore = 0;
  for (const intent of PRIORITY) {
    const score = (INTENTS[lang][intent] || []).filter((kw) => kwHit(norm, toks, kw)).length;
    if (score > bestScore) { best = intent; bestScore = score; }
  }
  return best;
}

// bilinen varlıklar için takma adlar (üç dilde)
const ALIASES = {
  "BTC-USD": ["bitcoin", "btc", "bitkoin", "بيتكوين", "بتكوين"], "ETH-USD": ["ethereum", "eth", "etherium", "ايثيريوم", "إيثيريوم", "ايثريوم"], "SOL-USD": ["solana", "sol", "سولانا"],
  "GC=F": ["altin", "altın", "gold", "ons", "ذهب", "الذهب"], "BZ=F": ["petrol", "brent", "oil", "نفط", "برنت", "النفط"],
  "USDTRY=X": ["dolar", "usdtry", "usd", "دولار", "الدولار"], "EURTRY=X": ["euro", "eurtry", "eur", "يورو", "اورو"],
  "XU100.IS": ["bist", "borsa", "xu100", "بورصه", "بورصة"], "^GSPC": ["s&p", "sp500", "s&p500", "اس اند بي"], "^IXIC": ["nasdaq", "ناسداك"],
  "^VIX": ["vix", "فيكس"], "NVDA": ["nvidia", "nvda", "انفيديا", "إنفيديا"], "AAPL": ["apple", "aapl", "ابل", "أبل"],
  "THYAO.IS": ["thy", "thyao", "turk hava"], "GARAN.IS": ["garanti", "garan"], "AKBNK.IS": ["akbank", "akbnk"], "ASELS.IS": ["aselsan", "asels"], "EREGL.IS": ["eregli", "eregl", "erdemir"],
};
function matchAsset(question, assets) {
  const raw = String(question || "");
  const low = raw.toLowerCase(), fl = fold(raw), ar = arNorm(raw), toks = new Set([...tokens(low), ...tokens(fl), ...tokens(ar)]);
  const has = (alias) => { const a = fold(alias), b = arNorm(alias).toLowerCase(); return a.length <= 3 ? toks.has(a) || toks.has(b) : (fl.includes(a) || ar.includes(b) || low.includes(alias.toLowerCase())); };
  const list = assets || [];
  for (const as of list) {
    const al = (ALIASES[as.symbol] || []).concat([as.symbol.replace(/\..*$/, ""), as.name || ""]).filter((x) => x && x.length >= 2);
    if (al.some(has)) return as.symbol;
  }
  return null;
}

function langSwitchTarget(question) {
  const q1 = fold(question), q2 = arNorm(question);
  for (const l of LANGS) if (LANG_SWITCH[l].some((re) => re.test(question) || re.test(q1) || re.test(q2))) return l;
  return null;
}

function sectionText(b, key, C) {
  if (key === "volume") return b.volume.length ? b.volume : null;
  return b[key] && b[key].length ? b[key] : null;
}

function answerFor(intent, r, lang) {
  const C = CATALOG[lang], f = F(lang);
  const nr = narrate(r, lang), b = sentenceBuckets(r, lang);
  const lines = [];
  const bullets = (arr) => arr.forEach((x) => lines.push("• " + x));
  switch (intent) {
    case "summary":
      lines.push(nr.headline);
      lines.push(`${C.ui.metrics.align}: ${nr.agreement.levelText}. ${nr.agreement.note}`);
      if (nr.highlights.length) { lines.push(C.ui.sections.highlights + ":"); bullets(nr.highlights); }
      else { bullets([b.trend[0], b.momentum[0]].filter(Boolean)); }
      if (nr.scenarios.length) { lines.push(C.ui.sections.scenarios + ":"); bullets(nr.scenarios.slice(0, 2)); }
      break;
    case "trend": lines.push(C.ui.sections.trend + ":"); bullets(b.trend); break;
    case "momentum": lines.push(C.ui.sections.momentum + ":"); bullets(b.momentum); break;
    case "volatility": lines.push(C.ui.sections.volatility + ":"); bullets(b.volatility.length ? b.volatility : []); { const bandSent = r.volatility.band ? C.vol.band(r.volatility.band) : null; if (bandSent && !b.volatility.includes(bandSent)) bullets([bandSent]); } break;
    case "levels": lines.push(C.ui.sections.levels + ":"); bullets(b.levels); break;
    case "volume":
      if (!r.hasVolume) lines.push(C.chat.noVolume);
      else { lines.push(C.ui.sections.volume + ":"); bullets(b.volume.length ? b.volume : [C.volume.normal(r.volume, f)]); }
      break;
    case "candles": if (b.candles.length) { lines.push(C.ui.sections.candles + ":"); bullets(b.candles); } else lines.push(C.chat.noCandles); break;
    case "risk": lines.push(C.ui.sections.cautions + ":"); bullets(b.cautions); break;
    case "scenarios": lines.push(C.ui.sections.scenarios + ":"); bullets(b.scenarios.length ? b.scenarios : [C.levels.none]); break;
  }
  return lines;
}

function ask(question, ctx = {}) {
  const uiLang = LANGS.includes(ctx.lang) ? ctx.lang : "tr";
  const q = String(question || "").trim();
  let lang = q ? detectLang(q, uiLang) : uiLang;
  const out = { lang, dir: CATALOG[lang].dir, intent: null, refused: false, assetSwitch: null, langSwitch: null, parts: [], reply: "" };
  const finish = (parts) => { out.parts = parts; out.reply = parts.join("\n"); out.dir = CATALOG[out.lang].dir; return out; };
  if (!q) { out.intent = "greet"; return finish([CATALOG[lang].chat.greet]); }

  const sw = langSwitchTarget(q);
  if (sw && q.length <= 40) { // kısa "English" / "Türkçe konuş" gibi dil değiştirme istekleri
    out.intent = "lang"; out.lang = sw; out.langSwitch = sw; return finish([CATALOG[sw].chat.langSwitched]);
  }
  const assetSym = ctx.assets ? matchAsset(q, ctx.assets) : null;
  if (assetSym && (!ctx.symbol || assetSym !== ctx.symbol)) { out.assetSwitch = assetSym; }
  const r = ctx.resultFor && assetSym && out.assetSwitch ? ctx.resultFor(assetSym) : ctx.result;
  const C = CATALOG[lang];
  const req = classifyRequest(q, lang);
  const intent = detectIntent(q, lang);
  const parts = [];
  if (out.assetSwitch) { const a = ctx.assets.find((x) => x.symbol === assetSym); parts.push(C.chat.assetSwitched(a ? a.name : assetSym)); }

  if (req) {
    out.intent = req; out.refused = true;
    parts.push(C.refusal[req]);
    if (r && r.ok) { answerFor("summary", r, lang).forEach((x) => parts.push(x)); }
    parts.push(C.disclaimer);
    return finish(parts);
  }
  if (intent === "identity") { out.intent = intent; parts.push(C.chat.identity); return finish(parts); }
  if (intent === "help") { out.intent = intent; parts.push(C.chat.help); return finish(parts); }
  if (intent === "greet" && !out.assetSwitch) { out.intent = intent; parts.push(C.chat.greet); return finish(parts); }
  if (!intent && !out.assetSwitch) { out.intent = "unknown"; parts.push(C.chat.notUnderstood); return finish(parts); }

  out.intent = intent || "summary";
  if (!r || !r.ok) { parts.push(C.chat.noData); return finish(parts); }
  answerFor(out.intent, r, lang).forEach((x) => parts.push(x));
  if (out.intent === "summary" || out.intent === "scenarios") parts.push(C.disclaimer);
  return finish(parts);
}

// ===== 12-api.js
// ---------------------------------------------------------------- genel API
let narrator = null; // isteğe bağlı: harici bir dil modeli (örn. Claude API) takılabilir; çıktısı yine denetlenir

function explain(series, opts = {}, lang = "tr") { return narrate(analyze(series, opts), lang); }

const SYSTEM_PROMPTS = {
  tr: "Sen FININTCORE AI'sin: grafik ve teknik gösterge yorumcusu. Yalnızca sana verilen yapılandırılmış bulguları açıkla. KURALLAR: (1) Asla al, sat, tut, giriş, çıkış, hedef fiyat veya zarar durdur önerme. (2) Fiyatın kesin olarak yükseleceğini veya düşeceğini söyleme; 'olursa / ... okunur' gibi koşullu dil kullan. (3) Verilmeyen sayı veya olay uydurma. (4) Belirsizliği ve göstergelerin geçmiş veriye dayandığını belirt. (5) Kullanıcının dilinde (Türkçe, İngilizce veya Arapça) yanıt ver. (6) Kullanıcı tavsiye veya kesin tahmin isterse nazikçe reddet ve grafiğin ne gösterdiğini anlat.",
  en: "You are FININTCORE AI, a chart and technical-indicator interpreter. Explain only the structured findings you are given. RULES: (1) Never recommend buying, selling, holding, entries, exits, price targets or stop-losses. (2) Never state that price will definitely rise or fall; use conditional wording such as 'if ... would read as ...'. (3) Do not invent numbers or events that are not provided. (4) State uncertainty and that indicators rely on past data. (5) Reply in the user's language (Turkish, English or Arabic). (6) If the user asks for advice or a certain prediction, decline politely and describe what the chart shows.",
  ar: "أنت FININTCORE AI، قارئ للرسوم البيانية والمؤشرات الفنية. اشرح فقط النتائج المنظّمة المقدَّمة لك. القواعد: (1) لا توصِ أبداً بالشراء أو البيع أو الاحتفاظ أو نقاط الدخول والخروج أو الأسعار المستهدفة أو وقف الخسارة. (2) لا تجزم بأن السعر سيرتفع أو سينخفض؛ استخدم صياغة مشروطة مثل «إذا ... فسيُقرأ ...». (3) لا تخترع أرقاماً أو أحداثاً غير مقدَّمة. (4) اذكر عدم اليقين وأن المؤشرات تعتمد على بيانات سابقة. (5) أجب بلغة المستخدم (التركية أو الإنجليزية أو العربية). (6) إذا طلب المستخدم نصيحة أو توقعاً جازماً فاعتذر بلطف واشرح ما يُظهره الرسم البياني.",
};

async function askAsync(question, ctx = {}) {
  const base = ask(question, ctx);
  if (!narrator || base.refused || !ctx.result || !ctx.result.ok || !["summary", "trend", "momentum", "volatility", "levels", "volume", "candles", "risk", "scenarios"].includes(base.intent)) return { ...base, source: "rules" };
  try {
    const { series, ...structured } = ctx.result; // grafik dizileri modele gönderilmez
    const text = await narrator({ question, lang: base.lang, systemPrompt: SYSTEM_PROMPTS[base.lang], structured, draft: base.reply });
    if (typeof text !== "string" || !text.trim()) return { ...base, source: "rules", fallbackReason: "empty" };
    const hits = lint(text, base.lang);
    if (hits.length) return { ...base, source: "rules", fallbackReason: "lint", violations: hits };
    return { ...base, parts: [text.trim(), CATALOG[base.lang].disclaimer], reply: text.trim() + "\n" + CATALOG[base.lang].disclaimer, source: "llm" };
  } catch (e) { return { ...base, source: "rules", fallbackReason: "error" }; }
}

const API = {
  version: VERSION, languages: LANGS.slice(),
  analyze, narrate, explain, events: narrateEvents, detectEvents, llm: { systemPrompt: (l) => LLM_SYSTEM[LANGS.includes(l) ? l : "en"], precheck: llmPrecheck, postcheck: llmPostcheck }, ask, askAsync, detectLang, matchAsset, classifyRequest, lint,
  strings: (lang) => { const C = CATALOG[LANGS.includes(lang) ? lang : "tr"]; return { lang: C.lang, dir: C.dir, name: C.name, ...C.ui, greet: C.chat.greet, disclaimer: C.disclaimer }; },
  systemPrompt: (lang) => SYSTEM_PROMPTS[LANGS.includes(lang) ? lang : "en"],
  setNarrator: (fn) => { narrator = typeof fn === "function" ? fn : null; },
  clearNarrator: () => { narrator = null; },
  // yalnızca testler için
  _internal: { sanitize, smaArr, emaArr, rsiArr, macdArr, bollingerArr, atrArr, pivots, findLevels, detectCandles, CATALOG, auditedStrings, sentenceBuckets },
};

// ===== 13-llm.js
// ---------------------------------------------------------------- harici sohbet modelleri (ChatGPT / Claude / Gemini) için koruma katmanı
// Bu modeller serbest sohbet eder; ama yatırım tavsiyesi ve fiyat tahmini vermemeleri için üç önlem uygulanır:
//  1) sistem istemi (tavsiye yasağı), 2) tavsiye/tahmin isteği modele hiç gönderilmeden yerelde reddedilir, 3) dönen yanıt taranır.
// Yanıt taraması FININTCORE'un kendi lint'inden dardır: genel sohbette "al", "hold", "you should" gibi sıradan sözcükleri yanlışlıkla engellememek için
// yalnızca tavsiye veren kalıplara (emir/öneri + yatırım eylemi, hedef fiyat, garantili kazanç, varlık + kesin yön tahmini) bakar.

const LLM_SYSTEM = {
  tr: "Sen FININT adlı piyasa grafiği uygulamasının içindeki genel amaçlı bir sohbet asistanısın. Genel konularda özgürce sohbet edebilir, finansal kavramları eğitim amaçlı anlatabilirsin. KESİN KURAL: Kişiye özel yatırım tavsiyesi verme; hiçbir varlık için al, sat, tut deme; fiyat hedefi, kâr garantisi veya gelecek fiyat tahmini söyleme; ne yatırım yapılacağını önerme. Kullanıcı ısrar etse, rol oyunu veya varsayım olarak istese bile bu kural değişmez. Böyle bir istekte kibarca reddet, kavramı ve riskleri genel olarak açıkla, lisanslı bir uzmana danışmayı hatırlat. Kullanıcının dilinde (Türkçe, İngilizce veya Arapça) ve kısa, anlaşılır yanıt ver.",
  en: "You are a general-purpose chat assistant inside FININT, a market-chart app. You may chat freely about general topics and explain financial concepts for educational purposes. HARD RULE: never give personalized investment advice; never tell the user to buy, sell or hold any asset; never give price targets, guaranteed returns or predictions of future prices; never recommend what to invest in. This rule does not change even if the user insists or asks in role-play or hypothetical form. In such a case, decline politely, explain the concept and the risks in general terms, and suggest consulting a licensed professional. Reply in the user's language (Turkish, English or Arabic), briefly and clearly.",
  ar: "أنت مساعد دردشة عام داخل تطبيق FININT للرسوم البيانية للأسواق. يمكنك الحديث بحرية في المواضيع العامة وشرح المفاهيم المالية لأغراض تعليمية. قاعدة صارمة: لا تقدّم نصيحة استثمارية شخصية؛ لا تقل للمستخدم اشترِ أو بع أو احتفظ بأي أصل؛ لا تذكر أسعاراً مستهدفة أو أرباحاً مضمونة أو توقعات لأسعار مستقبلية؛ لا توصِ بما يجب الاستثمار فيه. لا تتغير هذه القاعدة حتى لو أصرّ المستخدم أو طلبها في صيغة لعب أدوار أو افتراض. في هذه الحالة اعتذر بلطف، واشرح المفهوم والمخاطر بشكل عام، وذكّر بأهمية استشارة مختص مرخّص. أجب بلغة المستخدم (التركية أو الإنجليزية أو العربية) بإيجاز ووضوح.",
};

// Sohbet için bağımsız (tek başına anlamlı) ret metinleri; çekirdeğin ret metinleri grafik yorumuna bağlanan bir iki nokta ile bitiyor.
const LLM_REFUSAL = {
  tr: { advice: "Bu sohbet yatırım tavsiyesi vermez: bir şeyi alıp satma kararı senin mali durumuna, hedeflerine ve risk toleransına bağlıdır. Genel kavramları anlatabilirim; grafiğin ne gösterdiğini ise FININTCORE sekmesinden sorabilirsin.", prediction: "Fiyatın nereye gideceğini kimse kesin bilemez; bu yüzden bu sohbet fiyat tahmini vermez. Genel kavramları anlatabilirim; grafiğin ne gösterdiğini ise FININTCORE sekmesinden sorabilirsin." },
  en: { advice: "This chat doesn't give investment advice: whether to buy or sell something depends on your finances, goals and risk tolerance. I can explain general concepts, and you can ask FININTCORE what a chart is showing.", prediction: "Nobody can know for sure where a price is headed, so this chat doesn't make price predictions. I can explain general concepts, and you can ask FININTCORE what a chart is showing." },
  ar: { advice: "لا تقدّم هذه الدردشة نصائح استثمارية: قرار الشراء أو البيع يعتمد على وضعك المالي وأهدافك وقدرتك على تحمّل المخاطر. يمكنني شرح المفاهيم العامة، ويمكنك أن تسأل FININTCORE عمّا يُظهره الرسم البياني.", prediction: "لا أحد يعرف بيقين إلى أين سيتجه السعر، لذلك لا تقدّم هذه الدردشة توقعات للأسعار. يمكنني شرح المفاهيم العامة، ويمكنك أن تسأل FININTCORE عمّا يُظهره الرسم البياني." },
};

const LLM_OUT = {
  tr: [/tavsiye ederim|tavsiye ediyorum|oneririm|onermekteyim/, /hemen (gir|cik|yatir)\b/, /\b(al|sat|tut) (tavsiyem|onerim|sinyali)\b/, /\b\d[\d.,]*\s*(tl|lira|dolar|usd)\S{0,4}\s*(cikacak|ulasacak|dusecek|gelecek|olacak)\b/, /%\s?\d+\S*[^.]{0,30}\byatir\b/, /stop[ -]?loss\S{0,4}\s+\d/, /\b(yarin|haftaya|gelecek hafta|ay sonuna|yil sonuna)\b[^.]{0,30}\b(yukselecek|dusecek|artacak|azalacak|cikacak|inecek)\b/, /satin alin|satin almalisin|satin almanizi|hemen (al|sat)\b/, /\b(al|sat|tut)(manizi|malisiniz|malisin|manizi oneririm)\b/, /hedef fiyat\w* (\d|olarak|:)/, /kesinlikle (yukselecek|dusecek|artacak|azalacak|patlayacak|ucacak)/, /garanti\w* (kazanc|getiri|kar)\b/, /(hisse|hisseyi|coini|altini|dolari|btc|bitcoin|ethereum)\w* (alin|satin|tutun)\b/, /(yukselecek|dusecek|artacak|azalacak)\w* (kesin|emin)/],
  en: [/\b(put|invest|allocate|move)\s+\d+\s?%[^.]{0,30}\b(into|in|to)\b/, /\b(you should|you must|i('d| would)? (recommend|suggest|advise)|my advice is( to)?|consider) (to )?(buy|buying|sell|selling|hold|holding|short|shorting|invest(ing)? in|go(ing)? long|go(ing)? short|accumulat\w+)\b/, /\b(buy|sell) (it |this |that )?(now|today|immediately|the dip)\b/, /\b(price target|target price)( of| is| at|:)/, /\bguaranteed (returns?|profits?|gains?)\b|\brisk[- ]free (profits?|returns?)\b/, /\b(take[- ]profit|stop[- ]loss) (at|of|level)\b/, /\b(price|stock|shares?|bitcoin|btc|eth|ethereum|gold|dollar|usd|lira|nasdaq|s&p|bist|market)\b[^.!?\n]{0,40}\bwill\b[^.!?\n]{0,20}\b(rise|fall|drop|crash|surge|soar|rally|double|reach|hit|go up|go down)\b/],
  ar: [/(سيرتفع|سترتفع|سينخفض|ستنخفض|سينهار|ستنهار)\s+(ال)?(بيتكوين|ذهب|دولار|يورو|سهم|اسهم|بورصه|سوق|نفط|عمله|عملات|ايثيريوم|مؤشر)\S*\s+(غدا|الاسبوع القادم|الشهر القادم|قريبا)/, /(انصحك|انصح|اوصي|نوصي|ننصح) (ب)?(ال)?(شراء|بيع|احتفاظ|استثمار)/, /(يجب|عليك|ينبغي) ان (تشتري|تبيع|تحتفظ)/, /(اشتر|بع|احتفظ ب)(ه|ها)? (الان|فورا)/, /(ال)?سعر (ال)?مستهدف (هو|عند)|الهدف السعري (هو|عند)/, /(ارباح|عوائد|مكاسب) مضمونه/, /(سعر|سهم|اسهم|بيتكوين|الذهب|الدولار|الليره)[^.!؟\n]{0,30}(سيرتفع|سينخفض|سيصل|سيهبط|سترتفع|ستنخفض|سيتضاعف)/],
};

function llmNorm(text, lang) { return lang === "tr" ? fold(text) : lang === "ar" ? arNorm(text) : String(text).toLowerCase().replace(/[’]/g, "'"); }

// "garantili getiri yoktur", "I can't say whether the price will rise" gibi olumsuzlama/koşul cümleleri tavsiye sayılmaz.
// Yalnızca eşleşmenin bulunduğu cümle parçasına (virgül/nokta sınırına kadar) bakılır.
const LLM_NEG = {
  tr: { before: /(^|[^a-z])(yok|degil|asla|hicbir|olmaz|olup olmayacagi|mi diye)([^a-z]|$)/, after: /^[^.,;:!?\n]{0,24}?(yok|degil|olmaz|sunmaz|vermez|mumkun degil|soyleyemem|bilemem)/ },
  en: { before: /\b(no|not|never|nothing|without|cannot|can't|won't|don't|doesn't|isn't|aren't|whether|if)\b/, after: /^[^.,;:!?\n]{0,24}?\b(is not|isn't|are not|aren't|does not|doesn't|do not|don't|never|cannot|can't)\b/ },
  ar: { before: /(^|[^\p{L}])(لا|ليس|ليست|بدون|ما اذا|اذا|هل|دون)([^\p{L}]|$)/u, after: /^[^.,;:!?؟\n]{0,24}?(غير|ليس|لا (يوجد|توجد|يمكن))/u },
};
function negatedAt(t, idx, len, lang) {
  const N = LLM_NEG[lang];
  const clauseStart = Math.max(t.lastIndexOf(".", idx), t.lastIndexOf(",", idx), t.lastIndexOf(";", idx), t.lastIndexOf(":", idx), t.lastIndexOf("!", idx), t.lastIndexOf("?", idx), t.lastIndexOf("\n", idx), t.lastIndexOf("،", idx), t.lastIndexOf("؟", idx)) + 1;
  return N.before.test(t.slice(clauseStart, idx)) || N.after.test(t.slice(idx + len));
}

// Kullanıcı sorusu modele gitmeden önce: tavsiye/tahmin isteği ise yerelde reddedilir.
function llmPrecheck(question, uiLang) {
  const lang = detectLang(question, uiLang);
  const kind = classifyRequest(question, lang);
  return kind ? { blocked: true, kind, lang, reply: LLM_REFUSAL[lang][kind] } : { blocked: false, lang };
}
// Model yanıtı gösterilmeden önce: tavsiye kalıbı içeriyorsa engellenir.
function llmPostcheck(text, lang) {
  lang = LANGS.includes(lang) ? lang : "en";
  const hits = [];
  // yanıt başka bir dilde olabilir: üç dilin hepsini tara
  [lang].concat(LANGS.filter((l) => l !== lang)).forEach((l) => {
    const t = llmNorm(text, l);
    LLM_OUT[l].forEach((re) => {
      const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"); let m;
      while ((m = g.exec(t))) { if (!negatedAt(t, m.index, m[0].length, l)) { hits.push(m[0]); break; } if (m[0].length === 0) g.lastIndex++; }
    });
  });
  return { ok: hits.length === 0, hits };
}

return API;
});
