<?php
namespace App\Domain\Inventory;

/**
 * Pure Domain Entity representing Stock Levels at a given Location.
 */
class StockLevel {
    private int $locationId;
    private int $productId;
    private int $onHand;
    private int $reserved;
    private int $allocated;

    public function __construct(
        int $locationId,
        int $productId,
        int $onHand = 0,
        int $reserved = 0,
        int $allocated = 0
    ) {
        $this->locationId = $locationId;
        $this->productId = $productId;
        $this->onHand = $onHand;
        $this->reserved = $reserved;
        $this->allocated = $allocated;
    }

    public function getLocationId(): int {
        return $this->locationId;
    }

    public function getProductId(): int {
        return $this->productId;
    }

    public function getOnHand(): int {
        return $this->onHand;
    }

    public function getReserved(): int {
        return $this->reserved;
    }

    public function getAvailable(): int {
        return max(0, $this->onHand - $this->reserved);
    }

    public function toArray(): array {
        return [
            'location_id' => $this->locationId,
            'product_id' => $this->productId,
            'on_hand' => $this->onHand,
            'reserved' => $this->reserved,
            'allocated' => $this->allocated,
            'available' => $this->getAvailable()
        ];
    }
}
