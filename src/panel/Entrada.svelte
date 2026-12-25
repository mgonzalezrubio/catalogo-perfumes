<script lang="ts">
  import { panel, place } from './estado.svelte';
  import { forget, lock, saved, unlock, weakness } from './llave';

  const box = saved();
  let connecting = $state(!box);
  let owner = $state(box?.owner || place.owner);
  let repo = $state(box?.repo || place.repo);
  let token = $state('');
  let password = $state('');
  let error = $state('');
  let failed = 0;

  // Abre GitHub con el formulario ya lleno; solo falta elegir el repositorio y confirmar.
  const tokenUrl = $derived(`https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
    name: 'Panel del catálogo', description: 'Permite publicar cambios desde el panel', target_name: owner, expires_in: '365', contents: 'write',
  })}`);

  async function enter(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
      if (connecting) {
        const weak = weakness(password);
        if (weak) throw new Error(weak);
        if (!/^(github_pat_|ghp_)\w{20,}$/.test(token.trim())) throw new Error('Esa llave no parece de GitHub. Empieza por «github_pat_».');
        await panel.open(token.trim(), { owner: owner.trim(), repo: repo.trim() });
        await lock(token.trim(), password, owner.trim(), repo.trim());
      } else {
        if (failed >= 3) await new Promise((resume) => { setTimeout(resume, Math.min(30, 2 ** (failed - 1)) * 1000); });
        const key = await unlock(password).catch((problem) => { failed += 1; throw problem; });
        await panel.open(key, { owner, repo });
      }
      token = password = '';
    } catch (problem) {
      error = (problem as Error).message;
    }
  }

  function reset() {
    if (!confirm('Se borrará de este navegador la llave guardada y tendrás que conectar con una nueva. El catálogo no se toca.')) return;
    forget();
    connecting = true;
    error = '';
  }
</script>

<main class="gate">
  <form class="panel" onsubmit={enter}>
    <h1>{connecting ? 'Conecta tu panel' : 'Entrar al panel'}</h1>
    {#if connecting}
      <p>Esto se hace una sola vez en cada dispositivo.</p>
      <ol class="steps">
        <li><a href={tokenUrl} target="_blank" rel="noopener">Abre GitHub y crea una llave</a>. En «Repository access» elige «Only select repositories» y marca solo este repositorio.</li>
        <li>Confirma que el permiso sea «Contents: Read and write», toca «Generate token» y copia la llave.</li>
        <li>Pégala aquí y elige la contraseña con la que entrarás desde ahora.</li>
      </ol>
      {#if !place.repo}
        <div class="cols"><label>Usuario de GitHub<input bind:value={owner} autocapitalize="none" required /></label><label>Repositorio<input bind:value={repo} autocapitalize="none" required /></label></div>
      {/if}
      <label>Llave de GitHub<input type="password" bind:value={token} autocomplete="off" required /></label>
    {/if}
    <label>{connecting ? 'Contraseña para el panel' : 'Contraseña'}
      {#if connecting}<small>Mínimo 12 caracteres. Cifra tu llave en este dispositivo y no se envía a ningún lado.</small>{/if}
      <input type="password" bind:value={password} autocomplete={connecting ? 'new-password' : 'current-password'} required />
    </label>
    {#if error}<p class="flash flash--error" role="alert">{error}</p>{/if}
    <button class="btn" aria-busy={panel.phase === 'cargando'} disabled={panel.phase === 'cargando'}>{panel.phase === 'cargando' ? 'Abriendo…' : connecting ? 'Conectar' : 'Entrar'}</button>
    {#if !connecting}<button class="link" type="button" onclick={reset}>Olvidé mi contraseña</button>{/if}
  </form>
</main>
