import ExcelJS from 'exceljs';

export interface ExportRegistrationRow {
  id: string;
  name?: string;
  rollNo?: string;
  email?: string;
  phone?: string;
  branch?: string;
  yearOfStudy?: string;
  checkedIn?: boolean;
  checkedInAt?: string;
  registeredAt?: string;
}

export interface ExportEventMeta {
  id: string;
  title: string;
  category?: string;
  date?: string;
  time?: string;
  venue?: string;
}

/**
 * Neutralize Excel/Sheets formula injection for untrusted user-supplied cells.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function formatDateCell(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return sanitizeSpreadsheetCell(raw);
  return d.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'event'
  );
}

export function getExportFilename(title: string, ext: 'xlsx' | 'csv'): string {
  return `${slugifyTitle(title)}-registrations.${ext}`;
}

export interface SummaryStatsRow {
  label: string;
  registered: number;
  present: number;
  absent: number;
  rate: number;
}

export function computeGroupSummary(
  rows: ExportRegistrationRow[],
  key: 'branch' | 'yearOfStudy'
): SummaryStatsRow[] {
  const map = new Map<string, { registered: number; present: number }>();
  for (const r of rows) {
    const raw = (r[key] || 'Unspecified').trim() || 'Unspecified';
    const curr = map.get(raw) || { registered: 0, present: 0 };
    curr.registered += 1;
    if (r.checkedIn) curr.present += 1;
    map.set(raw, curr);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1].registered - a[1].registered || a[0].localeCompare(b[0]))
    .map(([label, counts]) => ({
      label,
      registered: counts.registered,
      present: counts.present,
      absent: counts.registered - counts.present,
      rate: counts.registered > 0 ? Math.round((counts.present / counts.registered) * 100) : 0,
    }));
}

export async function buildEventRegistrationsWorkbook(
  event: ExportEventMeta,
  registrations: ExportRegistrationRow[]
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MLSC SVEC Admin Hub';
  workbook.created = new Date();

  // ─────────────────── Sheet 1: Registrants ───────────────────
  const sheet = workbook.addWorksheet('Registrants', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: '#', key: 'index', width: 6 },
    { header: 'Name', key: 'name', width: 26 },
    { header: 'Roll No', key: 'rollNo', width: 16 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'Branch', key: 'branch', width: 12 },
    { header: 'Year', key: 'year', width: 10 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Check-in Time', key: 'checkedInAt', width: 22 },
    { header: 'Registered At', key: 'registeredAt', width: 22 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A8A' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  registrations.forEach((reg, idx) => {
    const isPresent = Boolean(reg.checkedIn);
    const row = sheet.addRow({
      index: idx + 1,
      name: sanitizeSpreadsheetCell(reg.name || ''),
      rollNo: sanitizeSpreadsheetCell((reg.rollNo || '').toUpperCase()),
      email: sanitizeSpreadsheetCell(reg.email || ''),
      phone: sanitizeSpreadsheetCell(reg.phone || ''),
      branch: sanitizeSpreadsheetCell(reg.branch || ''),
      year: sanitizeSpreadsheetCell(reg.yearOfStudy || ''),
      status: isPresent ? 'Present' : 'Absent',
      checkedInAt: isPresent ? formatDateCell(reg.checkedInAt) : '—',
      registeredAt: formatDateCell(reg.registeredAt),
    });

    if (idx % 2 === 1) {
      row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' },
      };
    }

    const statusCell = row.getCell('status');
    statusCell.font = {
      bold: true,
      color: { argb: isPresent ? 'FF047857' : 'FF64748B' },
    };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isPresent ? 'FFD1FAE5' : 'FFF1F5F9' },
    };
    statusCell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, registrations.length + 1), column: 10 },
  };

  // ─────────────── Sheet 2: Branch & Year Summary ───────────────
  const summary = workbook.addWorksheet('Branch & Year Summary');
  summary.columns = [
    { width: 24 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  const titleRow = summary.addRow([sanitizeSpreadsheetCell(event.title) + ' — Summary']);
  titleRow.font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };
  summary.mergeCells('A1:E1');

  summary.addRow(['Category', sanitizeSpreadsheetCell(event.category || 'Workshop')]);
  summary.addRow(['Date', event.date ? formatDateCell(event.date) : '—']);
  summary.addRow(['Time', sanitizeSpreadsheetCell(event.time || '—')]);
  summary.addRow(['Venue', sanitizeSpreadsheetCell(event.venue || '—')]);
  summary.addRow(['Exported At', formatDateCell(new Date().toISOString())]);
  summary.addRow([]);

  const total = registrations.length;
  const present = registrations.filter((r) => Boolean(r.checkedIn)).length;
  const absent = total - present;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  const kpiHeader = summary.addRow(['Total Registered', 'Present', 'Absent', 'Attendance %']);
  kpiHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  kpiHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  const kpiValues = summary.addRow([total, present, absent, `${rate}%`]);
  kpiValues.font = { bold: true, size: 12 };
  summary.addRow([]);

  const addBreakdownTable = (heading: string, rows: SummaryStatsRow[]) => {
    const h = summary.addRow([heading]);
    h.font = { bold: true, size: 12, color: { argb: 'FF0F172A' } };

    const th = summary.addRow([heading.replace('By ', ''), 'Registered', 'Present', 'Absent', 'Attendance %']);
    th.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    th.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };

    if (rows.length === 0) {
      summary.addRow(['No registrations', 0, 0, 0, '0%']);
    } else {
      rows.forEach((r) => {
        summary.addRow([
          sanitizeSpreadsheetCell(r.label),
          r.registered,
          r.present,
          r.absent,
          `${r.rate}%`,
        ]);
      });
    }
    summary.addRow([]);
  };

  addBreakdownTable('By Branch', computeGroupSummary(registrations, 'branch'));
  addBreakdownTable('By Year', computeGroupSummary(registrations, 'yearOfStudy'));

  return workbook;
}

export function buildEventRegistrationsCsv(registrations: ExportRegistrationRow[]): string {
  const headers = [
    '#',
    'Name',
    'Roll No',
    'Email',
    'Phone',
    'Branch',
    'Year',
    'Status',
    'Check-in Time',
    'Registered At',
  ];
  const escape = (v: unknown) => {
    const safe = sanitizeSpreadsheetCell(v);
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [headers.join(',')];
  registrations.forEach((reg, idx) => {
    lines.push(
      [
        idx + 1,
        escape(reg.name || ''),
        escape((reg.rollNo || '').toUpperCase()),
        escape(reg.email || ''),
        escape(reg.phone || ''),
        escape(reg.branch || ''),
        escape(reg.yearOfStudy || ''),
        escape(reg.checkedIn ? 'Present' : 'Absent'),
        escape(reg.checkedIn ? formatDateCell(reg.checkedInAt) : ''),
        escape(formatDateCell(reg.registeredAt)),
      ].join(',')
    );
  });
  return lines.join('\r\n');
}
