/**
 * TreeObject.js
 * Realistic 3D Tree Model Component for Industrial Facility Landscaping Islands.
 * Features brown trunk bark and multi-tiered green foliage canopy layers.
 */
export class TreeObject {
    constructor(data = {}) {
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = 'Tree';

        this.buildHighFidelityTree();
    }

    buildHighFidelityTree() {
        const height = this.data.height || (4.5 + Math.random() * 1.5);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, metalness: 0.1 }); // Brown Trunk Bark
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8, metalness: 0.05 });// Rich Green Foliage

        // 1. Trunk
        const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, height * 0.4, 12);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(0, (height * 0.4) / 2, 0);
        trunk.castShadow = true;
        this.group.add(trunk);

        // 2. Multi-Layer Foliage Canopy
        const numLayers = 3;
        for (let i = 0; i < numLayers; i++) {
            const layerR = (0.9 + i * 0.3) * (height / 5);
            const layerH = height * 0.35;
            const foliageGeo = new THREE.ConeGeometry(layerR, layerH, 12);
            const foliage = new THREE.Mesh(foliageGeo, foliageMat);
            foliage.position.set(0, height * 0.35 + i * (height * 0.22), 0);
            foliage.castShadow = true;
            this.group.add(foliage);
        }

        // Position Group
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y, pos.z);
    }

    getGroup() {
        return this.group;
    }
}
