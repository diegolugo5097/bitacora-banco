import { useCallback, useEffect, useState } from 'react';
import { useVulnerabilityRepository } from '@/context/VulnerabilityRepositoryContext';
import type { Vulnerability, VulnerabilityFinding, VulnerabilityProject } from '@/domain/vulnerability.types';
import type { LoadStatus } from './useTasks';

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

  /** Lee el reporte y reemplaza las vulnerabilidades del proyecto. Devuelve cuántas se cargaron. */
  const importReport = useCallback(
    async (project: VulnerabilityProject, file: File): Promise<number> => {
      const { readVulnerabilityReport } = await import('@/services/vulnerabilityReport');
      const findings = await readVulnerabilityReport(file);
      if (!findings.length) throw new Error('No se encontraron vulnerabilidades en el archivo.');

      const importedAt = new Date().toISOString();
      const name = userName.trim();
      const vulnerabilities: Vulnerability[] = withIds(project, findings).map(({ id, finding }) => ({
        ...finding,
        id,
        project,
        sourceFile: file.name,
        importedAt,
        ...(name ? { importedBy: name } : {}),
      }));
      await repository.replaceProject(project, vulnerabilities);
      return vulnerabilities.length;
    },
    [repository, userName],
  );

  return { items, status, importReport };
}
