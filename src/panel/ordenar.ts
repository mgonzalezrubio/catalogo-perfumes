/** Mover elementos: arrastrando con el mouse o con botones en celular y teclado. */
export function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length || from === to) return;
  list.splice(to, 0, ...list.splice(from, 1));
}

export function dragging<T>(list: () => T[]) {
  let from = -1;
  return (index: number) => ({
    draggable: true,
    ondragstart: (event: DragEvent) => { from = index; event.dataTransfer!.effectAllowed = 'move'; },
    ondragover: (event: DragEvent) => { if (from >= 0) event.preventDefault(); },
    ondrop: (event: DragEvent) => { if (from < 0) return; event.preventDefault(); move(list(), from, index); from = -1; },
    ondragend: () => { from = -1; },
  });
}
