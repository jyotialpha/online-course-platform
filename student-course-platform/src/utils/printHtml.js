/**
 * Prints or saves an HTML document as PDF using a hidden same-origin iframe.
 * Avoids `window.open('', '_blank', 'noopener,noreferrer')`, which opens an
 * empty `about:blank` tab or triggers popup blockers in modern browsers.
 */
export function printHtml(html) {
  return new Promise((resolve) => {
    const existing = document.getElementById('__mockved_print_frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = '__mockved_print_frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    document.body.appendChild(iframe);

    const frameWin = iframe.contentWindow;
    const frameDoc = frameWin?.document;
    if (!frameWin || !frameDoc) {
      iframe.remove();
      resolve(false);
      return;
    }

    let printed = false;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.remove();
      }, 1500);
    };

    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        frameWin.focus();
        frameWin.print();
      } catch (err) {
        console.error('Print failed:', err);
      } finally {
        cleanup();
        resolve(true);
      }
    };

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    // Wait for images and fonts inside the iframe to load (max 1.2s fallback)
    const images = Array.from(frameDoc.images || []);
    const imagePromises = images.map(
      (img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
            })
    );
    const fontPromise = frameDoc.fonts?.ready ? frameDoc.fonts.ready.catch(() => {}) : Promise.resolve();

    Promise.race([
      Promise.all([...imagePromises, fontPromise]),
      new Promise((res) => setTimeout(res, 1200)),
    ]).then(() => {
      setTimeout(triggerPrint, 120);
    });
  });
}
