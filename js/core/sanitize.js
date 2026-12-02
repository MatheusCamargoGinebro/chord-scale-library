/**
 * Shared Security, Validation & Accessibility Utilities
 * Centralized HTML escaping, filename sanitization, safe numeric coercion,
 * prototype-safe lookups, and reusable modal focus-trap + Escape handling.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function sanitizeFilename(name, fallback = 'export') {
  const cleaned = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '');
  return (cleaned || fallback).slice(0, 80);
}

export function safeInt(value, fallback = 0, min = -Infinity, max = Infinity) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  return Math.max(min, Math.min(max, rounded));
}

export function safePc(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return ((Math.round(n) % 12) + 12) % 12;
}

export function hasOwn(obj, key) {
  return Boolean(obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key));
}

export function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Attaches Escape-to-close, Tab/Shift+Tab focus trap, and focus restoration
 * to a modal/overlay element. Returns a cleanup() function.
 */
export function attachModalAccessibility(overlayEl, { onClose = null, initialFocusSelector = null } = {}) {
  if (!overlayEl) return () => {};
  const previouslyFocused =
    typeof HTMLElement !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const getFocusables = () =>
    Array.from(overlayEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );

  const onKeyDown = (e) => {
    if (!overlayEl.isConnected) {
      cleanup();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (typeof onClose === 'function') onClose();
      return;
    }
    if (e.key === 'Tab') {
      const items = getFocusables();
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !overlayEl.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !overlayEl.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  window.addEventListener('keydown', onKeyDown, true);

  requestAnimationFrame(() => {
    if (!overlayEl.isConnected) return;
    const initial = initialFocusSelector ? overlayEl.querySelector(initialFocusSelector) : null;
    if (initial && typeof initial.focus === 'function') {
      initial.focus();
    } else {
      const items = getFocusables();
      if (items[0]) items[0].focus();
    }
  });

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('keydown', onKeyDown, true);
    if (previouslyFocused && previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function') {
      try {
        previouslyFocused.focus();
      } catch {
        // ignore focus errors
      }
    }
  };

  return cleanup;
}
