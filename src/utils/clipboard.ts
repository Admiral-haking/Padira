/** Works in secure contexts and in older/in-app admin browsers where Clipboard API is unavailable. */
export async function copyTextToClipboard(value: string): Promise<void> {
  if (typeof window === 'undefined' || !value) throw new Error('copy_unavailable');
  if (window.navigator.clipboard?.writeText) {
    try {
      await window.navigator.clipboard.writeText(value);
      return;
    } catch {
      // Continue with the broadly supported fallback below.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', 'true');
  textarea.style.cssText = 'position:fixed;inset-inline-start:-9999px;opacity:0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('copy_failed');
}
