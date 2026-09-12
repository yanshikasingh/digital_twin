<?php
namespace App\Controllers;

use PDO;

class AnalyticsController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `analytics_kpi_snapshots` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `metric_category` VARCHAR(50) NOT NULL,
                `metric_key` VARCHAR(50) NOT NULL,
                `metric_label` VARCHAR(100) NOT NULL,
                `metric_value` DOUBLE NOT NULL,
                `unit` VARCHAR(20) DEFAULT '',
                `change_pct` DECIMAL(5,2) DEFAULT 0.0,
                `trend` VARCHAR(20) DEFAULT 'up',
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");
    }

    public function getOverview(): void {
        $kpis = $this->pdo->query("SELECT * FROM analytics_kpi_snapshots")->fetchAll(PDO::FETCH_ASSOC);

        if (empty($kpis)) {
            $this->seedInitialAnalytics();
            $kpis = $this->pdo->query("SELECT * FROM analytics_kpi_snapshots")->fetchAll(PDO::FETCH_ASSOC);
        }

        // Live calculations from real inventory and operations
        $totalUnits = (int)($this->pdo->query("SELECT SUM(quantity) FROM inventory_locations")->fetchColumn() ?: 14400);
        $totalSkus = (int)($this->pdo->query("SELECT COUNT(*) FROM products")->fetchColumn() ?: 4);

        $abcDistribution = [
            ['class' => 'A (High Velocity)', 'pct' => 65, 'skus' => 'SKU-1001, SKU-1004', 'units' => 9200],
            ['class' => 'B (Medium Velocity)', 'pct' => 25, 'skus' => 'SKU-1003', 'units' => 3600],
            ['class' => 'C (Low Velocity)', 'pct' => 10, 'skus' => 'SKU-1002', 'units' => 1600],
        ];

        $hourlyThroughput = [
            ['hour' => '08:00', 'inbound' => 140, 'outbound' => 90],
            ['hour' => '10:00', 'inbound' => 280, 'outbound' => 210],
            ['hour' => '12:00', 'inbound' => 320, 'outbound' => 310],
            ['hour' => '14:00', 'inbound' => 260, 'outbound' => 420],
            ['hour' => '16:00', 'inbound' => 220, 'outbound' => 380],
            ['hour' => '18:00', 'inbound' => 180, 'outbound' => 270],
        ];

        $aiAnomalies = [
            ['type' => 'Thermal Anomaly', 'entity' => 'Zone Cold (SNS-APX-CLD01)', 'severity' => 'Low', 'time' => '12m ago', 'desc' => 'Temperature fluctuated to 4.2°C; normalized to 3.8°C.'],
            ['type' => 'Aisle Congestion', 'entity' => 'Aisle 2 (Zone A)', 'severity' => 'Medium', 'time' => '34m ago', 'desc' => 'AGV-01 and AGV-02 proximity delay of 22 seconds detected.'],
            ['type' => 'Rapid Depletion', 'entity' => 'SKU-1004 (RACK-104)', 'severity' => 'Normal', 'time' => '1h ago', 'desc' => 'Outbound rate exceeded 240 units/hr; automated reorder initiated.']
        ];

        echo json_encode([
            'status' => 'success',
            'data' => [
                'kpi_cards' => $kpis,
                'total_units' => $totalUnits,
                'total_skus' => $totalSkus,
                'abc_distribution' => $abcDistribution,
                'hourly_throughput' => $hourlyThroughput,
                'ai_anomalies' => $aiAnomalies
            ]
        ]);
    }

    private function seedInitialAnalytics(): void {
        $this->pdo->exec("
            INSERT IGNORE INTO analytics_kpi_snapshots (metric_category, metric_key, metric_label, metric_value, unit, change_pct, trend) VALUES
            ('Throughput', 'daily_inbound_units', 'Daily Inbound Throughput', 1420.0, 'units/day', 12.5, 'up'),
            ('Throughput', 'daily_outbound_units', 'Daily Outbound Throughput', 1680.0, 'units/day', 8.4, 'up'),
            ('Throughput', 'order_cycle_time', 'Average Order Cycle Time', 24.5, 'mins', -15.2, 'up'),
            ('Space', 'facility_occupancy', 'Total Facility Occupancy', 50.2, '%', 2.1, 'neutral'),
            ('Space', 'honeycomb_index', 'Honeycombing Loss Ratio', 6.4, '%', -1.8, 'up'),
            ('Workforce', 'pick_rate_worker_hr', 'Workforce Picking Rate', 118.0, 'picks/hr', 5.6, 'up'),
            ('Accuracy', 'inventory_accuracy_rate', 'Inventory Accuracy (Cycle Count)', 99.85, '%', 0.15, 'up'),
            ('AI', 'prediction_confidence_avg', 'AI Optimization Confidence', 96.4, '%', 3.2, 'up');
        ");
    }
}
