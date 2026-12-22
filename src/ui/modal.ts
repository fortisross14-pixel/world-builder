/** Keeps the keyboard inside a window while it is open, and hands it back when it closes. */
export function modal(node: HTMLElement) {
  const was = document.activeElement as HTMLElement | null, list = () => [...node.querySelectorAll<HTMLElement>('button:not(:disabled), input, [tabindex="0"]')].filter((e) => e.offsetParent !== null);
  node.tabIndex = -1; node.focus({ preventScroll: true });
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return; const l = list(); if (!l.length) return; const a = document.activeElement, i = l.indexOf(a as HTMLElement); e.preventDefault(); e.stopPropagation(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
  };
  node.addEventListener('keydown', key); return () => { node.removeEventListener('keydown', key); if (was?.isConnected) was.focus({ preventScroll: true }); };
}
