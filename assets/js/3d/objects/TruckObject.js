/**
 * TruckObject.js
 * High-Fidelity Delivery Truck 3D Asset Model.
 * Features realistic cabin, windshield, side windows, side mirrors, front grille,
 * bumper, headlights, chassis frame, dual wheels with metal rims, cargo trailer box,
 * and rear roll doors positioned at loading docks.
 */
export class TruckObject {
    constructor(id, data = {}) {
        this.id = id;
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = `Truck_${id}`;
        this.isHighlighted = false;

        this.buildHighFidelityTruck();
    }

    buildHighFidelityTruck() {
        const cabMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25, metalness: 0.85 });  // Blue metallic cab
        const trailerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.25 });// Off-white trailer box
        const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.7 });// Dark Steel Chassis Frame
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 });   // Rubber Tires
        const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });   // Metal Rims
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.65 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });// Chrome Grille/Mirrors
        const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.8 });

        const trailerLength = 7.5;
        const trailerWidth = 2.6;
        const trailerHeight = 3.3;

        // 1. Steel Chassis Underframe
        const chassisGeo = new THREE.BoxGeometry(trailerLength + 2.5, 0.25, 1.4);
        const chassis = new THREE.Mesh(chassisGeo, chassisMat);
        chassis.position.set(-1.0, 0.6, 0);
        chassis.castShadow = true;
        this.group.add(chassis);

        // 2. Cargo Trailer Box with Panel Ribs & Rear Roll Door
        const trailerGeo = new THREE.BoxGeometry(trailerLength, trailerHeight, trailerWidth);
        const trailer = new THREE.Mesh(trailerGeo, trailerMat);
        trailer.position.set(0, trailerHeight / 2 + 0.7, 0);
        trailer.castShadow = true;
        trailer.receiveShadow = true;
        this.group.add(trailer);

        // Rear Roll Door Frame
        const rearDoorGeo = new THREE.BoxGeometry(0.08, trailerHeight - 0.2, trailerWidth - 0.2);
        const rearDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
        const rearDoor = new THREE.Mesh(rearDoorGeo, rearDoorMat);
        rearDoor.position.set(trailerLength / 2 + 0.04, trailerHeight / 2 + 0.7, 0);
        this.group.add(rearDoor);

        // 3. Driver Cabin Assembly (Front Nose, Windshield, Side Windows, Mirrors, Bumper)
        const cabGeo = new THREE.BoxGeometry(2.3, 2.5, 2.5);
        const cab = new THREE.Mesh(cabGeo, cabMat);
        cab.position.set(-trailerLength / 2 - 1.15, 2.5 / 2 + 0.5, 0);
        cab.castShadow = true;
        this.group.add(cab);

        // Front Windshield Glass
        const windshieldGeo = new THREE.BoxGeometry(0.08, 1.1, 2.2);
        const windshield = new THREE.Mesh(windshieldGeo, glassMat);
        windshield.position.set(-trailerLength / 2 - 2.31, 2.1, 0);
        this.group.add(windshield);

        // Side Door Windows
        const sideWinGeo = new THREE.BoxGeometry(1.0, 0.7, 0.06);
        const leftWin = new THREE.Mesh(sideWinGeo, glassMat);
        leftWin.position.set(-trailerLength / 2 - 1.2, 2.1,  1.26);
        this.group.add(leftWin);

        const rightWin = new THREE.Mesh(sideWinGeo, glassMat);
        rightWin.position.set(-trailerLength / 2 - 1.2, 2.1, -1.26);
        this.group.add(rightWin);

        // Chrome Front Grille & Headlights
        const grilleGeo = new THREE.BoxGeometry(0.06, 0.8, 1.8);
        const grille = new THREE.Mesh(grilleGeo, chromeMat);
        grille.position.set(-trailerLength / 2 - 2.31, 1.0, 0);
        this.group.add(grille);

        const headlightGeo = new THREE.BoxGeometry(0.06, 0.25, 0.35);
        const leftHead = new THREE.Mesh(headlightGeo, headlightMat);
        leftHead.position.set(-trailerLength / 2 - 2.31, 0.9,  1.0);
        this.group.add(leftHead);

        const rightHead = new THREE.Mesh(headlightGeo, headlightMat);
        rightHead.position.set(-trailerLength / 2 - 2.31, 0.9, -1.0);
        this.group.add(rightHead);

        // Side Rearview Mirrors
        const mirrorGeo = new THREE.BoxGeometry(0.2, 0.35, 0.08);
        const leftMirror = new THREE.Mesh(mirrorGeo, chromeMat);
        leftMirror.position.set(-trailerLength / 2 - 2.0, 2.1,  1.38);
        this.group.add(leftMirror);

        const rightMirror = new THREE.Mesh(mirrorGeo, chromeMat);
        rightMirror.position.set(-trailerLength / 2 - 2.0, 2.1, -1.38);
        this.group.add(rightMirror);

        // Front Steel Bumper
        const bumperGeo = new THREE.BoxGeometry(0.25, 0.4, 2.6);
        const bumper = new THREE.Mesh(bumperGeo, chassisMat);
        bumper.position.set(-trailerLength / 2 - 2.35, 0.5, 0);
        bumper.castShadow = true;
        this.group.add(bumper);

        // 4. 6 Rubber Wheels with Metal Rims
        const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.35, 24);
        const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.36, 16);
        const wheelXOffsets = [-trailerLength / 2 - 1.2, 1.8, 2.9];

        wheelXOffsets.forEach(x => {
            const leftGroup = new THREE.Group();
            const leftTire = new THREE.Mesh(tireGeo, tireMat);
            leftTire.rotation.x = Math.PI / 2;
            leftTire.castShadow = true;
            leftGroup.add(leftTire);

            const leftRim = new THREE.Mesh(rimGeo, rimMat);
            leftRim.rotation.x = Math.PI / 2;
            leftGroup.add(leftRim);

            leftGroup.position.set(x, 0.46,  1.25);
            this.group.add(leftGroup);

            const rightGroup = new THREE.Group();
            const rightTire = new THREE.Mesh(tireGeo, tireMat);
            rightTire.rotation.x = Math.PI / 2;
            rightTire.castShadow = true;
            rightGroup.add(rightTire);

            const rightRim = new THREE.Mesh(rimGeo, rimMat);
            rightRim.rotation.x = Math.PI / 2;
            rightGroup.add(rightRim);

            rightGroup.position.set(x, 0.46, -1.25);
            this.group.add(rightGroup);
        });

        // 5. Glowing Blue Bounding Selection Box
        const boxGeo = new THREE.BoxGeometry(10.2, 4.3, 3.2);
        const boxMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: true, visible: false });
        this.selectionBox = new THREE.Mesh(boxGeo, boxMat);
        this.selectionBox.position.set(-0.8, 2.1, 0);
        this.group.add(this.selectionBox);

        // Position Group
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y, pos.z);
        if (this.data.rotationY) {
            this.group.rotation.y = this.data.rotationY;
        }
        this.group.userData = { id: this.id, type: 'truck', instance: this };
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
