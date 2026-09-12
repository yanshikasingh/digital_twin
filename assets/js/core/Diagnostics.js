/**
 * core/Diagnostics.js
 *
 * Captures and displays real-time execution statistics (FPS, Draw Calls, active meshes).
 */
class DiagnosticsClass {
    constructor() {
        this.fpsElement = null;
        this.lastTime = performance.now();
        this.frames = 0;
        this.fps = 60;

        document.addEventListener('DOMContentLoaded', () => {
            this.fpsElement = document.getElementById('diagnostics-fps');
            this.startTracking();
        });
    }

    startTracking() {
        const tick = () => {
            this.frames++;
            const now = performance.now();

            if (now >= this.lastTime + 1000) {
                this.fps = Math.round((this.frames * 1000) / (now - this.lastTime));
                this.frames = 0;
                this.lastTime = now;
                
                this.updateDisplay();
            }

            requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
    }

    updateDisplay() {
        if (!this.fpsElement) return;

        let camPosStr = 'N/A';
        let camTarStr = 'N/A';
        if (window.CameraManager && CameraManager.camera) {
            const p = CameraManager.camera.position;
            camPosStr = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
        }
        if (window.CameraManager && CameraManager.controls) {
            const t = CameraManager.controls.target;
            camTarStr = `${t.x.toFixed(1)}, ${t.y.toFixed(1)}, ${t.z.toFixed(1)}`;
        }

        let drawCalls = 0;
        let geometries = 0;

        let renderSizeStr = '0x0';
        // Query active WebGL renderer stats if available
        if (window.AppController && window.AppController.renderer) {
            const info = window.AppController.renderer.info;
            drawCalls = info.render.calls;
            geometries = info.memory.geometries;

            const size = new THREE.Vector2();
            window.AppController.renderer.getSize(size);
            renderSizeStr = `${size.x}x${size.y}`;
        }

        this.fpsElement.textContent = `FPS: ${this.fps} | Draw Calls: ${drawCalls} | Meshes: ${geometries} | Size: ${renderSizeStr} | Cam: [${camPosStr}] Tar: [${camTarStr}]`;
    }
}

window.Diagnostics = new DiagnosticsClass();
