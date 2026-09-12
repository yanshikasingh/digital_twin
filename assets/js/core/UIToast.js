/**
 * core/UIToast.js
 *
 * Lightweight toast notification system. Renders glassmorphism toasts into a
 * fixed container (styled by phase6.css). Exposes window.UIToast with
 * success/info/warning/error helpers and auto-dismiss + manual close.
 */
class UIToastClass {
    constructor() {
        this.container = null;
        this.defaultDuration = 4200;
        this.maxVisible = 5;
        this._ensureContainer();
    }

    _ensureContainer() {
        if (this.container) return this.container;
        let el = document.getElementById('toast-container');
        if (!el) {
            el = document.createElement('div');
            el.id = 'toast-container';
            el.className = 'toast-container';
            document.body.appendChild(el);
        }
        this.container = el;
        return el;
    }

    /**
     * Show a toast notification.
     * @param {string} type - 'success' | 'info' | 'warning' | 'error'
     * @param {string} title - Short bold title
     * @param {string} [message=''] - Optional detail line
     * @param {number} [duration] - Auto-dismiss ms (default 4200)
     * @returns {HTMLElement} The toast element
     */
    show(type, title, message = '', duration) {
        const container = this._ensureContainer();
        const icons = {
            success: 'check-circle-2',
            info: 'info',
            warning: 'alert-triangle',
            error: 'alert-circle'
        };
        const icon = icons[type] || 'info';
        const safeType = ['success', 'info', 'warning', 'error'].includes(type) ? type : 'info';

        const toast = document.createElement('div');
        toast.className = `toast toast-${safeType}`;
        toast.setAttribute('role', safeType === 'error' ? 'alert' : 'status');

        toast.innerHTML = `
            <div class="toast-icon"><i data-lucide="${icon}"></i></div>
            <div class="toast-body">
                <div class="toast-title"></div>
                ${message ? '<div class="toast-msg"></div>' : ''}
            </div>
            <button class="toast-close" aria-label="Dismiss notification"><i data-lucide="x"></i></button>
        `;

        toast.querySelector('.toast-title').textContent = title;
        if (message) toast.querySelector('.toast-msg').textContent = message;

        // Trim to maxVisible, removing oldest first
        while (container.children.length >= this.maxVisible) {
            const first = container.firstElementChild;
            if (first) first.remove();
        }

        container.appendChild(toast);
        if (window.lucide) {
            try { lucide.createIcons({ nodes: [toast] }); } catch (err) { /* icon optional */ }
        }

        // Force reflow so the .show transition plays (robust in headless/background tabs)
        void toast.offsetWidth;
        toast.classList.add('show');

        const dismissTimer = setTimeout(() => this.hide(toast), duration || this.defaultDuration);

        const closeBtn = toast.querySelector('.toast-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                clearTimeout(dismissTimer);
                this.hide(toast);
            });
        }

        return toast;
    }

    /** Hide a toast element with the exit transition, then remove it. */
    hide(toast) {
        if (!toast || toast.classList.contains('hide')) return;
        toast.classList.remove('show');
        toast.classList.add('hide');
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 300);
    }

    /** Dismiss all visible toasts immediately. */
    clear() {
        const container = this._ensureContainer();
        const toasts = Array.prototype.slice.call(container.children);
        toasts.forEach((t) => this.hide(t));
    }

    success(title, message, duration) {
        if (typeof message === 'number') {
            duration = message;
            message = '';
        }
        return this.show('success', title, message || '', duration);
    }
    info(title, message, duration) {
        if (typeof message === 'number') {
            duration = message;
            message = '';
        }
        return this.show('info', title, message || '', duration);
    }
    warning(title, message, duration) {
        if (typeof message === 'number') {
            duration = message;
            message = '';
        }
        return this.show('warning', title, message || '', duration);
    }
    error(title, message, duration) {
        if (typeof message === 'number') {
            duration = message;
            message = '';
        }
        return this.show('error', title, message || '', duration);
    }

    // Direct aliases for modules using showSuccess / showInfo / showWarning / showError
    showSuccess(title, message, duration) { return this.success(title, message, duration); }
    showInfo(title, message, duration) { return this.info(title, message, duration); }
    showWarning(title, message, duration) { return this.warning(title, message, duration); }
    showError(title, message, duration) { return this.error(title, message, duration); }
}

// Attach singleton to window
window.UIToast = new UIToastClass();
