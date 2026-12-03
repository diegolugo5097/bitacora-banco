import { useMemo, useState } from 'react';
import { EmailActions } from '@/components/EmailActions/EmailActions';
import { Modal } from '@/components/ui/Modal/Modal';
import {
  STORY_LABELS,
  buildStory,
  defaultStoryInput,
  type StoryInput,
  type StoryKind,
  type StoryTask,
} from '@/domain/stories';
import styles from './StoryGenerator.module.css';

interface Props {
  target: StoryTask;
  onClose: () => void;
}

type TextField = Exclude<keyof StoryInput, 'kind'>;

interface FieldSpec {
  field: TextField;
  label: string;
  multiline?: boolean;
  hint?: string;
  type?: 'date';
}

const COMMON: FieldSpec[] = [
  { field: 'title', label: 'Título' },
  { field: 'epic', label: 'Épica / tarea padre' },
  { field: 'owner', label: 'Responsable' },
  { field: 'dueDate', label: 'Fecha objetivo', type: 'date' },
];

const BY_KIND: Record<StoryKind, FieldSpec[]> = {
  hu: [
    { field: 'role', label: 'Como (rol)' },
    { field: 'goal', label: 'Quiero' },
    { field: 'benefit', label: 'Para' },
    { field: 'description', label: 'Descripción', multiline: true },
    {
      field: 'criteria',
      label: 'Criterios de aceptación',
      multiline: true,
      hint: 'uno por línea · Dado / cuando / entonces',
    },
  ],
  ha: [
    { field: 'context', label: 'Contexto', multiline: true },
    { field: 'scope', label: 'Alcance', multiline: true },
    { field: 'outOfScope', label: 'Fuera de alcance', multiline: true },
    { field: 'considerations', label: 'Consideraciones de arquitectura', multiline: true, hint: 'una por línea' },
    { field: 'dependencies', label: 'Dependencias y riesgos', multiline: true, hint: 'una por línea' },
    { field: 'criteria', label: 'Criterios de aceptación', multiline: true, hint: 'uno por línea' },
  ],
};

/** Campos que se conservan al cambiar entre HU y HA. */
const SHARED: TextField[] = ['title', 'epic', 'owner', 'dueDate', 'description'];

export function StoryGenerator({ target, onClose }: Props) {
  const [input, setInput] = useState(() => defaultStoryInput('hu', target));
  const story = useMemo(() => buildStory(input), [input]);

  function changeKind(kind: StoryKind) {
    setInput((current) => {
      const next = defaultStoryInput(kind, target);
      SHARED.forEach((field) => (next[field] = current[field]));
      return next;
    });
  }

  const update = (field: TextField, value: string) => setInput((current) => ({ ...current, [field]: value }));

  return (
    <Modal eyebrow="Generador" title={`HU / HA · ${target.task.name}`} onClose={onClose}>
      <div className={styles.toggle} role="group" aria-label="Tipo de historia">
        {(Object.keys(STORY_LABELS) as StoryKind[]).map((kind) => (
          <button key={kind} type="button" aria-pressed={input.kind === kind} onClick={() => changeKind(kind)}>
            {STORY_LABELS[kind]}
          </button>
        ))}
      </div>

      <div className={styles.layout}>
        <div className={styles.form}>
          {[...COMMON, ...BY_KIND[input.kind]].map(({ field, label, multiline, hint, type }) => (
            <label key={field} className={styles.field}>
              <span>
                {label} {hint && <span className={styles.hint}>({hint})</span>}
              </span>
              {multiline ? (
                <textarea
                  value={input[field]}
                  rows={field === 'criteria' || field === 'considerations' ? 5 : 3}
                  onChange={(event) => update(field, event.target.value)}
                />
              ) : (
                <input
                  type={type ?? 'text'}
                  value={input[field]}
                  onChange={(event) => update(field, event.target.value)}
                />
              )}
            </label>
          ))}
        </div>

        <div className={styles.preview}>
          <div className="eyebrow">Vista previa</div>
          {/* El HTML lo arma buildStory con todo el texto escapado. */}
          <div className={styles.paper} dangerouslySetInnerHTML={{ __html: story.html }} />
        </div>
      </div>

      <EmailActions subject={story.subject} html={story.html} text={story.text} recipientsKey="historias" />
    </Modal>
  );
}
