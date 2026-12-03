import { useCallback, useEffect, useState } from 'react';
import { useVulnerabilityRepository } from '@/context/VulnerabilityRepositoryContext';
import { isClosed } from '@/domain/vulnerabilities';
import type {
  Vulnerability,
  VulnerabilityFinding,
  VulnerabilityManagement,
  VulnerabilityProject,
} from '@/domain/vulnerability.types';
import type { LoadStatus } from './useTasks';

/** Firma de los cambios que hace la carga de un reporte. */
const SCANNER = 'Escáner';

/** Firestore no acepta `undefined`: solo se copian los campos de gestión que existen. */
function managementOf(item: Vulnerability): VulnerabilityManagement {
  const fields = ['status', 'owner', 'note', 'statusUpdatedAt', 'statusUpdatedBy'] as const;
  return Object.fromEntries(fields.filter((field) => item[field] !== undefined).map((field) => [field, item[field]]));
}

/** Id estable (hash FNV-1a): la misma vulnerabilidad conserva su id entre reportes. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(36);
}

function withIds(project: VulnerabilityProject, findings: VulnerabilityFinding[]) {
  const seen = new Map<string, number>();
  return findings.map((finding) => {
    const base = `${project}-${hash([finding.title, finding.cve, finding.component].join('|'))}`;
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    return { id: repeat ? `${base}-${repeat}` : base, finding };
  });
}

export function useVulnerabilities(userName: string) {
  const repository = useVulnerabilityRepository();
  const [items, setItems] = useState<Vulnerability[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');

  useEffect(() => {
    return repository.subscribe(
      (next) => {
        setItems(next);
        setStatus('ready');
      },
      () => setStatus('error'),
    );
  }, [repository]);

  /**
   * Lee el reporte y reemplaza las vulnerabilidades del proyecto, conservando la gestión:
   * - Las que siguen apareciendo mantienen estado, responsable y nota (una remediada que reaparece se reabre).
   * - Las que ya no aparecen quedan como Remediadas.
   */
  const importReport = useCallback(
    async (project: VulnerabilityProject, file: File): Promise<{ loaded: number; closed: number }> => {
      const { readVulnerabilityReport } = await import('@/services/vulnerabilityReport');
      const findings = await readVulnerabilityReport(file);
      if (!findings.length) throw new Error('No se encontraron vulnerabilidades en el archivo.');

      const now = new Date().toISOString();
      const name = userName.trim();
      const previous = new Map(items.filter((item) => item.project === project).map((item) => [item.id, item]));

      const fresh: Vulnerability[] = withIds(project, findings).map(({ id, finding }) => {
        const before = previous.get(id);
        const reopened = before?.status === 'remediated';
        return {
          ...finding,
          id,
          project,
          sourceFile: file.name,
          importedAt: now,
          ...(name ? { importedBy: name } : {}),
          ...(before ? managementOf(before) : {}),
          ...(reopened
            ? {
                status: 'pending' as const,
                note: [before.note, `Reapareció en el reporte ${file.name}.`].filter(Boolean).join(' '),
                statusUpdatedAt: now,
                statusUpdatedBy: SCANNER,
              }
            : {}),
        };
      });

      const freshIds = new Set(fresh.map((item) => item.id));
      let closed = 0;
      const gone = [...previous.values()]
        .filter((item) => !freshIds.has(item.id))
        .map((item) => {
          if (isClosed(item)) return item;
          closed++;
          return {
            ...item,
            status: 'remediated' as const,
            note: [item.note, `Ya no aparece en el reporte ${file.name}.`].filter(Boolean).join(' '),
            statusUpdatedAt: now,
            statusUpdatedBy: SCANNER,
          };
        });

      await repository.replaceProject(project, [...fresh, ...gone]);
      return { loaded: fresh.length, closed };
    },
    [repository, userName, items],
  );

  /** Cambia estado, responsable o nota. Firma el cambio solo cuando cambia el estado. */
  const updateManagement = useCallback(
    (id: string, patch: VulnerabilityManagement) => {
      const name = userName.trim();
      const stamp = patch.status
        ? { statusUpdatedAt: new Date().toISOString(), ...(name ? { statusUpdatedBy: name } : {}) }
        : {};
      return repository.update(id, { ...patch, ...stamp });
    },
    [repository, userName],
  );

  return { items, status, importReport, updateManagement };
}
