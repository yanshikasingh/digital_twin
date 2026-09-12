/**
 * assets/js/ui/HelpViewManager.js
 * Manages Help Center Modal & Documentation:
 * 3D Navigation Controls, REST API Reference, Keyboard Shortcuts, and Support tickets.
 */
export class HelpViewManager {
    constructor(modalBackdropId, triggerBtnId) {
        this.backdrop = document.getElementById(modalBackdropId);
        this.triggerBtn = document.getElementById(triggerBtnId);
        this.closeBtn = document.getElementById('help-close-btn');

        this.init();
    }

    init() {
        this.triggerBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        document.getElementById('rail-help-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        document.getElementById('top-help-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        this.closeBtn?.addEventListener('click', () => {
            this.hide();
        });

        this.backdrop?.addEventListener('click', (e) => {
            if (e.target === this.backdrop) this.hide();
        });

        // Support Form
        document.getElementById('help-support-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            if (window.UIToast) window.UIToast.showSuccess('Support ticket submitted! Ticket #SUP-' + Math.floor(Math.random() * 89999 + 10000));
            document.getElementById('help-support-form')?.reset();
            this.hide();
        });
    }

    show() {
        if (!this.backdrop) return;
        this.backdrop.classList.add('is-open');
        this.backdrop.classList.add('active');
    }

    hide() {
        if (!this.backdrop) return;
        this.backdrop.classList.remove('is-open');
        this.backdrop.classList.remove('active');
    }
}
