<?php
namespace App\Domain\DigitalTwin\Events;

/**
 * Pure Domain Event emitted when inventory stock is moved or updated.
 */
class InventoryChanged {
    private string $eventName = 'InventoryChanged';
    private string $sku;
    private int $locationId;
    private int $newQuantity;
    private int $timestamp;

    public function __construct(string $sku, int $locationId, int $newQuantity) {
        $this->sku = $sku;
        $this->locationId = $locationId;
        $this->newQuantity = $newQuantity;
        $this->timestamp = time();
    }

    public function getEventName(): string {
        return $this->eventName;
    }

    public function getSku(): string {
        return $this->sku;
    }

    public function getLocationId(): int {
        return $this->locationId;
    }

    public function getNewQuantity(): int {
        return $this->newQuantity;
    }

    public function getTimestamp(): int {
        return $this->timestamp;
    }

    public function toArray(): array {
        return [
            'event' => $this->eventName,
            'sku' => $this->sku,
            'location_id' => $this->locationId,
            'new_quantity' => $this->newQuantity,
            'timestamp' => $this->timestamp
        ];
    }
}
