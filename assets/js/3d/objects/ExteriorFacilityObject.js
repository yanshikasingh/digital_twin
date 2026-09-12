/**
 * ExteriorFacilityObject.js
 * High-Fidelity Exterior Industrial Logistics Complex 3D Component.
 * Features DUAL-DOCK DOCK APRONS (Left & Right walls matching reference image composition),
 * painted white trailer parking space lines, top-left access road with employee car parking lot,
 * vibrant green grass lawns with a dense 3D tree line, outdoor LED lighting poles, and low-profile horizon warehouses.
 * NOTE: Zero tall monolith blocks are used.
 */
import { CarObject } from './CarObject.js';
import { TreeObject } from './TreeObject.js';

export class ExteriorFacilityObject {
    constructor(data = {}) {
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = 'ExteriorFacility';

        this.buildExteriorEnvironment();
    }

    buildExteriorEnvironment() {
        const yardLength = 150.0;
        const yardWidth = 120.0;

        // Materials - Realistic Architectural PBR Palette
        const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.15 }); // Dark Paved Asphalt
        const apronMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6, metalness: 0.25 });  // Concrete Dock Apron Slab
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.3 });   // Concrete Curbs & Sidewalks
        const horizonBldgMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7, metalness: 0.2 }); // Low-Profile Horizon Warehouses
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // White Lane Markings
        const cyanLineMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 }); // Cyan Trailer Stripe Lines
        const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xeab308 }); // Yellow Centerlines
        const grassMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, metalness: 0.05 }); // Vibrant Green Lawn
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
        const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.8 });
        const fenceMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8, wireframe: true });

        // 1. Paved Asphalt Yard & Road Ground
        const yardGeo = new THREE.PlaneGeometry(yardLength, yardWidth);
        const yardMesh = new THREE.Mesh(yardGeo, asphaltMat);
        yardMesh.rotation.x = -Math.PI / 2;
        yardMesh.position.set(0, -0.02, 0);
        yardMesh.receiveShadow = true;
        this.group.add(yardMesh);

        // Left Concrete Dock Apron Slab
        const leftApronGeo = new THREE.PlaneGeometry(16.0, 40.0);
        const leftApron = new THREE.Mesh(leftApronGeo, apronMat);
        leftApron.rotation.x = -Math.PI / 2;
        leftApron.position.set(-26.0, -0.01, 0);
        leftApron.receiveShadow = true;
        this.group.add(leftApron);

        // Right Concrete Dock Apron Slab
        const rightApronGeo = new THREE.PlaneGeometry(16.0, 40.0);
        const rightApron = new THREE.Mesh(rightApronGeo, apronMat);
        rightApron.rotation.x = -Math.PI / 2;
        rightApron.position.set(26.0, -0.01, 0);
        rightApron.receiveShadow = true;
        this.group.add(rightApron);

        // 2. Painted Trailer Parking Stripes (Left & Right Dock Aprons matching reference image)
        // Left Dock Trailer Bays
        for (let b = 0; b < 5; b++) {
            const zPos = -14.0 + b * 7.0;
            const bayLineGeo = new THREE.PlaneGeometry(16.0, 0.18);
            const bayLine = new THREE.Mesh(bayLineGeo, cyanLineMat);
            bayLine.rotation.x = -Math.PI / 2;
            bayLine.position.set(-26.0, 0.01, zPos);
            this.group.add(bayLine);
        }

        // Right Dock Trailer Bays
        for (let b = 0; b < 5; b++) {
            const zPos = -14.0 + b * 7.0;
            const bayLineGeo = new THREE.PlaneGeometry(16.0, 0.18);
            const bayLine = new THREE.Mesh(bayLineGeo, cyanLineMat);
            bayLine.rotation.x = -Math.PI / 2;
            bayLine.position.set(26.0, 0.01, zPos);
            this.group.add(bayLine);
        }

        // 3. Concrete Curbs & Sidewalk Paths
        const curbGeo1 = new THREE.BoxGeometry(0.4, 0.15, 45.0);
        const leftCurb = new THREE.Mesh(curbGeo1, curbMat);
        leftCurb.position.set(-36.0, 0.075, 10.0);
        this.group.add(leftCurb);

        const rightCurb = new THREE.Mesh(curbGeo1, curbMat);
        rightCurb.position.set(36.0, 0.075, 10.0);
        this.group.add(rightCurb);

        // 4. Employee Parking Bays Populated with Cars (Top Left matching reference image)
        const numCars = 6;
        const carColors = [0x2563eb, 0xd97706, 0x0f172a, 0xd1d5db, 0xef4444, 0x15803d];
        for (let c = 0; c < numCars; c++) {
            const xPos = -52.0 + c * 3.2;
            
            // Painted Parking Lines
            const lineGeo = new THREE.PlaneGeometry(0.15, 5.0);
            const pLine = new THREE.Mesh(lineGeo, lineMat);
            pLine.rotation.x = -Math.PI / 2;
            pLine.position.set(xPos, 0.01, -28.0);
            this.group.add(pLine);

            // Car Object
            if (c !== 2) {
                const car = new CarObject({
                    position: { x: xPos + 1.6, y: 0, z: -28.0 },
                    rotationY: Math.PI / 2,
                    color: carColors[c % carColors.length]
                });
                this.group.add(car.getGroup());
            }
        }

        // 5. Access Road Centerlines
        const roadLineGeo = new THREE.PlaneGeometry(yardLength - 20, 0.25);
        const roadLine = new THREE.Mesh(roadLineGeo, yellowLineMat);
        roadLine.rotation.x = -Math.PI / 2;
        roadLine.position.set(0, 0.01, 44.0);
        this.group.add(roadLine);

        // 6. Security Perimeter Chain-Link Fence
        const fenceGeo = new THREE.PlaneGeometry(yardLength - 10, 2.8);
        const fenceMesh = new THREE.Mesh(fenceGeo, fenceMat);
        fenceMesh.position.set(0, 1.4, -yardWidth / 2 + 5.0);
        this.group.add(fenceMesh);

        // 7. Vibrant Green Landscaping Lawns & Dense 3D Tree Line (Top Left matching reference image)
        const lawnGeo1 = new THREE.PlaneGeometry(50.0, 22.0);
        const lawn1 = new THREE.Mesh(lawnGeo1, grassMat);
        lawn1.rotation.x = -Math.PI / 2;
        lawn1.position.set(-45.0, 0.01, -45.0);
        this.group.add(lawn1);

        const treeCoords = [
            { x: -65.0, z: -50.0 },
            { x: -57.0, z: -50.0 },
            { x: -49.0, z: -50.0 },
            { x: -41.0, z: -50.0 },
            { x: -33.0, z: -50.0 },
            { x: -25.0, z: -50.0 },
            { x:  35.0, z: -50.0 },
            { x:  43.0, z: -50.0 },
            { x:  51.0, z: -50.0 }
        ];

        treeCoords.forEach(pos => {
            const tree = new TreeObject({ position: pos });
            this.group.add(tree.getGroup());
        });

        // 8. Outdoor High-Mast LED Light Towers
        const poleCoords = [
            { x: -40.0, z:  22.0 },
            { x:  40.0, z:  22.0 },
            { x: -40.0, z:  44.0 },
            { x:  40.0, z:  44.0 }
        ];

        poleCoords.forEach(pos => {
            const poleGroup = new THREE.Group();
            const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 9.5, 12);
            const pole = new THREE.Mesh(poleGeo, poleMat);
            pole.position.set(0, 4.75, 0);
            pole.castShadow = true;
            poleGroup.add(pole);

            const headGeo = new THREE.BoxGeometry(1.0, 0.18, 0.45);
            const head = new THREE.Mesh(headGeo, poleMat);
            head.position.set(0, 9.3, 0);
            poleGroup.add(head);

            const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), lampMat);
            lamp.position.set(0, 9.2, 0);
            poleGroup.add(lamp);

            poleGroup.position.set(pos.x, 0, pos.z);
            this.group.add(poleGroup);
        });

        // 9. Low-Profile Horizon Logistics Warehouses (Matching reference image top-left background)
        const horizonBldgs = [
            { x: -70.0, z: -60.0, w: 50.0, h: 3.5, d: 30.0 },
            { x:  70.0, z: -60.0, w: 50.0, h: 3.5, d: 30.0 }
        ];

        horizonBldgs.forEach(b => {
            const bldgGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
            const bldg = new THREE.Mesh(bldgGeo, horizonBldgMat);
            bldg.position.set(b.x, b.h / 2, b.z);
            bldg.castShadow = true;
            bldg.receiveShadow = true;
            this.group.add(bldg);
        });
    }

    getGroup() {
        return this.group;
    }
}
