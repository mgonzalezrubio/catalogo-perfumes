<script lang="ts">
  import { splitList } from '../lib/texto';
  let { value = $bindable() }: { value: string[] } = $props();
  // El texto se conserva tal como se escribe; solo la lista limpia pasa al catálogo.
  let text = $state(value.join(', '));
</script>
<input bind:value={text} oninput={() => { value = splitList(text); }} maxlength="400" />
