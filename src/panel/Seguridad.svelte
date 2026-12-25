<script lang="ts">
  import { panel } from './estado.svelte';
  import { forget } from './llave';

  const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  let history = $state(panel.github!.history());

  const restore = (sha: string) => {
    if (panel.dirty && !confirm('Tienes cambios sin publicar que se reemplazarán. ¿Seguir?')) return;
    panel.restore(sha);
  };
  const disconnect = () => {
    if (!confirm('Se borrará la llave guardada en este navegador. ¿Seguir?')) return;
    forget();
    panel.close();
    location.reload();
  };
</script>

<div class="head"><h1>Historial y seguridad</h1></div>
<section class="panel">
  <h2>Versiones publicadas</h2>
  <p class="hint">Cada vez que publicas queda una copia completa. Recupera cualquiera y revísala antes de ponerla en línea.</p>
  {#await history}<p class="hint">Cargando…</p>
  {:then list}
    <ul class="log">
      {#each list as item, i (item.sha)}
        <li><time datetime={item.date}>{date.format(new Date(item.date))}</time><span>{item.message}</span>{#if i > 0}<button class="link" type="button" onclick={() => restore(item.sha)}>Recuperar</button>{:else}<small>Actual</small>{/if}</li>
      {/each}
    </ul>
  {:catch error}<p class="flash flash--error">{error.message}</p>{/await}
</section>
<section class="panel">
  <h2>Este dispositivo</h2>
  <p>La llave de GitHub está cifrada con tu contraseña y el panel se cierra solo tras 30 minutos sin uso. Si vendes, prestas o pierdes este equipo, desconéctalo aquí y borra la llave en <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">GitHub</a>: deja de servir de inmediato.</p>
  <p>Activa también la <a href="https://github.com/settings/security" target="_blank" rel="noopener">verificación en dos pasos de GitHub</a>. Es lo que más protege tu sitio.</p>
  <button class="btn btn--soft" type="button" onclick={disconnect}>Desconectar este dispositivo</button>
</section>
