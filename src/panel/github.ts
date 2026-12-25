/** Lectura y publicación en GitHub. Cada publicación es un solo commit con textos y fotos juntos: o entra todo o no entra nada. */

export interface Repo { owner: string; repo: string; branch: string; folder: string }
export interface Entry { name: string; sha: string; type: string }
export interface Change { path: string; text?: string; blob?: Blob; sha?: string | null }

export class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const MESSAGES: Record<number, string> = {
  401: 'GitHub no reconoce la llave. Puede haber vencido: crea una nueva y vuelve a conectar el panel.',
  403: 'La llave no tiene permiso para guardar en este repositorio. Revisa que tenga «Contents: Read and write».',
  404: 'GitHub no encuentra el repositorio con esa llave. Revisa que la hayas creado para el repositorio correcto.',
  409: 'GitHub está ocupado con otro cambio. Espera unos segundos y publica de nuevo.',
};

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

export class GitHub {
  constructor(private readonly token: string, readonly place: Repo) {}

  private async request(path: string, { method = 'GET', body, accept = 'application/vnd.github+json' }: { method?: string; body?: unknown; accept?: string } = {}) {
    const { owner, repo } = this.place;
    let response: Response;
    try {
      response = await fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, {
        method, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body),
        headers: { Authorization: `Bearer ${this.token}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' },
      });
    } catch {
      throw new GitHubError(0, 'No hay conexión con GitHub. Tus cambios siguen guardados en este dispositivo.');
    }
    if (!response.ok) throw new GitHubError(response.status, MESSAGES[response.status] ?? `GitHub respondió con un error (${response.status}). Inténtalo de nuevo.`);
    return response;
  }

  private json = async <T>(path: string, options?: { method?: string; body?: unknown }) => (await this.request(path, options)).json() as Promise<T>;
  private file = (name: string) => `${this.place.folder ? `${this.place.folder}/` : ''}contenido/${name}`;

  /** Comprueba la llave y averigua la rama principal si no se conoce. */
  async connect() {
    const info = await this.json<{ default_branch: string; permissions?: { push?: boolean } }>('');
    if (info.permissions && !info.permissions.push) throw new GitHubError(403, MESSAGES[403]!);
    this.place.branch ||= info.default_branch;
  }

  async head() {
    return (await this.json<{ object: { sha: string } }>(`/git/ref/heads/${encodeURI(this.place.branch)}`)).object.sha;
  }

  async read<T>(name: string, ref: string): Promise<T> {
    return (await this.request(`/contents/${this.file(name)}?ref=${ref}`, { accept: 'application/vnd.github.raw+json' })).json() as Promise<T>;
  }

  async readPhoto(name: string, ref: string) {
    return (await this.request(`/contents/${this.file(`fotos/${encodeURIComponent(name)}`)}?ref=${ref}`, { accept: 'application/vnd.github.raw+json' })).blob();
  }

  async list(folder: string, ref: string): Promise<Entry[]> {
    try {
      return await this.json<Entry[]>(`/contents/${this.file(folder).replace(/\/$/, '')}?ref=${ref}`);
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return [];
      throw error;
    }
  }

  async history() {
    const list = await this.json<{ sha: string; commit: { message: string; committer: { date: string } } }[]>(`/commits?sha=${encodeURIComponent(this.place.branch)}&path=${this.file('').replace(/\/$/, '')}&per_page=15`);
    return list.map(({ sha, commit }) => ({ sha, message: commit.message.split('\n')[0]!, date: commit.committer.date }));
  }

  async publish(parent: string, message: string, changes: Change[], progress: (done: number, total: number) => void): Promise<string> {
    const base = await this.json<{ tree: { sha: string } }>(`/git/commits/${parent}`);
    const uploads = changes.filter((change) => change.blob).length;
    let done = 0;
    const tree: Record<string, unknown>[] = [];
    for (const { path, text, blob, sha } of changes) {
      const entry = { path: this.file(path), mode: '100644', type: 'blob' };
      if (text !== undefined) tree.push({ ...entry, content: text });
      else if (blob) {
        progress(done, uploads);
        tree.push({ ...entry, sha: (await this.json<{ sha: string }>('/git/blobs', { method: 'POST', body: { content: await toBase64(blob), encoding: 'base64' } })).sha });
        done += 1;
      } else tree.push({ ...entry, sha });
    }
    const created = await this.json<{ sha: string }>('/git/trees', { method: 'POST', body: { base_tree: base.tree.sha, tree } });
    const commit = await this.json<{ sha: string }>('/git/commits', { method: 'POST', body: { message, tree: created.sha, parents: [parent] } });
    // Sin forzar: si alguien publicó en este instante, GitHub lo rechaza y no se pisa su trabajo.
    await this.json(`/git/refs/heads/${encodeURI(this.place.branch)}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
    return commit.sha;
  }
}
