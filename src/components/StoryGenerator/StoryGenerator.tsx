import { useMemo, useState } from 'react';
import { EmailActions } from '@/components/EmailActions/EmailActions';
import { Modal } from '@/components/ui/Modal/Modal';
import { Tabs } from '@/components/ui/Tabs/Tabs';
import {
  STORY_LABELS,
  buildAzureFields,
  buildStory,
  defaultStoryInput,
  type AzureField,
  type StoryKind,
  type StoryTask,
  type StoryTextField,
} from '@/domain/stories';
import { copyRichText } from '@/services/email';
import { escapeHtml } from '@/utils/html';
import styles from './StoryGenerator.module.css';

interface Props {
  target: StoryTask;
  onClose: () => void;
}

interface FieldSpec {
  field: StoryTextField;
  label: string;
  multiline?: boolean;
  hint?: string;
  type?: 'date';
}

const COMMON: FieldSpec[] = [
  { field: 'title', label: 'Título (Title)' },
  { field: 'epic', label: 'Épica padre (obligatoria)' },
  { field: 'owner', label: 'Responsable' },
  { field: 'dueDate', label: 'Fecha objetivo', type: 'date' },
];

const BY_KIND: Record<StoryKind, FieldSpec[]> = {
  hu: [
    { field: 'role', label: 'Como (rol)' },
    { field: 'goal', label: 'Quiero' },
    { field: 'benefit', label: 'Para' },
    { field: 'description', label: 'Detalle de la descripción', multiline: true },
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

const STORY_POINTS = ['', '1', '2', '3', '5', '8', '13', '21'];
const PRIORITIES = ['1', '2', '3', '4'];

/** Campos que se conservan al cambiar entre HU y HA. */
const SHARED = [
  'title',
  'epic',
  'owner',
  'dueDate',
  'description',
  'storyPoints',
  'priority',
  'dorDate',
  'dependencyTeam',
] as const satisfies readonly StoryTextField[];

type PreviewTab = 'azure' | 'email';

export function StoryGenerator({ target, onClose }: Props) {
  const [input, setInput] = useState(() => defaultStoryInput('hu', target));
  const [tab, setTab] = useState<PreviewTab>('azure');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const story = useMemo(() => buildStory(input), [input]);
  const azureFields = useMemo(() => buildAzureFields(input), [input]);

  function changeKind(kind: StoryKind) {
    setInput((current) => {
      const next = defaultStoryInput(kind, target);
      SHARED.forEach((field) => (next[field] = current[field]));
      return {
        ...next,
        hasDependency: current.hasDependency,
        dependencyNonNegotiated: current.dependencyNonNegotiated,
      };
    });
  }

  const update = (field: StoryTextField, value: string) => setInput((current) => ({ ...current, [field]: value }));

  async function copyField(field: AzureField) {
    try {
      await copyRichText(field.html ?? escapeHtml(field.text), field.text);
      setCopiedId(field.id);
    } catch {
      setCopiedId(null);
    }
  }

  const renderField = ({ field, label, multiline, hint, type }: FieldSpec) => (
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
        <input type={type ?? 'text'} value={input[field]} onChange={(event) => update(field, event.target.value)} />
      )}
    </label>
  );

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
          {[...COMMON, ...BY_KIND[input.kind]].map(renderField)}

          <fieldset className={styles.group}>
            <legend>Planning</legend>
            <div className={styles.row}>
              <label className={styles.field}>
                Story Points
                <select value={input.storyPoints} onChange={(event) => update('storyPoints', event.target.value)}>
                  {STORY_POINTS.map((points) => (
                    <option key={points} value={points}>
                      {points || '—'}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                Priority
                <select value={input.priority} onChange={(event) => update('priority', event.target.value)}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                Fecha Definition of Ready
                <input type="date" value={input.dorDate} onChange={(event) => update('dorDate', event.target.value)} />
              </label>
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Dependencias</legend>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={input.hasDependency}
                onChange={(event) => setInput((current) => ({ ...current, hasDependency: event.target.checked }))}
              />
              ¿Este ítem tiene dependencia?
            </label>
            {input.hasDependency && (
              <>
                <label className={styles.field}>
                  EVC / CDE / AFN con la que tienes la dependencia
                  <input
                    value={input.dependencyTeam}
                    onChange={(event) => update('dependencyTeam', event.target.value)}
                  />
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={input.dependencyNonNegotiated}
                    onChange={(event) =>
                      setInput((current) => ({ ...current, dependencyNonNegotiated: event.target.checked }))
                    }
                  />
                  Dependencia no negociada
                </label>
              </>
            )}
          </fieldset>
        </div>

        <div className={styles.preview}>
          <Tabs
            label="Vista previa"
            items={[
              { id: 'azure', label: 'Azure DevOps' },
              { id: 'email', label: 'Correo' },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === 'azure' ? (
            <div className={styles.azure}>
              <p className={styles.hint}>Copia cada campo y pégalo en el mismo campo del formulario de Azure DevOps.</p>
              {azureFields.map((field) => {
                const tooShort = field.minLength !== undefined && field.text.length < field.minLength;
                const isEmpty = !field.text;
                return (
                  <div key={field.id} className={`${styles.azureField} ${tooShort ? styles.invalid : ''}`}>
                    <div className={styles.azureHeader}>
                      <span className={styles.azureLabel}>{field.label}</span>
                      {field.minLength !== undefined && (
                        <span className={tooShort ? styles.countBad : styles.countOk}>
                          {field.text.length}/{field.minLength}
                        </span>
                      )}
                      <button type="button" className={styles.copy} onClick={() => copyField(field)} disabled={isEmpty}>
                        {copiedId === field.id ? 'Copiado ✓' : 'Copiar'}
                      </button>
                    </div>
                    {field.html ? (
                      // El HTML lo arma buildAzureFields con todo el texto escapado.
                      <div className={styles.azureValue} dangerouslySetInnerHTML={{ __html: field.html }} />
                    ) : (
                      <div className={styles.azureValue}>
                        {field.text || <span className={styles.hint}>Sin llenar</span>}
                      </div>
                    )}
                    {tooShort && (
                      <div className={styles.countBad}>
                        Azure exige al menos {field.minLength} caracteres: agrega más detalle.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* El HTML lo arma buildStory con todo el texto escapado. */}
              <div className={styles.paper} dangerouslySetInnerHTML={{ __html: story.html }} />
            </>
          )}
        </div>
      </div>

      {tab === 'email' && (
        <EmailActions subject={story.subject} html={story.html} text={story.text} recipientsKey="historias" />
      )}
    </Modal>
  );
}
