<script lang="ts">
  import { onMount } from 'svelte';
  import Categorias from './Categorias.svelte';
  import Entrada from './Entrada.svelte';
  import Ajustes from './Ajustes.svelte';
  import Lista from './Lista.svelte';
  import Perfume from './Perfume.svelte';
  import Seguridad from './Seguridad.svelte';
  import { actionsUrl, panel } from './estado.svelte';

  const TABS = [['perfumes', 'Perfumes'], ['categorias', 'Categorías'], ['ajustes', 'Ajustes'], ['seguridad', 'Historial y seguridad']] as const;
  const IDLE = 30 * 60 * 1000;
  const site = document.body.dataset.base;

  let route = $state(location.hash.slice(1) || 'perfumes');
  const product = $derived(route.startsWith('perfume/') ? panel.productos.find((p) => p.id === route.slice(8)) : undefined);
  const tab = $derived(route.startsWith('perfume/') ? 'perfumes' : route);

  $effect(() => {
    if (panel.phase !== 'abierto') return;
    JSON.stringify([panel.ajustes, panel.categorias, panel.productos]);
    panel.autosave();
  });

  onMount(() => {
    let last = Date.now();
    const awake = () => { last = Date.now(); };
    const goTo = () => { route = location.hash.slice(1) || 'perfumes'; scrollTo(0, 0); };
    const warn = (event: BeforeUnloadEvent) => { if (panel.dirty || panel.publishing) event.preventDefault(); };
    // Se cierra solo tras media hora sin uso; lo pendiente queda guardado en el dispositivo.
    const timer = setInterval(() => { if (panel.phase === 'abierto' && !panel.publishing && Date.now() - last > IDLE) panel.close(); }, 30_000);
    addEventListener('hashchange', goTo);
    addEventListener('beforeunload', warn);
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, awake, { passive: true });
    return () => clearInterval(timer);
  });
</script>

{#if panel.phase !== 'abierto'}
  <Entrada />
{:else}
  <header class="bar">
    <nav aria-label="Panel">
      {#each TABS as [id, label] (id)}<a href="#{id}" aria-current={tab === id ? 'page' : undefined}>{label}</a>{/each}
    </nav>
    <a href={site} target="_blank" rel="noopener">Ver el catálogo</a>
    <button class="bar__out" type="button" onclick={() => panel.close()}>Salir</button>
  </header>
  <main>
    {#if route.startsWith('perfume/')}
      {#if product}{#key product.id}<Perfume p={product} />{/key}{:else}<p class="blank">Ese perfume ya no está. <a href="#perfumes">Volver a la lista</a></p>{/if}
    {:else if route === 'categorias'}<Categorias />
    {:else if route === 'ajustes'}<Ajustes />
    {:else if route === 'seguridad'}<Seguridad />
    {:else}<Lista />{/if}
  </main>
  {#if panel.dirty || panel.publishing || panel.live}
    <div class="publish" role="region" aria-label="Publicación">
      {#if panel.dirty || panel.publishing}
        <p>{panel.publishing || 'Tienes cambios sin publicar.'}</p>
        {#if !panel.publishing}<button class="link" type="button" onclick={() => { if (confirm('¿Descartar todo lo que no has publicado?')) panel.discard(); }}>Descartar</button>{/if}
        <button class="btn" type="button" aria-busy={!!panel.publishing} disabled={!!panel.publishing} onclick={() => panel.publish()}>Publicar</button>
      {:else}
        <p>{panel.live} <a href={actionsUrl} target="_blank" rel="noopener">Ver el avance</a></p>
      {/if}
    </div>
  {/if}
{/if}

{#if panel.notice}<div class={["toast is-on", panel.notice.error && "toast--error"]} role={panel.notice.error ? 'alert' : 'status'}>{panel.notice.text}</div>{/if}
