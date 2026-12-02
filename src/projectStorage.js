// Project persistence: portable .dokvis.json save/load + IndexedDB auto-save for large photo drafts

const IDB_NAME = 'dokvis_autosave_db';
const IDB_VERSION = 1;
const IDB_STORE = 'drafts';
const AUTO_DRAFT_KEY = 'current_draft';

function openDraftDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka database draft'));
  });
}

export async function saveAutoDraft(payload) {
  try {
    const db = await openDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload, AUTO_DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully ignore in restricted environments (e.g. private browsing)
  }
}

export async function loadAutoDraft() {
  try {
    const db = await openDraftDb();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(AUTO_DRAFT_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearAutoDraft() {
  try {
    const db = await openDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(AUTO_DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export function buildProjectPayload(settings, jobs) {
  return {
    format: 'dokumentasi-visual-draft',
    version: 1,
    savedAt: new Date().toISOString(),
    settings: {
      instansi: settings.instansi || '',
      alamat: settings.alamat || '',
      rightTitle: settings.rightTitle || 'DOKUMENTASI VISUAL',
      fileName: settings.fileName || 'DOKUMENTASI - Laporan Progres',
      paperSize: settings.paperSize || 'A4',
      marginPreset: settings.marginPreset || 'narrow',
      marginTopMm: Number(settings.marginTopMm) || 12.7,
      marginBottomMm: Number(settings.marginBottomMm) || 12.7,
      marginLeftMm: Number(settings.marginLeftMm) || 12.7,
      marginRightMm: Number(settings.marginRightMm) || 12.7,
      defaultFitMode: settings.defaultFitMode || 'fit',
      qualityKey: settings.qualityKey || 'standard',
      logoDataUrl: settings.logoDataUrl || '',
      logoPosition: settings.logoPosition || 'top-center',
      logoSizeMm: Number(settings.logoSizeMm) || 13,
      sectionFont: settings.sectionFont || 'Calibri',
      sectionFontSize: Number(settings.sectionFontSize) || 9.5,
      sectionBold: settings.sectionBold !== false,
      captionFont: settings.captionFont || 'Calibri',
      captionFontSize: Number(settings.captionFontSize) || 9,
      captionBold: Boolean(settings.captionBold),
    },
    jobs: jobs.map((job) => ({
      id: job.id,
      sectionTitle: job.sectionTitle || '',
      caption: job.caption || '',
      photos: (job.photos || []).map((p) => ({
        id: p.id,
        name: p.name || 'foto.jpg',
        dataUrl: p.dataUrl,
        naturalWidth: p.naturalWidth || 0,
        naturalHeight: p.naturalHeight || 0,
        rotation: Number(p.rotation) || 0,
        fitMode: p.fitMode || 'inherit',
        fullRow: Boolean(p.fullRow),
      })),
    })),
  };
}

export function downloadProjectFile(settings, jobs) {
  const payload = buildProjectPayload(settings, jobs);
  const json = JSON.stringify(payload);
  const blob = new Blob([json], { type: 'application/json' });

  const rawName = (settings.fileName || 'DOKUMENTASI - Draft').trim();
  const safeName = rawName
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\.(docx|dokvis\.json|json)$/i, '');
  const fileName = `${safeName || 'DOKUMENTASI'}.dokvis.json`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return fileName;
}

export function readProjectFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file draft.'));
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !Array.isArray(parsed.jobs)) {
          throw new Error('Format file draft tidak valid.');
        }
        resolve(parsed);
      } catch (err) {
        reject(new Error(err?.message || 'File draft rusak atau format tidak dikenali.'));
      }
    };
    reader.readAsText(file);
  });
}
