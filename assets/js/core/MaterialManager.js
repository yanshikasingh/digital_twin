/**
 * core/MaterialManager.js
 *
 * Central registry for managing reusable Three.js materials.
 */
class MaterialManagerClass {
    constructor() {
        this.materials = new Map();
    }

    /**
     * Get or create a material by name.
     * @param {string} name - Material key
     * @param {string} theme - Active visual theme ('dark', 'light', 'blueprint')
     * @returns {THREE.Material}
     */
    get(name, theme = 'dark') {
        const key = `${name}_${theme}`;
        if (this.materials.has(key)) {
            return this.materials.get(key);
        }

        const material = this._createMaterial(name, theme);
        this.materials.set(key, material);
        return material;
    }

    _createMaterial(name, theme) {
        if (!window.THREE) {
            Logger.warn('[MaterialManager] THREE is not loaded yet.');
            return null;
        }

        const colorMap = {
            dark: {
                floor: 0x1e293b,
                wall: 0x64748b,
                grid: 0x334155,
                office: 0x0ea5e9,
                safety: 0xef4444,
                dock: 0x10b981
            },
            light: {
                floor: 0xf8fafc,
                wall: 0x94a3b8,
                grid: 0xe2e8f0,
                office: 0x0284c7,
                safety: 0xdc2626,
                dock: 0x059669
            },
            blueprint: {
                floor: 0x1e3a8a,
                wall: 0x60a5fa,
                grid: 0x2563eb,
                office: 0x93c5fd,
                safety: 0xfca5a5,
                dock: 0x6ee7b7
            }
        };

        const colors = colorMap[theme] || colorMap['dark'];

        switch (name) {
            case 'floor':
                return new THREE.MeshBasicMaterial({
                    color: colors.floor,
                    side: THREE.DoubleSide
                });
            case 'wall':
                return new THREE.MeshLambertMaterial({
                    color: colors.wall,
                    transparent: true,
                    opacity: 0.8
                });
            case 'office':
                return new THREE.MeshBasicMaterial({
                    color: colors.office,
                    transparent: true,
                    opacity: 0.3,
                    side: THREE.DoubleSide
                });
            case 'safety':
                return new THREE.MeshBasicMaterial({
                    color: colors.safety,
                    transparent: true,
                    opacity: 0.3,
                    side: THREE.DoubleSide
                });
            case 'dock':
                return new THREE.MeshBasicMaterial({
                    color: colors.dock,
                    transparent: true,
                    opacity: 0.3,
                    side: THREE.DoubleSide
                });
            case 'selection':
                return new THREE.MeshBasicMaterial({
                    color: 0xf59e0b,
                    wireframe: true
                });
            default:
                return new THREE.MeshBasicMaterial({
                    color: 0xcccccc
                });
        }
    }

    clear() {
        for (const mat of this.materials.values()) {
            if (mat && typeof mat.dispose === 'function') mat.dispose();
        }
        this.materials.clear();
    }
}

window.MaterialManager = new MaterialManagerClass();
