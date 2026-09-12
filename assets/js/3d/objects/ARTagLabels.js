/**
 * ARTagLabels.js
 * 3D Cyan Floating Zone Labels & Glowing AR Path Ribbons Component.
 * Renders high-tech digital twin zone badges (RECEIVING, HIGH-BAY STORAGE, PICKING AREA, DISPATCH, PACKING, CONTROL CENTER)
 * and glowing cyan AGV path ribbons matching the reference image.
 */
export class ARTagLabels {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'ARTagLabels';

        this.buildARTagsAndPaths();
    }

    buildARTagsAndPaths() {
        const cyanMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
        const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 });
        const pathLineMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.75 });

        // 1. Zone Tag Specifications
        const tags = [
            { text: 'RECEIVING (DOORS 1-12)', pos: { x: -11.0, y: 5.5, z:  8.0 }, w: 3.8, h: 0.9 },
            { text: 'HIGH-BAY STORAGE (Zone B)', pos: { x:  -4.5, y: 6.2, z: -3.0 }, w: 4.2, h: 0.9 },
            { text: 'PICKING AREA (Row 02)', pos: { x:   2.0, y: 5.8, z: -1.0 }, w: 3.8, h: 0.9 },
            { text: 'DISPATCH (BAYS 13-16)', pos: { x:   8.5, y: 6.5, z: -4.0 }, w: 3.8, h: 0.9 },
            { text: 'PACKING STATION 4', pos: { x:  11.5, y: 5.2, z:  4.0 }, w: 3.2, h: 0.8 },
            { text: 'CONTROL CENTER', pos: { x:  13.0, y: 5.2, z: -8.0 }, w: 3.2, h: 0.8 }
        ];

        tags.forEach(t => {
            const tagGroup = new THREE.Group();

            // Tag Panel Box Frame
            const frameGeo = new THREE.BoxGeometry(t.w, t.h, 0.06);
            const frame = new THREE.Mesh(frameGeo, cyanMat);
            tagGroup.add(frame);

            // Inner Glow Face
            const innerGeo = new THREE.BoxGeometry(t.w - 0.1, t.h - 0.1, 0.08);
            const inner = new THREE.Mesh(innerGeo, cyanGlowMat);
            tagGroup.add(inner);

            // Vertical Anchor Pole down to ground
            const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, t.pos.y - 0.5, 8);
            const pole = new THREE.Mesh(poleGeo, cyanGlowMat);
            pole.position.set(0, -(t.pos.y - 0.5) / 2, 0);
            tagGroup.add(pole);

            tagGroup.position.set(t.pos.x, t.pos.y, t.pos.z);
            tagGroup.rotation.y = -Math.PI / 6; // Facing camera angle
            this.group.add(tagGroup);
        });

        // 2. Cyan Glowing AGV Path Ribbon Lines on Floor
        const pathPoints = [
            new THREE.Vector3(-11.0, 0.03, 7.0),
            new THREE.Vector3(-7.8,  0.03, 1.0),
            new THREE.Vector3(-7.8,  0.03, -4.2),
            new THREE.Vector3(-1.2,  0.03, 0.2),
            new THREE.Vector3( 5.2,  0.03, -4.2),
            new THREE.Vector3( 10.0, 0.03, 1.0),
            new THREE.Vector3( 13.5, 0.03, 3.5)
        ];

        for (let i = 0; i < pathPoints.length - 1; i++) {
            const p1 = pathPoints[i];
            const p2 = pathPoints[i + 1];
            const dist = p1.distanceTo(p2);
            const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

            const ribbonGeo = new THREE.PlaneGeometry(0.35, dist);
            const ribbon = new THREE.Mesh(ribbonGeo, pathLineMat);
            ribbon.rotation.x = -Math.PI / 2;
            ribbon.rotation.z = -angle;
            ribbon.position.set((p1.x + p2.x) / 2, 0.03, (p1.z + p2.z) / 2);
            this.group.add(ribbon);
        }

        this.scene.add(this.group);
    }

    getGroup() {
        return this.group;
    }
}
