import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button/Button';
import { ProgressSlider } from '@/components/ui/ProgressSlider/ProgressSlider';
import type { ParentTaskNode } from '@/domain/task.types';
import { formatShortDate, todayIso } from '@/utils/date';
import type { EditTarget, TaskFormSubmit, TaskKind } from './taskForm.types';
import { TaskTypeToggle } from './TaskTypeToggle';
import { useTaskForm } from './useTaskForm';
import styles from './TaskForm.module.css';

export type { EditTarget, TaskFormSubmit, TaskKind } from './taskForm.types';

interface Props {
  parents: ParentTaskNode[];
  editTarget: EditTarget | null;
  onSubmit: TaskFormSubmit;
  onCancelEdit: () => void;
}

function submitLabel(isEditing: boolean, kind: TaskKind): string {
  if (isEditing) return 'Guardar cambios';
  return kind === 'parent' ? 'Crear tarea padre' : 'Agregar tarea hija';
}

export function TaskForm({ parents, editTarget, onSubmit, onCancelEdit }: Props) {
  const form = useTaskForm(editTarget, parents);
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = editTarget !== null;
  const isChild = form.kind === 'child';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.validate()) return;

    setIsSaving(true);
    const saved = await onSubmit({ kind: form.kind, parentId: form.parentId, draft: form.draft });
    setIsSaving(false);
    if (saved) form.reset();
  }

  return (
    <form className={`panel ${styles.form}`} onSubmit={handleSubmit} noValidate>
      <div>
        <div className="eyebrow">{isEditing ? 'Editando' : 'Registrar'}</div>
        <h2>{isEditing ? 'Editar tarea' : 'Nueva tarea'}</h2>
      </div>

      {!isEditing && (
        <TaskTypeToggle value={form.kind} onChange={form.setKind} canCreateChild={parents.length > 0} />
      )}

      {isChild && !isEditing && (
        <label className={styles.field}>
          Pertenece a
          <select id="task-parent" value={form.parentId} onChange={(event) => form.setParentId(event.target.value)}>
            {parents.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className={styles.field}>
        Nombre
        <input
          id="task-name"
          value={form.draft.name}
          onChange={(event) => form.updateField('name', event.target.value)}
          placeholder="Ej. Diseño de pantallas"
          maxLength={120}
        />
      </label>

      <label className={styles.field}>
        Descripción
        <textarea
          id="task-description"
          value={form.draft.description}
          onChange={(event) => form.updateField('description', event.target.value)}
          placeholder="Qué incluye la tarea"
        />
      </label>

      {isChild ? (
        <label className={styles.field}>
          Fecha final
          <input
            id="task-due-date"
            type="date"
            value={form.draft.dueDate}
            min={form.selectedParent?.startDate}
            onChange={(event) => form.updateField('dueDate', event.target.value)}
          />
          {form.selectedParent && (
            <span className={styles.hint}>La tarea padre inicia el {formatShortDate(form.selectedParent.startDate)}.</span>
          )}
        </label>
      ) : (
        <label className={styles.field}>
          Fecha de inicio
          <input
            id="task-start-date"
            type="date"
            value={form.draft.startDate}
            onChange={(event) => form.updateField('startDate', event.target.value)}
          />
        </label>
      )}

      {isChild && (
        <div className={styles.field}>
          Avance
          <ProgressSlider
            id="task-progress"
            label="Avance de la tarea"
            value={form.draft.progress}
            onChange={(value) => form.updateField('progress', value)}
          />
        </div>
      )}

      {isChild && form.draft.progress >= 100 && (
        <label className={styles.field}>
          Terminada el
          <input
            id="task-completed-date"
            type="date"
            value={form.draft.completedDate}
            max={todayIso()}
            onChange={(event) => form.updateField('completedDate', event.target.value)}
          />
          <span className={styles.hint}>
            Define si se cumplió: debe ser a más tardar la fecha final ({formatShortDate(form.draft.dueDate)}).
          </span>
        </label>
      )}

      {!isChild && (
        <p className={styles.note}>
          El avance de la tarea padre es el promedio de sus tareas hijas. Una hija se cumple si llega al 100 % a más
          tardar en su fecha final.
        </p>
      )}

      {form.error && (
        <p className={styles.error} role="alert">
          {form.error}
        </p>
      )}

      <div className={styles.buttons}>
        <Button type="submit" variant="primary" disabled={isSaving}>
          {submitLabel(isEditing, form.kind)}
        </Button>
        {isEditing && <Button onClick={onCancelEdit}>Cancelar</Button>}
      </div>
    </form>
  );
}
