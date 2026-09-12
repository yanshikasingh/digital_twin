/**
 * assets/js/ui/LogoutModalManager.js
 * Manages Logout confirmation modal, session termination, and reset.
 */
export class LogoutModalManager {
    constructor(modalBackdropId, triggerBtnId) {
        this.backdrop = document.getElementById(modalBackdropId);
        this.triggerBtn = document.getElementById(triggerBtnId);
        this.confirmBtn = document.getElementById('logout-confirm-btn');
        this.cancelBtn = document.getElementById('logout-cancel-btn');

        this.init();
    }

    init() {
        this.triggerBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        document.getElementById('rail-logout-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        this.cancelBtn?.addEventListener('click', () => {
            this.hide();
        });

        this.backdrop?.addEventListener('click', (e) => {
            if (e.target === this.backdrop) this.hide();
        });

        this.confirmBtn?.addEventListener('click', () => {
            this.hide();
            if (window.UIToast) {
                window.UIToast.showInfo('Logging out of OmniStock Twin...');
            }
            setTimeout(() => {
                if (window.UIToast) {
                    window.UIToast.showSuccess('Session closed successfully. Re-authenticated as demo admin.');
                }
                // Reset active module to Digital Twin 3D view
                document.querySelectorAll('.wms-dashboard-container').forEach(el => el.classList.remove('active'));
                document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
                document.getElementById('rail-twin-btn')?.classList.add('active');
            }, 800);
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
