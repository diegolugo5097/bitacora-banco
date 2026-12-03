import { useMemo, useState } from 'react';
import { AppHeader } from '@/components/AppHeader/AppHeader';
import { GanttChart } from '@/components/GanttChart/GanttChart';
import { LocalImportBanner } from '@/components/LocalImportBanner/LocalImportBanner';
import { SummaryBar } from '@/components/SummaryBar/SummaryBar';
import { TaskForm, type EditTarget, type TaskFormSubmit } from '@/components/TaskForm/TaskForm';
import { TaskList } from '@/components/TaskList/TaskList';
import { StoryGenerator } from '@/components/StoryGenerator/StoryGenerator';
import { Tabs } from '@/components/ui/Tabs/Tabs';
import { Toast } from '@/components/ui/Toast/Toast';
import { ManagementReport } from '@/components/Vulnerabilities/ManagementReport';
import { VulnerabilityPanel } from '@/components/Vulnerabilities/VulnerabilityPanel';
import { summarizeProgress } from '@/domain/progress';
import { QUARTERS, quarterOf, type QuarterId } from '@/domain/quarters';
import type { StoryTask } from '@/domain/stories';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLocalImport } from '@/hooks/useLocalImport';
import { useTasks } from '@/hooks/useTasks';
import { useToast } from '@/hooks/useToast';
import { useVulnerabilities } from '@/hooks/useVulnerabilities';
import styles from './App.module.css';

type View = 'tasks' | 'vulnerabilities';

export default function App() {
  const { userName, setUserName } = useCurrentUser();
  const tasks = useTasks(userName);
  const vulnerabilities = useVulnerabilities(userName);
  const [view, setView] = useState<View>('tasks');
  const [storyTarget, setStoryTarget] = useState<StoryTask | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const { toastMessage, showToast } = useToast();
  const localImport = useLocalImport();
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [collapsedParents, setCollapsedParents] = useState<Set<string>>(new Set());
  const [quarter, setQuarter] = useState<QuarterId>('actual');

  /** Solo las tareas de la pestaña activa; las hijas van con su tarea padre. */
  const tree = useMemo(() => tasks.tree.filter((parent) => quarterOf(parent) === quarter), [tasks.tree, quarter]);
  const summary = useMemo(() => summarizeProgress(tree), [tree]);
  const quarterTabs = useMemo(
    () =>
      QUARTERS.map(({ id, label }) => ({
        id,
        label,
        count: tasks.tree.filter((parent) => quarterOf(parent) === id).length,
      })),
    [tasks.tree],
  );

  async function importVulnerabilities(project: Parameters<typeof vulnerabilities.importReport>[0], file: File) {
    try {
      const { loaded, closed } = await vulnerabilities.importReport(project, file);
      showToast(
        `Reporte cargado: ${loaded} vulnerabilidades` +
          (closed ? ` · ${closed} ya no aparecen y quedaron Remediadas` : ''),
      );
      return true;
    } catch (error) {
      showToast(error instanceof Error && error.message ? error.message : 'No se pudo leer el reporte.');
      return false;
    }
  }

  function changeQuarter(next: QuarterId) {
    setQuarter(next);
    setEditTarget(null);
  }

  /** Ejecuta una acción de datos y avisa al usuario si funcionó o no. */
  async function run(action: () => Promise<unknown>, successMessage: string): Promise<boolean> {
    try {
      await action();
      showToast(successMessage);
      return true;
    } catch {
      showToast('No se pudo guardar el cambio. Revisa tu conexión e intenta de nuevo.');
      return false;
    }
  }

  const handleSubmit: TaskFormSubmit = async ({ kind, parentId, draft }) => {
    if (editTarget?.kind === 'parent') {
      const saved = await run(() => tasks.updateParent(editTarget.task.id, draft), 'Cambios guardados');
      if (saved) setEditTarget(null);
      return saved;
    }
    if (editTarget?.kind === 'child') {
      const saved = await run(() => tasks.updateChild(editTarget.task.id, draft), 'Cambios guardados');
      if (saved) setEditTarget(null);
      return saved;
    }
    if (kind === 'parent') return run(() => tasks.createParent(draft, quarter), 'Tarea padre creada');

    expandParent(parentId);
    return run(() => tasks.createChild(parentId, draft), 'Tarea hija agregada');
  };

  /** La librería de Excel se descarga solo la primera vez que alguien exporta. */
  async function exportToExcel() {
    try {
      const { exportProgressReport } = await import('@/services/excelExport');
      await exportProgressReport(tree);
    } catch {
      showToast('No se pudo generar el Excel. Intenta de nuevo.');
    }
  }

  function startEditing(target: EditTarget) {
    setEditTarget(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function expandParent(parentId: string) {
    setCollapsedParents((current) => {
      const next = new Set(current);
      next.delete(parentId);
      return next;
    });
  }

  function toggleParent(parentId: string) {
    setCollapsedParents((current) => {
      const next = new Set(current);
      if (next.has(parentId)) next.delete(parentId);
      else next.add(parentId);
      return next;
    });
  }

  return (
    <div className={styles.page}>
      <AppHeader
        status={tasks.status}
        isShared={tasks.isShared}
        userName={userName}
        onUserNameChange={setUserName}
        canExport={view === 'tasks' && tree.length > 0}
        onExport={exportToExcel}
      />

      {localImport.isVisible && (
        <LocalImportBanner
          parentCount={localImport.parentCount}
          childCount={localImport.childCount}
          isImporting={localImport.isImporting}
          onImport={() => run(localImport.importLocalTasks, 'Tareas pasadas a la lista compartida')}
          onDismiss={localImport.dismiss}
        />
      )}

      <Tabs
        label="Sección"
        size="lg"
        items={[
          { id: 'tasks', label: 'Tareas' },
          { id: 'vulnerabilities', label: 'Vulnerabilidades', count: vulnerabilities.items.length },
        ]}
        value={view}
        onChange={setView}
      />

      {view === 'vulnerabilities' ? (
        <VulnerabilityPanel
          items={vulnerabilities.items}
          status={vulnerabilities.status}
          onImport={importVulnerabilities}
          onUpdate={(id, patch) =>
            vulnerabilities
              .updateManagement(id, patch)
              .catch(() => showToast('No se pudo guardar el cambio de la vulnerabilidad.'))
          }
          onOpenReport={() => setIsReportOpen(true)}
        />
      ) : (
        <>
          <Tabs label="Trimestre" items={quarterTabs} value={quarter} onChange={changeQuarter} />

          <SummaryBar summary={summary} />

          <div className={styles.workbench}>
            <TaskForm
              parents={tree}
              editTarget={editTarget}
              onSubmit={handleSubmit}
              onCancelEdit={() => setEditTarget(null)}
            />
            <TaskList
              tree={tree}
              status={tasks.status}
              collapsedParents={collapsedParents}
              onToggleParent={toggleParent}
              onEditParent={(task) => startEditing({ kind: 'parent', task })}
              onDeleteParent={(id) => run(() => tasks.deleteParent(id), 'Tarea padre eliminada')}
              onEditChild={(task) => startEditing({ kind: 'child', task })}
              onDeleteChild={(id) => run(() => tasks.deleteChild(id), 'Tarea hija eliminada')}
              onGenerateStory={setStoryTarget}
              onChildProgressChange={(id, progress) =>
                tasks.updateChildProgress(id, progress).catch(() => showToast('No se pudo guardar el avance.'))
              }
              onChildJustificationChange={(id, text) =>
                tasks
                  .updateChildJustification(id, text)
                  .then(() => showToast('Justificación guardada'))
                  .catch(() => showToast('No se pudo guardar la justificación.'))
              }
            />
          </div>

          <GanttChart tree={tree} />
        </>
      )}

      {storyTarget && <StoryGenerator target={storyTarget} onClose={() => setStoryTarget(null)} />}

      {isReportOpen && <ManagementReport items={vulnerabilities.items} onClose={() => setIsReportOpen(false)} />}

      <Toast message={toastMessage} />
    </div>
  );
}
