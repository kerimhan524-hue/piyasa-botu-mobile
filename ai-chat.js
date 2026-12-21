/* Genel sohbet: ChatGPT / Claude / Gemini (kullanıcının kendi API anahtarıyla). Yatırım tavsiyesi vermemesi için FININTCORE.llm koruma katmanı kullanılır. */
(function () {
  "use strict";
  const FC = window.FININTCORE;
  if (!FC || !FC.llm) return;
  const T = {
    tr: { intro: "Bu sohbet genel konular içindir. Yanıtlar seçtiğin sağlayıcının modelinden gelir; yatırım tavsiyesi ve fiyat tahmini vermemesi için ayarlanmıştır. Piyasa verilerini bilmez, grafik yorumu için FININTCORE'u kullan.", keyLabel: "API anahtarı", keyPh: "Anahtarı yapıştır", getKey: "Anahtar al", save: "Kaydet", saved: "Anahtar bu cihazda kayıtlı.", del: "Anahtarı sil", models: "Modelleri getir", model: "Model", modelPh: "model adı", send: "Gönder", ph: "Bir şey yaz…", privacy: "Mesajların doğrudan sağlayıcıya gönderilir; FININT'in kendi sunucusu yoktur. Anahtar yalnızca bu cihazın tarayıcısında saklanır: ortak cihazlarda kullanma ve sağlayıcıda harcama limiti koy.", cost: "API kullanımı, ChatGPT Plus veya Claude aboneliğinden ayrıdır ve ayrı faturalanır. Gemini'nin ücretsiz bir katmanı vardır; limitleri Google AI Studio'da kontrol et.", openApp: "Anahtarın yok mu? Ücretsiz uygulamayı aç (FININT dışında, sağlayıcının kendi kurallarıyla çalışır):", noKey: "Önce API anahtarını gir.", noModel: "Önce 'Modelleri getir'e basıp bir model seç ya da model adını yaz.", net: "Bağlantı kurulamadı. İnternet yok ya da tarayıcı isteği engellemiş olabilir.", auth: "Anahtar kabul edilmedi (kod {c}). Anahtarı ve erişim iznini kontrol et.", rate: "Çok fazla istek gönderildi ya da kota doldu (429). Biraz bekleyip tekrar dene.", gen: "Sağlayıcı hata döndürdü (kod {c}): {m}", empty: "Boş yanıt geldi.", blocked: "Bu yanıt yatırım tavsiyesi veya fiyat tahmini içerebileceği için gösterilmedi. FININT tavsiye vermez; grafiği anlatmam için FININTCORE'a sorabilirsin.", greet: "Merhaba! Genel konularda sohbet edebiliriz. Yatırım tavsiyesi veya fiyat tahmini veremem; kavramları anlatabilirim.", modelsOk: "{n} model bulundu.", core: "FININTCORE (grafik yorumu)" },
    en: { intro: "This chat is for general topics. Answers come from the provider's model, which is set up not to give investment advice or price predictions. It does not see market data; use FININTCORE for chart commentary.", keyLabel: "API key", keyPh: "Paste the key", getKey: "Get a key", save: "Save", saved: "Key saved on this device.", del: "Delete key", models: "Fetch models", model: "Model", modelPh: "model name", send: "Send", ph: "Type something…", privacy: "Your messages go straight to the provider; FININT has no server of its own. The key is stored only in this device's browser: don't use it on shared devices and set a spending limit with the provider.", cost: "API usage is separate from a ChatGPT Plus or Claude subscription and billed separately. Gemini has a free tier; check its limits in Google AI Studio.", openApp: "No key? Open the free app (outside FININT, under the provider's own rules):", noKey: "Enter your API key first.", noModel: "Tap 'Fetch models' and pick a model, or type a model name.", net: "Could not connect. You may be offline, or the browser blocked the request.", auth: "The key was not accepted (code {c}). Check the key and its permissions.", rate: "Too many requests or quota used up (429). Wait a bit and retry.", gen: "The provider returned an error (code {c}): {m}", empty: "Empty reply received.", blocked: "This reply was hidden because it may contain investment advice or a price prediction. FININT does not give advice; ask FININTCORE to explain the chart.", greet: "Hi! We can chat about general topics. I can't give investment advice or price predictions, but I can explain concepts.", modelsOk: "{n} models found.", core: "FININTCORE (chart commentary)" },
    ar: { intro: "هذه الدردشة للمواضيع العامة. تأتي الإجابات من نموذج المزوّد الذي تم ضبطه كي لا يقدّم نصائح استثمارية أو توقعات للأسعار. لا يطّلع على بيانات السوق؛ استخدم FININTCORE لتفسير الرسوم البيانية.", keyLabel: "مفتاح API", keyPh: "الصق المفتاح", getKey: "احصل على مفتاح", save: "حفظ", saved: "المفتاح محفوظ على هذا الجهاز.", del: "حذف المفتاح", models: "جلب النماذج", model: "النموذج", modelPh: "اسم النموذج", send: "إرسال", ph: "اكتب شيئاً…", privacy: "تُرسل رسائلك مباشرة إلى المزوّد؛ فلا يملك FININT خادماً خاصاً به. يُحفظ المفتاح في متصفح هذا الجهاز فقط: لا تستخدمه على أجهزة مشتركة وحدّد سقفاً للإنفاق لدى المزوّد.", cost: "استخدام واجهة API منفصل عن اشتراك ChatGPT Plus أو Claude ويُحاسَب بشكل مستقل. لدى Gemini طبقة مجانية؛ راجع حدودها في Google AI Studio.", openApp: "ليس لديك مفتاح؟ افتح التطبيق المجاني (خارج FININT وبقواعد المزوّد نفسه):", noKey: "أدخل مفتاح API أولاً.", noModel: "اضغط «جلب النماذج» واختر نموذجاً أو اكتب اسم النموذج.", net: "تعذّر الاتصال. قد لا يكون هناك إنترنت أو أن المتصفح حظر الطلب.", auth: "لم يُقبل المفتاح (الرمز {c}). تحقق من المفتاح وصلاحياته.", rate: "طلبات كثيرة جداً أو انتهت الحصة (429). انتظر قليلاً ثم أعد المحاولة.", gen: "أعاد المزوّد خطأً (الرمز {c}): {m}", empty: "وصل رد فارغ.", blocked: "تم إخفاء هذا الرد لأنه قد يتضمن نصيحة استثمارية أو توقعاً للأسعار. لا يقدّم FININT نصائح؛ اسأل FININTCORE ليشرح لك الرسم البياني.", greet: "مرحباً! يمكننا الدردشة في المواضيع العامة. لا أستطيع تقديم نصائح استثمارية أو توقعات للأسعار، لكن يمكنني شرح المفاهيم.", modelsOk: "تم العثور على {n} نموذجاً.", core: "FININTCORE (تفسير الرسوم)" },
  };
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? "" : o[k]));
  const dirOf = (l) => (l === "ar" ? "rtl" : "ltr");
  const MAXTURNS = 10, TIMEOUT = 45000;

  class HttpErr extends Error { constructor(status, body) { super("http " + status); this.status = status; this.body = body; } }
  async function call(url, init, ms) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || TIMEOUT);
    try {
      const r = await fetch(url, Object.assign({}, init, { signal: ctl.signal }));
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { /* düz metin */ }
      if (!r.ok) throw new HttpErr(r.status, j && (j.error && (j.error.message || j.error) || j.message) || txt.slice(0, 200));
      return j;
    } finally { clearTimeout(tm); }
  }

  const PROV = {
    chatgpt: {
      name: "ChatGPT", site: "https://chatgpt.com", keyUrl: "https://platform.openai.com/api-keys", defModel: "",
      async list(key) {
        const j = await call("https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + key } });
        return (j.data || []).map((x) => x.id).filter((id) => /^(gpt|o\d|chatgpt)/i.test(id) && !/(audio|realtime|tts|transcribe|image|embedding|moderation|search|whisper|dall|codex|instruct)/i.test(id)).sort().reverse();
      },
      async chat({ key, model, system, msgs }) {
        const j = await call("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ model, instructions: system, input: msgs.map((m) => ({ role: m.role, content: m.content })), max_output_tokens: 1500, store: false }) });
        if (typeof j.output_text === "string" && j.output_text) return j.output_text;
        return (j.output || []).filter((o) => o.type === "message").flatMap((o) => o.content || []).filter((c) => c.type === "output_text" && c.text).map((c) => c.text).join("\n");
      },
    },
    claude: {
      name: "Claude", site: "https://claude.ai", keyUrl: "https://console.anthropic.com/settings/keys", defModel: "claude-haiku-5-5",
      hdr: (key) => ({ "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true", "Content-Type": "application/json" }),
      async list(key) { const j = await call("https://api.anthropic.com/v1/models?limit=100", { headers: this.hdr(key) }); return (j.data || []).map((x) => x.id); },
      async chat({ key, model, system, msgs }) {
        const j = await call("https://api.anthropic.com/v1/messages", { method: "POST", headers: this.hdr(key), body: JSON.stringify({ model, max_tokens: 1200, system, messages: msgs.map((m) => ({ role: m.role, content: m.content })) }) });
        return (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
      },
    },
    gemini: {
      name: "Gemini", site: "https://gemini.google.com", keyUrl: "https://aistudio.google.com/app/apikey", defModel: "",
      async list(key) {
        const j = await call("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
        return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/i.test(m.name) && !/(embedding|aqa|imagen|tts|image|live|audio|robotics)/i.test(m.name)).map((m) => m.name.replace(/^models\//, ""));
      },
      async chat({ key, model, system, msgs }) {
        const j = await call("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 1500 } }) });
        const c = (j.candidates || [])[0];
        return c && c.content ? (c.content.parts || []).map((p) => p.text || "").join("\n") : "";
      },
    },
  };

  const getKey = (p) => { try { return localStorage.getItem("finint_key_" + p) || ""; } catch (e) { return ""; } };
  const setKey = (p, k) => { try { k ? localStorage.setItem("finint_key_" + p, k) : localStorage.removeItem("finint_key_" + p); } catch (e) { /* yoksay */ } };
  const getModel = (p) => { try { return localStorage.getItem("finint_model_" + p) || PROV[p].defModel; } catch (e) { return PROV[p].defModel; } };
  const setModel = (p, m) => { try { m ? localStorage.setItem("finint_model_" + p, m) : localStorage.removeItem("finint_model_" + p); } catch (e) { /* yoksay */ } };

  const st = {}; Object.keys(PROV).forEach((p) => { st[p] = { msgs: [], busy: false, models: [], note: "", keyDraft: "", draft: "" }; });
  const scrub = (s, key) => (key && key.length > 8 ? String(s).split(key).join("•••") : String(s));
  function errText(e, lang, key) {
    const t = T[lang];
    if (e && e.name === "AbortError") return t.net;
    if (e instanceof HttpErr) {
      if (e.status === 401 || e.status === 403) return fill(t.auth, { c: e.status });
      if (e.status === 429) return t.rate;
      return fill(t.gen, { c: e.status, m: scrub(String(e.body || "").replace(/\s+/g, " ").slice(0, 160), key) });
    }
    return t.net;
  }

  function panel(prov, lang) {
    const p = PROV[prov], t = T[lang], s = st[prov], key = getKey(prov), model = getModel(prov), esc2 = esc;
    const link = `<a class="llm-open" href="${esc2(p.site)}" target="_blank" rel="noopener noreferrer">${esc2(p.name)} ↗</a>`;
    let h = `<div class="ai-card"><div class="ai-note">${esc2(t.intro)}</div></div>`;
    h += `<div class="ai-card llm-key" dir="${dirOf(lang)}">`;
    if (!key) {
      h += `<label class="ai-sub" style="margin:0 0 6px" for="llmKey">${esc2(p.name)} · ${esc2(t.keyLabel)}</label>
        <div class="ai-form"><input id="llmKey" data-llm-keyin type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc2(t.keyPh)}" value="${esc2(s.keyDraft)}" dir="ltr"><button data-llm-save type="button">${esc2(t.save)}</button></div>
        <div class="ai-note" style="margin-top:8px"><a href="${esc2(p.keyUrl)}" target="_blank" rel="noopener noreferrer">${esc2(t.getKey)} ↗</a></div>`;
    } else {
      h += `<div class="ai-note">✓ ${esc2(t.saved)}</div>
        <div class="ai-form" style="margin-top:8px"><input id="llmModel" data-llm-modelin list="llmModels" placeholder="${esc2(t.modelPh)}" value="${esc2(model)}" aria-label="${esc2(t.model)}" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false"><button data-llm-models type="button" style="min-width:auto;padding:0 12px">${esc2(t.models)}</button></div>
        <datalist id="llmModels">${s.models.map((m) => `<option value="${esc2(m)}">`).join("")}</datalist>
        <div class="ai-note" style="margin-top:8px">${esc2(s.note || "")}</div>
        <button class="ai-link" data-llm-del type="button">${esc2(t.del)}</button>`;
    }
    h += `</div>`;
    if (key) {
      const msgs = [`<div class="ai-msg bot" dir="${dirOf(lang)}" lang="${lang}"><small>${esc2(p.name)}</small>${esc2(t.greet)}</div>`].concat(s.msgs.map((m) => `<div class="ai-msg ${m.who}" dir="${dirOf(m.lang)}" lang="${m.lang}"><small>${esc2(m.who === "me" ? FC.strings(lang).you : p.name)}</small>${m.text.split("\n").map((x) => esc2(x)).join("<br>")}</div>`)).join("");
      h += `<div class="ai-card ai-chat"><div class="ai-msgs" id="llmMsgs" aria-live="polite">${msgs}${s.busy ? `<div class="ai-msg bot"><small>${esc2(p.name)}</small>…</div>` : ""}</div>
        <form class="ai-form" data-llm-form autocomplete="off"><input id="llmIn" type="text" enterkeyhint="send" placeholder="${esc2(t.ph)}" aria-label="${esc2(t.ph)}" value="${esc2(s.draft)}"><button type="submit">${esc2(t.send)}</button></form></div>`;
    } else {
      h += `<div class="ai-card"><div class="ai-note">${esc2(t.openApp)}</div><div style="margin-top:8px">${link}</div></div>`;
    }
    h += `<div class="ai-note" style="margin:0 2px 10px">${esc2(t.privacy)}<br>${esc2(t.cost)}</div>`;
    if (key) h += `<div class="ai-note" style="margin:0 2px 10px">${esc2(t.openApp)} ${link}</div>`;
    return h;
  }

  async function send(prov, q, lang) {
    const s = st[prov], p = PROV[prov], key = getKey(prov), model = getModel(prov);
    q = String(q || "").trim(); if (!q || s.busy) return;
    s.draft = "";
    const pre = FC.llm.precheck(q, lang);
    s.msgs.push({ who: "me", lang: pre.lang, text: q });
    if (pre.blocked) { s.msgs.push({ who: "bot", lang: pre.lang, text: pre.reply, local: true }); return done(); }
    if (!key) { s.note = T[lang].noKey; return done(); }
    if (!model) { s.note = T[lang].noModel; s.msgs.pop(); s.draft = q; return done(); }
    s.busy = true; s.note = ""; done();
    const hist = s.msgs.filter((m) => !m.local && !m.failed).slice(-MAXTURNS * 2).map((m) => ({ role: m.who === "me" ? "user" : "assistant", content: m.text }));
    try {
      const raw = String(await p.chat({ key, model, system: FC.llm.systemPrompt(pre.lang), msgs: hist }) || "").trim();
      if (!raw) s.msgs.push({ who: "bot", lang, text: T[lang].empty, local: true });
      else if (!FC.llm.postcheck(raw, pre.lang).ok) s.msgs.push({ who: "bot", lang, text: T[lang].blocked, local: true });
      else s.msgs.push({ who: "bot", lang: pre.lang, text: raw });
    } catch (e) { s.msgs.push({ who: "bot", lang, text: errText(e, lang, key), local: true, failed: true }); s.msgs[s.msgs.length - 2].failed = true; }
    if (s.msgs.length > 60) s.msgs.splice(0, s.msgs.length - 60);
    s.busy = false; done();
    function done() { render(); }
  }

  const cur = () => (typeof S !== "undefined" && S.ai ? S.ai : null);
  document.addEventListener("click", async (e) => {
    const A = cur(); if (!A || (A.prov === "core" || A.prov === "fcai") || S.tab !== "ai") return;
    const b = e.target.closest("button"); if (!b) return;
    const prov = A.prov, s = st[prov], lang = A.lang;
    if (b.hasAttribute("data-llm-save")) {
      const v = (document.getElementById("llmKey").value || "").trim(); if (v.length < 10) return; setKey(prov, v); s.keyDraft = ""; s.note = ""; render();
    } else if (b.hasAttribute("data-llm-del")) { setKey(prov, ""); setModel(prov, ""); s.models = []; s.note = ""; render(); }
    else if (b.hasAttribute("data-llm-models")) {
      const key = getKey(prov); if (!key) return; s.note = "…"; render();
      try { s.models = await PROV[prov].list(key); s.note = fill(T[lang].modelsOk, { n: s.models.length }); if (!getModel(prov) && s.models[0]) setModel(prov, s.models[0]); } catch (err) { s.note = errText(err, lang, key); }
      render();
    }
  });
  document.addEventListener("input", (e) => {
    const A = cur(); if (!A || (A.prov === "core" || A.prov === "fcai")) return; const s = st[A.prov];
    if (e.target.id === "llmKey") s.keyDraft = e.target.value; else if (e.target.id === "llmIn") s.draft = e.target.value; else if (e.target.id === "llmModel") setModel(A.prov, e.target.value.trim());
  });
  document.addEventListener("submit", (e) => {
    const A = cur(); if (!A || (A.prov === "core" || A.prov === "fcai") || !e.target.matches || !e.target.matches("[data-llm-form]")) return;
    e.preventDefault(); send(A.prov, document.getElementById("llmIn").value, A.lang);
  });

  window.AICHAT = { PROV, T, panel, after() { const b = document.getElementById("llmMsgs"); if (b) b.scrollTop = b.scrollHeight; } };
})();
