import { generateCsvContent } from './eduLogic';

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const csv = generateCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerPrintPdf(): void {
  window.print();
}

export function exportTimetableImage(
  title: string,
  days: string[],
  rows: { dayIndex: number; time: string; subject: string; classroom: string; room: string }[],
  isRtl: boolean
): void {
  const width = 1200;
  const height = 740;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Clean background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header strip
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, width, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Cairo, Plus Jakarta Sans, sans-serif';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.fillText(title, isRtl ? width - 32 : 32, 48);

  const colWidth = (width - 64) / days.length;
  const topY = 104;

  days.forEach((dayLabel, idx) => {
    const colIndex = isRtl ? days.length - 1 - idx : idx;
    const x = 32 + colIndex * colWidth;

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(x + 4, topY, colWidth - 8, 40);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px Cairo, Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dayLabel, x + colWidth / 2, topY + 25);

    const dayRows = rows.filter((r) => r.dayIndex === idx);
    dayRows.forEach((item, rIdx) => {
      const cardY = topY + 54 + rIdx * 102;
      if (cardY + 90 > height - 20) return;

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.fillRect(x + 4, cardY, colWidth - 8, 90);
      ctx.strokeRect(x + 4, cardY, colWidth - 8, 90);

      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 13px IBM Plex Mono, monospace';
      ctx.fillText(item.time, x + colWidth / 2, cardY + 22);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px Cairo, Plus Jakarta Sans, sans-serif';
      ctx.fillText(item.subject.slice(0, 22), x + colWidth / 2, cardY + 48);

      ctx.fillStyle = '#475569';
      ctx.font = '12px Cairo, Plus Jakarta Sans, sans-serif';
      ctx.fillText(`${item.classroom.slice(0, 16)} · ${item.room}`, x + colWidth / 2, cardY + 72);
    });
  });

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = 'edu-organize-timetable.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface StudentTranscriptPngOptions {
  filename: string;
  isRtl: boolean;
  institutionName: string;
  academicYear: string;
  city: string;
  reportTitle: string;
  generatedDateLabel: string;
  studentName: string;
  registrationNumber: string;
  classroomLabel: string;
  streamLabel: string;
  generalAverageLabel: string;
  generalAverageValue: string;
  appreciationLabel: string;
  appreciationValue: string;
  headers: {
    subject: string;
    scores: string;
    assessments: string;
    coefficient: string;
    average: string;
    weighted: string;
    notes: string;
  };
  rows: {
    subject: string;
    scores: string;
    assessments: string;
    coefficient: string;
    average: string;
    weighted: string;
    note: string;
    averageNumeric: number;
  }[];
  totals: {
    label: string;
    totalCoefficients: string;
    totalWeightedPoints: string;
    generalAverage: string;
  };
  signatures: {
    teacher: string;
    director: string;
  };
  emptyText: string;
}

export interface ClassTranscriptPngOptions {
  filename: string;
  isRtl: boolean;
  institutionName: string;
  academicYear: string;
  city: string;
  reportTitle: string;
  generatedDateLabel: string;
  classroomName: string;
  classroomLevel: string;
  stats: {
    classAverageLabel: string;
    classAverageValue: string;
    highestLabel: string;
    highestValue: string;
    lowestLabel: string;
    lowestValue: string;
    passRateLabel: string;
    passRateValue: string;
  };
  headers: {
    rank: string;
    regNumber: string;
    student: string;
    subjectsCount: string;
    average: string;
    appreciation: string;
  };
  rows: {
    rank: string;
    regNumber: string;
    student: string;
    subjectsCount: string;
    average: string;
    appreciation: string;
    averageNumeric: number | null;
  }[];
  signatures: {
    teacher: string;
    director: string;
  };
  emptyText: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCellText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign,
  forceLtr = false
): void {
  const prevDir = ctx.direction;
  if (forceLtr) {
    ctx.direction = 'ltr';
  }
  ctx.textAlign = align;
  let display = text;
  while (display.length > 3 && ctx.measureText(display).width > maxWidth) {
    display = `${display.slice(0, -2)}…`;
  }
  ctx.fillText(display, x, y);
  if (forceLtr) {
    ctx.direction = prevDir;
  }
}

function getScoreColor(avg: number | null): string {
  if (avg === null) return '#64748b';
  if (avg >= 14) return '#047857';
  if (avg >= 10) return '#1d4ed8';
  return '#dc2626';
}

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string): string {
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}

export function exportStudentTranscriptPng(options: StudentTranscriptPngOptions): string | null {
  const width = 1240;
  const margin = 44;
  const contentWidth = width - margin * 2;
  const rowHeight = 48;
  const tableRowsCount = Math.max(options.rows.length, 1);
  const height = Math.max(920, 440 + tableRowsCount * rowHeight + 210);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { isRtl } = options;
  ctx.direction = isRtl ? 'rtl' : 'ltr';

  // White page background + outer subtle frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Institutional header bar
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(20, 20, width - 40, 120);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(20, 140, width - 40, 5);

  // Institution & report title
  const startX = isRtl ? width - margin : margin;
  const endX = isRtl ? margin : width - margin;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.institutionName, startX, 72, 640, startAlign);

  ctx.fillStyle = '#dbeafe';
  ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, `${options.academicYear} · ${options.city}`, startX, 106, 640, startAlign);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.reportTitle, endX, 72, 460, endAlign);

  ctx.fillStyle = '#bfdbfe';
  ctx.font = '14px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.generatedDateLabel, endX, 106, 460, endAlign);

  // Student info card
  const infoY = 172;
  const infoH = 122;
  drawRoundedRect(ctx, margin, infoY, contentWidth, infoH, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerStartX = isRtl ? width - margin - 24 : margin + 24;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.studentName, innerStartX, infoY + 42, 680, startAlign);

  ctx.fillStyle = '#475569';
  ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(
    ctx,
    options.streamLabel ? `${options.classroomLabel} · ${options.streamLabel}` : options.classroomLabel,
    innerStartX,
    infoY + 74,
    680,
    startAlign
  );

  ctx.fillStyle = '#64748b';
  ctx.font = '600 14px Cairo, IBM Plex Mono, sans-serif';
  drawCellText(ctx, options.registrationNumber, innerStartX, infoY + 102, 520, startAlign);

  // Prominent average badge box on opposite side
  const avgBoxW = 290;
  const avgBoxH = 88;
  const avgBoxX = isRtl ? margin + 20 : width - margin - avgBoxW - 20;
  const avgBoxY = infoY + 17;
  drawRoundedRect(ctx, avgBoxX, avgBoxY, avgBoxW, avgBoxH, 10);
  ctx.fillStyle = '#eff6ff';
  ctx.fill();
  ctx.strokeStyle = '#bfdbfe';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1e40af';
  ctx.font = '600 13px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.generalAverageLabel, avgBoxX + avgBoxW / 2, avgBoxY + 24, avgBoxW - 20, 'center');

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 26px IBM Plex Mono, monospace';
  drawCellText(ctx, options.generalAverageValue, avgBoxX + avgBoxW / 2, avgBoxY + 56, avgBoxW - 20, 'center', true);

  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 13px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(
    ctx,
    `${options.appreciationLabel}: ${options.appreciationValue}`,
    avgBoxX + avgBoxW / 2,
    avgBoxY + 78,
    avgBoxW - 20,
    'center'
  );

  // Table layout (7 columns)
  const colSpecs = [
    { key: 'subject', ratio: 0.19, label: options.headers.subject },
    { key: 'scores', ratio: 0.18, label: options.headers.scores },
    { key: 'assessments', ratio: 0.12, label: options.headers.assessments },
    { key: 'coefficient', ratio: 0.08, label: options.headers.coefficient },
    { key: 'average', ratio: 0.13, label: options.headers.average },
    { key: 'weighted', ratio: 0.14, label: options.headers.weighted },
    { key: 'notes', ratio: 0.16, label: options.headers.notes },
  ];

  // Compute physical x start & width for each column respecting RTL
  let cursor = margin;
  const orderedCols = isRtl ? [...colSpecs].reverse() : colSpecs;
  const colMap = new Map<string, { x: number; w: number }>();
  for (const col of orderedCols) {
    const w = Math.floor(contentWidth * col.ratio);
    colMap.set(col.key, { x: cursor, w });
    cursor += w;
  }

  const tableY = infoY + infoH + 28;
  const headerH = 46;

  // Table header background
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(margin, tableY, contentWidth, headerH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(margin, tableY, contentWidth, headerH);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 13px Cairo, Plus Jakarta Sans, sans-serif';
  for (const col of colSpecs) {
    const rect = colMap.get(col.key)!;
    const isTextCol = col.key === 'subject' || col.key === 'notes';
    const tx = isTextCol ? (isRtl ? rect.x + rect.w - 14 : rect.x + 14) : rect.x + rect.w / 2;
    const align: CanvasTextAlign = isTextCol ? startAlign : 'center';
    const maxW = isTextCol ? rect.w - 20 : rect.w - 8;
    drawCellText(ctx, col.label, tx, tableY + 28, maxW, align);
  }

  let currentY = tableY + headerH;

  if (options.rows.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(margin, currentY, contentWidth, 72);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(margin, currentY, contentWidth, 72);
    ctx.fillStyle = '#64748b';
    ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
    drawCellText(ctx, options.emptyText, width / 2, currentY + 42, contentWidth - 40, 'center');
    currentY += 72;
  } else {
    options.rows.forEach((row, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(margin, currentY, contentWidth, rowHeight);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(margin, currentY, contentWidth, rowHeight);

      const subjRect = colMap.get('subject')!;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px Cairo, Plus Jakarta Sans, sans-serif';
      drawCellText(
        ctx,
        row.subject,
        isRtl ? subjRect.x + subjRect.w - 14 : subjRect.x + 14,
        currentY + 30,
        subjRect.w - 24,
        startAlign
      );

      const scoresRect = colMap.get('scores')!;
      ctx.fillStyle = '#334155';
      ctx.font = '600 13px IBM Plex Mono, monospace';
      drawCellText(
        ctx,
        row.scores,
        scoresRect.x + scoresRect.w / 2,
        currentY + 30,
        scoresRect.w - 12,
        'center',
        true
      );

      const asgRect = colMap.get('assessments')!;
      ctx.fillStyle = '#475569';
      ctx.font = '600 14px IBM Plex Mono, monospace';
      drawCellText(ctx, row.assessments, asgRect.x + asgRect.w / 2, currentY + 30, asgRect.w - 12, 'center', true);

      const coeffRect = colMap.get('coefficient')!;
      ctx.fillStyle = '#334155';
      ctx.font = '600 14px IBM Plex Mono, monospace';
      drawCellText(ctx, row.coefficient, coeffRect.x + coeffRect.w / 2, currentY + 30, coeffRect.w - 12, 'center', true);

      const avgRect = colMap.get('average')!;
      ctx.fillStyle = getScoreColor(row.averageNumeric);
      ctx.font = 'bold 15px IBM Plex Mono, monospace';
      drawCellText(ctx, row.average, avgRect.x + avgRect.w / 2, currentY + 30, avgRect.w - 12, 'center', true);

      const wRect = colMap.get('weighted')!;
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 14px IBM Plex Mono, monospace';
      drawCellText(ctx, row.weighted, wRect.x + wRect.w / 2, currentY + 30, wRect.w - 12, 'center', true);

      const noteRect = colMap.get('notes')!;
      ctx.fillStyle = '#475569';
      ctx.font = '13px Cairo, Plus Jakarta Sans, sans-serif';
      drawCellText(
        ctx,
        row.note,
        isRtl ? noteRect.x + noteRect.w - 14 : noteRect.x + 14,
        currentY + 30,
        noteRect.w - 24,
        startAlign
      );

      currentY += rowHeight;
    });

    // Summary footer row
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(margin, currentY, contentWidth, 52);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(margin, currentY, contentWidth, 52);

    const subjRect = colMap.get('subject')!;
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 15px Cairo, Plus Jakarta Sans, sans-serif';
    drawCellText(
      ctx,
      options.totals.label,
      isRtl ? subjRect.x + subjRect.w - 14 : subjRect.x + 14,
      currentY + 32,
      subjRect.w - 20,
      startAlign
    );

    const coeffRect = colMap.get('coefficient')!;
    ctx.font = 'bold 15px IBM Plex Mono, monospace';
    drawCellText(ctx, options.totals.totalCoefficients, coeffRect.x + coeffRect.w / 2, currentY + 32, coeffRect.w - 12, 'center', true);

    const avgRect = colMap.get('average')!;
    drawCellText(ctx, options.totals.generalAverage, avgRect.x + avgRect.w / 2, currentY + 32, avgRect.w - 12, 'center', true);

    const wRect = colMap.get('weighted')!;
    drawCellText(ctx, options.totals.totalWeightedPoints, wRect.x + wRect.w / 2, currentY + 32, wRect.w - 12, 'center', true);

    currentY += 52;
  }

  // Signatures footer
  const sigY = Math.max(currentY + 64, height - 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(margin + 30, sigY + 46);
  ctx.lineTo(margin + 300, sigY + 46);
  ctx.moveTo(width - margin - 300, sigY + 46);
  ctx.lineTo(width - margin - 30, sigY + 46);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 14px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(
    ctx,
    isRtl ? options.signatures.director : options.signatures.teacher,
    margin + 165,
    sigY + 18,
    260,
    'center'
  );
  drawCellText(
    ctx,
    isRtl ? options.signatures.teacher : options.signatures.director,
    width - margin - 165,
    sigY + 18,
    260,
    'center'
  );

  return triggerPngDownload(canvas, options.filename);
}

export function exportClassTranscriptPng(options: ClassTranscriptPngOptions): string | null {
  const width = 1240;
  const margin = 44;
  const contentWidth = width - margin * 2;
  const rowHeight = 46;
  const tableRowsCount = Math.max(options.rows.length, 1);
  const height = Math.max(920, 440 + tableRowsCount * rowHeight + 190);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { isRtl } = options;
  ctx.direction = isRtl ? 'rtl' : 'ltr';

  // Background + outer frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Header bar
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(20, 20, width - 40, 120);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(20, 140, width - 40, 5);

  const startX = isRtl ? width - margin : margin;
  const endX = isRtl ? margin : width - margin;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.institutionName, startX, 72, 640, startAlign);

  ctx.fillStyle = '#dbeafe';
  ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, `${options.academicYear} · ${options.city}`, startX, 106, 640, startAlign);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.reportTitle, endX, 72, 460, endAlign);

  ctx.fillStyle = '#bfdbfe';
  ctx.font = '14px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.generatedDateLabel, endX, 106, 460, endAlign);

  // Class summary card
  const infoY = 172;
  const infoH = 122;
  drawRoundedRect(ctx, margin, infoY, contentWidth, infoH, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerStartX = isRtl ? width - margin - 24 : margin + 24;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.classroomName, innerStartX, infoY + 46, 420, startAlign);

  ctx.fillStyle = '#475569';
  ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(ctx, options.classroomLevel, innerStartX, infoY + 80, 420, startAlign);

  // 4 KPI metric cells inside class card
  const kpis = [
    { label: options.stats.classAverageLabel, value: options.stats.classAverageValue, color: '#1e3a8a' },
    { label: options.stats.highestLabel, value: options.stats.highestValue, color: '#047857' },
    { label: options.stats.lowestLabel, value: options.stats.lowestValue, color: '#dc2626' },
    { label: options.stats.passRateLabel, value: options.stats.passRateValue, color: '#0f766e' },
  ];
  const kpiW = 152;
  const kpiGap = 12;
  const totalKpiW = kpis.length * kpiW + (kpis.length - 1) * kpiGap;
  const kpiStartX = isRtl ? margin + 20 : width - margin - totalKpiW - 20;
  const orderedKpis = isRtl ? [...kpis].reverse() : kpis;

  orderedKpis.forEach((kpi, idx) => {
    const kx = kpiStartX + idx * (kpiW + kpiGap);
    const ky = infoY + 19;
    drawRoundedRect(ctx, kx, ky, kpiW, 84, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '600 12px Cairo, Plus Jakarta Sans, sans-serif';
    drawCellText(ctx, kpi.label, kx + kpiW / 2, ky + 26, kpiW - 14, 'center');

    ctx.fillStyle = kpi.color;
    ctx.font = 'bold 20px IBM Plex Mono, monospace';
    drawCellText(ctx, kpi.value, kx + kpiW / 2, ky + 60, kpiW - 14, 'center', true);
  });

  // Table columns (6 columns)
  const colSpecs = [
    { key: 'rank', ratio: 0.09, label: options.headers.rank },
    { key: 'regNumber', ratio: 0.17, label: options.headers.regNumber },
    { key: 'student', ratio: 0.30, label: options.headers.student },
    { key: 'subjectsCount', ratio: 0.11, label: options.headers.subjectsCount },
    { key: 'average', ratio: 0.15, label: options.headers.average },
    { key: 'appreciation', ratio: 0.18, label: options.headers.appreciation },
  ];

  let cursor = margin;
  const orderedCols = isRtl ? [...colSpecs].reverse() : colSpecs;
  const colMap = new Map<string, { x: number; w: number }>();
  for (const col of orderedCols) {
    const w = Math.floor(contentWidth * col.ratio);
    colMap.set(col.key, { x: cursor, w });
    cursor += w;
  }

  const tableY = infoY + infoH + 28;
  const headerH = 46;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(margin, tableY, contentWidth, headerH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(margin, tableY, contentWidth, headerH);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px Cairo, Plus Jakarta Sans, sans-serif';
  for (const col of colSpecs) {
    const rect = colMap.get(col.key)!;
    const isTextCol = col.key === 'student';
    const tx = isTextCol ? (isRtl ? rect.x + rect.w - 14 : rect.x + 14) : rect.x + rect.w / 2;
    const align: CanvasTextAlign = isTextCol ? startAlign : 'center';
    drawCellText(ctx, col.label, tx, tableY + 28, rect.w - 18, align);
  }

  let currentY = tableY + headerH;

  if (options.rows.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(margin, currentY, contentWidth, 72);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(margin, currentY, contentWidth, 72);
    ctx.fillStyle = '#64748b';
    ctx.font = '15px Cairo, Plus Jakarta Sans, sans-serif';
    drawCellText(ctx, options.emptyText, width / 2, currentY + 42, contentWidth - 40, 'center');
    currentY += 72;
  } else {
    options.rows.forEach((row, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(margin, currentY, contentWidth, rowHeight);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(margin, currentY, contentWidth, rowHeight);

      const rankRect = colMap.get('rank')!;
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 15px IBM Plex Mono, monospace';
      drawCellText(ctx, row.rank, rankRect.x + rankRect.w / 2, currentY + 29, rankRect.w - 10, 'center', true);

      const regRect = colMap.get('regNumber')!;
      ctx.fillStyle = '#64748b';
      ctx.font = '600 13px IBM Plex Mono, monospace';
      drawCellText(ctx, row.regNumber, regRect.x + regRect.w / 2, currentY + 29, regRect.w - 12, 'center', true);

      const stuRect = colMap.get('student')!;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px Cairo, Plus Jakarta Sans, sans-serif';
      drawCellText(
        ctx,
        row.student,
        isRtl ? stuRect.x + stuRect.w - 14 : stuRect.x + 14,
        currentY + 29,
        stuRect.w - 22,
        startAlign
      );

      const subCountRect = colMap.get('subjectsCount')!;
      ctx.fillStyle = '#475569';
      ctx.font = '600 14px IBM Plex Mono, monospace';
      drawCellText(
        ctx,
        row.subjectsCount,
        subCountRect.x + subCountRect.w / 2,
        currentY + 29,
        subCountRect.w - 10,
        'center',
        true
      );

      const avgRect = colMap.get('average')!;
      ctx.fillStyle = getScoreColor(row.averageNumeric);
      ctx.font = 'bold 15px IBM Plex Mono, monospace';
      drawCellText(ctx, row.average, avgRect.x + avgRect.w / 2, currentY + 29, avgRect.w - 12, 'center', true);

      const appRect = colMap.get('appreciation')!;
      ctx.fillStyle = '#334155';
      ctx.font = '600 13px Cairo, Plus Jakarta Sans, sans-serif';
      drawCellText(ctx, row.appreciation, appRect.x + appRect.w / 2, currentY + 29, appRect.w - 14, 'center');

      currentY += rowHeight;
    });
  }

  // Signatures footer
  const sigY = Math.max(currentY + 64, height - 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(margin + 30, sigY + 46);
  ctx.lineTo(margin + 300, sigY + 46);
  ctx.moveTo(width - margin - 300, sigY + 46);
  ctx.lineTo(width - margin - 30, sigY + 46);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 14px Cairo, Plus Jakarta Sans, sans-serif';
  drawCellText(
    ctx,
    isRtl ? options.signatures.director : options.signatures.teacher,
    margin + 165,
    sigY + 18,
    260,
    'center'
  );
  drawCellText(
    ctx,
    isRtl ? options.signatures.teacher : options.signatures.director,
    width - margin - 165,
    sigY + 18,
    260,
    'center'
  );

  return triggerPngDownload(canvas, options.filename);
}

