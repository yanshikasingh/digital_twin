/**
 * ThreeManager.js
 * Manages Three.js WebGL Renderer, Soft Overcast Sky Environment, PBR Lighting & Shadow Mapping.
 * Matches the reference image background environment lighting and tone mapping.
 */
export class ThreeManager {
    constructor(containerElement, canvasElement) {
        this.container = containerElement;
        this.canvas = canvasElement;

        this.initThree();
    }

    initThree() {
        if (typeof THREE === 'undefined') {
            throw new Error("Three.js engine failed to load. Please check vendor libraries.");
        }

        const getDims = () => {
            const rect = this.container.getBoundingClientRect();
            const isMobile = window.innerWidth <= 768;
            const w = rect.width > 50 ? rect.width : (isMobile ? window.innerWidth : window.innerWidth - 64);
            const h = rect.height > 50 ? rect.height : (isMobile ? (window.innerHeight - 106) : window.innerHeight - 56);
            return { w: Math.max(100, Math.floor(w)), h: Math.max(100, Math.floor(h)) };
        };

        const dims = getDims();

        // 1. Scene & Sky Environment Background Color (Soft Overcast Sky Blue matching reference image)
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xdde5ed);

        // 2. WebGL Renderer with graceful fallbacks
        const contextOptions = [
            { canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' },
            { canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'default' },
            { canvas: this.canvas, antialias: false, alpha: false, failIfMajorPerformanceCaveat: false }
        ];

        this.renderer = null;
        let lastError = null;
        for (const opts of contextOptions) {
            try {
                this.renderer = new THREE.WebGLRenderer(opts);
                break;
            } catch (err) {
                lastError = err;
                console.warn('[ThreeManager] WebGL creation attempt failed:', opts, err);
            }
        }

        if (!this.renderer) {
            const errorMsg = "WebGL is not supported or Hardware Acceleration is disabled in your browser. Please enable 'Use graphics acceleration when available' in Settings and reload.";
            this.showWebGLError(errorMsg);
            throw new Error(errorMsg);
        }

        this.renderer.setClearColor(0xdde5ed, 1.0);
        this.renderer.setSize(dims.w, dims.h);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

        try {
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.15;
        } catch (e) {
            console.warn('[ThreeManager] Advanced shadow/tone mapping not supported on this device:', e);
        }

        // 3. PBR Architectural Lighting Setup
        // Soft Key Sun Light
        const sunLight = new THREE.DirectionalLight(0xffffff, 1.3);
        sunLight.position.set(45, 60, 35);
        sunLight.castShadow = true;
        const shadowRes = (window.innerWidth <= 768) ? 1024 : 2048;
        sunLight.shadow.mapSize.width = shadowRes;
        sunLight.shadow.mapSize.height = shadowRes;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 180;
        const d = 50;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        sunLight.shadow.bias = -0.0001;
        this.scene.add(sunLight);

        // Cool Skylight Fill
        const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
        fillLight.position.set(-30, 40, -30);
        this.scene.add(fillLight);

        // Soft Ambient Light for Rich Global Fill (Prevents pitch black shadows and metallic voids)
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
        this.scene.add(ambientLight);

        // Hemisphere Sky/Ground Bounce Light
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.85);
        hemiLight.position.set(0, 50, 0);
        this.scene.add(hemiLight);

        // Responsive Window Resize Handler
        const handleResize = () => {
            const currentDims = getDims();
            this.renderer.setSize(currentDims.w, currentDims.h);
        };
        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', () => {
            setTimeout(handleResize, 150);
        });
    }

    getScene() {
        return this.scene;
    }

    getRenderer() {
        return this.renderer;
    }

    showWebGLError(message) {
        if (!this.container) return;
        const existing = document.getElementById('webgl-error-overlay');
        if (existing) return;

        const overlay = document.createElement('div');
        overlay.id = 'webgl-error-overlay';
        overlay.style.cssText = 'position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#0f172a; color:#ffffff; padding:24px; text-align:center; z-index:500; font-family:system-ui,-apple-system,sans-serif;';
        overlay.innerHTML = `
            <div style="max-width:520px; background:#1e293b; border:1px solid #ef4444; border-radius:12px; padding:28px; box-shadow:0 12px 30px rgba(0,0,0,0.5);">
                <div style="font-size:36px; margin-bottom:12px; color:#ef4444;">⚠️</div>
                <h2 style="font-size:18px; font-weight:700; margin-bottom:12px; color:#f8fafc;">WebGL Hardware Graphics Unavailable</h2>
                <p style="font-size:13px; line-height:1.6; color:#94a3b8; margin-bottom:16px;">
                    ${message}
                </p>
                <div style="display:flex; justify-content:center; gap:10px;">
                    <button onclick="location.reload()" style="background:#3b82f6; color:#fff; border:none; padding:8px 20px; border-radius:6px; font-weight:600; cursor:pointer;">
                        Retry Reload
                    </button>
                </div>
            </div>
        `;
        this.container.appendChild(overlay);
    }
}
