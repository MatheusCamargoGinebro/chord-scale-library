/**
 * Accessible Custom Dialog Modal — Replaces all native browser alert/confirm/prompt dialogs.
 * Features:
 * - Promise-based API: DialogModal.alert(), DialogModal.confirm(), DialogModal.prompt()
 * - Full keyboard navigation, focus trap, focus restoration, and Escape dismissal
 * - XSS-safe escaping of titles, messages, labels, and defaults
 * - Dark & Light theme adaptive styling with visual tone badges (info, success, warning, danger)
 */

import { escapeHtml, attachModalAccessibility } from '../core/sanitize.js';
import { icon } from './icons.js';

const TONE_META = {
  info: { ico: 'info', cls: 'tone-info' },
  success: { ico: 'checkCircle', cls: 'tone-success' },
  warning: { ico: 'alertTriangle', cls: 'tone-warning' },
  danger: { ico: 'alertTriangle', cls: 'tone-danger' },
};

export const DialogModal = {
  _active: null,

  _closeActive(fallbackResult) {
    if (!this._active) return;
    const { overlay, cleanup, resolve } = this._active;
    this._active = null;
    if (typeof cleanup === 'function') cleanup();
    if (overlay && overlay.parentNode) overlay.remove();
    resolve(fallbackResult);
  },

  close() {
    if (!this._active) return;
    this._closeActive(this._active.cancelValue);
  },

  _open({
    mode = 'alert', // 'alert' | 'confirm' | 'prompt'
    title = 'Aviso',
    message = '',
    confirmLabel = 'OK',
    cancelLabel = 'Cancelar',
    tone = 'info',
    danger = false,
    defaultValue = '',
    placeholder = '',
  } = {}) {
    // If another dialog is already open, cancel it cleanly before opening the new one
    if (this._active) {
      this._closeActive(this._active.cancelValue);
    }

    const cancelValue = mode === 'confirm' ? false : (mode === 'prompt' ? null : undefined);

    if (typeof document === 'undefined' || !document.body) {
      return Promise.resolve(mode === 'confirm' ? true : (mode === 'prompt' ? defaultValue : undefined));
    }

    const effectiveTone = danger ? 'danger' : (TONE_META[tone] ? tone : 'info');
    const meta = TONE_META[effectiveTone];
    const uid = `dlg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const titleId = `${uid}_title`;
    const msgId = `${uid}_msg`;
    const inputId = `${uid}_input`;

    const safeTitle = escapeHtml(title);
    const safeMsg = escapeHtml(message).replace(/\n/g, '<br>');
    const safeConfirm = escapeHtml(confirmLabel);
    const safeCancel = escapeHtml(cancelLabel);
    const confirmBtnClass = danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
    const roleAttr = mode === 'confirm' || danger ? 'alertdialog' : 'dialog';

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay dialog-overlay';
      overlay.setAttribute('role', roleAttr);
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', titleId);
      if (message) overlay.setAttribute('aria-describedby', msgId);

      overlay.innerHTML = `
        <div class="modal-card dialog-modal">
          <div class="dialog-head">
            <span class="dialog-icon ${meta.cls}" aria-hidden="true">${icon(meta.ico, 20)}</span>
            <div class="dialog-head-text">
              <h3 class="dialog-title" id="${titleId}">${safeTitle}</h3>
              ${message ? `<p class="dialog-message" id="${msgId}">${safeMsg}</p>` : ''}
            </div>
            <button type="button" class="btn btn-ghost btn-icon-xs dialog-close-btn" aria-label="Fechar janela">${icon('close', 14)}</button>
          </div>
          ${mode === 'prompt' ? `
            <div class="dialog-prompt-field">
              <input type="text" id="${inputId}" class="input-control" value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}" autocomplete="off">
            </div>
          ` : ''}
          <div class="dialog-actions">
            ${mode !== 'alert' ? `<button type="button" class="btn btn-ghost btn-sm dialog-cancel-btn">${safeCancel}</button>` : ''}
            <button type="button" class="${confirmBtnClass} dialog-confirm-btn">${safeConfirm}</button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      const confirmBtn = overlay.querySelector('.dialog-confirm-btn');
      const cancelBtn = overlay.querySelector('.dialog-cancel-btn');
      const closeBtn = overlay.querySelector('.dialog-close-btn');
      const promptInput = mode === 'prompt' ? overlay.querySelector(`#${inputId}`) : null;

      const finish = (value) => {
        if (!this._active || this._active.overlay !== overlay) return;
        const { cleanup } = this._active;
        this._active = null;
        if (typeof cleanup === 'function') cleanup();
        if (overlay.parentNode) overlay.remove();
        resolve(value);
      };

      const onConfirm = () => {
        if (mode === 'confirm') finish(true);
        else if (mode === 'prompt') finish(promptInput ? promptInput.value : '');
        else finish(undefined);
      };

      const onCancel = () => finish(cancelValue);

      confirmBtn?.addEventListener('click', onConfirm);
      cancelBtn?.addEventListener('click', onCancel);
      closeBtn?.addEventListener('click', onCancel);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) onCancel();
      });

      if (promptInput) {
        promptInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onConfirm();
          }
        });
      }

      // For destructive confirmations, focus Cancel by default to prevent accidental Enter confirmation
      const initialFocus = promptInput || (danger && cancelBtn ? cancelBtn : confirmBtn);
      const cleanup = attachModalAccessibility(overlay, {
        onClose: onCancel,
        initialFocus,
      });

      if (promptInput && typeof promptInput.select === 'function') {
        promptInput.select();
      }

      this._active = { overlay, cleanup, resolve, cancelValue };
    });
  },

  alert(optionsOrMessage, title = 'Aviso') {
    const opts = typeof optionsOrMessage === 'string'
      ? { title, message: optionsOrMessage }
      : (optionsOrMessage || {});
    return this._open({
      mode: 'alert',
      title: opts.title || 'Aviso',
      message: opts.message || '',
      confirmLabel: opts.confirmLabel || 'Entendi',
      tone: opts.tone || 'info',
      danger: Boolean(opts.danger),
    });
  },

  confirm(optionsOrMessage, title = 'Confirmar ação') {
    const opts = typeof optionsOrMessage === 'string'
      ? { title, message: optionsOrMessage }
      : (optionsOrMessage || {});
    return this._open({
      mode: 'confirm',
      title: opts.title || 'Confirmar ação',
      message: opts.message || '',
      confirmLabel: opts.confirmLabel || 'Confirmar',
      cancelLabel: opts.cancelLabel || 'Cancelar',
      tone: opts.tone || (opts.danger ? 'danger' : 'warning'),
      danger: Boolean(opts.danger),
    });
  },

  prompt(optionsOrMessage, defaultValue = '') {
    const opts = typeof optionsOrMessage === 'string'
      ? { title: 'Informar valor', message: optionsOrMessage, defaultValue }
      : (optionsOrMessage || {});
    return this._open({
      mode: 'prompt',
      title: opts.title || 'Informar valor',
      message: opts.message || '',
      defaultValue: opts.defaultValue ?? '',
      placeholder: opts.placeholder || '',
      confirmLabel: opts.confirmLabel || 'Confirmar',
      cancelLabel: opts.cancelLabel || 'Cancelar',
      tone: opts.tone || 'info',
    });
  },
};
