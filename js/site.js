{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
const still = () => paused || reduced.matches;

/* ---- Trains on the hero map. Pointing at a project lights up its line. ---- */
const lines = [0, 1, 2, 3].map(i => $('#l' + i)), trains = $$('#trains rect'), len = lines.map(l => l.getTotalLength());
trains.forEach(t => { t.setAttribute('width', 46); t.setAttribute('height', 20); t.setAttribute('x', -23); t.setAttribute('y', -10); t.setAttribute('rx', 6); });
let clock = 0, prev = 0, mapSeen = true;
// the route is measured once, so moving a train is only a lookup
const route = lines.map((l, i) => Array.from({ length: Math.ceil(len[i]) + 1 }, (_, d) => {
  const p = l.getPointAtLength(d), q = l.getPointAtLength(Math.min(len[i], d + 9)), o = l.getPointAtLength(Math.max(0, d - 9));
  return [p.x, p.y, Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI];
}));
const place = () => trains.forEach((t, i) => {
  const L = len[i], s = (clock * 70 + i * 260) % (2 * L), d = s < L ? s : 2 * L - s, k = Math.min(route[i].length - 2, d | 0), f = d - k;      // out and back
  const [x, y, r] = route[i][k], [x2, y2] = route[i][k + 1];
  t.setAttribute('transform', `translate(${x + (x2 - x) * f} ${y + (y2 - y) * f}) rotate(${r})`);
});
const run = t => { if (!still() && mapSeen) { clock += Math.min(.05, (t - prev) / 1000); place(); } prev = t; requestAnimationFrame(run); };
place(); requestAnimationFrame(run);
const mapObs = new IntersectionObserver(([e]) => { mapSeen = e.isIntersecting; }); mapObs.observe($('.map'));
/* ---- The line on the left is a progress bar: the train goes from the top of the screen to the bottom while the page goes from start to end ---- */
const spine = $('#spine'), rider = $('#rider'), car = $('#car'), fill = $('#fill'), sheet = $('#fill svg'), HEAD = 64;
const stops = [$('.hero'), ...$$('main section[id]'), $('footer')], colours = ['#111', '#e6261f', '#0a5cff', '#008a4e', '#9a1fb5', '#111', '#111', '#ffb400'];
let track = [], end = 0, most = 1, pose = '';
const lane = i => (i % 2 ? .28 : .72) * spine.clientWidth;
const lay = () => {
  end = $('footer').getBoundingClientRect().bottom + scrollY; most = Math.max(1, end - innerHeight);
  track = stops.map((s, i) => {
    const b = s.getBoundingClientRect(), final = i === stops.length - 1, y0 = i ? b.top + scrollY : HEAD + 8, y1 = final ? end - 12 : b.bottom + scrollY;
    const a = lane(i), z = final ? a : lane(i + 1), m = y0 + (y1 - y0) * .55;
    return { a, z, m, y1, d: `M${a} ${y0}V${m}L${z} ${m + Math.abs(z - a)}V${y1}` };
  });
  const cap = (x, y, c) => `<path d="M${x - 15} ${y}h30" stroke="${c}"/>`, last = track.at(-1);
  const rail = track.map((t, i) => `<path d="${t.d}" stroke="${colours[i]}"/>`).join('') + cap(track[0].a, HEAD + 8, colours[0]) + cap(last.a, last.y1, colours.at(-1));
  $$('.rail').forEach(g => { g.innerHTML = rail; });
  [spine, rider].forEach(e => { e.style.height = end + 'px'; });
  ride();
};
const ride = () => {                                     // only layers slide here, nothing is redrawn
  if (!track.length) return;
  const down = Math.max(0, Math.min(1, scrollY / most)) * (innerHeight - HEAD - 72 - 14), y = scrollY + HEAD + 36 + down;
  const t = track.find(t => y <= t.y1) || track.at(-1), run = Math.abs(t.z - t.a), k = run ? Math.max(0, Math.min(1, (y - t.m) / run)) : 0;
  const next = `translate(${t.a + (t.z - t.a) * k - 20}px,${down}px) rotate(${Math.sin(k * Math.PI) ** .5 * (t.z > t.a ? -45 : 45)}deg)`;
  if (next !== pose) car.style.transform = pose = next;
  fill.style.transform = `translateY(${y - end}px)`; sheet.style.transform = `translateY(${end - y}px)`;
};
addEventListener('scroll', ride, { passive: true });
addEventListener('resize', lay);
const layObs = new ResizeObserver(lay); layObs.observe($('main')); layObs.observe($('footer'));
/* ---- The ticket machine: the dial chooses a line on the map, the button prints a ticket showing how that app was made ---- */
const jobs = [
  { id: 'kansho', name: 'Kanshō', line: 'Browser and player', slip: ['One library for anime, TV shows and movies', 'Require\u00adments approved before the first app change', '36 versions released', '271 test cases written', 'Version 2.0.1 waits for my phone test'] },
  { id: 'routines', name: 'Routines', line: 'Phone automation', slip: ['A phone that follows plain sentences', '13 tasks, each with its own brief', '45 versions released', '9 of 13 tasks sent back by the first review', 'Tried on my own phone'] },
  { id: 'tracker-recs', name: 'Tracker Recs', line: 'What to read next', slip: ['Ask two trackers, get one list', 'Two editions, one for manga and one for anime', '10 versions released', '69 test cases written', 'Checked every week against the apps'] },
  { id: 'underfall', name: 'Underfall', line: 'Endless digging', slip: ['A digging game with no last level', 'A browser version first, to get the feel right', 'An Android app, version 0.13.2', 'Speed fixed, from 40 to 60 frames a second', 'Tried on my own phone'] },
];
const dial = $('#dial'), slip = $('#slip'), leds = $$('#leds li'); let job = 0, printNo = 0;
const turn = i => {
  job = Math.max(0, Math.min(3, i));
  dial.style.setProperty('--a', (job - 1.5) * 52 + 'deg');
  dial.setAttribute('aria-valuenow', job + 1); dial.setAttribute('aria-valuetext', jobs[job].name);
  $('.machine').style.setProperty('--c', ['#e6261f', '#0a5cff', '#008a4e', '#9a1fb5'][job]); slip.style.setProperty('--c', ['#e6261f', '#0a5cff', '#008a4e', '#9a1fb5'][job]);
  $$('.ln').forEach(l => l.classList.toggle('on', l.dataset.l === ['kansho', 'routines', 'recs', 'underfall'][job]));
  $('#lcd1').textContent = jobs[job].name; $('#lcd2').textContent = jobs[job].line;
};
const ticket = (j, stages) => `<p class="t"><b>${j.name}</b><a href="#${j.id}">Go to ${j.name}</a></p><ol>${j.slip.map((s, i) => `<li><b>${stages[i]}</b>${s}</li>`).join('')}</ol>`;
// leave room for the longest ticket, so the page never shifts while one prints
let feedWidth = 0;
new ResizeObserver(([e]) => {
  if (e.contentRect.width === feedWidth) return; feedWidth = e.contentRect.width;
  const now = slip.innerHTML, names = leds.map(l => l.textContent);
  const tall = Math.max(...jobs.map(j => { slip.innerHTML = ticket(j, names); return slip.offsetHeight; }));
  slip.innerHTML = now; $('.feed').style.height = tall + 'px';
}).observe($('.feed'));
const print = () => {
  const j = jobs[job], me = ++printNo, stages = leds.map(l => l.textContent);
  slip.innerHTML = ticket(j, stages);
  if (still()) return leds.forEach(l => l.classList.add('on'));
  leds.forEach(l => l.classList.remove('on'));
  leds.forEach((l, i) => setTimeout(() => { if (me === printNo) l.classList.add('on'); }, 260 * i + 120));
  slip.animate([{ transform: 'translate3d(0,-102%,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: 1300, easing: 'cubic-bezier(.3,.1,.25,1)' });
};
const go = i => { if (i !== job) { turn(i); print(); } };
let held = null;
const angle = e => { const b = dial.getBoundingClientRect(); return Math.atan2(e.clientX - b.x - b.width / 2, -(e.clientY - b.y - b.height / 2)) * 180 / Math.PI; };
dial.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, moved: false }; dial.setPointerCapture(e.pointerId); });
dial.addEventListener('pointermove', e => {
  if (!held) return;
  if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 6) held.moved = true;
  if (held.moved) go(Math.max(0, Math.min(3, Math.round(angle(e) / 52 + 1.5))));
});
dial.addEventListener('pointerup', () => { if (held && !held.moved) go((job + 1) % 4); held = null; });
dial.addEventListener('pointercancel', () => { held = null; });
dial.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return;
  e.preventDefault(); go(Math.max(0, Math.min(3, job + d)));
});
$('#print').onclick = print;
$$('.pick a').forEach((a, i) => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(i); }); a.addEventListener('focus', () => go(i)); });
turn(0); print();
$('#pause').onclick = e => {
  paused = !paused;
  document.body.classList.toggle('still', paused);
  if (paused !== player.classList.contains('paused')) $('#play').click();       // the TV stops and starts with everything else
  if (paused) { slip.getAnimations().forEach(a => a.finish()); $$('#leds li').forEach(l => l.classList.add('on')); }
  e.target.setAttribute('aria-pressed', paused); e.target.textContent = paused ? 'Resume motion' : 'Pause motion';
};

/* ---- Section highlighted in the navigation ---- */
const navObs = new IntersectionObserver(es => es.forEach(e => {
  const a = $(`.links a[href="#${e.target.id}"]`); if (!a) return;
  if (e.isIntersecting) {
    a.setAttribute('aria-current', 'true');
    const l = $('.links'); l.scrollTo({ left: a.offsetLeft - l.offsetLeft - 20, behavior: still() ? 'auto' : 'smooth' });
  } else a.removeAttribute('aria-current');
}), { rootMargin: '-45% 0px -54% 0px' });
$$('main section[id]').forEach(s => navObs.observe(s));

/* ---- Kanshō replicas ---- */
const films = [['p-moon', 'A Trip to the Moon'], ['p-metro', 'Metropolis'], ['p-sword', 'The Dull Sword'], ['p-train', 'The General'], ['p-clock', 'Safety Last!'], ['p-nos', 'Nosferatu']];
const poster = id => `<svg viewBox="0 0 90 130" aria-hidden="true"><use href="#${id}"/></svg>`;
$('#posters').innerHTML = films.map(([id, t]) => `<div>${poster(id)}<span>${t}</span></div>`).join('');
$('#stars').innerHTML = Array.from({ length: 46 }, (_, i) => `<circle cx="${i * 395.4 % 640 | 0}" cy="${i * i * 37.7 % 200 | 0}" r="${1 + i % 3 * .6}"/>`).join('');

const LEN = 775, player = $('#player'); let at = 250, last = 0;
let shown = '', ticking = false, near = false;
const paint = () => {
  const now = `${String(at / 60 | 0).padStart(2, '0')}:${String(at % 60 | 0).padStart(2, '0')}`;
  if (now !== shown) $('#now').textContent = shown = now;
  $('#prog').style.transform = `scaleX(${at / LEN})`;
  const k = (at % 100) / 100, r = $('#rocket');            // the rocket crosses once every 100 film seconds
  if (r) r.style.transform = `translate(${-60 + k * 760}px,${235 - Math.sin(k * 1.9) * 125}px)`;
};
const tick = t => {
  if (!near || player.classList.contains('paused')) { ticking = false; return; }
  at = (at + Math.min(.1, (t - last) / 1000) * 12) % LEN; last = t; paint(); requestAnimationFrame(tick);
};
const start = () => { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } };
// nothing on the TV runs while it is off the screen
const tvObs = new IntersectionObserver(([e]) => { near = e.isIntersecting; player.classList.toggle('away', !near); if (near) start(); }); tvObs.observe(player);
new ResizeObserver(([e]) => { const { width: w, height: h } = e.contentRect; $('#stage').style.scale = Math.max(w / 640, h / 300); }).observe(player);
$('#play').onclick = e => {
  const p = player.classList.toggle('paused');
  e.currentTarget.setAttribute('aria-label', p ? 'Play the replica' : 'Pause the replica');
  if (!p) start();
};
$('#skip').onclick = () => { at = (at + 85) % LEN; paint(); };
paint();

/* ---- The channel knob on the TV. Every channel has its own moving scene. ---- */
const scenes = [
 "",
 "<svg viewBox=\"0 0 640 300\"><path fill=\"#e9a23b\" d=\"M0 0h640v300H0z\"/></svg><div class=\"beam\"><svg viewBox=\"0 0 640 300\"><g fill=\"#ffdf94\" opacity=\".75\"><path d=\"M320 320L190-80h80z\"/></g></svg></div><div class=\"beam b2\"><svg viewBox=\"0 0 640 300\"><g fill=\"#ffdf94\" opacity=\".75\"><path d=\"M320 320L370-80h80z\"/></g></svg></div><svg viewBox=\"0 0 640 300\"><path fill=\"#a5522a\" d=\"M90 300V130h70v170zM480 300V110h70v190zM176 300V170h54v130zM410 300V160h54v140z\"/><path fill=\"#5a2a2c\" d=\"M256 300V96h30V62h22V20l12-18 12 18v42h22v34h30v204z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M104 146h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M104 186h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M104 226h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M120 166h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M120 206h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M120 246h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M136 146h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M136 186h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M136 226h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M494 126h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M494 166h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M494 206h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M494 246h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M510 146h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M510 186h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M510 226h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M526 126h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M526 166h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M526 206h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M526 246h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M272 112h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M272 152h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M288 132h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M288 172h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M304 112h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M304 152h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M320 132h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M320 172h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M336 112h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M336 152h8v11h-8z\"/><path class=\"w w0\" fill=\"#ffdf94\" d=\"M352 132h8v11h-8z\"/><path class=\"w w2\" fill=\"#ffdf94\" d=\"M352 172h8v11h-8z\"/></svg><div class=\"w1\"><svg viewBox=\"0 0 640 300\"><path fill=\"#ffdf94\" d=\"M104 166h8v11h-8zM104 246h8v11h-8zM120 186h8v11h-8zM136 206h8v11h-8zM494 146h8v11h-8zM494 226h8v11h-8zM510 166h8v11h-8zM510 246h8v11h-8zM526 186h8v11h-8zM272 132h8v11h-8zM288 152h8v11h-8zM304 172h8v11h-8zM320 112h8v11h-8zM336 132h8v11h-8zM352 152h8v11h-8z\"/></svg></div><div class=\"w3\"><svg viewBox=\"0 0 640 300\"><path fill=\"#ffdf94\" d=\"M104 206h8v11h-8zM120 146h8v11h-8zM120 226h8v11h-8zM136 166h8v11h-8zM136 246h8v11h-8zM494 186h8v11h-8zM510 126h8v11h-8zM510 206h8v11h-8zM526 146h8v11h-8zM526 226h8v11h-8zM272 172h8v11h-8zM288 112h8v11h-8zM304 132h8v11h-8zM320 152h8v11h-8zM336 172h8v11h-8zM352 112h8v11h-8z\"/></svg></div><svg viewBox=\"0 0 640 300\"><path fill=\"#3c1b24\" d=\"M0 214h640v9H0zM0 262h640v9H0z\"/></svg><div class=\"rail1\"><svg viewBox=\"0 0 640 300\"><path fill=\"#fff3cf\" d=\"M0 192h58v20H0zM64 192h58v20H64zM128 192h58v20h-58z\"/><path fill=\"#3c1b24\" d=\"M8 197h42v8H8zM72 197h42v8H72zM136 197h42v8h-42z\"/></svg></div><div class=\"rail2\"><svg viewBox=\"0 0 640 300\"><path fill=\"#e4593b\" d=\"M0 240h72v20H0zM78 240h72v20H78z\"/><path fill=\"#ffdf94\" d=\"M10 245h52v8H10zM88 245h52v8H88z\"/></svg></div><div class=\"plane\"><svg viewBox=\"0 0 640 300\"><path fill=\"#3c1b24\" d=\"M0 60h44l10-8v14H4zM16 50h20v3H16zM16 69h20v3H16z\"/></svg></div>",
 "<svg viewBox=\"0 0 640 300\"><path fill=\"#f4ead6\" d=\"M0 0h640v300H0z\"/></svg><div class=\"sunp\"><svg viewBox=\"0 0 640 300\"><circle cx=\"320\" cy=\"130\" r=\"98\" fill=\"#d8392f\"/></svg></div><div class=\"petal\" style=\"animation-delay:0.0s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"100\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-0.7s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"157\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-1.4s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"214\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-2.0999999999999996s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"271\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-2.8s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"328\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-3.5s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"385\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-4.199999999999999s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"442\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-4.8999999999999995s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"499\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"petal\" style=\"animation-delay:-5.6s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#f2a5a0\"><ellipse cx=\"556\" cy=\"-12\" rx=\"8\" ry=\"5\"/></g></svg></div><div class=\"wv\"><svg viewBox=\"0 0 640 300\"><path fill=\"#27415e\" d=\"M-160 236q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0V320H-160z\"/></svg></div><div class=\"swing\"><svg viewBox=\"0 0 640 300\"><path fill=\"#e9eef2\" d=\"M311 40q18 10 18 34v150h-18z\"/><path fill=\"#9fb0bd\" d=\"M311 40v184h7V46z\"/><path fill=\"#caa03c\" d=\"M294 222h52v10h-52z\"/><path fill=\"#2a2333\" d=\"M310 232h20v62h-20z\"/><path d=\"M310 242l20 12M310 260l20 12M310 278l20 12\" stroke=\"#caa03c\" stroke-width=\"4\"/></svg></div><div class=\"wv wr\"><svg viewBox=\"0 0 640 300\"><path fill=\"#3f6488\" d=\"M-160 262q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0q40 -26 80 0t80 0V320H-160z\"/></svg></div>",
 "<svg viewBox=\"0 0 640 300\"><path fill=\"#8fd0e8\" d=\"M0 0h640v300H0z\"/></svg><div class=\"far\"><svg viewBox=\"0 0 640 300\"><path fill=\"#a9d9a0\" d=\"M0 200Q80 150 160 200T320 200T480 200T640 200T800 200T960 200T1120 200T1280 200V300H0z\"/></svg></div><div class=\"near\"><svg viewBox=\"0 0 640 300\"><path fill=\"#3e8f6b\" d=\"M0 236h1280v64H0z\"/><path fill=\"#2c6b50\" d=\"M30 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M190 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M350 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M510 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M670 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M830 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M990 236l20-64 20 64z\"/><path fill=\"#2c6b50\" d=\"M1150 236l20-64 20 64z\"/></svg></div><svg viewBox=\"0 0 640 300\"><path fill=\"#5b3a2a\" d=\"M0 262h640v7H0z\"/></svg><div class=\"near\"><svg viewBox=\"0 0 640 300\"><path fill=\"#7a523c\" d=\"M0 269h22v7h-22zM40 269h22v7h-22zM80 269h22v7h-22zM120 269h22v7h-22zM160 269h22v7h-22zM200 269h22v7h-22zM240 269h22v7h-22zM280 269h22v7h-22zM320 269h22v7h-22zM360 269h22v7h-22zM400 269h22v7h-22zM440 269h22v7h-22zM480 269h22v7h-22zM520 269h22v7h-22zM560 269h22v7h-22zM600 269h22v7h-22zM640 269h22v7h-22zM680 269h22v7h-22zM720 269h22v7h-22zM760 269h22v7h-22zM800 269h22v7h-22zM840 269h22v7h-22zM880 269h22v7h-22zM920 269h22v7h-22zM960 269h22v7h-22zM1000 269h22v7h-22zM1040 269h22v7h-22zM1080 269h22v7h-22zM1120 269h22v7h-22zM1160 269h22v7h-22zM1200 269h22v7h-22zM1240 269h22v7h-22z\"/></svg></div><div class=\"puff\" style=\"animation-delay:0.0s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\"><circle cx=\"236\" cy=\"96\" r=\"17\"/></g></svg></div><div class=\"puff\" style=\"animation-delay:-0.45s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\"><circle cx=\"236\" cy=\"96\" r=\"17\"/></g></svg></div><div class=\"puff\" style=\"animation-delay:-0.9s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\"><circle cx=\"236\" cy=\"96\" r=\"17\"/></g></svg></div><div class=\"puff\" style=\"animation-delay:-1.35s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\"><circle cx=\"236\" cy=\"96\" r=\"17\"/></g></svg></div><div class=\"puff\" style=\"animation-delay:-1.8s\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\"><circle cx=\"236\" cy=\"96\" r=\"17\"/></g></svg></div><div class=\"bob\"><svg viewBox=\"0 0 640 300\"><path fill=\"#1b1d2e\" d=\"M222 108h28l5 46h-38zM206 240l-28 22h40z\"/><path fill=\"#c93c33\" d=\"M206 154h150v74H206z\"/><path fill=\"#e8675a\" d=\"M206 154h150v22H206z\"/><path fill=\"#2b2f45\" d=\"M348 116h74v112h-74z\"/><path fill=\"#ffd27a\" d=\"M364 132h42v40h-42z\"/><path fill=\"#1b1d2e\" d=\"M338 104h94v14h-94z\"/><circle cx=\"292\" cy=\"146\" r=\"13\" fill=\"#e8b04b\"/></svg></div><div style=\"transform:translate(238px,238px)\"><div class=\"spin\"><svg viewBox=\"0 0 640 300\"><circle r=\"24\" fill=\"#1b1d2e\" stroke=\"#e8b04b\" stroke-width=\"5\"/><path d=\"M-24 0H24M0 -24V24\" stroke=\"#e8b04b\" stroke-width=\"3\"/></svg></div></div><div style=\"transform:translate(310px,238px)\"><div class=\"spin\"><svg viewBox=\"0 0 640 300\"><circle r=\"24\" fill=\"#1b1d2e\" stroke=\"#e8b04b\" stroke-width=\"5\"/><path d=\"M-24 0H24M0 -24V24\" stroke=\"#e8b04b\" stroke-width=\"3\"/></svg></div></div><div style=\"transform:translate(386px,238px)\"><div class=\"spin\"><svg viewBox=\"0 0 640 300\"><circle r=\"24\" fill=\"#1b1d2e\" stroke=\"#e8b04b\" stroke-width=\"5\"/><path d=\"M-24 0H24M0 -24V24\" stroke=\"#e8b04b\" stroke-width=\"3\"/></svg></div></div><div class=\"rod\"><svg viewBox=\"0 0 640 300\"><path d=\"M238 238H386\" stroke=\"#fff\" stroke-width=\"6\" stroke-linecap=\"round\"/></svg></div>",
 "<svg viewBox=\"0 0 640 300\"><path fill=\"#f2b5a7\" d=\"M0 0h640v300H0z\"/></svg><div class=\"cloud\"><svg viewBox=\"0 0 640 300\"><g fill=\"#fff\" opacity=\".8\"><circle cx=\"0\" cy=\"50\" r=\"18\"/><circle cx=\"24\" cy=\"42\" r=\"24\"/><circle cx=\"50\" cy=\"52\" r=\"17\"/></g></svg></div><svg viewBox=\"0 0 640 300\"><path fill=\"#9c4a55\" d=\"M70 0h200v300H70z\"/><path fill=\"#74323f\" d=\"M270 0h20v300h-20z\"/><path fill=\"#f7d6a0\" d=\"M96 150h34v50H96zM150 150h34v50h-34zM96 226h34v50H96zM150 226h34v50h-34z\"/><circle cx=\"310\" cy=\"122\" r=\"100\" fill=\"#74323f\"/><circle cx=\"310\" cy=\"122\" r=\"86\" fill=\"#fff6e6\"/><path d=\"M310 46v14M310 184v14M234 122h14M372 122h14\" stroke=\"#3a2030\" stroke-width=\"7\"/></svg><div class=\"hr\"><svg viewBox=\"0 0 640 300\"><path d=\"M310 122V76\" stroke=\"#3a2030\" stroke-width=\"11\" stroke-linecap=\"round\"/></svg></div><div class=\"mn\"><svg viewBox=\"0 0 640 300\"><path d=\"M310 122H398\" stroke=\"#3a2030\" stroke-width=\"9\" stroke-linecap=\"round\"/></svg><div class=\"man\"><svg viewBox=\"0 0 640 300\"><path d=\"M388 122l8 38M404 122l-4 38\" stroke=\"#2b2338\" stroke-width=\"9\" stroke-linecap=\"round\"/><path d=\"M400 164v42\" stroke=\"#2b2338\" stroke-width=\"25\" stroke-linecap=\"round\"/></svg><div class=\"kick\"><svg viewBox=\"0 0 640 300\"><path d=\"M396 210l-14 42M406 210l16 38\" stroke=\"#2b2338\" stroke-width=\"11\" stroke-linecap=\"round\"/></svg></div><svg viewBox=\"0 0 640 300\"><circle cx=\"412\" cy=\"148\" r=\"13\" fill=\"#ffe0c8\"/><path fill=\"#e9c779\" d=\"M394 142h36v-6h-8v-9h-20v9h-8z\"/></svg></div></div><svg viewBox=\"0 0 640 300\"><circle cx=\"310\" cy=\"122\" r=\"8\" fill=\"#3a2030\"/></svg><div class=\"car\"><svg viewBox=\"0 0 640 300\"><path fill=\"#1f3a5c\" d=\"M0 292v-16h14l9-14h30l9 14h16v16z\"/><circle cx=\"18\" cy=\"292\" r=\"8\"/><circle cx=\"60\" cy=\"292\" r=\"8\"/></svg></div>",
 "<svg viewBox=\"0 0 640 300\"><path fill=\"#b9c7a6\" d=\"M0 0h640v300H0z\"/></svg><div class=\"glow\"><svg viewBox=\"0 0 640 300\"><circle cx=\"470\" cy=\"70\" r=\"190\" fill=\"#e6efc8\"/></svg></div><svg viewBox=\"0 0 640 300\"><path fill=\"#5d6f58\" d=\"M0 300V276h110v-30h90v-30h90v-30h90v-30h90v-30h170v174z\"/><path fill=\"#8ea183\" d=\"M0 276h110v6H0zM110 246h90v6h-90zM200 216h90v6h-90zM290 186h90v6h-90zM380 156h90v6h-90zM470 126h170v6H470z\"/></svg><div class=\"climb\"><div class=\"creep\"><svg viewBox=\"0 0 640 300\"><path fill=\"#1f2a26\" d=\"M90 276V178q-4-40 20-42 24 2 20 42v98z\"/><path fill=\"#1f2a26\" d=\"M96 146l-13-18 21 8zM124 146l13-18-21 8z\"/></svg><div class=\"eyes\"><svg viewBox=\"0 0 640 300\"><circle cx=\"104\" cy=\"156\" r=\"3.500\" fill=\"#fff\"/></svg></div><div class=\"eyes\"><svg viewBox=\"0 0 640 300\"><circle cx=\"117\" cy=\"156\" r=\"3.500\" fill=\"#fff\"/></svg></div><div class=\"claw\"><svg viewBox=\"0 0 640 300\"><path d=\"M126 196l40-18 12-22M166 178l24-10M166 178l22 6\" stroke=\"#1f2a26\" stroke-width=\"9\" fill=\"none\" stroke-linecap=\"round\"/></svg></div></div></div><div style=\"transform:translate(560px,126px)\"><svg viewBox=\"0 0 640 300\"><path fill=\"#fff6e6\" d=\"M-7-44H7V0H-7z\"/></svg><div class=\"candle\"><svg viewBox=\"0 0 640 300\"><path fill=\"#ffb400\" d=\"M0-78q15 20 0 34q-15-14 0-34z\"/></svg></div></div>"
];
scenes[0] = $('#stage').innerHTML;                      // channel 1 is already on the page
let ch = 0;
$('#chan').onclick = () => {
  ch = (ch + 1) % films.length;
  $('#chan').style.setProperty('--a', ch * 60 + 'deg');
  $('#stage').innerHTML = scenes[ch]; paint();
  $('.ctl b').textContent = films[ch][1]; $('#chno').textContent = ch + 1;
  if (!still()) $('#snow').animate([{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], 420);
};

const teach = $('#teach'), say = $('#t-say');
$('#t-cards').innerHTML = films.map(([id, t], i) => `<button type="button" style="--i:${i}" aria-label="${t}">${poster(id)}</button>`).join('');
const step = (n, text) => { teach.dataset.step = n; say.textContent = text; };
$('#t-find').onclick = () => step(1, 'Now tap any one title.');
$('#t-cards').onclick = e => {
  if (!e.target.closest('button')) return;
  if (teach.dataset.step === '1') step(2, 'Learned. It found the other five by itself. Tap the search box to start again.');
};

/* ---- Routines: tap a part of the sentence to change it ---- */
const parts = [
  ['When', '#FFD9E0', ['I arrive home', 'the sun sets', 'the battery drops below 20%', 'Bluetooth connects']],
  ['Do', '#FFDBCB', ['switch Tailscale on', 'silence the ringer', 'dim the screen', 'speak a reminder']],
  ['Only if', '#FFE1B8', ["it's a weekday", "it's between 07:00 and 23:00", 'the phone is charging', "I'm on Wi-Fi"]],
];
$('#sentence').innerHTML = parts.map(([w, c, o], i) => `<div>${w}<button type="button" data-i="${i}" data-k="0" style="background:${c}" aria-label="${w}: ${o[0]}. Change"><span>${o[0]}</span></button></div>`).join('');
$('#sentence').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const [w, , o] = parts[b.dataset.i], k = (+b.dataset.k + 1) % o.length;
  b.dataset.k = k; b.innerHTML = `<span>${o[k]}</span>`; b.setAttribute('aria-label', `${w}: ${o[k]}. Change`); b.classList.add('sw');
};

/* ---- Tracker Recs: both lists slide into one ranking ---- */
const A = ['The Tide Clock', 'Paper Lanterns', 'Fox at Noon', 'Slow Comet'], B = ['Nine Umbrellas', 'Fox at Noon', 'The Tide Clock', 'Salt Garden'];
const score = t => (A.includes(t) ? 5 - A.indexOf(t) : 0) + (B.includes(t) ? 5 - B.indexOf(t) : 0);
const merged = [...new Set([...A, ...B])].sort((x, y) => score(y) - score(x));
const li = l => l.map(t => `<li>${t}</li>`).join('');
$('.a ol').innerHTML = li(A); $('.b ol').innerHTML = li(B);
$('.out ol').innerHTML = merged.map(t => { const a = A.includes(t), b = B.includes(t); return `<li class="${a && b ? 'both' : ''}" data-t="${t}">${t}<small>${a && b ? 'both' : a ? 'MangaBaka' : 'AniList'}</small></li>`; }).join('');
const merge = () => {
  if (still()) return;
  const wide = innerWidth > 760;
  $$('.out li').forEach((el, i) => {
    const t = el.dataset.t, a = A.includes(t), b = B.includes(t), x = wide ? 220 : 60;
    el.animate([{ transform: `translateX(${a && b ? 0 : a ? -x : x}px) scale(${a && b ? .8 : 1})`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: i * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
};
$('#remerge').onclick = merge;

/* ---- Numbers ---- */
const roll = (el, text) => {                       // number wheels: each digit is a strip that rolls into place
  text = String(text);
  el.innerHTML = `<span class="sr">${text}</span><span aria-hidden="true">${[...text].map((c, i) => /\d/.test(c) ? `<span class="reel"><span style="--n:${c};transition-delay:${i * 90}ms">${'0123456789'.split('').join('<br>')}</span></span>` : c === ' ' ? '&nbsp;' : c).join('')}</span>`;
};
$$('.kpi dd').forEach(d => roll(d, d.textContent));
const once = (el, fn, th = .35) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); fn(); } }, { threshold: th }); o.observe(el); };
once($('.out'), merge);
if (!still()) { $('.kpi').classList.add('zero'); once($('.kpi'), () => $('.kpi').classList.remove('zero')); }
once(player, () => { if (!still() && player.classList.contains('paused')) $('#play').click(); });

// data/stats.json comes from the counting script. The page already holds the same figures, so a failed load changes nothing.
fetch('data/stats.json').then(r => r.json()).then(s => {
  s.figures.forEach(f => { const el = $(`[data-c="${f.id}"]`); if (el) roll(el, typeof f.value === 'number' ? f.value.toLocaleString('en') : f.value); });
  $('#asof').textContent = new Date(s.generated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}).catch(() => {});

fetch('data/reviews.json').then(r => r.json()).then(({ tasks }) => {
  const word = t => t.passed ? 'Passed' : 'Sent back';
  $('#bars').innerHTML = tasks.map((t, i) => `<div class="day${t.passed ? ' ok' : ''}" tabindex="0" aria-label="Task ${i + 1}, ${t.name}: ${word(t)}, ${t.important} important problems">${'<s></s>'.repeat(5 - t.important)}${t.important ? Array.from({ length: t.important }, (_, k) => `<i style="animation-delay:${i * 50 + (t.important - k) * 70}ms"></i>`).join('') : '<em>0</em>'}<b>${i + 1}</b><div class="tip"><strong>${t.name}</strong><br>${word(t)}, ${t.important} important</div></div>`).join('');
  $('#tbl').innerHTML = '<tr><th>Task</th><th>First review</th><th>Problems</th></tr>' + tasks.map((t, i) => `<tr><th>${i + 1}. ${t.name}</th><td>${word(t)}</td><td>${t.important}</td></tr>`).join('');
  once($('#bars'), () => { if (still()) return; $('#bars').classList.add('grow'); setTimeout(() => $('#bars').classList.remove('grow'), 2200); });
}).catch(() => { $('#bars').textContent = 'The chart data could not be loaded.'; });

/* ---- How I direct AI: a train visits the six steps in reading order as you scroll. ---- */
{
  const list = $('.steps'), li = $$('.steps li'), done = $('#done'), train = $('#steptrain');
  let stops = [], cues = [], total = 0, pos = 0, last = 0, moving = false;
  const draw = () => {
    done.style.strokeDasharray = `${pos} ${total + 99}`;
    const a = done.getPointAtLength(Math.max(0, pos - 6)), b = done.getPointAtLength(Math.min(total, pos + 6));
    train.style.transform = `translate3d(${(a.x + b.x) / 2 - 28}px,${(a.y + b.y) / 2 - 18}px,0) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI}deg)`;
  };
  const layout = () => {                                   // measure where the steps are and lay the track through them
    const at = total ? pos / total : 0, w = list.clientWidth, r = 24, xy = li.map(l => [l.offsetLeft + r, l.offsetTop + r]);
    const column = xy.every(p => p[0] === xy[0][0]);
    let d = `M${xy[0]}`; stops = [];
    const mark = () => { done.setAttribute('d', d); return done.getTotalLength(); };
    xy.forEach(([x, y], i) => {
      if (i) {
        const [, y0] = xy[i - 1];
        if (!column && y > y0 + 9) { const e = w - 7, m = y - 62; d += `H${e - 20}L${e} ${y0 + 20}V${m - 20}L${e - 20} ${m}H${x + 20}L${x} ${m + 20}V${y}`; }
        else d += `L${x} ${y}`;
      }
      stops.push(i ? mark() : 0);
    });
    d += column ? `V${list.clientHeight}` : `H${w}`;
    total = mark(); $('#track').setAttribute('d', d);
    stops = stops.map(s => Math.min(total - 20, s + 54));  // the train waits just past the number, so it stays readable
    // cues: how far the page is scrolled when the train reaches each step. A row is crossed while it moves up the screen.
    const top = list.getBoundingClientRect().top + scrollY, rows = [...new Set(xy.map(p => p[1]))], vh = innerHeight;
    cues = xy.map(([, y]) => {
      const n = rows.indexOf(y), row = xy.filter(p => p[1] === y).length, gap = n + 1 < rows.length ? rows[n + 1] - y : y - rows[n - 1];
      return { from: top + y - vh * (column ? .6 : .74), span: row > 1 ? Math.min(vh * .36, gap * .7) : 0, row };
    }).map((c, i, all) => c.from + c.span * (c.row > 1 ? all.slice(0, i).filter(o => o.from === c.from).length / (c.row - 1) : 0));
    pos = at * total; light(); draw(); follow();
  };
  const light = () => li.forEach((l, i) => l.classList.toggle('lit', still() || pos >= stops[i] - 54));
  const target = () => {
    if (still()) return stops.at(-1);
    const y = scrollY, i = cues.findIndex(c => y < c);
    if (i < 0) return stops.at(-1);
    if (!i) return Math.max(0, stops[0] * (1 - (cues[0] - y) / 160));
    return stops[i - 1] + (stops[i] - stops[i - 1]) * (y - cues[i - 1]) / (cues[i] - cues[i - 1]);
  };
  const move = now => {                                    // glide towards the place that matches the scroll
    const dt = Math.min(50, now - last), gap = target() - pos; last = now;
    pos = still() || Math.abs(gap) < .4 ? pos + gap : pos + gap * (1 - Math.exp(-dt / 110));
    light(); draw();
    if (Math.abs(gap) < .4 || still()) moving = false; else requestAnimationFrame(move);
  };
  const follow = () => { if (!moving && total) { moving = true; last = performance.now(); requestAnimationFrame(move); } };
  if (!still()) list.classList.add('wait'); li.forEach(l => l.classList.add('pop'));
  const listObs = new ResizeObserver(layout); listObs.observe(list); listObs.observe(document.body);
  addEventListener('scroll', follow, { passive: true });
  $('#pause').addEventListener('click', follow);
}

/* ---- Underfall: a small, simplified version of the digging. The ship digs by itself; the pointer only aims. ---- */
{
  const cv = $('#shaft'), g = cv.getContext('2d'), rock = document.createElement('canvas'), rg = rock.getContext('2d');
  const CELL = 8, SHIP = 54, GAP = 9, DEEP = [0, 100, 300, 500, 1000];
  const SKIN = [[255, 122, 84, 74, 30, 36], [120, 150, 255, 36, 42, 92], [84, 255, 196, 26, 66, 56], [222, 130, 255, 66, 32, 88]];   // edge and body colour, a new one every 60 m
  let W = 0, H = 0, cols = 0, high = 0, img, rows = [], first = 0, cam = 0, seed = 7, gold = 0, power = 0, speed = 1, shipX = .5, sweep = 0, dir = 1, aim = null, bits = [], spin = 0, seen = false, going = false, was = 0, left = 0, hit = null, told = '';
  const rnd = (x, y) => { let h = Math.imul(x + 91, 374761393) + Math.imul(y + 17, 668265263) + Math.imul(seed, 974634533); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const soft = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (rnd(X, Y) * (1 - a) + rnd(X + 1, Y) * a) * (1 - b) + (rnd(X, Y + 1) * (1 - a) + rnd(X + 1, Y + 1) * a) * b; };
  const make = y => {                                    // one row of ground: rock with caves, and what is buried in it
    const cells = new Float32Array(cols), things = [];
    for (let x = 0; x < cols; x++) {
      const cave = y > 14 && soft(x / 13, y / 10) * .7 + soft(x / 5, y / 5) * .3 > .69;
      cells[x] = cave || y < soft(x / 9, 3) * 5 ? 0 : 1;
      if (cells[x] && x > 1 && x < cols - 2) {
        const vein = soft(x / 6 + 40, y / 5 + 80), r = rnd(x * 7, y * 3);
        if (vein > .76 && r < .26) things.push([x, 0]); else if (r > .9935) things.push([x, 1]); else if (r < .0055) things.push([x, 2]);
      }
    }
    return { cells, things };
  };
  const row = y => { while (first + rows.length <= y) rows.push(make(first + rows.length)); return rows[y - first]; };
  const solid = (x, y) => y >= first && x >= 0 && x < cols && row(y).cells[x] > 0;
  const metres = () => Math.max(0, (cam + GAP) * .5);
  const boost = m => m < 100 ? 0 : Math.floor(1.5 * (m / 100) ** 1.8) / 10;      // the rule from the game
  const fresh = () => { rows = []; first = 0; cam = -GAP; bits = []; seed = seed * 31 % 9973 + 1; };
  const size = () => {
    const b = cv.getBoundingClientRect(), k = Math.min(1.5, devicePixelRatio || 1); if (!b.width) return;
    const was = cols; W = b.width; H = b.height; cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
    cols = Math.ceil(W / CELL); high = Math.ceil(H / CELL) + 2; rock.width = cols; rock.height = high; img = rg.createImageData(cols, high);
    if (cols !== was) { fresh(); for (let i = 0; i < 500; i++) step(); }
    draw();
  };
  const dig = (cx, cy, r, d) => {
    for (let y = Math.max(first, cy - r); y <= cy + r; y++) for (let x = Math.max(0, cx - r); x <= Math.min(cols - 1, cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r + 1) continue;
      const w = row(y); if (w.cells[x] <= 0) continue;
      w.cells[x] -= d;
      if (w.cells[x] <= 0) {
        if (bits.length < 90 && rnd(x + spin | 0, y) > .72) bits.push({ x: x * CELL, y: (y - cam) * CELL, u: (rnd(x, spin | 0) - .5) * 3, v: -1.5 - rnd(y, x) * 2, t: 34, k: -1 });
        w.things = w.things.filter(([tx, k]) => { if (tx !== x) return true; gold += [2, 9, 6][k]; if (bits.length < 120) bits.push({ x: x * CELL, y: (y - cam) * CELL, u: 0, v: 0, t: 46, k }); return false; });
      }
    }
  };
  const step = () => {                                   // one 60th of a second
    spin++; let front = first; const top = Math.max(first, Math.floor(cam));
    for (front = top; front < top + high; front++) { let n = 0; const c = row(front).cells; for (let x = 0; x < cols; x++) if (c[x] > 0) n++; if (n > 5) break; if (n) { c.fill(0); } }
    const goal = front - GAP; if (goal > cam) cam += Math.min(.16, (goal - cam) * .05);
    while (first < cam - 4) { rows.shift(); first++; }
    sweep += dir * .0045; if (sweep > 1 || sweep < 0) { dir = -dir; sweep = Math.max(0, Math.min(1, sweep)); }
    shipX += ((aim ? .5 + (aim.x / W - .5) * .6 : .12 + sweep * .76) - shipX) * .04;
    const sx = shipX * W; let tx, ty;
    if (aim) { tx = aim.x; ty = Math.max(SHIP + 30, aim.y); }
    else { const c = Math.min(cols - 1, Math.floor(sweep * cols)); let y = top; while (y < top + high - 1 && !solid(c, y)) y++; tx = (c + .5) * CELL; ty = (y - cam + .5) * CELL; }
    const a = Math.atan2(ty - SHIP, tx - sx), dx = Math.cos(a) * 4, dy = Math.sin(a) * 4;
    let x = sx + dx * 6, y = SHIP + dy * 6, n = 0; hit = null;
    while (n++ < 400 && x >= 0 && x < W && y < H) { if (solid(Math.floor(x / CELL), Math.floor(y / CELL + cam))) { hit = true; break; } x += dx; y += dy; }
    beam = [a, x, y];
    if (hit) dig(Math.floor(x / CELL), Math.floor(y / CELL + cam), 3, .3 * (1 + power / 100));
    for (let i = 0; i < 2; i++) if (spin % 14 === i * 7) {             // two drones pick at the ground beside the beam
      const c = Math.floor(rnd(spin, i) * cols); let r = top; while (r < top + high - 2 && !solid(c, r)) r++; dig(c, r, 2, .8); shots[i] = [c * CELL, (r - cam) * CELL, 7];
    }
    shots.forEach(s => s[2]--);
    bits = bits.filter(b => { b.t--; if (b.k < 0) { b.x += b.u; b.y += b.v; b.v += .16; } else { b.x += (sx - b.x) * .09; b.y += (SHIP - b.y) * .09; } return b.t > 0; });
  };
  let beam = [Math.PI / 2, 0, 0]; const shots = [[0, 0, 0], [0, 0, 0]];
  const TINT = [['#ffb400', '#ffe08a', '#b86a00'], ['#4fd8ff', '#e6fbff', '#0a7fb8'], ['#ff5a48', '#ffd0c4', '#a81c18']];
  const gem = (x, y, k, s) => { const [m, l, d] = TINT[k]; g.fillStyle = d; g.fillRect(x - s, y - s, s * 2, s * 2); g.fillStyle = m; g.fillRect(x - s, y - s * 1.4, s * 2 - 2, s * 2); g.fillStyle = l; g.fillRect(x - s + 2, y - s, s * .7, s * .8); };
  const draw = () => {
    if (!img) return;
    const y0 = Math.floor(cam), px = img.data; g.fillStyle = '#0d0a10'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < high; j++) {
      const y = y0 + j, z = Math.max(0, y) / 120, a = SKIN[Math.floor(z) % 4], b = SKIN[(Math.floor(z) + 1) % 4], m = Math.max(0, Math.min(1, (z % 1 - .8) * 5));
      for (let x = 0; x < cols; x++) {
        const i = (j * cols + x) * 4; if (!solid(x, y)) { px[i + 3] = 0; continue; }
        let near = 0; for (let r = 1; r < 4 && !near; r++) if (y - r >= first && (!solid(x, y - r) || (x >= r && !solid(x - r, y)) || (x + r < cols && !solid(x + r, y)) || !solid(x, y + r))) near = 4 - r;
        const e = [0, .22, .5, 1][near], n = .8 + rnd(x, y) * .3;
        for (let c = 0; c < 3; c++) { const A = a[c] * (1 - m) + b[c] * m, B = a[c + 3] * (1 - m) + b[c + 3] * m; px[i + c] = (B + (A - B) * e) * n; }
        px[i + 3] = 255;
      }
    }
    rg.putImageData(img, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(rock, 0, (y0 - cam) * CELL, cols * CELL, high * CELL);
    for (let j = 0; j < high; j++) if (y0 + j >= first) for (const [x, k] of row(y0 + j).things) gem((x + .5) * CELL, (y0 + j - cam + .5) * CELL, k, k ? 6 : 5);
    const sx = shipX * W, [a, bx, by] = beam;
    g.lineCap = 'round'; for (const [w, c] of [[13, '#ffb40030'], [6, '#ffc86c90'], [2.5, '#fff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(sx, SHIP); g.lineTo(bx, by); g.stroke(); }
    if (hit) { g.fillStyle = '#fff4d0'; g.beginPath(); g.arc(bx, by, 7 + spin % 4, 0, 7); g.fill(); }
    [[-34, 0], [34, 1]].forEach(([o, i]) => { const x = sx + o, y = SHIP - 8 + Math.sin(spin / 16 + i * 3) * 4; if (shots[i][2] > 0) { g.lineWidth = 2; g.strokeStyle = '#c9f27b'; g.beginPath(); g.moveTo(x, y); g.lineTo(shots[i][0], shots[i][1]); g.stroke(); } g.fillStyle = '#c9f27b'; g.fillRect(x - 4, y - 4, 8, 8); });
    bits.forEach(b => { if (b.k < 0) { g.fillStyle = '#ffb99a'; g.fillRect(b.x, b.y, 5, 5); } else gem(b.x, b.y, b.k, 5); });
    g.save(); g.translate(sx, SHIP); g.rotate(a - Math.PI / 2);
    const part = (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
    part('#e4593b', 'M-14-14l-9-9v20l9 7zM14-14l9-9V-3l-9 7z'); part('#3a2430', 'M-10-24h20l6 8V8h-32v-24z'); part('#fdf1dc', 'M-9-21H9l4 6V0h-26v-15z'); part('#e4593b', 'M-13 0h26v5h-26z');
    part('#3a2430', 'M-7-16H7V-3H-7z'); part('#ffb400', 'M-5-14H5v9H-5z'); part('#fff', 'M-5-14h4v4h-4z'); part('#3a2430', 'M-13 8h26L0 36z'); part('#d9d2de', 'M-9 10H9L0 31z'); part('#7a7088', 'M-8 13L7 10l1 3-13 4zM-5 20l10-4-1 4-7 3z'); g.restore();
    say();
  };
  const say = () => {
    const m = Math.floor(metres()), now = m + '|' + gold + '|' + power; if (now === told) return; told = now;
    $('#d-depth').textContent = m.toLocaleString('en') + ' m'; $('#d-gold').textContent = gold.toLocaleString('en'); $('#d-power').textContent = '+' + +power.toFixed(1) + '%';
    let i = DEEP.findLastIndex(d => m >= d); const k = i > 3 ? 4 : i + (m - DEEP[i]) / (DEEP[i + 1] - DEEP[i]);
    $('#deep').style.setProperty('--at', k / 4); $$('#deep li').forEach((l, n) => l.classList.toggle('on', n <= i));
  };
  const loop = t => {
    if (!seen || still()) { going = false; return; }
    left = Math.min(50, left + (t - was) * 1); was = t;
    while (left >= 16.6) { left -= 16.6; for (let i = 0; i < speed; i++) step(); }
    draw(); requestAnimationFrame(loop);
  };
  const start = () => { if (still()) $('#d-say').textContent = 'Motion is off, so the ship is waiting.'; else if ($('#d-say').textContent.startsWith('Motion')) $('#d-say').textContent = 'Move over the rock to aim.';
    if (!going && seen && !still()) { going = true; was = performance.now(); requestAnimationFrame(loop); } };
  const point = e => { const b = cv.getBoundingClientRect(); aim = { x: e.clientX - b.x, y: e.clientY - b.y }; };
  cv.addEventListener('pointermove', point); cv.addEventListener('pointerdown', point);
  ['pointerleave', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { aim = null; }));
  $('#d-speed').onclick = e => { speed = speed % 3 + 1; e.currentTarget.textContent = 'Speed ×' + speed; };
  $('#d-end').onclick = () => {
    const m = Math.floor(metres()), b = boost(m); power += b; fresh(); draw();
    $('#d-say').textContent = b ? `You reached ${m} m and keep +${b}% power.` : `You reached ${m} m. Power starts at 100 m.`;
  };
  const digObs = new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }); digObs.observe(cv);
  const digSize = new ResizeObserver(size); digSize.observe(cv.parentElement);
  $('#pause').addEventListener('click', start);
}
}
