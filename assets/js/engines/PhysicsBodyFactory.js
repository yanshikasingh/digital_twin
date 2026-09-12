/**
 * engines/PhysicsBodyFactory.js
 *
 * Factory for building simplified, efficient physics bodies for warehouse entities.
 * Ensures static structures (floor, walls, racks, shelves, docks, charging stations)
 * use low-overhead shapes, while dynamic objects (vehicles, products, pallets) and
 * kinematic objects (workers, conveyors) receive proper physics material mappings.
 */
class PhysicsBodyFactoryClass {

    /**
     * Create a body in PhysicsEngine for the given entity/item.
     * @param {Object} entity - The layout entity or WES item
     * @param {string} [typeHint] - Optional override for type ('rack', 'shelf', 'vehicle', 'worker', 'product', etc.)
     * @returns {CANNON.Body|null}
     */
    createBodyForEntity(entity, typeHint) {
        if (!window.PhysicsEngine || !window.CANNON) return null;

        const type = (typeHint || entity.type || '').toLowerCase();
        const id = entity.id;

        // ── Collision-body scope guard (Phase 2) ────────────────────────
        // Only entity types that actually need a collision volume get a body.
        // Static structure surfaces are covered by the single simplified rack
        // box plus the 4 warehouse wall bodies, so shelf/slot/zone/unknown
        // entities are skipped entirely — avoids hundreds of redundant thin
        // slab boxes per rack on large layouts.
        // (Re-enable shelf slabs later only when products become dynamic.)
        const physicsTypes = [
            'rack',
            'wall', 'boundary',
            'vehicle', 'forklift', 'agv',
            'worker',
            'product', 'box', 'carton',
            'pallet',
            'conveyor',
            'dock', 'charging'
        ];
        if (!physicsTypes.includes(type)) return null;

        // Ensure clean state (remove existing body if any)
        PhysicsEngine.removeBody(id);

        if (type === 'rack') {
            return this.createRackBody(entity);
        } else if (type === 'wall' || type === 'boundary') {
            return this.createWallBody(entity);
        } else if (type === 'vehicle' || type === 'forklift' || type === 'agv') {
            return this.createVehicleBody(entity);
        } else if (type === 'worker') {
            return this.createWorkerBody(entity);
        } else if (type === 'product' || type === 'box' || type === 'carton') {
            return this.createProductBody(entity);
        } else if (type === 'pallet') {
            return this.createPalletBody(entity);
        } else if (type === 'conveyor') {
            return this.createConveyorBody(entity);
        } else if (type === 'dock' || type === 'charging') {
            return this.createStaticFixtureBody(entity);
        }

        // Generic fallback box
        return this.createGenericBoxBody(entity);
    }

    /**
     * SIMPLIFIED RACK BODY OPTIMIZATION:
     * Represents a rack as a SINGLE simplified box bounding volume.
     * Prevents thousands of unnecessary post/beam collision bodies for large warehouses.
     */
    createRackBody(rack) {
        const pos = rack.transform?.position || { x: 0, y: 0, z: 0 };
        const rot = rack.transform?.rotation || { x: 0, y: 0, z: 0 };
        const geom = rack.geometry || { length: 2.5, width: 1.1, height: 4.0 };

        const l = geom.length || 2.5;
        const w = geom.width || 1.1;
        const h = geom.height || 4.0;

        // Half extents for CANNON.Box
        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        // Center Y is half of total height above ground
        const centerPos = {
            x: pos.x,
            y: (pos.y || 0) + h / 2,
            z: pos.z
        };

        const quat = new THREE.Quaternion();
        quat.setFromEuler(new THREE.Euler(rot.x || 0, rot.y || 0, rot.z || 0, 'YXZ'));

        return PhysicsEngine.createStaticBody(rack.id, shape, centerPos, quat, 'metal');
    }

    /**
     * Shelf levels are thin static slab boxes.
     */
    createShelfBody(shelf) {
        const pos = shelf.transform?.position || { x: 0, y: 0, z: 0 };
        const rot = shelf.transform?.rotation || { x: 0, y: 0, z: 0 };
        const geom = shelf.geometry || { length: 2.4, width: 1.0, height: 0.1 };

        const l = geom.length || 2.4;
        const w = geom.width || 1.0;
        const h = geom.height || 0.1;

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        const quat = new THREE.Quaternion();
        quat.setFromEuler(new THREE.Euler(rot.x || 0, rot.y || 0, rot.z || 0, 'YXZ'));

        return PhysicsEngine.createStaticBody(shelf.id, shape, pos, quat, 'metal');
    }

    /**
     * Boundary wall segment (static box).
     */
    createWallBody(wall) {
        const pos = wall.position || { x: 0, y: 0, z: 0 };
        const geom = wall.geometry || { length: 10, width: 0.3, height: 6 };

        const halfExtents = new CANNON.Vec3(geom.length / 2, geom.height / 2, geom.width / 2);
        const shape = new CANNON.Box(halfExtents);

        const centerPos = { x: pos.x, y: geom.height / 2, z: pos.z };
        return PhysicsEngine.createStaticBody(wall.id, shape, centerPos, null, 'concrete');
    }

    /**
     * Forklift / AGV dynamic bounding box body.
     */
    createVehicleBody(vehicle) {
        const pos = {
            x: parseFloat(vehicle.current_x || vehicle.transform?.position?.x || 0),
            y: 0.8,
            z: parseFloat(vehicle.current_z || vehicle.transform?.position?.z || 0)
        };

        const isForklift = (vehicle.vehicle_type || '').toLowerCase().includes('forklift');
        const mass = isForklift ? 800 : 200;

        // Bounding box dimensions
        const l = isForklift ? 2.4 : 1.6;
        const w = isForklift ? 1.2 : 1.0;
        const h = isForklift ? 1.8 : 0.8;

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createDynamicBody(vehicle.id, shape, mass, pos, null, 'rubber', {
            type: 'vehicle', // for dynamic-body capacity prioritisation
            allowSleep: false, // vehicles do not sleep when active
            linearDamping: 0.4,
            angularDamping: 0.6
        });
    }

    /**
     * Worker kinematic cylinder collision body.
     * Controlled externally via movement engine, NOT launched by forces.
     */
    createWorkerBody(worker) {
        const pos = {
            x: parseFloat(worker.current_x || worker.transform?.position?.x || 0),
            y: 0.9,
            z: parseFloat(worker.current_z || worker.transform?.position?.z || 0)
        };

        const radius = 0.4;
        const height = 1.8;

        // Cylinder along Y axis
        const shape = new CANNON.Cylinder(radius, radius, height, 8);

        return PhysicsEngine.createKinematicBody(worker.id, shape, pos, null, 'rubber');
    }

    /**
     * Product / carton dynamic box body. Allows sleeping upon settling.
     */
    createProductBody(product) {
        const pos = product.position || { x: 0, y: 0.5, z: 0 };
        const l = parseFloat(product.depth || product.geometry?.length || 0.4);
        const w = parseFloat(product.width || product.geometry?.width || 0.4);
        const h = parseFloat(product.height || product.geometry?.height || 0.4);

        const mass = parseFloat(product.weight || 15); // 15kg default

        const halfExtents = new CANNON.Vec3(w / 2, h / 2, l / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createDynamicBody(product.id, shape, mass, pos, null, 'cardboard', {
            type: 'product', // for dynamic-body capacity prioritisation
            allowSleep: true,
            linearDamping: 0.5,
            angularDamping: 0.5
        });
    }

    /**
     * Pallet dynamic box body.
     */
    createPalletBody(pallet) {
        const pos = pallet.position || { x: 0, y: 0.1, z: 0 };
        const l = 1.2;
        const w = 1.0;
        const h = 0.15;
        const mass = 25; // kg

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createDynamicBody(pallet.id, shape, mass, pos, null, 'wood', {
            type: 'pallet', // for dynamic-body capacity prioritisation
            allowSleep: true,
            linearDamping: 0.4,
            angularDamping: 0.4
        });
    }

    /**
     * Conveyor segment kinematic body.
     */
    createConveyorBody(conveyor) {
        const pos = conveyor.position || { x: 0, y: 0.5, z: 0 };
        const l = conveyor.length || 5.0;
        const w = conveyor.width || 0.8;
        const h = conveyor.height || 0.6;

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createKinematicBody(conveyor.id, shape, pos, null, 'metal');
    }

    /**
     * Docks, Charging Stations (static fixtures).
     */
    createStaticFixtureBody(fixture) {
        const pos = fixture.position || { x: fixture.location_x || 0, y: 0.5, z: fixture.location_z || 0 };
        const l = fixture.length || 2.0;
        const w = fixture.width || 2.0;
        const h = fixture.height || 1.0;

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createStaticBody(fixture.id, shape, pos, null, 'metal');
    }

    /**
     * Fallback generic box body.
     */
    createGenericBoxBody(entity) {
        const pos = entity.transform?.position || { x: 0, y: 0.5, z: 0 };
        const geom = entity.geometry || { length: 1, width: 1, height: 1 };

        const l = geom.length || 1.0;
        const w = geom.width || 1.0;
        const h = geom.height || 1.0;

        const halfExtents = new CANNON.Vec3(l / 2, h / 2, w / 2);
        const shape = new CANNON.Box(halfExtents);

        return PhysicsEngine.createStaticBody(entity.id, shape, pos, null, 'concrete');
    }
}

window.PhysicsBodyFactory = new PhysicsBodyFactoryClass();
