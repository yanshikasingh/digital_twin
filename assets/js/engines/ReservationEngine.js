/**
 * engines/ReservationEngine.js
 *
 * Handles logical and database reservations of inventory slots before physical picking.
 */
class ReservationEngine {
    constructor() {
        this.activeReservations = [];
    }

    /**
     * Set the current active reservations array (typically populated during warehouse initialization).
     * @param {Object[]} reservations 
     */
    setReservations(reservations) {
        this.activeReservations = reservations || [];
        this.sweepExpired();
    }

    /**
     * Releases reservations whose expiry timestamp has passed.
     * @returns {Promise<number>} Number of reservations released.
     */
    async sweepExpired() {
        const now = Date.now();
        const expired = this.activeReservations.filter(r =>
            r.expires_at && new Date(r.expires_at).getTime() < now
        );
        let releasedCount = 0;
        for (const res of expired) {
            const ok = await this.releaseReservation(res.id);
            if (ok) releasedCount++;
        }
        if (releasedCount > 0 && window.Logger) {
            Logger.warn(`[ReservationEngine] Released ${releasedCount} expired reservation(s).`);
        }
        return releasedCount;
    }

    /**
     * Reserves stock in a slot for a product.
     * @param {string} sku - Product SKU code.
     * @param {string} slotId - Slot entity identifier.
     * @param {number} quantity - Quantity to lock.
     * @param {string} orderId - Order identifier (optional).
     * @param {string} expiresAt - Expiry datetime string (optional).
     * @returns {Promise<Object|null>} Reservation object or null on failure.
     */
    async reserveStock(sku, slotId, quantity, orderId = null, expiresAt = null) {
        try {
            const res = await fetch('api.php/v1/inventory-reservations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    product_id: sku,
                    slot_id: slotId,
                    reserved_quantity: quantity,
                    order_id: orderId,
                    expires_at: expiresAt
                })
            });
            const data = await res.json();

            if (data.status === 'success') {
                const newRes = {
                    id: data.reservation_id,
                    product_id: sku,
                    slot_id: slotId,
                    reserved_quantity: quantity,
                    order_id: orderId,
                    expires_at: expiresAt || new Date(Date.now() + 2 * 3600000).toISOString()
                };
                this.activeReservations.push(newRes);
                
                if (window.EventBus) {
                    window.EventBus.publish('inventory:reservation:created', newRes);
                }
                return newRes;
            }
            return null;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[ReservationEngine] Reservation failed:`, err);
            }
            return null;
        }
    }

    /**
     * Releases an active reservation.
     * @param {number|string} reservationId 
     * @returns {Promise<boolean>}
     */
    async releaseReservation(reservationId) {
        try {
            const res = await fetch('api.php/v1/inventory-reservations/release', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    reservation_id: reservationId
                })
            });
            const data = await res.json();

            if (data.status === 'success') {
                const idx = this.activeReservations.findIndex(r => r.id == reservationId);
                if (idx !== -1) {
                    const released = this.activeReservations.splice(idx, 1)[0];
                    if (window.EventBus) {
                        window.EventBus.publish('inventory:reservation:released', released);
                    }
                }
                return true;
            }
            return false;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[ReservationEngine] Release failed:`, err);
            }
            return false;
        }
    }

    /**
     * Checks if a slot has active reservations.
     * @param {string} slotId 
     * @returns {number} Sum of reserved quantities in slot.
     */
    getReservedQuantityForSlot(slotId) {
        return this.activeReservations
            .filter(r => r.slot_id === slotId)
            .reduce((sum, r) => sum + parseInt(r.reserved_quantity), 0);
    }
}

window.ReservationEngine = new ReservationEngine();
