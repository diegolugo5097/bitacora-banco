import type { Severity, Vulnerability, VulnerabilityProject, VulnerabilityStatus } from './vulnerability.types';

export const VULNERABILITY_PROJECTS: { id: VulnerabilityProject; label: string }[] = [
  { id: 'sarlaft', label: 'SARLAFT' },
  { id: 'siic', label: 'SIIC' },
];

/** Severidades en orden de prioridad. */
export const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info', 'unknown'];

export const SEVERITY_LABELS: Record<Severity, string> = {
  critical: 'Crítica',
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
  info: 'Informativa',
  unknown: 'Sin clasificar',
};

export const isVulnerabilityProject = (value: unknown): value is VulnerabilityProject =>
  VULNERABILITY_PROJECTS.some((project) => project.id === value);

export const isSeverity = (value: unknown): value is Severity => SEVERITIES.includes(value as Severity);

/** Escala CVSS: 9+ crítica, 7+ alta, 4+ media, más de 0 baja. */
export function severityFromScore(score: number): Severity {
  if (score >= 9) return 'critical';
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  if (score > 0) return 'low';
  return 'info';
}

/** Entiende las severidades de los escáneres más comunes, en español o inglés. */
export function parseSeverity(raw: string): Severity {
  const text = raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '');
  if (!text) return 'unknown';

  const number = Number(text);
  if (Number.isFinite(number)) {
    // Enteros 1 a 5: escala tipo Qualys (5 = urgente). Lo demás: puntaje CVSS.
    if (Number.isInteger(number) && number >= 1 && number <= 5) {
      return (['info', 'low', 'medium', 'high', 'critical'] as const)[number - 1];
    }
    return number >= 0 && number <= 10 ? severityFromScore(number) : 'unknown';
  }

  const startsWith = (...prefixes: string[]) => prefixes.some((prefix) => text.startsWith(prefix));
  if (startsWith('crit', 'urgent', 'muyalt', 'veryhigh', 'blocker', 'bloque', 'p1')) return 'critical';
  if (startsWith('high', 'alt', 'major', 'mayor', 'error', 'serious', 'grave', 'p2')) return 'high';
  if (startsWith('med', 'moder', 'warning', 'advertencia', 'p3')) return 'medium';
  if (startsWith('low', 'baj', 'minor', 'menor', 'note', 'nota', 'p4', 'p5')) return 'low';
  if (startsWith('info', 'none', 'ningun', 'negligible', 'despreciable')) return 'info';
  return 'unknown';
}

export const VULNERABILITY_STATUSES: VulnerabilityStatus[] = [
  'pending',
  'inRemediation',
  'remediated',
  'acceptedRisk',
  'falsePositive',
];

export const STATUS_LABELS: Record<VulnerabilityStatus, string> = {
  pending: 'Pendiente',
  inRemediation: 'En remediación',
  remediated: 'Remediada',
  acceptedRisk: 'Riesgo aceptado',
  falsePositive: 'Falso positivo',
};

export const isVulnerabilityStatus = (value: unknown): value is VulnerabilityStatus =>
  VULNERABILITY_STATUSES.includes(value as VulnerabilityStatus);

export const statusOf = (item: Pick<Vulnerability, 'status'>): VulnerabilityStatus => item.status ?? 'pending';

/** Gestionada: alguien ya hizo algo con ella (todo menos Pendiente). */
export const isManaged = (item: Pick<Vulnerability, 'status'>) => statusOf(item) !== 'pending';

/** Cerrada: ya no requiere trabajo. */
export const isClosed = (item: Pick<Vulnerability, 'status'>) =>
  ['remediated', 'acceptedRisk', 'falsePositive'].includes(statusOf(item));

const severityRank = (severity: Severity) => SEVERITIES.indexOf(severity);

/** Prioridad: abiertas antes que cerradas; luego severidad, puntaje CVSS más alto y fecha límite más cercana. */
export function compareByPriority(a: Vulnerability, b: Vulnerability): number {
  return (
    Number(isClosed(a)) - Number(isClosed(b)) ||
    severityRank(a.severity) - severityRank(b.severity) ||
    (b.score ?? -1) - (a.score ?? -1) ||
    (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
    a.title.localeCompare(b.title, 'es')
  );
}

export function countBySeverity(items: Vulnerability[]): Record<Severity, number> {
  const counts = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0])) as Record<Severity, number>;
  items.forEach((item) => counts[item.severity]++);
  return counts;
}
