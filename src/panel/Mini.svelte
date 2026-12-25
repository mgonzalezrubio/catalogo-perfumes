<script lang="ts">
  import { panel } from './estado.svelte';
  let { archivo, width = 52, height = 64 }: { archivo: string; width?: number; height?: number } = $props();
</script>
{#await panel.photoUrl(archivo)}<span class="mini" aria-hidden="true"></span>{:then src}{#if src}<img {src} alt="" {width} {height} loading="lazy" draggable="false" />{:else}<span class="mini">Sin vista previa</span>{/if}{/await}
