/* Todo lo de esta hoja es un extra: sin JavaScript el catálogo, las categorías y las fichas siguen funcionando. */
import { pesos, plain, POR_PAGINA } from '../lib/texto';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const root = document.documentElement;
const base = document.body.dataset.base;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;

/* ---------- Ambiente: la página toma el color del perfume que se mira ---------- */
const setAura = (color) => color && root.style.setProperty('--aura', color);
const auraWatcher = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) setAura(entry.target.dataset.aura);
}, { rootMargin: '-48% 0px -48% 0px' });

function dressCards(scope) {
  for (const card of $$('.card[data-aura]', scope)) {
    card.style.setProperty('--mine', card.dataset.aura);
    if (canHover) card.addEventListener('pointerenter', () => setAura(card.dataset.aura));
    else auraWatcher.observe(card);
  }
  for (const img of $$('.ph__img', scope)) {
    if (img.complete || img.fetchPriority === 'high') continue;
    img.classList.add('is-waiting');
    const show = () => { img.classList.add('is-ready'); img.classList.remove('is-waiting'); };
    img.addEventListener('load', show, { once: true });
    img.addEventListener('error', show, { once: true });
  }
}
dressCards(document);

// La foto tocada en el catálogo se transforma en la foto grande de la ficha.
document.addEventListener('click', (event) => {
  const photo = event.target.closest('.card__link, .slide__photo')?.querySelector('.ph') ?? event.target.closest('.card__link .ph');
  if (!photo) return;
  $$('.gallery .ph').forEach((el) => { el.style.viewTransitionName = 'none'; });
  photo.style.viewTransitionName = 'foto';
});
addEventListener('pageshow', (event) => {
  if (event.persisted) $$('.card .ph, .slide .ph').forEach((el) => { el.style.viewTransitionName = ''; });
});

/* ---------- Paneles y avisos ---------- */
document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-open]');
  if (opener) {
    opener.closest('dialog')?.close();
    const dialog = document.getElementById(opener.dataset.open);
    dialog?.showModal();
    dialog?.dispatchEvent(new Event('abrir'));
  }
  const dialog = event.target.closest('dialog');
  if (event.target.closest('[data-close]') || event.target === dialog) dialog?.close();
});

let toastTimer;
function toast(text) {
  const box = $('[data-toast]');
  box.textContent = text;
  box.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('is-on'), 2600);
}

let productsRequest;
const loadProducts = () => (productsRequest ??= fetch(base + 'perfumes.json')
  .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
  .catch((error) => { productsRequest = undefined; throw error; }));

/* ---------- Catálogo: carga progresiva, búsqueda y filtros en el propio navegador ---------- */
const listing = $('[data-listing]');
if (listing) {
  const grid = $('[data-grid]', listing);
  const form = $('[data-filters]', listing);
  const more = $('[data-more]', listing);
  const empty = $('[data-empty]', listing);
  const search = $('.top__search').elements.q;
  const home = listing.dataset.category;
  const params = new URLSearchParams(location.search);
  const filters = { q: params.get('q') ?? '', nota: params.get('nota') ?? '', categoria: home, para: params.get('para') ?? '', familia: params.get('familia') ?? '', marca: params.get('marca') ?? '', orden: params.get('orden') ?? '' };
  let shown = Number(listing.dataset.shown);
  let autoPages = 0;
  let deckRequest;
  let turn = 0;

  // Las tarjetas restantes llegan en un solo archivo y solo cuando de verdad hacen falta.
  const loadDeck = () => (deckRequest ??= Promise.all([
    loadProducts(),
    fetch(base + 'tarjetas/').then((response) => (response.ok ? response.text() : Promise.reject(response.status))),
  ]).then(([products, html]) => {
    const cards = new Map([...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('.card')].map((card) => [card.dataset.id, card]));
    return { products, cards };
  }).catch((error) => { deckRequest = undefined; throw error; }));

  const SORTS = {
    'precio-menor': (a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity),
    'precio-mayor': (a, b) => (b.precio ?? -1) - (a.precio ?? -1),
    nuevos: (a, b) => b.creado.localeCompare(a.creado),
    nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  };

  function matching(products) {
    const words = plain(filters.q).split(/\s+/).filter(Boolean);
    const nota = plain(filters.nota);
    const list = products.filter((p) => (!filters.categoria || p.categoria === filters.categoria)
      && (!filters.para || p.para === filters.para) && (!filters.familia || p.familia === filters.familia) && (!filters.marca || p.marca === filters.marca)
      && (!nota || p.notas.includes(nota)) && words.every((word) => p.buscar.includes(word)));
    return SORTS[filters.orden] ? list.sort(SORTS[filters.orden]) : list;
  }

  function append({ cards }, list) {
    const batch = document.createDocumentFragment();
    for (const p of list) if (cards.has(p.id)) batch.append(document.importNode(cards.get(p.id), true));
    dressCards(batch);
    const first = $('.card__link', batch);
    grid.append(batch);
    return first;
  }

  const nextPage = new IntersectionObserver((entries) => {
    // Tras tres tandas automáticas espera un toque, para poder llegar al pie de página.
    if (entries.some((entry) => entry.isIntersecting) && autoPages < 3) loadMore(true);
  }, { rootMargin: '700px 0px' });
  const watchMore = () => { nextPage.disconnect(); if (!more.hidden) nextPage.observe(more); };

  async function loadMore(automatic) {
    if (more.ariaBusy === 'true') return;
    const mine = turn;
    more.ariaBusy = 'true';
    more.textContent = 'Cargando…';
    try {
      const deck = await loadDeck();
      if (mine !== turn) return;
      const list = matching(deck.products);
      const first = append(deck, list.slice(shown, shown + POR_PAGINA));
      shown = Math.min(shown + POR_PAGINA, list.length);
      autoPages = automatic ? autoPages + 1 : 0;
      more.hidden = shown >= list.length;
      more.textContent = 'Ver más';
      if (!automatic) first?.focus({ preventScroll: true });
      more.ariaBusy = 'false';
      watchMore();
    } catch {
      nextPage.disconnect();
      more.textContent = 'No se pudo cargar. Tocar para reintentar';
      more.ariaBusy = 'false';
    }
  }

  /** Si no hay resultados, la pregunta por WhatsApp ya lleva lo que la persona estaba buscando. */
  const ask = $('[data-ask]', listing);
  function drawAsk() {
    const wanted = filters.q || filters.nota || filters.marca;
    if (ask) ask.href = `https://wa.me/${document.body.dataset.whatsapp}?text=${encodeURIComponent(wanted ? `Hola, ¿tienen «${wanted}»?` : 'Hola, busco un perfume que no veo en el catálogo.')}`;
  }

  function address() {
    const { categoria, ...rest } = filters;
    const query = new URLSearchParams(Object.entries(rest).filter(([, value]) => value));
    return base + (categoria ? `categoria/${categoria}/` : 'catalogo/') + (query.size ? `?${query}` : '');
  }

  function drawControls() {
    for (const select of $$('select', form)) select.value = filters[select.name];
    if (document.activeElement !== search) search.value = filters.q;
    for (const chip of $$('.chip', listing)) {
      if (chip.dataset.category === filters.categoria) chip.setAttribute('aria-current', 'true');
      else chip.removeAttribute('aria-current');
    }
    $('[data-tags]', listing).replaceChildren(...[['q', 'Búsqueda'], ['nota', 'Nota']].filter(([key]) => filters[key]).map(([key, label]) => {
      const tag = Object.assign(document.createElement('button'), { type: 'button', className: 'tag', textContent: `${label}: ${filters[key]} ✕` });
      tag.setAttribute('aria-label', `Quitar ${label.toLowerCase()} ${filters[key]}`);
      tag.addEventListener('click', () => { if (key === 'q') search.value = ''; apply({ [key]: '' }); });
      return tag;
    }));
  }

  async function apply(changes, { remember = true, scroll = false } = {}) {
    Object.assign(filters, changes);
    const mine = ++turn;
    drawControls();
    grid.ariaBusy = 'true';
    try {
      const deck = await loadDeck();
      if (mine !== turn) return;
      const list = matching(deck.products);
      const draw = () => {
        grid.replaceChildren();
        append(deck, list.slice(0, POR_PAGINA));
        shown = Math.min(POR_PAGINA, list.length);
        autoPages = 0;
        more.hidden = shown >= list.length;
        more.textContent = 'Ver más';
        more.ariaBusy = 'false';
        empty.hidden = list.length > 0;
        drawAsk();
        $('[data-result-count]', listing).textContent = list.length;
        const heading = $('.listing__head h1', listing);
        if (heading) heading.textContent = $('.chip[aria-current]', listing)?.dataset.category ? $('.chip[aria-current]', listing).textContent : 'Todos los perfumes';
        const intro = $('.listing__intro', listing);
        if (intro) intro.hidden = filters.categoria !== home;
        grid.ariaBusy = 'false';
      };
      if (remember) history.replaceState(null, '', address());
      draw();
      watchMore();
      if (scroll || listing.getBoundingClientRect().top < 0) listing.scrollIntoView({ block: 'start' });
    } catch {
      grid.ariaBusy = 'false';
      toast('No se pudo cargar. Revisa tu conexión.');
    }
  }

  document.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const chip = event.target.closest('.chip');
    const note = event.target.closest('.note');
    if (chip) { event.preventDefault(); apply({ categoria: chip.dataset.category }); }
    if (note) { event.preventDefault(); apply({ nota: note.dataset.note, q: '', para: '', familia: '', marca: '', categoria: '' }, { scroll: true }); }
  });
  more.addEventListener('click', (event) => { event.preventDefault(); loadMore(false); });
  $('[data-clear]', listing).addEventListener('click', () => { search.value = ''; apply({ q: '', nota: '', para: '', familia: '', marca: '', categoria: '' }); });
  form.addEventListener('change', (event) => apply({ [event.target.name]: event.target.value }));

  let typing;
  const runSearch = () => { clearTimeout(typing); apply({ q: search.value.trim() }, { scroll: true }); };
  search.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(runSearch, 300); });
  search.form.addEventListener('submit', (event) => { event.preventDefault(); runSearch(); search.blur(); });

  if (filters.q || filters.nota || filters.para || filters.familia || filters.marca || filters.orden) apply({}, { remember: false });
  else watchMore();
}

/* ---------- Portada: frasco que rocía y suelta sus notas ---------- */
const stage = $('[data-stage]');
if (stage) {
  const slides = $$('[data-slide]', stage);
  const rail = $('[data-rail]', stage);
  let current = 0;
  const mist = startMist($('[data-mist]', stage), $('[data-spray]', stage), $('[data-mist-words]', stage));

  const go = (index) => {
    slides[current].hidden = true;
    current = index;
    const slide = slides[current];
    slide.hidden = false;
    slide.classList.remove('is-in');
    void slide.offsetWidth;
    slide.classList.add('is-in');
    setAura(slide.dataset.aura);
    $$('button', rail).forEach((button, i) => (i === index ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current')));
    mist?.spray(slide);
  };
  if (rail) {
    rail.addEventListener('click', (event) => {
      const button = event.target.closest('[data-go]');
      if (button) go(Number(button.dataset.go));
    });
  }
  if (mist) {
    $('[data-spray]', stage).addEventListener('click', () => mist.spray(slides[current]));
    if (!calm) setTimeout(() => mist.spray(slides[current]), 900);
  }
  new IntersectionObserver(([entry]) => entry.isIntersecting && setAura(slides[current].dataset.aura), { threshold: 0.4 }).observe(stage);
}

function startMist(canvas, button, words) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const drops = [];
  let running = false;
  let puff;

  // Una gota difusa ya dibujada se copia cientos de veces: mucho más liviano que un degradado por gota.
  function makePuff(color) {
    puff = new OffscreenCanvas(96, 96);
    const p = puff.getContext('2d');
    const shade = p.createRadialGradient(48, 48, 0, 48, 48, 48);
    // Cada color se desvanece hacia sí mismo: con «transparent» los bordes saldrían grises.
    shade.addColorStop(0, `${color}d0`);
    shade.addColorStop(0.4, `${color}58`);
    shade.addColorStop(1, `${color}00`);
    p.fillStyle = shade;
    p.fillRect(0, 0, 96, 96);
  }

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += 1;
      if (d.age < 0) continue;
      const life = d.age / d.life;
      if (life >= 1) { drops.splice(i, 1); continue; }
      d.vx *= 0.955;
      d.vy = d.vy * 0.955 - 0.012 * d.scale;
      d.x += d.vx + Math.sin((d.age + d.seed) / 26) * 0.25 * d.scale;
      d.y += d.vy;
      const size = d.size * (0.35 + life * 2.4);
      ctx.globalAlpha = d.alpha * Math.min(1, d.age / 6) * (1 - life) ** 1.4;
      ctx.drawImage(puff, d.x - size / 2, d.y - size / 2, size, size);
    }
    running = drops.length > 0;
    if (running) requestAnimationFrame(frame);
  }

  return {
    spray(slide) {
      const box = canvas.getBoundingClientRect();
      const nozzle = $('.spray__dot', button).getBoundingClientRect();
      const scale = Math.min(devicePixelRatio, 1.5);
      if (!calm && window.OffscreenCanvas) {
        if (!drops.length) {
          canvas.width = box.width * scale;
          canvas.height = box.height * scale;
        }
        makePuff(slide.dataset.aura);
        const x = (nozzle.left - box.left) * scale;
        const y = (nozzle.top + nozzle.height / 2 - box.top) * scale;
        const reach = Math.min(box.width, 720) / 44;
        for (let i = 0; i < 230 && drops.length < 700; i++) {
          const angle = Math.PI * (0.98 + (Math.random() - 0.5) * 0.34) - 0.12;
          const speed = (0.25 + Math.random()) * reach * scale;
          drops.push({
            x, y, vx: Math.cos(angle) * speed, vy: -Math.sin(angle) * speed + speed * 0.22, scale,
            size: (8 + Math.random() ** 2 * 90) * scale, alpha: 0.12 + Math.random() * 0.3,
            life: 90 + Math.random() * 150, age: -Math.random() * 26, seed: Math.random() * 200,
          });
        }
        if (!running) { running = true; requestAnimationFrame(frame); }
      }
      const notes = slide.dataset.notes.split('|').filter(Boolean).sort(() => Math.random() - 0.5).slice(0, 5);
      words.replaceChildren(...notes.map((note, i) => {
        const span = document.createElement('span');
        span.textContent = note;
        // Una sola palabra (la marca) sube justo por encima del frasco.
        const single = notes.length === 1 && $('.ph', slide);
        if (single) span.className = 'is-single';
        span.style.left = single ? '' : `${[24, 66, 40, 20, 62][i]}%`;
        span.style.top = single ? `${single.getBoundingClientRect().top - words.getBoundingClientRect().top - 34}px` : `${[20, 34, 6, 48, 60][i]}%`;
        span.style.setProperty('--d', `${0.35 + i * 0.22}s`);
        span.style.setProperty('--x', `${-30 - Math.random() * 40}px`);
        span.style.setProperty('--y', `${-40 - Math.random() * 40}px`);
        return span;
      }));
    },
  };
}

/* ---------- El aroma de hoy: vidrio empañado que se limpia con el dedo ---------- */
const today = $('[data-today]');
if (today) {
  // Se prepara cuando está por aparecer en pantalla.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    loadProducts().then(startToday).catch(() => { today.hidden = true; });
  }, { rootMargin: '900px 0px' });
  near.observe(today);
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function startToday(products) {
  const options = products.filter((p) => p.grande && !p.agotado).sort((a, b) => (a.id < b.id ? -1 : 1));
  const date = new Date();
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  // Un paso sin divisores comunes recorre todo el catálogo antes de repetir un perfume.
  let step = 7;
  while (gcd(step, options.length) !== 1) step += 1;
  const p = options[(day * step) % options.length];
  const link = `${base}producto/${p.slug}/`;
  const frame = $('[data-today-frame]', today);
  frame.classList.toggle('ph--paper', p.papel);
  $('[data-today-name]', today).append(Object.assign(document.createElement('a'), { href: link, textContent: p.completo }));
  $('[data-today-text]', today).textContent = p.frase || p.tipo;
  $('[data-today-price]', today).textContent = p.precio ? pesos(p.precio) : 'Consulta el precio';
  $('[data-today-link]', today).href = link;
  today.dataset.aura = p.color;
  auraWatcher.observe(today);

  const canvas = $('[data-fog]', today);
  const photo = $('[data-today-photo]', today);
  const answer = $('[data-answer]', today);
  const hint = $('[data-fog-hint]', today);
  const button = $('[data-reveal]', today);
  const ctx = canvas.getContext('2d');
  const key = 'aroma-de-hoy';
  const stamp = `${day}-${p.id}`;
  const probe = new OffscreenCanvas(20, 20).getContext('2d', { willReadFrequently: true });
  let touched = false;
  let last = null;
  let moves = 0;

  const remember = () => { try { localStorage.setItem(key, stamp); } catch { /* modo privado */ } };
  const known = (() => { try { return localStorage.getItem(key) === stamp; } catch { return false; } })();

  function paintFog() {
    if (touched) return;
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (!size) return;
    canvas.width = canvas.height = size;
    ctx.fillStyle = '#ece8e2';
    if (p.papel) ctx.fillStyle = getComputedStyle(frame).backgroundColor; // Vapor del mismo tono que el panel.
    ctx.fillRect(0, 0, size, size);
    if (photo.complete && photo.naturalWidth) {
      // La foto reducida a unos pocos puntos y ampliada: se adivina la silueta, no el perfume.
      const tiny = new OffscreenCanvas(9, 9);
      const side = Math.min(photo.naturalWidth, photo.naturalHeight);
      tiny.getContext('2d').drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, 0, 0, 9, 9);
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.5;
      ctx.drawImage(tiny, 1, 1, 7, 7, 0, 0, size, size);
    }
    for (let i = 0; i < 420; i++) {
      const r = (Math.random() ** 3 * 5 + 0.8) * (size / 460);
      ctx.globalAlpha = 0.16 + Math.random() * 0.3;
      ctx.fillStyle = i % 3 ? '#fff' : today.dataset.aura;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function reveal(animated = true) {
    canvas.classList.add('is-clear');
    hint.hidden = true;
    button.hidden = true;
    $('[data-tease]', today).hidden = true;
    answer.hidden = false;
    if (animated) answer.classList.add('is-in');
    remember();
  }

  function wipe(event) {
    const box = canvas.getBoundingClientRect();
    const scale = canvas.width / box.width;
    const point = [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
    touched = true;
    hint.classList.add('sr');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = canvas.width * 0.17;
    ctx.beginPath();
    ctx.moveTo(...(last ?? point));
    ctx.lineTo(...point);
    ctx.stroke();
    last = point;
    if (++moves % 10 === 0) {
      probe.clearRect(0, 0, 20, 20);
      probe.drawImage(canvas, 0, 0, 20, 20);
      const pixels = probe.getImageData(0, 0, 20, 20).data;
      let clear = 0;
      for (let i = 3; i < pixels.length; i += 4) clear += pixels[i] < 90;
      if (clear > 400 * 0.42) reveal();
    }
  }

  if (known) reveal(false);
  else {
    if (canHover) hint.textContent = 'Pasa el cursor por el vidrio';
    paintFog();
    photo.addEventListener('load', paintFog);
    new ResizeObserver(paintFog).observe(canvas);
    canvas.addEventListener('pointermove', (event) => { if (canHover || event.pressure > 0 || event.pointerType === 'touch') wipe(event); });
    canvas.addEventListener('pointerdown', wipe);
    for (const type of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(type, () => { last = null; });
    button.addEventListener('click', () => reveal());
  }
  photo.src = p.grande;
}

/* ---------- Tu aroma ideal ---------- */
const quiz = $('[data-quiz]');
if (quiz) {
  const FAMILY_HINTS = {
    floral: 'Flores recién cortadas', citrico: 'Frutas cítricas', citrica: 'Frutas cítricas', amaderado: 'Maderas y bosque', amaderada: 'Maderas y bosque',
    oriental: 'Especias y ámbar', ambar: 'Especias y ámbar', dulce: 'Vainilla y postres', gourmand: 'Vainilla y postres', acuatico: 'Mar y aire limpio',
    acuatica: 'Mar y aire limpio', fresco: 'Ropa limpia y brisa', frutal: 'Frutas maduras', aromatico: 'Hierbas y lavanda', aromatica: 'Hierbas y lavanda', cuero: 'Cuero y tabaco',
  };
  const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' });

  document.getElementById('quiz').addEventListener('abrir', async () => {
    quiz.replaceChildren(el('p', 'quiz__steps', 'Preparando las preguntas…'));
    try {
      const products = (await loadProducts()).filter((p) => !p.agotado);
      ask(products, questionsFor(products), 0, {});
    } catch {
      quiz.replaceChildren(el('p', 'quiz__steps', 'No se pudo cargar. Revisa tu conexión y ábrelo de nuevo.'));
    }
  });

  // Solo se pregunta por lo que de verdad distingue a los perfumes del catálogo.
  function questionsFor(products) {
    const values = (key) => [...new Set(products.map((p) => p[key]).filter(Boolean))];
    const list = [];
    if (values('para').length > 1) list.push({ key: 'para', text: '¿Para quién es?', options: values('para').map((v) => [v, v]) });
    if (values('tipo').length > 1) list.push({ key: 'tipo', text: '¿Qué estás buscando?', options: values('tipo').map((v) => [v, v]) });
    if (values('familia').length > 1) list.push({ key: 'familia', text: '¿Qué olor te atrapa primero?', options: values('familia').slice(0, 8).map((v) => [v, FAMILY_HINTS[plain(v)] ?? v]) });
    if (values('ocasion').length > 1) list.push({ key: 'ocasion', text: '¿Cuándo lo vas a usar?', options: values('ocasion').slice(0, 6).map((v) => [v, v]) });
    if (values('intensidad').length > 1) list.push({ key: 'intensidad', text: '¿Qué tanto quieres que se note?', options: [[1.5, 'Solo de cerca'], [3, 'Lo justo'], [4.5, 'Que deje huella']] });
    const range = budget(products);
    if (range) list.push({ key: 'precio', text: '¿Cuánto quieres invertir?', options: range });
    return list;
  }

  /** Parte el catálogo en tres rangos de precio con una cantidad parecida de perfumes. */
  function budget(products) {
    const prices = products.map((p) => p.precio).filter(Boolean).sort((a, b) => a - b);
    if (prices.length < 9) return null;
    const [low, high] = [1, 2].map((n) => Math.round(prices[Math.floor((prices.length * n) / 3)] / 10000) * 10000);
    if (low === high) return null;
    return [[[0, low], `Hasta ${pesos(low)}`], [[low, high], `Entre ${pesos(low)} y ${pesos(high)}`], [[high, Infinity], `Más de ${pesos(high)}`]];
  }

  function ask(products, questions, step, answers) {
    if (step === questions.length) return results(products, answers);
    const { key, text, options } = questions[step];
    const title = el('p', 'quiz__q', text);
    title.tabIndex = -1;
    const box = el('div', 'quiz__options');
    for (const [value, label] of [...options, [null, 'Me da igual']]) {
      const button = el('button', '', label);
      button.type = 'button';
      button.addEventListener('click', () => ask(products, questions, step + 1, { ...answers, [key]: value }));
      box.append(button);
    }
    quiz.replaceChildren(el('p', 'quiz__steps', `Pregunta ${step + 1} de ${questions.length}`), title, box);
    title.focus();
  }

  function results(products, answers) {
    const ranked = products.map((p) => {
      let score = 0;
      const why = [];
      if (answers.para) {
        if (p.para === answers.para) score += 3;
        else if (p.para === 'Unisex' || answers.para === 'Unisex') score += 1.5;
        else if (p.para) score -= 6;
      }
      if (answers.tipo) score += p.tipo === answers.tipo ? 5 : -5;
      if (answers.precio) score += p.precio >= answers.precio[0] && p.precio <= answers.precio[1] ? 4 : -4;
      if (answers.familia && p.familia === answers.familia) { score += 4; why.push(p.familia.toLowerCase()); }
      if (answers.ocasion && p.ocasion === answers.ocasion) { score += 2; why.push(p.ocasion.toLowerCase()); }
      if (answers.intensidad && p.intensidad) score += 2 - Math.abs(p.intensidad - answers.intensidad);
      // Entre iguales decide el azar: repetir el juego muestra otros perfumes.
      return { p, score: score + Math.random() * 0.4, why };
    }).sort((a, b) => b.score - a.score).slice(0, 3);

    const title = el('p', 'quiz__q', 'Estos son para ti');
    title.tabIndex = -1;
    const list = el('div', 'quiz__results');
    ranked.forEach(({ p, why }, i) => {
      const link = el('a', 'match');
      link.href = `${base}producto/${p.slug}/`;
      link.style.setProperty('--i', i);
      const img = el('img', '');
      img.alt = '';
      img.width = 80;
      img.height = 100;
      if (p.mini) img.src = p.mini;
      const text = el('div', '');
      text.append(el('b', '', p.nombre), el('span', '', [p.marca, ...why].filter(Boolean).join(', ')), document.createElement('br'), el('span', '', p.precio ? pesos(p.precio) : 'Consulta el precio'));
      link.append(img, text);
      list.append(link);
    });
    setAura(ranked[0]?.p.color);
    const again = el('button', 'btn btn--soft', 'Empezar de nuevo');
    again.type = 'button';
    again.addEventListener('click', () => ask(products, questionsFor(products), 0, {}));
    quiz.replaceChildren(title, list, again);
    title.focus();
  }
}

/* ---------- Pedido por WhatsApp ---------- */
const ORDER_KEY = `pedido:${base}`;
const readOrder = () => { try { return JSON.parse(localStorage.getItem(ORDER_KEY)) ?? []; } catch { return []; } };
const order = {
  items: readOrder(),
  save() { try { localStorage.setItem(ORDER_KEY, JSON.stringify(this.items)); } catch { /* modo privado */ } drawOrder(); },
  add(p, variant) {
    const found = this.items.find((item) => item.id === p.id && item.variant === (variant?.nombre ?? ''));
    if (found) found.qty = Math.min(found.qty + 1, 99);
    else this.items.push({ id: p.id, variant: variant?.nombre ?? '', qty: 1, ...details(p, variant) });
    this.save();
  },
};
const details = (p, variant) => ({ slug: p.slug, name: p.completo, image: p.mini, price: variant ? variant.precio : p.precio });

function drawOrder() {
  const { items } = order;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const badge = $('[data-count]');
  badge.hidden = count === 0;
  badge.textContent = count;
  $('[data-order-empty]').hidden = count > 0;
  $('[data-order-foot]').hidden = count === 0;

  $('[data-order]').replaceChildren(...items.map((item) => {
    const line = $('#tpl-order').content.cloneNode(true);
    if (item.image) $('.line__img', line).src = item.image;
    Object.assign($('.line__name', line), { href: `${base}producto/${item.slug}/`, textContent: item.name });
    $('.line__variant', line).textContent = item.variant;
    $('.line__price', line).textContent = item.price ? pesos(item.price * item.qty) : 'Precio por confirmar';
    $('output', line).textContent = item.qty;
    $('[data-more-units]', line).addEventListener('click', () => { item.qty = Math.min(item.qty + 1, 99); order.save(); });
    $('[data-less]', line).addEventListener('click', () => { item.qty -= 1; order.items = order.items.filter((i) => i.qty > 0); order.save(); });
    return line;
  }));

  const sum = items.reduce((total, item) => total + (item.price ?? 0) * item.qty, 0);
  const pending = items.some((item) => !item.price);
  const total = [sum && pesos(sum), pending && 'por confirmar'].filter(Boolean).join(' + ');
  $('[data-total]').textContent = total;
  const { whatsapp, greeting } = document.body.dataset;
  const lines = items.map((item) => `• ${item.qty} × ${item.name}${item.variant ? ` (${item.variant})` : ''}: ${item.price ? pesos(item.price * item.qty) : 'precio por confirmar'}`);
  const send = $('[data-send]');
  send.hidden = !whatsapp;
  send.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent([greeting, '', ...lines, '', `Total: ${total}`].join('\n'))}`;
}
drawOrder();
addEventListener('storage', (event) => { if (event.key === ORDER_KEY) { order.items = readOrder(); drawOrder(); } });

// Lo tocado se anota antes de cargar los precios: si la persona cambia de página enseguida, se agrega en la siguiente.
const WAITING_KEY = `por-agregar:${base}`;
const waiting = {
  read() { try { return JSON.parse(sessionStorage.getItem(WAITING_KEY)) ?? []; } catch { return this.memory ?? []; } },
  write(list) { this.memory = list; try { sessionStorage.setItem(WAITING_KEY, JSON.stringify(list)); } catch { /* modo privado */ } },
};
async function addWaiting() {
  const products = await loadProducts();
  const list = waiting.read();
  waiting.write([]);
  let last;
  for (const { id, variant } of list) {
    const p = products.find((item) => item.id === id && !item.agotado);
    if (!p) continue;
    order.add(p, p.presentaciones.find((v) => v.nombre === variant) ?? p.presentaciones[0]);
    last = p;
  }
  return last;
}
if (waiting.read().length) addWaiting().catch(() => {});

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-add]');
  if (!button) return;
  const wanted = { id: button.dataset.add, variant: (button.closest('.buy') && $('[name=variant]:checked')?.value) ?? '' };
  waiting.write([...waiting.read(), wanted]);
  try {
    const p = await addWaiting();
    if (!p) return;
    const badge = $('[data-count]');
    badge.classList.remove('bump');
    void badge.offsetWidth;
    badge.classList.add('bump');
    toast(`${p.nombre} está en tu pedido`);
  } catch {
    toast('No se pudo agregar. Revisa tu conexión.');
  }
});

// Al abrir el pedido se revisan los precios: pudieron cambiar desde la última visita.
document.getElementById('pedido').addEventListener('abrir', async () => {
  if (!order.items.length) return;
  try {
    const products = new Map((await loadProducts()).map((p) => [p.id, p]));
    const before = order.items.length;
    order.items = order.items.filter((item) => {
      const p = products.get(item.id);
      const variant = p?.presentaciones.find((v) => v.nombre === item.variant);
      if (!p || p.agotado || (item.variant && !variant)) return false;
      Object.assign(item, details(p, variant));
      return true;
    });
    if (order.items.length < before) toast('Quitamos perfumes que ya no están disponibles');
    order.save();
  } catch { /* sin conexión se muestran los precios guardados */ }
});

/* ---------- Ficha de producto ---------- */
const track = $('[data-track]');
if (track) {
  const thumbs = $$('[data-thumb]');
  const photos = $$('.ph', track);
  thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => track.scrollTo({ left: photos[i].offsetLeft - photos[0].offsetLeft, behavior: calm ? 'auto' : 'smooth' })));
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const index = photos.indexOf(entry.target);
      thumbs.forEach((thumb, i) => (i === index ? thumb.setAttribute('aria-current', 'true') : thumb.removeAttribute('aria-current')));
    }
  }, { root: track, threshold: 0.6 });
  if (thumbs.length) photos.forEach((photo) => seen.observe(photo));
}
$$('[name=variant]').forEach((radio) => radio.addEventListener('change', () => { $('[data-price] .price').textContent = radio.dataset.label; }));

const skin = $('[data-skin]');
if (skin) {
  const range = $('input', skin);
  const output = $('output', skin);
  const layers = Object.fromEntries($$('[data-layer]', skin).map((layer) => [layer.dataset.layer, layer]));
  const bell = (t, peak, width) => Math.exp(-((Math.log(t + 0.12) - Math.log(peak)) ** 2) / width);
  const strength = {
    salida: (h) => Math.exp(-h / 0.45),
    corazon: (h) => bell(h, 1.4, 1.5),
    fondo: (h) => 1 / (1 + Math.exp(-(h - 2.6) * 1.3)) * (h > 5 ? 1 - (h - 5) * 0.09 : 1),
  };
  const label = (min) => {
    if (min === 0) return 'Recién aplicado';
    if (min < 60) return `A los ${min} minutos`;
    const hours = Math.floor(min / 60);
    const rest = min % 60;
    return `A ${hours === 1 ? 'la hora' : `las ${hours} horas`}${rest ? ` y ${rest} min` : ''}`;
  };
  const update = () => {
    // El recorrido no es lineal: los primeros minutos ocupan más espacio porque ahí cambia todo.
    const minutes = Math.round(480 * (range.value / 480) ** 1.8 / 5) * 5;
    for (const [name, layer] of Object.entries(layers)) layer.style.setProperty('--level', (0.06 + strength[name](minutes / 60) * 0.94).toFixed(3));
    output.textContent = label(minutes);
    range.setAttribute('aria-valuetext', output.textContent);
  };
  range.addEventListener('input', update);
  update();

  // La primera vez que se ve, el tiempo avanza solo un momento para mostrar cómo funciona.
  if (!calm) {
    const demo = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      demo.disconnect();
      const start = performance.now();
      let stop = false;
      for (const type of ['pointerdown', 'keydown']) range.addEventListener(type, () => { stop = true; }, { once: true });
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / 3200);
        if (stop) return;
        range.value = 250 * (1 - (1 - progress) ** 3);
        update();
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    demo.observe($('.skin__layers', skin));
  }
}

/* ---------- Instalable y disponible sin conexión ---------- */
if ('serviceWorker' in navigator && isSecureContext && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register(base + 'sw.js').catch(() => {}));
