<script lang="ts">
  import { clip, lowestPrice, notesOf, PARA, pesos, slugify, type Producto } from '../lib/texto';
  import { panel } from './estado.svelte';
  import Icono from './Icono.svelte';
  import Mini from './Mini.svelte';
  import Notas from './Notas.svelte';
  import { dragging, move } from './ordenar';
  import Precio from './Precio.svelte';

  let { p }: { p: Producto } = $props();
  let over = $state(false);
  const drag = dragging(() => p.fotos);
  const values = (key: 'marca' | 'familia' | 'ocasion', extra: string[] = []) => [...new Set([...panel.productos.map((o) => o[key]).filter(Boolean), ...extra])];
  const INTENSITY = ['Muy suave', 'Suave', 'Media', 'Alta', 'Muy intensa'];

  const add = (files: Iterable<File>) => panel.addPhotos(files, (archivo) => p.fotos.push({ archivo, alt: '' }));
  const pick = async (event: Event & { currentTarget: HTMLInputElement }) => { const input = event.currentTarget; await add(input.files!); input.value = ''; };
  const remove = () => {
    if (!confirm(`¿Borrar «${p.nombre || 'este perfume'}» y sus fotos? Se quita del sitio cuando publiques.`)) return;
    panel.productos.splice(panel.productos.findIndex((o) => o.id === p.id), 1);
    location.hash = 'perfumes';
  };
  const price = $derived(lowestPrice(p));
  const notes = $derived(notesOf(p).slice(0, 4).join(', ').toLowerCase());
</script>

<div class="head">
  <h1><a class="back" href="#perfumes" aria-label="Volver a la lista"><Icono nombre="izquierda" /></a>{p.nombre || 'Perfume nuevo'}</h1>
  <label class="switch"><input type="checkbox" role="switch" bind:checked={p.visible} /><i></i>Visible en el catálogo</label>
</div>

<section class="panel">
  <h2>Fotos</h2>
  <p class="hint">La primera es la portada. Se convierten solas a WebP y se ajustan a cada pantalla.</p>
  {#if p.fotos.length}
    <ul class="photos">
      {#each p.fotos as foto, i (foto.archivo)}
        <li {...drag(i)}>
          <Mini archivo={foto.archivo} width={144} height={176} />
          <input bind:value={foto.alt} placeholder="Describe la foto" aria-label="Descripción de la foto {i + 1}" maxlength="160" />
          <span>
            {#if i > 0}<button type="button" class="icon-btn" onclick={() => move(p.fotos, i, 0)}>Portada</button>{:else}<small>Portada</small>{/if}
            <button type="button" class="icon-btn" aria-label="Quitar foto {i + 1}" onclick={() => p.fotos.splice(i, 1)}><Icono nombre="borrar" /></button>
          </span>
        </li>
      {/each}
    </ul>
  {/if}
  <label class={["drop", over && "is-over"]} ondragover={(e) => { e.preventDefault(); over = true; }} ondragleave={() => { over = false; }} ondrop={(e) => { e.preventDefault(); over = false; add(e.dataTransfer!.files); }}>
    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onchange={pick} /><span>Arrastra fotos aquí o toca para elegirlas</span>
  </label>
</section>

<section class="panel">
  <h2>Lo principal</h2>
  <div class="cols">
    <label class="wide">Nombre<input bind:value={p.nombre} maxlength="120" required /></label>
    <label>Marca<input bind:value={p.marca} maxlength="80" list="marcas" /></label>
    <label>Categoría<select bind:value={p.categoria}><option value="">Sin categoría</option>{#each panel.categorias.filter((c) => c.slug) as c (c.slug)}<option value={c.slug}>{c.nombre}</option>{/each}</select></label>
    <label class="wide">Frase corta<input bind:value={p.frase} maxlength="200" placeholder="Lo que dirías de él en una línea" /></label>
    <label class="wide">Descripción<textarea rows="5" bind:value={p.descripcion} maxlength="5000"></textarea></label>
  </div>
  <div class="switches">
    <label class="switch"><input type="checkbox" role="switch" bind:checked={p.destacado} /><i></i>Destacado en la portada</label>
    <label class="switch"><input type="checkbox" role="switch" bind:checked={p.agotado} /><i></i>Agotado</label>
  </div>
</section>

<section class="panel">
  <h2>Precio</h2>
  <div class="cols">
    {#if !p.presentaciones.length}<label>Precio<Precio bind:value={p.precio} placeholder="Consultar" /></label>{/if}
    <label><span>Precio anterior <small>Aparece tachado</small></span><Precio bind:value={p.precioAnterior} /></label>
  </div>
  {#if p.presentaciones.length}
    <ul class="variant-list">
      {#each p.presentaciones as v, i (i)}
        <li><input bind:value={v.nombre} placeholder="50 ml" aria-label="Tamaño" maxlength="60" /><Precio bind:value={v.precio} label="Precio" placeholder="Precio" /><button type="button" class="icon-btn" aria-label="Quitar presentación" onclick={() => p.presentaciones.splice(i, 1)}><Icono nombre="borrar" /></button></li>
      {/each}
    </ul>
  {/if}
  <button type="button" class="btn btn--soft" onclick={() => p.presentaciones.push({ nombre: '', precio: p.presentaciones.length ? null : p.precio })}>Agregar presentación (50 ml, 100 ml…)</button>
</section>

<section class="panel">
  <h2>El aroma</h2>
  <p class="hint">Con estos datos funcionan los filtros, la búsqueda del aroma ideal, el rocío de notas y la línea de tiempo. Lo que dejes vacío no se muestra.</p>
  <div class="cols">
    <label>Para<select bind:value={p.para}><option value="">Sin definir</option>{#each PARA as v (v)}<option>{v}</option>{/each}</select></label>
    <label>Familia<input bind:value={p.familia} list="familias" maxlength="60" /></label>
    <label>Ideal para<input bind:value={p.ocasion} list="ocasiones" maxlength="60" /></label>
    <label>Intensidad<select bind:value={p.intensidad}><option value={null}>Sin definir</option>{#each INTENSITY as label, i (label)}<option value={i + 1}>{i + 1}. {label}</option>{/each}</select></label>
    <label class="wide"><span>Notas de salida <small>Lo primero que se siente. Sepáralas con comas.</small></span><Notas bind:value={p.salida} /></label>
    <label class="wide"><span>Notas de corazón <small>Aparecen a los 30 minutos.</small></span><Notas bind:value={p.corazon} /></label>
    <label class="wide"><span>Notas de fondo <small>Las que quedan en la piel.</small></span><Notas bind:value={p.fondo} /></label>
  </div>
</section>

<details class="panel">
  <summary>Cómo se ve en Google</summary>
  <div class="serp" aria-hidden="true">
    <span>…/producto/{p.slug || slugify(p.nombre)}/</span>
    <b>{p.seoTitulo || clip(`${p.nombre} ${p.marca}`, 48)} | {panel.ajustes.nombre}</b>
    <p>{p.seoDescripcion || clip([p.frase || p.descripcion, notes && `Notas de ${notes}.`, price !== null && `Desde ${pesos(price)}.`, 'Pídelo por WhatsApp.'].filter(Boolean).join(' '), 158)}</p>
  </div>
  <p class="hint">Si dejas estos campos vacíos se escriben solos con el nombre, las notas y el precio.</p>
  <div class="cols">
    <label class="wide">Título<input bind:value={p.seoTitulo} maxlength="60" /></label>
    <label class="wide">Descripción<textarea rows="2" bind:value={p.seoDescripcion} maxlength="160"></textarea></label>
    <label class="wide"><span>Dirección <small>Si la cambias, los enlaces anteriores llevan a la nueva.</small></span><input value={p.slug} onchange={(e) => { p.slug = e.currentTarget.value ? slugify(e.currentTarget.value) : ''; e.currentTarget.value = p.slug; }} placeholder={slugify(p.nombre)} maxlength="80" /></label>
  </div>
</details>

<datalist id="marcas">{#each values('marca') as v (v)}<option value={v}></option>{/each}</datalist>
<datalist id="familias">{#each values('familia', ['Floral', 'Cítrico', 'Amaderado', 'Oriental', 'Dulce', 'Frutal', 'Acuático', 'Aromático']) as v (v)}<option value={v}></option>{/each}</datalist>
<datalist id="ocasiones">{#each values('ocasion', ['Todos los días', 'Oficina', 'Noche', 'Ocasiones especiales']) as v (v)}<option value={v}></option>{/each}</datalist>

<div class="danger">
  <button class="link" type="button" onclick={() => { location.hash = `perfume/${panel.duplicate(p).id}`; }}>Duplicar este perfume</button>
  <button class="link link--danger" type="button" onclick={remove}>Borrar perfume</button>
</div>
