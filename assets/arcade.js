/* Lou3ab Tounes — arcade games: Matloub (find the wanted card), Zman (date the snapshot), Ghouss (rarity dive).
   Loaded before app.js; app.js calls window.L3B_ARCADE(helpers) once its helpers exist. */
window.L3B_ARCADE = function (H) {
'use strict';
const { $, $$, esc, L, t, nm, shell, dayPicker, rng, shuffle, pick, LS, statBlock, countdown, cdHTML, addMadeBy, shareBtn, link, todayLink, toast, silhouette, miniMap, G, D, GOVS, DELS, yearTxt, norm } = H;
const lang = () => document.documentElement.lang || 'fr';
const TODAY = H.TODAY;
const PEOPLE = (window.PEOPLE || []).filter(p => p.g && G[p.g]);

/* ---------------- sound (tiny WebAudio synth, off with the mute toggle) ---------------- */
let AC = null;
const muted = () => LS.get('mute', false);
function tone(f, d = 0.12, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.02);
  } catch (e) { }
}
const SFX = {
  good: () => { tone(660, .1, 'triangle', .14); tone(880, .14, 'triangle', .14, 0, .08); tone(1320, .18, 'triangle', .1, 0, .16); },
  bad: () => { tone(180, .22, 'sawtooth', .08, -60); },
  tick: () => tone(1200, .03, 'square', .03),
  start: () => { tone(392, .09, 'triangle', .1); tone(523, .09, 'triangle', .1, 0, .09); tone(784, .16, 'triangle', .1, 0, .18); },
  bubble: (k = 0) => tone(500 + k * 90, .08, 'sine', .07, 260),
  splash: () => { tone(300, .35, 'sine', .08, -200); tone(900, .2, 'triangle', .04, -500, .05); },
  deep: (lvl) => { for (let i = 0; i <= lvl; i++) tone(520 - i * 70, .22, 'sine', .09, -40, i * .11); },
  drum: () => { tone(110, .12, 'sine', .2, -50); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, 'triangle', .11, 0, i * .1))
};
const muteBtn = () => `<button class="ax-mute" type="button" aria-label="Sound" data-mute>${muted() ? '🔇' : '🔊'}</button>`;
const bindMute = root => $$('[data-mute]', root).forEach(b => b.onclick = () => { LS.set('mute', !muted()); b.textContent = muted() ? '🔇' : '🔊'; if (!muted()) SFX.tick(); });

/* ---------------- juice ---------------- */
function burst(root, x, y, colors = ['#f5b400', '#5fd08d', '#69a6ff', '#ff7158', '#f4b6c2'], n = 22) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = 'ax-conf';
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 110;
    p.style.cssText = `left:${x}px;top:${y}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * v}px;--dy:${Math.sin(a) * v - 40}px;--r:${Math.random() * 720 - 360}deg`;
    root.appendChild(p); setTimeout(() => p.remove(), 900);
  }
}
function floatTxt(root, x, y, txt, cls = '') {
  const el = document.createElement('b'); el.className = 'ax-float ' + cls; el.textContent = txt;
  el.style.left = x + 'px'; el.style.top = y + 'px'; root.appendChild(el); setTimeout(() => el.remove(), 1100);
}
const sec1 = ms => (ms / 1000).toFixed(1);

/* =====================================================================
   MATLOUB مطلوب — find the wanted card in a moving crowd (7 rounds, total time)
   ===================================================================== */
const MB_N = 7, MB_WRONG = 5000, MB_CAP = 40000, MB_ESC = 60000;
const P_NAME = p => lang() === 'ar' && p.ar ? p.ar : p.name;
const plain = s => norm(s).replace(/[^a-z0-9\u0600-\u06ff]/g, '');
function delegLabel(d) { return nm(d); }

// builds the 7 rounds of a day (same for everybody)
function matloubRounds(day) {
  const r = rng('matloub:' + day);
  const rounds = [];
  const govs = shuffle(GOVS, r);
  const govNames = GOVS.map(g => plain(g.fr));
  // 1. portrait: name on the poster, silhouettes in the crowd
  { const tg = govs[0]; const others = shuffle(GOVS.filter(g => g.id !== tg.id), r).slice(0, 8);
    rounds.push({ kind: 'portrait', target: tg.id, cards: shuffle([tg, ...others], r).map(g => ({ id: g.id, sil: g.id })), speed: 38 }); }
  // 2. intruder: governorate names, one delegation that is not a governorate
  { const pool = DELS.filter(d => { const n = plain(d.fr); return n.length > 3 && !govNames.some(g => n.includes(g) || g.includes(n)); });
    const imp = pick(pool, r); const gs = shuffle(GOVS, r).slice(0, 10);
    rounds.push({ kind: 'intrus', target: imp.id, impGov: imp.g, cards: shuffle([{ id: imp.id, txt: delegLabel(imp) }, ...gs.map(g => ({ id: g.id, txt: nm(g) }))], r), speed: 44 }); }
  // 3. mirror: the true outline among flipped / rotated fakes
  { const tg = govs[1]; const fx = ['scaleX(-1)', 'scaleY(-1)', 'rotate(180deg)', 'rotate(90deg)', 'rotate(-90deg)', 'scaleX(-1) rotate(90deg)'];
    const fakes = fx.map((f, i) => ({ id: 'fake' + i, sil: tg.id, fx: f }));
    const others = shuffle(GOVS.filter(g => g.id !== tg.id), r).slice(0, 3).map(g => ({ id: g.id, sil: g.id }));
    rounds.push({ kind: 'miroir', target: tg.id, cards: shuffle([{ id: tg.id, sil: tg.id }, ...fakes, ...others], r), speed: 46 }); }
  // 4. where is it: a delegation on the poster, governorate outlines in the crowd
  { const d = pick(DELS.filter(x => !govNames.includes(plain(x.fr))), r); const tg = G[d.g];
    const others = shuffle(GOVS.filter(g => g.id !== tg.id), r).slice(0, 9);
    rounds.push({ kind: 'ou', del: d.id, target: tg.id, cards: shuffle([tg, ...others], r).map(g => ({ id: g.id, sil: g.id, lbl: true })), speed: 50 }); }
  // 5. delegation of: the one delegation of governorate X among delegations of other governorates
  { const tg = govs[2]; const mine = shuffle(DELS.filter(d => d.g === tg.id && plain(d.fr) !== plain(tg.fr)), r)[0] || DELS.find(d => d.g === tg.id);
    const seen = new Set([plain(mine.fr)]); const others = [];
    for (const d of shuffle(DELS.filter(d => d.g !== tg.id && !govNames.includes(plain(d.fr))), r)) { if (others.length >= 11) break; if (seen.has(plain(d.fr))) continue; seen.add(plain(d.fr)); others.push(d); }
    rounds.push({ kind: 'deleg', gov: tg.id, target: mine.id, cards: shuffle([mine, ...others], r).map(d => ({ id: d.id, txt: delegLabel(d) })), speed: 54 }); }
  // 6. person: born in governorate X
  { const byGov = {}; PEOPLE.forEach(p => (byGov[p.g] = byGov[p.g] || []).push(p));
    const gid = pick(Object.keys(byGov).filter(g => byGov[g].length >= 1), r); const tp = pick(byGov[gid], r);
    const others = shuffle(PEOPLE.filter(p => p.g !== gid), r).slice(0, 9);
    rounds.push({ kind: 'person', gov: gid, target: tp.name, cards: shuffle([tp, ...others], r).map(p => ({ id: p.name, person: p })), speed: 58 }); }
  // 7. finale: the only one with a property (Algerian border / no coast / Libyan border)
  { const v = pick(['dz', 'inland', 'ly'], r);
    const has = { dz: g => g.border.includes('DZ'), ly: g => g.border.includes('LY'), inland: g => !g.coast }[v];
    const yes = shuffle(GOVS.filter(has), r)[0]; const no = shuffle(GOVS.filter(g => !has(g)), r).slice(0, 11);
    rounds.push({ kind: 'prop', prop: v, target: yes.id, cards: shuffle([yes, ...no], r).map(g => ({ id: g.id, txt: nm(g) })), speed: 66 }); }
  return rounds;
}

const MB_TXT = {
  portrait: { t: { en: 'Portrait', fr: 'Portrait-robot', ar: 'الصورة' }, d: { en: 'Tap the outline of this governorate.', fr: 'Touche la silhouette de ce gouvernorat.', ar: 'اضغط على شكل هذه الولاية.' } },
  intrus: { t: { en: 'The impostor', fr: 'L\'imposteur', ar: 'الدخيل' }, d: { en: 'Every name is a governorate… except one. Find the impostor.', fr: 'Tous sont des gouvernorats… sauf un. Démasque l\'imposteur.', ar: 'كلها ولايات… إلا واحدة. اكشف الدخيل.' } },
  miroir: { t: { en: 'Mirror trap', fr: 'Le piège du miroir', ar: 'فخ المرآة' }, d: { en: 'Flipped and rotated fakes everywhere. Only one is the real outline.', fr: 'Des copies retournées et tournées partout. Une seule est la vraie silhouette.', ar: 'نسخ مقلوبة ومدوّرة في كل مكان. واحدة فقط هي الشكل الحقيقي.' } },
  ou: { t: { en: 'Where is it?', fr: 'Où se cache-t-elle ?', ar: 'أين تختبئ؟' }, d: { en: 'Tap the governorate this delegation belongs to.', fr: 'Touche le gouvernorat de cette délégation.', ar: 'اضغط على ولاية هذه المعتمدية.' } },
  deleg: { t: { en: 'Local suspect', fr: 'Suspect local', ar: 'مشتبه محلّي' }, d: { en: 'Only one of these delegations is in this governorate.', fr: 'Une seule de ces délégations est dans ce gouvernorat.', ar: 'معتمدية واحدة فقط من هذه تقع في هذه الولاية.' } },
  person: { t: { en: 'Birth certificate', fr: 'Acte de naissance', ar: 'شهادة ميلاد' }, d: { en: 'Find the personality born in this governorate.', fr: 'Trouve la personnalité née dans ce gouvernorat.', ar: 'جد الشخصية المولودة في هذه الولاية.' } },
  prop: { t: { en: 'Final case', fr: 'Affaire finale', ar: 'القضية الأخيرة' }, d: { en: 'Faster crowd, one clue. Find the only governorate that matches.', fr: 'Foule plus rapide, un seul indice. Trouve le seul gouvernorat qui correspond.', ar: 'حشد أسرع وتلميح واحد. جد الولاية الوحيدة المطابقة.' } }
};
const PROP_TXT = {
  dz: { en: 'Borders Algeria', fr: 'Touche l\'Algérie', ar: 'تحدّ الجزائر' },
  ly: { en: 'Borders Libya', fr: 'Touche la Libye', ar: 'تحدّ ليبيا' },
  inland: { en: 'Has no coastline', fr: 'N\'a pas de littoral', ar: 'ليس لها ساحل' }
};

function matloub(day) {
  day = Math.min(Math.max(1, +day || TODAY), TODAY);
  const key = 'matloub:' + day;
  const R = matloubRounds(day);
  let st = LS.get(key + ':state', null);
  if (!st || !Array.isArray(st.res)) st = { res: [] };
  const body = shell('matloub', 'Matloub', 'مطلوب', L({ en: 'Seven cases a day. Find the wanted card in the moving crowd. Each wrong tap adds 5 seconds. Lowest total time wins.', fr: 'Sept affaires par jour. Trouve la carte recherchée dans la foule qui bouge. Chaque erreur ajoute 5 secondes. Le plus petit temps gagne.', ar: 'سبع قضايا كل يوم. جد البطاقة المطلوبة وسط الحشد المتحرّك. كل خطأ يضيف 5 ثوانٍ. أقل وقت يفوز.' }), `
    ${dayPicker('matloub', day, TODAY)}
    <div class="mb">
      <div class="mb-hud"><div class="mb-dots"></div><div class="mb-clock"><b>0.0</b><span>s</span></div>${muteBtn()}</div>
      <div class="mb-poster"></div>
      <div class="mb-arena"><div class="mb-cards"></div><div class="mb-over"></div></div>
      <p class="mb-foot">${L({ en: 'Each wrong tap adds 5 s · a suspect that gets away counts 60 s', fr: 'Chaque erreur ajoute 5 s · un suspect qui s\'échappe compte 60 s', ar: 'كل خطأ يضيف 5 ث · المشتبه الذي يهرب يُحسب 60 ث' })}</p>
    </div><div class="after"></div>`);
  bindMute(body);
  const hud = $('.mb-hud', body), poster = $('.mb-poster', body), arena = $('.mb-arena', body), cardsEl = $('.mb-cards', body), over = $('.mb-over', body), after = $('.after', body), clock = $('.mb-clock b', body);
  const save = () => LS.set(key + ':state', st);
  const total = () => st.res.reduce((s, x) => s + x.ms, 0);
  let raf = 0, live = null;

  function dots() { $('.mb-dots', hud).innerHTML = R.map((_, i) => { const x = st.res[i]; return `<i class="${x ? (x.esc ? 'esc' : x.ms < 6000 ? 'fast' : x.ms < 15000 ? 'ok' : 'slow') : i === st.res.length ? 'cur' : ''}"></i>`; }).join(''); }
  function posterHTML(rd) {
    const T = MB_TXT[rd.kind];
    let face = '', who = '';
    if (rd.kind === 'portrait') { face = `<div class="mp-name">${esc(nm(G[rd.target]))}</div>`; who = miniMap(rd.target); }
    else if (rd.kind === 'miroir') { face = `<div class="mp-name sm">${esc(nm(G[rd.target]))}</div>`; who = silhouette(G[rd.target], 'mp-sil'); }
    else if (rd.kind === 'intrus') { face = `<div class="mp-q">?</div>`; who = `<div class="mp-name sm">${esc(L({ en: 'Not a governorate', fr: 'Pas un gouvernorat', ar: 'ليست ولاية' }))}</div>`; }
    else if (rd.kind === 'ou') { face = `<div class="mp-name">${esc(nm(D[rd.del]))}</div>`; who = `<div class="mp-name sm">${esc(L({ en: 'delegation', fr: 'délégation', ar: 'معتمدية' }))}</div>`; }
    else if (rd.kind === 'deleg') { face = `<div class="mp-name">${esc(nm(G[rd.gov]))}</div>`; who = miniMap(rd.gov); }
    else if (rd.kind === 'person') { face = `<div class="mp-name">${esc(L({ en: 'Born in', fr: 'Né·e à', ar: 'مولود(ة) في' }))} ${esc(nm(G[rd.gov]))}</div>`; who = miniMap(rd.gov); }
    else if (rd.kind === 'prop') { face = `<div class="mp-name">${esc(L(PROP_TXT[rd.prop]))}</div>`; who = `<div class="mp-q sm">🇹🇳</div>`; }
    return `<div class="mp-l"><span class="mp-stamp">${L({ en: 'WANTED', fr: 'RECHERCHÉ', ar: 'مطلوب' })}</span>${face}<p class="mp-tw">${esc(L(T.t))} · ${st.res.length + 1}/${MB_N}</p></div><div class="mp-r">${who}</div>`;
  }
  function cardHTML(c) {
    if (c.sil) return `<div class="mc sil" data-c="${esc(c.id)}"><div class="mc-in" style="${c.fx ? `transform:${c.fx}` : ''}">${silhouette(G[c.sil], 'mc-sil')}</div>${c.lbl ? '' : ''}</div>`;
    if (c.person) { const p = c.person; return `<div class="mc txt pers" data-c="${esc(c.id)}"><i class="avatar f-${p.field}"><b>${esc(p.name.split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</b></i><span>${esc(P_NAME(p))}</span></div>`; }
    return `<div class="mc txt" data-c="${esc(c.id)}"><span>${esc(c.txt)}</span></div>`;
  }

  function intro() {
    cancelAnimationFrame(raf);
    dots(); clock.textContent = sec1(total());
    if (st.res.length >= MB_N) return end();
    const rd = R[st.res.length], T = MB_TXT[rd.kind];
    poster.innerHTML = posterHTML(rd); poster.classList.remove('in'); void poster.offsetWidth; poster.classList.add('in');
    cardsEl.innerHTML = '';
    over.hidden = false;
    over.innerHTML = `<div class="mo-card"><p class="mo-n">${L({ en: 'Case', fr: 'Affaire', ar: 'القضية' })} ${st.res.length + 1} / ${MB_N}</p><h3>${esc(L(T.t))}</h3><p>${esc(L(T.d))}</p><button class="btn gold big" data-go>${st.res.length ? L({ en: 'Next case', fr: 'Affaire suivante', ar: 'القضية التالية' }) : L({ en: 'Open the case', fr: 'Ouvrir l\'enquête', ar: 'افتح التحقيق' })} ▶</button></div>`;
    $('[data-go]', over).onclick = () => play(rd);
  }

  function play(rd) {
    over.hidden = true; SFX.start();
    const W = arena.clientWidth, Hh = arena.clientHeight;
    cardsEl.innerHTML = rd.cards.map(cardHTML).join('');
    const els = $$('.mc', cardsEl);
    const sp = rd.speed * (W < 500 ? 0.8 : 1);
    const bodies = els.map(el => {
      const w = el.offsetWidth, h = el.offsetHeight, a = Math.random() * Math.PI * 2, v = sp * (0.6 + Math.random() * 0.8);
      return { el, w, h, x: Math.random() * Math.max(1, W - w), y: Math.random() * Math.max(1, Hh - h), vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: (Math.random() - .5) * 10, gone: false };
    });
    const t0 = performance.now(); let penalty = 0, last = t0, done = false;
    live = { t0 };
    const step = now => {
      if (!document.body.contains(arena)) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (const b of bodies) {
        if (b.gone) continue;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); } if (b.x > W - b.w) { b.x = W - b.w; b.vx = -Math.abs(b.vx); }
        if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); } if (b.y > Hh - b.h) { b.y = Hh - b.h; b.vy = -Math.abs(b.vy); }
        b.el.style.transform = `translate(${b.x}px,${b.y}px) rotate(${b.rot + Math.sin(now / 600 + b.x / 50) * 3}deg)`;
      }
      const el = now - t0 + penalty;
      clock.textContent = sec1(total() + el);
      if (el > MB_CAP && !done) { done = true; escape(); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    cardsEl.onpointerdown = e => {
      const c = e.target.closest('.mc'); if (!c || done || c.classList.contains('out')) return;
      const box = arena.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      if (c.dataset.c === rd.target) {
        done = true; cancelAnimationFrame(raf);
        const ms = performance.now() - t0 + penalty;
        c.classList.add('hit'); c.insertAdjacentHTML('beforeend', `<span class="mc-stamp">${L({ en: 'FOUND', fr: 'TROUVÉ', ar: 'وُجد' })}</span>`);
        bodies.forEach(b => b.el !== c && b.el.classList.add('fade'));
        SFX.good(); burst(arena, x, y); floatTxt(arena, x, y - 20, sec1(ms) + ' s', 'good');
        st.res.push({ ms: Math.round(ms), wrong: penalty / MB_WRONG }); save(); fin();
        setTimeout(intro, 1300);
      } else {
        penalty += MB_WRONG; SFX.bad();
        c.classList.add('miss', 'out'); floatTxt(arena, x, y - 10, '+5 s', 'bad');
        arena.classList.remove('shake'); void arena.offsetWidth; arena.classList.add('shake');
        const b = bodies.find(b => b.el === c); if (b) setTimeout(() => { b.gone = true; c.style.display = 'none'; }, 450);
      }
    };
    function escape() {
      cancelAnimationFrame(raf);
      const c = $(`.mc[data-c="${CSS.escape(rd.target)}"]`, cardsEl); if (c) { c.classList.add('hit', 'esc'); c.insertAdjacentHTML('beforeend', `<span class="mc-stamp">${L({ en: 'GOT AWAY', fr: 'ÉCHAPPÉ', ar: 'هرب' })}</span>`); }
      bodies.forEach(b => b.el !== c && b.el.classList.add('fade'));
      SFX.bad(); st.res.push({ ms: MB_ESC, esc: true, wrong: penalty / MB_WRONG }); save(); fin();
      setTimeout(intro, 1800);
    }
  }
  function fin() {
    if (st.res.length < MB_N) return;
    if (day === TODAY) LS.set('matloub:' + TODAY, true);
    const s = Math.round(total() / 1000); const b = LS.get('matloub:best', null);
    if (b == null || s < b) LS.set('matloub:best', s);
  }
  function end() {
    poster.innerHTML = ''; cardsEl.innerHTML = ''; over.hidden = true; $('.mb', body).classList.add('done');
    const tot = total(), s = Math.round(tot / 1000);
    const em = st.res.map(x => x.esc ? '🟥' : x.ms < 6000 ? '🟩' : x.ms < 15000 ? '🟨' : '🟧').join('');
    const sh = shareBtn(() => `🕵️ Matloub #${day} · ${sec1(tot)} s\n${em}\n${link('matloub-' + day)}`);
    SFX.win();
    after.innerHTML = `<div class="result win ax-pop"><p class="rt">${L({ en: 'Total time', fr: 'Temps total', ar: 'الوقت الإجمالي' })}</p><h2 dir="ltr">${sec1(tot)} s</h2>
      <ol class="mb-sum">${R.map((rd, i) => { const x = st.res[i]; return `<li class="${x.esc ? 'esc' : ''}"><span>${esc(L(MB_TXT[rd.kind].t))}</span><b dir="ltr">${x.esc ? '60 s' : sec1(x.ms) + ' s'}${x.wrong && !x.esc ? ` <small>(+${x.wrong * 5} s)</small>` : ''}</b></li>`; }).join('')}</ol>
      <div class="gstats" hidden></div>${cdHTML(day)}</div><div class="actions">${sh.html}</div>`;
    sh.bind(after); addMadeBy(after);
    statBlock($('.gstats', after), 'matloub', day, Math.min(600, s), 'low');
    countdown($('.cd', after)); todayLink(after, 'matloub');
  }
  intro();
}

/* =====================================================================
   ZMAN زمان — when is this Tunisia from? (3 snapshots a day, year range)
   ===================================================================== */
const ZMAN = window.ZMAN || [];
const ZH = [{ en: 'Who rules', fr: 'Qui gouverne', ar: 'من يحكم' }, { en: 'The wider world', fr: 'Le contexte', ar: 'السياق' }, { en: 'That year', fr: 'Cette année-là', ar: 'في تلك السنة' }];
const ZMIN = -900, ZMAX = 2026;
// piecewise scale: equal-width bands between these years (more room for recent centuries)
const ZK = [-900, -500, -146, 1, 439, 670, 909, 1229, 1574, 1705, 1881, 1956, 2026];
const y2p = y => { y = Math.max(ZMIN, Math.min(ZMAX, y)); for (let i = 0; i < ZK.length - 1; i++) if (y <= ZK[i + 1]) return (i + (y - ZK[i]) / (ZK[i + 1] - ZK[i])) / (ZK.length - 1); return 1; };
const p2y = p => { p = Math.max(0, Math.min(1, p)); const f = p * (ZK.length - 1), i = Math.min(ZK.length - 2, Math.floor(f)); return Math.round(ZK[i] + (f - i) * (ZK[i + 1] - ZK[i])); };
const ERAS = [
  { a: -900, b: -146, c: '#c98a4b', t: { en: 'Carthage', fr: 'Carthage', ar: 'قرطاج' } },
  { a: -146, b: 439, c: '#b5543c', t: { en: 'Rome', fr: 'Rome', ar: 'روما' } },
  { a: 439, b: 533, c: '#7c6aa6', t: { en: 'Vandals', fr: 'Vandales', ar: 'الوندال' } },
  { a: 533, b: 670, c: '#4f7fb0', t: { en: 'Byzantium', fr: 'Byzance', ar: 'بيزنطة' } },
  { a: 670, b: 800, c: '#3f9b7a', t: { en: 'Umayyads/Abbasids', fr: 'Omeyyades/Abbassides', ar: 'الأمويون/العباسيون' } },
  { a: 800, b: 909, c: '#2e8b57', t: { en: 'Aghlabids', fr: 'Aghlabides', ar: 'الأغالبة' } },
  { a: 909, b: 973, c: '#4caf50', t: { en: 'Fatimids', fr: 'Fatimides', ar: 'الفاطميون' } },
  { a: 973, b: 1160, c: '#8bc34a', t: { en: 'Zirids', fr: 'Zirides', ar: 'الزيريون' } },
  { a: 1160, b: 1229, c: '#cddc39', t: { en: 'Almohads', fr: 'Almohades', ar: 'الموحدون' } },
  { a: 1229, b: 1574, c: '#f5b400', t: { en: 'Hafsids', fr: 'Hafsides', ar: 'الحفصيون' } },
  { a: 1574, b: 1705, c: '#e57d36', t: { en: 'Ottoman pashas & deys', fr: 'Pachas et deys ottomans', ar: 'الباشوات والدايات' } },
  { a: 1705, b: 1881, c: '#d4553a', t: { en: 'Husainid beys', fr: 'Beys husseinites', ar: 'البايات الحسينيون' } },
  { a: 1881, b: 1956, c: '#5c6b80', t: { en: 'French protectorate', fr: 'Protectorat français', ar: 'الحماية الفرنسية' } },
  { a: 1956, b: 2026, c: '#e0303a', t: { en: 'Independent Tunisia', fr: 'Tunisie indépendante', ar: 'تونس المستقلة' } }
];
const eraOf = y => ERAS.find(e => y >= e.a && y < e.b) || ERAS[ERAS.length - 1];
// points: 100 for an exact year, fewer as the range widens; 0 if the year is outside
const zPoints = (lo, hi, y, hints) => (y < lo || y > hi) ? 0 : Math.round(100 * Math.exp(-(hi - lo) / 140) * [1, 0.8, 0.6][hints]);
// lon/lat → map coordinates (least squares on the governorates' centres, good to ~2 px)
const PROJ = (() => { let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxl = 0, syl = 0; GOVS.forEach(g => { n++; sx += g.lon; sy += g.lat; sxx += g.lon * g.lon; syy += g.lat * g.lat; sxl += g.lon * g.lx; syl += g.lat * g.ly; });
  const mx = sx / n, my = sy / n, mlx = GOVS.reduce((s, g) => s + g.lx, 0) / n, mly = GOVS.reduce((s, g) => s + g.ly, 0) / n;
  const ax = (sxl - n * mx * mlx) / (sxx - n * mx * mx), ay = (syl - n * my * mly) / (syy - n * my * my);
  return (lon, lat) => [mlx + ax * (lon - mx), mly + ay * (lat - my)]; })();
function zMap(snap, reveal) {
  const pins = (snap.pins || []).map(p => { const [x, y] = PROJ(p.lon, p.lat); return `<g class="zp ${p.cap ? 'cap' : ''}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="${p.cap ? 7 : 5}"/>${p.cap ? '<path d="M0-4 1.2-1.2 4-1.2 1.8.6 2.6 3.6 0 1.8-2.6 3.6-1.8.6-4-1.2-1.2-1.2Z"/>' : ''}<text x="10" y="4">${esc(L(p.n))}</text></g>`; }).join('');
  return `<svg class="zmap" viewBox="-30 -10 420 760" role="img" aria-label="Map"><defs><filter id="zrough"><feTurbulence baseFrequency=".04" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs>
    <rect class="zsea" x="-30" y="-10" width="420" height="760"/><path class="zland" filter="url(#zrough)" d="${H.TN.country}"/>${reveal ? '' : ''}<g>${pins}</g></svg>`;
}
function zmanSnaps(day) {
  const ids = ZMAN.map((_, i) => i); const cyc = Math.floor((day - 1) * 3 / ids.length);
  const order = shuffle(ids, rng('zman:' + cyc)); const start = ((day - 1) * 3) % ids.length;
  return [0, 1, 2].map(k => ZMAN[order[(start + k) % ids.length]]);
}
function zman(day) {
  day = Math.min(Math.max(1, +day || TODAY), TODAY);
  const key = 'zman:' + day, S = zmanSnaps(day);
  let st = LS.get(key + ':state', null);
  if (!st || !Array.isArray(st.res)) st = { res: [] };
  const body = shell('zman', 'Zman', 'زمان', L({ en: 'Three snapshots of Tunisia a day. Set a range of years: the narrower it is, the more points, as long as it contains the right year.', fr: 'Trois instantanés de la Tunisie par jour. Choisis une fourchette d\'années : plus elle est étroite, plus tu marques, à condition qu\'elle contienne la bonne année.', ar: 'ثلاث لقطات من تاريخ تونس كل يوم. اختر مجالاً من السنوات: كلما ضاق زادت نقاطك، بشرط أن يحتوي السنة الصحيحة.' }), `
    ${dayPicker('zman', day, TODAY)}
    <div class="zm"><div class="zm-hud"><div class="zm-dots"></div><div class="zm-score"><b>0</b><span>/ 300</span></div>${muteBtn()}</div>
      <div class="zm-stage"><div class="zm-mapw"></div><div class="zm-side"><h3 class="zm-q">${L({ en: 'When is this Tunisia from?', fr: 'De quand date cette Tunisie ?', ar: 'من أيّ زمن هذه تونس؟' })}</h3><ol class="zm-clues"></ol><div class="zm-res"></div></div></div>
      <div class="zm-ctl"></div></div><div class="after"></div>`);
  bindMute(body);
  const mapw = $('.zm-mapw', body), clues = $('.zm-clues', body), ctl = $('.zm-ctl', body), res = $('.zm-res', body), after = $('.after', body);
  const save = () => LS.set(key + ':state', st);
  const score = () => st.res.reduce((s, x) => s + x.pts, 0);
  let lo = -146, hi = 1956, hints = 0, phase = 'guess';
  function hud() {
    $('.zm-dots', body).innerHTML = S.map((_, i) => `<i class="${st.res[i] ? (st.res[i].pts >= 50 ? 'fast' : st.res[i].pts > 0 ? 'ok' : 'esc') : i === st.res.length ? 'cur' : ''}"></i>`).join('');
    $('.zm-score b', body).textContent = score();
  }
  function round() {
    hud();
    if (st.res.length >= S.length) return end();
    const s = S[st.res.length]; lo = -146; hi = 1956; hints = 0; phase = 'guess';
    mapw.innerHTML = zMap(s, false); res.innerHTML = '';
    drawClues(s); drawCtl(s);
  }
  function drawClues(s, reveal) {
    clues.innerHTML = s.c.map((c, i) => i <= hints || reveal ? `<li class="${i <= hints ? 'on' : 'rv'}"><b>${esc(L(ZH[i]))}</b><span>${esc(L(c))}</span></li>` : `<li class="lock"><button class="btn ghost sm" data-hint ${i !== hints + 1 ? 'disabled' : ''}>🔒 ${L({ en: 'Reveal a clue', fr: 'Révéler un indice', ar: 'اكشف تلميحاً' })} <small>−${i === 1 ? 20 : 40}%</small></button></li>`).join('');
    $$('[data-hint]', clues).forEach(b => b.onclick = () => { hints++; SFX.tick(); drawClues(s); });
  }
  function drawCtl(s, reveal) {
    const bands = ERAS.map(e => `<i style="left:${(y2p(e.a) * 100).toFixed(2)}%;width:${((y2p(e.b) - y2p(e.a)) * 100).toFixed(2)}%;background:${e.c}" title="${esc(L(e.t))}"></i>`).join('');
    const ticks = [-814, -146, 439, 670, 909, 1229, 1574, 1881, 1956].map(y => `<span style="left:${(y2p(y) * 100).toFixed(2)}%">${y < 0 ? -y + (lang() === 'ar' ? ' ق.م' : ' av.') : y}</span>`).join('');
    ctl.innerHTML = `<div class="zr-read"><b dir="ltr" class="zr-v"></b><span class="zr-w"></span><span class="zr-pts"></span></div>
      <div class="zr"><div class="zr-bands">${bands}</div><div class="zr-sel"></div>${reveal != null ? `<div class="zr-true" style="left:${(y2p(reveal) * 100).toFixed(2)}%"><b>${esc(yearTxt(reveal))}</b></div>` : ''}<button class="zr-h a" aria-label="from"></button><button class="zr-h b" aria-label="to"></button></div>
      <div class="zr-ticks">${ticks}</div><div class="zr-era"></div>
      <div class="zr-fine"><button class="btn ghost sm" data-n="a,-10">◀</button><span>${L({ en: 'from', fr: 'de', ar: 'من' })}</span><button class="btn ghost sm" data-n="a,10">▶</button><span class="sp"></span><button class="btn ghost sm" data-n="b,-10">◀</button><span>${L({ en: 'to', fr: 'à', ar: 'إلى' })}</span><button class="btn ghost sm" data-n="b,10">▶</button></div>
      <div class="actions">${reveal != null ? `<button class="btn gold big" data-next>${st.res.length >= S.length ? L({ en: 'See my score', fr: 'Voir mon score', ar: 'شاهد نتيجتي' }) : L({ en: 'Next snapshot', fr: 'Instantané suivant', ar: 'اللقطة التالية' })} ▶</button>` : `<button class="btn gold big" data-guess>${t('guess')}</button>`}</div>`;
    const bar = $('.zr', ctl), ha = $('.zr-h.a', ctl), hb = $('.zr-h.b', ctl), sel = $('.zr-sel', ctl);
    const paint = () => {
      const pa = y2p(lo), pb = y2p(hi), rtl = getComputedStyle(bar).direction === 'rtl';
      const side = rtl ? 'right' : 'left';
      ha.style.cssText = `${side}:${pa * 100}%`; hb.style.cssText = `${side}:${pb * 100}%`; sel.style.cssText = `${side}:${pa * 100}%;width:${(pb - pa) * 100}%`;
      $('.zr-v', ctl).textContent = `${yearTxt(lo)} – ${yearTxt(hi)}`;
      $('.zr-w', ctl).textContent = `${hi - lo} ${L({ en: 'years', fr: 'ans', ar: 'سنة' })}`;
      if (reveal == null) { const best = Math.round(100 * Math.exp(-(hi - lo) / 140) * [1, .8, .6][hints]); $('.zr-pts', ctl).textContent = `${L({ en: 'up to', fr: 'jusqu\'à', ar: 'حتى' })} ${best} pts`; }
      const e1 = eraOf(lo), e2 = eraOf(hi); $('.zr-era', ctl).textContent = e1 === e2 ? L(e1.t) : `${L(e1.t)} → ${L(e2.t)}`;
    };
    paint();
    if (reveal != null) { ha.disabled = hb.disabled = true; $('[data-next]', ctl).onclick = () => { SFX.tick(); round(); }; $$('[data-n]', ctl).forEach(b => b.disabled = true); return; }
    let drag = null;
    const at = e => { const r = bar.getBoundingClientRect(); let p = (e.clientX - r.left) / r.width; if (getComputedStyle(bar).direction === 'rtl') p = 1 - p; return p2y(p); };
    const move = e => { if (!drag) return; const y = at(e); if (drag === 'a') lo = Math.min(y, hi); else hi = Math.max(y, lo); paint(); };
    const down = (w, e) => { drag = w; e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) { } };
    ha.onpointerdown = e => down('a', e); hb.onpointerdown = e => down('b', e);
    bar.onpointerdown = e => { if (e.target.classList.contains('zr-h')) return; const y = at(e); drag = Math.abs(y - lo) < Math.abs(y - hi) ? 'a' : 'b'; move(e); };
    window.onpointermove = move; window.onpointerup = () => { drag = null; };
    $$('[data-n]', ctl).forEach(b => b.onclick = () => { const [w, d] = b.dataset.n.split(','); if (w === 'a') lo = Math.max(ZMIN, Math.min(hi, lo + +d)); else hi = Math.min(ZMAX, Math.max(lo, hi + +d)); SFX.tick(); paint(); });
    $('[data-guess]', ctl).onclick = () => guess(s);
  }
  function guess(s) {
    const pts = zPoints(lo, hi, s.y, hints);
    st.res.push({ lo, hi, y: s.y, pts, hints }); save(); fin();
    if (pts > 0) { SFX.good(); const b = $('.zm-score', body).getBoundingClientRect(), a = body.getBoundingClientRect(); burst(body, b.left - a.left + 20, b.top - a.top + 10); } else SFX.bad();
    hud(); drawClues(s, true); drawCtl(s, s.y);
    mapw.innerHTML = zMap(s, true);
    const e = eraOf(s.y);
    res.innerHTML = `<div class="zm-rv ${pts ? 'good' : 'bad'} ax-pop"><p class="zm-pts">${pts ? `+${pts}` : '0'} <small>pts</small></p><p class="zm-y">${L({ en: 'This Tunisia is from', fr: 'Cette Tunisie date de', ar: 'تونس هذه من سنة' })} <b dir="ltr">${esc(yearTxt(s.y))}</b></p><p class="zm-era" style="--c:${e.c}">${esc(L(e.t))}</p><p class="zm-ev">${esc(L(s.ev))}</p></div>`;
    res.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function fin() {
    if (st.res.length < S.length) return;
    if (day === TODAY) LS.set('zman:' + TODAY, true);
    const b = LS.get('zman:best', 0); if (score() > b) LS.set('zman:best', score());
  }
  function end() {
    mapw.innerHTML = ''; clues.innerHTML = ''; ctl.innerHTML = ''; res.innerHTML = ''; $('.zm-stage', body).hidden = true; $('.zm-q', body);
    const sc = score(); SFX.win();
    const em = st.res.map(x => x.pts >= 70 ? '🟩' : x.pts >= 30 ? '🟨' : x.pts > 0 ? '🟧' : '🟥').join('');
    const sh = shareBtn(() => `⏳ Zman #${day} · ${sc}/300\n${em}\n${link('zman-' + day)}`);
    after.innerHTML = `<div class="result win ax-pop"><p class="rt">${t('score')}</p><h2>${sc} / 300</h2>
      <ol class="mb-sum">${S.map((s, i) => { const x = st.res[i]; return `<li class="${x.pts ? '' : 'esc'}"><span>${esc(yearTxt(s.y))} · ${esc(L(s.ev))}</span><b dir="ltr">${x.pts} pts</b></li>`; }).join('')}</ol>
      <div class="gstats" hidden></div>${cdHTML(day)}</div><div class="actions">${sh.html}</div>`;
    sh.bind(after); addMadeBy(after);
    statBlock($('.gstats', after), 'zman', day, sc, 'high');
    countdown($('.cd', after)); todayLink(after, 'zman');
  }
  round();
}


/* =====================================================================
   GHOUSS غوص — the Krillion / TopBinz dive: rare answers sink you deeper
   ===================================================================== */
const GH_SEC = 25, M_PX = 2.2;
const TIERS = [
  { min: 0, e: '🐟', c: '#8ecae6', t: { en: 'Sardine', fr: 'Sardine', ar: 'سردينة' }, s: { en: 'Everyone said it. You swim with the shoal.', fr: 'Tout le monde l\'a dit. Tu nages avec le banc.', ar: 'الجميع قالها. تسبح مع السرب.' } },
  { min: 25, e: '🐠', c: '#9fd8cb', t: { en: 'Sea bream', fr: 'Dorade', ar: 'وراطة' }, s: { en: 'A solid answer, a little off the beaten track.', fr: 'Une réponse solide, un peu à l\'écart du banc.', ar: 'إجابة جيدة، بعيدة قليلاً عن السرب.' } },
  { min: 45, e: '🐙', c: '#b9b2ea', t: { en: 'Octopus', fr: 'Poulpe', ar: 'قرنيط' }, s: { en: 'Few divers go this deep.', fr: 'Peu de plongeurs descendent jusqu\'ici.', ar: 'قليلون يغوصون إلى هنا.' } },
  { min: 65, e: '🐬', c: '#f6e3a1', t: { en: 'Dolphin', fr: 'Dauphin', ar: 'دلفين' }, s: { en: 'Rare! Only a handful thought of it.', fr: 'Rare ! Seule une poignée y a pensé.', ar: 'نادرة! قلّة فقط فكّروا فيها.' } },
  { min: 85, e: '🦭', c: '#f5b400', t: { en: 'Monk seal', fr: 'Phoque moine', ar: 'فقمة الراهب' }, s: { en: 'Legendary. Nobody dives this deep.', fr: 'Légendaire. Personne ne plonge aussi profond.', ar: 'أسطورية. لا أحد يغوص بهذا العمق.' } }
];
const tierOf = d => TIERS.slice().reverse().find(x => d >= x.min) || TIERS[0];
const GH_MARKS = [
  { m: 30, t: { en: 'sunlight starts to fade', fr: 'la lumière commence à baisser', ar: 'الضوء يبدأ في الخفوت' } },
  { m: 120, t: { en: 'posidonia meadows end here', fr: 'fin des herbiers de posidonie', ar: 'نهاية مروج البوسيدونيا' } },
  { m: 200, t: { en: 'twilight zone', fr: 'zone crépusculaire', ar: 'منطقة الشفق' } },
  { m: 400, t: { en: 'only lanternfish now', fr: 'il ne reste que les poissons-lanternes', ar: 'لم يبقَ إلا السمك الفانوسي' } },
  { m: 600, t: { en: 'the abyss', fr: 'les abysses', ar: 'الأعماق السحيقة' } }
];
function ghouss2(day) {
  const { ghoussPrompts, ghMatch, GHB, ghName, ghAnswer, depthFrom } = H.gh;
  day = Math.min(Math.max(1, +day || TODAY), TODAY);
  const key = 'ghouss2:' + day, P = ghoussPrompts(day), sig = P.map(p => p.k).join('|');
  let st = LS.get(key + ':state', null);
  if (!st || st.sig !== sig) st = { sig, ans: [] };
  const save = () => LS.set(key + ':state', st);
  const total = () => st.ans.reduce((s, a) => s + (a ? a.depth : 0), 0);
  const fish = Array.from({ length: 16 }, (_, i) => `<i class="gf" style="--y:${40 + (i * 97) % 1500}px;--d:${14 + (i * 7) % 18}s;--s:${.6 + (i % 4) * .25};--dl:-${(i * 3) % 20}s">${['🐟', '🐠', '🐡', '🦐', '🪼'][i % 5]}</i>`).join('');
  const ruler = Array.from({ length: 8 }, (_, i) => `<span style="top:${i * 100 * M_PX}px">${i * 100} m</span>`).join('') + GH_MARKS.map(x => `<em style="top:${x.m * M_PX}px">— ${esc(L(x.t))}</em>`).join('');
  const body = shell('ghouss', 'Ghouss', 'غوص', L({ en: 'Seven prompts a day, 25 seconds each. Common answers barely get you wet; rare ones sink you deep. Depth is measured against what real players answer.', fr: 'Sept questions par jour, 25 secondes chacune. Les réponses courantes te mouillent à peine, les rares te font couler profond. La profondeur se mesure aux réponses des vrais joueurs.', ar: 'سبعة أسئلة كل يوم، 25 ثانية لكل منها. الإجابات الشائعة بالكاد تبلّلك، والنادرة تُغرقك عميقاً. العمق يُقاس بإجابات اللاعبين الحقيقيين.' }), `
    ${dayPicker('ghouss', day, TODAY)}
    <div class="gh"><div class="gh-cam"><div class="gh-world">
        <div class="gh-sky"><i class="gh-sun"></i><svg class="gh-boat" viewBox="0 0 120 70" aria-hidden="true"><path d="M58 4 L58 46 M58 6 L92 40 L58 40Z" class="gb-sail"/><path d="M8 46 H112 L100 62 H22Z" class="gb-hull"/><path d="M14 51 H106" class="gb-stripe"/><circle cx="30" cy="54" r="3" class="gb-eye"/></svg></div>
        <div class="gh-sea"><div class="gh-rays"></div>${fish}<div class="gh-rule">${ruler}</div><div class="gh-line"></div><div class="gh-diver"><span>🤿</span><i class="gh-bub"></i></div></div>
      </div></div>
      <div class="gh-top"><div class="gh-pill"><span>${L({ en: 'Depth', fr: 'Profondeur', ar: 'العمق' })}</span><b class="gh-m" dir="ltr">0 m</b></div><div class="gh-dots"></div><div class="gh-pill r"><span>${L({ en: 'Prompt', fr: 'Question', ar: 'سؤال' })}</span><b class="gh-n" dir="ltr">1/7</b></div>${muteBtn()}</div>
      <div class="gh-card"></div>
      <div class="gh-bar"></div>
    </div><div class="after"></div>`);
  bindMute(body);
  const root = $('.gh', body), world = $('.gh-world', body), cam = $('.gh-cam', body), card = $('.gh-card', body), bar = $('.gh-bar', body), after = $('.after', body), diver = $('.gh-diver', body);
  let timer = 0, busy = false;
  const depthPx = m => 150 + m * M_PX;
  function setDepth(m, animate) {
    diver.style.transition = animate ? 'top 1.6s cubic-bezier(.3,.7,.3,1)' : 'none';
    world.style.transition = animate ? 'transform 1.6s cubic-bezier(.3,.7,.3,1)' : 'none';
    diver.style.top = depthPx(m) + 'px';
    const view = cam.clientHeight || 520; const y = Math.max(0, depthPx(m) - view * 0.45);
    world.style.transform = `translateY(${-y}px)`;
    $('.gh-line', body).style.height = (depthPx(m) - 130) + 'px';
    $('.gh-line', body).style.transition = diver.style.transition.replace('top', 'height');
    const shade = Math.min(1, m / 650); root.style.setProperty('--dark', shade.toFixed(3));
    countUp($('.gh-m', body), m, animate ? 1500 : 0);
  }
  function countUp(el, to, ms) {
    const from = +(el.dataset.v || 0); el.dataset.v = to; if (!ms) { el.textContent = to + ' m'; return; }
    const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / ms); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))) + ' m'; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
  }
  function dots() { $('.gh-dots', body).innerHTML = P.map((_, i) => { const a = st.ans[i]; return `<i class="${i < st.ans.length ? (a ? 't' + TIERS.indexOf(tierOf(a.depth)) : 'miss') : i === st.ans.length ? 'cur' : ''}"></i>`; }).join(''); $('.gh-n', body).textContent = Math.min(st.ans.length + 1, P.length) + '/' + P.length; }
  function ask() {
    clearInterval(timer); busy = false; dots();
    if (st.ans.length >= P.length) return end();
    const i = st.ans.length, p = P[i];
    card.className = 'gh-card q ax-pop';
    card.innerHTML = `<p class="gq-n">${L({ en: 'Prompt', fr: 'Question', ar: 'سؤال' })} ${i + 1} / ${P.length}${p.isNew ? ` <span class="chip new">${t('newT')}</span>` : ''}</p><h2>${esc(p.txt)}</h2><p class="gq-h">▼ ${L({ en: 'rarer answers sink deeper', fr: 'les réponses rares coulent plus profond', ar: 'الإجابات النادرة تغوص أعمق' })} ▼</p>`;
    bar.innerHTML = `<form class="gh-form" autocomplete="off"><div class="gh-ring" style="--p:1"><b>${GH_SEC}</b></div><input type="text" placeholder="${esc(L({ en: 'Type one answer…', fr: 'Tape une réponse…', ar: 'اكتب إجابة واحدة…' }))}" aria-label="answer"><button class="btn gold" type="submit">${L({ en: 'Dive', fr: 'Plonger', ar: 'غُص' })} ▼</button><button class="btn ghost sm" type="button" data-skip>${L({ en: 'Skip', fr: 'Passer', ar: 'تخطَّ' })}</button></form><div class="gh-dym" hidden></div>`;
    const f = $('form', bar), inp = $('input', bar), dym = $('.gh-dym', bar), ring = $('.gh-ring', bar);
    setTimeout(() => inp.focus({ preventScroll: true }), 50);
    const t0 = Date.now();
    timer = setInterval(() => {
      const left = Math.max(0, GH_SEC - (Date.now() - t0) / 1000);
      ring.style.setProperty('--p', (left / GH_SEC).toFixed(3)); $('b', ring).textContent = Math.ceil(left);
      ring.classList.toggle('low', left < 6); if (left < 6 && left > 0 && Math.abs(left - Math.round(left)) < .06) SFX.tick();
      if (left <= 0) { clearInterval(timer); miss(true); }
    }, 100);
    const shake = () => { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); SFX.bad(); };
    const suggest = (ids, msg) => { dym.hidden = false; dym.innerHTML = `${msg ? `<span>${esc(msg)}</span> ` : ''}${ids.length ? `${L({ en: 'Did you mean', fr: 'Tu voulais dire', ar: 'هل تقصد' })} ${ids.map(id => `<button type="button" class="sug" data-sug="${id}">${esc(ghName(GHB[id]))}</button>`).join(' ')} ?` : ''}`; $$('[data-sug]', dym).forEach(b => b.onclick = () => accept(b.dataset.sug)); };
    f.onsubmit = e => {
      e.preventDefault(); if (busy || !inp.value.trim()) return;
      const m = ghMatch(inp.value);
      if (!m.ids.length) { shake(); return suggest([], L({ en: 'Not in our list. Check the spelling or try another answer.', fr: 'Pas dans notre liste. Vérifie l\'orthographe ou essaie autre chose.', ar: 'غير موجود في قائمتنا. تحقّق من الكتابة أو جرّب إجابة أخرى.' })); }
      const valid = m.ids.filter(id => p.valid.includes(id));
      if (m.sure && valid.length) return accept(valid[0]);
      if (!m.sure) { shake(); return suggest((valid.length ? valid : m.ids).slice(0, 3), ''); }
      shake(); suggest([], L({ en: `“${ghName(GHB[m.ids[0]])}” doesn't fit this prompt.`, fr: `« ${ghName(GHB[m.ids[0]])} » ne correspond pas à cette question.`, ar: `«${ghName(GHB[m.ids[0]])}» لا يناسب هذا السؤال.` }));
    };
    $('[data-skip]', bar).onclick = () => miss(false);
    async function accept(id) {
      if (busy) return; if (!p.valid.includes(id)) { shake(); return; }
      busy = true; clearInterval(timer); inp.disabled = true; SFX.splash();
      const crowd = await ghAnswer(day, i, id);
      const { depth, share } = depthFrom(GHB[id], crowd);
      st.ans.push({ id, depth, share }); save(); fin();
      reveal(st.ans[i]);
    }
  }
  function miss(timeUp) {
    if (busy) return; busy = true; clearInterval(timer);
    st.ans.push(null); save(); fin(); SFX.bad();
    bar.innerHTML = '';
    card.className = 'gh-card rv miss ax-pop';
    card.innerHTML = `<div class="gr-e">🫧</div><h3>${timeUp ? L({ en: 'Out of air!', fr: 'Plus d\'air !', ar: 'نفد الهواء!' }) : L({ en: 'Skipped', fr: 'Passé', ar: 'تخطّيت' })}</h3><p class="gr-d">+0 m</p><button class="btn gold" data-next>${L({ en: 'Descend', fr: 'Descendre', ar: 'انزل' })} ▼</button>`;
    $('[data-next]', card).onclick = ask; dots();
  }
  function reveal(a) {
    const tr = tierOf(a.depth), k = TIERS.indexOf(tr);
    bar.innerHTML = ''; card.className = 'gh-card hide'; dots();
    setDepth(total(), true);
    for (let b = 0; b < 6; b++) setTimeout(() => SFX.bubble(b % 3), b * 120);
    setTimeout(() => {
      SFX.deep(k);
      card.className = `gh-card rv t${k} ax-pop`; card.style.setProperty('--tc', tr.c);
      card.innerHTML = `<div class="gr-e">${tr.e}</div><h3>${esc(L(tr.t))}</h3><p class="gr-a">“${esc(ghName(GHB[a.id]))}”</p><p class="gr-d">+${a.depth} m${a.share != null ? ` · ${Math.round(a.share * 100)} % ${L({ en: 'of divers said it', fr: 'des plongeurs l\'ont dit', ar: 'من الغوّاصين قالوها' })}` : ''}</p><p class="gr-s">${esc(L(tr.s))}</p><button class="btn gold" data-next>${st.ans.length >= P.length ? L({ en: 'Surface', fr: 'Remonter', ar: 'اصعد' }) : L({ en: 'Descend', fr: 'Descendre', ar: 'انزل' })} ▼</button>`;
      if (k >= 3) { const r = card.getBoundingClientRect(), b = root.getBoundingClientRect(); burst(root, r.left - b.left + r.width / 2, r.top - b.top + 40, ['#f5b400', '#8ecae6', '#fff', '#9fd8cb'], 30); }
      $('[data-next]', card).onclick = () => { SFX.tick(); ask(); };
    }, 1500);
  }
  function fin() {
    if (st.ans.length < P.length) return;
    if (day === TODAY) LS.set('ghouss:' + TODAY, true);
    if (total() > LS.get('ghouss:best', 0)) LS.set('ghouss:best', total());
  }
  function end() {
    clearInterval(timer); bar.innerHTML = ''; card.className = 'gh-card hide'; card.innerHTML = '';
    const tot = total(); dots(); SFX.win();
    const em = st.ans.map(a => a ? tierOf(a.depth).e : '🫧').join('');
    const best = st.ans.reduce((b, a) => a && (!b || a.depth > b.depth) ? a : b, null);
    const sh = shareBtn(() => `🤿 Ghouss #${day} · ${tot} m\n${em}\n${link('ghouss-' + day)}`);
    after.innerHTML = `<div class="result win ax-pop"><p class="rt">${t('depth')}</p><h2 dir="ltr">${tot} m</h2><p class="gh-em">${em}</p>
      ${best ? `<p class="muted">${L({ en: 'Deepest answer', fr: 'Réponse la plus profonde', ar: 'أعمق إجابة' })} : <b>${esc(ghName(GHB[best.id]))}</b> (${best.depth} m)</p>` : ''}
      <ol class="mb-sum">${P.map((p, i) => { const a = st.ans[i]; return `<li class="${a ? '' : 'esc'}"><span>${esc(p.txt)}</span><b>${a ? `${tierOf(a.depth).e} ${esc(ghName(GHB[a.id]))} · ${a.depth} m` : '🫧 0 m'}</b></li>`; }).join('')}</ol>
      <div class="gstats" hidden></div>${cdHTML(day)}</div>
      <details class="deep"><summary>${L({ en: 'Rare answers you could have given', fr: 'Des réponses rares possibles', ar: 'إجابات نادرة كان يمكنك قولها' })}</summary><ul>${P.map(p => { const rare = p.valid.map(id => GHB[id]).filter(x => x.t === 3).slice(0, 3); return `<li><span>${esc(p.txt)}</span><b>${esc((rare.length ? rare : p.valid.slice(-2).map(id => GHB[id])).map(ghName).join(', '))}</b></li>`; }).join('')}</ul></details>
      <div class="actions">${sh.html}</div>`;
    sh.bind(after); addMadeBy(after);
    statBlock($('.gstats', after), 'ghouss', day, Math.min(800, tot), 'high');
    countdown($('.cd', after)); todayLink(after, 'ghouss');
  }
  setDepth(total(), false);
  ask();
}

H.register({ matloub, zman, ghouss: ghouss2, SFX, burst, floatTxt, muteBtn, bindMute });
};
