/**
 * SearchManager.js
 * Handles real-time global asset search and camera auto-focus.
 */
export class SearchManager {
    constructor(searchInputId, warehouseScene, cameraController, selectionManager) {
        this.input = document.getElementById(searchInputId);
        this.scene = warehouseScene;
        this.cameraController = cameraController;
        this.selectionManager = selectionManager;

        this.initEvents();
    }

    initEvents() {
        if (!this.input) return;

        this.input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.performSearch(this.input.value.trim());
            }
        });
    }

    performSearch(query) {
        if (!query) return;

        const lower = query.toLowerCase();
        const allObjects = this.scene.getAllObjects();

        const match = allObjects.find(obj => {
            const name = (obj.data && obj.data.name) ? obj.data.name.toLowerCase() : '';
            const zone = (obj.data && obj.data.zone) ? obj.data.zone.toLowerCase() : '';
            const isDirectMatch = name.includes(lower) || zone.includes(lower) || `rack_${obj.id}`.includes(lower);
            if (isDirectMatch) return true;

            // Search within stored products
            if (obj.data && Array.isArray(obj.data.products)) {
                return obj.data.products.some(p => {
                    const pName = (p.name || '').toLowerCase();
                    const pUse = (p.commonUse || '').toLowerCase();
                    const pSku = (p.sku || '').toLowerCase();
                    const pCat = (p.category || '').toLowerCase();
                    return pName.includes(lower) || pUse.includes(lower) || pSku.includes(lower) || pCat.includes(lower);
                });
            }
            return false;
        });

        if (match) {
            const worldPos = new THREE.Vector3();
            match.getGroup().getWorldPosition(worldPos);

            // Animate Camera Focus & Select Object
            if (this.cameraController) {
                this.cameraController.focusOn(worldPos);
            }
            if (this.selectionManager) {
                this.selectionManager.selectObject(match);
            }
            if (window.UIToast) {
                const foundProduct = match.data?.products?.find(p => 
                    p.name.toLowerCase().includes(lower) || (p.commonUse && p.commonUse.toLowerCase().includes(lower))
                );
                if (foundProduct) {
                    window.UIToast.showSuccess(`Found "${foundProduct.name}" (${foundProduct.commonUse}) in ${match.data.name}`);
                }
            }
        } else if (window.UIToast) {
            window.UIToast.showWarning(`No racks found matching "${query}"`);
        }
    }
}
