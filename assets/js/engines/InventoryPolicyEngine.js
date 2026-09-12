/**
 * engines/InventoryPolicyEngine.js
 *
 * Implements WES operational constraints, temperature profiling, segregation, and picking policies.
 */
class InventoryPolicyEngine {
    constructor() {
        this.policies = {
            COLD_CHAIN: 'Cold Chain Match',
            CHEMICAL_SEGREGATION: 'Hazard Segregation',
            FRAGILE_PLACEMENT: 'Fragile Height Limit'
        };

        // Configurable policy thresholds (can be overridden via setConfig).
        this.config = {
            coldMaxTemp: 8,            // °C: Cold products must be in zones <= this
            frozenMaxTemp: -10,        // °C: Frozen products must be in zones <= this
            officeMinDistance: 15,     // m: minimum distance hazardous zones must keep from Office zones
            fragileMaxHeight: 2.5,     // m: maximum slot height for fragile items
            hazardAllowedZoneTypes: ['Bulk Storage', 'Cold Storage']
        };
    }

    /**
     * Override policy thresholds.
     * @param {Object} overrides - Partial config object.
     */
    setConfig(overrides = {}) {
        Object.assign(this.config, overrides || {});
    }

    /**
     * Checks if storing a product in a specific zone/slot complies with active policies.
     * @param {Object} product - Product properties.
     * @param {Object} slot - Target slot entity.
     * @param {Object} zone - Target zone object.
     * @param {Object[]} allZones - List of all zones in the warehouse (for distance/segregation checks).
     * @returns {Object} { complies: boolean, reason: string }
     */
    evaluateStoragePolicy(product, slot, zone, allZones = []) {
        const cfg = this.config;

        // 1. Cold Chain Verification
        if (product.temperature_requirement && product.temperature_requirement !== 'Ambient') {
            const zoneTemp = zone.constraints?.temperature ?? 20;
            if (product.temperature_requirement === 'Cold' && zoneTemp > cfg.coldMaxTemp) {
                return { complies: false, reason: `Cold Chain Violation: Product requires cold storage, but Zone "${zone.name}" is ${zoneTemp}°C (max ${cfg.coldMaxTemp}°C).` };
            }
            if (product.temperature_requirement === 'Frozen' && zoneTemp > cfg.frozenMaxTemp) {
                return { complies: false, reason: `Frozen Chain Violation: Product requires frozen storage, but Zone "${zone.name}" is ${zoneTemp}°C (max ${cfg.frozenMaxTemp}°C).` };
            }
        }

        // 2. Chemical/Hazard Segregation
        if (product.hazard_classification && product.hazard_classification !== 'None') {
            // Flammable/Toxic chemicals must be in designated Bulk Storage or Chemical zones.
            if (!cfg.hazardAllowedZoneTypes.includes(zone.type)) {
                return { complies: false, reason: `Hazard Restriction: Flammable/Toxic materials must be placed in ${cfg.hazardAllowedZoneTypes.join(' or ')} zones, not "${zone.type}".` };
            }

            // Chemical segregation: should not be adjacent to "Office" or safety corridors.
            const officeZones = allZones.filter(z => z.type === 'Office');
            for (const office of officeZones) {
                // Compute distance from center
                const dx = zone.geometry.center.x - office.geometry.center.x;
                const dz = zone.geometry.center.z - office.geometry.center.z;
                const distance = Math.sqrt(dx * dx + dz * dz);
                if (distance < cfg.officeMinDistance) {
                    return { complies: false, reason: `Hazard Segregation Failure: Zone "${zone.name}" containing hazardous items is too close to Office "${office.name}" (${distance.toFixed(1)}m, requires >${cfg.officeMinDistance}m).` };
                }
            }
        }

        // 3. Fragility Height Limit
        if (product.fragile) {
            // Fragile items should be stored at lower shelves (e.g. Y <= 2.5 meters) for safe handling.
            const slotHeight = slot.transform.position.y;
            if (slotHeight > cfg.fragileMaxHeight) {
                return { complies: false, reason: `Fragility Stacking Alert: Fragile items must be stored on lower levels (height <= ${cfg.fragileMaxHeight}m). Slot height is ${slotHeight.toFixed(1)}m.` };
            }
        }

        return { complies: true, reason: 'Complies with storage policies.' };
    }

    /**
     * Identifies compliant batches for selection based on picking strategy (FIFO, LIFO, FEFO).
     * @param {string} strategy - FIFO, LIFO, or FEFO.
     * @param {Object[]} batches - List of batch rows.
     * @returns {Object[]} Sorted list of batches (highest priority first).
     */
    evaluatePickingStrategy(strategy, batches) {
        if (!batches || batches.length === 0) return [];
        const sorted = [...batches];

        switch (strategy) {
            case 'FEFO': // First Expired, First Out
                sorted.sort((a, b) => {
                    const dateA = a.expiry_date ? new Date(a.expiry_date).getTime() : Infinity;
                    const dateB = b.expiry_date ? new Date(b.expiry_date).getTime() : Infinity;
                    return dateA - dateB;
                });
                break;

            case 'LIFO': // Last In, First Out
                sorted.sort((a, b) => {
                    const dateA = a.manufacture_date ? new Date(a.manufacture_date).getTime() : 0;
                    const dateB = b.manufacture_date ? new Date(b.manufacture_date).getTime() : 0;
                    return dateB - dateA; // descending
                });
                break;

            case 'FIFO': // First In, First Out (Default)
            default:
                sorted.sort((a, b) => {
                    const dateA = a.manufacture_date ? new Date(a.manufacture_date).getTime() : Infinity;
                    const dateB = b.manufacture_date ? new Date(b.manufacture_date).getTime() : Infinity;
                    return dateA - dateB; // ascending
                });
                break;
        }

        return sorted;
    }
}

window.InventoryPolicyEngine = new InventoryPolicyEngine();
