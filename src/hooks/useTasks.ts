import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTaskRepository } from '@/context/TaskRepositoryContext';
import { buildTaskTree, completionFields, manualCompletionFields } from '@/domain/progress';
import type { ChildTask, ParentTask, QuarterId, TaskDraft, TaskSnapshot } from '@/domain/task.types';
import { createId } from '@/utils/id';

export type LoadStatus = 'loading' | 'ready' | 'error';

/** Campos de auditoría. Firestore no acepta `undefined`, por eso `updatedBy` solo va si existe. */
function auditStamp(userName: string) {
  const name = userName.trim();
  return { updatedAt: new Date().toISOString(), ...(name ? { updatedBy: name } : {}) };
}

function textFields(draft: TaskDraft) {
  return { name: draft.name.trim(), description: draft.description.trim() };
}

/** En el formulario, una tarea al 100 % trae su fecha de terminación escrita a mano. */
function draftCompletion(draft: TaskDraft) {
  return draft.progress >= 100 ? manualCompletionFields(draft.completedDate) : completionFields(undefined, 0);
}

export function useTasks(userName: string) {
  const repository = useTaskRepository();
  const [snapshot, setSnapshot] = useState<TaskSnapshot>({ parents: [], children: [] });
  const [status, setStatus] = useState<LoadStatus>('loading');

  useEffect(() => {
    return repository.subscribe(
      (next) => {
        setSnapshot(next);
        setStatus('ready');
      },
      () => setStatus('error'),
    );
  }, [repository]);

  const tree = useMemo(() => buildTaskTree(snapshot), [snapshot]);

  const findChild = useCallback(
    (id: string) => tree.flatMap((parent) => parent.children).find((child) => child.id === id),
    [tree],
  );

  const createParent = useCallback(
    (draft: TaskDraft, quarter: QuarterId): Promise<ParentTask> => {
      const task: ParentTask = {
        id: createId(),
        createdAt: new Date().toISOString(),
        startDate: draft.startDate,
        quarter,
        ...textFields(draft),
        ...auditStamp(userName),
      };
      return repository.createParent(task).then(() => task);
    },
    [repository, userName],
  );

  const createChild = useCallback(
    (parentId: string, draft: TaskDraft): Promise<ChildTask> => {
      const task: ChildTask = {
        id: createId(),
        parentId,
        createdAt: new Date().toISOString(),
        dueDate: draft.dueDate,
        progress: draft.progress,
        ...draftCompletion(draft),
        ...textFields(draft),
        ...auditStamp(userName),
      };
      return repository.createChild(task).then(() => task);
    },
    [repository, userName],
  );

  const updateParent = useCallback(
    (id: string, draft: TaskDraft) =>
      repository.updateParent(id, { ...textFields(draft), startDate: draft.startDate, ...auditStamp(userName) }),
    [repository, userName],
  );

  const updateChild = useCallback(
    (id: string, draft: TaskDraft) => {
      // Si baja de 100 % desde el formulario, se conserva la primera fecha de terminación.
      const completion =
        draft.progress >= 100 ? manualCompletionFields(draft.completedDate) : completionFields(findChild(id), draft.progress);
      return repository.updateChild(id, {
        ...textFields(draft),
        dueDate: draft.dueDate,
        progress: draft.progress,
        ...completion,
        ...auditStamp(userName),
      });
    },
    [repository, userName, findChild],
  );

  const updateChildProgress = useCallback(
    (id: string, progress: number) =>
      repository.updateChild(id, {
        progress,
        ...completionFields(findChild(id), progress),
        ...auditStamp(userName),
      }),
    [repository, userName, findChild],
  );

  const updateChildJustification = useCallback(
    (id: string, justification: string) =>
      repository.updateChild(id, { justification: justification.trim(), ...auditStamp(userName) }),
    [repository, userName],
  );

  return {
    tree,
    status,
    isShared: repository.isShared,
    createParent,
    createChild,
    updateParent,
    updateChild,
    updateChildProgress,
    updateChildJustification,
    deleteParent: repository.deleteParent,
    deleteChild: repository.deleteChild,
  };
}
