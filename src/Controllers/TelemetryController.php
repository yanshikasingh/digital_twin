<?php
namespace App\Controllers;

/**
 * src/Controllers/TelemetryController.php
 *
 * Handles IoT Devices, Sensor Telemetry Streams, Rules, and Alarm Events.
 */
class TelemetryController {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    public function listIoTDevices() {
        try {
            $stmt = $this->pdo->query("
                SELECT d.*, h.online, h.last_seen, h.battery, h.signal_strength, h.latency, g.group_name
                FROM sensor_devices d
                LEFT JOIN device_health h ON d.id = h.device_id
                LEFT JOIN device_groups g ON d.group_id = g.id
                ORDER BY d.device_code ASC
            ");
            $devices = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $devices]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listIoTAlerts() {
        try {
            $stmt = $this->pdo->query("
                SELECT a.*, ack.acknowledged_by, ack.time as ack_time
                FROM alarm_events a
                LEFT JOIN telemetry_acknowledgements ack ON a.id = ack.alarm_id
                ORDER BY a.created_at DESC
                LIMIT 100
            ");
            $alerts = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $alerts]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listIoTRules() {
        try {
            $stmt = $this->pdo->query("SELECT * FROM telemetry_rules ORDER BY rule_id ASC");
            $rules = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $rules]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
