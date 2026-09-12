<?php
namespace App\Presentation\Controllers;

use App\Application\DigitalTwin\TwinApplicationService;
use Exception;

/**
 * Presentation Controller for Digital Twin live state endpoints.
 */
class TwinController {
    private TwinApplicationService $service;

    public function __construct(TwinApplicationService $service) {
        $this->service = $service;
    }

    public function getLiveState(): void {
        try {
            $state = $this->service->getLiveState();
            $this->jsonResponse(['status' => 'success', 'data' => $state->toArray()]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function refreshLiveState(): void {
        try {
            $state = $this->service->refreshLiveState();
            $this->jsonResponse(['status' => 'success', 'data' => $state->toArray()]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    private function jsonResponse(array $data, int $statusCode = 200): void {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode($data);
    }
}
