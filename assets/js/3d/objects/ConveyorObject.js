/**
 * ConveyorObject.js
 * High-Fidelity Roller Conveyor 3D Asset Model.
 * Features realistic side frame channels, cylindrical roller bed, support legs,
 * motor box, and carton animation capability.
 */
export class ConveyorObject {
    constructor(id, data = {}) {
        this.id = id;
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = `Conveyor_${id}`;
        this.isHighlighted = false;

        this.buildHighFidelityConveyor();
    }

    buildHighFidelityConveyor() {
        const length = this.data.length || 8.0;
        const width = this.data.width || 1.0;
        const height = this.data.height || 0.8;

        const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
        const rollerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
        const motorMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.5 });
        const cartonMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8, metalness: 0.1 });

        // 1. Side Frame Channels (Left & Right)
        const frameGeo = new THREE.BoxGeometry(length, 0.18, 0.08);
        const leftFrame = new THREE.Mesh(frameGeo, frameMat);
        leftFrame.position.set(0, height,  width / 2);
        leftFrame.castShadow = true;
        this.group.add(leftFrame);

        const rightFrame = new THREE.Mesh(frameGeo, frameMat);
        rightFrame.position.set(0, height, -width / 2);
        rightFrame.castShadow = true;
        this.group.add(rightFrame);

        // 2. Roller Bed (Cylindrical Rollers spaced along length)
        const rollerCount = Math.floor(length / 0.25);
        const rollerGeo = new THREE.CylinderGeometry(0.04, 0.04, width - 0.1, 12);

        for (let r = 0; r < rollerCount; r++) {
            const xPos = -length / 2 + (r + 0.5) * 0.25;
            const roller = new THREE.Mesh(rollerGeo, rollerMat);
            roller.rotation.x = Math.PI / 2;
            roller.position.set(xPos, height, 0);
            roller.castShadow = true;
            this.group.add(roller);
        }

        // 3. Leg Supports
        const numLegPairs = 3;
        const legGeo = new THREE.BoxGeometry(0.08, height, 0.08);

        for (let l = 0; l < numLegPairs; l++) {
            const xPos = -length / 2 + (l / (numLegPairs - 1)) * length;
            const leftLeg = new THREE.Mesh(legGeo, frameMat);
            leftLeg.position.set(xPos, height / 2,  width / 2);
            this.group.add(leftLeg);

            const rightLeg = new THREE.Mesh(legGeo, frameMat);
            rightLeg.position.set(xPos, height / 2, -width / 2);
            this.group.add(rightLeg);
        }

        // 4. Motor Drive Box
        const motorGeo = new THREE.BoxGeometry(0.5, 0.4, 0.4);
        const motor = new THREE.Mesh(motorGeo, motorMat);
        motor.position.set(length / 2 - 0.4, height - 0.25, width / 2 + 0.2);
        this.group.add(motor);

        // 5. Moving Cartons on Conveyor
        for (let c = 0; c < 2; c++) {
            const boxGeo = new THREE.BoxGeometry(0.5, 0.4, 0.5);
            const carton = new THREE.Mesh(boxGeo, cartonMat);
            carton.position.set(-length / 3 + c * 2.5, height + 0.24, 0);
            carton.castShadow = true;
            this.group.add(carton);
        }

        // Bounding Selection Box
        const boxGeo = new THREE.BoxGeometry(length + 0.2, height + 0.6, width + 0.6);
        const boxMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: true, visible: false });
        this.selectionBox = new THREE.Mesh(boxGeo, boxMat);
        this.selectionBox.position.set(0, height / 2, 0);
        this.group.add(this.selectionBox);

        // Position Group
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y, pos.z);
        if (this.data.rotationY) {
            this.group.rotation.y = this.data.rotationY;
        }
        this.group.userData = { id: this.id, type: 'conveyor', instance: this };
    }

    setHighlight(highlighted) {
        this.isHighlighted = highlighted;
        if (this.selectionBox) {
            this.selectionBox.material.visible = highlighted;
        }
    }

    getGroup() {
        return this.group;
    }
}
