const recoveryKey = 'recovery';
const draftIndexKey = 'draft-index';

function read(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openDrafts() {
  const request = indexedDB.open('blueprint-caddy-3d', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('projects');
  const db = await read(request);
  db.onversionchange = () => db.close();
  return db;
}

export async function listDrafts(db) {
  const store = db.transaction('projects').objectStore('projects');
  const [legacy, index = []] = await Promise.all([
    read(store.getKey(recoveryKey)),
    read(store.get(draftIndexKey))
  ]);
  index.sort((a, b) => b.updated - a.updated);
  if (legacy && !index.some(draft => draft.id === recoveryKey)) {
    index.push({ id: recoveryKey, title: 'Recovered workspace' });
  }
  return index;
}

export function loadDraft(db, id) {
  return read(db.transaction('projects').objectStore('projects').get(id));
}

export function saveDraft(db, id, project) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    const store = tx.objectStore('projects');
    const entry = { id, title: project.title, updated: Date.now() };
    const indexRequest = store.get(draftIndexKey);
    indexRequest.onsuccess = () => {
      const index = indexRequest.result ?? [];
      store.put([entry, ...index.filter(draft => draft.id !== id)], draftIndexKey);
    };
    store.put(project, id);
  });
}

export function deleteDraft(db, id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    const store = tx.objectStore('projects');
    const indexRequest = store.get(draftIndexKey);
    indexRequest.onsuccess = () => {
      store.put((indexRequest.result ?? []).filter(draft => draft.id !== id), draftIndexKey);
    };
    store.delete(id);
  });
}
