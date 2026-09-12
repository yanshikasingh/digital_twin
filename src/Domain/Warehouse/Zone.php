<?php
namespace App\Domain\Warehouse;

/**
 * Pure Domain Entity representing a Warehouse Zone.
 */
class Zone {
    private int $id;
    private string $name;
    private string $purpose;
    private float $requiredArea;
    private float $temperature;

    public function __construct(
        int $id,
        string $name,
        string $purpose = 'storage',
        float $requiredArea = 0.0,
        float $temperature = 20.0
    ) {
        $this->id = $id;
        $this->name = $name;
        $this->purpose = $purpose;
        $this->requiredArea = $requiredArea;
        $this->temperature = $temperature;
    }

    public function getId(): int {
        return $this->id;
    }

    public function getName(): string {
        return $this->name;
    }

    public function getPurpose(): string {
        return $this->purpose;
    }

    public function getRequiredArea(): float {
        return $this->requiredArea;
    }

    public function getTemperature(): float {
        return $this->temperature;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'purpose' => $this->purpose,
            'required_area' => $this->requiredArea,
            'temperature' => $this->temperature
        ];
    }
}
