<?php
namespace App\Infrastructure\Database\Repositories;

use PDO;

/**
 * Infrastructure MySQL Repository for Fleet Vehicles, Workforce & Logistics data access.
 */
class MySQLFleetRepository {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function findAllVehicles(): array {
        $stmt = $this->pdo->query("SELECT * FROM fleet_vehicles ORDER BY vehicle_code ASC");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findAllWorkers(): array {
        $stmt = $this->pdo->query("
            SELECT w.*, p.tasks_completed, p.pick_rate, p.utilization 
            FROM warehouse_workers w 
            LEFT JOIN workforce_performance p ON w.id = p.worker_id 
            ORDER BY w.employee_id ASC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findAllTasks(): array {
        $stmt = $this->pdo->query("
            SELECT t.*, w.employee_id as worker_code, v.vehicle_code 
            FROM warehouse_tasks t 
            LEFT JOIN warehouse_workers w ON t.assigned_worker = w.id 
            LEFT JOIN fleet_vehicles v ON t.assigned_vehicle = v.id 
            ORDER BY t.priority DESC, t.id DESC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findAllMissions(): array {
        $stmt = $this->pdo->query("
            SELECT m.*, COUNT(mt.task_id) as total_tasks 
            FROM warehouse_missions m 
            LEFT JOIN mission_tasks mt ON m.id = mt.mission_id 
            GROUP BY m.id 
            ORDER BY m.created_at DESC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findAllDockDoors(): array {
        $stmt = $this->pdo->query("SELECT * FROM dock_doors ORDER BY dock_code ASC");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }
}
