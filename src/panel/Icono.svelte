<script lang="ts">
  const PATHS = {
    subir: 'm6 14 6-6 6 6', bajar: 'm6 10 6 6 6-6', borrar: 'M5 7h14M10 7V4.5h4V7m-7.5 0 1 13h9l1-13', izquierda: 'm14 6-6 6 6 6',
  };
  let { nombre }: { nombre: keyof typeof PATHS } = $props();
</script>
<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[nombre]} /></svg>
