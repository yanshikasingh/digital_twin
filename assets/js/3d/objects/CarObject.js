/**
 * CarObject.js
 * High-Fidelity Sedan/SUV Car 3D Model Component for Employee/Visitor Parking Bays.
 * Features realistic molded chassis body, windshield, side windows, wheels with rims,
 * headlights, tail lights, and side mirrors.
 */
export class CarObject {
    constructor(data = {}) {
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = 'Car';

        this.buildHighFidelityCar();
    }

    buildHighFidelityCar() {
        const bodyColor = this.data.color || 0x2563eb; // Metallic blue default
        const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.2, metalness: 0.85 });
        const roofMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.2, metalness: 0.85 });
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 });
        const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.7 });
        const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.8 });
        const taillightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 });

        const length = 4.2;
        const width = 1.8;
        const height = 1.4;

        // 1. Lower Body Chassis
        const lowerGeo = new THREE.BoxGeometry(length, 0.55, width);
        const lowerBody = new THREE.Mesh(lowerGeo, bodyMat);
        lowerBody.position.set(0, 0.45, 0);
        lowerBody.castShadow = true;
        lowerBody.receiveShadow = true;
        this.group.add(lowerBody);

        // 2. Cabin Cabin Glass & Roof
        const cabinGeo = new THREE.BoxGeometry(2.2, 0.6, width - 0.1);
        const cabin = new THREE.Mesh(cabinGeo, bodyMat);
        cabin.position.set(-0.2, 0.95, 0);
        cabin.castShadow = true;
        this.group.add(cabin);

        // Windshield Glass
        const windshieldGeo = new THREE.BoxGeometry(0.8, 0.55, width - 0.12);
        const windshield = new THREE.Mesh(windshieldGeo, glassMat);
        windshield.position.set(0.7, 0.95, 0);
        windshield.rotation.z = -0.3;
        this.group.add(windshield);

        // Rear Window Glass
        const rearWinGeo = new THREE.BoxGeometry(0.7, 0.55, width - 0.12);
        const rearWin = new THREE.Mesh(rearWinGeo, glassMat);
        rearWin.position.set(-1.1, 0.95, 0);
        rearWin.rotation.z = 0.3;
        this.group.add(rearWin);

        // 3. 4 Wheels with Rims
        const tireGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 20);
        const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.21, 16);

        const wheelCoords = [
            { x:  1.2, z:  0.85 },
            { x:  1.2, z: -0.85 },
            { x: -1.2, z:  0.85 },
            { x: -1.2, z: -0.85 }
        ];

        wheelCoords.forEach(c => {
            const wheelGroup = new THREE.Group();
            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.rotation.x = Math.PI / 2;
            tire.castShadow = true;
            wheelGroup.add(tire);

            const rim = new THREE.Mesh(rimGeo, rimMat);
            rim.rotation.x = Math.PI / 2;
            wheelGroup.add(rim);

            wheelGroup.position.set(c.x, 0.3, c.z);
            this.group.add(wheelGroup);
        });

        // 4. Headlights & Taillights
        const headGeo = new THREE.BoxGeometry(0.08, 0.18, 0.35);
        const leftHead = new THREE.Mesh(headGeo, headlightMat);
        leftHead.position.set(length / 2 + 0.01, 0.5,  0.65);
        this.group.add(leftHead);

        const rightHead = new THREE.Mesh(headGeo, headlightMat);
        rightHead.position.set(length / 2 + 0.01, 0.5, -0.65);
        this.group.add(rightHead);

        const tailGeo = new THREE.BoxGeometry(0.08, 0.18, 0.35);
        const leftTail = new THREE.Mesh(tailGeo, taillightMat);
        leftTail.position.set(-length / 2 - 0.01, 0.5,  0.65);
        this.group.add(leftTail);

        const rightTail = new THREE.Mesh(tailGeo, taillightMat);
        rightTail.position.set(-length / 2 - 0.01, 0.5, -0.65);
        this.group.add(rightTail);

        // Initial Position & Rotation
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y, pos.z);
        if (this.data.rotationY) {
            this.group.rotation.y = this.data.rotationY;
        }
    }

    getGroup() {
        return this.group;
    }
}
