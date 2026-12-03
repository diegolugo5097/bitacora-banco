import { escapeHtml } from '@/utils/html';
import { formatShortDate } from '@/utils/date';
import type { ChildTaskNode, IsoDate, ParentTaskNode } from './task.types';

/** HU: historia de usuario. HA: historia de arquitectura (técnica). */
export type StoryKind = 'hu' | 'ha';

export const STORY_LABELS: Record<StoryKind, string> = {
  hu: 'Historia de usuario (HU)',
  ha: 'Historia de arquitectura (HA)',
};

export interface StoryInput {
  kind: StoryKind;
  title: string;
  epic: string;
  owner: string;
  dueDate: IsoDate;
  description: string;
  /** HU: "Como …" */
  role: string;
  /** HU: "quiero …" */
  goal: string;
  /** HU: "para …" */
  benefit: string;
  /** HA */
  context: string;
  scope: string;
  outOfScope: string;
  /** Una por línea. */
  considerations: string;
  dependencies: string;
  criteria: string;
}

export type StoryTask =
  { kind: 'parent'; task: ParentTaskNode } | { kind: 'child'; task: ChildTaskNode; parent: ParentTaskNode };

const OWNER_PATTERN = /Responsable:\s*([^.\n]+)\.?/i;

const lowerFirst = (text: string) => (text ? text[0].toLowerCase() + text.slice(1) : text);
const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const DEFAULT_CRITERIA: Record<StoryKind, (name: string) => string[]> = {
  hu: (name) => [
    `Dado el alcance definido para "${name}", cuando se implemente el cambio, entonces el resultado cumple lo descrito en la historia.`,
    'Dado el ambiente de pruebas, cuando se ejecuten las pruebas funcionales, entonces no se presentan errores ni regresiones.',
    'Dado que la historia está terminada, cuando se revise con el responsable, entonces queda aprobada y documentada.',
  ],
  ha: () => [
    'La solución queda desplegada y operando en el ambiente objetivo.',
    'El diseño queda documentado (diagrama, decisiones y configuración).',
    'Se ejecutan y aprueban las pruebas técnicas que apliquen (funcionales, carga o seguridad).',
    'No quedan vulnerabilidades críticas ni altas abiertas asociadas al cambio.',
  ],
};

const DEFAULT_CONSIDERATIONS = [
  'Seguridad: manejo de secretos, permisos mínimos y cifrado en tránsito.',
  'Observabilidad: logs, métricas y alertas del componente.',
  'Despliegue: pipeline automatizado y plan de reversión.',
  'Rendimiento y disponibilidad: tiempos de respuesta y manejo de errores.',
];

/** Llena la historia con lo que ya se sabe de la tarea; el usuario lo ajusta en el formulario. */
export function defaultStoryInput(kind: StoryKind, target: StoryTask): StoryInput {
  const { task } = target;
  const epic = target.kind === 'child' ? target.parent.name : task.name;
  const owner = OWNER_PATTERN.exec(task.description)?.[1]?.trim() ?? '';
  const description = task.description.replace(OWNER_PATTERN, '').trim();
  const dueDate = target.kind === 'child' ? (target.task.dueDate ?? '') : target.task.endDate;

  return {
    kind,
    title: task.name,
    epic,
    owner,
    dueDate,
    description,
    role: 'usuario del servicio',
    goal: lowerFirst(task.name),
    benefit: target.kind === 'child' ? `avanzar en ${epic}` : 'cumplir el objetivo del trimestre',
    context: [target.kind === 'child' ? `Hace parte de ${epic}.` : '', description].filter(Boolean).join(' '),
    scope: description || task.name,
    outOfScope: '',
    considerations: DEFAULT_CONSIDERATIONS.join('\n'),
    dependencies: '',
    criteria: DEFAULT_CRITERIA[kind](task.name).join('\n'),
  };
}

interface Section {
  title: string;
  paragraph?: string;
  list?: string[];
  ordered?: boolean;
}

function sections(input: StoryInput): Section[] {
  if (input.kind === 'hu') {
    return [
      { title: 'Historia', paragraph: `Como ${input.role}, quiero ${input.goal}, para ${input.benefit}.` },
      { title: 'Descripción', paragraph: input.description },
      { title: 'Criterios de aceptación', list: lines(input.criteria), ordered: true },
    ];
  }
  return [
    { title: 'Contexto', paragraph: input.context },
    { title: 'Alcance', paragraph: input.scope },
    { title: 'Fuera de alcance', paragraph: input.outOfScope },
    { title: 'Consideraciones de arquitectura', list: lines(input.considerations) },
    { title: 'Dependencias y riesgos', list: lines(input.dependencies) },
    { title: 'Criterios de aceptación', list: lines(input.criteria), ordered: true },
  ];
}

export function buildStory(input: StoryInput): { subject: string; text: string; html: string } {
  const prefix = input.kind.toUpperCase();
  const subject = `${prefix} - ${input.title}`;
  const meta: [string, string][] = [
    ['Tipo', STORY_LABELS[input.kind]],
    ['Épica / tarea padre', input.epic],
    ['Responsable', input.owner],
    ['Fecha objetivo', input.dueDate ? formatShortDate(input.dueDate) : ''],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]));
  const body = sections(input).filter((section) => section.paragraph || section.list?.length);

  const text = [
    subject,
    '',
    ...meta.map(([label, value]) => `${label}: ${value}`),
    ...body.flatMap((section) => [
      '',
      section.title.toUpperCase(),
      ...(section.paragraph ? [section.paragraph] : []),
      ...(section.list ?? []).map((item, index) => (section.ordered ? `${index + 1}. ${item}` : `- ${item}`)),
    ]),
  ].join('\n');

  const cell = 'padding:6px 10px;border:1px solid #e0e0e0;font-size:13px;vertical-align:top;';
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;color:#2c2a29;font-size:14px;line-height:1.5;max-width:760px;">
<h2 style="margin:0 0 12px;font-size:20px;border-left:6px solid #fdda24;padding-left:10px;">${escapeHtml(subject)}</h2>
<table style="border-collapse:collapse;margin-bottom:12px;">${meta
    .map(
      ([label, value]) =>
        `<tr><td style="${cell}background:#f4f4f4;font-weight:700;">${escapeHtml(label)}</td><td style="${cell}">${escapeHtml(value)}</td></tr>`,
    )
    .join('')}</table>
${body
  .map((section) => {
    const tag = section.ordered ? 'ol' : 'ul';
    return `<h3 style="margin:16px 0 6px;font-size:15px;">${escapeHtml(section.title)}</h3>${
      section.paragraph ? `<p style="margin:0;white-space:pre-line;">${escapeHtml(section.paragraph)}</p>` : ''
    }${
      section.list?.length
        ? `<${tag} style="margin:0;padding-left:22px;">${section.list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`
        : ''
    }`;
  })
  .join('\n')}
</div>`;

  return { subject, text, html };
}
