/* FININT içinde "FININTCORE AI" sohbeti (✨ AI sekmesinde, ChatGPT/Claude/Gemini yanında).
   Yanıtlar Supabase sunucu fonksiyonu (finintcore-chat) üzerinden Groq'tan gelir; Groq anahtarı bu dosyada YOKTUR.
   Kullanıcının kendi API anahtarı gerekmez, giriş (üyelik) yeterlidir. Yatırım tavsiyesi verilmez. Geçmiş yalnızca bu cihazda tutulur
   ve bağımsız FININTCORE AI uygulamasıyla aynı kayıt anahtarını kullanır (fc_hist_<kullanıcı>). */
(function () {
  "use strict";
  const FC = window.FININTCORE;
  if (!FC) return;
  const CFG = window.FININT_AUTH_CONFIG || {};
  const FN_URL = (CFG.supabaseUrl || "").replace(/\/+$/, "") + "/functions/v1/finintcore-chat";
  const MAX_HIST = 60, SEND_WINDOW = 10, SEND_CHARS = 1500;
  const KEY_SYMBOLS = [["XU100.IS", "BIST 100"], ["USDTRY=X", "USD/TRY"], ["EURTRY=X", "EUR/TRY"], ["GC=F", "Gold (ounce)"], ["BZ=F", "Brent"], ["BTC-USD", "Bitcoin"], ["ETH-USD", "Ethereum"], ["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["^VIX", "VIX"], ["^TNX", "US 10Y yield"], ["DX-Y.NYB", "DXY"]];

  const T = {
    tr: {
      name: "FININTCORE AI", intro: "FININTCORE AI, FININT'e bağlı bir yapay zekâ sohbet asistanıdır (insan değildir). Piyasaları, grafikleri ve göstergeleri anlamana yardım eder; yatırım tavsiyesi, al/sat yorumu veya fiyat tahmini vermez. Kendi API anahtarın gerekmez, üyeliğin yeterlidir.",
      noauth: "Bu sohbet için üyelik girişi gerekir. Giriş yaptıktan sonra yeniden dene.", ph: "Bir şey yaz…", send: "Gönder", ctx: "Seçili grafiği ve piyasa özetini sohbete kat", ctxNone: "Piyasa verisi henüz yüklenmedi",
      greet: "Merhaba! Ben FININTCORE AI, FININT'e bağlı bir yapay zekâ asistanıyım (insan değilim). Yatırım tavsiyesi vermem; grafikleri ve kavramları birlikte anlarız. Bugün nasıl hissediyorsun?",
      nTitle: "Başlamadan önce", nOk: "Anladım, başla",
      nList: ["Ben bir yapay zekâyım, insan değilim.", "Yatırım tavsiyesi vermem: al/sat demem, fiyat tahmini veya getiri vaadi yapmam.",
        "Mesajların yanıt üretmek için sunucumuz üzerinden Groq'a (ABD) gönderilir. Mesaj içeriğini biz saklamayız; geçmiş yalnızca bu telefonda durur. Groq güvenlik amacıyla verileri geçici (en fazla yaklaşık 30 gün) tutabilir. Şifre, kart, kimlik gibi hassas bilgi yazma.",
        "Ruh halini yalnızca bu konuşma içinde tahmin ederim; sağlık değerlendirmesi değildir ve kaydedilmez."],
      moodPre: "Sezdiğim ruh hali", moodNote: "tahmini · kaydedilmez", ctxUsed: "📊 FININT verisi kullanıldı", retry: "Tekrar dene", clear: "Sohbeti sil", confirmClear: "Bu telefondaki sohbet geçmişi silinsin mi?",
      open: "Tam ekran sohbeti aç ↗", privacy: "Yapay zekâ hata yapabilir. Yatırım tavsiyesi değildir.", me: "Sen",
      quick: ["RSI nedir, nasıl yorumlanır?", "Seçili grafikte ne görünüyor?", "Risk yönetimi nedir?", "Biraz stresliyim, piyasa beni yordu"],
      err: { auth: "Oturumun süresi dolmuş olabilir. Ayarlar'dan çıkış yapıp tekrar giriş yap.", hourly: (n) => `Saatlik sohbet sınırına ulaştın. ${n} dk sonra tekrar dene.`, daily: "Bugünlük sohbet sınırına ulaştın. Yarın tekrar dene.",
        quota: "Bugünkü ortak kullanım kotası doldu. Yarın tekrar dene.", busy: "Yapay zekâ servisi şu an yoğun. Biraz sonra tekrar dene.", setup: "Sohbet servisi henüz tam kurulmamış. (Yönetici: Supabase ayarlarını kontrol et.)",
        nofn: "Sohbet servisi bulunamadı. (Yönetici: finintcore-chat fonksiyonu Supabase'e yüklenmeli.)", net: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.", generic: "Bir sorun oluştu. Tekrar dene." },
      mood: { calm: ["😌", "sakin"], anxious: ["😟", "endişeli"], excited: ["🤩", "heyecanlı"], stressed: ["😣", "stresli"], sad: ["😔", "üzgün"], angry: ["😠", "kızgın"], uncertain: ["🤔", "kararsız"], curious: ["🧐", "meraklı"], frustrated: ["😤", "hayal kırıklığı"], hopeful: ["🙂", "umutlu"], neutral: ["😐", "nötr"] },
    },
    en: {
      name: "FININTCORE AI", intro: "FININTCORE AI is an AI chat assistant connected to FININT (it is not a human). It helps you understand markets, charts and indicators; it does not give investment advice, buy/sell calls or price predictions. You don't need your own API key, your membership is enough.",
      noauth: "You need to be signed in to use this chat. Sign in and try again.", ph: "Type something…", send: "Send", ctx: "Include the selected chart and a market summary", ctxNone: "Market data hasn't loaded yet",
      greet: "Hi! I'm FININTCORE AI, an AI assistant connected to FININT (I'm not a human). I don't give investment advice; we can work through charts and concepts together. How are you feeling today?",
      nTitle: "Before we start", nOk: "Got it, let's go",
      nList: ["I'm an AI, not a human.", "I don't give investment advice: no buy/sell calls, price predictions or return promises.",
        "Your messages are sent through our server to Groq (USA) to generate replies. We don't store message content; the history stays only on this phone. Groq may keep data temporarily (up to about 30 days) for safety. Don't type passwords, card numbers or ID details.",
        "I only estimate mood within this conversation; it is not a health assessment and is not saved."],
      moodPre: "Mood I sensed", moodNote: "estimate · not saved", ctxUsed: "📊 FININT data used", retry: "Try again", clear: "Clear chat", confirmClear: "Delete the chat history on this phone?",
      open: "Open full-screen chat ↗", privacy: "AI can make mistakes. This is not investment advice.", me: "You",
      quick: ["What is RSI and how is it read?", "What does the selected chart show?", "What is risk management?", "I'm a bit stressed, the market is wearing me out"],
      err: { auth: "Your session may have expired. Sign out in Settings and sign in again.", hourly: (n) => `You've reached the hourly chat limit. Try again in ${n} min.`, daily: "You've reached today's chat limit. Try again tomorrow.",
        quota: "Today's shared usage quota is used up. Try again tomorrow.", busy: "The AI service is busy right now. Try again shortly.", setup: "The chat service isn't fully set up yet. (Admin: check the Supabase settings.)",
        nofn: "Chat service not found. (Admin: the finintcore-chat function must be deployed to Supabase.)", net: "Couldn't connect. Check your internet and try again.", generic: "Something went wrong. Try again." },
      mood: { calm: ["😌", "calm"], anxious: ["😟", "anxious"], excited: ["🤩", "excited"], stressed: ["😣", "stressed"], sad: ["😔", "sad"], angry: ["😠", "angry"], uncertain: ["🤔", "uncertain"], curious: ["🧐", "curious"], frustrated: ["😤", "frustrated"], hopeful: ["🙂", "hopeful"], neutral: ["😐", "neutral"] },
    },
    ar: {
      name: "FININTCORE AI", intro: "FININTCORE AI مساعد دردشة بالذكاء الاصطناعي مرتبط بـ FININT (وليس إنسانًا). يساعدك على فهم الأسواق والرسوم البيانية والمؤشرات، ولا يقدّم نصائح استثمارية أو توصيات بيع وشراء أو توقعات للأسعار. لا تحتاج إلى مفتاح API خاص بك، يكفي حسابك.",
      noauth: "يلزم تسجيل الدخول لاستخدام هذه الدردشة. سجّل الدخول ثم حاول مرة أخرى.", ph: "اكتب شيئًا…", send: "إرسال", ctx: "أضف الرسم المحدد وملخص السوق", ctxNone: "لم تُحمَّل بيانات السوق بعد",
      greet: "مرحبًا! أنا FININTCORE AI، مساعد ذكاء اصطناعي مرتبط بـ FININT (لست إنسانًا). لا أقدّم نصائح استثمارية؛ نفهم الرسوم البيانية والمفاهيم معًا. كيف تشعر اليوم؟",
      nTitle: "قبل أن نبدأ", nOk: "فهمت، لنبدأ",
      nList: ["أنا ذكاء اصطناعي ولست إنسانًا.", "لا أقدّم نصائح استثمارية: لا أقول اشترِ أو بِع، ولا أتوقع الأسعار ولا أعد بأرباح.",
        "تُرسل رسائلك عبر خادمنا إلى Groq (الولايات المتحدة) لإنشاء الردود. لا نحفظ محتوى الرسائل، ويبقى السجل على هذا الهاتف فقط. قد تحتفظ Groq بالبيانات مؤقتًا (حتى نحو 30 يومًا) لأغراض الأمان. لا تكتب كلمات مرور أو بيانات بطاقات أو هوية.",
        "أقدّر المزاج داخل هذه المحادثة فقط؛ وهذا ليس تقييمًا صحيًا ولا يُحفظ."],
      moodPre: "المزاج الذي لاحظته", moodNote: "تقديري · لا يُحفظ", ctxUsed: "📊 تم استخدام بيانات FININT", retry: "حاول مرة أخرى", clear: "حذف المحادثة", confirmClear: "هل تريد حذف سجل المحادثة على هذا الهاتف؟",
      open: "افتح الدردشة بملء الشاشة ↗", privacy: "قد يخطئ الذكاء الاصطناعي. هذه ليست نصيحة استثمارية.", me: "أنت",
      quick: ["ما هو مؤشر RSI وكيف يُقرأ؟", "ماذا يظهر في الرسم المحدد؟", "ما هي إدارة المخاطر؟", "أشعر ببعض التوتر، السوق أرهقني"],
      err: { auth: "ربما انتهت جلستك. سجّل الخروج من الإعدادات ثم سجّل الدخول مرة أخرى.", hourly: (n) => `وصلت إلى حد المحادثة في الساعة. حاول بعد ${n} دقيقة.`, daily: "وصلت إلى حد المحادثة اليومي. حاول غدًا.",
        quota: "استُنفدت حصة الاستخدام المشتركة لليوم. حاول غدًا.", busy: "خدمة الذكاء الاصطناعي مشغولة الآن. حاول بعد قليل.", setup: "خدمة المحادثة لم تُعدّ بالكامل بعد. (للمسؤول: راجع إعدادات Supabase.)",
        nofn: "لم يتم العثور على خدمة المحادثة. (للمسؤول: يجب نشر الدالة finintcore-chat في Supabase.)", net: "تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.", generic: "حدث خطأ. حاول مرة أخرى." },
      mood: { calm: ["😌", "هادئ"], anxious: ["😟", "قلق"], excited: ["🤩", "متحمس"], stressed: ["😣", "متوتر"], sad: ["😔", "حزين"], angry: ["😠", "غاضب"], uncertain: ["🤔", "متردد"], curious: ["🧐", "فضولي"], frustrated: ["😤", "محبط"], hopeful: ["🙂", "متفائل"], neutral: ["😐", "محايد"] },
    },
  };
  const dirOf = (l) => (l === "ar" ? "rtl" : "ltr");
  const st = { msgs: [], busy: false, draft: "", note: "", canRetry: false, useCtx: true, accepted: false, uid: "", loaded: false };
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* yoksay */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* yoksay */ } },
  };
  const authReady = () => { const A = window.FININT_AUTH; return !!(A && A.enabled && A.client && A.user); };
  const histKey = () => "fc_hist_" + st.uid;
  function clean(text) {
    return String(text == null ? "" : text).replace(/\r/g, "").replace(/\*\*(.+?)\*\*/gs, "$1").replace(/__(.+?)__/gs, "$1").replace(/`+/g, "")
      .replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").trim();
  }
  function ensureLoaded() {
    if (st.loaded || !authReady()) return;
    st.loaded = true;
    try { st.uid = String(window.FININT_AUTH.user.id || "anon").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "anon"; } catch (e) { st.uid = "anon"; }
    const h = ls.get(histKey(), []);
    st.msgs = Array.isArray(h) ? h.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-MAX_HIST) : [];
    st.accepted = ls.get("fc_notice_v1", false) === true;
    st.useCtx = ls.get("fc_ctx_main", true) !== false;
  }

  // ------------------------------------------------------------------ piyasa bağlamı (ağ isteği yok: sekmenin zaten yüklediği veriden)
  const pct = (x) => (typeof x === "number" && isFinite(x) ? (x >= 0 ? "+" : "") + x.toFixed(2) + "%" : "n/a");
  function lineOf(sym, name) {
    const ser = typeof S !== "undefined" && S.series ? S.series[sym] : null;
    if (!ser || !ser.c || ser.c.length < 30) return null;
    let a; try { a = FC.analyze(ser, { symbol: sym, name }); } catch (e) { return null; }
    if (!a || !a.ok) return null;
    const rsi = a.momentum && typeof a.momentum.rsi === "number" ? a.momentum.rsi.toFixed(0) + " " + (a.momentum.zone || "") : "n/a";
    const macd = a.momentum && a.momentum.macd ? (a.momentum.macd.bull ? "MACD bullish" : "MACD bearish") : "";
    const sup = a.levels && a.levels.supports && a.levels.supports[0], res = a.levels && a.levels.resistances && a.levels.resistances[0];
    const lv = (sup ? ` | nearest support ${Number(sup.price.toPrecision(6))} (${pct(sup.distPct)})` : "") + (res ? ` | nearest resistance ${Number(res.price.toPrecision(6))} (${pct(res.distPct)})` : "");
    return { a, text: `${name} (${sym}): ${Number(a.price.toPrecision(6))} | 1d ${pct(a.change && a.change.d1)} | 5d ${pct(a.change && a.change.d5)} | 20d ${pct(a.change && a.change.d20)} | trend ${a.trend ? a.trend.state : "n/a"} | RSI ${rsi}${macd ? " | " + macd : ""} | volatility ${a.volatility ? a.volatility.regime : "n/a"}${lv}` };
  }
  function buildContext() {
    const A = S.ai, names = (A && A.names) || {}, out = [];
    const sel = A && A.sym ? lineOf(A.sym, names[A.sym] || A.sym) : null;
    if (sel) out.push("Selected chart in the app: " + sel.text);
    const rest = [];
    KEY_SYMBOLS.forEach(([sym, nm]) => { if (A && sym === A.sym) return; const l = lineOf(sym, names[sym] || nm); if (l) rest.push(l.text); });
    if (rest.length) out.push("Market overview:\n" + rest.join("\n"));
    if (!out.length) return "";
    let when = ""; try { if (S.marketAt) when = "Data time: " + new Date(S.marketAt).toISOString() + "\n"; } catch (e) { /* yoksay */ }
    return (when + out.join("\n")).slice(0, 3400);
  }

  // ------------------------------------------------------------------ sunucu çağrısı
  async function token(refresh) {
    const c = window.FININT_AUTH && window.FININT_AUTH.client; if (!c) return "";
    const r = refresh ? await c.auth.refreshSession() : await c.auth.getSession();
    return r && r.data && r.data.session ? r.data.session.access_token : "";
  }
  async function callFn(payload, tk) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000);
    try { return await fetch(FN_URL, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", apikey: CFG.supabaseAnonKey, authorization: "Bearer " + tk }, body: JSON.stringify(payload) }); }
    finally { clearTimeout(tm); }
  }
  function errText(status, code, ra, lang) {
    const e = T[lang].err;
    if (status === 401) return e.auth;
    if (status === 404) return e.nofn;
    if (status === 429) return code === "gunluk_limit" ? e.daily : e.hourly(Math.max(1, Math.ceil((Number(ra) || 600) / 60)));
    if (status === 503) return code === "gunluk_kota" ? e.quota : e.busy;
    if (status === 500 && /kurulum_eksik|groq_anahtar/.test(code || "")) return e.setup;
    if (status === 502) return e.busy;
    return e.generic;
  }
  const persist = () => ls.set(histKey(), st.msgs.slice(-MAX_HIST));

  async function ask(q, lang, retry) {
    if (st.busy || !st.accepted || !authReady()) return;
    if (!retry) {
      q = String(q || "").trim(); if (!q) return;
      st.msgs.push({ role: "user", content: q.slice(0, 1000) }); st.draft = "";
    }
    st.busy = true; st.note = ""; st.canRetry = false; render();
    try {
      const ctxText = st.useCtx ? buildContext() : "";
      const win = st.msgs.slice(-SEND_WINDOW).map((m) => ({ role: m.role, content: String(m.content).slice(0, SEND_CHARS) }));
      const payload = { messages: win, lang }; if (ctxText) payload.context = ctxText;
      let res = await callFn(payload, await token(false));
      if (res.status === 401) { const t2 = await token(true); if (t2) res = await callFn(payload, t2); }
      let data = null; try { data = await res.json(); } catch (e) { /* gövde yok */ }
      if (!res.ok || !data || typeof data.reply !== "string") {
        const code = data && data.error ? String(data.error) : "";
        st.note = errText(res.status, code, res.headers.get("retry-after"), lang) + `  (HTTP ${res.status}${code ? " · " + code : ""})`;
        st.canRetry = res.status !== 401 && res.status !== 404;
      } else {
        const okG = !data.guard || data.guard === "ok" || data.guard === "declined";
        st.msgs.push({ role: "assistant", content: data.reply, mood: data.mood || null, guard: data.guard || "ok", ctx: !!ctxText && okG });
        persist();
      }
    } catch (e) { st.note = T[lang].err.net; st.canRetry = true; }
    st.busy = false; render();
  }

  // ------------------------------------------------------------------ panel
  function panel(lang) {
    ensureLoaded();
    const t = T[lang] || T.tr, d = dirOf(lang);
    let h = `<div class="ai-card" dir="${d}"><div class="ai-note">${esc(t.intro)}</div></div>`;
    if (!authReady()) return h + `<div class="ai-card" dir="${d}"><div class="ai-note">${esc(t.noauth)}</div></div>`;
    if (!st.accepted) {
      h += `<div class="ai-card fc-notice" dir="${d}"><div class="ai-head">${esc(t.nTitle)}</div><ul>${t.nList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><button class="fc-ok" data-fc-ok type="button">${esc(t.nOk)}</button></div>`;
    }
    const A = S.ai, selName = A && A.sym ? (A.names && A.names[A.sym]) || A.sym : "";
    const hasData = !!(typeof S !== "undefined" && S.series && Object.keys(S.series).length);
    h += `<div class="ai-card ai-chat" dir="${d}">`;
    const bubbles = [`<div class="ai-msg bot" dir="${d}" lang="${lang}"><small>${esc(t.name)}</small>${esc(t.greet)}</div>`].concat(st.msgs.map((m) => {
      const me = m.role === "user";
      let x = `<div class="ai-msg ${me ? "me" : "bot"}" dir="auto"><small>${esc(me ? t.me : t.name)}</small>${clean(m.content).split("\n").map((l) => esc(l)).join("<br>")}</div>`;
      if (!me) {
        const parts = [];
        if ((!m.guard || m.guard === "ok" || m.guard === "declined") && m.mood && t.mood[m.mood.label]) { const [emo, nm] = t.mood[m.mood.label]; parts.push(`<span class="fc-chip">${emo} ${esc(t.moodPre)}: ${esc(nm)} · ${esc(t.moodNote)}</span>`); }
        if (m.ctx) parts.push(`<span class="fc-chip">${esc(t.ctxUsed)}</span>`);
        if (parts.length) x += `<div class="ai-meta" dir="${d}">${parts.join("")}</div>`;
      }
      return x;
    }));
    h += `<div class="ai-msgs" id="fcMsgs" aria-live="polite">${bubbles.join("")}${st.busy ? `<div class="ai-msg bot"><small>${esc(t.name)}</small>…</div>` : ""}</div>`;
    if (st.note) h += `<div class="fc-err" role="alert" dir="${d}">${esc(st.note)}${st.canRetry ? ` <button type="button" class="ai-link" data-fc-retry>${esc(t.retry)}</button>` : ""}</div>`;
    if (!st.msgs.length) h += `<div class="ai-chips">${t.quick.map((q, i) => `<button type="button" data-fc-chip="${i}">${esc(q)}</button>`).join("")}</div>`;
    h += `<form class="ai-form" data-fc-form autocomplete="off"><input id="fcIn" type="text" maxlength="1000" enterkeyhint="send" placeholder="${esc(t.ph)}" aria-label="${esc(t.ph)}" value="${esc(st.draft)}"${st.accepted ? "" : " disabled"}><button type="submit"${st.accepted && !st.busy ? "" : " disabled"}>${esc(t.send)}</button></form>`;
    h += `<label class="fc-ctx" dir="${d}"><input type="checkbox" data-fc-ctx${st.useCtx ? " checked" : ""}> <span>${esc(t.ctx)}${selName && hasData ? ` — ${esc(selName)}` : ""}${hasData ? "" : ` (${esc(t.ctxNone)})`}</span></label>`;
    h += `</div>`;
    h += `<div class="ai-note" style="margin:0 2px 6px" dir="${d}">${esc(t.privacy)}</div>`;
    h += `<div class="fc-links" dir="${d}"><a href="finintcore/">${esc(t.open)}</a>${st.msgs.length ? ` <button type="button" class="ai-link" data-fc-clear>${esc(t.clear)}</button>` : ""}</div>`;
    return h;
  }

  // ------------------------------------------------------------------ olaylar
  const on = () => typeof S !== "undefined" && S.tab === "ai" && S.ai && S.ai.prov === "fcai";
  document.addEventListener("click", (e) => {
    if (!on()) return; const b = e.target.closest("button"); if (!b) return; const lang = S.ai.lang;
    if (b.hasAttribute("data-fc-ok")) { st.accepted = true; ls.set("fc_notice_v1", true); render(); }
    else if (b.dataset.fcChip != null) { const q = (T[lang] || T.tr).quick[Number(b.dataset.fcChip)]; if (q) ask(q, lang); }
    else if (b.hasAttribute("data-fc-retry")) ask("", lang, true);
    else if (b.hasAttribute("data-fc-clear")) { if (confirm((T[lang] || T.tr).confirmClear)) { st.msgs = []; st.note = ""; ls.del(histKey()); render(); } }
  });
  document.addEventListener("change", (e) => { if (on() && e.target.matches && e.target.matches("[data-fc-ctx]")) { st.useCtx = e.target.checked; ls.set("fc_ctx_main", st.useCtx); } });
  document.addEventListener("input", (e) => { if (on() && e.target.id === "fcIn") st.draft = e.target.value; });
  document.addEventListener("submit", (e) => { if (!on() || !e.target.matches || !e.target.matches("[data-fc-form]")) return; e.preventDefault(); ask(document.getElementById("fcIn").value, S.ai.lang); });

  window.AICORE = { panel, after() { const b = document.getElementById("fcMsgs"); if (b) b.scrollTop = b.scrollHeight; } };
})();
