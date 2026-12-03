import { escapeHtml } from '@/utils/html';
import { formatShortDate, todayIso } from '@/utils/date';
import {
  SEVERITIES,
  SEVERITY_LABELS,
  STATUS_LABELS,
  VULNERABILITY_PROJECTS,
  VULNERABILITY_STATUSES,
  compareByPriority,
  isClosed,
  isManaged,
  statusOf,
} from './vulnerabilities';
import type { Severity, Vulnerability, VulnerabilityProject } from './vulnerability.types';

export interface ManagementReportOptions {
  projects: VulnerabilityProject[];
  /** Párrafo opcional al inicio del correo. */
  intro: string;
}

const SEVERITY_COLORS: Record<Severity, string> = {
  critical: '#b3261e',
  high: '#f57c00',
  medium: '#fdda24',
  low: '#2f6fb3',
  info: '#808080',
  unknown: '#808080',
};

const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

interface ProjectStats {
  label: string;
  items: Vulnerability[];
  managed: Vulnerability[];
  pending: Vulnerability[];
  closed: number;
  urgentPending: Vulnerability[];
}

function statsFor(project: VulnerabilityProject, all: Vulnerability[]): ProjectStats {
  const items = all.filter((item) => item.project === project).sort(compareByPriority);
  const pending = items.filter((item) => !isManaged(item));
  return {
    label: VULNERABILITY_PROJECTS.find((entry) => entry.id === project)!.label,
    items,
    managed: items.filter(isManaged),
    pending,
    closed: items.filter(isClosed).length,
    urgentPending: pending.filter((item) => item.severity === 'critical' || item.severity === 'high'),
  };
}

const TH = 'padding:6px 8px;border:1px solid #d6d6d6;background:#2c2a29;color:#fff;font-size:12px;text-align:left;';
const TD = 'padding:6px 8px;border:1px solid #e0e0e0;font-size:12px;vertical-align:top;';
const TABLE = 'border-collapse:collapse;width:100%;margin:6px 0 14px;';

const chip = (severity: Severity) =>
  `<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:700;background:${SEVERITY_COLORS[severity]};color:${severity === 'medium' || severity === 'high' ? '#2c2a29' : '#fff'};">${SEVERITY_LABELS[severity]}</span>`;

function table(headers: string[], rows: string[][]): string {
  return `<table style="${TABLE}"><tr>${headers.map((header) => `<th style="${TH}">${header}</th>`).join('')}</tr>${rows
    .map((cells) => `<tr>${cells.map((cell) => `<td style="${TD}">${cell}</td>`).join('')}</tr>`)
    .join('')}</table>`;
}

function severityTable(stats: ProjectStats): string {
  const rows = SEVERITIES.map((severity) => {
    const items = stats.items.filter((item) => item.severity === severity);
    if (!items.length) return null;
    const managed = items.filter(isManaged).length;
    return [
      chip(severity),
      String(items.length),
      ...VULNERABILITY_STATUSES.map((status) => String(items.filter((item) => statusOf(item) === status).length)),
      `<b>${percent(managed, items.length)}%</b>`,
    ];
  }).filter((row): row is string[] => row !== null);
  return table(
    ['Severidad', 'Total', ...VULNERABILITY_STATUSES.map((status) => STATUS_LABELS[status]), '% gestión'],
    rows,
  );
}

const describe = (item: Vulnerability) =>
  `<b>${escapeHtml(item.title)}</b>${item.cve && item.cve !== item.title ? `<br><span style="color:#595959;">${escapeHtml(item.cve)}</span>` : ''}`;

export function buildManagementReport(all: Vulnerability[], options: ManagementReportOptions) {
  const date = formatShortDate(todayIso());
  const projects = options.projects.map((project) => statsFor(project, all));
  const subject = `Reporte de vulnerabilidades gestionadas - ${projects.map((stats) => stats.label).join(' y ')} - ${date}`;

  // ---------- Texto plano ----------
  const text = [
    subject,
    ...(options.intro.trim() ? ['', options.intro.trim()] : []),
    ...projects.flatMap((stats) => [
      '',
      `== ${stats.label} ==`,
      `Total: ${stats.items.length} · Gestionadas: ${stats.managed.length} (${percent(stats.managed.length, stats.items.length)}%) · Pendientes: ${stats.pending.length} · Cerradas: ${stats.closed}`,
      ...(stats.urgentPending.length
        ? [
            '',
            'Pendientes críticas y altas:',
            ...stats.urgentPending.map((item) => `- [${SEVERITY_LABELS[item.severity]}] ${item.title}`),
          ]
        : []),
      ...(stats.managed.length
        ? [
            '',
            'Gestionadas:',
            ...stats.managed.map(
              (item) =>
                `- [${SEVERITY_LABELS[item.severity]}] ${item.title} · ${STATUS_LABELS[statusOf(item)]}${item.owner ? ` · ${item.owner}` : ''}${item.note ? ` · ${item.note}` : ''}`,
            ),
          ]
        : []),
    ]),
  ].join('\n');

  // ---------- HTML (estilos en línea para que Outlook los respete) ----------
  const section = (stats: ProjectStats) => {
    const managedPct = percent(stats.managed.length, stats.items.length);
    const kpi = (label: string, value: string, color = '#2c2a29') =>
      `<td style="padding:10px 14px;border:1px solid #e0e0e0;text-align:center;"><div style="font-size:11px;color:#595959;text-transform:uppercase;">${label}</div><div style="font-size:22px;font-weight:800;color:${color};">${value}</div></td>`;

    return `<h3 style="margin:22px 0 6px;font-size:17px;border-left:6px solid #fdda24;padding-left:8px;">${stats.label}</h3>
${
  stats.items.length === 0
    ? '<p style="margin:0;color:#595959;">Sin reporte cargado.</p>'
    : `<table style="border-collapse:collapse;margin:6px 0 12px;"><tr>${kpi('Total', String(stats.items.length))}${kpi('Gestionadas', `${stats.managed.length} (${managedPct}%)`, '#1e8e3e')}${kpi('Pendientes', String(stats.pending.length), stats.pending.length ? '#b3261e' : '#2c2a29')}${kpi('Cerradas', String(stats.closed))}</tr></table>
<h4 style="margin:10px 0 4px;font-size:14px;">Por severidad</h4>${severityTable(stats)}
${
  stats.urgentPending.length
    ? `<h4 style="margin:10px 0 4px;font-size:14px;color:#b3261e;">Pendientes críticas y altas (${stats.urgentPending.length})</h4>${table(
        ['Severidad', 'Vulnerabilidad', 'Componente', 'Fecha límite'],
        stats.urgentPending.map((item) => [
          chip(item.severity),
          describe(item),
          escapeHtml(item.component ?? '—'),
          item.dueDate ? formatShortDate(item.dueDate) : '—',
        ]),
      )}`
    : ''
}
${
  stats.managed.length
    ? `<h4 style="margin:10px 0 4px;font-size:14px;">Vulnerabilidades gestionadas (${stats.managed.length})</h4>${table(
        ['Severidad', 'Vulnerabilidad', 'Estado', 'Responsable', 'Nota', 'Fecha'],
        stats.managed.map((item) => [
          chip(item.severity),
          describe(item),
          STATUS_LABELS[statusOf(item)],
          escapeHtml(item.owner ?? '—'),
          escapeHtml(item.note ?? ''),
          item.statusUpdatedAt ? formatShortDate(item.statusUpdatedAt.slice(0, 10)) : '—',
        ]),
      )}`
    : '<p style="margin:0;color:#595959;">Aún no hay vulnerabilidades gestionadas.</p>'
}`
}`;
  };

  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;color:#2c2a29;font-size:14px;line-height:1.45;max-width:900px;">
<h2 style="margin:0 0 4px;font-size:20px;">Reporte de vulnerabilidades gestionadas</h2>
<div style="color:#595959;font-size:12px;margin-bottom:10px;">Corte ${date} · ${projects.map((stats) => stats.label).join(' y ')}</div>
${options.intro.trim() ? `<p style="margin:0 0 10px;white-space:pre-line;">${escapeHtml(options.intro.trim())}</p>` : ''}
${projects.map(section).join('\n')}
<p style="margin:18px 0 0;font-size:11px;color:#808080;">Gestionada: toda vulnerabilidad que no está Pendiente. Cerradas: Remediadas, Riesgo aceptado y Falso positivo.</p>
</div>`;

  return { subject, text, html };
}
