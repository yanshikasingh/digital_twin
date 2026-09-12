<?php
namespace App\Domain\Inventory;

/**
 * Pure Domain Entity representing a Product / Inventory Item.
 * Free of SQL, HTTP, or WebSockets dependencies.
 */
class InventoryItem {
    private ?int $id;
    private string $sku;
    private string $name;
    private string $category;
    private float $length;
    private float $width;
    private float $height;
    private float $weight;
    private array $profile;

    public function __construct(
        ?int $id,
        string $sku,
        string $name,
        string $category = 'general',
        float $length = 0.0,
        float $width = 0.0,
        float $height = 0.0,
        float $weight = 0.0,
        array $profile = []
    ) {
        $this->id = $id;
        $this->sku = $sku;
        $this->name = $name;
        $this->category = $category;
        $this->length = $length;
        $this->width = $width;
        $this->height = $height;
        $this->weight = $weight;
        $this->profile = $profile;
    }

    public function getId(): ?int {
        return $this->id;
    }

    public function getSku(): string {
        return $this->sku;
    }

    public function getName(): string {
        return $this->name;
    }

    public function getCategory(): string {
        return $this->category;
    }

    public function calculateVolume(): float {
        return $this->length * $this->width * $this->height;
    }

    public function getWeight(): float {
        return $this->weight;
    }

    public function getProfile(): array {
        return $this->profile;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'name' => $this->name,
            'category' => $this->category,
            'length' => $this->length,
            'width' => $this->width,
            'height' => $this->height,
            'weight' => $this->weight,
            'volume' => $this->calculateVolume(),
            'profile' => $this->profile
        ];
    }
}
