/**
 * Printing goes through a hidden same-origin iframe rather than `window.open`:
 * popup blockers routinely kill the second print of a session, and the iframe
 * document carries its own `@page` rule so the label stock size actually
 * reaches the printer.
 */
export function printLabelDocument(html: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;inset:auto 0 0 auto;width:0;height:0;border:0;opacity:0;';
    document.body.appendChild(frame);

    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      // Give the print dialog a beat to take its snapshot before the DOM goes.
      window.setTimeout(() => frame.remove(), 1000);
      resolve();
    };

    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) {
        cleanup();
        return;
      }
      win.addEventListener('afterprint', cleanup, { once: true });
      // Fonts and the inline SVG barcodes must be laid out before the snapshot.
      window.setTimeout(() => {
        try {
          win.focus();
          win.print();
        } finally {
          window.setTimeout(cleanup, 1500);
        }
      }, 250);
    };

    const doc = frame.contentDocument;
    if (!doc) {
      cleanup();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
  });
}

/** Offer the same document as a file, for operators who print from a driver app. */
export function downloadLabelDocument(html: string, filename = 'labels.html') {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
