/* Daymates mini oyunları: karaktere dokununca açılır. Skorlar yalnızca cihazda durur. */
(function () {
  "use strict";
  if (!window.AW_AVATAR || !window.HTMLDialogElement) return;
  const AV = window.AW_AVATAR;
  // her karakterin bir oyunu var
  const GAME = { meal: "catch", quote: "catch", seller: "catch", social: "catch", notes: "pairs", language: "pairs", tutor: "pairs",
    appoint: "tap", planner: "tap", career: "tap", writer: "seq", translator: "seq", sheet: "seq" };
  const T = {
    tr: { play: "ile oyna", score: "Skor", best: "En iyi", time: "Süre", start: "Başla", again: "Tekrar oyna", close: "Kapat", over: "Bitti! Skorun", moves: "Hamle", level: "Tur",
      catch: ["Yıldız topla", "Parmağını, fareyi ya da ok tuşlarını kullan. Yıldızları topla, bulutlardan kaç."], pairs: ["Eş bul", "Kartları çevir, aynı karakterleri eşleştir."],
      tap: ["Yakala beni", "Ortaya çıktığım kutuya dokun. 30 saniyen var."], seq: ["Sırayı hatırla", "Yanan renkleri aynı sırayla tekrarla."], watch: "İzle…", turn: "Sıra sende", colors: ["Mavi", "Yeşil", "Sarı", "Kırmızı"] },
    en: { play: "play", score: "Score", best: "Best", time: "Time", start: "Start", again: "Play again", close: "Close", over: "Done! Your score", moves: "Moves", level: "Round",
      catch: ["Catch the stars", "Use your finger, mouse or arrow keys. Catch stars, dodge clouds."], pairs: ["Find pairs", "Flip the cards and match the characters."],
      tap: ["Catch me", "Tap the box I pop up in. You have 30 seconds."], seq: ["Remember the order", "Repeat the colours in the same order."], watch: "Watch…", turn: "Your turn", colors: ["Blue", "Green", "Yellow", "Red"] },
    ar: { play: "العب مع", score: "النقاط", best: "الأفضل", time: "الوقت", start: "ابدأ", again: "العب مجددًا", close: "إغلاق", over: "انتهت! نقاطك", moves: "المحاولات", level: "الجولة",
      catch: ["اجمع النجوم", "استخدم إصبعك أو الفأرة أو مفاتيح الأسهم. اجمع النجوم وتجنّب الغيوم."], pairs: ["جد الأزواج", "اقلب البطاقات وطابق الشخصيات."],
      tap: ["أمسكني", "اضغط المربع الذي أظهر فيه. لديك 30 ثانية."], seq: ["تذكّر الترتيب", "كرّر الألوان بالترتيب نفسه."], watch: "شاهد…", turn: "دورك", colors: ["أزرق", "أخضر", "أصفر", "أحمر"] },
  };
  const lang = () => (T[document.documentElement.lang] ? document.documentElement.lang : "tr");
  const tx = () => T[lang()];
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const getBest = (id) => { try { return Number(localStorage.getItem("aw_best_" + id)) || 0; } catch (e) { return 0; } };
  const setBest = (id, v) => { try { localStorage.setItem("aw_best_" + id, String(v)); } catch (e) {} };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const dlg = el("dialog", "game");
  const head = el("header"), title = el("div"), h = el("b"), how = el("p"), x = el("button", "gx", "×");
  const stats = el("div", "gstats"), sScore = el("span"), sInfo = el("span"), sBest = el("span");
  const stage = el("div", "gstage"), foot = el("button", "gstart");
  x.type = foot.type = "button"; title.append(h, how); head.append(title, x); stats.append(sScore, sInfo, sBest); dlg.append(head, stats, stage, foot); document.body.appendChild(dlg);

  // açık oyunun zamanlayıcıları: kapanınca ya da yeniden başlayınca hepsi durur
  let timers = [], frame = 0, id = null, onKey = null;
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const every = (f, ms) => timers.push(setInterval(f, ms));
  function stop() { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; cancelAnimationFrame(frame); onKey = null; }
  const show = (score, info) => { sScore.textContent = tx().score + ": " + score; sInfo.textContent = info || ""; sBest.textContent = tx().best + ": " + getBest(id); };
  function end(score) {
    stop(); if (score > getBest(id)) setBest(id, score);
    stage.textContent = ""; const o = el("div", "gover"); o.append(AV.el(id), el("p", "", tx().over + ": " + score)); stage.appendChild(o);
    show(score); foot.textContent = tx().again; foot.hidden = false; foot.focus();
  }

  const PLAY = {
    catch() {
      const me = AV.el(id, "gme"); stage.appendChild(me);
      let pos = 50, score = 0, lives = 3, items = [], last = performance.now(), next = 0, t = 0;
      const move = (p) => { pos = Math.max(8, Math.min(92, p)); me.style.left = pos + "%"; };
      move(50);
      stage.onpointermove = stage.onpointerdown = (e) => { const r = stage.getBoundingClientRect(); move(((e.clientX - r.left) / r.width) * 100); };
      onKey = (e) => { if (e.key === "ArrowLeft") move(pos - 8); else if (e.key === "ArrowRight") move(pos + 8); else return; e.preventDefault(); };
      const hearts = () => "♥".repeat(lives); show(0, hearts());
      const tick = (now) => {
        const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; next -= dt;
        if (next <= 0) { const bad = Math.random() < .3, n = el("i", bad ? "gbad" : "ggood"); const it = { n, x: 8 + Math.random() * 84, y: -8, bad }; n.style.left = it.x + "%"; stage.appendChild(n); items.push(it); next = Math.max(.38, .9 - t / 80); }
        items = items.filter((it) => {
          it.y += dt * (32 + t * .9); it.n.style.top = it.y + "%";
          if (it.y > 76 && it.y < 94 && Math.abs(it.x - pos) < 11) { it.n.remove(); if (it.bad) lives--; else score++; show(score, hearts()); return false; }
          if (it.y > 104) { it.n.remove(); return false; }
          return true;
        });
        if (lives <= 0) return end(score);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
    tap() {
      const grid = el("div", "ggrid g3"); let score = 0, left = 30, cur = -1;
      const cells = Array.from({ length: 9 }, (_, i) => { const b = el("button"); b.type = "button"; b.setAttribute("aria-label", String(i + 1));
        b.addEventListener("pointerdown", () => hit(i)); b.addEventListener("click", (e) => { if (e.detail === 0) hit(i); }); grid.appendChild(b); return b; });
      let jump;
      const pop = () => { clearTimeout(jump); if (cur >= 0) cells[cur].textContent = ""; let n; do n = Math.floor(Math.random() * 9); while (n === cur); cur = n; cells[n].appendChild(AV.el(id)); jump = setTimeout(pop, Math.max(550, 1100 - score * 25)); timers.push(jump); };
      const hit = (i) => { if (i !== cur) return; score++; show(score, tx().time + ": " + left); pop(); };
      stage.appendChild(grid); show(0, tx().time + ": " + left); pop();
      every(() => { left--; show(score, tx().time + ": " + left); if (left <= 0) end(score); }, 1000);
    },
    pairs() {
      const others = shuffle(Object.keys(GAME).filter((k) => k !== id)).slice(0, 5);
      const deck = shuffle([id, ...others].flatMap((k) => [k, k])), grid = el("div", "ggrid g4"); let open = [], found = 0, moves = 0, lock = false;
      show(0, tx().moves + ": 0");
      deck.forEach((k, i) => {
        const b = el("button", "card-back"); b.type = "button"; b.setAttribute("aria-label", String(i + 1)); grid.appendChild(b);
        b.addEventListener("click", () => {
          if (lock || b.dataset.open) return; b.dataset.open = "1"; b.classList.remove("card-back"); b.appendChild(AV.el(k)); b.setAttribute("aria-label", AV.name(k)); open.push({ b, k, i });
          if (open.length < 2) return; moves++; const [a, c] = open; open = [];
          if (a.k === c.k) { found++; show(found, tx().moves + ": " + moves); if (found === 6) later(() => end(Math.max(6, 40 - moves)), 500); return; }
          lock = true; show(found, tx().moves + ": " + moves);
          later(() => { [a, c].forEach((o) => { delete o.b.dataset.open; o.b.textContent = ""; o.b.classList.add("card-back"); o.b.setAttribute("aria-label", String(o.i + 1)); }); lock = false; }, 750);
        });
      });
      stage.appendChild(grid);
    },
    seq() {
      const grid = el("div", "ggrid g2"), order = []; let step = 0, mine = false;
      const pads = tx().colors.map((name, i) => { const b = el("button", "pad p" + i); b.type = "button"; b.setAttribute("aria-label", name); grid.appendChild(b); b.addEventListener("click", () => press(i)); return b; });
      const flash = (i) => { pads[i].classList.add("lit"); later(() => pads[i].classList.remove("lit"), 320); };
      const round = () => { mine = false; step = 0; order.push(Math.floor(Math.random() * 4)); show(order.length - 1, tx().watch);
        order.forEach((p, n) => later(() => flash(p), 600 + n * 560)); later(() => { mine = true; show(order.length - 1, tx().turn); }, 600 + order.length * 560); };
      const press = (i) => { if (!mine) return; flash(i); if (order[step] !== i) return end(order.length - 1); if (++step === order.length) { mine = false; later(round, 500); } };
      stage.appendChild(grid); round();
    },
  };

  function reset() { stop(); stage.textContent = ""; stage.onpointermove = stage.onpointerdown = null; }
  function start() { reset(); foot.hidden = true; PLAY[GAME[id]](); }
  function open(who) {
    id = who; reset(); const g = tx()[GAME[id]];
    h.textContent = AV.name(id) + ": " + g[0]; how.textContent = g[1]; x.setAttribute("aria-label", tx().close); dlg.dir = lang() === "ar" ? "rtl" : "ltr";
    const o = el("div", "gover"); o.appendChild(AV.el(id)); stage.appendChild(o); show(0); foot.textContent = tx().start; foot.hidden = false;
    dlg.showModal(); foot.focus();
  }
  foot.addEventListener("click", start);
  x.addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", reset);
  dlg.addEventListener("keydown", (e) => { if (onKey) onKey(e); });

  // oyun açan karakterler: ana sayfa kartları, sohbet başlığı ve mesajlar (gezinme bağlantıları ve düğmeler hariç)
  const playable = (a) => a && GAME[a.dataset.a] && !a.closest("a,button,dialog,#drop,#dchat");
  function mark() {
    document.querySelectorAll(".av:not([data-play])").forEach((a) => {
      if (!playable(a)) return; a.dataset.play = "1"; a.removeAttribute("aria-hidden"); a.setAttribute("role", "button"); a.tabIndex = 0;
    });
    document.querySelectorAll(".av[data-play]").forEach((a) => { const l = AV.name(a.dataset.a), s = lang() === "tr" ? l + " " + tx().play : tx().play + " " + l; if (a.title !== s) { a.title = s; a.setAttribute("aria-label", s); } });
  }
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest(".av"); if (playable(a)) open(a.dataset.a); });
  document.addEventListener("keydown", (e) => { const a = e.target; if ((e.key === "Enter" || e.key === " ") && a.matches && a.matches(".av[data-play]")) { e.preventDefault(); open(a.dataset.a); } });
  new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  mark();
})();
