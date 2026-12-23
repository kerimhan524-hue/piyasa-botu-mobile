/* FININTCORE AI — FININT'e bağlı, bağımsız sohbet uygulaması.
   Yapay zekâ yanıtları Supabase sunucu fonksiyonu (finintcore-chat) üzerinden Groq'tan gelir; Groq anahtarı bu dosyada YOKTUR.
   Sohbet geçmişi yalnızca bu cihazda (localStorage) tutulur. Yatırım tavsiyesi verilmez. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const A = window.FININT_AUTH || { enabled: false, whenReady: (f) => f() };
  const CFG = window.FININT_AUTH_CONFIG || {};
  const FN_URL = (CFG.supabaseUrl || "").replace(/\/+$/, "") + "/functions/v1/finintcore-chat";
  const MAX_HIST = 60, SEND_WINDOW = 10, SEND_CHARS = 1500;

  // ------------------------------------------------------------------ metinler
  const T = {
    tr: {
      sub: "FININT'e bağlı yapay zekâ asistanı · insan değil", ph: "Bir şey yaz…", send: "Gönder", data: "FININT piyasa verisini sohbete kat",
      clear: "🗑️ Sohbeti sil", back: "← FININT'e dön", out: "Çıkış yap", noPush: "Bu sürümde telefon bildirimi yok.",
      homeAria: "FININT'e dön", look: "🎨 Görünüm", lkTitle: "Görünüm", lkTheme: "Tema", lkAccent: "Vurgu rengi", lkSize: "Yazı boyutu", lkDens: "Mesaj aralığı", lkReset: "Sıfırla", lkDone: "Tamam",
      themes: { dark: "Koyu", light: "Açık", amoled: "Siyah", sepia: "Okuma" }, accents: { blue: "Mavi", green: "Yeşil", purple: "Mor", orange: "Turuncu", pink: "Pembe", cyan: "Turkuaz" },
      sizes: { s: "Küçük", m: "Orta", l: "Büyük" }, dens: { cozy: "Rahat", tight: "Sıkı" },
      foot: "Yapay zekâ hata yapabilir. Yatırım tavsiyesi değildir.", moodPre: "Sezdiğim ruh hali", moodNote: "tahmini · kaydedilmez", ctxUsed: "📊 FININT verisi kullanıldı",
      retry: "Tekrar dene", confirmClear: "Bu telefondaki sohbet geçmişi silinsin mi?", delivering: "Yanıt yazılıyor",
      welcome: "Merhaba! Ben FININTCORE AI — FININT uygulamasına bağlı bir yapay zekâ asistanıyım (insan değilim). Piyasaları, grafikleri ve göstergeleri birlikte anlamaya çalışırız. Yatırım tavsiyesi vermem. Bugün nasıl hissediyorsun?",
      nTitle: "Başlamadan önce", nOk: "Anladım, başla",
      nList: ["Ben FININTCORE AI'yım: FININT'e bağlı bir yapay zekâ asistanıyım, insan değilim.",
        "Yatırım tavsiyesi vermem: al/sat demem, fiyat tahmini veya getiri vaadi yapmam. Grafikleri ve kavramları anlamana yardım ederim.",
        "Mesajların yanıt üretmek için sunucumuz üzerinden Groq'a (ABD) gönderilir. Mesaj içeriğini biz saklamayız; geçmiş yalnızca bu telefonda durur. Groq güvenlik amacıyla verileri geçici (en fazla yaklaşık 30 gün) tutabilir. Şifre, kart, kimlik gibi hassas bilgi yazma.",
        "Ruh halini yalnızca bu konuşma içinde tahmin ederim; bu bir sağlık değerlendirmesi değildir ve kaydedilmez."],
      quick: ["RSI nedir, nasıl yorumlanır?", "Piyasalarda şu an neler oluyor?", "Risk yönetimi nedir?", "Biraz stresliyim, piyasa beni yordu"],
      err: { auth: "Oturumun süresi dolmuş olabilir. Menüden çıkış yapıp tekrar giriş yap.", hourly: (n) => `Saatlik sohbet sınırına ulaştın. ${n} dk sonra tekrar dene.`, daily: "Bugünlük sohbet sınırına ulaştın. Yarın tekrar dene.",
        quota: "Bugünkü ortak kullanım kotası doldu. Yarın tekrar dene.", busy: "Yapay zekâ servisi şu an yoğun. Biraz sonra tekrar dene.",
        setup: "Sohbet servisi henüz tam kurulmamış. (Yönetici: Supabase ayarlarını kontrol et.)", nofn: "Sohbet servisi bulunamadı. (Yönetici: finintcore-chat fonksiyonu Supabase'e yüklenmeli.)",
        net: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.", generic: "Bir sorun oluştu. Tekrar dene.", noauth: "Üyelik ayarı bulunamadı; sohbet kullanılamıyor." },
      mood: { calm: ["😌", "sakin"], anxious: ["😟", "endişeli"], excited: ["🤩", "heyecanlı"], stressed: ["😣", "stresli"], sad: ["😔", "üzgün"], angry: ["😠", "kızgın"], uncertain: ["🤔", "kararsız"], curious: ["🧐", "meraklı"], frustrated: ["😤", "hayal kırıklığı"], hopeful: ["🙂", "umutlu"], neutral: ["😐", "nötr"] },
    },
    en: {
      sub: "AI assistant connected to FININT · not a human", ph: "Type something…", send: "Send", data: "Include FININT market data in the chat",
      clear: "🗑️ Clear chat", back: "← Back to FININT", out: "Sign out", noPush: "Phone notifications are not available in this version.",
      homeAria: "Back to FININT", look: "🎨 Appearance", lkTitle: "Appearance", lkTheme: "Theme", lkAccent: "Accent color", lkSize: "Text size", lkDens: "Message spacing", lkReset: "Reset", lkDone: "Done",
      themes: { dark: "Dark", light: "Light", amoled: "Black", sepia: "Reading" }, accents: { blue: "Blue", green: "Green", purple: "Purple", orange: "Orange", pink: "Pink", cyan: "Teal" },
      sizes: { s: "Small", m: "Medium", l: "Large" }, dens: { cozy: "Comfortable", tight: "Compact" },
      foot: "AI can make mistakes. This is not investment advice.", moodPre: "Mood I sensed", moodNote: "estimate · not saved", ctxUsed: "📊 FININT data used",
      retry: "Try again", confirmClear: "Delete the chat history on this phone?", delivering: "Writing a reply",
      welcome: "Hi! I'm FININTCORE AI — an AI assistant connected to the FININT app (I'm not a human). We can work through markets, charts and indicators together. I don't give investment advice. How are you feeling today?",
      nTitle: "Before we start", nOk: "Got it, let's go",
      nList: ["I'm FININTCORE AI: an AI assistant connected to FININT. I'm not a human.",
        "I don't give investment advice: no buy/sell calls, price predictions or return promises. I help you understand charts and concepts.",
        "Your messages are sent through our server to Groq (USA) to generate replies. We don't store message content; the history stays only on this phone. Groq may keep data temporarily (up to about 30 days) for safety. Don't type passwords, card numbers or ID details.",
        "I only estimate mood within this conversation; it is not a health assessment and is not saved."],
      quick: ["What is RSI and how is it read?", "What's happening in the markets right now?", "What is risk management?", "I'm a bit stressed, the market is wearing me out"],
      err: { auth: "Your session may have expired. Sign out from the menu and sign in again.", hourly: (n) => `You've reached the hourly chat limit. Try again in ${n} min.`, daily: "You've reached today's chat limit. Try again tomorrow.",
        quota: "Today's shared usage quota is used up. Try again tomorrow.", busy: "The AI service is busy right now. Try again shortly.",
        setup: "The chat service isn't fully set up yet. (Admin: check the Supabase settings.)", nofn: "Chat service not found. (Admin: the finintcore-chat function must be deployed to Supabase.)",
        net: "Couldn't connect. Check your internet and try again.", generic: "Something went wrong. Try again.", noauth: "Membership settings not found; chat is unavailable." },
      mood: { calm: ["😌", "calm"], anxious: ["😟", "anxious"], excited: ["🤩", "excited"], stressed: ["😣", "stressed"], sad: ["😔", "sad"], angry: ["😠", "angry"], uncertain: ["🤔", "uncertain"], curious: ["🧐", "curious"], frustrated: ["😤", "frustrated"], hopeful: ["🙂", "hopeful"], neutral: ["😐", "neutral"] },
    },
    ar: {
      sub: "مساعد ذكاء اصطناعي مرتبط بـ FININT · ولست إنسانًا", ph: "اكتب شيئًا…", send: "إرسال", data: "أضف بيانات سوق FININT إلى المحادثة",
      clear: "🗑️ حذف المحادثة", back: "→ العودة إلى FININT", out: "تسجيل الخروج", noPush: "إشعارات الهاتف غير متاحة في هذا الإصدار.",
      homeAria: "العودة إلى FININT", look: "🎨 المظهر", lkTitle: "المظهر", lkTheme: "السمة", lkAccent: "اللون المميز", lkSize: "حجم الخط", lkDens: "تباعد الرسائل", lkReset: "إعادة ضبط", lkDone: "تم",
      themes: { dark: "داكن", light: "فاتح", amoled: "أسود", sepia: "قراءة" }, accents: { blue: "أزرق", green: "أخضر", purple: "بنفسجي", orange: "برتقالي", pink: "وردي", cyan: "فيروزي" },
      sizes: { s: "صغير", m: "متوسط", l: "كبير" }, dens: { cozy: "مريح", tight: "مضغوط" },
      foot: "قد يخطئ الذكاء الاصطناعي. هذه ليست نصيحة استثمارية.", moodPre: "المزاج الذي لاحظته", moodNote: "تقديري · لا يُحفظ", ctxUsed: "📊 تم استخدام بيانات FININT",
      retry: "حاول مرة أخرى", confirmClear: "هل تريد حذف سجل المحادثة على هذا الهاتف؟", delivering: "جارٍ كتابة الرد",
      welcome: "مرحبًا! أنا FININTCORE AI — مساعد ذكاء اصطناعي مرتبط بتطبيق FININT (لست إنسانًا). يمكننا معًا فهم الأسواق والرسوم البيانية والمؤشرات. لا أقدّم نصائح استثمارية. كيف تشعر اليوم؟",
      nTitle: "قبل أن نبدأ", nOk: "فهمت، لنبدأ",
      nList: ["أنا FININTCORE AI: مساعد ذكاء اصطناعي مرتبط بـ FININT، ولست إنسانًا.",
        "لا أقدّم نصائح استثمارية: لا أقول اشترِ أو بِع، ولا أتوقع الأسعار ولا أعد بأرباح. أساعدك على فهم الرسوم البيانية والمفاهيم.",
        "تُرسل رسائلك عبر خادمنا إلى Groq (الولايات المتحدة) لإنشاء الردود. لا نحفظ محتوى الرسائل، ويبقى السجل على هذا الهاتف فقط. قد تحتفظ Groq بالبيانات مؤقتًا (حتى نحو 30 يومًا) لأغراض الأمان. لا تكتب كلمات مرور أو بيانات بطاقات أو هوية.",
        "أقدّر المزاج داخل هذه المحادثة فقط؛ وهذا ليس تقييمًا صحيًا ولا يُحفظ."],
      quick: ["ما هو مؤشر RSI وكيف يُقرأ؟", "ماذا يحدث في الأسواق الآن؟", "ما هي إدارة المخاطر؟", "أشعر ببعض التوتر، السوق أرهقني"],
      err: { auth: "ربما انتهت جلستك. سجّل الخروج من القائمة ثم سجّل الدخول مرة أخرى.", hourly: (n) => `وصلت إلى حد المحادثة في الساعة. حاول بعد ${n} دقيقة.`, daily: "وصلت إلى حد المحادثة اليومي. حاول غدًا.",
        quota: "استُنفدت حصة الاستخدام المشتركة لليوم. حاول غدًا.", busy: "خدمة الذكاء الاصطناعي مشغولة الآن. حاول بعد قليل.",
        setup: "خدمة المحادثة لم تُعدّ بالكامل بعد. (للمسؤول: راجع إعدادات Supabase.)", nofn: "لم يتم العثور على خدمة المحادثة. (للمسؤول: يجب نشر الدالة finintcore-chat في Supabase.)",
        net: "تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.", generic: "حدث خطأ. حاول مرة أخرى.", noauth: "إعدادات العضوية غير موجودة؛ المحادثة غير متاحة." },
      mood: { calm: ["😌", "هادئ"], anxious: ["😟", "قلق"], excited: ["🤩", "متحمس"], stressed: ["😣", "متوتر"], sad: ["😔", "حزين"], angry: ["😠", "غاضب"], uncertain: ["🤔", "متردد"], curious: ["🧐", "فضولي"], frustrated: ["😤", "محبط"], hopeful: ["🙂", "متفائل"], neutral: ["😐", "محايد"] },
    },
  };

  // ------------------------------------------------------------------ durum
  const S = { lang: "tr", hist: [], busy: false, accepted: false, useData: true, uid: "anon", snap: null, snapAt: 0 };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* depolama yoksa bellekte devam */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* yoksay */ } },
  };
  const tx = () => T[S.lang];
  const histKey = () => "fc_hist_" + S.uid;

  // ------------------------------------------------------------------ görünüm tercihi (yalnızca bu cihazda; çıkışta silinmez, kişisel veri değildir)
  const THEME_BG = { dark: "#0e1116", light: "#f5f7fa", amoled: "#000000", sepia: "#f4ecd8" };
  const ACCENTS = { blue: "#5aa9ff", green: "#2ecc71", purple: "#a78bfa", orange: "#f59e0b", pink: "#f472b6", cyan: "#22d3ee" };
  const DEF_PREF = { theme: "dark", accent: "blue", fs: "m", dens: "cozy" };
  let PREF = Object.assign({}, DEF_PREF);
  function loadPref() {
    const p = store.get("fcpref_v1", {}) || {};
    PREF = { theme: THEME_BG[p.theme] ? p.theme : DEF_PREF.theme, accent: ACCENTS[p.accent] ? p.accent : DEF_PREF.accent,
      fs: p.fs === "s" || p.fs === "l" ? p.fs : "m", dens: p.dens === "tight" ? "tight" : "cozy" };
  }
  function applyPref() {
    const d = document.documentElement;
    d.setAttribute("data-theme", PREF.theme); d.style.setProperty("--accent", ACCENTS[PREF.accent]);
    if (PREF.fs === "m") d.removeAttribute("data-fs"); else d.setAttribute("data-fs", PREF.fs);
    if (PREF.dens === "cozy") d.removeAttribute("data-dens"); else d.setAttribute("data-dens", PREF.dens);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", THEME_BG[PREF.theme]);
  }
  function setPref(k, v) { PREF[k] = v; store.set("fcpref_v1", PREF); applyPref(); renderLook(); }
  function renderLook() {
    const t = tx(), body = $("#lkBody"); body.textContent = "";
    const group = (label, key, items, swatch) => {
      const g = el("div", "grp"); g.appendChild(el("div", "gl", label));
      const o = el("div", "opts"); o.setAttribute("role", "group"); o.setAttribute("aria-label", label);
      items.forEach(([val, name]) => {
        const b = el("button", swatch ? "sw" : "", swatch ? "" : name); b.type = "button"; b.dataset.k = key; b.dataset.v = val;
        if (swatch) { b.style.background = ACCENTS[val]; b.setAttribute("aria-label", name); b.title = name; }
        b.setAttribute("aria-pressed", String(PREF[key] === val)); b.addEventListener("click", () => setPref(key, val)); o.appendChild(b);
      });
      g.appendChild(o); body.appendChild(g);
    };
    group(t.lkTheme, "theme", Object.keys(THEME_BG).map((k) => [k, t.themes[k]]));
    group(t.lkAccent, "accent", Object.keys(ACCENTS).map((k) => [k, t.accents[k]]), true);
    group(t.lkSize, "fs", ["s", "m", "l"].map((k) => [k, t.sizes[k]]));
    group(t.lkDens, "dens", ["cozy", "tight"].map((k) => [k, t.dens[k]]));
  }
  function openLook(open) {
    const s = $("#look"); s.hidden = !open;
    if (open) { renderLook(); const f = s.querySelector('.opts button[aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); } else { $("#menuBtn").focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------------ yardımcılar
  function clean(text) {
    return String(text == null ? "" : text).replace(/\r/g, "").replace(/\*\*(.+?)\*\*/gs, "$1").replace(/__(.+?)__/gs, "$1").replace(/`+/g, "")
      .replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").trim();
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // ---- küçük arayüz iyileştirmeleri: kopyala, aşağı kaydır, karakter sayacı
  const UI = { tr: ["Kopyala", "Kopyalandı ✓", "Aşağı git", "kalan"], en: ["Copy", "Copied ✓", "Jump to latest", "left"], ar: ["نسخ", "تم النسخ ✓", "إلى الأسفل", "متبقٍ"] };
  function copyBtn(text) {
    const b = el("button", "cp", "⧉ " + UI[S.lang][0]); b.type = "button";
    b.addEventListener("click", async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(clean(text)); ok = true; } catch (e) {
        try { const t = document.createElement("textarea"); t.value = clean(text); t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); ok = document.execCommand("copy"); t.remove(); } catch (e2) {}
      }
      if (ok) { b.textContent = UI[S.lang][1]; setTimeout(() => { b.textContent = "⧉ " + UI[S.lang][0]; }, 1500); }
    });
    return b;
  }
  function updDown() {
    const m = $("#msgs"), d = $("#downBtn"); if (!m || !d) return;
    d.hidden = m.scrollHeight - m.scrollTop - m.clientHeight < 140; d.setAttribute("aria-label", UI[S.lang][2]); d.title = UI[S.lang][2];
  }
  function updCount() {
    const i = $("#inp"), c = $("#cnt"); if (!i || !c) return;
    const left = 1000 - i.value.length; c.hidden = left > 150; c.textContent = left + " " + UI[S.lang][3];
  }
  const scrollEnd = () => { const m = $("#msgs"); m.scrollTop = m.scrollHeight; };

  // ------------------------------------------------------------------ çizim
  function bubble(m) {
    const b = el("div", "b " + (m.role === "user" ? "u" : "a"), clean(m.content)); b.setAttribute("dir", "auto"); return b;
  }
  function metaOf(m) {
    if (m.role !== "assistant") return null;
    const parts = [];
    const okGuard = !m.guard || m.guard === "ok" || m.guard === "declined";
    if (okGuard && m.mood && tx().mood[m.mood.label]) {
      const [emo, name] = tx().mood[m.mood.label];
      const c = el("span", "chip", `${emo} ${tx().moodPre}: ${name} · ${tx().moodNote}`); parts.push(c);
    }
    if (m.ctx) parts.push(el("span", "chip", tx().ctxUsed));
    if (!parts.length) return null;
    const d = el("div", "meta"); parts.forEach((p) => d.appendChild(p)); return d;
  }
  function render() {
    const box = $("#msgs"); box.textContent = "";
    if (!S.hist.length) { const w = bubble({ role: "assistant", content: tx().welcome }); w.classList.add("welcome"); box.appendChild(w); }
    S.hist.forEach((m) => { box.appendChild(bubble(m)); const mt = metaOf(m); if (mt) box.appendChild(mt); if (m.role === "assistant" && m.guard !== "crisis") box.appendChild(copyBtn(m.content)); });
    scrollEnd(); updDown();
  }
  function renderQuick() {
    const q = $("#quick"); q.textContent = "";
    if (S.hist.length) return;
    tx().quick.forEach((t) => { const b = el("button", "", t); b.type = "button"; b.addEventListener("click", () => { if (!S.busy && S.accepted) send(t); }); q.appendChild(b); });
  }
  function applyLang() {
    const t = tx();
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === "ar" ? "rtl" : "ltr";
    $("#tSub").textContent = t.sub; $("#inp").placeholder = t.ph; $("#send").setAttribute("aria-label", t.send);
    $("#tData").textContent = t.data; $("#clearBtn").textContent = t.clear; $("#backLink").textContent = t.back; $("#outBtn").textContent = t.out;
    $("#tNoPush").textContent = t.noPush; $("#tFoot").textContent = t.foot;
    $("#nTitle").textContent = t.nTitle; $("#nOk").textContent = t.nOk;
    $("#homeTop").setAttribute("aria-label", t.homeAria); $("#homeTop").title = t.homeAria;
    $("#lookBtn").textContent = t.look; $("#lkTitle").textContent = t.lkTitle; $("#lkReset").textContent = t.lkReset; $("#lkDone").textContent = t.lkDone;
    if (!$("#look").hidden) renderLook();
    const ul = $("#nList"); ul.textContent = ""; t.nList.forEach((x) => ul.appendChild(el("li", "", x)));
    document.querySelectorAll("#langs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.l === S.lang)));
    render(); renderQuick();
  }

  // ------------------------------------------------------------------ piyasa verisi (isteğe bağlı bağlam)
  function snapshotUrl() {
    const own = store.get("piyasa_snap_url", "");
    if (typeof own === "string" && /^https:\/\//.test(own)) return own;
    const h = location.hostname;
    if (h.endsWith(".github.io")) { const repo = location.pathname.split("/")[1]; if (repo) return `https://raw.githubusercontent.com/${h.split(".")[0]}/${repo}/veri/veri.json`; }
    return null;
  }
  function extractSeries(raw) {
    try {
      const res = raw.chart.result[0], q = res.indicators.quote[0], n = q.close.length, ts = res.timestamp || [];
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
  const CTX_SYMBOLS = [["XU100.IS", "BIST 100"], ["USDTRY=X", "USD/TRY"], ["EURTRY=X", "EUR/TRY"], ["GC=F", "Gold (ounce)"], ["BZ=F", "Brent"], ["BTC-USD", "Bitcoin"], ["ETH-USD", "Ethereum"], ["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["^VIX", "VIX"], ["^TNX", "US 10Y yield"], ["DX-Y.NYB", "DXY"]];
  async function getSnapshot() {
    if (S.snap && Date.now() - S.snapAt < 10 * 60000) return S.snap;
    const u = snapshotUrl(); if (!u) return null;
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(u + "?t=" + Math.floor(Date.now() / 60000), { signal: ctl.signal, cache: "no-store" });
      if (!r.ok) return null; const j = await r.json();
      if (!j || !j.quotes) return null; S.snap = j; S.snapAt = Date.now(); return j;
    } catch (e) { return null; } finally { clearTimeout(tm); }
  }
  const fmtPct = (x) => (typeof x === "number" && isFinite(x) ? (x >= 0 ? "+" : "") + x.toFixed(2) + "%" : "n/a");
  async function buildContext() {
    const FC = window.FININTCORE; if (!FC || !FC.analyze) return "";
    const snap = await getSnapshot(); if (!snap) return "";
    const lines = [];
    CTX_SYMBOLS.forEach(([sym, name]) => {
      try {
        const raw = snap.quotes[sym]; if (!raw) return; const ser = extractSeries(raw); if (!ser || ser.c.length < 30) return;
        const a = FC.analyze(ser, { symbol: sym, name }); if (!a || !a.ok) return;
        const rsi = a.momentum && typeof a.momentum.rsi === "number" ? a.momentum.rsi.toFixed(0) + " " + (a.momentum.zone || "") : "n/a";
        lines.push(`${name}: ${Number(a.price.toPrecision(6))} | 1d ${fmtPct(a.change && a.change.d1)} | 5d ${fmtPct(a.change && a.change.d5)} | 20d ${fmtPct(a.change && a.change.d20)} | trend ${a.trend ? a.trend.state : "n/a"} | RSI ${rsi} | volatility ${a.volatility ? a.volatility.regime : "n/a"}`);
      } catch (e) { /* bu sembolü atla */ }
    });
    if (!lines.length) return "";
    let when = ""; try { if (snap.at) when = "Data time: " + new Date(snap.at).toISOString() + "\n"; } catch (e) { /* yoksay */ }
    return when + lines.join("\n");
  }

  // ------------------------------------------------------------------ sunucu çağrısı
  async function accessToken(forceRefresh) {
    if (!A.client) return "";
    if (forceRefresh) { const r = await A.client.auth.refreshSession(); return r && r.data && r.data.session ? r.data.session.access_token : ""; }
    const r = await A.client.auth.getSession(); return r && r.data && r.data.session ? r.data.session.access_token : "";
  }
  async function callFn(payload, token) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000);
    try {
      return await fetch(FN_URL, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", apikey: CFG.supabaseAnonKey, authorization: "Bearer " + token }, body: JSON.stringify(payload) });
    } finally { clearTimeout(tm); }
  }
  function errText(status, code, retryAfter) {
    const e = tx().err;
    if (status === 401) return e.auth;
    if (status === 404) return e.nofn;
    if (status === 429) return code === "gunluk_limit" ? e.daily : e.hourly(Math.max(1, Math.ceil((Number(retryAfter) || 600) / 60)));
    if (status === 503) return code === "gunluk_kota" ? e.quota : e.busy;
    if (status === 500 && /kurulum_eksik|groq_anahtar/.test(code || "")) return e.setup;
    if (status === 502) return e.busy;
    return e.generic;
  }

  // ------------------------------------------------------------------ gönder
  function setBusy(b) { S.busy = b; $("#send").disabled = b || !S.accepted; $("#inp").disabled = !S.accepted; }
  function showTyping() { const d = el("div", "typing"); d.id = "typing"; d.setAttribute("role", "status"); d.setAttribute("aria-label", tx().delivering); d.append(el("i"), el("i"), el("i")); $("#msgs").appendChild(d); scrollEnd(); }
  function hideTyping() { const d = $("#typing"); if (d) d.remove(); }
  function showErr(text, code, canRetry) {
    hideTyping();
    const b = el("div", "b err"); b.setAttribute("role", "alert"); b.appendChild(document.createTextNode(text));
    if (code) b.appendChild(el("small", "", code));
    if (canRetry) { const r = el("button", "", tx().retry); r.type = "button"; r.addEventListener("click", () => { b.remove(); ask(); }); b.appendChild(r); }
    $("#msgs").appendChild(b); scrollEnd();
  }
  function persist() { store.set(histKey(), S.hist.slice(-MAX_HIST)); }

  async function send(text) {
    text = String(text || "").trim(); if (!text || S.busy || !S.accepted) return;
    S.hist.push({ role: "user", content: text.slice(0, 1000) });
    $("#inp").value = ""; autoGrow(); renderQuick(); render(); await ask();
  }
  async function ask() {
    if (S.busy) return;
    setBusy(true); showTyping();
    try {
      if (!A.enabled || !A.client) { showErr(tx().err.noauth, "", false); return; }
      const useCtx = S.useData; const ctxText = useCtx ? await buildContext() : "";
      const win = S.hist.slice(-SEND_WINDOW).map((m) => ({ role: m.role, content: String(m.content).slice(0, SEND_CHARS) }));
      const payload = { messages: win, lang: S.lang }; if (ctxText) payload.context = ctxText.slice(0, 3400);
      let token = await accessToken(false), res = await callFn(payload, token);
      if (res.status === 401) { const t2 = await accessToken(true); if (t2) res = await callFn(payload, t2); }
      let data = null; try { data = await res.json(); } catch (e) { /* gövde yok */ }
      if (!res.ok || !data || typeof data.reply !== "string") {
        const code = data && data.error ? String(data.error) : "";
        showErr(errText(res.status, code, res.headers.get("retry-after")), `HTTP ${res.status}${code ? " · " + code : ""}`, res.status !== 401 && res.status !== 404);
        return;
      }
      S.hist.push({ role: "assistant", content: data.reply, mood: data.mood || null, guard: data.guard || "ok", ctx: !!ctxText && (!data.guard || data.guard === "ok" || data.guard === "declined") });
      hideTyping(); persist(); render();
    } catch (e) {
      showErr(tx().err.net, e && e.name === "AbortError" ? "timeout" : "network", true);
    } finally { setBusy(false); if (S.accepted) $("#inp").focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------------ arayüz olayları
  function autoGrow() { updCount(); const i = $("#inp"); i.style.height = "auto"; i.style.height = Math.min(140, i.scrollHeight) + "px"; }
  function toggleMenu(open) { const m = $("#menu"); const o = open == null ? m.hidden : open; m.hidden = !o; $("#menuBtn").setAttribute("aria-expanded", String(o)); }
  function wire() {
    $("#composer").addEventListener("submit", (e) => { e.preventDefault(); send($("#inp").value); });
    $("#inp").addEventListener("input", autoGrow);
    $("#inp").addEventListener("keydown", (e) => {
      const coarse = window.matchMedia && matchMedia("(pointer:coarse)").matches;
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !coarse) { e.preventDefault(); send($("#inp").value); }
    });
    document.querySelectorAll("#langs button").forEach((b) => b.addEventListener("click", () => { S.lang = b.dataset.l; store.set("fc_lang", S.lang); applyLang(); }));
    $("#menuBtn").addEventListener("click", (e) => { e.stopPropagation(); toggleMenu(); });
    document.addEventListener("click", (e) => { if (!$("#menu").hidden && !$("#menu").contains(e.target)) toggleMenu(false); });
    $("#useData").addEventListener("change", (e) => { S.useData = e.target.checked; store.set("fc_data", S.useData); });
    $("#clearBtn").addEventListener("click", () => { toggleMenu(false); if (confirm(tx().confirmClear)) { S.hist = []; store.del(histKey()); render(); renderQuick(); } });
    $("#outBtn").addEventListener("click", () => { toggleMenu(false); if (A.signOut) A.signOut(); });
    $("#lookBtn").addEventListener("click", () => { toggleMenu(false); openLook(true); });
    $("#lkDone").addEventListener("click", () => openLook(false));
    $("#lkReset").addEventListener("click", () => { PREF = Object.assign({}, DEF_PREF); store.set("fcpref_v1", PREF); applyPref(); renderLook(); });
    $("#look").addEventListener("click", (e) => { if (e.target === $("#look")) openLook(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!$("#look").hidden) openLook(false); else if (!$("#menu").hidden) toggleMenu(false); } });
    $("#nOk").addEventListener("click", () => { S.accepted = true; store.set("fc_notice_v1", true); $("#notice").hidden = true; setBusy(false); $("#inp").focus(); });
  }

  function start() {
    try { S.uid = (A.user && A.user.id ? String(A.user.id) : "anon").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "anon"; } catch (e) { S.uid = "anon"; }
    const nav = (navigator.language || "tr").toLowerCase();
    S.lang = store.get("fc_lang", nav.startsWith("ar") ? "ar" : nav.startsWith("en") ? "en" : "tr");
    if (!T[S.lang]) S.lang = "tr";
    const h = store.get(histKey(), []); S.hist = Array.isArray(h) ? h.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-MAX_HIST) : [];
    S.useData = store.get("fc_data", true) !== false; $("#useData").checked = S.useData;
    S.accepted = store.get("fc_notice_v1", false) === true;
    applyLang(); $("#notice").hidden = S.accepted; setBusy(false);
    if (S.accepted) $("#inp").focus({ preventScroll: true });
  }

  loadPref(); applyPref();
  wire();
  A.whenReady(start);
  if ("serviceWorker" in navigator) { window.addEventListener("load", () => { try { navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) { /* yoksay */ } }); }

  document.addEventListener("DOMContentLoaded", () => {
    const m = $("#msgs"), d = $("#downBtn");
    if (m) m.addEventListener("scroll", updDown, { passive: true });
    if (d) d.addEventListener("click", () => { const mm = $("#msgs"); mm.scrollTo({ top: mm.scrollHeight, behavior: "smooth" }); });
  });
})();
