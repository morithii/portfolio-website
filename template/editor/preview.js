/* Replaces this empty page with the member's site. It writes to itself, so the page keeps its own address and links such as #projects work */
addEventListener('load', () => {
  const html = parent.previewPage?.();
  if (!html) return;
  document.open();
  document.write(html);
  document.close();
  // Its scripts load after this, so say when everything is ready
  const ready = () => { if (document.readyState === 'complete') parent.previewReady(window); };
  document.addEventListener('readystatechange', ready);
  ready();
}, { once: true });
