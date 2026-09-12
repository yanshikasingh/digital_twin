/**
 * VehicleObject.js
 * High-Fidelity Industrial Forklift 3D Asset Model.
 * Features recognizable industrial yellow chassis body, black mast channels,
 * hydraulic lift cylinders, steel forks, 4 treaded wheels, operator seat,
 * steering wheel, overhead safety guard cage, and roof amber beacon light.
 */
export class VehicleObject {
    constructor(id, data = {}) {
        this.id = id;
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = `Vehicle_${id}`;
        this.isHighlighted = false;

        this.buildHighFidelityForklift();
    }

    buildHighFidelityForklift() {
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.65 }); // Industrial Yellow/Orange
        const darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.8 }); // Black Chassis/Cage Frame
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.9, metalness: 0.1 });    // Rubber Tires
        const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });    // Metal Rims
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.9 });  // Hydraulic Cylinders & Mast
        const forkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.95 });   // Hardened Steel Forks
        const beaconMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 });

        // 1. Chassis Body (Engine Housing + Counterweight Block)
        const mainChassisGeo = new THREE.BoxGeometry(1.8, 0.75, 1.25);
        const chassis = new THREE.Mesh(mainChassisGeo, bodyMat);
        chassis.position.set(0, 0.55, 0);
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        this.group.add(chassis);

        // Rear Curved Counterweight Block
        const weightGeo = new THREE.BoxGeometry(0.6, 0.7, 1.2);
        const weight = new THREE.Mesh(weightGeo, bodyMat);
        weight.position.set(-0.85, 0.57, 0);
        weight.castShadow = true;
        this.group.add(weight);

        // 2. 4 Treaded Rubber Wheels with Steel Rims
        const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 24);
        const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.25, 16);

        const wheelCoords = [
            { x:  0.6, z:  0.62 },
            { x:  0.6, z: -0.62 },
            { x: -0.6, z:  0.62 },
            { x: -0.6, z: -0.62 }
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

            wheelGroup.position.set(c.x, 0.32, c.z);
            this.group.add(wheelGroup);
        });

        // 3. Operator Compartment (Seat, Steering Column, Pedals)
        const seatGeo = new THREE.BoxGeometry(0.45, 0.45, 0.48);
        const seat = new THREE.Mesh(seatGeo, darkFrameMat);
        seat.position.set(-0.18, 1.0, 0);
        seat.castShadow = true;
        this.group.add(seat);

        // Steering Column & Wheel
        const columnGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8);
        const column = new THREE.Mesh(columnGeo, darkFrameMat);
        column.position.set(0.28, 1.1, 0);
        column.rotation.z = -0.3;
        this.group.add(column);

        const wheelRingGeo = new THREE.TorusGeometry(0.13, 0.02, 8, 16);
        const steeringWheel = new THREE.Mesh(wheelRingGeo, darkFrameMat);
        steeringWheel.position.set(0.2, 1.3, 0);
        steeringWheel.rotation.x = Math.PI / 2 + 0.3;
        this.group.add(steeringWheel);

        // 4. Overhead Protective Cage (Safety Frame Guard)
        const guardPostGeo = new THREE.BoxGeometry(0.06, 1.45, 0.06);
        const guardCorners = [
            { x:  0.35, z:  0.55 },
            { x:  0.35, z: -0.55 },
            { x: -0.58, z:  0.55 },
            { x: -0.58, z: -0.55 }
        ];
        guardCorners.forEach(corner => {
            const post = new THREE.Mesh(guardPostGeo, darkFrameMat);
            post.position.set(corner.x, 1.6, corner.z);
            post.castShadow = true;
            this.group.add(post);
        });

        // Roof Roof Grate Bars
        const roofGeo = new THREE.BoxGeometry(0.98, 0.05, 1.15);
        const roof = new THREE.Mesh(roofGeo, darkFrameMat);
        roof.position.set(-0.12, 2.3, 0);
        roof.castShadow = true;
        this.group.add(roof);

        // Amber Warning Beacon Light on Roof
        const beaconGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12);
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(-0.55, 2.39, 0);
        this.group.add(beacon);

        // 5. Front Vertical Mast & Hydraulic Lift Assembly
        const mastChannelGeo = new THREE.BoxGeometry(0.09, 2.6, 0.9);
        const mast = new THREE.Mesh(mastChannelGeo, darkFrameMat);
        mast.position.set(1.0, 1.45, 0);
        mast.castShadow = true;
        this.group.add(mast);

        // Hydraulic Cylinder Tubes
        const cylGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.8, 12);
        const leftCyl = new THREE.Mesh(cylGeo, steelMat);
        leftCyl.position.set(0.95, 1.0,  0.32);
        this.group.add(leftCyl);

        const rightCyl = new THREE.Mesh(cylGeo, steelMat);
        rightCyl.position.set(0.95, 1.0, -0.32);
        this.group.add(rightCyl);

        // Carriage & Steel Tine Forks
        const forkCarrierGeo = new THREE.BoxGeometry(0.14, 0.55, 0.8);
        const carrier = new THREE.Mesh(forkCarrierGeo, forkMat);
        carrier.position.set(1.08, 0.5, 0);
        this.group.add(carrier);

        const forkGeo = new THREE.BoxGeometry(1.2, 0.045, 0.15);
        const leftFork = new THREE.Mesh(forkGeo, forkMat);
        leftFork.position.set(1.65, 0.24,  0.28);
        leftFork.castShadow = true;
        this.group.add(leftFork);

        const rightFork = new THREE.Mesh(forkGeo, forkMat);
        rightFork.position.set(1.65, 0.24, -0.28);
        rightFork.castShadow = true;
        this.group.add(rightFork);

        // 6. Glowing Blue Selection Box
        const boxGeo = new THREE.BoxGeometry(2.8, 2.6, 1.5);
        const boxMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: true, visible: false });
        this.selectionBox = new THREE.Mesh(boxGeo, boxMat);
        this.selectionBox.position.set(0.4, 1.3, 0);
        this.group.add(this.selectionBox);

        // Position Group
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y, pos.z);
        if (this.data.rotationY) {
            this.group.rotation.y = this.data.rotationY;
        }
        this.group.userData = { id: this.id, type: 'vehicle', instance: this };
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
