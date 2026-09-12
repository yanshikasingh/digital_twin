<?php
namespace App\Domain\Warehouse;

/**
 * Pure Domain Entity representing a Warehouse Storage Rack.
 */
class Rack {
    private int $id;
    private string $name;
    private ?int $parentId;
    private array $transform;
    private array $geometry;
    private array $render;
    private array $metadata;

    public function __construct(
        int $id,
        string $name,
        ?int $parentId = null,
        array $transform = [],
        array $geometry = [],
        array $render = [],
        array $metadata = []
    ) {
        $this->id = $id;
        $this->name = $name;
        $this->parentId = $parentId;
        $this->transform = $transform;
        $this->geometry = $geometry;
        $this->render = $render;
        $this->metadata = $metadata;
    }

    public function getId(): int {
        return $this->id;
    }

    public function getName(): string {
        return $this->name;
    }

    public function getParentId(): ?int {
        return $this->parentId;
    }

    public function getTransform(): array {
        return $this->transform;
    }

    public function getGeometry(): array {
        return $this->geometry;
    }

    public function getRender(): array {
        return $this->render;
    }

    public function getMetadata(): array {
        return $this->metadata;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'entity_type' => 'rack',
            'parent_id' => $this->parentId,
            'transform' => $this->transform,
            'geometry' => $this->geometry,
            'render' => $this->render,
            'metadata' => array_merge(['name' => $this->name], $this->metadata)
        ];
    }
}
