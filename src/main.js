import './styles.css';
import {
  buildDocumentPages,
  PAPER_SPECS,
  resolveFitMode,
  resolveMargins,
} from './layout.js';
import {
  clearDocxPhotoCache,
  createThumbUrlFromDataUrl,
  evictDocxCacheForPhoto,
  loadImageFile,
  loadPhotoFileOptimized,
} from './imageProcessor.js';
import { generateDocxBlob } from './docxGenerator.js';
import {
  buildProjectPayload,
  clearAutoDraft,
  downloadProjectFile,
  loadAutoDraft,
  readProjectFile,
  saveAutoDraft,
} from './projectStorage.js';

const STORAGE_SETTINGS_KEY = 'dokvis_settings_v1';
const STORAGE_PRESETS_KEY = 'dokvis_presets_v1';

const DEFAULT_SETTINGS = {
  instansi: '',
  alamat: '',
  rightTitle: 'DOKUMENTASI VISUAL',
  fileName: 'DOKUMENTASI - Laporan Progres',
  paperSize: 'A4',
  marginPreset: 'narrow',
  marginTopMm: 12.7,
  marginBottomMm: 12.7,
  marginLeftMm: 12.7,
  marginRightMm: 12.7,
  defaultFitMode: 'fit',
  qualityKey: 'standard',
  logoDataUrl: '',
  logoPosition: 'top-center',
  logoSizeMm: 13,
  sectionFont: 'Calibri',
  sectionFontSize: 9.5,
  sectionBold: true,
  captionFont: 'Calibri',
  captionFontSize: 9,
  captionBold: false,
  editorWidthPct: 57,
  showSidebar: true,
};

let uidCounter = 1;
function nextId(prefix) {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

const state = {
  settings: loadSavedSettings(),
  presets: loadSavedPresets(),
  jobs: [createEmptyJob()],
  showPreview: true,
  isExporting: false,
};

let dragPhotoState = null;

function movePhotoBetweenJobs(sourceJobId, photoId, targetJobId, insertIndex = null) {
  const sourceJob = state.jobs.find((j) => j.id === sourceJobId);
  const targetJob = state.jobs.find((j) => j.id === targetJobId);
  if (!sourceJob || !targetJob) return false;

  const fromIdx = sourceJob.photos.findIndex((p) => p.id === photoId);
  if (fromIdx === -1) return false;

  let toIdx = insertIndex === null ? targetJob.photos.length : insertIndex;
  if (sourceJobId === targetJobId) {
    if (toIdx > fromIdx) toIdx -= 1;
    if (toIdx === fromIdx) return false;
  }

  const [moved] = sourceJob.photos.splice(fromIdx, 1);
  const clampedIdx = Math.max(0, Math.min(targetJob.photos.length, toIdx));
  targetJob.photos.splice(clampedIdx, 0, moved);
  return true;
}

function clearPhotoDragHighlights() {
  els.jobsList
    .querySelectorAll('.is-dragging, .is-drop-before, .is-drop-after, .is-photo-drop-target')
    .forEach((el) => {
      el.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after', 'is-photo-drop-target');
    });
}

function finishPhotoDrop(targetJobId, targetJobIndex, insertIndex = null) {
  if (!dragPhotoState) return;
  const { sourceJobId, photoId } = dragPhotoState;
  dragPhotoState = null;
  clearPhotoDragHighlights();
  if (movePhotoBetweenJobs(sourceJobId, photoId, targetJobId, insertIndex)) {
    renderJobs();
    updateSummaryAndPreview();
    if (sourceJobId !== targetJobId) {
      showToast(`Foto dipindahkan ke Pekerjaan #${targetJobIndex + 1}.`);
    }
  }
}

function createEmptyJob() {
  return {
    id: nextId('job'),
    sectionTitle: '',
    caption: '',
    photos: [],
  };
}

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, fitModeMigratedV2: true };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    if (!parsed.fitModeMigratedV2) {
      merged.defaultFitMode = 'fit';
      merged.fitModeMigratedV2 = true;
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS, fitModeMigratedV2: true };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(state.settings));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedPresets() {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePresets() {
  try {
    localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(state.presets));
  } catch {
    // Ignore storage quota errors
  }
}

// DOM References
const els = {
  appBody: document.getElementById('appBody'),
  settingsSidebar: document.getElementById('settingsSidebar'),
  toggleSidebarBtn: document.getElementById('toggleSidebarBtn'),
  closeSidebarBtn: document.getElementById('closeSidebarBtn'),
  workspace: document.getElementById('workspace'),
  paneResizer: document.getElementById('paneResizer'),
  previewPane: document.getElementById('previewPane'),
  previewPages: document.getElementById('previewPages'),
  previewMeta: document.getElementById('previewMeta'),
  togglePreviewBtn: document.getElementById('togglePreviewBtn'),
  openDraftInput: document.getElementById('openDraftInput'),
  saveDraftBtn: document.getElementById('saveDraftBtn'),
  newProjectBtn: document.getElementById('newProjectBtn'),
  exportBtn: document.getElementById('exportBtn'),
  exportBtnLabel: document.getElementById('exportBtnLabel'),
  exportProgress: document.getElementById('exportProgress'),
  exportProgressBar: document.getElementById('exportProgressBar'),
  summaryJobs: document.getElementById('summaryJobs'),
  summaryPhotos: document.getElementById('summaryPhotos'),
  summaryPages: document.getElementById('summaryPages'),
  presetSelect: document.getElementById('presetSelect'),
  savePresetBtn: document.getElementById('savePresetBtn'),
  deletePresetBtn: document.getElementById('deletePresetBtn'),
  instansiInput: document.getElementById('instansiInput'),
  alamatInput: document.getElementById('alamatInput'),
  rightTitleInput: document.getElementById('rightTitleInput'),
  fileNameInput: document.getElementById('fileNameInput'),
  paperSizeSelect: document.getElementById('paperSizeSelect'),
  marginPresetSelect: document.getElementById('marginPresetSelect'),
  customMarginsBox: document.getElementById('customMarginsBox'),
  marginTopInput: document.getElementById('marginTopInput'),
  marginBottomInput: document.getElementById('marginBottomInput'),
  marginLeftInput: document.getElementById('marginLeftInput'),
  marginRightInput: document.getElementById('marginRightInput'),
  defaultFitSelect: document.getElementById('defaultFitSelect'),
  qualitySelect: document.getElementById('qualitySelect'),
  logoControlBox: document.getElementById('logoControlBox'),
  logoPreviewSlot: document.getElementById('logoPreviewSlot'),
  logoFileInput: document.getElementById('logoFileInput'),
  pasteLogoBtn: document.getElementById('pasteLogoBtn'),
  removeLogoBtn: document.getElementById('removeLogoBtn'),
  logoPositionSelect: document.getElementById('logoPositionSelect'),
  logoSizeRange: document.getElementById('logoSizeRange'),
  logoSizeValue: document.getElementById('logoSizeValue'),
  sectionFontSelect: document.getElementById('sectionFontSelect'),
  sectionFontSizeInput: document.getElementById('sectionFontSizeInput'),
  sectionBoldCheck: document.getElementById('sectionBoldCheck'),
  captionFontSelect: document.getElementById('captionFontSelect'),
  captionFontSizeInput: document.getElementById('captionFontSizeInput'),
  captionBoldCheck: document.getElementById('captionBoldCheck'),
  jobsList: document.getElementById('jobsList'),
  addJobBtn: document.getElementById('addJobBtn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 3000);
}

function syncSettingsInputs() {
  els.instansiInput.value = state.settings.instansi;
  els.alamatInput.value = state.settings.alamat;
  els.rightTitleInput.value = state.settings.rightTitle;
  els.fileNameInput.value = state.settings.fileName;
  els.paperSizeSelect.value = state.settings.paperSize;
  els.marginPresetSelect.value = state.settings.marginPreset || 'narrow';
  const curMargins = resolveMargins(state.settings);
  els.marginTopInput.value = String(curMargins.topMm);
  els.marginBottomInput.value = String(curMargins.bottomMm);
  els.marginLeftInput.value = String(curMargins.leftMm);
  els.marginRightInput.value = String(curMargins.rightMm);
  els.customMarginsBox.hidden = (state.settings.marginPreset || 'narrow') !== 'custom';
  els.defaultFitSelect.value = state.settings.defaultFitMode;
  els.qualitySelect.value = state.settings.qualityKey;
  els.logoPositionSelect.value = state.settings.logoPosition || 'top-center';
  const sizeMm = Number(state.settings.logoSizeMm) || 13;
  els.logoSizeRange.value = String(sizeMm);
  els.logoSizeValue.textContent = String(sizeMm);
  els.sectionFontSelect.value = state.settings.sectionFont || 'Calibri';
  els.sectionFontSizeInput.value = String(Number(state.settings.sectionFontSize) || 9.5);
  els.sectionBoldCheck.checked = state.settings.sectionBold !== false;
  els.captionFontSelect.value = state.settings.captionFont || 'Calibri';
  els.captionFontSizeInput.value = String(Number(state.settings.captionFontSize) || 9);
  els.captionBoldCheck.checked = Boolean(state.settings.captionBold);
  applyPreviewTypographyVars();
  applyPreviewMarginVars();
  renderLogoPreviewSlot();
}

function applyPreviewMarginVars() {
  const paper = PAPER_SPECS[state.settings.paperSize] || PAPER_SPECS.A4;
  const m = resolveMargins(state.settings);
  const topPct = ((Math.max(6, Math.min(m.topMm, 10)) / paper.heightMm) * 100).toFixed(2);
  const bottomPct = ((m.bottomMm / paper.heightMm) * 100).toFixed(2);
  const leftPct = ((m.leftMm / paper.widthMm) * 100).toFixed(2);
  const rightPct = ((m.rightMm / paper.widthMm) * 100).toFixed(2);
  els.previewPages.style.setProperty('--page-pad-top', `${topPct}%`);
  els.previewPages.style.setProperty('--page-pad-bottom', `${bottomPct}%`);
  els.previewPages.style.setProperty('--page-pad-left', `${leftPct}%`);
  els.previewPages.style.setProperty('--page-pad-right', `${rightPct}%`);
}

function applyPreviewTypographyVars() {
  // Scale Word pt to simulated A4 preview size (~0.88x) cleanly without touching DOM images
  const secFont = state.settings.sectionFont || 'Calibri';
  const secPt = Math.max(7, Math.min(20, Number(state.settings.sectionFontSize) || 9.5));
  const secWeight = state.settings.sectionBold !== false ? '700' : '400';

  const capFont = state.settings.captionFont || 'Calibri';
  const capPt = Math.max(7, Math.min(20, Number(state.settings.captionFontSize) || 9));
  const capWeight = state.settings.captionBold ? '700' : '400';

  els.previewPages.style.setProperty('--sec-font', `'${secFont}', Arial, sans-serif`);
  els.previewPages.style.setProperty('--sec-size', `${(secPt * 0.9).toFixed(1)}px`);
  els.previewPages.style.setProperty('--sec-weight', secWeight);

  els.previewPages.style.setProperty('--cap-font', `'${capFont}', Arial, sans-serif`);
  els.previewPages.style.setProperty('--cap-size', `${(capPt * 0.85).toFixed(1)}px`);
  els.previewPages.style.setProperty('--cap-weight', capWeight);
}

function renderLogoPreviewSlot() {
  if (state.settings.logoDataUrl) {
    els.logoPreviewSlot.innerHTML = `<img src="${state.settings.logoDataUrl}" alt="Logo instansi" class="logo-preview-thumb" />`;
    els.removeLogoBtn.disabled = false;
  } else {
    els.logoPreviewSlot.innerHTML = '<span class="logo-empty-text">Tanpa logo</span>';
    els.removeLogoBtn.disabled = true;
  }
}

function renderPresetsDropdown() {
  const currentVal = els.presetSelect.value;
  els.presetSelect.innerHTML = '<option value="">— Pilih preset tersimpan —</option>';
  state.presets.forEach((preset) => {
    const opt = document.createElement('option');
    opt.value = preset.id;
    opt.textContent = preset.name;
    els.presetSelect.appendChild(opt);
  });
  if (state.presets.some((p) => p.id === currentVal)) {
    els.presetSelect.value = currentVal;
  }
  els.deletePresetBtn.disabled = !els.presetSelect.value;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let autoSaveTimer = null;
function scheduleAutoSave() {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    saveAutoDraft(buildProjectPayload(state.settings, state.jobs));
  }, 1500);
}

let previewDebounceTimer = null;
function schedulePreviewRebuild() {
  clearTimeout(previewDebounceTimer);
  previewDebounceTimer = setTimeout(() => {
    updateSummaryAndPreview(true);
  }, 220);
  scheduleAutoSave();
}

function revokePhotoThumb(photo) {
  if (photo && typeof photo.thumbUrl === 'string' && photo.thumbUrl.startsWith('blob:')) {
    URL.revokeObjectURL(photo.thumbUrl);
  }
  if (photo && photo.id) {
    evictDocxCacheForPhoto(photo.id);
  }
}

function revokeAllThumbs(jobs) {
  for (const job of jobs) {
    for (const photo of job.photos || []) {
      revokePhotoThumb(photo);
    }
  }
}

function patchPreviewHeaderTextInPlace() {
  const instansiText = state.settings.instansi.trim() || 'NAMA INSTANSI';
  const alamatText = state.settings.alamat.trim();
  const rightText = state.settings.rightTitle.trim() || 'DOKUMENTASI VISUAL';

  els.previewPages.querySelectorAll('.word-header-instansi').forEach((el) => {
    el.textContent = instansiText;
  });
  els.previewPages.querySelectorAll('.word-header-alamat').forEach((el) => {
    el.textContent = alamatText;
    el.hidden = !alamatText;
  });
  els.previewPages.querySelectorAll('.word-header-right').forEach((el) => {
    el.textContent = rightText;
  });
}

function patchPreviewJobCaptionInPlace(jobId, captionText) {
  const trimmed = (captionText || '').trim();
  const nodes = els.previewPages.querySelectorAll(`[data-caption-job="${jobId}"]`);
  nodes.forEach((el) => {
    if (trimmed) {
      el.textContent = trimmed;
      el.classList.remove('is-empty');
    } else {
      el.innerHTML = '&nbsp;';
      el.classList.add('is-empty');
    }
  });
}

function updateSummaryAndPreview(skipAutoSave = false) {
  const pages = buildDocumentPages(state.jobs);
  const totalPhotos = state.jobs.reduce((acc, j) => acc + j.photos.length, 0);
  const activeJobs = state.jobs.filter((j) => j.photos.length > 0).length;

  els.summaryJobs.textContent = `${activeJobs} pekerjaan`;
  els.summaryPhotos.textContent = `${totalPhotos} foto`;
  els.summaryPages.textContent = `${pages.length} halaman`;
  els.exportBtn.disabled = state.isExporting || totalPhotos === 0;

  const paper = PAPER_SPECS[state.settings.paperSize] || PAPER_SPECS.A4;
  els.previewMeta.textContent = `${paper.label} · ${pages.length} halaman · maks. 2 baris (2–4 foto) per halaman`;

  if (state.showPreview) {
    renderPreview(pages);
  }
  if (!skipAutoSave) {
    scheduleAutoSave();
  }
}

function getRotationTransformStyle(rotation, mode) {
  const deg = ((rotation || 0) % 360 + 360) % 360;
  if (deg === 0) return '';
  // Scale down slightly on 90/270 in fit mode so rotated photo stays cleanly visible
  if (deg === 90 || deg === 270) {
    return mode === 'crop'
      ? `transform: rotate(${deg}deg) scale(1.28);`
      : `transform: rotate(${deg}deg) scale(0.76);`;
  }
  return `transform: rotate(${deg}deg);`;
}

function renderPreview(pages) {
  if (pages.length === 0) {
    els.previewPages.innerHTML = `
      <div class="preview-empty">
        Unggah foto pada daftar pekerjaan di sebelah kiri untuk melihat pratinjau halaman Word secara langsung.
      </div>
    `;
    return;
  }

  const instansiHtml = escapeHtml(state.settings.instansi.trim() || 'NAMA INSTANSI');
  const alamatHtml = escapeHtml(state.settings.alamat.trim());
  const rightTitleHtml = escapeHtml(state.settings.rightTitle.trim() || 'DOKUMENTASI VISUAL');
  const isF4 = state.settings.paperSize === 'F4';
  const logoUrl = state.settings.logoDataUrl || '';
  const logoPos = state.settings.logoPosition || 'top-center';
  const logoPreviewPx = Math.round((Number(state.settings.logoSizeMm) || 13) * 1.9);

  const buildLeftHeaderHtml = () => {
    const textBlock = `
      <div class="word-header-text">
        <div class="word-header-instansi">${instansiHtml}</div>
        <div class="word-header-alamat" ${alamatHtml ? '' : 'hidden'}>${alamatHtml}</div>
      </div>
    `;

    if (!logoUrl) return textBlock;

    const imgEl = `<img src="${logoUrl}" alt="Logo" class="word-header-logo-img" style="height: ${logoPreviewPx}px;" />`;

    if (logoPos === 'left' || logoPos === 'right') {
      return `
        <div class="word-header-flex is-pos-${logoPos}">
          <div class="word-header-logo-side">${imgEl}</div>
          ${textBlock}
        </div>
      `;
    }

    const logoBlock = `<div class="word-header-logo-bar is-pos-${logoPos}">${imgEl}</div>`;
    return logoPos === 'bottom-center'
      ? `${textBlock}${logoBlock}`
      : `${logoBlock}${textBlock}`;
  };

  const leftHeaderHtml = buildLeftHeaderHtml();

  const renderPreviewCell = (cell, isFullRow = false) => {
    if (!cell) {
      return `<div class="word-cell ${isFullRow ? 'is-full-row' : ''}"></div>`;
    }
    const mode = resolveFitMode(cell.photo.fitMode, state.settings.defaultFitMode);
    const rotStyle = getRotationTransformStyle(cell.photo.rotation, mode);
    const captionAttr = cell.photoIndexInJob === 0 ? `data-caption-job="${escapeHtml(cell.jobId)}"` : '';
    const captionHtml = `<div class="word-cell-caption ${cell.caption ? '' : 'is-empty'}" ${captionAttr}>${cell.caption ? escapeHtml(cell.caption) : '&nbsp;'}</div>`;
    const previewSrc = cell.photo.thumbUrl || cell.photo.dataUrl;

    return `
      <div class="word-cell ${isFullRow ? 'is-full-row' : ''}">
        <div class="word-cell-img-box">
          <img
            class="word-cell-img mode-${mode}"
            src="${previewSrc}"
            alt="${escapeHtml(cell.caption || cell.photo.name)}"
            decoding="async"
            style="${rotStyle}"
          />
        </div>
        ${captionHtml}
      </div>
    `;
  };

  const html = pages
    .map((page) => {
      const isSingleRow = page.rows.length === 1;
      const cellsHtml = [];

      page.rows.forEach((row) => {
        if (row.type === 'full') {
          cellsHtml.push(renderPreviewCell(row.cells[0], true));
        } else {
          cellsHtml.push(renderPreviewCell(row.cells[0] || null, false));
          cellsHtml.push(renderPreviewCell(row.cells[1] || null, false));
        }
      });

      const sectionHtml = page.sectionTitle
        ? `<div class="word-section-title">${escapeHtml(page.sectionTitle)}</div>`
        : '';

      return `
        <div class="word-page-wrap">
          <div class="word-page-label">Halaman ${page.pageNumber}</div>
          <div class="word-page ${isF4 ? 'is-f4' : ''}">
            <table class="word-header-table">
              <tr>
                <td>
                  ${leftHeaderHtml}
                </td>
                <td>
                  <div class="word-header-right">${rightTitleHtml}</div>
                </td>
              </tr>
            </table>
            ${sectionHtml}
            <div class="word-photo-grid ${isSingleRow ? 'is-single-row' : ''}">
              ${cellsHtml.join('')}
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  els.previewPages.innerHTML = html;
}

function renderJobs() {
  els.jobsList.innerHTML = '';

  state.jobs.forEach((job, jobIndex) => {
    const card = document.createElement('article');
    card.className = `job-card ${jobIndex % 2 === 1 ? 'is-alt' : ''}`;
    card.dataset.jobId = job.id;

    const photoCountLabel =
      job.photos.length === 0
        ? 'Belum ada foto'
        : `${job.photos.length} foto`;

    card.innerHTML = `
      <div class="job-head">
        <div class="job-head-left">
          <span class="job-index">Pekerjaan #${jobIndex + 1}</span>
          <span class="job-count">${photoCountLabel}</span>
        </div>
        <div class="job-head-actions">
          <button type="button" class="btn-icon" data-action="move-job-up" title="Pindah ke atas" aria-label="Pindah pekerjaan ke atas" ${jobIndex === 0 ? 'disabled' : ''}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
          </button>
          <button type="button" class="btn-icon" data-action="move-job-down" title="Pindah ke bawah" aria-label="Pindah pekerjaan ke bawah" ${jobIndex === state.jobs.length - 1 ? 'disabled' : ''}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <button type="button" class="btn-icon is-danger" data-action="delete-job" title="Hapus pekerjaan" aria-label="Hapus pekerjaan" ${state.jobs.length === 1 && job.photos.length === 0 ? 'disabled' : ''}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
          </button>
        </div>
      </div>

      <div class="job-body">
        <div class="job-fields">
          <div class="field">
            <label class="field-label" for="sec_${job.id}">Judul bagian / lokasi (opsional)</label>
            <input
              id="sec_${job.id}"
              type="text"
              class="input"
              data-field="sectionTitle"
              value="${escapeHtml(job.sectionTitle)}"
              placeholder="Contoh: Gedung Utama / Area A"
            />
          </div>
          <div class="field">
            <label class="field-label" for="cap_${job.id}">Keterangan pekerjaan (muncul di foto ke-1)</label>
            <input
              id="cap_${job.id}"
              type="text"
              class="input"
              data-field="caption"
              value="${escapeHtml(job.caption)}"
              placeholder="Contoh: Pembersihan ACP"
            />
          </div>
        </div>

        <div class="dropzone" data-dropzone="${job.id}">
          <input
            type="file"
            class="dropzone-input"
            accept="image/*"
            multiple
            data-upload="${job.id}"
            aria-label="Unggah foto untuk pekerjaan ${jobIndex + 1}"
          />
          <div class="dropzone-content">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            <span><strong>Pilih foto</strong> atau tarik beberapa gambar sekaligus ke sini</span>
          </div>
        </div>

        ${job.photos.length > 0 ? `<div class="photo-grid" data-photo-grid="${job.id}"></div>` : ''}
      </div>

      <div class="job-footer">
        <button type="button" class="btn btn-sm job-insert-btn" data-action="insert-job-after" title="Tambah pekerjaan baru tepat di bawah Pekerjaan #${jobIndex + 1}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span>Tambah pekerjaan di bawah</span>
        </button>
      </div>
    `;

    // Wire inputs without re-rendering DOM or re-decoding images on every keystroke
    const secInput = card.querySelector('[data-field="sectionTitle"]');
    secInput.addEventListener('input', (e) => {
      job.sectionTitle = e.target.value;
      schedulePreviewRebuild();
    });

    const capInput = card.querySelector('[data-field="caption"]');
    capInput.addEventListener('input', (e) => {
      job.caption = e.target.value;
      patchPreviewJobCaptionInPlace(job.id, job.caption);
      scheduleAutoSave();
    });

    // Wire job actions
    card.querySelector('[data-action="insert-job-after"]').addEventListener('click', () => {
      insertJobAt(jobIndex + 1);
    });

    card.querySelector('[data-action="move-job-up"]').addEventListener('click', () => {
      if (jobIndex > 0) {
        [state.jobs[jobIndex - 1], state.jobs[jobIndex]] = [state.jobs[jobIndex], state.jobs[jobIndex - 1]];
        renderJobs();
        updateSummaryAndPreview();
      }
    });

    card.querySelector('[data-action="move-job-down"]').addEventListener('click', () => {
      if (jobIndex < state.jobs.length - 1) {
        [state.jobs[jobIndex], state.jobs[jobIndex + 1]] = [state.jobs[jobIndex + 1], state.jobs[jobIndex]];
        renderJobs();
        updateSummaryAndPreview();
      }
    });

    card.querySelector('[data-action="delete-job"]').addEventListener('click', () => {
      revokeAllThumbs([job]);
      if (state.jobs.length === 1) {
        state.jobs[0] = createEmptyJob();
      } else {
        state.jobs.splice(jobIndex, 1);
      }
      renderJobs();
      updateSummaryAndPreview();
    });

    // Wire upload & drag-drop
    const dropzone = card.querySelector(`[data-dropzone="${job.id}"]`);
    const fileInput = card.querySelector(`[data-upload="${job.id}"]`);

    fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length > 0) {
        await addPhotosToJob(job, files);
      }
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragPhotoState) {
        e.dataTransfer.dropEffect = 'move';
        card.classList.add('is-photo-drop-target');
        return;
      }
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-dragover');
    });
    dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (dragPhotoState) {
        e.stopPropagation();
        finishPhotoDrop(job.id, jobIndex, null);
        return;
      }
      const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length > 0) {
        await addPhotosToJob(job, files);
      }
    });

    // Allow dropping dragged photos anywhere on the job card (for cross-job moves)
    card.addEventListener('dragover', (e) => {
      if (!dragPhotoState) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      card.classList.add('is-photo-drop-target');
    });
    card.addEventListener('dragleave', (e) => {
      if (!dragPhotoState) return;
      if (!card.contains(e.relatedTarget)) {
        card.classList.remove('is-photo-drop-target');
      }
    });
    card.addEventListener('drop', (e) => {
      if (!dragPhotoState) return;
      e.preventDefault();
      finishPhotoDrop(job.id, jobIndex, null);
    });

    // Render photo thumbnails
    const gridEl = card.querySelector(`[data-photo-grid="${job.id}"]`);
    if (gridEl) {
      job.photos.forEach((photo, photoIdx) => {
        const effectiveMode = resolveFitMode(photo.fitMode, state.settings.defaultFitMode);
        const rotStyle = getRotationTransformStyle(photo.rotation, effectiveMode);

        const thumbSrc = photo.thumbUrl || photo.dataUrl;
        const item = document.createElement('div');
        item.className = `photo-item ${photoIdx === 0 ? 'is-first' : ''} ${photo.fullRow ? 'is-full-row-card' : ''}`;
        item.draggable = true;
        item.title = 'Tarik untuk memindahkan urutan foto atau pindah ke pekerjaan lain';
        item.innerHTML = `
          <div class="photo-thumb-wrap ${photo.fullRow ? 'is-wide' : ''}">
            <img
              class="photo-thumb-img mode-${effectiveMode}"
              src="${thumbSrc}"
              alt="${escapeHtml(photo.name)}"
              decoding="async"
              draggable="false"
              style="${rotStyle}"
            />
            <span class="photo-badge ${photoIdx === 0 ? 'is-caption' : ''}">
              ${photoIdx === 0 ? 'Foto 1 · Keterangan' : `Foto ${photoIdx + 1}`}
            </span>
            ${photo.fullRow ? '<span class="photo-badge-wide">1 Baris Penuh</span>' : ''}
          </div>
          <div class="photo-controls">
            <div class="photo-ctrl-group">
              <span class="photo-drag-grip" aria-hidden="true" title="Tarik foto untuk memindahkan">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="6" r="1"></circle><circle cx="15" cy="6" r="1"></circle>
                  <circle cx="9" cy="12" r="1"></circle><circle cx="15" cy="12" r="1"></circle>
                  <circle cx="9" cy="18" r="1"></circle><circle cx="15" cy="18" r="1"></circle>
                </svg>
              </span>
              <button type="button" class="photo-mini-btn" data-paction="rotate" title="Putar 90 derajat" aria-label="Putar foto 90 derajat">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
              </button>
            </div>
            <div class="photo-ctrl-group">
              <button type="button" class="photo-mini-btn ${photo.fullRow ? 'is-active' : ''}" data-paction="toggle-span" title="Jadikan 1 foto memenuhi 1 baris penuh (horizontal)">
                ${photo.fullRow ? '1 Baris' : '½ Baris'}
              </button>
              <button type="button" class="photo-mini-btn ${photo.fitMode !== 'inherit' ? 'is-active' : ''}" data-paction="toggle-fit" title="Ubah mode Fit / Penuh / Crop untuk foto ini">
                ${effectiveMode === 'fit' ? 'Fit' : effectiveMode === 'stretch' ? 'Penuh' : 'Crop'}
              </button>
              <button type="button" class="photo-mini-btn is-danger" data-paction="delete" title="Hapus foto" aria-label="Hapus foto">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          </div>
        `;

        // Drag-and-drop reordering (within same job or cross-job)
        item.addEventListener('dragstart', (e) => {
          if (e.target.closest('button')) {
            e.preventDefault();
            return;
          }
          dragPhotoState = { sourceJobId: job.id, photoId: photo.id };
          item.classList.add('is-dragging');
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', 'dokvis-photo');
        });

        item.addEventListener('dragend', () => {
          dragPhotoState = null;
          clearPhotoDragHighlights();
        });

        item.addEventListener('dragover', (e) => {
          if (!dragPhotoState || dragPhotoState.photoId === photo.id) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          const rect = item.getBoundingClientRect();
          const isBefore = e.clientX < rect.left + rect.width / 2;
          item.classList.toggle('is-drop-before', isBefore);
          item.classList.toggle('is-drop-after', !isBefore);
          card.classList.add('is-photo-drop-target');
        });

        item.addEventListener('dragleave', (e) => {
          if (!item.contains(e.relatedTarget)) {
            item.classList.remove('is-drop-before', 'is-drop-after');
          }
        });

        item.addEventListener('drop', (e) => {
          if (!dragPhotoState) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = item.getBoundingClientRect();
          const isBefore = e.clientX < rect.left + rect.width / 2;
          finishPhotoDrop(job.id, jobIndex, isBefore ? photoIdx : photoIdx + 1);
        });

        const thumbImg = item.querySelector('.photo-thumb-img');
        const thumbWrap = item.querySelector('.photo-thumb-wrap');
        const spanBtn = item.querySelector('[data-paction="toggle-span"]');
        const fitBtn = item.querySelector('[data-paction="toggle-fit"]');

        const syncPhotoItemUI = () => {
          const mode = resolveFitMode(photo.fitMode, state.settings.defaultFitMode);
          thumbImg.className = `photo-thumb-img mode-${mode}`;
          thumbImg.style.cssText = getRotationTransformStyle(photo.rotation, mode);
          item.classList.toggle('is-full-row-card', Boolean(photo.fullRow));
          spanBtn.classList.toggle('is-active', Boolean(photo.fullRow));
          spanBtn.textContent = photo.fullRow ? '1 Baris' : '½ Baris';
          let wideBadge = thumbWrap.querySelector('.photo-badge-wide');
          if (photo.fullRow && !wideBadge) {
            wideBadge = document.createElement('span');
            wideBadge.className = 'photo-badge-wide';
            wideBadge.textContent = '1 Baris Penuh';
            thumbWrap.appendChild(wideBadge);
          } else if (!photo.fullRow && wideBadge) {
            wideBadge.remove();
          }
          fitBtn.classList.toggle('is-active', photo.fitMode !== 'inherit');
          fitBtn.textContent = mode === 'fit' ? 'Fit' : mode === 'stretch' ? 'Penuh' : 'Crop';
        };

        item.querySelector('[data-paction="rotate"]').addEventListener('click', () => {
          photo.rotation = ((photo.rotation || 0) + 90) % 360;
          syncPhotoItemUI();
          updateSummaryAndPreview();
        });

        spanBtn.addEventListener('click', () => {
          photo.fullRow = !photo.fullRow;
          syncPhotoItemUI();
          updateSummaryAndPreview();
        });

        fitBtn.addEventListener('click', () => {
          const currentEffective = resolveFitMode(photo.fitMode, state.settings.defaultFitMode);
          const nextOrder = { fit: 'stretch', stretch: 'crop', crop: 'fit' };
          photo.fitMode = nextOrder[currentEffective] || 'fit';
          syncPhotoItemUI();
          updateSummaryAndPreview();
        });

        item.querySelector('[data-paction="delete"]').addEventListener('click', () => {
          const [removed] = job.photos.splice(photoIdx, 1);
          revokePhotoThumb(removed);
          renderJobs();
          updateSummaryAndPreview();
        });

        gridEl.appendChild(item);
      });
    }

    els.jobsList.appendChild(card);
  });
}

async function addPhotosToJob(job, files) {
  let added = 0;
  if (files.length >= 3) {
    showToast(`Mengoptimalkan ${files.length} foto...`);
  }
  for (const file of files) {
    try {
      const loaded = await loadPhotoFileOptimized(file);
      job.photos.push({
        id: nextId('img'),
        name: file.name,
        dataUrl: loaded.dataUrl,
        thumbUrl: loaded.thumbUrl,
        naturalWidth: loaded.naturalWidth,
        naturalHeight: loaded.naturalHeight,
        rotation: 0,
        fitMode: 'inherit',
        fullRow: false,
      });
      added += 1;
    } catch (err) {
      showToast(err.message);
    }
  }

  if (added > 0) {
    renderJobs();
    updateSummaryAndPreview();
    showToast(`${added} foto ditambahkan.`);
  }
}

function insertJobAt(index) {
  const newJob = createEmptyJob();
  const safeIndex = Math.max(0, Math.min(state.jobs.length, index));
  state.jobs.splice(safeIndex, 0, newJob);
  renderJobs();
  updateSummaryAndPreview();
  const insertedCard = els.jobsList.querySelector(`[data-job-id="${newJob.id}"]`);
  if (insertedCard) {
    insertedCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const capInput = insertedCard.querySelector('[data-field="caption"]');
    if (capInput) capInput.focus();
  }
}

function addNewJob() {
  insertJobAt(state.jobs.length);
}

// Settings listeners
function bindSettingsEvents() {
  els.instansiInput.addEventListener('input', (e) => {
    state.settings.instansi = e.target.value;
    saveSettings();
    patchPreviewHeaderTextInPlace();
    scheduleAutoSave();
  });

  els.alamatInput.addEventListener('input', (e) => {
    state.settings.alamat = e.target.value;
    saveSettings();
    patchPreviewHeaderTextInPlace();
    scheduleAutoSave();
  });

  els.rightTitleInput.addEventListener('input', (e) => {
    state.settings.rightTitle = e.target.value;
    saveSettings();
    patchPreviewHeaderTextInPlace();
    scheduleAutoSave();
  });

  els.fileNameInput.addEventListener('input', (e) => {
    state.settings.fileName = e.target.value;
    saveSettings();
    scheduleAutoSave();
  });

  els.paperSizeSelect.addEventListener('change', (e) => {
    state.settings.paperSize = e.target.value;
    saveSettings();
    applyPreviewMarginVars();
    updateSummaryAndPreview();
  });

  // Margins (Word presets + custom mm)
  const clampMarginMm = (val, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(5, Math.min(50, Math.round(n * 10) / 10));
  };

  els.marginPresetSelect.addEventListener('change', (e) => {
    const preset = e.target.value;
    state.settings.marginPreset = preset;
    els.customMarginsBox.hidden = preset !== 'custom';
    if (preset !== 'custom') {
      const m = resolveMargins(state.settings);
      state.settings.marginTopMm = m.topMm;
      state.settings.marginBottomMm = m.bottomMm;
      state.settings.marginLeftMm = m.leftMm;
      state.settings.marginRightMm = m.rightMm;
      els.marginTopInput.value = String(m.topMm);
      els.marginBottomInput.value = String(m.bottomMm);
      els.marginLeftInput.value = String(m.leftMm);
      els.marginRightInput.value = String(m.rightMm);
    }
    saveSettings();
    applyPreviewMarginVars();
    scheduleAutoSave();
  });

  [
    [els.marginTopInput, 'marginTopMm'],
    [els.marginBottomInput, 'marginBottomMm'],
    [els.marginLeftInput, 'marginLeftMm'],
    [els.marginRightInput, 'marginRightMm'],
  ].forEach(([inputEl, key]) => {
    inputEl.addEventListener('input', (e) => {
      state.settings.marginPreset = 'custom';
      els.marginPresetSelect.value = 'custom';
      state.settings[key] = clampMarginMm(e.target.value, 12.7);
      saveSettings();
      applyPreviewMarginVars();
      scheduleAutoSave();
    });
  });

  els.defaultFitSelect.addEventListener('change', (e) => {
    state.settings.defaultFitMode = e.target.value;
    saveSettings();
    renderJobs();
    updateSummaryAndPreview();
  });

  els.qualitySelect.addEventListener('change', (e) => {
    state.settings.qualityKey = e.target.value;
    saveSettings();
    scheduleAutoSave();
  });

  // Typography controls for section title & caption (instant CSS-var preview, zero image re-render)
  const clampPt = (val, fallback) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(7, Math.min(20, Math.round(num * 2) / 2));
  };

  els.sectionFontSelect.addEventListener('change', (e) => {
    state.settings.sectionFont = e.target.value;
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  els.sectionFontSizeInput.addEventListener('input', (e) => {
    state.settings.sectionFontSize = clampPt(e.target.value, 9.5);
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  els.sectionBoldCheck.addEventListener('change', (e) => {
    state.settings.sectionBold = e.target.checked;
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  els.captionFontSelect.addEventListener('change', (e) => {
    state.settings.captionFont = e.target.value;
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  els.captionFontSizeInput.addEventListener('input', (e) => {
    state.settings.captionFontSize = clampPt(e.target.value, 9);
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  els.captionBoldCheck.addEventListener('change', (e) => {
    state.settings.captionBold = e.target.checked;
    saveSettings();
    applyPreviewTypographyVars();
    scheduleAutoSave();
  });

  // Logo controls
  const applyLogoBlob = async (fileOrBlob, sourceLabel = 'ditambahkan') => {
    try {
      const loaded = await loadImageFile(fileOrBlob);
      state.settings.logoDataUrl = loaded.dataUrl;
      saveSettings();
      renderLogoPreviewSlot();
      updateSummaryAndPreview();
      showToast(`Logo instansi ${sourceLabel}.`);
    } catch (err) {
      showToast(err.message || 'Gagal memuat logo.');
    }
  };

  const handlePasteLogoEvent = async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type && item.type.startsWith('image/'));
    if (!imgItem) return false;
    const blob = imgItem.getAsFile();
    if (!blob) return false;
    e.preventDefault();
    await applyLogoBlob(blob, 'ditempel dari clipboard');
    return true;
  };

  els.logoFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await applyLogoBlob(file, 'ditambahkan');
  });

  els.pasteLogoBtn.addEventListener('click', async () => {
    if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
      try {
        const clipItems = await navigator.clipboard.read();
        for (const item of clipItems) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            await applyLogoBlob(blob, 'ditempel dari clipboard');
            return;
          }
        }
        showToast('Tidak ada gambar di clipboard. Salin gambar dulu lalu coba lagi.');
        return;
      } catch {
        // Fallback for file:// or denied clipboard permission
      }
    }
    els.logoControlBox.focus();
    showToast('Tekan Ctrl+V sekarang untuk menempel logo dari clipboard.');
  });

  els.logoControlBox.addEventListener('paste', (e) => {
    handlePasteLogoEvent(e);
  });

  // Also allow pressing Ctrl+V anywhere in the page when clipboard has an image
  document.addEventListener('paste', (e) => {
    const target = e.target;
    const isTypingField =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (isTypingField) return;
    handlePasteLogoEvent(e);
  });

  els.removeLogoBtn.addEventListener('click', () => {
    state.settings.logoDataUrl = '';
    saveSettings();
    renderLogoPreviewSlot();
    updateSummaryAndPreview();
    showToast('Logo instansi dihapus.');
  });

  els.logoPositionSelect.addEventListener('change', (e) => {
    state.settings.logoPosition = e.target.value;
    saveSettings();
    updateSummaryAndPreview();
  });

  els.logoSizeRange.addEventListener('input', (e) => {
    const val = Number(e.target.value) || 13;
    state.settings.logoSizeMm = val;
    els.logoSizeValue.textContent = String(val);
    saveSettings();
    updateSummaryAndPreview();
  });

  // Presets
  els.presetSelect.addEventListener('change', () => {
    const selectedId = els.presetSelect.value;
    els.deletePresetBtn.disabled = !selectedId;
    if (!selectedId) return;
    const preset = state.presets.find((p) => p.id === selectedId);
    if (!preset) return;
    state.settings.instansi = preset.instansi;
    state.settings.alamat = preset.alamat;
    state.settings.rightTitle = preset.rightTitle || 'DOKUMENTASI VISUAL';
    state.settings.logoDataUrl = preset.logoDataUrl || '';
    state.settings.logoPosition = preset.logoPosition || 'top-center';
    state.settings.logoSizeMm = Number(preset.logoSizeMm) || 13;
    saveSettings();
    syncSettingsInputs();
    updateSummaryAndPreview();
    showToast(`Preset "${preset.name}" dimuat.`);
  });

  els.savePresetBtn.addEventListener('click', () => {
    const defaultName =
      state.settings.instansi
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(-1)[0] || 'Preset Instansi';
    const name = window.prompt('Nama preset instansi:', defaultName);
    if (!name || !name.trim()) return;

    const existing = state.presets.find(
      (p) => p.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (existing) {
      existing.instansi = state.settings.instansi;
      existing.alamat = state.settings.alamat;
      existing.rightTitle = state.settings.rightTitle;
      existing.logoDataUrl = state.settings.logoDataUrl || '';
      existing.logoPosition = state.settings.logoPosition || 'top-center';
      existing.logoSizeMm = Number(state.settings.logoSizeMm) || 13;
      savePresets();
      renderPresetsDropdown();
      els.presetSelect.value = existing.id;
      els.deletePresetBtn.disabled = false;
      showToast(`Preset "${existing.name}" diperbarui.`);
    } else {
      const newPreset = {
        id: nextId('preset'),
        name: name.trim(),
        instansi: state.settings.instansi,
        alamat: state.settings.alamat,
        rightTitle: state.settings.rightTitle,
        logoDataUrl: state.settings.logoDataUrl || '',
        logoPosition: state.settings.logoPosition || 'top-center',
        logoSizeMm: Number(state.settings.logoSizeMm) || 13,
      };
      state.presets.push(newPreset);
      savePresets();
      renderPresetsDropdown();
      els.presetSelect.value = newPreset.id;
      els.deletePresetBtn.disabled = false;
      showToast(`Preset "${newPreset.name}" tersimpan.`);
    }
  });

  els.deletePresetBtn.addEventListener('click', () => {
    const selectedId = els.presetSelect.value;
    if (!selectedId) return;
    const idx = state.presets.findIndex((p) => p.id === selectedId);
    if (idx === -1) return;
    const removed = state.presets.splice(idx, 1)[0];
    savePresets();
    renderPresetsDropdown();
    showToast(`Preset "${removed.name}" dihapus.`);
  });

  // Sidebar toggle (collapsible left settings panel)
  const applySidebarVisibility = (visible) => {
    const isVisible = visible !== false;
    state.settings.showSidebar = isVisible;
    els.appBody.classList.toggle('sidebar-hidden', !isVisible);
    els.toggleSidebarBtn.setAttribute('aria-pressed', String(isVisible));
  };

  applySidebarVisibility(state.settings.showSidebar !== false);

  els.toggleSidebarBtn.addEventListener('click', () => {
    applySidebarVisibility(!state.settings.showSidebar);
    saveSettings();
  });

  els.closeSidebarBtn.addEventListener('click', () => {
    applySidebarVisibility(false);
    saveSettings();
  });

  // Preview toggle
  els.togglePreviewBtn.addEventListener('click', () => {
    state.showPreview = !state.showPreview;
    els.workspace.classList.toggle('preview-hidden', !state.showPreview);
    els.togglePreviewBtn.setAttribute('aria-pressed', String(state.showPreview));
    if (state.showPreview) {
      renderPreview(buildDocumentPages(state.jobs));
    }
  });

  // Split-pane resizer
  const applyEditorWidthPct = (pct) => {
    const clamped = Math.max(28, Math.min(75, Math.round(pct * 10) / 10));
    state.settings.editorWidthPct = clamped;
    els.workspace.style.setProperty('--editor-pct', `${clamped}%`);
  };

  applyEditorWidthPct(Number(state.settings.editorWidthPct) || 57);

  let isDraggingResizer = false;

  els.paneResizer.addEventListener('pointerdown', (e) => {
    isDraggingResizer = true;
    els.workspace.classList.add('is-resizing');
    els.paneResizer.setPointerCapture(e.pointerId);
  });

  els.paneResizer.addEventListener('pointermove', (e) => {
    if (!isDraggingResizer) return;
    const rect = els.workspace.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    applyEditorWidthPct(pct);
  });

  const stopResizing = (e) => {
    if (!isDraggingResizer) return;
    isDraggingResizer = false;
    els.workspace.classList.remove('is-resizing');
    if (e && els.paneResizer.hasPointerCapture(e.pointerId)) {
      els.paneResizer.releasePointerCapture(e.pointerId);
    }
    saveSettings();
  };

  els.paneResizer.addEventListener('pointerup', stopResizing);
  els.paneResizer.addEventListener('pointercancel', stopResizing);

  els.paneResizer.addEventListener('dblclick', () => {
    applyEditorWidthPct(57);
    saveSettings();
    showToast('Ukuran panel dikembalikan ke posisi awal.');
  });

  els.paneResizer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      applyEditorWidthPct((Number(state.settings.editorWidthPct) || 57) - 3);
      saveSettings();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      applyEditorWidthPct((Number(state.settings.editorWidthPct) || 57) + 3);
      saveSettings();
    }
  });

  // Save / Open / New Draft
  els.saveDraftBtn.addEventListener('click', () => {
    try {
      const savedName = downloadProjectFile(state.settings, state.jobs);
      showToast(`Draft disimpan ke ${savedName}`);
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan file draft.');
    }
  });

  els.openDraftInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const loaded = await readProjectFile(file);
      await applyLoadedDraft(loaded);
      await saveAutoDraft(buildProjectPayload(state.settings, state.jobs));
      showToast(`Draft "${file.name}" berhasil dibuka.`);
    } catch (err) {
      showToast(err?.message || 'Gagal membuka file draft.');
    }
  });

  els.newProjectBtn.addEventListener('click', async () => {
    const hasData = state.jobs.some(
      (j) => j.photos.length > 0 || j.caption.trim() || j.sectionTitle.trim()
    );
    if (
      hasData &&
      !window.confirm(
        'Mulai laporan baru? Daftar pekerjaan dan foto saat ini akan dikosongkan (header instansi tetap tersimpan).'
      )
    ) {
      return;
    }
    revokeAllThumbs(state.jobs);
    clearDocxPhotoCache();
    state.jobs = [createEmptyJob()];
    await clearAutoDraft();
    renderJobs();
    updateSummaryAndPreview(true);
    showToast('Laporan baru siap diisi.');
  });

  // Add Job
  els.addJobBtn.addEventListener('click', addNewJob);

  // Export DOCX
  els.exportBtn.addEventListener('click', handleExportDocx);
}

async function applyLoadedDraft(payload) {
  revokeAllThumbs(state.jobs);
  clearDocxPhotoCache();

  if (payload.settings && typeof payload.settings === 'object') {
    state.settings = {
      ...state.settings,
      ...payload.settings,
      fitModeMigratedV2: true,
    };
    saveSettings();
    syncSettingsInputs();
  }

  const restoredJobs = [];
  for (const job of payload.jobs || []) {
    const validPhotos = (job.photos || []).filter(
      (p) => p && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:')
    );
    const photos = [];
    for (const p of validPhotos) {
      const thumbUrl = await createThumbUrlFromDataUrl(p.dataUrl);
      photos.push({
        id: p.id || nextId('img'),
        name: p.name || 'foto.jpg',
        dataUrl: p.dataUrl,
        thumbUrl,
        naturalWidth: Number(p.naturalWidth) || 0,
        naturalHeight: Number(p.naturalHeight) || 0,
        rotation: Number(p.rotation) || 0,
        fitMode: p.fitMode || 'inherit',
        fullRow: Boolean(p.fullRow),
      });
    }
    restoredJobs.push({
      id: job.id || nextId('job'),
      sectionTitle: job.sectionTitle || '',
      caption: job.caption || '',
      photos,
    });
  }

  state.jobs = restoredJobs.length > 0 ? restoredJobs : [createEmptyJob()];
  renderJobs();
  updateSummaryAndPreview(true);
}

async function handleExportDocx() {
  if (state.isExporting) return;
  state.isExporting = true;
  els.exportBtn.disabled = true;
  els.exportBtnLabel.textContent = 'Memproses foto...';
  els.exportProgress.hidden = false;
  els.exportProgressBar.style.transform = 'scaleX(0.05)';

  try {
    const blob = await generateDocxBlob(state.settings, state.jobs, (ratio, done, total) => {
      els.exportBtnLabel.textContent = `Memproses ${done}/${total}...`;
      els.exportProgressBar.style.transform = `scaleX(${Math.max(0.05, ratio)})`;
    });

    els.exportBtnLabel.textContent = 'Menyimpan file...';
    const rawName = (state.settings.fileName || 'DOKUMENTASI - Laporan Progres').trim();
    const safeName = rawName.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.docx$/i, '');
    const fileName = `${safeName || 'DOKUMENTASI'}.docx`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    showToast(`Berhasil mengunduh ${fileName}`);
  } catch (err) {
    console.error(err);
    showToast(err?.message || 'Gagal membuat dokumen .docx');
  } finally {
    state.isExporting = false;
    els.exportBtnLabel.textContent = 'Unduh .docx';
    els.exportProgress.hidden = true;
    els.exportProgressBar.style.transform = 'scaleX(0)';
    updateSummaryAndPreview();
  }
}

// Init
syncSettingsInputs();
renderPresetsDropdown();
bindSettingsEvents();
renderJobs();
updateSummaryAndPreview(true);

// Restore last auto-saved draft from IndexedDB (if any)
loadAutoDraft().then(async (draft) => {
  if (!draft || !Array.isArray(draft.jobs)) return;
  const hasContent = draft.jobs.some(
    (j) => (j.photos && j.photos.length > 0) || (j.caption && j.caption.trim()) || (j.sectionTitle && j.sectionTitle.trim())
  );
  if (!hasContent) return;
  await applyLoadedDraft(draft);
  showToast('Draft terakhir dipulihkan otomatis.');
});
