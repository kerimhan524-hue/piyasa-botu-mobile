/* Damlacık sohbeti: su baloncuğuyla stres ve günlük sıkıntılar üzerine kısa konuşma.
   Konuşma yalnızca bellekte durur; cihaza kaydedilmez, sayfa yenilenince silinir. */
(function () {
  "use strict";
  const T = {
    tr: { name: "Damlacık", sub: "Yapay zekâ arkadaş, terapist değil", hi: "Blup! Buradayım. Canını ne sıkıyor, ya da kısa bir mola mı istersin?", ph: "İçinden geçeni yaz…", menu: "Damlacık ile konuş", close: "Kapat", wait: "Dinliyorum…", note: "Bu sohbet kaydedilmez. Acil durumda 112'yi ara.", chips: ["Stresliyim", "Uyuyamıyorum", "Odaklanamıyorum", "Nefes egzersizi yapalım"],
      crisis: "Bunu yazman önemli. Ben bir yapay zekâyım ve seni tek başıma koruyamam. Kendine zarar verme riskin varsa lütfen şimdi 112'yi ara ve yanındaki ya da güvendiğin birine hemen söyle. Yalnız kalma." },
    en: { name: "Droplet", sub: "An AI companion, not a therapist", hi: "Blub! I'm here. What's weighing on you, or would you like a short break?", ph: "Write what's on your mind…", menu: "Talk to Droplet", close: "Close", wait: "Listening…", note: "This chat isn't saved. In an emergency call 112.", chips: ["I'm stressed", "I can't sleep", "I can't focus", "Let's do a breathing exercise"],
      crisis: "It matters that you wrote this. I'm an AI and I can't keep you safe on my own. If you might hurt yourself, please call 112 or your local emergency number now, and tell someone near you or someone you trust. Please don't stay alone." },
    ar: { name: "قطرة", sub: "رفيق ذكاء اصطناعي وليس معالجًا", hi: "بلوب! أنا هنا. ما الذي يزعجك، أم تريد استراحة قصيرة؟", ph: "اكتب ما يدور في ذهنك…", menu: "تحدّث مع قطرة", close: "إغلاق", wait: "أستمع…", note: "لا تُحفظ هذه المحادثة. في الطوارئ اتصل بـ 112.", chips: ["أشعر بالتوتر", "لا أستطيع النوم", "لا أستطيع التركيز", "لنقم بتمرين تنفّس"],
      crisis: "من المهم أنك كتبت هذا. أنا ذكاء اصطناعي ولا أستطيع حمايتك وحدي. إذا كنت قد تؤذي نفسك فاتصل الآن بـ 112 أو برقم الطوارئ المحلي، وأخبر شخصًا قريبًا منك أو تثق به. لا تبقَ وحدك." },
  };
  // sunucuya ulaşılamasa da destek metni gösterilebilsin diye küçük bir yerel kontrol
  const CRISIS = /intihar|kendimi (öldür|asmak|bitir)|ölmek istiyorum|yaşamak istemiyorum|canıma kıy|hayatıma son|kendime zarar|suicid|kill myself|want to die|end my life|hurt myself|self[- ]harm|انتحار|أقتل نفسي|اقتل نفسي|أريد أن أموت|اريد ان اموت/i;
  let api = null, hist = [], busy = false, run = 0, opener = null;
  const el = (t, id, c) => { const e = document.createElement(t); if (id) e.id = id; if (c) e.className = c; return e; };
  const tx = () => T[api ? api.lang() : "tr"] || T.tr;

  const box = el("section", "dchat"); box.hidden = true; box.setAttribute("role", "dialog");
  const head = el("header"), who = el("div"), name = el("b"), sub = el("small"), close = el("button", "dclose");
  close.type = "button"; close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'; who.append(name, sub);
  const msgs = el("div", "dmsgs"), chips = el("div", "dchips"), form = el("form", "dform"), inp = el("input", "dinp"), send = el("button", "dsend"), note = el("p", "dnote");
  msgs.setAttribute("aria-live", "polite"); inp.maxLength = 500; inp.autocomplete = "off"; send.type = "submit"; send.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>'; send.setAttribute("aria-label", "Send");
  form.append(inp, send); head.append(who, close); box.append(head, msgs, chips, form, note); document.body.appendChild(box);
  if (window.AW_DROP) head.prepend(window.AW_DROP.icon());

  function bubble(role, text, cls) {
    const b = el("div", "", "dm" + (role === "user" ? " u" : "") + (cls ? " " + cls : "")); b.setAttribute("dir", "auto");
    b.textContent = api.clean(text); msgs.appendChild(b); msgs.scrollTop = msgs.scrollHeight; return b;
  }
  function render() {
    const t = tx(); name.textContent = t.name; sub.textContent = t.sub; inp.placeholder = t.ph; note.textContent = t.note; close.setAttribute("aria-label", t.close); box.setAttribute("aria-label", t.name);
    msgs.textContent = ""; bubble("assistant", t.hi); hist.forEach((m) => bubble(m.role, m.content));
    chips.textContent = ""; if (!hist.length) t.chips.forEach((c) => { const b = el("button"); b.type = "button"; b.textContent = c; b.addEventListener("click", () => say(c)); chips.appendChild(b); });
    send.disabled = busy;
  }
  async function say(text) {
    text = String(text || "").trim().slice(0, 500);
    if (!text || busy) return;
    hist.push({ role: "user", content: text }); inp.value = ""; busy = true; render();
    const mine = run, wait = bubble("assistant", tx().wait), local = CRISIS.test(text.toLocaleLowerCase("tr")) || CRISIS.test(text.toLowerCase());
    // kriz ifadesinde sunucu beklenmeden sabit metin gösterilir; model çağrılmaz
    const r = local ? { reply: tx().crisis } : await api.ask(hist.slice(-8));
    if (mine !== run) return;
    busy = false; wait.remove();
    if (r.reply) { hist.push({ role: "assistant", content: r.reply.slice(0, 1500) }); render(); }
    else { hist.pop(); render(); bubble("assistant", r.error, "err"); inp.value = text; }
  }
  function open() {
    if (!api || !api.ready() || !box.hidden) return;
    opener = document.activeElement; box.hidden = false; if (window.AW_DROP) window.AW_DROP.chat(true); render();
    if (matchMedia("(pointer: fine)").matches) inp.focus(); else close.focus();
  }
  function shut() {
    if (box.hidden) return; box.hidden = true; if (window.AW_DROP) window.AW_DROP.chat(false);
    if (opener && opener.isConnected && opener.offsetParent) opener.focus();
  }
  close.addEventListener("click", shut);
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); say(inp.value); });
  window.addEventListener("aw:drop-open", open);
  window.AW_DROPCHAT = {
    init(a) {
      api = a; const m = document.getElementById("mTalk");
      if (m && !m.dataset.on) { m.dataset.on = "1"; m.addEventListener("click", () => { document.getElementById("menu").hidden = true; document.getElementById("menuBtn").setAttribute("aria-expanded", "false"); open(); }); }
      this.refresh();
    },
    refresh() { const m = document.getElementById("mTalk"); if (m) m.textContent = tx().menu; if (!box.hidden) render(); },
    reset() { run++; busy = false; hist = []; shut(); },
  };
})();
