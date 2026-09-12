<?php
namespace App\Domain\Simulation\Events;

/**
 * Event triggered during a Simulation Scenario run.
 */
class SimulationEvent {
    private int $step;
    private string $type; // 'bottleneck', 'reroute', 'delay', 'overload'
    private string $message;
    private array $payload;

    public function __construct(int $step, string $type, string $message, array $payload = []) {
        $this->step = $step;
        $this->type = $type;
        $this->message = $message;
        $this->payload = $payload;
    }

    public function getStep(): int {
        return $this->step;
    }

    public function getType(): string {
        return $this->type;
    }

    public function getMessage(): string {
        return $this->message;
    }

    public function getPayload(): array {
        return $this->payload;
    }

    public function toArray(): array {
        return [
            'step' => $this->step,
            'type' => $this->type,
            'message' => $this->message,
            'payload' => $this->payload
        ];
    }
}
