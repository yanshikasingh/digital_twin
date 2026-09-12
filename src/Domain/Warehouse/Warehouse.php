<?php
namespace App\Domain\Warehouse;

/**
 * Pure Domain Entity representing a Warehouse.
 * Free of SQL, HTTP, or WebSockets dependencies.
 */
class Warehouse {
    private ?int $id;
    private string $name;
    private string $code;
    private string $unit; // 'm' or 'ft'
    private float $length;
    private float $width;
    private float $height;
    private array $settings;

    public function __construct(
        ?int $id,
        string $name,
        string $code,
        string $unit = 'm',
        float $length = 0.0,
        float $width = 0.0,
        float $height = 0.0,
        array $settings = []
    ) {
        $this->id = $id;
        $this->name = $name;
        $this->code = $code;
        $this->unit = $unit;
        $this->length = $length;
        $this->width = $width;
        $this->height = $height;
        $this->settings = $settings;
    }

    public function getId(): ?int {
        return $this->id;
    }

    public function getName(): string {
        return $this->name;
    }

    public function getCode(): string {
        return $this->code;
    }

    public function getUnit(): string {
        return $this->unit;
    }

    public function getLength(): float {
        return $this->length;
    }

    public function getWidth(): float {
        return $this->width;
    }

    public function getHeight(): float {
        return $this->height;
    }

    public function calculateArea(): float {
        return $this->length * $this->width;
    }

    public function calculateVolume(): float {
        return $this->length * $this->width * $this->height;
    }

    public function getSettings(): array {
        return $this->settings;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'code' => $this->code,
            'unit' => $this->unit,
            'length' => $this->length,
            'width' => $this->width,
            'height' => $this->height,
            'area' => $this->calculateArea(),
            'volume' => $this->calculateVolume(),
            'settings' => $this->settings
        ];
    }
}
