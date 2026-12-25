<script lang="ts">
  import { parsePrice } from '../lib/texto';
  let { value = $bindable(), label, placeholder = '' }: { value: number | null; label?: string; placeholder?: string } = $props();
  const dots = (amount: number | null) => (amount === null ? '' : String(amount).replace(/\B(?=(\d{3})+$)/g, '.'));
</script>
<input inputmode="numeric" aria-label={label} {placeholder} value={dots(value)} oninput={(event) => { value = parsePrice(event.currentTarget.value); event.currentTarget.value = dots(value); }} />
