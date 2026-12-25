<script lang="ts">
  import { slugify } from '../lib/texto';
  import { panel } from './estado.svelte';
  import Icono from './Icono.svelte';
  import { move } from './ordenar';

  let name = $state('');
  const total = (slug: string) => panel.productos.filter((p) => p.categoria === slug).length;

  function add(event: SubmitEvent) {
    event.preventDefault();
    const base = slugify(name);
    let slug = base;
    for (let n = 2; panel.categorias.some((c) => c.slug === slug); n += 1) slug = `${base}-${n}`;
    panel.categorias.push({ slug, nombre: name.trim(), descripcion: '' });
    name = '';
  }

  function remove(index: number) {
    const { slug, nombre } = panel.categorias[index]!;
    if (total(slug) && !confirm(`¿Borrar «${nombre}»? Sus ${total(slug)} perfumes siguen en el catálogo, sin categoría.`)) return;
    for (const p of panel.productos) if (p.categoria === slug) p.categoria = '';
    panel.categorias.splice(index, 1);
  }
</script>

<div class="head"><h1>Categorías</h1></div>
<section class="panel">
  {#if !panel.categorias.length}<p class="hint">Crea categorías para agrupar tus perfumes. Cada una tendrá su propia página en Google.</p>{/if}
  <ul class="cats">
    {#each panel.categorias as c, i (c.slug)}
      <li>
        <span class="row__move">
          <button type="button" class="icon-btn" disabled={i === 0} aria-label="Subir {c.nombre}" onclick={() => move(panel.categorias, i, i - 1)}><Icono nombre="subir" /></button>
          <button type="button" class="icon-btn" disabled={i === panel.categorias.length - 1} aria-label="Bajar {c.nombre}" onclick={() => move(panel.categorias, i, i + 1)}><Icono nombre="bajar" /></button>
        </span>
        <label><span>Nombre <small>{total(c.slug)} perfumes</small></span><input bind:value={c.nombre} maxlength="60" /></label>
        <label><span>Descripción <small>Ayuda en Google</small></span><input bind:value={c.descripcion} maxlength="300" /></label>
        <button class="icon-btn" type="button" aria-label="Borrar {c.nombre}" onclick={() => remove(i)}><Icono nombre="borrar" /></button>
      </li>
    {/each}
  </ul>
  <form class="inline" onsubmit={add}><label>Nueva categoría<input bind:value={name} maxlength="60" placeholder="Por ejemplo: Perfumes para mujer" required /></label><button class="btn btn--soft">Agregar</button></form>
</section>
