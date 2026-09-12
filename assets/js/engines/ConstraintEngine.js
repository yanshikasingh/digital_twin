/**
 * engines/ConstraintEngine.js
 *
 * Enforces architectural, safety, and placement rules.
 */
class ConstraintEngine {
    /**
     * Validate if an entity's bounding box satisfies all layout constraints.
     * @param {Object} entity - The entity layout specifications.
     * @param {Object} state - Current global application state.
     * @returns {Object} { valid: boolean, message: string }
     */
    static validateEntity(entity, state) {
        const whLength = state.dimensions.length;
        const whWidth = state.dimensions.width;

        // Extract transform & geometry
        const pos = entity.transform.position;
        const geom = entity.geometry;

        // Calculate simplified bounding limits
        const halfL = geom.length / 2;
        const halfW = geom.width / 2;

        const minX = pos.x - halfL;
        const maxX = pos.x + halfL;
        const minZ = pos.z - halfW;
        const maxZ = pos.z + halfW;

        // 1. Boundary checking
        if (minX < 0 || maxX > whLength || minZ < 0 || maxZ > whWidth) {
            return {
                valid: false,
                message: `Placement violates warehouse boundaries (Length: ${whLength}m, Width: ${whWidth}m).`
            };
        }

        // 2. Collision checking with other active entities
        if (window.LayoutEngine) {
            const currentEntities = window.LayoutEngine.getEntities();
            
            // Build temporary BoundingBox
            const entityBox = new BoundingBox(
                new Vector3(minX, pos.y, minZ),
                new Vector3(maxX, pos.y + geom.height, maxZ)
            );

            for (const other of currentEntities) {
                if (other.id === entity.id) continue;
                
                const oPos = other.transform.position;
                const oGeom = other.geometry;
                const oHalfL = oGeom.length / 2;
                const oHalfW = oGeom.width / 2;

                const otherBox = new BoundingBox(
                    new Vector3(oPos.x - oHalfL, oPos.y, oPos.z - oHalfW),
                    new Vector3(oPos.x + oHalfL, oPos.y + oGeom.height, oPos.z + oHalfW)
                );

                if (entityBox.intersectsBox(otherBox)) {
                    return {
                        valid: false,
                        message: `Collision detected with entity: "${other.metadata.name || other.id}".`
                    };
                }
            }
        }

        return { valid: true, message: 'Valid positioning.' };
    }
}

window.ConstraintEngine = ConstraintEngine;
