/* FININT üyelik kapısı: e-posta + şifre kaydı, bot doğrulaması (Cloudflare Turnstile → Supabase sunucu tarafı doğrulaması).
   Ayarlar auth-config.js içindedir; boşsa bu dosya hiçbir şey yapmaz ve uygulama açık kalır.
   NOT: Bu kapı arayüz düzeyindedir. Gerçek kimlik ve bot denetimi Supabase sunucusunda yapılır; ama uygulamanın statik dosyaları ve
   herkese açık veri dosyaları üyelikten bağımsız olarak erişilebilirdir. */
(function () {
  "use strict";
  const C = window.FININT_AUTH_CONFIG || {};
  const BRAND = String(C.brand || "📈 FININT").replace(/[<>&"']/g, "");
  const CONSENT = String(C.consent || "FININT'in yatırım tavsiyesi vermediğini, içeriğin yalnızca bilgi amaçlı olduğunu kabul ediyorum.").replace(/[<>&"]/g, "");
  const BASE = (() => { try { const cs = document.currentScript; return cs && cs.src ? cs.src.replace(/[^/]*$/, "") : ""; } catch (e) { return ""; } })();
  const enabled = !!(C.supabaseUrl && C.supabaseAnonKey && /^https:\/\/[^/\s]+/i.test(C.supabaseUrl));
  const A = (window.FININT_AUTH = { enabled, pending: enabled, _q: [], client: null, user: null,
    whenReady(fn) { if (!A.pending) fn(); else A._q.push(fn); },
    email() { return A.user ? A.user.email : ""; },
    async signOut() { try { if (A.client) await A.client.auth.signOut(); } catch (e) { /* çevrimdışı olsa da yerel oturum silinir */ } wipe(); location.reload(); } });
  if (!enabled) return;
  document.body.classList.add("locked"); // giriş doğrulanana kadar uygulama görünmez

  const KEYS_TO_WIPE = /^(finint_(key|model)_|fc_|aw_h_)/;
  function wipe() { try { Object.keys(localStorage).filter((k) => KEYS_TO_WIPE.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* yoksay */ } }

  const MSG = {
    invalid_credentials: "E-posta veya şifre hatalı.", email_not_confirmed: "E-postanı henüz doğrulamadın. Gelen kutundaki doğrulama bağlantısına dokun (spam klasörüne de bak).",
    user_already_exists: "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.", email_exists: "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.", weak_password: "Şifre çok zayıf. En az 8 karakter olsun, harf ve rakam içersin.",
    over_request_rate_limit: "Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.", over_email_send_rate_limit: "Kısa sürede çok fazla e-posta istendi. Bir süre bekleyip tekrar dene.",
    captcha_failed: "Bot doğrulaması başarısız oldu. Doğrulamayı yenileyip tekrar dene.", signup_disabled: "Yeni kayıtlar şu an kapalı.", email_address_invalid: "Bu e-posta adresi kabul edilmedi.",
    validation_failed: "Girilen bilgiler geçersiz.", email_address_not_authorized: "Bu adrese e-posta gönderilemiyor (e-posta servisi henüz yapılandırılmamış olabilir).", same_password: "Yeni şifre eskisiyle aynı olamaz.",
  };
  function errMsg(e) {
    if (!e) return "Bir sorun oluştu.";
    if (MSG[e.code]) return MSG[e.code];
    if (e.status === 429) return MSG.over_request_rate_limit;
    if (e.status >= 500) return "Giriş servisi şu an yanıt vermiyor. Biraz sonra tekrar dene.";
    if (e.name === "AuthRetryableFetchError" || /fetch|network/i.test(e.message || "")) return "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
    return "Bir sorun oluştu" + (e.code ? " (" + e.code + ")" : e.status ? " (" + e.status + ")" : "") + ". Biraz sonra tekrar dene.";
  }

  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = res; s.onerror = () => rej(new Error("script " + src)); document.head.appendChild(s); }); }

  // ---------------------------------------------------------------- kapı arayüzü
  let gate, mode = "signin", shownAt = 0, widgetId = null, token = null, busy = false;
  // Şifre sıfırlama bağlantısıyla gelindiyse (adreste type=recovery), kütüphane adresi temizlemeden önce burada yakalanır
  let recovery = /[#&?]type=recovery(&|$)/.test(location.hash + location.search);
  const $ = (s) => (gate ? gate.querySelector(s) : null);
  const html = () => `
    <div class="ag-card" role="dialog" aria-modal="true" aria-labelledby="agT">
      <div class="ag-brand">${BRAND}</div>
      <h1 id="agT" class="ag-t"></h1>
      <div class="ag-tabs" role="tablist"><button type="button" role="tab" data-ag-mode="signin">Giriş yap</button><button type="button" role="tab" data-ag-mode="signup">Kayıt ol</button></div>
      <form id="agForm" novalidate autocomplete="on">
        <label class="ag-l" for="agEmail">E-posta</label>
        <input id="agEmail" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" required>
        <label class="ag-l" for="agPw" id="agPwL">Şifre</label>
        <input id="agPw" name="password" type="password" autocomplete="current-password" minlength="8" required>
        <div data-ag="signup recovery"><label class="ag-l" for="agPw2">Şifre (tekrar)</label>
          <input id="agPw2" name="password2" type="password" autocomplete="new-password" minlength="8"></div>
        <div class="ag-hp" aria-hidden="true"><label>Web sitesi<input id="agHp" name="website" type="text" tabindex="-1" autocomplete="off"></label></div>
        <label class="ag-chk" data-ag="signup"><input id="agOk" type="checkbox"><span><a href="${BASE}gizlilik.html" target="_blank" rel="noopener">Gizlilik ve aydınlatma metnini</a> okudum. ${CONSENT}</span></label>
        <div id="agCaptcha" class="ag-cap" data-ag="signin signup recover"></div>
        <button id="agGo" class="ag-go" type="submit"></button>
        <div id="agMsg" class="ag-msg" role="status" aria-live="polite"></div>
        <button type="button" class="ag-link" data-ag-mode="recover" data-ag="signin">Şifremi unuttum</button>
        <button type="button" class="ag-link" data-ag-mode="signin" data-ag="recover">← Girişe dön</button>
      </form>
      <p class="ag-fine">Kayıt, bot hesapları ve kötüye kullanımı önlemek içindir. Bilgilerin yalnızca hesabını yönetmek için kullanılır.</p>
    </div>`;
  const TITLE = { signin: "Giriş yap", signup: "Hesap oluştur", recover: "Şifreni sıfırla", recovery: "Yeni şifre belirle" };
  const GO = { signin: "Giriş yap", signup: "Kayıt ol", recover: "Sıfırlama bağlantısı gönder", recovery: "Şifreyi kaydet" };
  function msg(t, kind) { const m = $("#agMsg"); if (!m) return; m.textContent = t || ""; m.className = "ag-msg" + (kind ? " " + kind : ""); }
  function paint() {
    const m = recovery ? "recovery" : mode;
    $("#agT").textContent = TITLE[m]; $("#agGo").textContent = GO[m];
    gate.querySelectorAll("[data-ag]").forEach((el) => { el.hidden = !el.dataset.ag.split(" ").includes(m); });
    gate.querySelectorAll(".ag-tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.agMode === m); b.setAttribute("aria-selected", String(b.dataset.agMode === m)); });
    gate.querySelector(".ag-tabs").hidden = m === "recover" || m === "recovery";
    $("#agEmail").hidden = m === "recovery"; gate.querySelector('label[for="agEmail"]').hidden = m === "recovery";
    $("#agPw").hidden = m === "recover"; gate.querySelector("#agPwL").hidden = m === "recover";
    $("#agPw").autocomplete = m === "signin" ? "current-password" : "new-password";
    msg("");
  }
  function setMode(m) { mode = m; recovery = false; paint(); }   // doğrulama belirteci sekme değişince geçerli kalır; yalnızca gönderimden sonra yenilenir
  function resetCaptcha() { token = null; try { if (widgetId != null && window.turnstile) window.turnstile.reset(widgetId); } catch (e) { /* yoksay */ } }
  async function mountCaptcha() {
    if (!C.turnstileSiteKey) return;
    try {
      if (!window.turnstile) await loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");
      widgetId = window.turnstile.render($("#agCaptcha"), { sitekey: C.turnstileSiteKey, theme: "dark", language: "tr", callback: (t) => { token = t; }, "expired-callback": () => { token = null; }, "error-callback": () => { token = null; msg("Bot doğrulaması yüklenemedi. Sayfayı yenileyip tekrar dene."); } });
    } catch (e) { msg("Bot doğrulama servisine ulaşılamadı. İnternetini kontrol edip sayfayı yenile."); }
  }
  function showGate() {
    document.body.classList.add("locked");
    gate = document.createElement("div"); gate.id = "authGate"; gate.innerHTML = html(); document.body.appendChild(gate);
    shownAt = Date.now();
    gate.addEventListener("click", (e) => { const b = e.target.closest("[data-ag-mode]"); if (b) setMode(b.dataset.agMode); });
    $("#agForm").addEventListener("submit", (e) => { e.preventDefault(); submit(); });
    paint(); mountCaptcha(); setTimeout(() => { try { $("#agEmail").focus(); } catch (e) { /* yoksay */ } }, 50);
  }
  function hideGate() { document.body.classList.remove("locked"); if (gate) { gate.remove(); gate = null; } }

  async function submit() {
    if (busy) return;
    const email = $("#agEmail").value.trim(), pw = $("#agPw").value, pw2 = $("#agPw2").value, m = recovery ? "recovery" : mode;
    if ($("#agHp").value) { msg("Bir sorun oluştu. Sayfayı yenileyip tekrar dene."); return; }          // bal küpü: botlar görünmez alanı da doldurur
    if (Date.now() - shownAt < 1500) { msg("Lütfen birkaç saniye bekleyip tekrar dene."); return; }       // insan hızı kontrolü
    if (m !== "recovery" && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { msg("Geçerli bir e-posta adresi gir."); return; }
    if (m !== "recover" && pw.length < 8) { msg("Şifre en az 8 karakter olmalı."); return; }
    if ((m === "signup" || m === "recovery") && pw !== pw2) { msg("Şifreler aynı değil."); return; }
    if (m === "signup" && !$("#agOk").checked) { msg("Devam etmek için gizlilik metnini okuyup onaylamalısın."); return; }
    if (m !== "recovery" && C.turnstileSiteKey && !token) { msg("Lütfen bot doğrulamasını tamamla."); return; }
    busy = true; $("#agGo").disabled = true; msg("Bekle…");
    const captchaToken = token || undefined, here = location.origin + location.pathname;
    try {
      let r;
      if (m === "signin") r = await A.client.auth.signInWithPassword({ email, password: pw, options: { captchaToken } });
      else if (m === "signup") r = await A.client.auth.signUp({ email, password: pw, options: { captchaToken, emailRedirectTo: here } });
      else if (m === "recover") r = await A.client.auth.resetPasswordForEmail(email, { captchaToken, redirectTo: here });
      else r = await A.client.auth.updateUser({ password: pw });
      if (r.error) throw r.error;
      if (m === "signup" && !(r.data && r.data.session)) { msg("Doğrulama bağlantısını e-postana gönderdik. Bağlantıya dokunduktan sonra giriş yapabilirsin (spam klasörüne de bak).", "ok"); mode = "signin"; $("#agPw").value = ""; $("#agPw2").value = ""; }
      else if (m === "recover") msg("Eğer bu e-posta kayıtlıysa sıfırlama bağlantısı gönderildi.", "ok");
      else if (m === "recovery") { msg("Şifren güncellendi.", "ok"); recovery = false; await start(); }
      else await start();
    } catch (e) { msg(errMsg(e), "err"); }
    busy = false; if ($("#agGo")) $("#agGo").disabled = false; if (gate) resetCaptcha();
  }

  // ---------------------------------------------------------------- başlatma
  let started = false;
  async function start() {
    const { data } = await A.client.auth.getSession();
    if (!data || !data.session) { if (!gate) showGate(); return; }
    A.user = data.session.user;
    if (recovery) { if (!gate) showGate(); paint(); return; }   // şifre sıfırlama bağlantısı: önce yeni şifre belirlenmeli
    if (started) return; started = true;
    hideGate(); A.pending = false; const q = A._q.splice(0); q.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    // sunucuda doğrula (silinmiş/engellenmiş hesaplar için); çevrimdışıysa yerel oturuma güvenilir
    A.client.auth.getUser().then((r) => { if (r.error && (r.error.status === 401 || r.error.status === 403 || r.error.code === "user_not_found")) A.signOut(); }).catch(() => {});
  }
  async function init() {
    try {
      await loadScript(BASE + "vendor/supabase.js");
      A.client = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage, storageKey: "finint_session" } });
      A.client.auth.onAuthStateChange((ev) => {
        if (ev === "PASSWORD_RECOVERY") { recovery = true; if (!gate) showGate(); paint(); }
        else if (ev === "SIGNED_OUT" && started) { wipe(); location.reload(); }
      });
      await start();
    } catch (e) {
      document.body.classList.add("locked");
      const d = document.createElement("div"); d.id = "authGate"; d.innerHTML = '<div class="ag-card"><div class="ag-brand">'+BRAND+'</div><p class="ag-msg err">Giriş sistemi yüklenemedi. İnternetini kontrol edip sayfayı yenile.</p><button class="ag-go" onclick="location.reload()">Yenile</button></div>'; document.body.appendChild(d);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
