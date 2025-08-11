/* utils.js - shared utilities for Planner & Dashboard */

/**
 * generateUUID()
 * Simple UUID v4 generator (not crypto-grade but fine for local IDs)
 */
function generateUUID() {
  // From https://stackoverflow.com/a/2117523 (adapted)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * downloadPageAsImage(rootElement, filename)
 * Uses html2canvas to capture the rootElement and force-download as PNG
 */
function downloadPageAsImage(rootElement = document.body, filename = 'gypsum-planner.png') {
  if (typeof html2canvas === 'undefined') {
    alert('html2canvas library not loaded.');
    return;
  }
  return html2canvas(rootElement, { scrollY: -window.scrollY, scale: 1.4 }).then((canvas) => {
    canvas.toBlob((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 'image/png');
  }).catch((err) => {
    console.error('Capture failed', err);
    alert('Download failed. See console for details.');
  });
}

/**
 * formatDateToISO(date)
 * Safely formats Date or date-string to yyyy-mm-dd (ISO) for inputs
 */
function formatDateToISO(d) {
  if (!d) return '';
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt)) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * parseISOToDate(iso)
 */
function parseISOToDate(iso) {
  if (!iso) return null;
  const dt = new Date(iso);
  return isNaN(dt) ? null : dt;
}

/* Expose utilities on window for script usage */
window.UUID = generateUUID;
window.downloadImage = downloadPageAsImage;
window.formatDateToISO = formatDateToISO;
window.parseISOToDate = parseISOToDate;
