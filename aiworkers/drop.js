/* Su baloncuğu "Damlacık": imleci (ya da dokunuşu) takip eden, dokununca tepki veren küçük arkadaş. Yapay zekâ çağrısı yapmaz. */
(function () {
  "use strict";
  const SIZE = 52;
  const SAY = {
    tr: { tap: ["Blup! Buradayım.", "Gıdıklandım!", "Bir bardak su içmeyi unutma.", "Sen yaz, ben eşlik ederim.", "Ufak bir esneme molası?"], busy: "Düşünüyor…", done: "Geldi!", err: "Hop, bir sorun oldu." },
    en: { tap: ["Blub! I'm here.", "That tickles!", "Don't forget to drink water.", "You type, I'll keep you company.", "Quick stretch break?"], busy: "Thinking…", done: "Here it is!", err: "Oops, something went wrong." },
    ar: { tap: ["بلوب! أنا هنا.", "هذا يدغدغ!", "لا تنسَ شرب الماء.", "اكتب وأنا أرافقك.", "استراحة تمدد قصيرة؟"], busy: "يفكّر…", done: "وصل الرد!", err: "أوه، حدثت مشكلة." },
  };
  const lang = () => SAY[document.documentElement.lang] || SAY.tr;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const b = document.createElement("button");
  b.type = "button"; b.id = "drop"; b.setAttribute("aria-label", "Su baloncuğu / water bubble");
  b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="body"><circle cx="32" cy="34" r="26" fill="#6fd0ff" fill-opacity=".72" stroke="#1f9ad6" stroke-width="2"/>
    <path d="M13 40q6 6 13 2t13 1 12-4a20 20 0 0 1-38 1z" fill="#3fb4ee" fill-opacity=".55"/><ellipse cx="21" cy="21" rx="7" ry="4.500" fill="#fff" opacity=".85" transform="rotate(-35 21 21)"/><circle cx="45" cy="47" r="3" fill="#fff" opacity=".7"/>
    <g fill="#fff"><ellipse cx="24" cy="33" rx="6" ry="7"/><ellipse cx="41" cy="33" rx="6" ry="7"/></g><g class="pupils" fill="#10333f"><circle cx="24" cy="34" r="3.200"/><circle cx="41" cy="34" r="3.200"/></g>
    <path class="mouth" d="M27 43q5 5 11 0" fill="none" stroke="#10333f" stroke-width="2.200" stroke-linecap="round"/></g></svg>`;
  const say = document.createElement("div"); say.id = "dropSay"; say.setAttribute("role", "status"); say.hidden = true;
  document.body.append(say, b);
  const pupils = b.querySelector(".pupils");
  let on = true, x = 0, y = 0, tx = 0, ty = 0, raf = 0, homeTimer = 0, sayTimer = 0, n = 0;
  const clamp = (v, max) => Math.max(6, Math.min(max - SIZE - 6, v));
  // bekleme yeri: sohbette mod seçicinin hemen üstü (hiçbir düğmeyi kapatmasın), ana sayfada sağ alt köşe
  const dock = () => {
    const tops = ["composer", "modeBox"].map((id) => document.getElementById(id)).map((el) => (el ? el.getBoundingClientRect() : null)).filter((r) => r && r.height).map((r) => r.top);
    const top = tops.length ? Math.min(...tops) : 0;
    return { x: document.documentElement.dir === "rtl" ? 10 : innerWidth - SIZE - 10, y: top ? top - SIZE - 6 : innerHeight - SIZE - 16 };
  };
  // bu konumda bir düğme ya da yazı alanı var mı? Varsa baloncuk tıklamayı engellememeli
  const CONTROLS = "button:not(#drop),a[href],input,textarea,select,summary,#composer,#modeBox";
  function covers(px, py) {
    return [...document.querySelectorAll(CONTROLS)].some((el) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height && px < r.right + 4 && px + SIZE > r.left - 4 && py < r.bottom + 4 && py + SIZE > r.top - 4;
    });
  }
  const yieldIfCovering = () => b.classList.toggle("ghost", covers(x, y));
  function paint() {
    b.style.transform = `translate(${x}px,${y}px)`;
    if (!say.hidden) { const w = say.offsetWidth; say.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x + SIZE / 2 - w / 2))}px,${Math.max(6, y - say.offsetHeight - 6)}px)`; }
  }
  function step() {
    x += (tx - x) * 0.09; y += (ty - y) * 0.09;
    const moving = Math.hypot(tx - x, ty - y) > 0.5;
    if (!moving) { x = tx; y = ty; }
    paint(); yieldIfCovering(); raf = moving ? requestAnimationFrame(step) : 0;
  }
  function go(nx, ny) {
    tx = clamp(nx, innerWidth); ty = clamp(ny, innerHeight);
    if (calm.matches || (x === tx && y === ty)) { x = tx; y = ty; paint(); yieldIfCovering(); } else if (!raf) raf = requestAnimationFrame(step);
  }
  function goHome() { clearTimeout(homeTimer); b.classList.remove("away"); const d = dock(); go(d.x, d.y); }
  function look(px, py) {
    const dx = px - (x + SIZE / 2), dy = py - (y + SIZE / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(2.6, d / 30);
    pupils.setAttribute("transform", `translate(${((dx / d) * k).toFixed(2)} ${((dy / d) * k).toFixed(2)})`);
  }
  function talk(text, ms) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; paint(); if (ms) sayTimer = setTimeout(() => { say.hidden = true; }, ms); }
  document.addEventListener("pointermove", (e) => {
    if (!on) return; look(e.clientX, e.clientY);
    if (e.pointerType !== "mouse" || calm.matches) return;
    // imleç yaklaşınca durur ki yakalanabilsin; uzaklaşınca peşinden gelir
    if (Math.hypot(e.clientX - (x + SIZE / 2), e.clientY - (y + SIZE / 2)) < 90) { tx = x; ty = y; return; }
    // imlecin çevresinde düğme kapatmayan ilk yeri seç; yoksa yerine dön
    const near = [[30, 24], [30, -SIZE - 24], [-SIZE - 30, 24], [-SIZE - 30, -SIZE - 24]]
      .map(([dx, dy]) => [clamp(e.clientX + dx, innerWidth), clamp(e.clientY + dy, innerHeight)])
      .find(([px, py]) => !covers(px, py));
    if (near) go(near[0], near[1]); else goHome();
  }, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    if (!on || b.contains(e.target)) return; look(e.clientX, e.clientY);
    if (e.pointerType === "mouse" || calm.matches || e.target.closest("textarea,input,#composer")) return;
    // dokunmatik: dokunulan yerin üstüne kısa süre uğrar; bu sırada dokunuşları engellemez
    b.classList.add("away"); clearTimeout(homeTimer); go(e.clientX - SIZE / 2, e.clientY - SIZE - 44); homeTimer = setTimeout(goHome, 2200);
  }, { passive: true });
  b.addEventListener("click", (e) => {
    e.stopPropagation(); const list = lang().tap; talk(list[n++ % list.length], 2600);
    b.classList.remove("boing"); void b.offsetWidth; b.classList.add("boing");
  });
  window.addEventListener("aw:state", (e) => {
    if (!on) return; const s = e.detail;
    b.classList.toggle("thinking", s === "busy");
    if (s === "busy") talk(lang().busy, 0); else talk(s === "done" ? lang().done : lang().err, 1800);
  });
  window.addEventListener("resize", goHome);
  window.addEventListener("scroll", yieldIfCovering, { passive: true });
  const start = dock(); x = tx = start.x; y = ty = start.y; paint(); yieldIfCovering();
  window.AW_DROP = {
    set(v) { on = v; b.hidden = !v; say.hidden = true; if (v) goHome(); },
    home: goHome,
  };
})();
