/**
 * RackObject.js
 * High-Fidelity Industrial Pallet Rack 3D Model Component.
 * Supports:
 * - Independent shelf tiers: adding a floor adds it on top without reducing or altering existing lower shelf heights.
 * - Positional Slot Cargo: Click any floor and bay slot position to add/remove/stack boxes.
 * - Multi-Material Boxes: Kraft Cartons, Wooden Crates, Pharma Cleanroom Shippers, Cold Vault Coolers, Logistics Bins, Steel Cages.
 * - Default Rich Cargo: All racks are populated with authentic multi-layer boxes by default.
 */
import { getProductsForRack } from '../../data/PharmaCatalog.js';

export class RackObject {
    constructor(id, data = {}) {
        this.id = id;
        this.data = {
            length: 3.4,         // 3.4m bay length
            width: 1.2,          // 1.2m rack depth
            height: 4.5,         // 4.5m total height
            numTiers: 3,         // 3 floors / shelf levels
            boxType: 'cardboard',// default cargo type
            boxDensity: 'medium',// default cargo density
            slots: null,         // Positional slot map: { "F1_S1": { type, count }, ... }
            ...data
        };

        if (this.data.tiers) {
            this.data.numTiers = this.data.tiers;
        }

        this.initSlots();

        this.group = new THREE.Group();
        this.group.name = `Rack_${id}`;
        this.group.userData = { instance: this, id: id, type: 'rack' };
        this.isHighlighted = false;
        
        this.buildHighFidelityMesh();
    }

    /**
     * Initializes or populates the positional slot matrix with authentic default inventory
     */
    initSlots() {
        const numTiers = Math.max(1, Math.min(8, parseInt(this.data.numTiers || this.data.tiers || 3, 10)));
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));

        const isPharma = (this.data.zone && (this.data.zone.toLowerCase().includes('pharma') || this.data.zone.toLowerCase().includes('cleanroom'))) ||
                         (this.data.name && (this.data.name.toLowerCase().includes('biolog') || this.data.name.toLowerCase().includes('vaccine') || this.data.name.toLowerCase().includes('tablet') || this.data.name.toLowerCase().includes('pharma') || this.data.name.toLowerCase().includes('iso 7')));

        const isCold = !isPharma && ((this.data.zone && (this.data.zone.toLowerCase().includes('cold') || this.data.zone.toLowerCase().includes('frost'))) ||
                       (this.data.name && (this.data.name.toLowerCase().includes('cold') || this.data.name.toLowerCase().includes('chill') || this.data.name.toLowerCase().includes('freez') || this.data.name.toLowerCase().includes('dairy') || this.data.name.toLowerCase().includes('meat') || this.data.name.toLowerCase().includes('°c'))));

        const defaultType = isPharma ? 'pharma' : (isCold ? 'cold_vault' : (this.data.boxType || 'cardboard'));
        this.data.boxType = defaultType;

        if (!this.data.slots || typeof this.data.slots !== 'object') {
            this.data.slots = {};
        }

        const slotKeys = Object.keys(this.data.slots);

        // If completely empty or uninitialized, populate rich multi-layer default cargo on all tiers
        if (slotKeys.length === 0) {
            for (let t = 1; t <= numTiers; t++) {
                for (let s = 1; s <= numSlots; s++) {
                    const key = `F${t}_S${s}`;
                    // Floor 1: 2-3 layers, Floor 2: 2 layers, Floor 3+: 1-2 layers
                    const count = (t === 1) ? (s % 2 === 0 ? 3 : 2) : (t === 2 ? 2 : (s === 1 ? 2 : 1));
                    this.data.slots[key] = { type: defaultType, count: count };
                }
            }
        } else {
            // Only fill newly created or missing slot keys across tiers (preserve intentional count: 0)
            for (let t = 1; t <= numTiers; t++) {
                for (let s = 1; s <= numSlots; s++) {
                    const key = `F${t}_S${s}`;
                    if (this.data.slots[key] === undefined) {
                        const count = (t === 1) ? 2 : (t === 2 ? 2 : 1);
                        this.data.slots[key] = { type: defaultType, count: count };
                    }
                }
            }
        }
    }

    buildHighFidelityMesh() {
        const length = parseFloat(this.data.length) || 3.4;
        const width = parseFloat(this.data.width) || 1.2;
        const numTiers = Math.max(1, Math.min(8, parseInt(this.data.numTiers || this.data.tiers || 3, 10)));
        
        // Fixed standard tier height (1.45m) so adding a new floor extends upward without shrinking lower shelves
        const tierHeight = (this.data.height && this.data.height > 2) ? (this.data.height / numTiers) : 1.45;
        const height = tierHeight * numTiers;
        this.data.height = height;

        const numSlots = Math.max(1, Math.floor(length / 1.05));
        const spacing = length / numSlots;
        const palletW = Math.min(0.95, width - 0.15);

        const isPharma = (this.data.zone && (this.data.zone.toLowerCase().includes('pharma') || this.data.zone.toLowerCase().includes('cleanroom'))) ||
                         (this.data.name && (this.data.name.toLowerCase().includes('biolog') ||
                                             this.data.name.toLowerCase().includes('vaccine') ||
                                             this.data.name.toLowerCase().includes('tablet') ||
                                             this.data.name.toLowerCase().includes('pharma') ||
                                             this.data.name.toLowerCase().includes('iso 7') ||
                                             this.data.name.toLowerCase().includes('cleanroom')));

        const isCold = !isPharma && ((this.data.zone && (this.data.zone.toLowerCase().includes('cold') || this.data.zone.toLowerCase().includes('frost'))) ||
                       (this.data.name && (this.data.name.toLowerCase().includes('cold') ||
                                           this.data.name.toLowerCase().includes('chill') ||
                                           this.data.name.toLowerCase().includes('freez') ||
                                           this.data.name.toLowerCase().includes('dairy') ||
                                           this.data.name.toLowerCase().includes('meat') ||
                                           this.data.name.toLowerCase().includes('°c'))));

        // Materials - Realistic Industrial Palette
        const postMat = isPharma
            ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.15, metalness: 0.4 })
            : (isCold
                ? new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.18, metalness: 0.95 })
                : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 }));

        const beamMat = isPharma
            ? new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.7 })
            : (isCold
                ? new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.15, metalness: 0.95 })
                : new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.65 }));

        const braceMat = (isPharma || isCold)
            ? new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.15, metalness: 0.95 })
            : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.85 });

        const deckMat = new THREE.MeshStandardMaterial({ color: isPharma ? 0xf1f5f9 : (isCold ? 0xe2e8f0 : 0x94a3b8), roughness: 0.2, metalness: 0.92 });
        const woodMat = new THREE.MeshStandardMaterial({ color: isPharma ? 0xffffff : (isCold ? 0x64748b : 0x9a3412), roughness: 0.3, metalness: isPharma ? 0.05 : 0.8 });

        // 1. Upright Steel Posts (H-Channel Geometry with Footplates)
        const postW = 0.09;
        const postD = 0.09;
        const postGeo = new THREE.BoxGeometry(postW, height, postD);

        const corners = [
            { x: -length / 2, z: -width / 2 },
            { x:  length / 2, z: -width / 2 },
            { x: -length / 2, z:  width / 2 },
            { x:  length / 2, z:  width / 2 }
        ];

        corners.forEach(corner => {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(corner.x, height / 2, corner.z);
            post.castShadow = true;
            post.receiveShadow = true;
            this.group.add(post);

            // Footplate Base
            const footGeo = new THREE.BoxGeometry(0.18, 0.02, 0.18);
            const foot = new THREE.Mesh(footGeo, postMat);
            foot.position.set(corner.x, 0.01, corner.z);
            this.group.add(foot);
        });

        // 2. Diagonal Lattice Cross-Bracing along sides
        const numBraces = Math.max(4, Math.min(12, Math.round(height * 1.5)));
        for (let b = 0; b < numBraces; b++) {
            const y1 = (b / numBraces) * height;
            const y2 = ((b + 1) / numBraces) * height;
            const braceLen = Math.sqrt(Math.pow(width, 2) + Math.pow(y2 - y1, 2));

            // Left Side Lattice
            const leftBrace = new THREE.Mesh(new THREE.BoxGeometry(0.025, braceLen, 0.04), braceMat);
            leftBrace.position.set(-length / 2, (y1 + y2) / 2, 0);
            leftBrace.rotation.x = (b % 2 === 0 ? 1 : -1) * Math.atan2(y2 - y1, width);
            this.group.add(leftBrace);

            // Right Side Lattice
            const rightBrace = new THREE.Mesh(new THREE.BoxGeometry(0.025, braceLen, 0.04), braceMat);
            rightBrace.position.set(length / 2, (y1 + y2) / 2, 0);
            rightBrace.rotation.x = (b % 2 === 0 ? 1 : -1) * Math.atan2(y2 - y1, width);
            this.group.add(rightBrace);
        }

        // 3. Horizontal Load Beams, Wire Grate Decking & Positional Cargo per Floor
        for (let t = 1; t <= numTiers; t++) {
            const yLevel = t * tierHeight - 0.15;

            // Front Load Beam
            const beamGeo = new THREE.BoxGeometry(length + 0.04, 0.12, 0.06);
            const frontBeam = new THREE.Mesh(beamGeo, beamMat);
            frontBeam.position.set(0, yLevel, width / 2);
            frontBeam.castShadow = true;
            this.group.add(frontBeam);

            // Back Load Beam
            const backBeam = new THREE.Mesh(beamGeo, beamMat);
            backBeam.position.set(0, yLevel, -width / 2);
            backBeam.castShadow = true;
            this.group.add(backBeam);

            // Shelf Wire Deck Grate
            const deckGeo = new THREE.BoxGeometry(length - 0.1, 0.02, width - 0.08);
            const deck = new THREE.Mesh(deckGeo, deckMat);
            deck.position.set(0, yLevel + 0.06, 0);
            deck.receiveShadow = true;
            this.group.add(deck);

            // Positional Cargo Slot Placement
            for (let s = 1; s <= numSlots; s++) {
                const key = `F${t}_S${s}`;
                let slotInfo = this.data.slots ? this.data.slots[key] : null;

                // Fallback default: if slotInfo not set or count is undefined, load default boxes
                if (!slotInfo || typeof slotInfo !== 'object' || slotInfo.count === undefined) {
                    const fallbackCount = (t === 1) ? 2 : (t === 2 ? 2 : 1);
                    slotInfo = { type: this.data.boxType || 'cardboard', count: fallbackCount };
                    if (!this.data.slots) this.data.slots = {};
                    this.data.slots[key] = slotInfo;
                }

                if (slotInfo && slotInfo.count > 0) {
                    const xPos = -length / 2 + (s - 0.5) * spacing;
                    const cargoType = slotInfo.type || this.data.boxType || 'cardboard';
                    const cargoCount = Math.min(3, Math.max(1, slotInfo.count));

                    this.renderSlotCargo(xPos, yLevel + 0.07, palletW, cargoType, cargoCount, woodMat, s, t);
                }
            }
        }

        // 4. Cold-Chain RFID Temperature Sensor Tag on Top Beam
        if (isCold || this.data.boxType === 'cold_vault') {
            const sensorTag = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
            sensorTag.position.set(length / 2 - 0.2, height - 0.05, width / 2 + 0.04);
            this.group.add(sensorTag);
        }

        // 5. Glowing Blue Bounding Selection Box
        const boxGeo = new THREE.BoxGeometry(length + 0.3, height + 0.3, width + 0.3);
        const boxMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: true, visible: this.isHighlighted });
        this.selectionBox = new THREE.Mesh(boxGeo, boxMat);
        this.selectionBox.position.set(0, height / 2, 0);
        this.group.add(this.selectionBox);

        // Position Group
        const pos = this.data.position || { x: 0, y: 0, z: 0 };
        this.group.position.set(pos.x, pos.y || 0, pos.z);
        if (this.data.rotationY) {
            this.group.rotation.y = this.data.rotationY;
        }
        this.group.userData = { id: this.id, type: 'rack', instance: this };
    }

    /**
     * Renders high-fidelity cargo at an exact (X, Y) slot position with rich product data
     */
    renderSlotCargo(xPos, yLevel, palletW, boxType, count, woodMat, slotIndex = 1, floorIndex = 1) {
        const palletGroup = new THREE.Group();
        palletGroup.userData = {
            isPalletSlot: true,
            rackId: this.id,
            rackName: this.data.name || `Rack #${this.id}`,
            floor: floorIndex,
            slot: slotIndex,
            slotKey: `F${floorIndex}_S${slotIndex}`,
            instance: this
        };

        // 1. Pallet Base
        const palletGeo = new THREE.BoxGeometry(palletW, 0.12, palletW);
        const palletMesh = new THREE.Mesh(palletGeo, woodMat);
        palletMesh.position.set(0, 0.06, 0);
        palletMesh.castShadow = true;
        palletMesh.receiveShadow = true;
        palletMesh.userData = palletGroup.userData;
        palletGroup.add(palletMesh);

        // Get product details for this rack/slot
        let products = this.data.products;
        if (!Array.isArray(products) || products.length === 0) {
            let activeWh = 'WH-GEN-01';
            try {
                const saved = localStorage.getItem('omnistock_active_warehouse');
                if (saved) {
                    const p = JSON.parse(saved);
                    if (p && p.code) activeWh = p.code;
                }
            } catch (e) {}
            products = getProductsForRack(this.id, activeWh);
        }

        const getBoxProduct = (lyr) => {
            if (Array.isArray(products) && products.length > 0) {
                const pIdx = Math.abs((floorIndex * 3 + slotIndex * 2 + lyr)) % products.length;
                return products[pIdx];
            }
            return {
                name: `${this.data.name || 'Inventory Product'}`,
                sku: `SKU-R${this.id}-F${floorIndex}S${slotIndex}`,
                batch: `LOT-2026-F${floorIndex}S${slotIndex}`,
                expiry: '2028-12',
                commonUse: 'Industrial Storage',
                form: 'Master Pack Unit',
                stockQty: 1000,
                photo: ''
            };
        };

        const createBoxUserData = (lyr) => {
            const prod = getBoxProduct(lyr);
            return {
                isBox: true,
                rackId: this.id,
                rackName: this.data.name || `Rack #${this.id}`,
                zone: this.data.zone || 'Storage Zone',
                floor: floorIndex,
                slot: slotIndex,
                layer: lyr + 1,
                totalLayers: count,
                slotKey: `F${floorIndex}_S${slotIndex}`,
                boxType: boxType,
                instance: this,
                product: prod,
                batch: prod.batch || `LOT-2026-F${floorIndex}S${slotIndex}`,
                expiry: prod.expiry || '2028-06',
                sku: prod.sku || `SKU-R${this.id}-F${floorIndex}S${slotIndex}`,
                storageTemp: prod.storageTemp || (boxType === 'cold_vault' ? '-4.0°C Chilled' : (boxType === 'pharma' ? '15-25°C Dry' : 'Ambient (18-24°C)')),
                form: prod.form || 'Carton Unit'
            };
        };

        // 2. Cargo Models based on boxType
        if (boxType === 'wood_crate') {
            // Heavy Industrial Timber Crate with metal corner brackets
            const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75, metalness: 0.1 });
            const bracketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
            const crateH = (count >= 2) ? 0.76 : 0.45;
            const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.92, crateH, palletW * 0.92), crateMat);
            crateMesh.position.set(0, 0.12 + crateH / 2, 0);
            crateMesh.castShadow = true;
            crateMesh.userData = createBoxUserData(0);
            palletGroup.add(crateMesh);

            [-palletW * 0.44, palletW * 0.44].forEach(cx => {
                [-palletW * 0.44, palletW * 0.44].forEach(cz => {
                    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.04, crateH + 0.01, 0.04), bracketMat);
                    corner.position.set(cx, 0.12 + crateH / 2, cz);
                    corner.userData = crateMesh.userData;
                    palletGroup.add(corner);
                });
            });
        } else if (boxType === 'pharma') {
            // Cleanroom Pharma White Shippers & Tamper Seals
            const pharmaWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.05 });
            const pharmaCyanMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.15 });
            const tamperSealMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

            const bPos = [
                { x: -palletW * 0.25, z: -palletW * 0.25 }, { x: palletW * 0.25, z: -palletW * 0.25 },
                { x: -palletW * 0.25, z:  palletW * 0.25 }, { x: palletW * 0.25, z:  palletW * 0.25 }
            ];

            bPos.forEach((bp, bi) => {
                for (let lyr = 0; lyr < count; lyr++) {
                    const mBox = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.44, 0.32, palletW * 0.44), (lyr === 0 ? pharmaWhiteMat : pharmaCyanMat));
                    mBox.position.set(bp.x, 0.12 + 0.16 + lyr * 0.32, bp.z);
                    mBox.userData = createBoxUserData(lyr);
                    palletGroup.add(mBox);

                    const seal = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.45, 0.04, palletW * 0.45), tamperSealMat);
                    seal.position.set(bp.x, 0.12 + 0.16 + lyr * 0.32, bp.z);
                    seal.userData = mBox.userData;
                    palletGroup.add(seal);
                }
            });
        } else if (boxType === 'cold_vault') {
            // Cold Storage Insulated Styrofoam Coolers with Cyan Bands
            const styrofoamMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, metalness: 0.05 });
            const coldStripeMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
            const toteBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 });

            [-palletW * 0.25, palletW * 0.25].forEach((bx, bi) => {
                [-palletW * 0.25, palletW * 0.25].forEach((bz, bzi) => {
                    for (let lyr = 0; lyr < count; lyr++) {
                        const mat = (lyr === 0) ? styrofoamMat : toteBlueMat;
                        const styroBox = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.44, 0.32, palletW * 0.44), mat);
                        styroBox.position.set(bx, 0.12 + 0.16 + lyr * 0.32, bz);
                        styroBox.userData = createBoxUserData(lyr);
                        palletGroup.add(styroBox);

                        const stripe = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.45, 0.05, palletW * 0.45), coldStripeMat);
                        stripe.position.set(bx, 0.12 + 0.16 + lyr * 0.32, bz);
                        stripe.userData = styroBox.userData;
                        palletGroup.add(stripe);
                    }
                });
            });
        } else if (boxType === 'plastic_tote') {
            // High-Velocity Logistics Plastic Bins
            const blueToteMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.1 });
            const yellowToteMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.1 });

            [-palletW * 0.25, palletW * 0.25].forEach((tx, txi) => {
                [-palletW * 0.25, palletW * 0.25].forEach((tz, tzi) => {
                    for (let lyr = 0; lyr < count; lyr++) {
                        const mat = ((txi + tzi + lyr) % 2 === 0) ? blueToteMat : yellowToteMat;
                        const tote = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.44, 0.28, palletW * 0.44), mat);
                        tote.position.set(tx, 0.12 + 0.14 + lyr * 0.28, tz);
                        tote.userData = createBoxUserData(lyr);
                        palletGroup.add(tote);
                    }
                });
            });
        } else if (boxType === 'metal_cage') {
            // Steel Wire Mesh Cage
            const steelCageMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.2, metalness: 0.95 });
            const cargoMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.7 });
            const cageMesh = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.92, 0.7, palletW * 0.92), steelCageMat);
            cageMesh.position.set(0, 0.12 + 0.35, 0);
            cageMesh.userData = createBoxUserData(0);
            palletGroup.add(cageMesh);

            const part = new THREE.Mesh(new THREE.BoxGeometry(palletW * 0.75, 0.5, palletW * 0.75), cargoMat);
            part.position.set(0, 0.12 + 0.3, 0);
            part.userData = cageMesh.userData;
            palletGroup.add(part);
        } else {
            // Standard Kraft Corrugated Boxes (with Tape Seams and Barcode Labels)
            const kraftMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, metalness: 0.1 });
            const kraftDarkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9, metalness: 0.1 });
            const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6, metalness: 0.1 });
            const labelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

            for (let lyr = 0; lyr < count; lyr++) {
                const boxH = 0.36;
                const boxW = palletW * 0.88;
                const boxD = palletW * 0.88;
                const mat = (lyr % 2 === 0) ? kraftMat : kraftDarkMat;

                const cartonMesh = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), mat);
                cartonMesh.position.set(0, 0.12 + (lyr + 0.5) * boxH, 0);
                cartonMesh.castShadow = true;
                cartonMesh.userData = createBoxUserData(lyr);
                palletGroup.add(cartonMesh);

                // Tape Strip
                const tapeMesh = new THREE.Mesh(new THREE.BoxGeometry(boxW * 0.9, 0.01, 0.06), tapeMat);
                tapeMesh.position.set(0, 0.12 + (lyr + 1) * boxH + 0.005, 0);
                tapeMesh.userData = cartonMesh.userData;
                palletGroup.add(tapeMesh);

                // Shipping Label
                const label = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.01), labelMat);
                label.position.set(0.15, 0.12 + (lyr + 0.5) * boxH, boxD / 2 + 0.006);
                label.userData = cartonMesh.userData;
                palletGroup.add(label);
            }
        }

        palletGroup.position.set(xPos, yLevel, 0);
        this.group.add(palletGroup);
    }

    /**
     * Completely disposes old mesh geometries/materials and rebuilds dynamic 3D rack mesh
     */
    rebuildMesh() {
        const savedPos = this.group.position.clone();
        const savedRot = this.group.rotation.y;

        while (this.group.children.length > 0) {
            const child = this.group.children[0];
            if (child.geometry) child.geometry.dispose();
            this.group.remove(child);
        }

        this.buildHighFidelityMesh();
        this.group.position.copy(savedPos);
        this.group.rotation.y = savedRot;

        if (this.isHighlighted) {
            this.setHighlight(true);
        }
    }

    /**
     * Adds a new shelf floor ON TOP, extending total height upward while
     * keeping lower shelf heights and positions 100% unchanged.
     */
    addFloor() {
        const currentTiers = parseInt(this.data.numTiers || this.data.tiers || 3, 10);
        if (currentTiers >= 7) return false;

        const tierHeight = (this.data.height && this.data.height > 2) ? (this.data.height / currentTiers) : 1.45;
        this.data.numTiers = currentTiers + 1;
        this.data.tiers = this.data.numTiers;
        this.data.height = parseFloat((this.data.numTiers * tierHeight).toFixed(2));

        // Initialize slots for the new top floor
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));
        if (!this.data.slots) this.data.slots = {};
        for (let s = 1; s <= numSlots; s++) {
            this.data.slots[`F${this.data.numTiers}_S${s}`] = { type: this.data.boxType || 'cardboard', count: 2 };
        }

        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return true;
    }

    /**
     * Removes a specific floor (or top floor if floorNum not provided)
     */
    removeFloor(floorNum = null) {
        const currentTiers = parseInt(this.data.numTiers || this.data.tiers || 3, 10);
        if (currentTiers <= 1) return false;

        const targetFloor = floorNum ? Math.max(1, Math.min(currentTiers, parseInt(floorNum, 10))) : currentTiers;
        const tierHeight = (this.data.height && this.data.height > 2) ? (this.data.height / currentTiers) : 1.45;
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));

        // Create new re-indexed slots mapping
        const newSlots = {};
        let newFloorIndex = 1;
        for (let t = 1; t <= currentTiers; t++) {
            if (t === targetFloor) continue; // Skip deleted floor
            for (let s = 1; s <= numSlots; s++) {
                const oldKey = `F${t}_S${s}`;
                const newKey = `F${newFloorIndex}_S${s}`;
                if (this.data.slots && this.data.slots[oldKey]) {
                    newSlots[newKey] = this.data.slots[oldKey];
                }
            }
            newFloorIndex++;
        }
        this.data.slots = newSlots;

        this.data.numTiers = currentTiers - 1;
        this.data.tiers = this.data.numTiers;
        this.data.height = parseFloat((this.data.numTiers * tierHeight).toFixed(2));

        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return true;
    }

    /**
     * Deletes / clears an individual cargo box at specific floor and bay
     */
    deleteBox(floorNum, slotNum) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        this.data.slots[key] = { type: this.data.boxType || 'cardboard', count: 0 };
        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return true;
    }

    /**
     * Deletes a single box layer from a slot (e.g. 3 -> 2, 2 -> 1, 1 -> 0)
     */
    deleteSlotLayer(floorNum, slotNum, layerNum = null) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        const current = this.data.slots[key];
        const currentCount = (current && current.count) ? current.count : 0;
        const type = (current && current.type) ? current.type : (this.data.boxType || 'cardboard');

        const newCount = Math.max(0, currentCount - 1);
        if (newCount === 0) {
            this.data.slots[key] = { type: type, count: 0 };
        } else {
            this.data.slots[key] = { type: type, count: newCount };
        }

        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return this.data.slots[key];
    }

    /**
     * Adds a single box layer to a slot (e.g. 0 -> 1, 1 -> 2, 2 -> 3)
     */
    addSlotLayer(floorNum, slotNum) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        const current = this.data.slots[key];
        const currentCount = (current && current.count) ? current.count : 0;
        const type = (current && current.type) ? current.type : (this.data.boxType || 'cardboard');

        const newCount = Math.min(3, currentCount + 1);
        this.data.slots[key] = { type: type, count: newCount };

        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return this.data.slots[key];
    }

    /**
     * Sets or modifies an exact slot cargo box
     */
    setSlotCargo(floorNum, slotNum, cargoType, count = 2) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        const finalCount = (!count || count <= 0) ? 0 : Math.max(0, Math.min(3, count));
        this.data.slots[key] = {
            type: cargoType || this.data.boxType || 'cardboard',
            count: finalCount
        };
        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
    }

    /**
     * Toggles/cycles box state on a specific slot (Empty -> 1 -> 2 -> 3 -> Empty)
     */
    cycleSlotBox(floorNum, slotNum, preferredType = null) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        const current = this.data.slots[key];
        const type = preferredType || (current ? current.type : (this.data.boxType || 'cardboard'));
        const currentCount = (current && current.count) ? current.count : 0;

        const nextCount = (currentCount === 0) ? 1 : (currentCount === 1 ? 2 : (currentCount === 2 ? 3 : 0));
        this.data.slots[key] = { type: type, count: nextCount };

        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
        return this.data.slots[key];
    }

    clearSlot(floorNum, slotNum) {
        if (!this.data.slots) this.data.slots = {};
        const key = `F${floorNum}_S${slotNum}`;
        const type = (this.data.slots[key] && this.data.slots[key].type) ? this.data.slots[key].type : (this.data.boxType || 'cardboard');
        this.data.slots[key] = { type: type, count: 0 };
        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
    }

    getSlot(floorNum, slotNum) {
        if (!this.data.slots) return null;
        return this.data.slots[`F${floorNum}_S${slotNum}`] || null;
    }

    calculateCapacity() {
        const numTiers = this.data.numTiers || 3;
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));
        return Math.round(numTiers * numSlots * 750);
    }

    setDimensions(dims = {}) {
        if (dims.length !== undefined) this.data.length = Math.max(1.8, Math.min(6.5, parseFloat(dims.length)));
        if (dims.width !== undefined) this.data.width = Math.max(0.8, Math.min(3.0, parseFloat(dims.width)));
        if (dims.height !== undefined) this.data.height = Math.max(2.0, Math.min(10.5, parseFloat(dims.height)));
        if (dims.numTiers !== undefined || dims.tiers !== undefined) {
            this.data.numTiers = Math.max(1, Math.min(8, parseInt(dims.numTiers || dims.tiers, 10)));
            this.data.tiers = this.data.numTiers;
        }
        if (dims.boxType !== undefined) this.data.boxType = dims.boxType;
        if (dims.boxDensity !== undefined) this.data.boxDensity = dims.boxDensity;
        if (dims.slots !== undefined) this.data.slots = { ...dims.slots };

        this.initSlots();
        this.data.capacity = this.calculateCapacity();
        this.rebuildMesh();
    }

    addBox() {
        const numTiers = this.data.numTiers || 3;
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));
        const type = this.data.boxType || 'cardboard';
        if (!this.data.slots) this.data.slots = {};

        // Find the first empty or partially full slot
        for (let t = 1; t <= numTiers; t++) {
            for (let s = 1; s <= numSlots; s++) {
                const key = `F${t}_S${s}`;
                const slot = this.data.slots[key];
                if (!slot || slot.count === 0) {
                    this.data.slots[key] = { type: type, count: 1 };
                    this.rebuildMesh();
                    return true;
                } else if (slot.count < 3) {
                    slot.count += 1;
                    this.rebuildMesh();
                    return true;
                }
            }
        }
        return false;
    }

    removeBox() {
        const numTiers = this.data.numTiers || 3;
        const numSlots = Math.max(1, Math.floor((this.data.length || 3.4) / 1.05));
        if (!this.data.slots) return false;

        // Find the highest slot with cargo and reduce it
        for (let t = numTiers; t >= 1; t--) {
            for (let s = numSlots; s >= 1; s--) {
                const key = `F${t}_S${s}`;
                const slot = this.data.slots[key];
                if (slot && slot.count > 0) {
                    slot.count -= 1;
                    this.rebuildMesh();
                    return true;
                }
            }
        }
        return false;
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
