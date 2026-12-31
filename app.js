(() => {
'use strict';
const $ = s => document.querySelector(s);
const pages = [...document.querySelectorAll('#pages > .pg')];
const book = $('#book'), LOCK = 28, TOC = 1;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ميعاد فتح صفحة 2027، بتوقيت جهازها. للمعاينة قبل الميعاد: ضيف ?open لآخر اللينك */
const UNLOCK = new Date(2027, 0, 1, 0, 0, 0);
const preview = new URLSearchParams(location.search).has('open');
let locked = !preview && Date.now() < UNLOCK;

/* ---------- محتوى متكرر ---------- */
const toc = [[2,'كلمة رئيس التحرير'],[3,'يوم ما اتقدمتلك'],[7,'تحقيق: لماذا يضحك هذا الرجل؟'],[9,'موسم النبيتي'],[13,'موضوع الغلاف: يوم النيل'],[15,'Menerva من جوه'],[17,'وصفة العدد: الدنيا كلها'],[20,'صفحة من غير كهربا'],[24,'تسالي وحظك في 2027'],[28,'صفحة مقفولة لحد نص الليل']];
$('#toc').innerHTML = toc.map(([p,t]) => `<li><button data-go="${p}"><b>${p}</b><span>${t}</span></button></li>`).join('');
$('#faces').innerHTML = [1,6,7,13,14,15,23,24,26,29,31,40].map((n,i) => `<div><img data-src="f${String(n).padStart(2,'0')}" alt="ضحكة رقم ${i+1}"><span>${i+1}</span></div>`).join('');

/* ---------- الكتاب ---------- */
let two, leaves = [], t = 0, W = 480;
const lastT = () => two ? pages.length / 2 : pages.length - 1;
const maxT = () => locked ? (two ? LOCK / 2 : LOCK) : lastT();
const tOf = p => two ? Math.ceil(p / 2) : p;
const pageOf = () => two ? Math.min(t * 2, pages.length - 1) : t;

function layout() {
  const w = innerWidth, h = innerHeight - 56, wasTwo = two, keep = leaves.length ? pageOf() : startPage();
  two = w > h * 1.05 && w >= 700;
  W = Math.min((h - (two ? 36 : 14)) / 1.5, two ? (w - 40) / 2 : w - 16);
  document.documentElement.style.fontSize = W / 48 + 'px';
  if (wasTwo !== two) build(keep);
  place();
  deskPetals();
}
function startPage() {
  /* لو عملت refresh ترجع لنفس الصفحة. اللينك نفسه بيفضل نضيف وبيبدأ من الأول */
  let saved = null; try { saved = sessionStorage.getItem('page'); } catch (e) {}
  const p = parseInt(location.hash.slice(1) || saved, 10);
  return p >= 0 && p < pages.length ? p : 0;
}
function build(p) {
  book.className = 'book ' + (two ? 'two' : 'one');
  book.textContent = ''; leaves = [];
  const step = two ? 2 : 1;
  for (let i = 0; i < pages.length; i += step) {
    const el = document.createElement('div'); el.className = 'leaf';
    const faces = ['front', 'back'].map((c, k) => {
      const f = document.createElement('div'); f.className = 'face ' + c;
      if (k < step) f.append(pages[i + k]);
      const s = document.createElement('div'); s.className = 'shade'; f.append(s);
      el.append(f); return { f, s };
    });
    book.append(el);
    leaves.push({ el, faces, a: 0, anim: null });
  }
  t = Math.min(tOf(p), maxT());
  leaves.forEach((l, i) => { l.a = i < t ? 180 : 0; });
}
function draw(l, i) {
  const up = l.a < 90, sin = Math.sin(l.a * Math.PI / 180);
  l.el.style.transform = `rotateY(${l.a}deg)`;
  l.el.style.zIndex = up ? leaves.length - i : i + 1;
  l.faces[0].s.style.opacity = sin * .45;
  l.faces[1].s.style.opacity = sin * .3;
  /* بنخفي الوش اللي ورا بإيدينا، عشان Safari مابيعتمدش عليه في backface */
  l.faces[0].f.style.display = up ? '' : 'none';
  l.faces[1].f.style.display = up ? 'none' : '';
}
function place() {
  leaves.forEach((l, i) => {
    draw(l, i);
    /* الصور البعيدة بتتقفل عشان ذاكرة الموبايل ما تتمليش */
    const far = Math.abs(i - t), busy = l.anim || l.drag;
    if (far <= 3) l.el.querySelectorAll('img:not([src])').forEach(im => { im.src = `photos/${im.dataset.src}.webp`; });
    else if (far > 5 && !busy) l.el.querySelectorAll('img[src]').forEach(im => im.removeAttribute('src'));
    l.el.style.display = far <= 3 || busy ? '' : 'none';
    const top = i === t || i === t + 1 || (two && (i === t - 1 || i === t - 2));
    l.el.style.visibility = top || l.anim || l.drag ? '' : 'hidden';
    const shown = i === t || (two && i === t - 1);
    l.el.inert = !shown;
  });
  const shift = two ? (t === 0 ? W / 2 : t === leaves.length ? -W / 2 : 0) : 0;
  book.style.transform = `translateX(${shift}px)`;
  $('#prev').disabled = t === 0; $('#next').disabled = t >= lastT();
  document.body.dataset.page = pageOf();
  if (document.body.classList.contains('ready')) try { sessionStorage.setItem('page', pageOf()); } catch (e) {}
}
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
let raf = 0;
function animate(l, to, delay = 0, dur = 850) {
  if (calm) { l.a = to; l.anim = null; return; }
  l.anim = { from: l.a, to, t0: performance.now() + delay, dur: Math.max(260, dur * Math.abs(to - l.a) / 180) };
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick(now) {
  raf = 0; let busy = false, ended = false;
  leaves.forEach((l, i) => {
    if (!l.anim) return;
    const k = Math.min(1, Math.max(0, (now - l.anim.t0) / l.anim.dur));
    l.a = l.anim.from + (l.anim.to - l.anim.from) * ease(k);
    if (k === 1) { l.anim = null; ended = true; } else busy = true;
    draw(l, i);
  });
  if (ended && !busy) place();
  if (busy) raf = requestAnimationFrame(tick);
}
function goT(n) {
  const want = n; n = Math.max(0, Math.min(maxT(), n));
  if (locked && want > n) nudge();
  if (n === t) { leaves.forEach((l, i) => { const to = i < t ? 180 : 0; if (l.a !== to && !l.anim) animate(l, to); }); place(); return; }
  const dir = n > t ? 1 : -1, count = Math.abs(n - t), gap = Math.min(110, 700 / count);
  for (let k = 0; k < count; k++) { const i = dir > 0 ? t + k : t - 1 - k; animate(leaves[i], dir > 0 ? 180 : 0, k * gap, count > 1 ? 650 : 850); }
  t = n; place();
}
const goPage = p => goT(tOf(p));
function nudge() { if (!calm) $('#lock').animate([{ transform: 'none' }, { transform: 'translateX(-1rem)' }, { transform: 'translateX(1rem)' }, { transform: 'none' }], 260); }

$('#next').onclick = () => goT(t + 1);
$('#prev').onclick = () => goT(t - 1);
$('#toToc').onclick = () => goPage(TOC);
addEventListener('keydown', e => {
  if (!document.body.classList.contains('ready')) return;
  if (e.key === 'ArrowLeft') goT(t + 1); else if (e.key === 'ArrowRight') goT(t - 1);
});
book.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goPage(+b.dataset.go); });

/* السحب: المجلة عربي، فالصفحة بتتقلب من الشمال لليمين */
let drag = null, swiped = false;
/* لو السحبة بدأت من على زرار، ماتتحسبش دوسة عليه */
book.addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
book.addEventListener('pointerdown', e => {
  swiped = false;
  if (e.button || (e.target.closest('[data-nodrag]') && !$('#dark').classList.contains('lit'))) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, at: performance.now(), l: null, btn: !!e.target.closest('button') };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if (!drag.l) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
    drag.dir = dx > 0 ? 1 : -1; swiped = true;
    const i = drag.dir > 0 ? t : t - 1;
    if (i < 0 || (drag.dir > 0 && t >= maxT())) { if (locked && drag.dir > 0) nudge(); drag = null; return; }
    drag.l = leaves[i]; drag.i = i; drag.l.anim = null; drag.l.drag = true; drag.l.el.style.visibility = '';
  }
  const p = Math.max(0, Math.min(1, dx * drag.dir / (two ? W * 1.7 : W * 1.15)));
  drag.p = p; drag.l.a = drag.dir > 0 ? p * 180 : 180 - p * 180;
  draw(drag.l, drag.i);
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.l) {
    /* دوسة على طرف الصفحة بتقلبها */
    if (e.type === 'pointerup' && !d.btn && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) {
      const r = book.getBoundingClientRect(), f = (e.clientX - r.left) / r.width;
      if (f < .3 || t === 0) goT(t + 1); else if (f > .7) goT(t - 1);
    }
    return;
  }
  d.l.drag = false;
  const fast = d.p / (performance.now() - d.at) > .0006;
  if (e.type === 'pointerup' && (d.p > .33 || (fast && d.p > .05))) goT(t + d.dir);
  else { animate(d.l, d.dir > 0 ? 0 : 180); place(); }
}
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

/* ---------- الشمعة ---------- */
const dark = $('#dark');
const candleTo = e => { const r = dark.getBoundingClientRect(); dark.style.setProperty('--x', (e.clientX - r.left) / r.width * 100 + '%'); dark.style.setProperty('--y', (e.clientY - r.top) / r.height * 100 + '%'); };
dark.addEventListener('pointermove', candleTo); dark.addEventListener('pointerdown', candleTo);
if (!calm) setInterval(() => { if (!dark.classList.contains('lit')) dark.style.setProperty('--r', 11.5 + Math.random() * 1.2 + 'rem'); }, 130);
else dark.style.setProperty('--r', '12rem');
$('#light').onclick = () => { dark.classList.add('lit'); $('#light').hidden = true; $('#light').style.display = 'none'; $('#darkText').textContent = 'النور رجع. مع إنه ما كانش قاطع أصلًا طول ما إنتي هنا.'; };

/* ---------- الاختبار ---------- */
const Q = [
  ['ترابيزة النيل كان مكتوب عليها إيه بالورد؟', ['محجوز', 'Menerva', 'الحساب عليكي'], [1]],
  ['التيشيرت نجم السنة عليه رقم كام؟', ['26', '10', '100 راجل'], [0]],
  ['مقادير «الدنيا كلها» فيها كام ساندوتش؟', ['واحد، ونتخانق عليه', 'تلاتة', 'اتنين جبنة رومي'], [2]],
  ['مين أحلى بنت في الدنيا؟', ['Menerva', 'اللي على الغلاف', 'اللي بتقرا السؤال ده'], [0, 1, 2]]
];
let qi = 0;
function quiz() {
  const box = $('#quiz');
  if (qi === Q.length) {
    box.innerHTML = '<h2 style="font-size:9rem;color:var(--teal)">4 من 4</h2><p style="font-size:2.8rem">الجايزة: رئيس التحرير، مدى الحياة. لا يُرد ولا يُستبدل.</p><button class="btn" style="margin-top:2.4rem">العبي تاني</button>';
    box.querySelector('button').onclick = () => { qi = 0; quiz(); };
    return;
  }
  const [q, opts, ok] = Q[qi];
  box.innerHTML = `<p style="color:var(--muted)">سؤال ${qi + 1} من ${Q.length}</p><p style="font-size:3.2rem;line-height:1.25;font-weight:600;min-height:8.2rem">${q}</p>` + opts.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('') + '<p id="say" style="margin-top:1.6rem;font-size:2.5rem;min-height:3.4rem"></p>';
  let done = false;
  box.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (done) return;
    if (ok.includes(+b.dataset.i)) {
      done = true; b.classList.add('ok');
      $('#say').textContent = ok.length > 1 ? 'صح. كل الإجابات صح.' : 'صح!';
      setTimeout(() => { qi++; quiz(); }, 1300);
    } else { b.classList.add('no'); $('#say').textContent = 'لأ. قلّبي ورا شوية وارجعي.'; }
  });
}
quiz();

/* ---------- الأبراج ---------- */
const fates = ['رئيس التحرير بيعشقك.', 'مفاجأة: رئيس التحرير بيعشقك.', 'النجوم اتفقت: رئيس التحرير بيعشقك.', 'راجعنا الفلك تاني. برضه بيعشقك.'];
const HER_SIGN = 'الأسد'; /* برجها: هو الوحيد اللي بيشتغل */
let fc = 0;
$('#signs').innerHTML = ['الحمل','الثور','الجوزاء','السرطان','الأسد','العذراء','الميزان','العقرب','القوس','الجدي','الدلو','الحوت'].map(s => `<button aria-pressed="false">${s}</button>`).join('');
$('#signs').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.textContent !== HER_SIGN) {
    if (!calm) b.animate([{ transform: 'none' }, { transform: 'translateX(-.4rem)' }, { transform: 'translateX(.4rem)' }, { transform: 'none' }], 200);
    return;
  }
  document.querySelectorAll('#signs button').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#fate').textContent = `${b.textContent}: ${fates[fc++ % fates.length]} وعندك فرح في 2027، ماتنسيش.`;
};

/* ---------- الورد ---------- */
const COLORS = [['#d42a4a', '#7a0f26'], ['#8e1530', '#3f0713'], ['#e0ae35', '#8f6212'], ['#24907f', '#0f463f'], ['#7a4a98', '#38204a'], ['#d9628a', '#8a2547']];
const sprites = COLORS.flatMap(([a, b]) => [0, 1].map(v => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createLinearGradient(8, 8, 54, 58);
  gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.beginPath();
  if (v) { g.moveTo(6, 40); g.bezierCurveTo(8, 8, 40, 2, 58, 22); g.bezierCurveTo(50, 26, 54, 42, 40, 52); g.bezierCurveTo(28, 60, 18, 44, 6, 40); }
  else { g.moveTo(10, 14); g.bezierCurveTo(30, 0, 60, 16, 56, 40); g.bezierCurveTo(44, 38, 40, 60, 22, 56); g.bezierCurveTo(6, 50, 20, 30, 10, 14); }
  g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(16, 24); g.quadraticCurveTo(34, 22, 46, 38); g.stroke();
  return c;
}));
const rnd = (a, b) => a + Math.random() * (b - a);
function fit(c, w, h) { const d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
function petal(g, p) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, p.f); g.drawImage(p.s, -p.z / 2, -p.z / 2, p.z, p.z); g.restore(); }
const mk = (x, y, z) => ({ x, y, z, r: rnd(0, 6.3), f: rnd(.55, 1), s: sprites[Math.random() * sprites.length | 0] });
function deskPetals() {
  const w = innerWidth, h = innerHeight, g = fit($('#deskPetals'), w, h);
  for (let i = 0; i < w * h / 16000; i++) petal(g, mk(rnd(0, w), rnd(0, h - 76), rnd(12, 24)));
}
{
  const g = fit($('#backPetals'), 480, 720);
  for (let i = 0; i < 230; i++) { const y = Math.random() < .42 ? 150 * Math.random() ** 1.5 : 720 - 210 * Math.random() ** 1.5; petal(g, mk(rnd(0, 480), y, rnd(14, 30))); }
}

const cv = $('#petals'); let ps = [], g, mode = '', pr = 0, t0 = 0;
function wordPoints(w, h) {
  const c = document.createElement('canvas'), fs = Math.min(w * .235, h * .34); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.font = `${fs}px Gloock, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr';
  x.lineWidth = fs * .035; x.strokeText('Menerva', w / 2, h * .36); x.fillText('Menerva', w / 2, h * .36);
  const d = x.getImageData(0, 0, w, h).data, step = Math.max(3.2, fs / 26), pts = [];
  for (let yy = 0; yy < h; yy += step) for (let xx = 0; xx < w; xx += step) if (d[((yy | 0) * w + (xx | 0)) * 4 + 3] > 120) pts.push([xx + rnd(-1, 1), yy + rnd(-1, 1)]);
  return { pts, z: step * 2.5 };
}
function intro() {
  const w = innerWidth, h = innerHeight; g = fit(cv, w, h);
  const { pts, z } = wordPoints(w, h);
  ps = pts.map(([tx, ty]) => { const p = mk(rnd(-.1 * w, 1.1 * w), rnd(-h * .5, h * 1.1), z * rnd(.8, 1.25)); return Object.assign(p, { tx, ty, x0: p.x, y0: p.y, r0: p.r + rnd(-5, 5), r1: p.r, d: rnd(0, .9) + tx / w * .7 }); });
  for (let i = 0; i < 26; i++) { const p = mk(rnd(0, w), rnd(0, h * .58), rnd(10, 20)); ps.push(Object.assign(p, { tx: p.x, ty: p.y, x0: p.x, y0: p.y, r0: p.r, r1: p.r, d: 0 })); }
  mode = 'form'; t0 = performance.now(); run();
}
function blow() {
  ps.forEach(p => { p.vx = rnd(3, 13); p.vy = rnd(-6, 2.5); p.vr = rnd(-.2, .2); }); mode = 'blow'; t0 = performance.now(); run();
}
function rain() {
  if (calm) return;
  const w = innerWidth, h = innerHeight; g = fit(cv, w, h);
  ps = Array.from({ length: Math.min(190, w / 4) }, () => Object.assign(mk(rnd(0, w), rnd(-h * 1.3, -20), rnd(14, 28)), { vx: rnd(-.6, .6), vy: rnd(2, 4.4), vr: rnd(-.06, .06) }));
  mode = 'rain'; t0 = performance.now(); run();
}
function run() { cancelAnimationFrame(pr); pr = requestAnimationFrame(frame); }
let prevNow = 0;
function frame(now) {
  const dt = Math.min(3, (now - (prevNow || now)) / 16.7) || 1; prevNow = now;
  g.clearRect(0, 0, innerWidth, innerHeight); let live = false;
  for (const p of ps) {
    if (mode === 'form') {
      const k = calm ? 1 : Math.min(1, Math.max(0, ((now - t0) / 1000 - p.d) / 1.5)), e = 1 - (1 - k) ** 3;
      p.x = p.x0 + (p.tx - p.x0) * e; p.y = p.y0 + (p.ty - p.y0) * e; p.r = p.r0 + (p.r1 - p.r0) * e;
      if (k < 1) live = true;
    } else {
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (mode === 'blow') { p.vx *= 1.03; p.vy += .1 * dt; }
      if (p.x < innerWidth + 40 && p.y < innerHeight + 40) live = true;
    }
    petal(g, p);
  }
  if (live) pr = requestAnimationFrame(frame); else if (mode !== 'form') g.clearRect(0, 0, innerWidth, innerHeight);
}

/* ---------- العدّاد ---------- */
const two2 = n => String(n).padStart(2, '0');
function clock() {
  if (!locked) return;
  const s = Math.ceil((UNLOCK - Date.now()) / 1000);
  if (s <= 0) { locked = false; document.body.classList.add('unlocked'); tocOpen(); place(); if (document.body.classList.contains('ready')) rain(); return; }
  $('#h').textContent = two2(s / 3600 | 0); $('#m').textContent = two2((s / 60 | 0) % 60); $('#s').textContent = two2(s % 60);
}
const tocOpen = () => { $('#toc [data-go="28"] span').textContent = '2027: الصفحة اتفتحت'; };
if (!locked) { document.body.classList.add('unlocked'); tocOpen(); }
clock(); setInterval(clock, 500);

/* ---------- البداية ---------- */
layout();
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); if (mode === 'form' && !document.body.classList.contains('ready')) { intro(); t0 = -1e6; } }, 120); });
function start() { document.body.classList.add('ready'); if (calm) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); else blow(); place(); $('#open').blur(); }
$('#open').onclick = start;
document.fonts.load('80px Gloock', 'Menerva').catch(() => {}).then(() => { if (startPage() > 0) { document.body.classList.add('ready'); place(); } else intro(); });
})();
