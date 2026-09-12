<?php
namespace App\Controllers;

use PDO;

class SettingsController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `system_settings` (
                `setting_key` VARCHAR(100) PRIMARY KEY,
                `setting_value` TEXT NOT NULL,
                `category` VARCHAR(50) NOT NULL,
                `description` VARCHAR(255) NULL,
                `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");
    }

    public function getAll(): void {
        $stmt = $this->pdo->query("SELECT * FROM system_settings ORDER BY category ASC, setting_key ASC");
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (empty($rows)) {
            $this->seedInitialSettings();
            $rows = $this->pdo->query("SELECT * FROM system_settings ORDER BY category ASC, setting_key ASC")->fetchAll(PDO::FETCH_ASSOC);
        }

        $grouped = [];
        foreach ($rows as $row) {
            $grouped[$row['category']][] = $row;
        }

        echo json_encode(['status' => 'success', 'data' => $rows, 'grouped' => $grouped]);
    }

    public function updateSettings(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input || !is_array($input)) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Invalid settings payload.']);
            return;
        }

        $stmt = $this->pdo->prepare("
            INSERT INTO system_settings (setting_key, setting_value, category, description)
            VALUES (?, ?, 'General', '')
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        ");

        foreach ($input as $key => $val) {
            $stmt->execute([$key, (string)$val]);
        }

        echo json_encode([
            'status' => 'success',
            'message' => 'System configuration successfully saved.'
        ]);
    }

    private function seedInitialSettings(): void {
        $this->pdo->exec("
            INSERT IGNORE INTO system_settings (setting_key, setting_value, category, description) VALUES
            ('facility.name', 'OmniStock Apex Distribution Center', 'General', 'Primary warehouse facility name'),
            ('facility.code', 'WH-APEX-01', 'General', 'Facility identification code'),
            ('facility.timezone', 'America/Chicago', 'General', 'Facility operational timezone'),
            ('facility.operating_hours', '06:00 - 23:00 CST', 'General', 'Operating shift schedule'),
            ('3d.render_quality', 'High (Anti-Aliasing)', 'DigitalTwin', '3D WebGL renderer quality profile'),
            ('3d.shadows_enabled', 'true', 'DigitalTwin', 'Enable dynamic shadows in 3D scene'),
            ('3d.camera_orbit_speed', '1.0', 'DigitalTwin', 'Camera rotation sensitivity'),
            ('iot.telemetry_poll_sec', '4', 'Telemetry', 'Live sensor polling interval (seconds)'),
            ('iot.temperature_alert_threshold_c', '8.0', 'Telemetry', 'Cold storage max threshold in Celsius'),
            ('notifications.email_alerts', 'true', 'Notifications', 'Send email for high severity exceptions'),
            ('notifications.sms_dispatch', 'true', 'Notifications', 'SMS notification for driver gate arrivals'),
            ('security.session_timeout_min', '60', 'Security', 'User authentication session lifetime in minutes');
        ");
    }
}
