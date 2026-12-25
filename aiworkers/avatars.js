/* AIWorkers'ın kendi karakterleri (özgün çizim). Düz SVG: kimlik (id) kullanmaz, aynı sayfada defalarca çizilebilir. */
(function () {
  "use strict";
  const INK = "#1d2b27";
  const eyes = (y, x1, x2) => `<g class="eyes"><ellipse cx="${x1}" cy="${y}" rx="3.6" ry="4.6" fill="${INK}"/><ellipse cx="${x2}" cy="${y}" rx="3.6" ry="4.6" fill="${INK}"/><circle cx="${x1 + 1.2}" cy="${y - 1.7}" r="1.4" fill="#fff"/><circle cx="${x2 + 1.2}" cy="${y - 1.7}" r="1.4" fill="#fff"/></g>`;
  const cheeks = (y, x1, x2) => `<g fill="#ff7b8a" opacity=".5"><ellipse cx="${x1}" cy="${y}" rx="3.8" ry="2.4"/><ellipse cx="${x2}" cy="${y}" rx="3.8" ry="2.4"/></g>`;
  const line = `fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"`;
  const ART = {
    // Planlayıcı "Tik": kafasında iki zil olan yuvarlak çalar saat
    planner: `<circle cx="17" cy="17" r="8" fill="#e08a12"/><circle cx="47" cy="17" r="8" fill="#e08a12"/><path d="M32 16v-7" stroke="#e08a12" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="8" r="3" fill="#e08a12"/>
      <path d="M20 54l-4 6M44 54l4 6" stroke="#e08a12" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="36" r="22" fill="#ffc247"/><circle cx="32" cy="37" r="16" fill="#fff6df"/>
      ${eyes(35, 26, 38)}${cheeks(42, 21, 43)}<path d="M28 43q4 4 8 0" ${line}/>`,
    // Çevirmen "Lingo": iki kulaklı konuşma balonu
    translator: `<path d="M14 18 11 5l13 8zM50 18l3-13-13 8z" fill="#3f78dd"/><path d="M32 10c15 0 25 9 25 22s-10 22-25 22c-3 0-6-.4-8.500-1.200L12 60l3-12C10 44 7 38.500 7 32c0-13 10-22 25-22z" fill="#6ea2ff"/>
      <ellipse cx="32" cy="37" rx="17" ry="13" fill="#eaf1ff"/>${eyes(33, 25, 39)}${cheeks(40, 19.500, 44.500)}<path d="M27 40q5 7 10 0z" fill="${INK}"/>`,
    // Yazı asistanı "Damla": kalem tutan mürekkep damlası
    writer: `<path d="M32 4C36 15 54 25 54 40c0 12-10 20-22 20S10 52 10 40C10 25 28 15 32 4z" fill="#a877e0"/><ellipse cx="21" cy="30" rx="3.500" ry="6" fill="#fff" opacity=".35" transform="rotate(32 21 30)"/>
      ${eyes(39, 25, 39)}${cheeks(46, 19, 43)}<path d="M29 47q3 3 6 0" ${line}/><g transform="rotate(38 51 45)"><rect x="47.500" y="30" width="7" height="22" rx="2" fill="#ffd15c"/><rect x="47.500" y="28" width="7" height="5" rx="2" fill="#ff8f9c"/><path d="M47.500 52h7L51 60z" fill="#f4dcc0"/><path d="M49.600 56.800h2.800L51 60z" fill="${INK}"/></g>`,
    // Sosyal medya "Pıt": kalp antenli yumuşak kare
    social: `<path d="M32 19v-7" stroke="#d4486a" stroke-width="3" stroke-linecap="round"/><path d="M32 13.500c-9-5-6.500-12-3-11 1.600.4 2.600 1.600 3 2.800.4-1.200 1.400-2.400 3-2.800 3.500-1 6 6-3 11z" fill="#ff5c7f"/>
      <rect x="9" y="18" width="46" height="40" rx="18" fill="#ff8fa8"/><ellipse cx="7" cy="40" rx="4" ry="7" fill="#ff5c7f"/><ellipse cx="57" cy="40" rx="4" ry="7" fill="#ff5c7f"/>
      ${eyes(36, 23, 41)}${cheeks(44, 18, 46)}<path d="M27 44q5 6 10 0" ${line}/>`,
    // Toplantı ve not asistanı "Memo": köşesi kıvrık yapışkan not
    notes: `<path d="M12 12h40a4 4 0 0 1 4 4v28L42 58H12a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" fill="#5fd0cb"/><path d="M56 44 42 58V48a4 4 0 0 1 4-4z" fill="#2f9e9a"/><circle cx="32" cy="12" r="6" fill="#ff6b6b"/><circle cx="30" cy="10" r="1.8" fill="#fff" opacity=".7"/>
      ${eyes(32, 23, 41)}${cheeks(40, 18, 46)}<path d="M27 41q5 5 10 0" ${line}/>`,
    // Tablo uzmanı "Kare": hücre çizgili yeşil kutu
    sheet: `<rect x="8" y="10" width="48" height="48" rx="11" fill="#5cbf68"/><path d="M8 24h48M24 10v14M40 10v14" stroke="#e9f8ea" stroke-width="2.500"/>
      ${eyes(36, 23, 41)}${cheeks(44, 18, 46)}<path d="M26 44q6 7 12 0z" fill="${INK}"/>`,
    // Kariyer koçu "Yıldız": kravatlı yıldız
    career: `<path d="M32 4l8 15 17 3-12 12 3 18-16-8-16 8 3-18L7 22l17-3z" fill="#ffcf4a" stroke="#ffcf4a" stroke-width="5" stroke-linejoin="round"/>
      ${eyes(29, 26, 38)}${cheeks(35, 21, 43)}<path d="M28 36q4 4 8 0" ${line}/><path d="M29 42h6l-1.500 3 2.500 7-4 4-4-4 2.500-7z" fill="#3d568f"/>`,
    // Ders koçu "Bilge": mezuniyet kepli küçük baykuş
    tutor: `<path d="M12 26 16 14l10 8zM52 26l-4-12-10 8z" fill="#c9672c"/><ellipse cx="32" cy="40" rx="23" ry="21" fill="#e8894a"/><circle cx="24" cy="36" r="9" fill="#fff3e6"/><circle cx="40" cy="36" r="9" fill="#fff3e6"/>
      ${eyes(36, 24, 40)}<path d="M28 44h8l-4 6z" fill="#ffc247"/><path d="M32 8 54 17 32 26 10 17z" fill="#33415c"/><path d="M50 18v11" stroke="#ffc247" stroke-width="2"/><circle cx="50" cy="30" r="2.500" fill="#ffc247"/>`,
    // Teklif hazırlayıcı "Teko": kıskaçlı teklif panosu
    quote: `<rect x="10" y="10" width="44" height="50" rx="9" fill="#2f9e74"/><rect x="16" y="18" width="32" height="36" rx="5" fill="#f2fbf7"/><rect x="23" y="4" width="18" height="12" rx="4" fill="#1d6b4f"/>
      ${eyes(32, 25, 39)}${cheeks(39, 21, 43)}<path d="M28 40q4 4 8 0" ${line}/><path d="M23 49h18" stroke="#2f9e74" stroke-width="2.500" stroke-linecap="round"/>`,
    // Randevu asistanı "Çan": küçük zil
    appoint: `<circle cx="32" cy="9" r="5" fill="#d98a00"/><path d="M32 11c13 0 19 10 19 23v9l6 9H7l6-9v-9c0-13 6-23 19-23z" fill="#ffc63d"/><path d="M25 55a7 6 0 0 0 14 0z" fill="#d98a00"/>
      ${eyes(32, 25, 39)}${cheeks(40, 20, 44)}<path d="M27 40q5 6 10 0" ${line}/>`,
    // Yemek planlayıcı "Fokur": buharı tüten tencere
    meal: `<path d="M24 14q-5-4 0-9M34 14q-5-4 0-9M44 14q-5-4 0-9" fill="none" stroke="#9aa6b2" stroke-width="2.500" stroke-linecap="round"/><rect x="9" y="19" width="46" height="8" rx="4" fill="#a93226"/><path d="M12 26h40v22a11 11 0 0 1-11 11H23a11 11 0 0 1-11-11z" fill="#e0533f"/><path d="M12 33H5v7h7M52 33h7v7h-7" fill="none" stroke="#a93226" stroke-width="4" stroke-linejoin="round"/>
      ${eyes(39, 24, 40)}${cheeks(47, 19, 45)}<path d="M26 47q6 7 12 0z" fill="${INK}"/>`,
    // Satıcı asistanı "Fiko": ipli fiyat etiketi
    seller: `<path d="M32 12C30 2 46 2 44 12" fill="none" stroke="#8c3b20" stroke-width="2.500" stroke-linecap="round"/><path d="M32 7 52 22a6 6 0 0 1 2 5v25a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V27a6 6 0 0 1 2-5z" fill="#ff7a59"/><circle cx="32" cy="18" r="4" fill="#fff3ee"/>
      ${eyes(36, 23, 41)}${cheeks(44, 18, 46)}<path d="M26 44q6 7 12 0z" fill="${INK}"/><path d="M22 54h20" stroke="#fff3ee" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="3 4"/>`,
    // Dil eğitimcisi "Poli": tepeli küçük papağan
    language: `<path d="M32 14c-2-8 2-12 8-12-2 3-2 5 0 8 3-4 7-4 10-2-5 1-7 4-8 8z" fill="#ff5c5c"/><ellipse cx="32" cy="36" rx="23" ry="24" fill="#6c63e8"/><ellipse cx="32" cy="47" rx="14" ry="11" fill="#c9c5ff"/><ellipse cx="9" cy="41" rx="5" ry="10" fill="#4a42bd" transform="rotate(18 9 41)"/><ellipse cx="55" cy="41" rx="5" ry="10" fill="#4a42bd" transform="rotate(-18 55 41)"/>
      <circle cx="23" cy="30" r="8" fill="#fff"/><circle cx="41" cy="30" r="8" fill="#fff"/>${eyes(30, 23, 41)}<path d="M26 37q6-4 12 0l-6 11z" fill="#ffb02e"/>`,
  };
  const NAMES = { quote: "Teko", appoint: "Çan", meal: "Fokur", seller: "Fiko", language: "Poli", planner: "Tik", translator: "Lingo", writer: "Damla", social: "Pıt", notes: "Memo", sheet: "Kare", career: "Yıldız", tutor: "Bilge" };
  // canlılık: gözler imleci (ya da dokunulan yeri) izler, dokununca karakter zıplayıp döner
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let px = 0, py = 0, queued = false;
  function look() {
    queued = false;
    document.querySelectorAll(".av .eyes").forEach((g) => {
      const r = g.ownerSVGElement.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(2.6, d / 40);
      g.style.translate = `${((dx / d) * k).toFixed(2)}px ${((dy / d) * k).toFixed(2)}px`;
    });
  }
  const watch = (e) => { if (calm.matches) return; px = e.clientX; py = e.clientY; if (!queued) { queued = true; requestAnimationFrame(look); } };
  document.addEventListener("pointermove", watch, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    watch(e); const a = e.target.closest && e.target.closest(".av"); if (!a || calm.matches) return;
    a.classList.remove("pop"); void a.offsetWidth; a.classList.add("pop");
  }, { passive: true });
  document.addEventListener("animationend", (e) => { if (e.animationName === "pop") e.target.classList.remove("pop"); });
  window.AW_AVATAR = {
    name: (id) => NAMES[id] || "",
    el(id, cls) {
      const s = document.createElement("span"); s.className = "av" + (cls ? " " + cls : ""); s.dataset.a = id; s.setAttribute("aria-hidden", "true");
      s.innerHTML = `<svg viewBox="0 0 64 64" focusable="false">${ART[id] || ""}</svg>`; return s;
    },
  };
})();
