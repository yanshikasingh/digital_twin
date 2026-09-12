<?php
namespace App\Domain\Simulation\Scenarios;

/**
 * Pure Domain Entity representing a hypothetical What-If Simulation Scenario.
 * Free of SQL, HTTP, or WebSockets dependencies.
 */
class Scenario {
    private string $id;
    private string $name;
    private string $description;
    private array $parameters; // e.g. ['disabled_racks' => [104], 'conveyor_jam_id' => 'C-1', 'speed_multiplier' => 2.0]
    private int $durationSteps;

    public function __construct(
        string $id,
        string $name,
        string $description = '',
        array $parameters = [],
        int $durationSteps = 60
    ) {
        $this->id = $id;
        $this->name = $name;
        $this->description = $description;
        $this->parameters = $parameters;
        $this->durationSteps = $durationSteps;
    }

    public function getId(): string {
        return $this->id;
    }

    public function getName(): string {
        return $this->name;
    }

    public function getDescription(): string {
        return $this->description;
    }

    public function getParameters(): array {
        return $this->parameters;
    }

    public function getDurationSteps(): int {
        return $this->durationSteps;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'parameters' => $this->parameters,
            'duration_steps' => $this->durationSteps
        ];
    }
}
