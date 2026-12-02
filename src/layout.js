// Shared pagination and page geometry engine for both live preview and DOCX export

export const PAPER_SPECS = {
  A4: {
    label: 'A4 Portrait',
    widthMm: 210,
    heightMm: 297,
  },
  F4: {
    label: 'F4 / Folio Portrait',
    widthMm: 215,
    heightMm: 330,
  },
};

export const MARGIN_PRESETS = {
  narrow: {
    label: 'Narrow / Sempit (12,7 mm)',
    topMm: 12.7,
    bottomMm: 12.7,
    leftMm: 12.7,
    rightMm: 12.7,
  },
  moderate: {
    label: 'Moderate / Sedang (25,4 × 19,1 mm)',
    topMm: 25.4,
    bottomMm: 25.4,
    leftMm: 19.1,
    rightMm: 19.1,
  },
  normal: {
    label: 'Normal (25,4 mm)',
    topMm: 25.4,
    bottomMm: 25.4,
    leftMm: 25.4,
    rightMm: 25.4,
  },
  custom: {
    label: 'Custom (Atur sendiri)',
    topMm: 12.7,
    bottomMm: 12.7,
    leftMm: 15,
    rightMm: 15,
  },
};

export function resolveMargins(settings) {
  const presetKey = settings?.marginPreset || 'narrow';
  if (presetKey === 'custom') {
    const clamp = (val, fallback) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(5, Math.min(50, Math.round(n * 10) / 10));
    };
    return {
      topMm: clamp(settings?.marginTopMm, 12.7),
      bottomMm: clamp(settings?.marginBottomMm, 12.7),
      leftMm: clamp(settings?.marginLeftMm, 15),
      rightMm: clamp(settings?.marginRightMm, 15),
    };
  }
  const p = MARGIN_PRESETS[presetKey] || MARGIN_PRESETS.narrow;
  return {
    topMm: p.topMm,
    bottomMm: p.bottomMm,
    leftMm: p.leftMm,
    rightMm: p.rightMm,
  };
}

/**
 * Computes exact printable width and photo box sizes that cleanly fill the chosen page & margins
 * without leaving large empty space at the bottom or overflowing to an extra page.
 */
export function computePageGeometry(paperSize, margins, extraHeaderHeightMm = 0) {
  const paper = PAPER_SPECS[paperSize] || PAPER_SPECS.A4;
  const headerDistMm = Math.max(6, Math.min(margins.topMm, 10));
  // Header table height (~19mm) + optional vertical logo + gap below header (~3mm)
  const headerTotalMm = 22 + extraHeaderHeightMm;
  const bodyTopMm = Math.max(margins.topMm, headerDistMm + headerTotalMm);

  const usableWidthMm = Math.max(100, paper.widthMm - margins.leftMm - margins.rightMm);
  const colWidthMm = usableWidthMm / 2;

  const boxWidthMm = Math.max(45, Math.floor((colWidthMm - 4.5) * 10) / 10);
  const fullRowBoxWidthMm = Math.max(90, Math.floor((usableWidthMm - 4.5) * 10) / 10);

  const availableBodyHeightMm = Math.max(140, paper.heightMm - bodyTopMm - margins.bottomMm);
  // Reserve space for optional section heading (~7mm) + 2 rows of cell padding & captions (~18mm) + safety (~3mm)
  const boxHeightMm = Math.max(68, Math.floor((availableBodyHeightMm - 28) / 2));

  return {
    paper,
    headerDistMm,
    bodyTopMm,
    usableWidthMm,
    boxWidthMm,
    boxHeightMm,
    fullRowBoxWidthMm,
  };
}

export const QUALITY_PRESETS = {
  light: { ppi: 150, jpegQuality: 0.78, label: 'Web 150 ppi (Ringan)' },
  standard: { ppi: 220, jpegQuality: 0.85, label: 'Cetak 220 ppi (Standar Word)' },
  high: { ppi: 300, jpegQuality: 0.9, label: 'Cetak Tinggi 300 ppi' },
};

/**
 * Packs jobs into pages of at most 2 rows (max 4 normal photos, or 2-3 photos when full-row horizontal photos are used).
 * - Caption is attached ONLY to the first photo of each job.
 * - Jobs without a new sectionTitle flow seamlessly into empty slots on the current page.
 * - A job with a non-empty sectionTitle starts a fresh page (if current page already has photos)
 *   so the section title sits cleanly above the table.
 * - A photo with `photo.fullRow === true` occupies 1 full row (2 columns merged).
 */
export function buildDocumentPages(jobs) {
  const pages = [];
  let currentPage = null;

  const startNewPage = (sectionTitle = '') => {
    if (currentPage && currentPage.rows.length > 0) {
      pages.push(currentPage);
    }
    currentPage = {
      pageNumber: pages.length + 1,
      sectionTitle: sectionTitle.trim(),
      rows: [],
      cells: [],
    };
  };

  for (const job of jobs) {
    if (!job.photos || job.photos.length === 0) continue;

    const sectionTitle = (job.sectionTitle || '').trim();
    const caption = (job.caption || '').trim();

    if (sectionTitle) {
      if (!currentPage || currentPage.rows.length > 0) {
        startNewPage(sectionTitle);
      } else {
        currentPage.sectionTitle = sectionTitle;
      }
    } else if (!currentPage) {
      startNewPage('');
    }

    job.photos.forEach((photo, idx) => {
      const cell = {
        photo,
        caption: idx === 0 ? caption : '',
        jobId: job.id,
        photoIndexInJob: idx,
        fullRow: Boolean(photo.fullRow),
      };

      if (cell.fullRow) {
        // Needs a brand new full row; if current page already has 2 rows, move to next page
        if (currentPage.rows.length >= 2) {
          startNewPage('');
        }
        currentPage.rows.push({
          type: 'full',
          cells: [cell],
        });
        currentPage.cells.push(cell);
      } else {
        // Can fit into the right slot of the last row if it's a split row with 1 photo
        const lastRow = currentPage.rows[currentPage.rows.length - 1];
        if (lastRow && lastRow.type === 'split' && lastRow.cells.length < 2) {
          lastRow.cells.push(cell);
          currentPage.cells.push(cell);
        } else {
          // Need a new split row; if current page already has 2 rows, move to next page
          if (currentPage.rows.length >= 2) {
            startNewPage('');
          }
          currentPage.rows.push({
            type: 'split',
            cells: [cell],
          });
          currentPage.cells.push(cell);
        }
      }
    });
  }

  if (currentPage && currentPage.rows.length > 0) {
    pages.push(currentPage);
  }

  pages.forEach((page, index) => {
    page.pageNumber = index + 1;
  });

  return pages;
}

export function resolveFitMode(photoFitMode, defaultFitMode) {
  if (photoFitMode === 'fit' || photoFitMode === 'stretch' || photoFitMode === 'crop') {
    return photoFitMode;
  }
  return defaultFitMode || 'fit';
}
