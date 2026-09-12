/**
 * WarehouseObject.js
 * High-Fidelity Architectural Warehouse Structure 3D Component.
 * Features DUAL LOADING DOCKS (along both Left and Right exterior perimeter walls matching reference image),
 * sectional dock doors, steel dock leveller plates, rubber dock bumpers, light concrete floor,
 * safety yellow lines, packing tables, and human worker figures.
 * Supports DYNAMIC AREA EXTENSION in Edit Mode: real-time geometry recalculation,
 * dynamic boundary updates, and visual extent guide lines.
 */
export class WarehouseObject {
    constructor(data = {}) {
        this.data = data;
        this.group = new THREE.Group();
        this.group.name = 'WarehouseArchitecture';
        this.group.userData = { instance: this, type: 'warehouse_structure' };

        this.length = parseFloat(data.length) || 38.0;
        this.width = parseFloat(data.width) || 28.0;
        this.height = parseFloat(data.height) || 8.5;
        this.isEditMode = false;
        this.currentTheme = 'WH-GEN-01';

        // Reusable dynamic materials
        this.floorMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.6, metalness: 0.2 }); // Concrete
        this.wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.45 }); // Slate Cladding
        this.innerWallMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.7, metalness: 0.1 });
        this.dockDoorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
        this.levellerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.85 });
        this.columnMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.75 });
        this.lineMat = new THREE.MeshBasicMaterial({ color: 0xeab308 }); // Safety Yellow

        // Edit Mode Extent Outline Material
        this.extentLineMat = new THREE.LineBasicMaterial({ color: 0x0284c7, linewidth: 2 });
        this.extentCornerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, roughness: 0.3, metalness: 0.8 });

        this.structuralGroup = new THREE.Group();
        this.structuralGroup.name = 'Warehouse_Shell_Group';
        this.group.add(this.structuralGroup);

        this.extentHelperGroup = new THREE.Group();
        this.extentHelperGroup.name = 'Warehouse_Extent_Helpers';
        this.extentHelperGroup.visible = false;
        this.group.add(this.extentHelperGroup);

        this.ambientStagingGroup = new THREE.Group();
        this.ambientStagingGroup.name = 'Warehouse_Ambient_Staging';
        this.group.add(this.ambientStagingGroup);

        this.buildHighFidelityStructure();
        this.buildAmbientStaging();
        this.buildExtentHelpers();
    }

    /**
     * Updates warehouse area dimensions dynamically (e.g. extending width or length in Edit Mode).
     */
    setDimensions(length, width, height = null) {
        if (typeof length === 'number' && length > 5) this.length = length;
        if (typeof width === 'number' && width > 5) this.width = width;
        if (typeof height === 'number' && height > 2) this.height = height;

        this.data.length = this.length;
        this.data.width = this.width;
        this.data.height = this.height;

        this.buildHighFidelityStructure();
        this.buildExtentHelpers();
        this.setWarehouseTheme(this.currentTheme);
    }

    /**
     * Sets Edit Mode state: reveals interactive extent boundaries and guide corner pillars.
     */
    setEditMode(enabled) {
        this.isEditMode = !!enabled;
        if (this.extentHelperGroup) {
            this.extentHelperGroup.visible = this.isEditMode;
        }
    }

    buildHighFidelityStructure() {
        const length = this.length;
        const width = this.width;
        const height = this.height;

        // Clear existing structural meshes
        while (this.structuralGroup.children.length > 0) {
            const child = this.structuralGroup.children[0];
            if (child.geometry) child.geometry.dispose();
            this.structuralGroup.remove(child);
        }

        // 1. Floor Slab (User can click on floor in edit mode to open Area Extent Editor)
        const floorGeo = new THREE.PlaneGeometry(length, width);
        this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
        this.floorMesh.rotation.x = -Math.PI / 2;
        this.floorMesh.receiveShadow = true;
        this.floorMesh.userData = { instance: this, type: 'warehouse_floor' };
        this.structuralGroup.add(this.floorMesh);

        // Painted Yellow Safety Boundary Lines
        const lineGeo1 = new THREE.PlaneGeometry(Math.max(10, length - 4), 0.2);
        const aisleLine1 = new THREE.Mesh(lineGeo1, this.lineMat);
        aisleLine1.rotation.x = -Math.PI / 2;
        aisleLine1.position.set(0, 0.01, -width / 4);
        this.structuralGroup.add(aisleLine1);

        const aisleLine2 = new THREE.Mesh(lineGeo1, this.lineMat);
        aisleLine2.rotation.x = -Math.PI / 2;
        aisleLine2.position.set(0, 0.01, width / 4);
        this.structuralGroup.add(aisleLine2);

        // Perimeter Boundary Line
        const periGeo = new THREE.PlaneGeometry(length - 0.6, width - 0.6);
        const periEdges = new THREE.EdgesGeometry(periGeo);
        const periLine = new THREE.LineSegments(periEdges, this.lineMat);
        periLine.rotation.x = -Math.PI / 2;
        periLine.position.set(0, 0.012, 0);
        this.structuralGroup.add(periLine);

        // 2. Exterior & Interior Walls
        this.walls = [];

        // Back Wall
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(length, height, 0.3), this.wallMat);
        backWall.position.set(0, height / 2, -width / 2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.structuralGroup.add(backWall);
        this.walls.push(backWall);

        // Right Loading Dock Wall
        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, height, width), this.innerWallMat);
        rightWall.position.set(length / 2, height / 2, 0);
        rightWall.castShadow = true;
        rightWall.receiveShadow = true;
        this.structuralGroup.add(rightWall);
        this.walls.push(rightWall);

        // Front Wall
        const frontWall = new THREE.Mesh(new THREE.BoxGeometry(length, height, 0.3), this.wallMat);
        frontWall.position.set(0, height / 2, width / 2);
        frontWall.castShadow = true;
        frontWall.receiveShadow = true;
        this.structuralGroup.add(frontWall);
        this.walls.push(frontWall);

        // Left Loading Dock Wall
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, height, width), this.innerWallMat);
        leftWall.position.set(-length / 2, height / 2, 0);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.structuralGroup.add(leftWall);
        this.walls.push(leftWall);

        // 3. DUAL DOCK DOORS (Left Wall + Right Wall)
        this.dockDoorMeshes = [];

        // Left Loading Dock Doors (3 Dock Bays scaled to width)
        for (let d = 1; d <= 3; d++) {
            const zPos = -width / 2 + d * (width / 4);

            const door = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 3.6), this.dockDoorMat);
            door.position.set(-length / 2, 4.2 / 2, zPos);
            door.castShadow = true;
            this.structuralGroup.add(door);
            this.dockDoorMeshes.push(door);

            const leveller = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 2.4), this.levellerMat);
            leveller.position.set(-length / 2 + 0.9, 0.03, zPos);
            this.structuralGroup.add(leveller);

            const bumperGeo = new THREE.BoxGeometry(0.25, 0.9, 0.35);
            const leftBumper = new THREE.Mesh(bumperGeo, this.dockDoorMat);
            leftBumper.position.set(-length / 2 - 0.22, 0.45, zPos - 2.0);
            this.structuralGroup.add(leftBumper);

            const rightBumper = new THREE.Mesh(bumperGeo, this.dockDoorMat);
            rightBumper.position.set(-length / 2 - 0.22, 0.45, zPos + 2.0);
            this.structuralGroup.add(rightBumper);
        }

        // Right Loading Dock Doors (3 Dock Bays scaled to width)
        for (let d = 1; d <= 3; d++) {
            const zPos = -width / 2 + d * (width / 4);

            const door = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 3.6), this.dockDoorMat);
            door.position.set(length / 2, 4.2 / 2, zPos);
            door.castShadow = true;
            this.structuralGroup.add(door);
            this.dockDoorMeshes.push(door);

            const leveller = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 2.4), this.levellerMat);
            leveller.position.set(length / 2 - 0.9, 0.03, zPos);
            this.structuralGroup.add(leveller);

            const bumperGeo = new THREE.BoxGeometry(0.25, 0.9, 0.35);
            const leftBumper = new THREE.Mesh(bumperGeo, this.dockDoorMat);
            leftBumper.position.set(length / 2 + 0.22, 0.45, zPos - 2.0);
            this.structuralGroup.add(leftBumper);

            const rightBumper = new THREE.Mesh(bumperGeo, this.dockDoorMat);
            rightBumper.position.set(length / 2 + 0.22, 0.45, zPos + 2.0);
            this.structuralGroup.add(rightBumper);
        }

        // 4. Structural Wall Column Posts
        const numColumns = Math.max(4, Math.floor(length / 8.5));
        const spacing = (length - 12) / Math.max(1, numColumns - 1);
        for (let c = 0; c < numColumns; c++) {
            const xPos = -length / 2 + 6 + (c * spacing);
            const column = new THREE.Mesh(new THREE.BoxGeometry(0.35, height, 0.35), this.columnMat);
            column.position.set(xPos, height / 2, -width / 2 + 0.2);
            column.castShadow = true;
            this.structuralGroup.add(column);
        }
    }

    buildExtentHelpers() {
        if (!this.extentHelperGroup) return;

        while (this.extentHelperGroup.children.length > 0) {
            const child = this.extentHelperGroup.children[0];
            if (child.geometry) child.geometry.dispose();
            this.extentHelperGroup.remove(child);
        }

        const length = this.length;
        const width = this.width;
        const height = this.height;

        // Visual bounding box outline in Edit Mode
        const bboxGeo = new THREE.BoxGeometry(length + 0.4, height + 0.2, width + 0.4);
        const bboxEdges = new THREE.EdgesGeometry(bboxGeo);
        const bboxLines = new THREE.LineSegments(bboxEdges, this.extentLineMat);
        bboxLines.position.set(0, height / 2, 0);
        this.extentHelperGroup.add(bboxLines);

        // 4 Glowing Corner Extent Grip Markers
        const cornerPillars = [
            { x: -length / 2, z: -width / 2 },
            { x:  length / 2, z: -width / 2 },
            { x: -length / 2, z:  width / 2 },
            { x:  length / 2, z:  width / 2 }
        ];

        cornerPillars.forEach(cp => {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 16), this.extentCornerMat);
            pillar.position.set(cp.x, 0.6, cp.z);
            this.extentHelperGroup.add(pillar);

            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), this.extentCornerMat);
            beacon.position.set(cp.x, height, cp.z);
            this.extentHelperGroup.add(beacon);
        });

        this.extentHelperGroup.visible = this.isEditMode;
    }

    buildAmbientStaging() {
        while (this.ambientStagingGroup.children.length > 0) {
            const child = this.ambientStagingGroup.children[0];
            this.ambientStagingGroup.remove(child);
        }

        const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85, metalness: 0.05 });
        const cartonMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, metalness: 0.1 });

        this.addPackingStation(-11, 0, 6.5, this.ambientStagingGroup);
        this.addFloorStagingPallet(-13, 0, 5, woodMat, cartonMat, this.ambientStagingGroup);
        this.addFloorStagingPallet(-13, 0, 7, woodMat, cartonMat, this.ambientStagingGroup);
        this.addFloorStagingPallet( 11, 0, -4, woodMat, cartonMat, this.ambientStagingGroup);
        this.addFloorStagingPallet( 11, 0,  4, woodMat, cartonMat, this.ambientStagingGroup);

        this.addWorkerFigure(-10.5, 0, 6.7, this.ambientStagingGroup);
        this.addWorkerFigure(  9.0, 0, 3.0, this.ambientStagingGroup);
        this.addWorkerFigure( -4.0, 0, 9.5, this.ambientStagingGroup);
    }

    /**
     * Updates warehouse building architecture dynamically when switching warehouse types.
     */
    setWarehouseTheme(warehouseCode) {
        this.currentTheme = warehouseCode || 'WH-GEN-01';
        const upperCode = this.currentTheme.toUpperCase();
        const isCold = upperCode === 'WH-COLD-02' || upperCode === 'WH-DFW-02' || upperCode === 'WH-ORD-03' || upperCode.includes('COLD') || upperCode.includes('DFW');
        const isFrozen = upperCode === 'WH-FROST-03' || upperCode.includes('FROST') || upperCode.includes('FREEZ');
        const isPharma = upperCode === 'WH-PHARMA-05' || upperCode.includes('PHARMA');
        const isHazmat = upperCode === 'WH-HAZMAT-06' || upperCode.includes('HAZMAT');
        const isFulfill = upperCode === 'WH-FULFILL-07' || upperCode.includes('FULFILL');

        if (isCold || isFrozen) {
            this.floorMat.color.setHex(isFrozen ? 0x94a3b8 : 0xcbd5e1);
            this.floorMat.roughness = 0.2;
            this.floorMat.metalness = 0.5;

            this.wallMat.color.setHex(isFrozen ? 0xe2e8f0 : 0xf1f5f9);
            this.wallMat.roughness = 0.3;
            this.wallMat.metalness = 0.2;

            this.innerWallMat.color.setHex(0xf8fafc);
            this.innerWallMat.roughness = 0.25;

            this.dockDoorMeshes.forEach(door => {
                door.material.color.setHex(isFrozen ? 0x0284c7 : 0x0369a1);
            });

            if (this.ambientStagingGroup) this.ambientStagingGroup.visible = false;
        } else if (isPharma) {
            this.floorMat.color.setHex(0xf8fafc);
            this.floorMat.roughness = 0.1;
            this.floorMat.metalness = 0.1;

            this.wallMat.color.setHex(0xe2e8f0);
            this.innerWallMat.color.setHex(0xffffff);
            this.dockDoorMeshes.forEach(door => door.material.color.setHex(0x38bdf8));
            if (this.ambientStagingGroup) this.ambientStagingGroup.visible = false;
        } else if (isHazmat) {
            this.floorMat.color.setHex(0x64748b);
            this.wallMat.color.setHex(0x334155);
            this.innerWallMat.color.setHex(0x475569);
            this.dockDoorMeshes.forEach(door => door.material.color.setHex(0xdc2626));
            if (this.ambientStagingGroup) this.ambientStagingGroup.visible = false;
        } else {
            this.floorMat.color.setHex(0xd1d5db);
            this.floorMat.roughness = 0.6;
            this.floorMat.metalness = 0.2;

            this.wallMat.color.setHex(0x475569);
            this.wallMat.roughness = 0.55;
            this.wallMat.metalness = 0.45;

            this.innerWallMat.color.setHex(0xe5e7eb);
            this.dockDoorMeshes.forEach(door => door.material.color.setHex(0x1e293b));
            if (this.ambientStagingGroup) this.ambientStagingGroup.visible = isFulfill || upperCode === 'WH-GEN-01';
        }
    }

    addPackingStation(x, y, z, parentGroup) {
        const stationGroup = new THREE.Group();
        const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });

        const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.2), woodMat);
        top.position.set(0, 0.85, 0);
        top.castShadow = true;
        stationGroup.add(top);

        const legGeo = new THREE.BoxGeometry(0.08, 0.85, 0.08);
        const legOffsets = [
            { x: -1.1, z: -0.5 },
            { x:  1.1, z: -0.5 },
            { x: -1.1, z:  0.5 },
            { x:  1.1, z:  0.5 }
        ];
        legOffsets.forEach(off => {
            const leg = new THREE.Mesh(legGeo, steelMat);
            leg.position.set(off.x, 0.85 / 2, off.z);
            leg.castShadow = true;
            stationGroup.add(leg);
        });

        stationGroup.position.set(x, y, z);
        const stationInstance = {
            id: 'station_01',
            data: {
                id: 'station_01',
                name: 'Packing & QA Workstation #1',
                type: 'workstation',
                zone: 'Staging & Fulfillment',
                status: 'Active',
                worker: 'Alex Rivera (Lead Logistics Specialist)',
                throughput: 128,
                qaPassRate: '99.4%',
                packagingMode: 'Eco Kraft Cartons',
                pos: { x, y, z }
            },
            getGroup: () => stationGroup,
            setHighlight: (h) => {}
        };
        stationGroup.userData = { instance: stationInstance, id: 'station_01', type: 'workstation' };
        (parentGroup || this.group).add(stationGroup);
    }

    addFloorStagingPallet(x, y, z, woodMat, cartonMat, parentGroup) {
        const palletGroup = new THREE.Group();
        
        const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.1), woodMat);
        pallet.position.set(0, 0.06, 0);
        pallet.castShadow = true;
        pallet.receiveShadow = true;
        palletGroup.add(pallet);

        const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.95), cartonMat);
        box.position.set(0, 0.35, 0);
        box.castShadow = true;
        palletGroup.add(box);

        palletGroup.position.set(x, y, z);
        const palletInstance = {
            id: `staging_pallet_${Math.round(x)}_${Math.round(z)}`,
            data: {
                id: `pallet_${Math.round(x)}`,
                name: 'Floor Staging Pallet #PL-40',
                type: 'rack',
                zone: 'Staging Area',
                status: 'Active',
                capacity: 1200,
                numTiers: 1,
                boxType: 'cardboard',
                location: `Floor Staging / X:${x.toFixed(1)}m, Z:${z.toFixed(1)}m`,
                pos: { x, y, z }
            },
            getGroup: () => palletGroup,
            setHighlight: (h) => {}
        };
        palletGroup.userData = { instance: palletInstance, id: palletInstance.id, type: 'rack' };
        (parentGroup || this.group).add(palletGroup);
    }

    addWorkerFigure(x, y, z, parentGroup) {
        const workerGroup = new THREE.Group();
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
        const vestMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.4 });
        const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 });

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), skinMat);
        head.position.set(0, 1.7, 0);
        workerGroup.add(head);

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.68, 0.24), vestMat);
        torso.position.set(0, 1.25, 0);
        torso.castShadow = true;
        workerGroup.add(torso);

        const legGeo = new THREE.BoxGeometry(0.16, 0.88, 0.16);
        const leftLeg = new THREE.Mesh(legGeo, pantsMat);
        leftLeg.position.set(-0.12, 0.44, 0);
        leftLeg.castShadow = true;
        workerGroup.add(leftLeg);

        const rightLeg = new THREE.Mesh(legGeo, pantsMat);
        rightLeg.position.set(0.12, 0.44, 0);
        rightLeg.castShadow = true;
        workerGroup.add(rightLeg);

        workerGroup.position.set(x, y, z);
        const workerInstance = {
            id: `worker_${Math.round(x)}_${Math.round(z)}`,
            data: {
                id: `worker_${Math.round(x)}`,
                name: 'Logistics Specialist (Floor Staff)',
                type: 'worker',
                zone: 'Floor Operations',
                role: 'Picking, Putaway & Inventory Audit',
                shift: 'Day Shift (07:00 - 15:30)',
                status: 'On Duty (Active)',
                pos: { x, y, z }
            },
            getGroup: () => workerGroup,
            setHighlight: (h) => {}
        };
        workerGroup.userData = { instance: workerInstance, id: workerInstance.id, type: 'worker' };
        (parentGroup || this.group).add(workerGroup);
    }

    getGroup() {
        return this.group;
    }
}
