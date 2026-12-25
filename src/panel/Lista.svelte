<script lang="ts">
  import { lowestPrice, notesOf, pesos, plain, type Producto } from '../lib/texto';
  import { panel } from './estado.svelte';
  import Icono from './Icono.svelte';
  import Mini from './Mini.svelte';
  import { dragging, move } from './ordenar';
  import Precio from './Precio.svelte';

  const VIEWS: Record<string, [string, (p: Producto) => boolean]> = {
    todos: ['Mostrar todos', () => true], destacados: ['Destacados', (p) => p.destacado], ocultos: ['Ocultos', (p) => !p.visible], agotados: ['Agotados', (p) => p.agotado],
    precio: ['Sin precio', (p) => lowestPrice(p) === null], foto: ['Sin foto', (p) => !p.fotos.length], notas: ['Sin notas', (p) => !notesOf(p).length],
  };
  let search = $state('');
  let category = $state('');
  let view = $state('todos');
  const free = $derived(!search && !category && view === 'todos');
  const list = $derived(panel.productos.filter((p) => VIEWS[view]![1](p) && (!category || p.categoria === category)
    && plain([p.nombre, p.marca, ...notesOf(p)].join(' ')).includes(plain(search))));
  const drag = dragging(() => panel.productos);

  const create = () => { location.hash = `perfume/${panel.newProduct().id}`; };
  const fromPhotos = async (event: Event & { currentTarget: HTMLInputElement }) => {
    const input = event.currentTarget;
    await panel.productsFromPhotos(input.files!);
    input.value = '';
  };
</script>

<div class="head">
  <h1>Perfumes <small>{panel.productos.length}</small></h1>
  <div class="head__actions">
    <label class="btn btn--soft">Crear desde fotos<input class="sr" type="file" accept="image/jpeg,image/png,image/webp" multiple onchange={fromPhotos} /></label>
    <button class="btn" type="button" onclick={create}>Nuevo perfume</button>
  </div>
</div>
{#if !panel.ajustes.whatsapp}<p class="flash flash--error">Falta el número de WhatsApp: sin él nadie puede enviarte pedidos. <a href="#ajustes">Ir a Ajustes</a></p>{/if}
<div class="tools">
  <input type="search" bind:value={search} placeholder="Buscar por nombre, marca o nota" aria-label="Buscar" />
  <select bind:value={category} aria-label="Categoría"><option value="">Todas las categorías</option>{#each panel.categorias as c (c.slug)}<option value={c.slug}>{c.nombre}</option>{/each}</select>
  <select bind:value={view} aria-label="Mostrar">{#each Object.entries(VIEWS) as [key, [label]] (key)}<option value={key}>{label}</option>{/each}</select>
</div>
{#if free && panel.productos.length > 1}<p class="hint">Arrastra o usa las flechas para cambiar el orden en que aparecen.</p>{/if}
{#if !list.length}<p class="blank">{panel.productos.length ? 'Ningún perfume coincide con esa búsqueda.' : 'Todavía no hay perfumes. Crea el primero o sube varias fotos a la vez: cada una se vuelve un perfume oculto que luego completas.'}</p>{/if}

<ul class="rows">
  {#each list as p, i (p.id)}
    <li class={["row", !p.visible && "row--off"]} {...(free ? drag(i) : {})}>
      {#if free}
        <span class="row__move">
          <button type="button" class="icon-btn" disabled={i === 0} aria-label="Subir {p.nombre}" onclick={() => move(panel.productos, i, i - 1)}><Icono nombre="subir" /></button>
          <button type="button" class="icon-btn" disabled={i === list.length - 1} aria-label="Bajar {p.nombre}" onclick={() => move(panel.productos, i, i + 1)}><Icono nombre="bajar" /></button>
        </span>
      {/if}
      <a class="row__main" href="#perfume/{p.id}" draggable="false">
        {#if p.fotos[0]}<Mini archivo={p.fotos[0].archivo} />{:else}<span class="mini">Sin foto</span>{/if}
        <span><b>{p.nombre || 'Sin nombre'}</b><small>{[p.marca, panel.categorias.find((c) => c.slug === p.categoria)?.nombre].filter(Boolean).join(', ')}</small></span>
      </a>
      {#if p.presentaciones.length}
        <a class="row__price" href="#perfume/{p.id}"><small>{p.presentaciones.length} presentaciones</small>{lowestPrice(p) === null ? 'Sin precio' : pesos(lowestPrice(p)!)}</a>
      {:else}
        <span class="row__price"><Precio bind:value={p.precio} label="Precio de {p.nombre}" placeholder="Sin precio" /></span>
      {/if}
      <span class="row__switches">
        <label class="switch"><input type="checkbox" role="switch" bind:checked={p.visible} /><i></i>Visible</label>
        <label class="switch"><input type="checkbox" role="switch" bind:checked={p.destacado} /><i></i>Destacado</label>
        <label class="switch"><input type="checkbox" role="switch" bind:checked={p.agotado} /><i></i>Agotado</label>
      </span>
    </li>
  {/each}
</ul>
