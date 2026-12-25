/** Guarda en el dispositivo lo que falta por publicar, fotos incluidas: cerrar la pestaña no pierde nada. */
const NAME = `borrador:${document.body.dataset.base}`;

function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('datos');
    request.onsuccess = () => resolve(request.result.transaction('datos', mode).objectStore('datos'));
    request.onerror = () => reject(request.error);
  });
}

const finish = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const saveDraft = async (draft: unknown) => finish((await store('readwrite')).put(draft, 'actual'));
export const readDraft = async <T>() => finish((await store('readonly')).get('actual') as IDBRequest<T | undefined>);
export const clearDraft = async () => finish((await store('readwrite')).delete('actual'));
