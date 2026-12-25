/** Estado del panel: contenido cargado, cambios pendientes y publicación. */
import { plain, slugify, type Categoria, type Producto } from '../lib/texto';
import { clearDraft, readDraft, saveDraft } from './borrador';
import { GitHub, GitHubError, type Change, type Entry, type Repo } from './github';
import { nameFromFile, preparePhoto } from './imagen';

export type Ajustes = Record<string, string | boolean>;
interface Contenido { ajustes: Ajustes; categorias: Categoria[]; productos: Producto[] }
interface Borrador extends Contenido { base: string; versions: Record<string, string>; photos: [string, Blob][]; restored: [string, string][] }

const { base: BASE = '/', owner = '', repo = '', branch = '', folder = '' } = document.body.dataset;
const FILES = ['ajustes', 'categorias', 'productos'] as const;
const print = (data: unknown) => `${JSON.stringify(data, null, 2)}\n`;

export const place = { owner, repo };

class Panel {
  github = $state.raw<GitHub | null>(null);
  ajustes = $state<Ajustes>({});
  categorias = $state<Categoria[]>([]);
  productos = $state<Producto[]>([]);
  phase = $state<'cerrado' | 'cargando' | 'abierto'>('cerrado');
  publishing = $state('');
  live = $state('');
  notice = $state<{ text: string; error: boolean } | null>(null);

  private original = $state('');
  private originalFiles: Record<string, string> = {};
  private base = '';
  private versions: Record<string, string> = {};
  private photos = new Map<string, Blob>();
  private restored = new Map<string, string>();
  private thumbs: Record<string, string> = {};
  private urls = new Map<string, Promise<string>>();
  private noticeTimer = 0;
  private draftTimer = 0;

  private files = () => ({ ajustes: print(this.ajustes), categorias: print(this.categorias), productos: print(this.productos) });
  private snapshot = () => JSON.stringify([this.ajustes, this.categorias, this.productos]);
  dirty = $derived(this.phase === 'abierto' && this.snapshot() !== this.original);

  say(text: string, error = false) {
    clearTimeout(this.noticeTimer);
    this.notice = { text, error };
    this.noticeTimer = window.setTimeout(() => { this.notice = null; }, error ? 9000 : 3200);
  }

  async open(token: string, where: { owner: string; repo: string }) {
    this.phase = 'cargando';
    try {
      const github = new GitHub(token, { ...where, branch, folder } satisfies Repo);
      await github.connect();
      await this.load(github, await github.head());
      this.github = github;
      this.phase = 'abierto';
      fetch(`${BASE}admin/fotos.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((map) => { this.thumbs = map; }).catch(() => {});
      await this.recoverDraft();
    } catch (error) {
      this.phase = 'cerrado';
      throw error;
    }
  }

  close() {
    this.github = null;
    this.phase = 'cerrado';
    this.productos = [];
    this.photos.clear();
    this.urls.clear();
  }

  private async load(github: GitHub, sha: string) {
    const [ajustes, categorias, productos, entries] = await Promise.all([
      github.read<Ajustes>('ajustes.json', sha), github.read<Categoria[]>('categorias.json', sha), github.read<Producto[]>('productos.json', sha), github.list('', sha),
    ]);
    Object.assign(this, { ajustes, categorias, productos, base: sha, versions: this.versionsOf(entries) });
    this.original = this.snapshot();
    this.originalFiles = this.files();
  }

  private versionsOf = (entries: Entry[]) => Object.fromEntries(entries.filter((e) => FILES.some((f) => e.name === `${f}.json`)).map((e) => [e.name, e.sha]));

  /* ---------- Borrador ---------- */

  autosave() {
    clearTimeout(this.draftTimer);
    this.draftTimer = window.setTimeout(() => {
      const draft: Borrador = {
        ajustes: $state.snapshot(this.ajustes), categorias: $state.snapshot(this.categorias), productos: $state.snapshot(this.productos) as Producto[],
        base: this.base, versions: this.versions, photos: [...this.photos], restored: [...this.restored],
      };
      (this.dirty ? saveDraft(draft) : clearDraft()).catch(() => {});
    }, 600);
  }

  private async recoverDraft() {
    const draft = await readDraft<Borrador>().catch(() => undefined);
    if (!draft) return;
    if (JSON.stringify(draft.versions) !== JSON.stringify(this.versions)) {
      // El sitio cambió desde otro dispositivo: mezclar a ciegas podría borrar trabajo publicado.
      if (!confirm('Tienes cambios sin publicar en este dispositivo, pero el catálogo cambió desde otro lugar.\n\nAceptar: recuperar tus cambios (reemplazarán lo publicado después).\nCancelar: descartarlos y seguir con lo publicado.')) return void clearDraft();
    }
    this.photos = new Map(draft.photos);
    this.restored = new Map(draft.restored);
    Object.assign(this, { ajustes: draft.ajustes, categorias: draft.categorias, productos: draft.productos });
    this.say('Recuperamos los cambios que no habías publicado.');
  }

  async discard() {
    this.phase = 'cargando';
    try {
      this.photos.clear();
      this.restored.clear();
      await clearDraft();
      await this.load(this.github!, await this.github!.head());
      this.say('Volviste a lo que está publicado.');
    } catch (error) {
      this.say((error as Error).message, true);
    } finally {
      this.phase = 'abierto';
    }
  }

  /* ---------- Fotos ---------- */

  photoUrl(name: string): Promise<string> {
    if (!this.urls.has(name)) {
      const pending = this.photos.get(name);
      const url = pending ? Promise.resolve(URL.createObjectURL(pending))
        : this.thumbs[name] ? Promise.resolve(this.thumbs[name]!)
        : this.github!.readPhoto(name, this.base).then((blob) => URL.createObjectURL(blob));
      this.urls.set(name, url.catch(() => { this.urls.delete(name); return ''; }));
    }
    return this.urls.get(name)!;
  }

  async addPhotos(files: Iterable<File>, use: (name: string, file: File) => void) {
    const list = [...files];
    let done = 0;
    for (const file of list) {
      this.say(`Preparando foto ${done + 1} de ${list.length}…`);
      try {
        const { name, blob } = await preparePhoto(file);
        this.photos.set(name, blob);
        use(name, file);
        done += 1;
      } catch (error) {
        this.say((error as Error).message, true);
        await new Promise((resume) => { setTimeout(resume, 2500); });
      }
    }
    if (done) this.say(done === 1 ? 'Foto lista. Falta publicar.' : `${done} fotos listas. Falta publicar.`);
  }

  /* ---------- Productos ---------- */

  newProduct(name = '', photo = ''): Producto {
    const product: Producto = {
      id: crypto.randomUUID().slice(0, 8), nombre: name, slug: '', slugsAnteriores: [], marca: '', categoria: '', frase: '', descripcion: '', precio: null, precioAnterior: null,
      presentaciones: [], para: '', familia: '', ocasion: '', intensidad: null, salida: [], corazon: [], fondo: [], visible: false, destacado: false, agotado: false,
      fotos: photo ? [{ archivo: photo, alt: '' }] : [], seoTitulo: '', seoDescripcion: '', creado: new Date().toISOString().slice(0, 10),
    };
    this.productos.unshift(product);
    return this.productos[0]!;
  }

  productsFromPhotos = (files: Iterable<File>) => this.addPhotos(files, (photo, file) => { this.newProduct(nameFromFile(file), photo); });

  duplicate(product: Producto): Producto {
    const copy = { ...($state.snapshot(product) as Producto), id: crypto.randomUUID().slice(0, 8), nombre: `${product.nombre} (copia)`, slug: '', slugsAnteriores: [], visible: false, creado: new Date().toISOString().slice(0, 10) };
    this.productos.splice(this.productos.indexOf(product) + 1, 0, copy);
    return this.productos.find((p) => p.id === copy.id)!;
  }

  /** Completa direcciones únicas y guarda las anteriores para que los enlaces compartidos no se rompan. */
  private settleSlugs() {
    const before = new Map((JSON.parse(this.originalFiles.productos!) as Producto[]).map((p) => [p.id, p.slug]));
    const used = new Set<string>();
    for (const p of this.productos) {
      const wanted = slugify(p.slug || [p.nombre, plain(p.nombre).includes(plain(p.marca)) ? '' : p.marca].join(' '));
      let slug = wanted;
      for (let n = 2; used.has(slug); n += 1) slug = `${wanted}-${n}`;
      used.add(slug);
      p.slug = slug;
      const old = before.get(p.id);
      if (old && old !== slug && !p.slugsAnteriores.includes(old)) p.slugsAnteriores.push(old);
      p.slugsAnteriores = p.slugsAnteriores.filter((s) => s !== slug);
    }
    for (const c of this.categorias) c.slug ||= slugify(c.nombre);
  }

  problems(): string[] {
    const list: string[] = [];
    if (!String(this.ajustes.nombre ?? '').trim()) list.push('Escribe el nombre del negocio en Ajustes.');
    if (!String(this.ajustes.titulo ?? '').trim()) list.push('Escribe el título de la portada en Ajustes.');
    for (const p of this.productos) if (!p.nombre.trim()) list.push('Hay un perfume sin nombre.');
    for (const p of this.productos) if (p.presentaciones.some((v) => !v.nombre.trim())) list.push(`«${p.nombre}» tiene una presentación sin tamaño.`);
    if (this.categorias.some((c) => !c.nombre.trim())) list.push('Hay una categoría sin nombre.');
    return [...new Set(list)];
  }

  /* ---------- Publicar ---------- */

  async publish() {
    const [problem] = this.problems();
    if (problem) return this.say(problem, true);
    const github = this.github!;
    this.publishing = 'Revisando…';
    try {
      const head = await github.head();
      if (head !== this.base) {
        const current = this.versionsOf(await github.list('', head));
        if (JSON.stringify(current) !== JSON.stringify(this.versions)
          && !confirm('Alguien publicó otros cambios mientras editabas.\n\nAceptar: publicar los tuyos encima.\nCancelar: no publicar todavía.')) return;
      }
      this.settleSlugs();
      const files = this.files();
      const changes: Change[] = FILES.filter((name) => files[name] !== this.originalFiles[name]).map((name) => ({ path: `${name}.json`, text: files[name] }));
      const used = new Set([...this.productos.flatMap((p) => p.fotos.map((f) => f.archivo)), String(this.ajustes.logo ?? '')]);
      const existing = new Set((await github.list('fotos', head)).filter((e) => e.type === 'file' && !e.name.startsWith('.')).map((e) => e.name));
      for (const [name, blob] of this.photos) if (used.has(name)) changes.push({ path: `fotos/${name}`, blob });
      for (const [name, sha] of this.restored) if (used.has(name) && !existing.has(name)) changes.push({ path: `fotos/${name}`, sha });
      const before = new Set([...(JSON.parse(this.originalFiles.productos!) as Producto[]).flatMap((p) => p.fotos.map((f) => f.archivo)), String((JSON.parse(this.originalFiles.ajustes!) as Ajustes).logo ?? '')]);
      for (const name of before) if (name && !used.has(name) && existing.has(name)) changes.push({ path: `fotos/${name}`, sha: null });
      if (!changes.length) return this.say('No hay cambios por publicar.');

      const sha = await github.publish(head, this.summary(), changes, (done, total) => { this.publishing = `Subiendo foto ${done + 1} de ${total}…`; });
      this.base = sha;
      this.versions = this.versionsOf(await github.list('', sha));
      this.original = this.snapshot();
      this.originalFiles = files;
      this.photos.clear();
      this.restored.clear();
      await clearDraft().catch(() => {});
      this.say('Guardado. El sitio se actualiza en uno o dos minutos.');
      void this.watch(sha);
    } catch (error) {
      const conflict = error instanceof GitHubError && error.status === 422;
      this.say(conflict ? 'Alguien publicó en este mismo momento. Vuelve a tocar Publicar.' : (error as Error).message, true);
    } finally {
      this.publishing = '';
    }
  }

  private summary(): string {
    const before = new Map((JSON.parse(this.originalFiles.productos!) as Producto[]).map((p) => [p.id, JSON.stringify(p)]));
    const added = this.productos.filter((p) => !before.has(p.id)).length;
    const changed = this.productos.filter((p) => before.has(p.id) && before.get(p.id) !== JSON.stringify(p)).length;
    const removed = [...before.keys()].filter((id) => !this.productos.some((p) => p.id === id)).length;
    const count = (total: number, word: string) => total && `${total} ${word}${total === 1 ? '' : 's'}`;
    const parts = [count(added, 'nuevo'), count(changed, 'editado'), count(removed, 'borrado')].filter(Boolean);
    return `Catálogo: ${parts.join(', ') || 'ajustes y orden'}`;
  }

  /** Consulta el sitio hasta que muestre la versión recién publicada. */
  private async watch(sha: string) {
    this.live = 'Publicando el sitio…';
    for (let i = 0; i < 40; i += 1) {
      await new Promise((resume) => { setTimeout(resume, 8000); });
      if (this.base !== sha) return;
      const seen = await fetch(`${BASE}version.json?${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
      if (seen?.version === sha) { this.live = ''; return this.say('Ya está en línea.'); }
    }
    this.live = 'Está tardando más de lo normal';
  }

  /** Trae una versión anterior como borrador. Nada cambia en el sitio hasta publicar. */
  async restore(sha: string) {
    const github = this.github!;
    this.phase = 'cargando';
    try {
      const [ajustes, categorias, productos, photos] = await Promise.all([
        github.read<Ajustes>('ajustes.json', sha), github.read<Categoria[]>('categorias.json', sha), github.read<Producto[]>('productos.json', sha), github.list('fotos', sha),
      ]);
      Object.assign(this, { ajustes, categorias, productos });
      this.restored = new Map(photos.map((e) => [e.name, e.sha]));
      for (const e of photos) if (!this.thumbs[e.name]) this.urls.set(e.name, github.readPhoto(e.name, sha).then((blob) => URL.createObjectURL(blob)).catch(() => ''));
      this.say('Versión recuperada. Revísala y toca Publicar para ponerla en línea.');
    } catch (error) {
      this.say((error as Error).message, true);
    } finally {
      this.phase = 'abierto';
    }
  }
}

export const panel = new Panel();
export const actionsUrl = `https://github.com/${owner}/${repo}/actions`;
