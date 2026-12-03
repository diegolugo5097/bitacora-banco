import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button/Button';
import { copyRichText, openMailDraft } from '@/services/email';
import styles from './EmailActions.module.css';

interface Props {
  subject: string;
  html: string;
  text: string;
  /** Llave para recordar los destinatarios de este tipo de correo. */
  recipientsKey: string;
}

function readRecipients(key: string): string {
  try {
    return localStorage.getItem(`bitacora-avances:correo:${key}`) ?? '';
  } catch {
    return '';
  }
}

/** El aviso se muestra aquí mismo: el Toast de la página queda detrás de las ventanas modales. */
export function EmailActions({ subject, html, text, recipientsKey }: Props) {
  const [recipients, setRecipients] = useState(() => readRecipients(recipientsKey));
  const [notice, setNotice] = useState('');
  const onMessage = setNotice;

  useEffect(() => {
    try {
      localStorage.setItem(`bitacora-avances:correo:${recipientsKey}`, recipients);
    } catch {
      // Sin almacenamiento: los destinatarios valen solo para esta sesión.
    }
  }, [recipients, recipientsKey]);

  async function copy(): Promise<boolean> {
    try {
      await copyRichText(html, text);
      return true;
    } catch {
      onMessage('No se pudo copiar. Selecciona la vista previa y cópiala a mano.');
      return false;
    }
  }

  async function sendByEmail() {
    const copied = await copy();
    const bodyInLink = openMailDraft({ to: recipients, subject, text });
    if (copied && !bodyInLink) onMessage('Contenido copiado: pégalo en el correo con Ctrl+V.');
    else if (copied) onMessage('Correo abierto. Para conservar el formato, borra el texto y pega con Ctrl+V.');
  }

  return (
    <div className={styles.actions}>
      <label className={styles.recipients}>
        <span className="eyebrow">Para</span>
        <input
          type="text"
          value={recipients}
          onChange={(event) => setRecipients(event.target.value)}
          placeholder="correo1@empresa.com; correo2@empresa.com"
        />
      </label>
      <Button onClick={async () => (await copy()) && onMessage('Copiado con formato. Pégalo en el correo.')}>
        Copiar con formato
      </Button>
      <Button variant="primary" onClick={sendByEmail}>
        Enviar por correo
      </Button>
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
