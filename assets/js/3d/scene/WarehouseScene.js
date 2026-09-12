/**
 * WarehouseScene.js
 * Builds a Photorealistic 3D Warehouse & Industrial Logistics Complex.
 * Supports MULTI-WAREHOUSE DYNAMIC LAYOUT SWITCHING with 100% WAREHOUSE ISOLATION:
 * Changes, moves, edits, duplications, and deletions in one warehouse DO NOT affect others.
 * Real industrial data replaced all dummy strings.
 */
import { WarehouseObject } from '../objects/WarehouseObject.js';
import { ExteriorFacilityObject } from '../objects/ExteriorFacilityObject.js';
import { RackObject } from '../objects/RackObject.js';
import { VehicleObject } from '../objects/VehicleObject.js';
import { ConveyorObject } from '../objects/ConveyorObject.js';
import { TruckObject } from '../objects/TruckObject.js';
import { getProductsForRack, getProductsForPharmaRack, getProductsForGenericRack } from '../../data/PharmaCatalog.js';

export class WarehouseScene {
    constructor(scene) {
        this.scene = scene;
        this.objectsMap = new Map(); // id => object instance
        this.zoneHighlights = {};
        this.currentWarehouseCode = 'WH-APEX-01';
        this.isEditMode = false;
        this.warehouseDimensions = { length: 38.0, width: 28.0, height: 8.5 };
        this.rackGroup = new THREE.Group();
        this.rackGroup.name = 'Warehouse_Racks_Group';
        this.scene.add(this.rackGroup);

        this.buildStaticSceneInfrastructure();
        this.initWarehouseListener();
        this.loadActiveWarehouseFromStorage();
    }

    getWarehouseDimensions() {
        return { ...this.warehouseDimensions };
    }

    setWarehouseDimensions(length, width, height = null, persist = true) {
        const l = (typeof length === 'number' && length > 5) ? length : this.warehouseDimensions.length;
        const w = (typeof width === 'number' && width > 5) ? width : this.warehouseDimensions.width;
        const h = (typeof height === 'number' && height > 2) ? height : this.warehouseDimensions.height;

        this.warehouseDimensions = { length: l, width: w, height: h };

        if (this.warehouseStructure && typeof this.warehouseStructure.setDimensions === 'function') {
            this.warehouseStructure.setDimensions(l, w, h);
        }

        this.createZoneHighlights();

        if (persist) {
            try {
                localStorage.setItem(`omnistock_dimensions_${this.currentWarehouseCode}`, JSON.stringify(this.warehouseDimensions));
            } catch (e) {}

            // Async sync with backend
            fetch(`api.php/v1/warehouses/${this.currentWarehouseCode}/dimensions`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Permissions': 'warehouse.view,warehouse.edit,warehouse.area.extend'
                },
                body: JSON.stringify({ length: l, width: w, height: h })
            }).catch(() => {});
        }

        window.dispatchEvent(new CustomEvent('warehouseDimensionsChanged', {
            detail: {
                warehouse_code: this.currentWarehouseCode,
                dimensions: this.warehouseDimensions,
                area: Math.round(l * w * 10) / 10,
                volume: Math.round(l * w * h * 10) / 10
            }
        }));

        return this.warehouseDimensions;
    }

    extendWarehouseArea(deltaLength = 0, deltaWidth = 0, deltaHeight = 0) {
        const current = this.getWarehouseDimensions();
        const newL = Math.max(20, Math.min(150, current.length + deltaLength));
        const newW = Math.max(15, Math.min(100, current.width + deltaWidth));
        const newH = Math.max(6, Math.min(30, current.height + deltaHeight));
        return this.setWarehouseDimensions(newL, newW, newH, true);
    }

    setEditMode(enabled) {
        this.isEditMode = !!enabled;
        if (this.warehouseStructure && typeof this.warehouseStructure.setEditMode === 'function') {
            this.warehouseStructure.setEditMode(this.isEditMode);
        }
    }

    initWarehouseListener() {
        window.addEventListener('warehouseChanged', (e) => {
            if (e.detail && e.detail.code) {
                this.loadWarehouse(e.detail.code);
            }
        });
    }

    loadActiveWarehouseFromStorage() {
        try {
            const saved = localStorage.getItem('omnistock_active_warehouse');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.code) {
                    this.currentWarehouseCode = parsed.code;
                }
            }
        } catch (e) {}

        this.loadWarehouse(this.currentWarehouseCode);
    }

    buildStaticSceneInfrastructure() {
        // 1. Architectural Warehouse Shell Structure
        this.warehouseStructure = new WarehouseObject({ length: 38.0, width: 28.0, height: 8.5 });
        this.scene.add(this.warehouseStructure.getGroup());

        // 2. Photorealistic Exterior Industrial Logistics Complex
        const exteriorFacility = new ExteriorFacilityObject();
        this.scene.add(exteriorFacility.getGroup());

        // 3. Roller Conveyor Lines (Grouped for facility-specific visibility)
        // 3. Roller Conveyor Lines (Grouped for facility-specific visibility)
        this.conveyorGroup = new THREE.Group();
        this.conveyorGroup.name = 'Warehouse_Conveyor_Group';

        const conveyor1 = new ConveyorObject(301, {
            position: { x: 13.5, y: 0, z: -3.5 },
            length: 9.0,
            name: 'Conveyor Line 301 (Inbound Intake)',
            type: 'conveyor',
            zone: 'Inbound Receiving',
            status: 'Running',
            speed: 1.2,
            direction: 'Inbound',
            cartons: 2,
            motorKw: 4.2,
            rpm: 1420,
            throughput: 420
        });
        conveyor1.getGroup().userData = { instance: conveyor1, id: 301, type: 'conveyor' };
        this.conveyorGroup.add(conveyor1.getGroup());
        this.objectsMap.set('conveyor_301', conveyor1);

        const conveyor2 = new ConveyorObject(302, {
            position: { x: 13.5, y: 0, z:  3.5 },
            length: 9.0,
            name: 'Conveyor Line 302 (Outbound Shipping)',
            type: 'conveyor',
            zone: 'Outbound Fulfillment',
            status: 'Running',
            speed: 1.2,
            direction: 'Outbound',
            cartons: 2,
            motorKw: 4.2,
            rpm: 1420,
            throughput: 480
        });
        conveyor2.getGroup().userData = { instance: conveyor2, id: 302, type: 'conveyor' };
        this.conveyorGroup.add(conveyor2.getGroup());
        this.objectsMap.set('conveyor_302', conveyor2);

        this.scene.add(this.conveyorGroup);

        // 4. Industrial AGV Forklifts in Transit
        const forklift1 = new VehicleObject(201, {
            position: { x: -7.8, y: 0, z: -4.2 },
            name: 'AGV-01 (High-Bay Reach Forklift)',
            type: 'vehicle',
            zone: 'High-Bay Aisle A',
            status: 'Moving (In Mission)',
            battery: '88%',
            batteryHealth: '98%',
            speed: 1.8,
            forkElevation: 1.2,
            payload: 'Pallet #PL-882 (Kraft Boxes - 650 kg)',
            mission: 'Aisle A Rack 102 ➔ Conveyor 301 Intake'
        });
        forklift1.getGroup().userData = { instance: forklift1, id: 201, type: 'vehicle' };
        this.scene.add(forklift1.getGroup());
        this.objectsMap.set('vehicle_201', forklift1);

        const forklift2 = new VehicleObject(202, {
            position: { x: -1.2, y: 0, z:  0.2 },
            name: 'AGV-02 (Aisle Pick & Putaway)',
            type: 'vehicle',
            zone: 'Central Staging Corridor',
            status: 'Idle (Standby)',
            battery: '94%',
            batteryHealth: '99%',
            speed: 1.5,
            forkElevation: 0.2,
            payload: 'Empty Forks',
            mission: 'Standby / Awaiting Order Dispatch'
        });
        forklift2.getGroup().userData = { instance: forklift2, id: 202, type: 'vehicle' };
        this.scene.add(forklift2.getGroup());
        this.objectsMap.set('vehicle_202', forklift2);

        const forklift3 = new VehicleObject(203, {
            position: { x: 5.2, y: 0, z: -4.2 },
            name: 'AGV-03 (Bulk & Cold Transfer)',
            type: 'vehicle',
            zone: 'Cold Chamber Staging Corridor',
            status: 'Moving (Active Transfer)',
            battery: '91%',
            batteryHealth: '96%',
            speed: 2.0,
            forkElevation: 0.8,
            payload: 'Cold-Chain Cryo Tote (420 kg)',
            mission: 'Cold Chamber Zone C ➔ Dock Bay 4'
        });
        forklift3.getGroup().userData = { instance: forklift3, id: 203, type: 'vehicle' };
        this.scene.add(forklift3.getGroup());
        this.objectsMap.set('vehicle_203', forklift3);

        // 5. Delivery Truck Fleet (Dual Dock Gates)
        const trucks = [
            { id: 401, pos: { x: -22.8, y: 0, z: -7.0 }, rot: Math.PI / 2, name: 'Logistics Trailer #401', carrier: 'FedEx Freight', dockBay: 'Dock Bay 1 (Left)', status: 'Docked & Unloading', loadProgress: 65, reeferTemp: '-20.4°C' },
            { id: 402, pos: { x: -22.8, y: 0, z:  0.0 }, rot: Math.PI / 2, name: 'Cold-Chain Reefer #402', carrier: 'Lineage Logistics', dockBay: 'Dock Bay 2 (Left)', status: 'Docked & Active', loadProgress: 40, reeferTemp: '-22.0°C' },
            { id: 403, pos: { x: -22.8, y: 0, z:  7.0 }, rot: Math.PI / 2, name: 'Express Freight #403', carrier: 'DHL Supply Chain', dockBay: 'Dock Bay 3 (Left)', status: 'Docked & Loading', loadProgress: 85, reeferTemp: '+4.0°C' },
            { id: 404, pos: { x:  22.8, y: 0, z: -7.0 }, rot: -Math.PI / 2, name: 'Regional Carrier #404', carrier: 'Swift Transportation', dockBay: 'Dock Bay 4 (Right)', status: 'Docked & Sealed', loadProgress: 95, reeferTemp: 'Ambient' },
            { id: 405, pos: { x:  22.8, y: 0, z:  0.0 }, rot: -Math.PI / 2, name: 'Pharma Thermo #405', carrier: 'UPS Healthcare', dockBay: 'Dock Bay 5 (Right)', status: 'Docked & Unloading', loadProgress: 50, reeferTemp: '-25.0°C' },
            { id: 406, pos: { x:  22.8, y: 0, z:  7.0 }, rot: -Math.PI / 2, name: 'Heavy Hauler #406', carrier: 'Schneider National', dockBay: 'Dock Bay 6 (Right)', status: 'Docked & Ready', loadProgress: 100, reeferTemp: 'Ambient' },
            { id: 407, pos: { x:  26.0, y: 0, z: 24.0 }, rot: Math.PI / 2, name: 'Yard Staging Trailer #407', carrier: 'OmniStock Fleet', dockBay: 'Yard Staging Bay', status: 'Staged in Yard', loadProgress: 15, reeferTemp: 'Ambient' }
        ];

        trucks.forEach(t => {
            const truck = new TruckObject(t.id, {
                position: t.pos,
                rotationY: t.rot,
                name: t.name,
                type: 'truck',
                carrier: t.carrier,
                dockBay: t.dockBay,
                status: t.status,
                loadProgress: t.loadProgress,
                reeferTemp: t.reeferTemp,
                zone: 'Loading Docks'
            });
            truck.getGroup().userData = { instance: truck, id: t.id, type: 'truck' };
            this.scene.add(truck.getGroup());
            this.objectsMap.set(`truck_${t.id}`, truck);
        });
    }

    /**
     * Default Isolated Layout Configurations with Real WMS Telemetry Data per Warehouse Type
     */
    getDefaultWarehouseLayouts() {
        return {
            // 1. 🏢 General Warehouse (Austin, TX)
            'WH-GEN-01': [
                { id: 101, name: 'General Bay R-101', zone: 'Storage A', capacity: 2400, status: 'Operational', location: 'Aisle A / Bay 1 / Tier 1-3', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 102, name: 'General Bay R-102', zone: 'Storage A', capacity: 2400, status: 'Operational', location: 'Aisle A / Bay 2 / Tier 1-3', pos: { x: -11.0, y: 0, z: -2.0 } },
                { id: 103, name: 'General Bay R-103', zone: 'Storage A', capacity: 2400, status: 'Operational', location: 'Aisle A / Bay 3 / Tier 1-3', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 104, name: 'General Bay R-104', zone: 'Storage B', capacity: 2000, status: 'Operational', location: 'Aisle B / Bay 1 / Tier 1-3', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 105, name: 'General Bay R-105', zone: 'Storage B', capacity: 2000, status: 'Operational', location: 'Aisle B / Bay 2 / Tier 1-3', pos: { x: -4.5, y: 0, z: -2.0 } },
                { id: 106, name: 'General Bay R-106', zone: 'Storage B', capacity: 2000, status: 'Operational', location: 'Aisle B / Bay 3 / Tier 1-3', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 107, name: 'Cold Storage Shelf L-107 (Chilled Dairy)', zone: 'Cold Storage', capacity: 2200, status: 'Operational', location: 'Walk-In Cold Chamber / Bay A', pos: { x:  0.8, y: 0, z: -2.0 } },
                { id: 108, name: 'Cold Storage Vault B-108 (Fresh Produce)', zone: 'Cold Storage', capacity: 2200, status: 'Operational', location: 'Walk-In Cold Chamber / Bay B', pos: { x:  2.0, y: 0, z: -8.0 } },
                { id: 109, name: 'Cold Storage Shelf R-109 (Chilled Meats)', zone: 'Cold Storage', capacity: 2400, status: 'Operational', location: 'Walk-In Cold Chamber / Bay C', pos: { x:  3.2, y: 0, z: -2.0 } },
                { id: 110, name: 'Bulk Receiving R-110', zone: 'Bulk Storage', capacity: 3000, status: 'Operational', location: 'Aisle D / Bay 1 / Tier 1-3', pos: { x:  8.5, y: 0, z: -6.5 } },
                { id: 111, name: 'Bulk Receiving R-111', zone: 'Bulk Storage', capacity: 3000, status: 'Operational', location: 'Aisle D / Bay 2 / Tier 1-3', pos: { x:  8.5, y: 0, z: -2.0 } },
                { id: 112, name: 'Bulk Receiving R-112', zone: 'Bulk Storage', capacity: 3000, status: 'Operational', location: 'Aisle D / Bay 3 / Tier 1-3', pos: { x:  8.5, y: 0, z:  2.5 } }
            ],

            // 2. ❄️ Cold Storage (Chicago, IL) - Insulated walls, refrigeration units, temp sensors (-4°C)
            'WH-COLD-02': [
                { id: 201, name: 'Refrigerated Dairy R-201 (-2°C)', zone: 'Cold Storage', capacity: 2200, status: 'Operational', location: 'Chilled Vault A / Bay 1', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 202, name: 'Refrigerated Dairy R-202 (-2°C)', zone: 'Cold Storage', capacity: 2200, status: 'Operational', location: 'Chilled Vault A / Bay 2', pos: { x: -11.0, y: 0, z: -2.0 } },
                { id: 203, name: 'Refrigerated Dairy R-203 (-2°C)', zone: 'Cold Storage', capacity: 2200, status: 'Operational', location: 'Chilled Vault A / Bay 3', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 204, name: 'Chilled Produce R-204 (4°C)', zone: 'Storage A', capacity: 2000, status: 'Operational', location: 'Produce Zone B / Bay 1', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 205, name: 'Chilled Produce R-205 (4°C)', zone: 'Storage A', capacity: 2000, status: 'Operational', location: 'Produce Zone B / Bay 2', pos: { x: -4.5, y: 0, z: -2.0 } },
                { id: 206, name: 'Chilled Produce R-206 (4°C)', zone: 'Storage A', capacity: 2000, status: 'Operational', location: 'Produce Zone B / Bay 3', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 207, name: 'Cold-Chain Meat & Poultry R-207 (-4°C)', zone: 'Storage B', capacity: 2400, status: 'Operational', location: 'Cold Vault C / Bay 1', pos: { x:  2.0, y: 0, z: -6.5 } },
                { id: 208, name: 'Cold-Chain Meat & Poultry R-208 (-4°C)', zone: 'Storage B', capacity: 2400, status: 'Operational', location: 'Cold Vault C / Bay 2', pos: { x:  2.0, y: 0, z: -2.0 } },
                { id: 209, name: 'Cold-Chain Meat & Poultry R-209 (-4°C)', zone: 'Storage B', capacity: 2400, status: 'Operational', location: 'Cold Vault C / Bay 3', pos: { x:  2.0, y: 0, z:  2.5 } },
                { id: 210, name: 'Cold Staging Pallets R-210', zone: 'Bulk Storage', capacity: 2800, status: 'Operational', location: 'Airlock Staging / Bay 1', pos: { x:  8.5, y: 0, z: -6.5 } },
                { id: 211, name: 'Cold Staging Pallets R-211', zone: 'Bulk Storage', capacity: 2800, status: 'Operational', location: 'Airlock Staging / Bay 2', pos: { x:  8.5, y: 0, z: -2.0 } },
                { id: 212, name: 'Cold Staging Pallets R-212', zone: 'Bulk Storage', capacity: 2800, status: 'Operational', location: 'Airlock Staging / Bay 3', pos: { x:  8.5, y: 0, z:  2.5 } }
            ],

            // 3. 🧊 Frozen Storage (Minneapolis, MN) - Heavy insulation, blast freezers (-25°C)
            'WH-FROST-03': [
                { id: 301, name: 'Deep Freeze R-301 (-25°C)', zone: 'Cold Storage', capacity: 1800, status: 'Operational', location: 'Cryo Cell Alpha / Bay 1', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 302, name: 'Deep Freeze R-302 (-25°C)', zone: 'Cold Storage', capacity: 1800, status: 'Operational', location: 'Cryo Cell Alpha / Bay 2', pos: { x: -11.0, y: 0, z: -2.0 } },
                { id: 303, name: 'Deep Freeze R-303 (-25°C)', zone: 'Cold Storage', capacity: 1800, status: 'Operational', location: 'Cryo Cell Alpha / Bay 3', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 304, name: 'Ice Cream & Desserts R-304 (-28°C)', zone: 'Storage A', capacity: 2100, status: 'Operational', location: 'Sub-Zero Bay / Bay 1', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 305, name: 'Ice Cream & Desserts R-305 (-28°C)', zone: 'Storage A', capacity: 2100, status: 'Operational', location: 'Sub-Zero Bay / Bay 2', pos: { x: -4.5, y: 0, z: -2.0 } },
                { id: 306, name: 'Ice Cream & Desserts R-306 (-28°C)', zone: 'Storage A', capacity: 2100, status: 'Operational', location: 'Sub-Zero Bay / Bay 3', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 310, name: 'Blast Freezer Staging R-310', zone: 'Bulk Storage', capacity: 2600, status: 'Operational', location: 'Thermal Airlock Bay', pos: { x:  8.5, y: 0, z: -2.0 } }
            ],

            // 4. 🌾 Grain Warehouse (Des Moines, IA) - Silos, hopper bins, moisture control & ventilation
            'WH-GRAIN-04': [
                { id: 401, name: 'Corn Silo Bulk Bin 01', zone: 'Bulk Storage', capacity: 5000, status: 'Operational', location: 'Silo Tower Alpha (13.2% Moist)', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 402, name: 'Corn Silo Bulk Bin 02', zone: 'Bulk Storage', capacity: 5000, status: 'Operational', location: 'Silo Tower Beta (13.5% Moist)', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 403, name: 'Soybean Aeration Bin 03', zone: 'Storage A', capacity: 4200, status: 'Operational', location: 'Aerated Bay 1 (12.8% Moist)', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 404, name: 'Soybean Aeration Bin 04', zone: 'Storage A', capacity: 4200, status: 'Operational', location: 'Aerated Bay 2 (13.0% Moist)', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 405, name: 'Wheat Hopper Intake 05', zone: 'Storage B', capacity: 3800, status: 'Operational', location: 'Hopper Intake Line East', pos: { x:  2.0, y: 0, z: -6.5 } },
                { id: 406, name: 'Wheat Hopper Intake 06', zone: 'Storage B', capacity: 3800, status: 'Operational', location: 'Hopper Intake Line West', pos: { x:  2.0, y: 0, z:  2.5 } },
                { id: 407, name: 'Barley & Seed Bags R-407', zone: 'Cold Storage', capacity: 3000, status: 'Operational', location: 'Seed Preservation Bay', pos: { x:  8.5, y: 0, z: -2.0 } }
            ],

            // 5. 💊 Pharmaceutical Hub (Boston, MA) - Cleanrooms, climate control (2-8°C), HEPA filtration
            'WH-PHARMA-05': [
                { id: 501, name: 'Biologics Cold Vault R-501 (2-8°C)', zone: 'Cold Storage', capacity: 1600, status: 'Operational', location: 'Cleanroom ISO 7 / Bay 1', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 502, name: 'Biologics Cold Vault R-502 (2-8°C)', zone: 'Cold Storage', capacity: 1600, status: 'Operational', location: 'Cleanroom ISO 7 / Bay 2', pos: { x: -11.0, y: 0, z: -2.0 } },
                { id: 503, name: 'Biologics Cold Vault R-503 (2-8°C)', zone: 'Cold Storage', capacity: 1600, status: 'Operational', location: 'Cleanroom ISO 7 / Bay 3', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 504, name: 'Vaccine Cryo Storage R-504 (-20°C)', zone: 'Cold Storage', capacity: 1200, status: 'Operational', location: 'Vaccine Cryo Cell / Bay 1', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 505, name: 'Vaccine Cryo Storage R-505 (-20°C)', zone: 'Cold Storage', capacity: 1200, status: 'Operational', location: 'Vaccine Cryo Cell / Bay 2', pos: { x: -4.5, y: 0, z: -2.0 } },
                { id: 506, name: 'Vaccine Cryo Storage R-506 (-20°C)', zone: 'Cold Storage', capacity: 1200, status: 'Operational', location: 'Vaccine Cryo Cell / Bay 3', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 507, name: 'Solid Dose Tablets R-507 (20°C)', zone: 'Storage A', capacity: 2200, status: 'Operational', location: 'Ambient Clean Bay / Bay 1', pos: { x:  2.0, y: 0, z: -6.5 } },
                { id: 508, name: 'Solid Dose Tablets R-508 (20°C)', zone: 'Storage A', capacity: 2200, status: 'Operational', location: 'Ambient Clean Bay / Bay 2', pos: { x:  2.0, y: 0, z: -2.0 } },
                { id: 509, name: 'Solid Dose Tablets R-509 (20°C)', zone: 'Storage A', capacity: 2200, status: 'Operational', location: 'Ambient Clean Bay / Bay 3', pos: { x:  2.0, y: 0, z:  2.5 } },
                { id: 510, name: 'Controlled Substances R-510', zone: 'Storage B', capacity: 1500, status: 'Operational', location: 'Biometric Secure Vault / Bay 1', pos: { x:  8.5, y: 0, z: -6.5 } },
                { id: 511, name: 'Controlled Substances R-511', zone: 'Storage B', capacity: 1500, status: 'Operational', location: 'Biometric Secure Vault / Bay 2', pos: { x:  8.5, y: 0, z: -2.0 } },
                { id: 512, name: 'Outbound QA Release R-512', zone: 'Storage B', capacity: 1800, status: 'Operational', location: 'QA Release Staging / Bay 3', pos: { x:  8.5, y: 0, z:  2.5 } }
            ],

            // 6. 🔥 Hazardous-Material Warehouse (Houston, TX) - Fire suppression, blast walls, ventilation
            'WH-HAZMAT-06': [
                { id: 601, name: 'Flammable Liquids Bund R-601', zone: 'Storage A', capacity: 1800, status: 'Operational', location: 'Spill Bund Zone Alpha / Bay 1', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 602, name: 'Flammable Liquids Bund R-602', zone: 'Storage A', capacity: 1800, status: 'Operational', location: 'Spill Bund Zone Alpha / Bay 2', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 603, name: 'Corrosives & Acids R-603', zone: 'Storage B', capacity: 1900, status: 'Operational', location: 'Acid-Resistant Bund Beta 1', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 604, name: 'Corrosives & Acids R-604', zone: 'Storage B', capacity: 1900, status: 'Operational', location: 'Acid-Resistant Bund Beta 2', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 605, name: 'Oxidizers Isolation R-605', zone: 'Cold Storage', capacity: 1500, status: 'Operational', location: 'Blast Barrier Cell 1', pos: { x:  2.0, y: 0, z: -6.5 } },
                { id: 606, name: 'Oxidizers Isolation R-606', zone: 'Cold Storage', capacity: 1500, status: 'Operational', location: 'Blast Barrier Cell 2', pos: { x:  2.0, y: 0, z:  2.5 } },
                { id: 607, name: 'Compressed Gas Cylinder R-607', zone: 'Bulk Storage', capacity: 2200, status: 'Operational', location: 'Vented Gas Storage Yard', pos: { x:  8.5, y: 0, z: -2.0 } }
            ],

            // 7. 📦 Mega Fulfillment Center (Dallas, TX) - Huge rack system + picking/packing + conveyors
            'WH-FULFILL-07': [
                { id: 701, name: 'E-Comm High-Density R-701', zone: 'Storage A', capacity: 3200, status: 'Operational', location: 'Pick Module Aisle 1 / Tier 1-4', pos: { x: -11.0, y: 0, z: -6.5 } },
                { id: 702, name: 'E-Comm High-Density R-702', zone: 'Storage A', capacity: 3200, status: 'Operational', location: 'Pick Module Aisle 1 / Tier 1-4', pos: { x: -11.0, y: 0, z: -2.0 } },
                { id: 703, name: 'E-Comm High-Density R-703', zone: 'Storage A', capacity: 3200, status: 'Operational', location: 'Pick Module Aisle 1 / Tier 1-4', pos: { x: -11.0, y: 0, z:  2.5 } },
                { id: 704, name: 'Fast-Velocity Replenish R-704', zone: 'Storage B', capacity: 2800, status: 'Operational', location: 'Pick Module Aisle 2 / Tier 1-4', pos: { x: -4.5, y: 0, z: -6.5 } },
                { id: 705, name: 'Fast-Velocity Replenish R-705', zone: 'Storage B', capacity: 2800, status: 'Operational', location: 'Pick Module Aisle 2 / Tier 1-4', pos: { x: -4.5, y: 0, z: -2.0 } },
                { id: 706, name: 'Fast-Velocity Replenish R-706', zone: 'Storage B', capacity: 2800, status: 'Operational', location: 'Pick Module Aisle 2 / Tier 1-4', pos: { x: -4.5, y: 0, z:  2.5 } },
                { id: 707, name: 'Cross-Dock Flow R-707', zone: 'Cold Storage', capacity: 3500, status: 'Operational', location: 'Conveyor Induction Line A', pos: { x:  2.0, y: 0, z: -6.5 } },
                { id: 708, name: 'Cross-Dock Flow R-708', zone: 'Cold Storage', capacity: 3500, status: 'Operational', location: 'Conveyor Induction Line B', pos: { x:  2.0, y: 0, z: -2.0 } },
                { id: 709, name: 'Cross-Dock Flow R-709', zone: 'Cold Storage', capacity: 3500, status: 'Operational', location: 'Conveyor Induction Line C', pos: { x:  2.0, y: 0, z:  2.5 } },
                { id: 710, name: 'Overstock Bulk Reserve R-710', zone: 'Bulk Storage', capacity: 4200, status: 'Operational', location: 'Reserve High-Bay / Bay 1', pos: { x:  8.5, y: 0, z: -6.5 } },
                { id: 711, name: 'Overstock Bulk Reserve R-711', zone: 'Bulk Storage', capacity: 4200, status: 'Operational', location: 'Reserve High-Bay / Bay 2', pos: { x:  8.5, y: 0, z: -2.0 } },
                { id: 712, name: 'Overstock Bulk Reserve R-712', zone: 'Bulk Storage', capacity: 4200, status: 'Operational', location: 'Reserve High-Bay / Bay 3', pos: { x:  8.5, y: 0, z:  2.5 } }
            ]
        };
    }

    /**
     * Loads the isolated layout for a given warehouse code.
     * Guaranteed 100% isolation: Racks edited/moved/cloned/deleted in one warehouse
     * NEVER affect any other warehouse.
     */
    loadWarehouse(warehouseCode) {
        if (!warehouseCode) warehouseCode = 'WH-GEN-01';

        // 1. Clean up existing 3D rack meshes from Three.js scene
        while (this.rackGroup.children.length > 0) {
            const child = this.rackGroup.children[0];
            this.rackGroup.remove(child);
        }

        // 2. Remove previous rack entries from objectsMap (preserve trucks & conveyors)
        for (let key of Array.from(this.objectsMap.keys())) {
            if (key.startsWith('rack_')) {
                this.objectsMap.delete(key);
            }
        }

        this.currentWarehouseCode = warehouseCode;

        // 3. Load isolated layout for this specific warehouse from storage or default
        let rackConfigs = null;
        try {
            const stored = localStorage.getItem(`omnistock_layout_${warehouseCode}`);
            if (stored) {
                rackConfigs = JSON.parse(stored);
            }
        } catch (e) {
            console.warn('[WarehouseScene] Could not read stored layout:', e);
        }

        // Validate that stored layout contains valid racks with slots or fallback to rich defaults
        let hasValidLoadedRacks = false;
        if (Array.isArray(rackConfigs) && rackConfigs.length > 0) {
            for (let cfg of rackConfigs) {
                if (cfg && cfg.slots && typeof cfg.slots === 'object') {
                    for (let sk in cfg.slots) {
                        if (cfg.slots[sk] && cfg.slots[sk].count > 0) {
                            hasValidLoadedRacks = true;
                            break;
                        }
                    }
                }
                if (hasValidLoadedRacks) break;
            }
        }

        if (!Array.isArray(rackConfigs) || rackConfigs.length === 0 || !hasValidLoadedRacks) {
            const defaults = this.getDefaultWarehouseLayouts();
            rackConfigs = defaults[warehouseCode] || defaults['WH-GEN-01'];
            try {
                localStorage.removeItem(`omnistock_layout_${warehouseCode}`);
            } catch (e) {}
        }

        const upperCode = (warehouseCode || 'WH-GEN-01').toUpperCase();
        const isColdFacility = upperCode === 'WH-COLD-02' || 
                               upperCode === 'WH-DFW-02' || 
                               upperCode === 'WH-ORD-03' || 
                               upperCode.includes('COLD') || 
                               upperCode.includes('DFW');
        const isFrozenFacility = upperCode === 'WH-FROST-03' || upperCode.includes('FROST') || upperCode.includes('FREEZ');
        const hasWalkInColdRoom = upperCode === 'WH-GEN-01';

        if (hasWalkInColdRoom) {
            // Remove old/stored large pallet racks from Aisle C (x around 2.0) that collide with walk-in cold room in General Warehouse
            rackConfigs = rackConfigs.filter(cfg => !cfg.pos || Math.abs(cfg.pos.x - 2.0) > 1.8);
        }

        // 4. Update Architectural Building Shell Dimensions & Ambient Features for Active Facility
        let dims = { length: 38.0, width: 28.0, height: 8.5 };
        try {
            const savedDims = localStorage.getItem(`omnistock_dimensions_${warehouseCode}`);
            if (savedDims) {
                dims = JSON.parse(savedDims);
            }
        } catch (e) {}
        this.warehouseDimensions = dims;
        window.dispatchEvent(new CustomEvent('warehouseDimensionsChanged', {
            detail: {
                warehouse_code: warehouseCode,
                dimensions: this.warehouseDimensions,
                area: Math.round(dims.length * dims.width * 10) / 10,
                volume: Math.round(dims.length * dims.width * dims.height * 10) / 10
            }
        }));

        if (this.warehouseStructure && typeof this.warehouseStructure.setDimensions === 'function') {
            this.warehouseStructure.setDimensions(dims.length, dims.width, dims.height);
            this.warehouseStructure.setEditMode(this.isEditMode);
        }
        if (this.warehouseStructure && typeof this.warehouseStructure.setWarehouseTheme === 'function') {
            this.warehouseStructure.setWarehouseTheme(warehouseCode);
        }

        // Toggle Conveyor Lines: Only visible in Mega Fulfillment Center (WH-FULFILL-07)
        if (this.conveyorGroup) {
            this.conveyorGroup.visible = (upperCode === 'WH-FULFILL-07' || upperCode.includes('FULFILL'));
        }

        // 5. Instantiate 3D Rack Objects for this warehouse
        const isFacilityCold = isColdFacility || isFrozenFacility;
        const isFacilityPharma = upperCode === 'WH-PHARMA-05' || upperCode.includes('PHARMA');

        rackConfigs.forEach(cfg => {
            const products = getProductsForRack(cfg.id, warehouseCode);
            const rack = new RackObject(cfg.id, {
                position: cfg.pos,
                name: cfg.name,
                zone: isFacilityPharma ? 'Cleanroom ISO 7' : (isFacilityCold ? 'Cold Storage' : cfg.zone),
                capacity: cfg.capacity,
                status: cfg.status,
                location: cfg.location,
                length: cfg.length,
                width: cfg.width,
                height: cfg.height,
                numTiers: cfg.numTiers || cfg.tiers,
                tiers: cfg.numTiers || cfg.tiers,
                boxType: cfg.boxType,
                boxDensity: cfg.boxDensity,
                slots: cfg.slots,
                products: products
            });

            if (cfg.pos) {
                rack.getGroup().position.set(cfg.pos.x, cfg.pos.y || 0, cfg.pos.z);
            }
            if (cfg.rotY) {
                rack.getGroup().rotation.y = cfg.rotY;
            }

            this.rackGroup.add(rack.getGroup());
            this.objectsMap.set(`rack_${cfg.id}`, rack);
        });

        // 6. Build authentic structural 3D features based on warehouse type
        this.buildSpecializedWarehouseFeatures(warehouseCode);

        // 7. Recreate Zone Highlight Borders for active layout
        this.createZoneHighlights();

        console.log(`[WarehouseScene] Successfully loaded isolated layout for ${warehouseCode} (${rackConfigs.length} racks).`);
    }

    /**
     * Builds specialized physical 3D architectural features for the 7 warehouse types:
     * - ❄️ Cold Storage / 🧊 Frozen Storage: Full-Scale Big Industrial Cold Storage Facility spanning 38m x 28m
     * - 🌾 Grain Warehouse: Giant corrugated steel silos, intake dump hoppers, auger ducts, moisture telemetry
     * - 🔥 Hazmat: Yellow/black hazard striping, spill bund curbs, red fire foam deluge cannons, gas beacons
     * - 💊 Pharma: Sterile white epoxy floor, glass cleanroom partitions, ceiling HEPA filter fan units, ISO 7 HUD
     * - 📦 Fulfillment: Packing workstations, sorting tables, conveyor parcel flows, high-velocity throughput HUD
     */
    buildSpecializedWarehouseFeatures(warehouseCode) {
        if (!this.specialFeaturesGroup) {
            this.specialFeaturesGroup = new THREE.Group();
            this.specialFeaturesGroup.name = 'Specialized_Features_Group';
            this.scene.add(this.specialFeaturesGroup);
        }

        // Clean previous specialized features
        while (this.specialFeaturesGroup.children.length > 0) {
            const c = this.specialFeaturesGroup.children[0];
            this.specialFeaturesGroup.remove(c);
        }

        const upperCode = (warehouseCode || 'WH-GEN-01').toUpperCase();
        const isColdFacility = upperCode === 'WH-COLD-02' || 
                               upperCode === 'WH-DFW-02' || 
                               upperCode === 'WH-ORD-03' || 
                               upperCode.includes('COLD') || 
                               upperCode.includes('DFW');
        const isFrozenFacility = upperCode === 'WH-FROST-03' || upperCode.includes('FROST') || upperCode.includes('FREEZ');

        // =========================================================================
        // ❄️ 2. COLD STORAGE & 🧊 3. FROZEN STORAGE (Full-Scale Big Industrial Facility)
        // =========================================================================
        if (isColdFacility || isFrozenFacility) {
            const isFrozen = isFrozenFacility;
            this.refrigerationFans = [];
            this.coldMistParticles = [];

            this.createBigIndustrialColdStorageFeatures({
                tempText: isFrozen ? '-25.0°C' : '-4.0°C',
                isFrozen: isFrozen
            });
        }

        // =========================================================================
        // 🏢 1. GENERAL WAREHOUSE (Walk-In Cold Storage Chamber in Zone C)
        // =========================================================================
        else if (upperCode === 'WH-GEN-01') {
            this.refrigerationFans = [];
            this.coldMistParticles = [];

            this.createWalkInColdRoomChamber({
                cx: 2.0,
                cz: -2.0,
                tempText: '-4.0°C',
                isFrozen: false
            });
        }

        // =========================================================================
        // 🌾 4. GRAIN WAREHOUSE (Silos, Hopper Bins, Aeration Ducts)
        // =========================================================================
        else if (warehouseCode === 'WH-GRAIN-04') {
            const siloMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.3, roughness: 0.3 });
            const hopperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6, metalness: 0.2 });
            const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.3 });

            const siloPositions = [
                { x: 7.0, z: -7.0 }, { x: 13.0, z: -7.0 },
                { x: 7.0, z:  7.0 }, { x: 13.0, z:  7.0 }
            ];

            siloPositions.forEach(pos => {
                const siloGroup = new THREE.Group();
                siloGroup.position.set(pos.x, 0, pos.z);

                [-1.8, 1.8].forEach(lx => {
                    [-1.8, 1.8].forEach(lz => {
                        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), legMat);
                        leg.position.set(lx, 1.1, lz);
                        siloGroup.add(leg);
                    });
                });

                const coneBottom = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.8, 20), hopperMat);
                coneBottom.rotation.x = Math.PI;
                coneBottom.position.set(0, 2.3, 0);
                siloGroup.add(coneBottom);

                const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 5.2, 24), siloMat);
                siloBody.position.set(0, 5.6, 0);
                siloGroup.add(siloBody);

                const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.5, 24), siloMat);
                roof.position.set(0, 8.8, 0);
                siloGroup.add(roof);

                this.specialFeaturesGroup.add(siloGroup);
            });

            const augerPipe = new THREE.Mesh(
                new THREE.CylinderGeometry(0.18, 0.18, 18.0, 12),
                new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.3 })
            );
            augerPipe.rotation.x = Math.PI / 2;
            augerPipe.position.set(10.0, 8.2, 0);
            this.specialFeaturesGroup.add(augerPipe);
        }

        // =========================================================================
        // 🔥 6. HAZARDOUS-MATERIAL WAREHOUSE (Hazard Striping, Bund Curbs, Foam Cannons)
        // =========================================================================
        else if (warehouseCode === 'WH-HAZMAT-06') {
            const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
            const hazardStripeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
            const redPipeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.3 });

            const bundGeo1 = new THREE.BoxGeometry(0.4, 0.45, 24.0);
            const bund1 = new THREE.Mesh(bundGeo1, hazardYellowMat);
            bund1.position.set(-15.0, 0.22, 0);
            this.specialFeaturesGroup.add(bund1);

            const bund2 = new THREE.Mesh(bundGeo1, hazardYellowMat);
            bund2.position.set(6.0, 0.22, 0);
            this.specialFeaturesGroup.add(bund2);

            for (let i = -10; i <= 10; i += 2) {
                const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 4.5), hazardStripeMat);
                stripe.rotation.x = -Math.PI / 2;
                stripe.rotation.z = Math.PI / 4;
                stripe.position.set(-4.5, 0.02, i);
                this.specialFeaturesGroup.add(stripe);
            }

            const firePipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 36.0, 12);
            const firePipe = new THREE.Mesh(firePipeGeo, redPipeMat);
            firePipe.rotation.z = Math.PI / 2;
            firePipe.position.set(0, 7.8, 0);
            this.specialFeaturesGroup.add(firePipe);

            [-10.0, -3.0, 4.0, 11.0].forEach(px => {
                const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.6, 12), redPipeMat);
                cannon.position.set(px, 7.5, 0);
                this.specialFeaturesGroup.add(cannon);
            });

            const strobeLight = new THREE.PointLight(0xf59e0b, 1.2, 16.0);
            strobeLight.position.set(0, 6.5, 0);
            this.specialFeaturesGroup.add(strobeLight);
        }

        // =========================================================================
        // 💊 5. PHARMACEUTICAL HUB (Sterile Cleanroom, EMS Telemetry, QA Station)
        // =========================================================================
        else if (upperCode === 'WH-PHARMA-05' || upperCode.includes('PHARMA')) {
            const sterileFloorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.15, metalness: 0.05 });
            const lineCyanMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
            const alumMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.3 });
            const ssTableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.35 });
            const emsDisplayMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
            const emsTextMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            const glassHoodMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.5, roughness: 0.1 });

            // 1. High-Gloss Sterile White Floor Overlay
            const sterileFloor = new THREE.Mesh(new THREE.PlaneGeometry(37.6, 27.6), sterileFloorMat);
            sterileFloor.rotation.x = -Math.PI / 2;
            sterileFloor.position.set(0, 0.02, 0);
            this.specialFeaturesGroup.add(sterileFloor);

            // Cleanroom Zone Cyan Demarcation Pathways between all aisles
            [-8.0, 0.0, 6.0].forEach(lx => {
                const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 24.0), lineCyanMat);
                ln.rotation.x = -Math.PI / 2;
                ln.position.set(lx, 0.025, 0);
                this.specialFeaturesGroup.add(ln);
            });

            // 2. Digital Environmental Monitoring System (EMS) Wall Telemetry Panels
            const emsPanels = [
                { x: -18.7, y: 3.2, z: -5.5, rotY: Math.PI / 2 },
                { x:  18.7, y: 3.2, z: -5.5, rotY: -Math.PI / 2 },
                { x:   0.0, y: 4.2, z: -13.7, rotY: 0 }
            ];
            emsPanels.forEach(ep => {
                const emsGroup = new THREE.Group();
                emsGroup.position.set(ep.x, ep.y, ep.z);
                emsGroup.rotation.y = ep.rotY;

                const housing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.2), alumMat);
                emsGroup.add(housing);

                const screen = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.02), emsDisplayMat);
                screen.position.set(0, 0, 0.11);
                emsGroup.add(screen);

                const line1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.02), emsTextMat);
                line1.position.set(0, 0.2, 0.13);
                emsGroup.add(line1);

                const line2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
                line2.position.set(0, -0.15, 0.13);
                emsGroup.add(line2);

                this.specialFeaturesGroup.add(emsGroup);
            });

            // 3. Quality Control & Sampling Laminar Workstation in Dispatch Area
            const qcStation = new THREE.Group();
            qcStation.position.set(13.5, 0, 0);

            const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.3), ssTableMat);
            table.position.set(0, 0.44, 0);
            qcStation.add(table);

            const hood = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.1), glassHoodMat);
            hood.position.set(0, 1.48, 0);
            qcStation.add(hood);

            const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 1.2), alumMat);
            hoodTop.position.set(0, 2.18, 0);
            qcStation.add(hoodTop);

            this.specialFeaturesGroup.add(qcStation);
        }

        // =========================================================================
        // 📦 7. MEGA FULFILLMENT CENTER (Packing Workstations, Conveyor Sorting Totes)
        // =========================================================================
        else if (upperCode === 'WH-FULFILL-07' || upperCode.includes('FULFILL')) {
            const tableMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 });
            const toteMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }); // Yellow E-Comm Totes
            const parcelMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }); // Kraft Boxes

            // Order Packing & Sorting Workstations
            for (let i = -6; i <= 6; i += 4) {
                const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.2), tableMat);
                desk.position.set(10.5, 0.45, i);
                this.specialFeaturesGroup.add(desk);

                const tote = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.4), toteMat);
                tote.position.set(10.5, 1.05, i);
                this.specialFeaturesGroup.add(tote);

                const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3), parcelMat);
                parcel.position.set(13.5, 0.95, i);
                this.specialFeaturesGroup.add(parcel);
            }
        }
    }

    /**
     * Builds the Full-Scale Big Industrial Cold Storage Facility features spanning across the entire 38m x 28m warehouse:
     * - 4 Heavy Industrial Ceiling Evaporator Coolers over Aisles A, B, C, D with dual spinning fans & sub-zero mist
     * - Overhead Insulated Coolant Piping network running along the roof
     * - Wall-Mounted Digital LED Thermostats & Monoblock Compressors (-4.0°C / -25.0°C)
     * - Thermal Cold-Storage Airlock Dock Seals & Perimeter Safety Trims
     * - Airlock Cold Staging Pallets with Styrofoam Boxes, Blue Industrial Totes & Stainless Containers
     */
    createBigIndustrialColdStorageFeatures(options = {}) {
        const tempText = options.tempText || '-4.0°C';
        const isFrozen = !!options.isFrozen;

        const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
        const chillerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2 });
        const pipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.9 });
        const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.85 });
        const fanBladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
        const ledMat = new THREE.MeshBasicMaterial({ color: isFrozen ? 0x38bdf8 : 0xef4444 });
        const mistMat = new THREE.MeshBasicMaterial({ color: isFrozen ? 0xe0f2fe : 0xf0fdf4, transparent: true, opacity: 0.28 });

        const styroMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.96 });
        const palletWoodMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.7 });

        // 1. 4 Multi-Bay Ceiling Evaporator Coolers
        const evaporatorPositions = [
            { x: -8.0, z: -4.5 },
            { x: -8.0, z:  4.5 },
            { x:  5.0, z: -4.5 },
            { x:  5.0, z:  4.5 }
        ];

        evaporatorPositions.forEach((ep) => {
            const evapGroup = new THREE.Group();
            evapGroup.position.set(ep.x, 7.2, ep.z);

            // Main Evaporator Housing (3.2m x 0.9m x 1.4m)
            const housing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.4), chillerMat);
            evapGroup.add(housing);

            // Stainless Steel Hanger Rods to Ceiling
            [-1.4, 1.4].forEach(hx => {
                [-0.5, 0.5].forEach(hz => {
                    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), pipeMat);
                    rod.position.set(hx, 0.9, hz);
                    evapGroup.add(rod);
                });
            });

            // Dual Intake Cooling Fans with Spinning Blades
            [-0.8, 0.8].forEach((fx) => {
                const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 18), darkTrimMat);
                shroud.rotation.x = Math.PI / 2;
                shroud.position.set(fx, -0.05, 0.72);
                evapGroup.add(shroud);

                const fanHub = new THREE.Group();
                fanHub.position.set(fx, -0.05, 0.73);

                const hubCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), darkTrimMat);
                hubCenter.rotation.x = Math.PI / 2;
                fanHub.add(hubCenter);

                for (let b = 0; b < 4; b++) {
                    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.02), fanBladeMat);
                    blade.rotation.z = (b * Math.PI) / 2;
                    fanHub.add(blade);
                }

                evapGroup.add(fanHub);
                this.refrigerationFans.push(fanHub);

                // Sub-Zero Vapor Mist Particles
                for (let m = 0; m < 4; m++) {
                    const mistMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25 + m * 0.08, 8, 8), mistMat);
                    mistMesh.position.set(
                        ep.x + fx + (Math.random() - 0.5) * 0.4,
                        6.5 - m * 0.9,
                        ep.z + 0.8 + (Math.random() - 0.5) * 0.4
                    );
                    mistMesh.userData = {
                        baseY: 6.8,
                        speed: 0.6 + Math.random() * 0.4,
                        offset: Math.random() * Math.PI * 2
                    };
                    this.specialFeaturesGroup.add(mistMesh);
                    this.coldMistParticles.push(mistMesh);
                }
            });

            this.specialFeaturesGroup.add(evapGroup);
        });

        // 2. Overhead Coolant Piping Network running across the facility ceiling
        [-4.5, 4.5].forEach(pz => {
            const pipeRun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 32.0, 12), pipeMat);
            pipeRun.rotation.z = Math.PI / 2;
            pipeRun.position.set(0, 7.8, pz);
            this.specialFeaturesGroup.add(pipeRun);

            const copperTrace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 32.0, 8), copperMat);
            copperTrace.rotation.z = Math.PI / 2;
            copperTrace.position.set(0, 7.95, pz + 0.12);
            this.specialFeaturesGroup.add(copperTrace);
        });

        // 3. Wall-Mounted Digital Temperature Telemetry Panels & Monoblock Units
        const wallMonitors = [
            { x: -18.7, y: 3.5, z: -6.0, rotY: Math.PI / 2 },
            { x: -18.7, y: 3.5, z:  6.0, rotY: Math.PI / 2 },
            { x:  18.7, y: 3.5, z: -6.0, rotY: -Math.PI / 2 },
            { x:  18.7, y: 3.5, z:  6.0, rotY: -Math.PI / 2 },
            { x:   0.0, y: 4.2, z: -13.7, rotY: 0 }
        ];

        wallMonitors.forEach(mon => {
            const monGroup = new THREE.Group();
            monGroup.position.set(mon.x, mon.y, mon.z);
            monGroup.rotation.y = mon.rotY;

            const housing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.35), chillerMat);
            monGroup.add(housing);

            const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.02), darkTrimMat);
            grille.position.set(0, -0.3, 0.18);
            monGroup.add(grille);

            const screen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.02), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
            screen.position.set(0, 0.25, 0.18);
            monGroup.add(screen);

            const led = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.02), ledMat);
            led.position.set(0, 0.25, 0.2);
            monGroup.add(led);

            this.specialFeaturesGroup.add(monGroup);
        });

        // 4. Airlock Cold Staging Pallets & Heavy Containers near Docks
        const stagingAreas = [
            { x: -15.0, z: -9.5 },
            { x: -15.0, z:  9.5 },
            { x:  15.0, z: -9.5 },
            { x:  15.0, z:  9.5 }
        ];

        stagingAreas.forEach((stg, idx) => {
            const stgGroup = new THREE.Group();
            stgGroup.position.set(stg.x, 0, stg.z);

            const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 1.2), palletWoodMat);
            pallet.position.set(0, 0.06, 0);
            stgGroup.add(pallet);

            if (idx % 2 === 0) {
                // Stack of EPS White Styrofoam Cold-Chain Boxes
                for (let lyr = 0; lyr < 2; lyr++) {
                    [-0.28, 0.28].forEach(bx => {
                        [-0.28, 0.28].forEach(bz => {
                            const styro = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.5), styroMat);
                            styro.position.set(bx, 0.12 + 0.19 + lyr * 0.38, bz);
                            stgGroup.add(styro);

                            const strp = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.06, 0.51), stripeMat);
                            strp.position.set(bx, 0.12 + 0.19 + lyr * 0.38, bz);
                            stgGroup.add(strp);
                        });
                    });
                }
            } else {
                // Heavy Industrial Stainless Steel Pressure Vessel
                const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.1, 20), steelMat);
                tank.position.set(0, 0.12 + 0.55, 0);
                stgGroup.add(tank);

                const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
                dome.position.set(0, 0.12 + 1.1, 0);
                stgGroup.add(dome);

                const cage = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.3, 1.15), new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe: true, metalness: 0.9 }));
                cage.position.set(0, 0.12 + 0.65, 0);
                stgGroup.add(cage);
            }

            this.specialFeaturesGroup.add(stgGroup);
        });
    }

    /**
     * Builds the Modular Walk-In Cold Storage Chamber Box in Zone C (x: 2.0, z: -2.0)
     * Equipped with:
     * - Off-white insulated sandwich panel box, slate perimeter trims & vertical seams
     * - White wall-mounted monoblock cooling unit with digital LED thermostat display
     * - Open insulated door (85° swing) with chrome cam latch & red safety release knob
     * - Ceiling evaporator cooler with dual spinning fans & sub-zero mist
     * - U-Shaped 4-tier solid polished stainless steel heavy-duty shelving
     * - Abundant storage boxes: Kraft shipping cartons, EPS styrofoam cold-chain boxes,
     *   blue & slate industrial totes, yellow crates, white NSF bus tubs, clear produce container,
     *   wrapped cheese blocks, 4 stainless steel vessels, and entrance pallet staging!
     */
    createWalkInColdRoomChamber(options = {}) {
        const cx = options.cx !== undefined ? options.cx : 2.0;
        const cz = options.cz !== undefined ? options.cz : -2.0;
        const rw = options.rw || 6.4;   // Room Width (X)
        const rd = options.rd || 14.8;  // Room Depth (Z)
        const rh = options.rh || 5.2;   // Room Height (Y)
        const tempText = options.tempText || '-4.0°C';
        const isFrozen = !!options.isFrozen;

        // Materials
        const panelMat = new THREE.MeshStandardMaterial({ color: isFrozen ? 0xf0f9ff : 0xf1f5f9, roughness: 0.25, metalness: 0.15 });
        const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
        const shinySteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.96 });
        const deckSteelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.15, metalness: 0.94 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.08, metalness: 0.98 });
        const chillerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.12 });
        const floorMat = new THREE.MeshStandardMaterial({ color: isFrozen ? 0x94a3b8 : 0x64748b, roughness: 0.2, metalness: 0.65 });
        const redSafetyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
        const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05 });
        const clearAcrylicMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.65 });
        const produceMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
        const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });

        // Box Materials
        const kraftMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
        const kraftLightMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
        const kraftDarkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
        const styroMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
        const coldStripeMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
        const toteBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 });
        const toteSlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.3 });
        const toteYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
        const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4, transparent: true, opacity: 0.75 });
        const labelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

        const walkInGroup = new THREE.Group();
        walkInGroup.name = 'WalkIn_Cold_Storage_Chamber';
        walkInGroup.position.set(cx, 0, cz);

        // 1. Floor Slab (High-Reflectance hygienic cold room floor plate)
        const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw - 0.1, rd - 0.1), floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(0, 0.02, 0);
        walkInGroup.add(floorMesh);

        // Perimeter Slate Floor Base Coving Trim
        const baseFront = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, 0.12), darkTrimMat);
        baseFront.position.set(0, 0.08, rd / 2);
        walkInGroup.add(baseFront);

        const baseBack = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, 0.12), darkTrimMat);
        baseBack.position.set(0, 0.08, -rd / 2);
        walkInGroup.add(baseBack);

        const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, rd), darkTrimMat);
        baseLeft.position.set(-rw / 2, 0.08, 0);
        walkInGroup.add(baseLeft);

        const baseRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, rd), darkTrimMat);
        baseRight.position.set(rw / 2, 0.08, 0);
        walkInGroup.add(baseRight);

        // 2. Insulated Sandwich Panel Walls with Vertical Seams
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rh, rd), panelMat);
        leftWall.position.set(-rw / 2, rh / 2, 0);
        walkInGroup.add(leftWall);

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.12), panelMat);
        backWall.position.set(0, rh / 2, -rd / 2);
        walkInGroup.add(backWall);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rh, rd), panelMat);
        rightWall.position.set(rw / 2, rh / 2, 0);
        walkInGroup.add(rightWall);

        for (let sz = -rd / 2 + 2.2; sz < rd / 2 - 1.0; sz += 2.2) {
            const seamL = new THREE.Mesh(new THREE.BoxGeometry(0.02, rh - 0.2, 0.03), darkTrimMat);
            seamL.position.set(-rw / 2 + 0.07, rh / 2, sz);
            walkInGroup.add(seamL);

            const seamR = new THREE.Mesh(new THREE.BoxGeometry(0.02, rh - 0.2, 0.03), darkTrimMat);
            seamR.position.set(rw / 2 - 0.07, rh / 2, sz);
            walkInGroup.add(seamR);
        }

        // Top Roof Perimeter Trim (Dark Slate Band)
        const topFront = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.1, 0.18, 0.16), darkTrimMat);
        topFront.position.set(0, rh + 0.09, rd / 2);
        walkInGroup.add(topFront);

        const topBack = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.1, 0.18, 0.16), darkTrimMat);
        topBack.position.set(0, rh + 0.09, -rd / 2);
        walkInGroup.add(topBack);

        const topLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, rd + 0.1), darkTrimMat);
        topLeft.position.set(-rw / 2, rh + 0.09, 0);
        walkInGroup.add(topLeft);

        const topRight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, rd + 0.1), darkTrimMat);
        topRight.position.set(rw / 2, rh + 0.09, 0);
        walkInGroup.add(topRight);

        // 3. Front Wall Structure with Monoblock Chiller and Open Walk-In Door
        const frontLeftWall = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.48, rh, 0.12), panelMat);
        frontLeftWall.position.set(-rw * 0.26, rh / 2, rd / 2);
        walkInGroup.add(frontLeftWall);

        const frontTopLintel = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.52, rh - 4.4, 0.12), panelMat);
        frontTopLintel.position.set(rw * 0.24, rh - (rh - 4.4) / 2, rd / 2);
        walkInGroup.add(frontTopLintel);

        // Monoblock Unit on Upper-Left Front Wall
        const chillerBox = new THREE.Group();
        chillerBox.position.set(-rw * 0.26, rh * 0.72, rd / 2 + 0.22);

        const chillerHousing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 0.4), chillerMat);
        chillerBox.add(chillerHousing);

        const sideGrille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.3), darkTrimMat);
        sideGrille.position.set(-0.76, 0, 0);
        chillerBox.add(sideGrille);

        const controlPanel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.04), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
        controlPanel.position.set(0.15, 0.2, 0.21);
        chillerBox.add(controlPanel);

        const ledText = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        ledText.position.set(0.3, 0.2, 0.23);
        chillerBox.add(ledText);

        const logoPlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0x334155 }));
        logoPlate.position.set(-0.45, -0.6, 0.21);
        chillerBox.add(logoPlate);

        walkInGroup.add(chillerBox);

        // Open Insulated Door (Hinged at right post, standing open at 85°)
        const doorGroup = new THREE.Group();
        doorGroup.position.set(rw * 0.48, 0, rd / 2);

        const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.35, 0.16), panelMat);
        doorLeaf.position.set(-1.15, 2.18, 0);
        doorGroup.add(doorLeaf);

        const gasket = new THREE.Mesh(new THREE.BoxGeometry(2.32, 4.37, 0.04), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
        gasket.position.set(-1.15, 2.18, -0.09);
        doorGroup.add(gasket);

        const camLatch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.18), chromeMat);
        camLatch.position.set(-2.15, 2.18, 0.12);
        doorGroup.add(camLatch);

        const safetyKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 16), redSafetyMat);
        safetyKnob.rotation.x = Math.PI / 2;
        safetyKnob.position.set(-2.15, 2.18, -0.12);
        doorGroup.add(safetyKnob);

        doorGroup.rotation.y = 1.48;
        walkInGroup.add(doorGroup);

        // 4. CEILING EVAPORATOR COOLER UNIT (Top-Center of Back Wall)
        const evapGroup = new THREE.Group();
        evapGroup.position.set(0, rh - 0.85, -rd / 2 + 1.25);

        const evapBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 1.4), chillerMat);
        evapGroup.add(evapBody);

        const evapFrontGrille = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 0.06), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 }));
        evapFrontGrille.position.set(0, 0, 0.71);
        evapGroup.add(evapFrontGrille);

        for (let slat = -0.28; slat <= 0.28; slat += 0.08) {
            const sl = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.02, 0.08), darkTrimMat);
            sl.position.set(0, slat, 0.72);
            evapGroup.add(sl);
        }

        [-0.7, 0.7].forEach(fanX => {
            const fanGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), darkTrimMat);
            fanGuard.position.set(fanX, -0.48, 0);
            evapGroup.add(fanGuard);

            const fanRotor = new THREE.Group();
            fanRotor.position.set(fanX, -0.48, 0);

            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), chromeMat);
            fanRotor.add(hub);

            for (let b = 0; b < 4; b++) {
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.09), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.2 }));
                blade.rotation.y = (b * Math.PI) / 2;
                blade.position.set(Math.cos(blade.rotation.y) * 0.16, 0, Math.sin(blade.rotation.y) * 0.16);
                fanRotor.add(blade);
            }

            evapGroup.add(fanRotor);
            this.refrigerationFans.push(fanRotor);
        });

        const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.8, 12), shinySteelMat);
        drainPipe.position.set(0, -2.1, -0.6);
        evapGroup.add(drainPipe);

        walkInGroup.add(evapGroup);

        // Cold sub-zero vapor drift from evaporator
        for (let m = 0; m < 6; m++) {
            const mistGeo = new THREE.SphereGeometry(0.25 + Math.random() * 0.2, 8, 8);
            const mistMat = new THREE.MeshBasicMaterial({
                color: isFrozen ? 0xcffafe : 0xe0f2fe,
                transparent: true,
                opacity: 0.14 + Math.random() * 0.12,
                depthWrite: false
            });
            const mist = new THREE.Mesh(mistGeo, mistMat);
            mist.position.set((Math.random() - 0.5) * 2.4, 3.2 + Math.random() * 1.2, -rd / 2 + 1.8 + Math.random() * 2.5);
            mist.userData = {
                baseY: mist.position.y,
                speed: 0.35 + Math.random() * 0.3,
                offset: Math.random() * Math.PI * 2
            };
            walkInGroup.add(mist);
            this.coldMistParticles.push(mist);
        }

        // 5. U-SHAPED POLISHED SOLID STAINLESS STEEL SHELVING SYSTEM
        const buildStainlessShelf = (width, depth, tiers = [0.45, 1.65, 2.85, 4.05]) => {
            const shelfGroup = new THREE.Group();
            const postThickness = 0.055;

            [-width / 2 + postThickness / 2, width / 2 - postThickness / 2].forEach(px => {
                [-depth / 2 + postThickness / 2, depth / 2 - postThickness / 2].forEach(pz => {
                    const post = new THREE.Mesh(new THREE.BoxGeometry(postThickness, 4.3, postThickness), shinySteelMat);
                    post.position.set(px, 2.15, pz);
                    shelfGroup.add(post);

                    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12), chromeMat);
                    foot.position.set(px, 0.03, pz);
                    shelfGroup.add(foot);
                });
            });

            tiers.forEach(sy => {
                const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), deckSteelMat);
                deck.position.set(0, sy, 0);
                shelfGroup.add(deck);

                const lipFront = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, 0.02), shinySteelMat);
                lipFront.position.set(0, sy - 0.02, depth / 2);
                shelfGroup.add(lipFront);

                const lipBack = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, 0.02), shinySteelMat);
                lipBack.position.set(0, sy - 0.02, -depth / 2);
                shelfGroup.add(lipBack);
            });

            return shelfGroup;
        };

        // 3 Section Groups for Zone C Walk-In Cold Bays (Racks 107, 108, 109)
        const leftSectionGroup = new THREE.Group();
        leftSectionGroup.name = 'Cold_Bay_Left_107';
        walkInGroup.add(leftSectionGroup);

        const backSectionGroup = new THREE.Group();
        backSectionGroup.name = 'Cold_Bay_Back_108';
        walkInGroup.add(backSectionGroup);

        const rightSectionGroup = new THREE.Group();
        rightSectionGroup.name = 'Cold_Bay_Right_109';
        walkInGroup.add(rightSectionGroup);

        // Left Shelves (Rack 107 - Chilled Dairy & Cheese)
        const leftShelf1 = buildStainlessShelf(1.1, 4.5);
        leftShelf1.position.set(-rw / 2 + 0.65, 0, -3.2);
        leftSectionGroup.add(leftShelf1);

        const leftShelf2 = buildStainlessShelf(1.1, 4.5);
        leftShelf2.position.set(-rw / 2 + 0.65, 0, 1.8);
        leftSectionGroup.add(leftShelf2);

        // Back Dual-Bay Shelves (Rack 108 - Fresh Produce & Fruits)
        const backShelfL = buildStainlessShelf(1.8, 1.0);
        backShelfL.position.set(-0.95, 0, -rd / 2 + 0.65);
        backSectionGroup.add(backShelfL);

        const backShelfR = buildStainlessShelf(1.8, 1.0);
        backShelfR.position.set(0.95, 0, -rd / 2 + 0.65);
        backSectionGroup.add(backShelfR);

        // Right Shelves (Rack 109 - Chilled Meats, Poultry & Nitro Kegs)
        const rightShelf1 = buildStainlessShelf(1.1, 4.5);
        rightShelf1.position.set(rw / 2 - 0.65, 0, -3.2);
        rightSectionGroup.add(rightShelf1);

        const rightShelf2 = buildStainlessShelf(1.1, 4.5);
        rightShelf2.position.set(rw / 2 - 0.65, 0, 1.8);
        rightSectionGroup.add(rightShelf2);

        // 6. HELPER TO SPAWN DETAILED REALISTIC STORAGE BOXES
        const createCartonBox = (w, h, d, type = 'kraft', hasTape = true, customData = null) => {
            const boxGroup = new THREE.Group();
            let bMat = kraftMat;
            if (type === 'kraftLight') bMat = kraftLightMat;
            else if (type === 'kraftDark') bMat = kraftDarkMat;
            else if (type === 'styrofoam') bMat = styroMat;
            else if (type === 'toteBlue') bMat = toteBlueMat;
            else if (type === 'toteSlate') bMat = toteSlateMat;
            else if (type === 'toteYellow') bMat = toteYellowMat;

            const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
            boxMesh.position.set(0, h / 2, 0);
            boxGroup.add(boxMesh);

            const isColdItem = type === 'styrofoam' || type === 'toteBlue';
            const defaultBoxData = {
                isBox: true,
                rackName: 'Walk-In Cold Storage Chamber',
                floor: 2,
                slot: 1,
                layer: 1,
                boxType: type,
                product: {
                    name: isColdItem ? 'Organic Whole Milk & Dairy Crates' : 'Chilled Cold-Chain Consumables',
                    category: isColdItem ? 'Refrigerated Dairy & Beverages' : 'Perishable Food Products',
                    sku: isColdItem ? 'COLD-DAIRY-107' : 'COLD-GEN-108',
                    dosage: 'Master Cold Shipper Pack',
                    batch: 'LOT-2026-CHILL01',
                    expiry: '2026-12-15',
                    stockQty: 2400,
                    storageTemp: '-4.0°C Chilled',
                    photo: ''
                },
                sku: isColdItem ? 'COLD-DAIRY-107' : 'COLD-GEN-108',
                batch: 'LOT-2026-CHILL01',
                expiry: '2026-12-15',
                storageTemp: '-4.0°C Chilled',
                ...customData
            };
            boxMesh.userData = defaultBoxData;
            boxGroup.userData = defaultBoxData;

            if (type === 'styrofoam') {
                const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h * 0.35, d + 0.01), coldStripeMat);
                stripe.position.set(0, h / 2, 0);
                stripe.userData = defaultBoxData;
                boxGroup.add(stripe);
            } else if (hasTape && type.startsWith('kraft')) {
                const topTape = new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, 0.01, d + 0.01), tapeMat);
                topTape.position.set(0, h + 0.005, 0);
                topTape.userData = defaultBoxData;
                boxGroup.add(topTape);

                const bLabel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, h * 0.4, 0.01), labelMat);
                bLabel.position.set(w * 0.2, h * 0.5, d / 2 + 0.005);
                bLabel.userData = defaultBoxData;
                boxGroup.add(bLabel);
            } else if (type.startsWith('tote')) {
                const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.03, d + 0.04), bMat);
                rim.position.set(0, h, 0);
                rim.userData = defaultBoxData;
                boxGroup.add(rim);
            }
            return boxGroup;
        };

        const createWhiteTub = (w = 0.9, h = 0.32, d = 0.62) => {
            const tubGroup = new THREE.Group();
            const tub = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whitePlasticMat);
            tub.position.set(0, h / 2, 0);
            tubGroup.add(tub);

            const tubRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.04, d + 0.08), whitePlasticMat);
            tubRim.position.set(0, h + 0.01, 0);
            tubGroup.add(tubRim);
            return tubGroup;
        };

        // 7. POPULATE ABUNDANT BOXES ACROSS ALL COLD STORAGE SHELVES
        // A. Left Shelving Boxes & Items (Rack 107 - Dairy)
        // Tier 1 (y = 0.47):
        const lTub1 = createWhiteTub(0.95, 0.34, 0.65);
        lTub1.position.set(-rw / 2 + 0.65, 0.47, -4.2);
        leftSectionGroup.add(lTub1);

        const lMasterBox1 = createCartonBox(0.7, 0.55, 0.55, 'kraftDark');
        lMasterBox1.position.set(-rw / 2 + 0.65, 0.47, -2.8);
        leftSectionGroup.add(lMasterBox1);

        const lToteStack1 = createCartonBox(0.65, 0.35, 0.5, 'toteBlue');
        lToteStack1.position.set(-rw / 2 + 0.65, 0.47, -1.5);
        leftSectionGroup.add(lToteStack1);

        // Tier 2 (y = 1.67):
        [
            { z: -4.5, type: 'kraft' },
            { z: -3.8, type: 'kraftLight' },
            { z: -3.1, type: 'styrofoam' },
            { z: -2.3, type: 'kraft' },
            { z: -1.6, type: 'toteYellow' },
            { z:  0.8, type: 'styrofoam' },
            { z:  1.6, type: 'kraft' },
            { z:  2.5, type: 'kraftLight' },
            { z:  3.3, type: 'toteBlue' }
        ].forEach(item => {
            const bx = createCartonBox(0.55, 0.38, 0.48, item.type);
            bx.position.set(-rw / 2 + 0.65, 1.67, item.z);
            leftSectionGroup.add(bx);
        });

        // Wrapped cheese blocks on left tier 2:
        [-0.5, 0.1].forEach((czPos, idx) => {
            const cheeseBlock = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.38), cheeseMat);
            cheeseBlock.position.set(-rw / 2 + 0.65 + (idx % 2 === 0 ? -0.12 : 0.12), 1.67 + 0.12, czPos);
            leftSectionGroup.add(cheeseBlock);
        });

        // Tier 3 (y = 2.87):
        [
            { z: -4.4, type: 'kraftLight' },
            { z: -3.6, type: 'styrofoam' },
            { z: -2.8, type: 'kraftDark' },
            { z:  0.6, type: 'kraft' },
            { z:  1.4, type: 'kraftLight' },
            { z:  2.3, type: 'toteSlate' },
            { z:  3.2, type: 'styrofoam' }
        ].forEach(item => {
            const bx = createCartonBox(0.55, 0.38, 0.48, item.type);
            bx.position.set(-rw / 2 + 0.65, 2.87, item.z);
            leftSectionGroup.add(bx);
        });

        // Food jars on left tier 3:
        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 3; col++) {
                const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 16), chromeMat);
                jar.position.set(-rw / 2 + 0.65 + (col - 1) * 0.26, 2.87 + 0.13 + row * 0.27, -1.8);
                leftSectionGroup.add(jar);
            }
        }

        // Tier 4 (y = 4.07):
        [-4.2, -3.2, -2.2, 0.8, 1.8, 2.8].forEach((zPos, idx) => {
            const bx = createCartonBox(0.52, 0.32, 0.45, idx % 2 === 0 ? 'kraft' : 'styrofoam');
            bx.position.set(-rw / 2 + 0.65, 4.07, zPos);
            leftSectionGroup.add(bx);
        });

        // B. Back Wall Dual-Bay Shelving Boxes (Rack 108 - Produce)
        // Left Rear Bay (-0.95, -rd/2 + 0.65):
        const bLBox1 = createCartonBox(0.7, 0.45, 0.55, 'kraftDark');
        bLBox1.position.set(-0.95, 0.47, -rd / 2 + 0.65);
        backSectionGroup.add(bLBox1);

        const bLBox2 = createCartonBox(0.65, 0.35, 0.5, 'styrofoam');
        bLBox2.position.set(-0.95, 1.67, -rd / 2 + 0.65);
        backSectionGroup.add(bLBox2);

        const bLBox3 = createCartonBox(0.65, 0.35, 0.5, 'kraftLight');
        bLBox3.position.set(-0.95, 2.87, -rd / 2 + 0.65);
        backSectionGroup.add(bLBox3);

        const bLBox4 = createCartonBox(0.6, 0.3, 0.45, 'toteYellow');
        bLBox4.position.set(-0.95, 4.07, -rd / 2 + 0.65);
        backSectionGroup.add(bLBox4);

        // Right Rear Bay (0.95, -rd/2 + 0.65):
        const bRBox2 = createCartonBox(0.65, 0.35, 0.5, 'kraft');
        bRBox2.position.set(0.95, 1.67, -rd / 2 + 0.65);
        backSectionGroup.add(bRBox2);

        const bRBox3 = createCartonBox(0.65, 0.35, 0.5, 'styrofoam');
        bRBox3.position.set(0.95, 2.87, -rd / 2 + 0.65);
        backSectionGroup.add(bRBox3);

        const bRBox4 = createCartonBox(0.65, 0.32, 0.5, 'kraftDark');
        bRBox4.position.set(0.95, 4.07, -rd / 2 + 0.65);
        backSectionGroup.add(bRBox4);

        // C. Right Shelving Boxes & Items (Rack 109 - Meats & Kegs)
        // Tier 1 (y = 0.47):
        const rTub1 = createWhiteTub(0.95, 0.34, 0.65);
        rTub1.position.set(rw / 2 - 0.65, 0.47, 2.8);
        rightSectionGroup.add(rTub1);

        const rMasterBox1 = createCartonBox(0.7, 0.55, 0.55, 'kraft');
        rMasterBox1.position.set(rw / 2 - 0.65, 0.47, -4.0);
        rightSectionGroup.add(rMasterBox1);

        const rTote1 = createCartonBox(0.65, 0.35, 0.5, 'toteSlate');
        rTote1.position.set(rw / 2 - 0.65, 0.47, -2.8);
        rightSectionGroup.add(rTote1);

        // Tier 2 (y = 1.67):
        [
            { z: -4.4, type: 'kraft' },
            { z: -3.5, type: 'styrofoam' },
            { z: -2.6, type: 'kraftLight' },
            { z: -1.7, type: 'toteBlue' },
            { z:  0.8, type: 'kraftDark' },
            { z:  1.7, type: 'styrofoam' },
            { z:  2.6, type: 'kraft' },
            { z:  3.4, type: 'toteYellow' }
        ].forEach(item => {
            const bx = createCartonBox(0.55, 0.38, 0.48, item.type);
            bx.position.set(rw / 2 - 0.65, 1.67, item.z);
            rightSectionGroup.add(bx);
        });

        // Tier 3 (y = 2.87):
        // Clear Acrylic Produce Storage Container with Fresh Greens (Matching Photo 2)
        const clearProduceBox = new THREE.Group();
        clearProduceBox.position.set(rw / 2 - 0.65, 2.87, -4.2);

        const clearOuter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.62), clearAcrylicMat);
        clearOuter.position.set(0, 0.17, 0);
        clearProduceBox.add(clearOuter);

        for (let g = 0; g < 6; g++) {
            const green = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), produceMat);
            green.scale.set(1.2, 0.7, 1.2);
            green.position.set((g % 3 - 1) * 0.24, 0.14, Math.floor(g / 3) * 0.22 - 0.11);
            clearProduceBox.add(green);
        }
        rightSectionGroup.add(clearProduceBox);

        [
            { z: -3.0, type: 'kraftLight' },
            { z: -2.1, type: 'styrofoam' },
            { z:  0.8, type: 'kraft' },
            { z:  1.7, type: 'toteBlue' },
            { z:  2.6, type: 'kraftDark' },
            { z:  3.4, type: 'styrofoam' }
        ].forEach(item => {
            const bx = createCartonBox(0.55, 0.38, 0.48, item.type);
            bx.position.set(rw / 2 - 0.65, 2.87, item.z);
            rightSectionGroup.add(bx);
        });

        // Tier 4 (y = 4.07):
        const rTubTop = createWhiteTub(0.95, 0.34, 0.65);
        rTubTop.position.set(rw / 2 - 0.65, 4.07, -4.2);
        rightSectionGroup.add(rTubTop);

        [-3.0, -2.0, 0.8, 1.8, 2.8].forEach((zPos, idx) => {
            const bx = createCartonBox(0.52, 0.32, 0.45, idx % 2 === 0 ? 'kraft' : 'kraftLight');
            bx.position.set(rw / 2 - 0.65, 4.07, zPos);
            rightSectionGroup.add(bx);
        });

        // 8. EXACTLY 4 HEAVY INDUSTRIAL STAINLESS STEEL CONTAINERS (On Bottom Decks)
        const createSteelContainer = () => {
            const cont = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 24), shinySteelMat);
            body.position.set(0, 0.45, 0);
            cont.add(body);

            [-0.15, 0.15].forEach(hy => {
                const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.02, 8, 24), chromeMat);
                hoop.rotation.x = Math.PI / 2;
                hoop.position.set(0, 0.45 + hy, 0);
                cont.add(hoop);
            });

            const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.05, 24), chromeMat);
            lid.position.set(0, 0.9, 0);
            cont.add(lid);

            const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 16), chromeMat);
            handle.position.set(0, 0.95, 0);
            cont.add(handle);
            return cont;
        };

        const contPositions = [
            { x: -rw / 2 + 0.65, z: 0.2, group: leftSectionGroup },
            { x: -rw / 2 + 0.65, z: 2.2, group: leftSectionGroup },
            { x:  rw / 2 - 0.65, z: -1.5, group: rightSectionGroup },
            { x:  0.95,          z: -rd / 2 + 0.65, group: backSectionGroup } // Back right bay tier 1
        ];

        contPositions.forEach(cp => {
            const sCont = createSteelContainer();
            sCont.position.set(cp.x, 0.47, cp.z);
            cp.group.add(sCont);
        });

        // 9. STAGED PALLET WITH INTAKE CARTONS OUTSIDE COLD ROOM ENTRANCE
        const intakePallet = new THREE.Group();
        intakePallet.position.set(rw * 0.4, 0, rd / 2 + 1.6);

        const pWood = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.2), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }));
        pWood.position.set(0, 0.07, 0);
        intakePallet.add(pWood);

        const pBox1 = createCartonBox(0.5, 0.4, 0.5, 'styrofoam');
        pBox1.position.set(-0.25, 0.14, -0.25);
        intakePallet.add(pBox1);

        const pBox2 = createCartonBox(0.5, 0.4, 0.5, 'kraft');
        pBox2.position.set(0.25, 0.14, -0.25);
        intakePallet.add(pBox2);

        const pBox3 = createCartonBox(0.5, 0.4, 0.5, 'kraftLight');
        pBox3.position.set(-0.25, 0.14, 0.25);
        intakePallet.add(pBox3);

        const pBox4 = createCartonBox(0.5, 0.4, 0.5, 'toteBlue');
        pBox4.position.set(0.25, 0.14, 0.25);
        intakePallet.add(pBox4);

        walkInGroup.add(intakePallet);

        // 10. INTERACTIVE OBJECT INSTANCES FOR WALK-IN COLD ROOM BAYS (107, 108, 109)
        const coldLeftData = {
            id: 107,
            name: 'Cold Storage Shelf L-107 (Chilled Dairy)',
            zone: 'Cold Storage',
            capacity: 2200,
            status: 'Operational',
            location: 'Walk-In Cold Chamber / Bay A (Left)',
            products: getProductsForRack(107, 'WH-GEN-01')
        };
        const coldLeftInstance = {
            id: 107,
            data: coldLeftData,
            getGroup: () => leftSectionGroup,
            setHighlight: (h) => {}
        };

        const coldBackData = {
            id: 108,
            name: 'Cold Storage Vault B-108 (Fresh Produce)',
            zone: 'Cold Storage',
            capacity: 2200,
            status: 'Operational',
            location: 'Walk-In Cold Chamber / Bay B (Rear Vault)',
            products: getProductsForRack(108, 'WH-GEN-01')
        };
        const coldBackInstance = {
            id: 108,
            data: coldBackData,
            getGroup: () => backSectionGroup,
            setHighlight: (h) => {}
        };

        const coldRightData = {
            id: 109,
            name: 'Cold Storage Shelf R-109 (Chilled Meats & Beverages)',
            zone: 'Cold Storage',
            capacity: 2400,
            status: 'Operational',
            location: 'Walk-In Cold Chamber / Bay C (Right)',
            products: getProductsForRack(109, 'WH-GEN-01')
        };
        const coldRightInstance = {
            id: 109,
            data: coldRightData,
            getGroup: () => rightSectionGroup,
            setHighlight: (h) => {}
        };

        const coldChamberData = {
            id: 'cold_chamber_01',
            name: 'Walk-In Cold Storage Chamber (Zone C)',
            type: 'cold_room',
            zone: 'Cold Storage',
            status: 'Active (Optimal Cooling)',
            temp: isFrozen ? -25.2 : -4.1,
            targetTemp: isFrozen ? -26.0 : -5.0,
            humidity: isFrozen ? 68 : 86,
            fansRunning: true,
            doorOpen: true,
            defrostActive: false,
            compliance: 'GDP / FDA Class II Certified (100% Compliant)',
            capacity: 6800,
            location: 'Zone C - Chilled & Deep Freeze Sector'
        };
        const coldChamberInstance = {
            id: 'cold_chamber_01',
            data: coldChamberData,
            getGroup: () => walkInGroup,
            setHighlight: (h) => {},
            setTemperature: (t) => {
                coldChamberData.temp = t;
                coldChamberData.targetTemp = t - 1.0;
            },
            toggleDoor: () => {
                coldChamberData.doorOpen = !coldChamberData.doorOpen;
                if (doorGroup) doorGroup.rotation.y = coldChamberData.doorOpen ? 1.48 : 0;
            },
            toggleFans: () => {
                coldChamberData.fansRunning = !coldChamberData.fansRunning;
            }
        };

        // Attach userData.instance recursively so clicking any mesh in the cold bays selects the item
        leftSectionGroup.userData = { instance: coldLeftInstance, id: 107, type: 'rack' };
        backSectionGroup.userData = { instance: coldBackInstance, id: 108, type: 'rack' };
        rightSectionGroup.userData = { instance: coldRightInstance, id: 109, type: 'rack' };
        intakePallet.userData = { instance: coldLeftInstance, id: 107, type: 'rack' };

        // Walk-in structure (walls, floor, chiller, evaporator, door) points to Cold Chamber controller
        walkInGroup.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        floorMesh.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        leftWall.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        backWall.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        rightWall.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        chillerBox.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        doorGroup.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };
        evapGroup.userData = { instance: coldChamberInstance, id: 'cold_chamber_01', type: 'cold_room' };

        // Register in objectsMap for selection, zone highlighting, and focus
        this.objectsMap.set('rack_107', coldLeftInstance);
        this.objectsMap.set('rack_108', coldBackInstance);
        this.objectsMap.set('rack_109', coldRightInstance);
        this.objectsMap.set('cold_chamber_01', coldChamberInstance);

        // 11. CRISP CLEANROOM DAYLIGHT CEILING ILLUMINATION
        const interiorLight1 = new THREE.PointLight(0xf8fafc, 2.8, 16.0);
        interiorLight1.position.set(0, rh - 0.8, -3.5);
        walkInGroup.add(interiorLight1);

        const interiorLight2 = new THREE.PointLight(0xf8fafc, 2.8, 16.0);
        interiorLight2.position.set(0, rh - 0.8, 2.5);
        walkInGroup.add(interiorLight2);

        // Cold Cyan Ambient Glow at Doorway
        const doorGlow = new THREE.PointLight(0x38bdf8, 1.8, 10.0);
        doorGlow.position.set(rw * 0.25, 2.5, rd / 2 + 1.2);
        walkInGroup.add(doorGlow);

        this.specialFeaturesGroup.add(walkInGroup);
    }

    /**
     * Persists only the currently active warehouse's layout to local isolated storage.
     */
    persistCurrentWarehouseLayout() {
        const configs = [];
        for (let [key, obj] of this.objectsMap.entries()) {
            if (key.startsWith('rack_') && obj instanceof RackObject) {
                const group = obj.getGroup();
                const data = obj.data || {};
                configs.push({
                    id: obj.id,
                    name: data.name || group.name || 'Pallet Rack',
                    zone: data.zone || 'Storage A',
                    capacity: data.capacity || 2000,
                    status: data.status || 'Operational',
                    location: data.location || 'Aisle Corridor',
                    length: data.length,
                    width: data.width,
                    height: data.height,
                    numTiers: data.numTiers || data.tiers,
                    tiers: data.numTiers || data.tiers,
                    boxType: data.boxType,
                    boxDensity: data.boxDensity,
                    slots: data.slots,
                    pos: {
                        x: group.position.x,
                        y: group.position.y,
                        z: group.position.z
                    },
                    rotY: group.rotation.y
                });
            }
        }

        try {
            localStorage.setItem(`omnistock_layout_${this.currentWarehouseCode}`, JSON.stringify(configs));
            console.log(`[WarehouseScene] Persisted ${configs.length} racks for warehouse ${this.currentWarehouseCode}.`);
        } catch (e) {
            console.warn('[WarehouseScene] Error persisting layout:', e);
        }
    }

    getObjectById(key) {
        return this.objectsMap.get(key);
    }

    getAllObjects() {
        return Array.from(this.objectsMap.values());
    }

    getZoneKey(inputKey) {
        if (!inputKey) return null;
        const s = String(inputKey).toLowerCase().trim();
        if (s.includes('storage-a') || s.includes('zone-a') || s === 'a' || s.endsWith(' a') || s.includes('zone a') || s.includes('storage a') || s.includes('iso 7') || s.includes('cleanroom')) {
            return 'storage-a';
        }
        if (s.includes('storage-b') || s.includes('zone-b') || s === 'b' || s.endsWith(' b') || s.includes('zone b') || s.includes('storage b') || s.includes('ambient')) {
            return 'storage-b';
        }
        if (s.includes('cold') || s.includes('chill') || s.includes('frost') || s.includes('freez') || s.includes('cryo') || s === 'c' || s.endsWith(' c')) {
            return 'cold';
        }
        if (s.includes('bulk') || s.includes('silo') || s.includes('staging') || s.includes('reserve') || s === 'd' || s.endsWith(' d')) {
            return 'bulk';
        }
        return s;
    }

    createZoneHighlights() {
        // Clear previous zone highlights
        Object.values(this.zoneHighlights).forEach(g => {
            if (g && g.parent) g.parent.remove(g);
        });
        this.zoneHighlights = {};

        const zoneDefs = [
            { key: 'storage-a', label: 'ZONE A · HIGH-BAY STORAGE', cx: -11.0, color: 0x3b82f6 },
            { key: 'storage-b', label: 'ZONE B · STORAGE AISLE',    cx:  -4.5, color: 0x0ea5e9 },
            { key: 'cold',      label: 'COLD STORAGE · CLIMATE',    cx:   2.0, color: 0x06b6d4 },
            { key: 'bulk',      label: 'BULK STORAGE · RESERVE',    cx:   8.5, color: 0x8b5cf6 }
        ];
        const zFrom = -8.6;
        const zTo = 4.6;
        const halfW = 1.6;

        zoneDefs.forEach(def => {
            const group = new THREE.Group();
            group.name = `Zone_Highlight_${def.key}`;

            const borderMat = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.95 });
            const thickness = 0.22;
            const borderHeight = 0.12;

            const zEdgeGeo = new THREE.BoxGeometry(thickness, borderHeight, zTo - zFrom);
            const zEdge1 = new THREE.Mesh(zEdgeGeo, borderMat);
            zEdge1.position.set(def.cx - halfW, borderHeight / 2 + 0.02, (zFrom + zTo) / 2);
            group.add(zEdge1);

            const zEdge2 = new THREE.Mesh(zEdgeGeo, borderMat);
            zEdge2.position.set(def.cx + halfW, borderHeight / 2 + 0.02, (zFrom + zTo) / 2);
            group.add(zEdge2);

            const xEdgeGeo = new THREE.BoxGeometry(halfW * 2, borderHeight, thickness);
            const xEdge1 = new THREE.Mesh(xEdgeGeo, borderMat);
            xEdge1.position.set(def.cx, borderHeight / 2 + 0.02, zFrom);
            group.add(xEdge1);

            const xEdge2 = new THREE.Mesh(xEdgeGeo, borderMat);
            xEdge2.position.set(def.cx, borderHeight / 2 + 0.02, zTo);
            group.add(xEdge2);

            const fill = new THREE.Mesh(
                new THREE.PlaneGeometry(halfW * 2, zTo - zFrom),
                new THREE.MeshBasicMaterial({
                    color: def.color,
                    transparent: true,
                    opacity: 0.35,
                    side: THREE.DoubleSide,
                    depthWrite: false
                })
            );
            fill.rotation.x = -Math.PI / 2;
            fill.position.set(def.cx, 0.08, (zFrom + zTo) / 2);
            group.add(fill);

            group.visible = false;
            this.scene.add(group);
            this.zoneHighlights[def.key] = group;
        });
    }

    highlightZone(key) {
        if (!this.zoneHighlights) return;
        Object.values(this.zoneHighlights).forEach(g => { if (g) g.visible = false; });
        if (!key) return;
        const norm = this.getZoneKey(key);
        if (norm && this.zoneHighlights[norm]) {
            this.zoneHighlights[norm].visible = true;
        } else if (key && this.zoneHighlights[key]) {
            this.zoneHighlights[key].visible = true;
        }
    }

    focusZone(key, cameraController = null) {
        const norm = this.getZoneKey(key);
        this.highlightZone(norm);

        const cameraPositions = {
            'storage-a': { target: { x: -11.0, y: 2.0, z: -1.5 }, camera: { x: -5.5, y: 7.0, z: 5.0 } },
            'storage-b': { target: { x:  -4.5, y: 2.0, z: -1.5 }, camera: { x:  1.0, y: 7.0, z: 5.0 } },
            'cold':      { target: { x:   2.0, y: 2.0, z: -1.5 }, camera: { x:  7.5, y: 7.0, z: 5.0 } },
            'bulk':      { target: { x:   8.5, y: 2.0, z: -1.5 }, camera: { x: 14.0, y: 7.0, z: 5.0 } }
        };

        const targetCam = cameraPositions[norm] || cameraPositions['storage-a'];
        if (cameraController && targetCam) {
            cameraController.viewFrom(targetCam.target, targetCam.camera);
        }
    }

    /**
     * Real-time animation loop hook for specialized dynamic systems:
     * - Spins commercial evaporator cooling fan blades at high RPM
     * - Drifts and swirls sub-zero cold vapor / frost mist particles
     */
    update(delta = 0.016) {
        // 1. Evaporator Cooler Fans high-speed rotation
        if (this.refrigerationFans && this.refrigerationFans.length > 0) {
            const spinSpeed = delta * 14.0;
            this.refrigerationFans.forEach(fan => {
                if (fan.rotation) {
                    fan.rotation.y += spinSpeed;
                    fan.rotation.z += spinSpeed;
                }
            });
        }

        // 2. Sub-zero cold mist & vapor cloud particle dynamics
        if (this.coldMistParticles && this.coldMistParticles.length > 0) {
            const time = performance.now() * 0.0015;
            this.coldMistParticles.forEach((mist, idx) => {
                if (mist.userData) {
                    // Drift downwards slightly then cycle
                    mist.position.y -= delta * mist.userData.speed;
                    mist.position.x += Math.sin(time + mist.userData.offset) * 0.005;
                    mist.position.z += Math.cos(time + mist.userData.offset) * 0.005;

                    if (mist.position.y < 1.2) {
                        mist.position.y = mist.userData.baseY;
                    }
                }
            });
        }
    }

    getAllObjects() {
        return Array.from(this.objectsMap.values());
    }

    getObjectById(id) {
        if (!id) return null;
        if (this.objectsMap.has(id)) return this.objectsMap.get(id);
        if (this.objectsMap.has(`rack_${id}`)) return this.objectsMap.get(`rack_${id}`);
        return null;
    }
}


