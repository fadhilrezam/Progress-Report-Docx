import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  buildDocumentPages,
  computePageGeometry,
  resolveMargins,
} from './layout.js';
import { processLogoForDocx, processPhotoForDocx } from './imageProcessor.js';

const MM_TO_TWIP = 56.6929133858;
const MM_TO_PX_96DPI = 96 / 25.4;

function mmToTwip(mm) {
  return Math.round(mm * MM_TO_TWIP);
}

function mmToPx(mm) {
  return Math.round(mm * MM_TO_PX_96DPI);
}

function createHeaderTable(settings, contentWidthTwip, processedLogo) {
  const halfWidth = Math.floor(contentWidthTwip / 2);
  const instansiLines = (settings.instansi || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const alamat = (settings.alamat || '').trim();
  const rightTitle = (settings.rightTitle || 'DOKUMENTASI VISUAL').trim();
  const logoPosition = settings.logoPosition || 'top-center';

  const textParagraphs = [];

  if (instansiLines.length === 0 && !alamat) {
    textParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0, line: 240 },
        children: [
          new TextRun({
            text: 'NAMA INSTANSI',
            font: 'Calibri',
            size: 17, // 8.5pt
            color: '000000',
          }),
        ],
      })
    );
  } else {
    instansiLines.forEach((line) => {
      textParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0, line: 220 },
          children: [
            new TextRun({
              text: line,
              font: 'Calibri',
              size: 17, // 8.5pt
              color: '000000',
            }),
          ],
        })
      );
    });

    if (alamat) {
      textParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 30, after: 0, line: 220 },
          children: [
            new TextRun({
              text: alamat,
              font: 'Calibri',
              size: 16, // 8pt
              color: '000000',
            }),
          ],
        })
      );
    }
  }

  const thinBorder = {
    style: BorderStyle.SINGLE,
    size: 6, // 0.75pt
    color: '000000',
  };
  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: 'FFFFFF',
  };

  let leftCellChildren = textParagraphs;

  if (processedLogo) {
    const logoImageRun = new ImageRun({
      type: 'png',
      data: processedLogo.data,
      transformation: {
        width: mmToPx(processedLogo.displayWidthMm),
        height: mmToPx(processedLogo.displayHeightMm),
      },
    });

    if (logoPosition === 'left' || logoPosition === 'right') {
      const innerAvailableTwip = Math.max(1200, halfWidth - 200);
      const logoColTwip = Math.min(
        Math.round(innerAvailableTwip * 0.32),
        mmToTwip(processedLogo.displayWidthMm + 3)
      );
      const textColTwip = innerAvailableTwip - logoColTwip;

      const logoCell = new TableCell({
        width: { size: logoColTwip, type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 0, bottom: 0, left: 20, right: 20 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [logoImageRun],
          }),
        ],
      });

      const textCell = new TableCell({
        width: { size: textColTwip, type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 0, bottom: 0, left: 40, right: 40 },
        children: textParagraphs,
      });

      const isLeft = logoPosition === 'left';
      leftCellChildren = [
        new Table({
          width: { size: innerAvailableTwip, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: isLeft ? [logoColTwip, textColTwip] : [textColTwip, logoColTwip],
          borders: {
            top: noBorder,
            bottom: noBorder,
            left: noBorder,
            right: noBorder,
            insideHorizontal: noBorder,
            insideVertical: noBorder,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: isLeft ? [logoCell, textCell] : [textCell, logoCell],
            }),
          ],
        }),
      ];
    } else {
      let logoAlignment = AlignmentType.CENTER;
      if (logoPosition === 'top-left') logoAlignment = AlignmentType.LEFT;
      if (logoPosition === 'top-right') logoAlignment = AlignmentType.RIGHT;

      const isBottom = logoPosition === 'bottom-center';
      const logoParagraph = new Paragraph({
        alignment: logoAlignment,
        spacing: {
          before: isBottom ? 60 : 0,
          after: isBottom ? 0 : 60,
        },
        children: [logoImageRun],
      });

      leftCellChildren = isBottom
        ? [...textParagraphs, logoParagraph]
        : [logoParagraph, ...textParagraphs];
    }
  }

  return new Table({
    width: { size: contentWidthTwip, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [halfWidth, contentWidthTwip - halfWidth],
    borders: {
      top: thinBorder,
      bottom: thinBorder,
      left: thinBorder,
      right: thinBorder,
      insideHorizontal: noBorder,
      insideVertical: thinBorder,
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 100, right: 100 },
            children: leftCellChildren,
          }),
          new TableCell({
            width: { size: contentWidthTwip - halfWidth, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: rightTitle,
                    font: 'Calibri',
                    size: 20, // 10pt
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function createPhotoCell(processedCell, colWidthTwip, columnSpan = 1, captionStyle = {}) {
  const children = [];

  if (processedCell) {
    const capFont = captionStyle.font || 'Calibri';
    const capSizeHalfPt = Math.round((Number(captionStyle.sizePt) || 9) * 2);
    const capBold = Boolean(captionStyle.bold);

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
          new ImageRun({
            type: 'jpg',
            data: processedCell.image.data,
            transformation: {
              width: mmToPx(processedCell.image.displayWidthMm),
              height: mmToPx(processedCell.image.displayHeightMm),
            },
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 20, after: 0, line: 220 },
        children: [
          new TextRun({
            text: processedCell.caption ? processedCell.caption : ' ',
            font: capFont,
            bold: processedCell.caption ? capBold : false,
            size: capSizeHalfPt,
            color: '000000',
          }),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [],
      })
    );
  }

  return new TableCell({
    width: { size: colWidthTwip, type: WidthType.DXA },
    columnSpan: columnSpan > 1 ? columnSpan : undefined,
    verticalAlign: VerticalAlign.TOP,
    margins: {
      top: 100,
      bottom: 80,
      left: 90,
      right: 90,
    },
    children,
  });
}

/**
 * Generates a .docx Blob from the current app settings and jobs list.
 */
export async function generateDocxBlob(settings, jobs, onProgress) {
  const pages = buildDocumentPages(jobs);

  if (pages.length === 0) {
    throw new Error('Belum ada foto yang diunggah untuk dijadikan dokumen.');
  }

  const totalPhotos = pages.reduce((sum, p) => sum + p.cells.length, 0);
  let processedCount = 0;

  // Optional header logo processing
  let processedLogo = null;
  let extraHeaderHeightMm = 0;
  if (settings.logoDataUrl) {
    const logoPos = settings.logoPosition || 'top-center';
    const isHorizontalLogo = logoPos === 'left' || logoPos === 'right';
    const maxLogoWidthMm = isHorizontalLogo ? 22 : 34;
    processedLogo = await processLogoForDocx(
      settings.logoDataUrl,
      settings.logoSizeMm || 13,
      maxLogoWidthMm
    );
    if (!isHorizontalLogo) {
      extraHeaderHeightMm = processedLogo.displayHeightMm + 3;
    }
  }

  const margins = resolveMargins(settings);
  const geom = computePageGeometry(settings.paperSize, margins, extraHeaderHeightMm);
  const { paper } = geom;

  // Process photos with a lightweight bounded parallel pool (max 4 at once) + Smart Cache
  // Fast on multi-core CPUs while keeping peak RAM/CPU low so PC stays responsive
  const processedPages = pages.map((page) => ({
    sectionTitle: page.sectionTitle,
    rows: page.rows.map((row) => ({
      type: row.type,
      cells: new Array(row.cells.length),
    })),
  }));

  const tasks = [];
  pages.forEach((page, pIdx) => {
    page.rows.forEach((row, rIdx) => {
      const targetWidthMm = row.type === 'full' ? geom.fullRowBoxWidthMm : geom.boxWidthMm;
      row.cells.forEach((cell, cIdx) => {
        tasks.push({ pIdx, rIdx, cIdx, cell, targetWidthMm });
      });
    });
  });

  const CONCURRENCY = 4;
  let nextTaskIdx = 0;

  const runWorker = async () => {
    while (nextTaskIdx < tasks.length) {
      const current = tasks[nextTaskIdx];
      nextTaskIdx += 1;
      const image = await processPhotoForDocx(current.cell.photo, {
        boxWidthMm: current.targetWidthMm,
        boxHeightMm: geom.boxHeightMm,
        defaultFitMode: settings.defaultFitMode,
        qualityKey: settings.qualityKey,
      });
      processedPages[current.pIdx].rows[current.rIdx].cells[current.cIdx] = {
        caption: current.cell.caption,
        image,
      };
      processedCount += 1;
      if (onProgress) {
        onProgress(processedCount / totalPhotos, processedCount, totalPhotos);
      }
    }
  };

  const workerCount = Math.min(CONCURRENCY, tasks.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  const pageWidthTwip = mmToTwip(paper.widthMm);
  const pageHeightTwip = mmToTwip(paper.heightMm);
  const marginLeftTwip = mmToTwip(margins.leftMm);
  const marginRightTwip = mmToTwip(margins.rightMm);
  const contentWidthTwip = pageWidthTwip - marginLeftTwip - marginRightTwip;
  const colWidthTwip = Math.floor(contentWidthTwip / 2);
  const col2WidthTwip = contentWidthTwip - colWidthTwip;

  const gridBorder = {
    style: BorderStyle.SINGLE,
    size: 4, // 0.5pt crisp black border
    color: '000000',
  };

  const sectionFont = settings.sectionFont || 'Calibri';
  const sectionSizeHalfPt = Math.round((Number(settings.sectionFontSize) || 9.5) * 2);
  const sectionBold = settings.sectionBold !== false;

  const captionStyle = {
    font: settings.captionFont || 'Calibri',
    sizePt: Number(settings.captionFontSize) || 9,
    bold: Boolean(settings.captionBold),
  };

  const bodyChildren = [];

  processedPages.forEach((page, pageIndex) => {
    if (pageIndex > 0) {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [new PageBreak()],
        })
      );
    }

    if (page.sectionTitle) {
      bodyChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 80 },
          children: [
            new TextRun({
              text: page.sectionTitle,
              font: sectionFont,
              bold: sectionBold,
              size: sectionSizeHalfPt,
              color: '000000',
            }),
          ],
        })
      );
    }

    const rows = page.rows.map((row) => {
      if (row.type === 'full') {
        return new TableRow({
          cantSplit: true,
          children: [createPhotoCell(row.cells[0] || null, contentWidthTwip, 2, captionStyle)],
        });
      }
      const leftCell = row.cells[0] || null;
      const rightCell = row.cells[1] || null;
      return new TableRow({
        cantSplit: true,
        children: [
          createPhotoCell(leftCell, colWidthTwip, 1, captionStyle),
          createPhotoCell(rightCell, col2WidthTwip, 1, captionStyle),
        ],
      });
    });

    bodyChildren.push(
      new Table({
        width: { size: contentWidthTwip, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [colWidthTwip, col2WidthTwip],
        borders: {
          top: gridBorder,
          bottom: gridBorder,
          left: gridBorder,
          right: gridBorder,
          insideHorizontal: gridBorder,
          insideVertical: gridBorder,
        },
        rows,
      })
    );
  });

  const headerTable = createHeaderTable(settings, contentWidthTwip, processedLogo);

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 18,
            color: '000000',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthTwip,
              height: pageHeightTwip,
            },
            margin: {
              top: mmToTwip(geom.bodyTopMm),
              bottom: mmToTwip(margins.bottomMm),
              left: marginLeftTwip,
              right: marginRightTwip,
              header: mmToTwip(geom.headerDistMm),
              footer: mmToTwip(Math.min(margins.bottomMm, 10)),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              headerTable,
              new Paragraph({
                spacing: { before: 0, after: 80 },
                children: [],
              }),
            ],
          }),
        },
        children: bodyChildren,
      },
    ],
  });

  return Packer.toBlob(doc);
}
