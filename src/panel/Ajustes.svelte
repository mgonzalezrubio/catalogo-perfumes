<script lang="ts">
  import { contrast, LETRAS } from '../lib/texto';
  import { panel } from './estado.svelte';
  import Mini from './Mini.svelte';

  type Row = [key: string, label: string, hint?: string, placeholder?: string, wide?: boolean];
  const BUSINESS: Row[] = [
    ['nombre', 'Nombre'], ['lema', 'Lema'], ['whatsapp', 'WhatsApp', 'Aquí llegan los pedidos', '300 123 4567'], ['mensajeWhatsapp', 'Saludo del pedido'],
    ['instagram', 'Instagram', '', '@tu_usuario'], ['facebook', 'Facebook', '', 'Enlace de tu página'], ['tiktok', 'TikTok', '', '@tu_usuario'], ['correo', 'Correo'],
    ['direccion', 'Dirección'], ['ciudad', 'Ciudad'], ['horario', 'Horario'], ['envios', 'Envíos y pagos', 'Aparece junto al botón de compra'],
  ];
  const COVER: Row[] = [['titulo', 'Título grande', '', '', true], ['bajada', 'Texto', '', '', true], ['aviso', 'Aviso arriba de la página', 'Vacío no se muestra', '', true], ['pregunta', 'Invitación a preguntar', 'Al final del catálogo, con botón de WhatsApp. Vacío no se muestra', '', true]];
  const GOOGLE: Row[] = [
    ['seoTitulo', 'Título en Google', 'Vacío usa el nombre y el lema', '', true], ['seoDescripcion', 'Descripción en Google', '', '', true],
    ['verificacionGoogle', 'Código de Search Console', 'Pega la etiqueta completa o solo el código', '', true],
  ];
  const COLORS = [['colorFondo', 'Fondo'], ['colorTexto', 'Texto'], ['colorBotones', 'Botones']] as const;
  const EXTRAS = [
    ['rocio', 'Rocío en la portada', 'El perfume destacado rocía y suelta sus notas.'],
    ['aromaDeHoy', 'El aroma de hoy', 'Un perfume distinto cada día detrás de un vidrio empañado. Necesita al menos 3 con foto.'],
    ['aromaIdeal', 'Tu aroma ideal', 'Preguntas cortas que recomiendan tres perfumes.'],
    ['explorarNotas', 'Explorar por notas', 'Las notas de tu catálogo, más grandes las más frecuentes.'],
    ['lineaDeTiempo', 'Línea de tiempo en la piel', 'En cada ficha, qué notas se sienten con las horas.'],
  ] as const;
  const PROFILE: Record<string, string> = { instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', tiktok: 'https://www.tiktok.com/@' };

  const a = $derived(panel.ajustes);
  const readable = $derived(contrast(String(a.colorFondo), String(a.colorTexto)) >= 7);
  const visible = $derived(contrast(String(a.colorFondo), String(a.colorBotones)) >= 3);

  /** Acepta lo que la gente suele escribir: «300 123 4567», «@usuario» o la etiqueta completa de Google. */
  function tidy(key: string, text: string): string {
    const value = text.trim();
    if (key === 'whatsapp') { const digits = value.replace(/\D/g, ''); return /^3\d{9}$/.test(digits) ? `57${digits}` : digits; }
    if (key === 'verificacionGoogle') return value.match(/content="([\w-]+)"/)?.[1] ?? value.replace(/[^\w-]/g, '');
    if (key === 'correo') return /^\S+@\S+\.\S+$/.test(value) ? value : '';
    if (key in PROFILE && value) {
      if (/^@?[\w.-]+$/.test(value) && !value.includes('.com')) return PROFILE[key] + value.replace('@', '');
      const url = URL.parse(value.includes('://') ? value : `https://${value}`);
      return url && /^https?:$/.test(url.protocol) ? url.href : '';
    }
    return value;
  }

  function save(key: string, input: HTMLInputElement) {
    const value = tidy(key, input.value);
    if (!value && input.value.trim()) panel.say('Ese dato no parece correcto. Revísalo.', true);
    panel.ajustes[key] = input.value = value;
  }

  const logo = async (event: Event & { currentTarget: HTMLInputElement }) => {
    const input = event.currentTarget;
    await panel.addPhotos([...input.files!].slice(0, 1), (name) => { panel.ajustes.logo = name; });
    input.value = '';
  };
</script>

{#snippet fields(rows: Row[])}
  <div class="cols">
    {#each rows as [key, label, hint, placeholder, wide] (key)}
      <label class={{ wide }}><span>{label}{#if hint}{' '}<small>{hint}</small>{/if}</span><input value={String(a[key] ?? '')} {placeholder} maxlength="300" onchange={(e) => save(key, e.currentTarget)} /></label>
    {/each}
  </div>
{/snippet}

<div class="head"><h1>Ajustes</h1></div>

<section class="panel">
  <h2>Tu negocio</h2>
  <div class="logo">
    {#if a.logo}{#key a.logo}<Mini archivo={String(a.logo)} width={120} height={80} />{/key}{:else}<p class="hint">Sin logo se muestra el nombre.</p>{/if}
    <label class="btn btn--soft">{a.logo ? 'Cambiar logo' : 'Subir logo'}<input class="sr" type="file" accept="image/jpeg,image/png,image/webp" onchange={logo} /></label>
    {#if a.logo}<button class="link link--danger" type="button" onclick={() => { panel.ajustes.logo = ''; }}>Quitar</button>{/if}
  </div>
  {@render fields(BUSINESS)}
</section>

<section class="panel"><h2>Portada</h2>{@render fields(COVER)}</section>

<section class="panel">
  <h2>Apariencia</h2>
  <div class="cols">
    {#each COLORS as [key, label] (key)}<label>{label}<input type="color" value={String(a[key])} oninput={(e) => { panel.ajustes[key] = e.currentTarget.value; }} /></label>{/each}
    <label>Letra de los títulos<select value={String(a.letra)} onchange={(e) => { panel.ajustes.letra = e.currentTarget.value; }}>{#each Object.entries(LETRAS) as [key, letra] (key)}<option value={key}>{letra.nombre}</option>{/each}</select></label>
  </div>
  {#if !readable}<p class="flash flash--error">El texto se lee con dificultad sobre ese fondo. Elige colores con más diferencia.</p>{/if}
  {#if !visible}<p class="flash flash--error">Los botones casi no se distinguen del fondo.</p>{/if}
</section>

<section class="panel">
  <h2>Experiencias</h2>
  <div class="switches switches--stack">
    {#each EXTRAS as [key, label, hint] (key)}
      <label class="switch switch--text"><input type="checkbox" role="switch" checked={a[key] !== false} onchange={(e) => { panel.ajustes[key] = e.currentTarget.checked; }} /><i></i><span>{label}<small>{hint}</small></span></label>
    {/each}
  </div>
</section>

<section class="panel"><h2>Google</h2>{@render fields(GOOGLE)}</section>
