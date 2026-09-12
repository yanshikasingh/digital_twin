<?php
namespace App\Application\DigitalTwin;

use App\Domain\DigitalTwin\Services\TwinSynchronizationService;
use App\Domain\DigitalTwin\State\TwinState;

/**
 * Application Service for Digital Twin live state queries.
 */
class TwinApplicationService {
    private TwinSynchronizationService $syncService;
    private ?TwinState $cachedState = null;

    public function __construct(TwinSynchronizationService $syncService) {
        $this->syncService = $syncService;
    }

    public function getLiveState(): TwinState {
        if ($this->cachedState === null) {
            $this->cachedState = $this->syncService->buildLiveStateSnapshot();
        }
        return $this->cachedState;
    }

    public function refreshLiveState(): TwinState {
        $this->cachedState = $this->syncService->buildLiveStateSnapshot();
        return $this->cachedState;
    }
}
