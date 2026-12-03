import { useMemo, useState } from 'react';
import { EmailActions } from '@/components/EmailActions/EmailActions';
import { Modal } from '@/components/ui/Modal/Modal';
import { buildManagementReport } from '@/domain/managementReport';
import { VULNERABILITY_PROJECTS } from '@/domain/vulnerabilities';
import type { Vulnerability, VulnerabilityProject } from '@/domain/vulnerability.types';
import styles from './ManagementReport.module.css';

interface Props {
  items: Vulnerability[];
  onClose: () => void;
}

export function ManagementReport({ items, onClose }: Props) {
  const [projects, setProjects] = useState<VulnerabilityProject[]>(VULNERABILITY_PROJECTS.map(({ id }) => id));
  const [intro, setIntro] = useState('Comparto el estado de gestión de las vulnerabilidades a la fecha.');
  const report = useMemo(() => buildManagementReport(items, { projects, intro }), [items, projects, intro]);

  function toggleProject(project: VulnerabilityProject) {
    setProjects((current) => {
      const next = current.includes(project) ? current.filter((id) => id !== project) : [...current, project];
      // Se conserva el orden de la lista de proyectos y nunca queda vacío.
      return next.length ? VULNERABILITY_PROJECTS.map(({ id }) => id).filter((id) => next.includes(id)) : current;
    });
  }

  return (
    <Modal eyebrow="Seguridad" title="Reporte de vulnerabilidades gestionadas" onClose={onClose}>
      <div className={styles.options}>
        <fieldset className={styles.projects}>
          <legend className="eyebrow">Proyectos</legend>
          {VULNERABILITY_PROJECTS.map(({ id, label }) => (
            <label key={id}>
              <input type="checkbox" checked={projects.includes(id)} onChange={() => toggleProject(id)} />
              {label}
            </label>
          ))}
        </fieldset>
        <label className={styles.intro}>
          <span className="eyebrow">Mensaje inicial</span>
          <textarea rows={2} value={intro} onChange={(event) => setIntro(event.target.value)} />
        </label>
      </div>

      {/* El HTML lo arma buildManagementReport con todo el texto escapado. */}
      <div className={styles.paper} dangerouslySetInnerHTML={{ __html: report.html }} />

      <EmailActions subject={report.subject} html={report.html} text={report.text} recipientsKey="vulnerabilidades" />
    </Modal>
  );
}
