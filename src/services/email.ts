/**
 * Envío por correo sin servidor: se copia el contenido con formato al portapapeles
 * (para pegarlo en Outlook o Gmail) y se abre un correo nuevo con asunto y destinatarios.
 */

/** Los enlaces mailto muy largos fallan en algunos clientes: por encima de esto el cuerpo se pega a mano. */
const MAILTO_BODY_LIMIT = 1500;

/** Copia como HTML (con tablas y colores) y como texto plano, para que sirva en cualquier lugar. */
export async function copyRichText(html: string, text: string): Promise<void> {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      }),
    ]);
    return;
  }
  await navigator.clipboard.writeText(text);
}

/** Abre el cliente de correo. Si el texto es corto va en el cuerpo; si no, se pide pegarlo. */
export function openMailDraft({ to, subject, text }: { to: string; subject: string; text: string }): boolean {
  const fitsInLink = text.length <= MAILTO_BODY_LIMIT;
  const body = fitsInLink ? text : 'Pega aquí el contenido copiado (Ctrl+V).';
  const recipients = to
    .split(/[;,\s]+/)
    .filter(Boolean)
    .join(',');
  window.location.href = `mailto:${encodeURIComponent(recipients).replace(/%2C/g, ',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return fitsInLink;
}
