import { useState } from 'react';
import { Button } from '../Button/Button';
import styles from './RowActions.module.css';

interface Props {
  onEdit: () => void;
  onDelete: () => void;
  /** Abre el generador de HU / HA. */
  onGenerate?: () => void;
  /** Pregunta que se muestra antes de eliminar. */
  confirmMessage: string;
}

/** Botones Editar / Eliminar con confirmación en línea antes de borrar. */
export function RowActions({ onEdit, onDelete, onGenerate, confirmMessage }: Props) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (isConfirming) {
    return (
      <span className={styles.confirm}>
        {confirmMessage}
        <Button variant="danger" onClick={onDelete}>
          Sí
        </Button>
        <Button variant="ghost" onClick={() => setIsConfirming(false)}>
          No
        </Button>
      </span>
    );
  }

  return (
    <span className={styles.actions}>
      {onGenerate && (
        <Button variant="ghost" onClick={onGenerate} title="Generar historia de usuario o de arquitectura">
          HU/HA
        </Button>
      )}
      <Button variant="ghost" onClick={onEdit}>
        Editar
      </Button>
      <Button variant="danger" onClick={() => setIsConfirming(true)}>
        Eliminar
      </Button>
    </span>
  );
}
