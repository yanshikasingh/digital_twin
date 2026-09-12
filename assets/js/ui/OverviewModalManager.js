/**
 * OverviewModalManager.js
 * Manages the Warehouse Digital Twin Intelligence Summary Modal (#facility-overview-modal).
 * Handles open/close events, keyboard shortcuts, and interactive 3D camera inspection buttons.
 */
export class OverviewModalManager {
    constructor(triggerBtnId, backdropId, cameraController) {
        this.triggerBtn = document.getElementById(triggerBtnId);
        this.backdrop = document.getElementById(backdropId);
        this.cameraController = cameraController;

        this.isOpen = false;
        this.initModal();
    }

    initModal() {
        if (!this.backdrop) return;

        // Open Trigger Listener
        if (this.triggerBtn) {
            this.triggerBtn.addEventListener('click', () => this.open());
        }

        // Close Button Listener
        const closeBtn = document.getElementById('close-modal-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.close());
        }

        // Click Backdrop to Close
        this.backdrop.addEventListener('click', (e) => {
            if (e.target === this.backdrop) {
                this.close();
            }
        });

        // Keyboard Esc to Close
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });

        this.bindCameraInspectionButtons();
    }

    open() {
        if (!this.backdrop) return;
        this.backdrop.classList.add('is-open');
        this.isOpen = true;
    }

    close() {
        if (!this.backdrop) return;
        this.backdrop.classList.remove('is-open');
        this.isOpen = false;
    }

    bindCameraInspectionButtons() {
        // Inspect Storage Racks
        document.getElementById('inspect-racks-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: -11.0, y: 1.5, z: -2.0 }, 10.0);
        });

        // Inspect Inventory & Cartons
        document.getElementById('inspect-inventory-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: -4.5, y: 1.5, z: -2.0 }, 8.0);
        });

        // Inspect Delivery Trucks
        document.getElementById('inspect-trucks-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: 0, y: 1.5, z: 17.8 }, 14.0);
        });

        // Inspect AGV Forklifts
        document.getElementById('inspect-agvs-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: -7.8, y: 1.5, z: -4.2 }, 9.0);
        });

        // Inspect Roller Conveyors
        document.getElementById('inspect-conveyors-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: 13.5, y: 1.5, z: 0 }, 11.0);
        });

        // Inspect Exterior Logistics Yard
        document.getElementById('inspect-yard-btn')?.addEventListener('click', () => {
            this.close();
            this.cameraController?.focusOn({ x: 0, y: 1.5, z: 0 }, 36.0);
        });
    }
}
