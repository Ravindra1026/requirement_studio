/* ============================================================
   AI Requirements Studio — Utilities
   ============================================================ */

/**
 * Render markdown string to sanitized HTML using the marked library.
 * @param {string} md - Markdown content.
 * @returns {string} HTML string.
 */
function renderMarkdown(md) {
  if (!md) return '';
  if (typeof marked !== 'undefined') {
    marked.setOptions({
      breaks: true,
      gfm: true,
      headerIds: false,
      mangle: false,
    });
    return marked.parse(md);
  }
  // Fallback: return escaped text wrapped in <pre>
  return '<pre>' + escapeHtml(md) + '</pre>';
}

/**
 * Show a toast notification.
 * @param {string} message - Notification message.
 * @param {'success'|'error'|'warning'|'info'} type - Toast type.
 * @param {number} duration - Auto-dismiss duration in ms (default 3500).
 */
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ',
  };

  toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  // Auto dismiss
  setTimeout(() => {
    toast.classList.add('removing');
    toast.addEventListener('animationend', () => toast.remove());
  }, duration);
}

/**
 * Retrieve settings from localStorage.
 * @returns {{ provider: string, apiKey: string, model: string }}
 */
function getSettings() {
  try {
    const raw = localStorage.getItem('ars_settings');
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore parse errors */ }
  return {
    provider: 'openai',
    apiKey: '',
    model: 'gpt-4o',
  };
}

/**
 * Save settings to localStorage.
 * @param {{ provider: string, apiKey: string, model: string }} settings
 */
function saveSettings(settings) {
  localStorage.setItem('ars_settings', JSON.stringify(settings));
}

/**
 * Escape HTML entities.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Format current date as YYYY-MM-DD.
 * @returns {string}
 */
function formatDate() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Debounce a function call.
 * @param {Function} fn
 * @param {number} delay
 * @returns {Function}
 */
function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}
