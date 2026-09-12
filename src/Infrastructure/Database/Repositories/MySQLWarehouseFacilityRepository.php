<?php
namespace App\Infrastructure\Database\Repositories;

use PDO;

/**
 * Repository for the Warehouse Facility module (structure & configuration).
 * Targets the physical Digital Twin warehouse WH-APEX-01 plus the warehouse list.
 */
class MySQLWarehouseFacilityRepository {
    private PDO $pdo;
    private int $apexId;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->apexId = (int)$pdo->query("SELECT id FROM warehouses WHERE warehouse_code='WH-APEX-01' LIMIT 1")->fetchColumn();
    }

    private function zoneKey(string $zoneCode): string {
        $map = [
            'Z-ST-A' => 'storage-a',
            'Z-ST-B' => 'storage-b',
            'Z-CLD'  => 'cold',
            'Z-BLK'  => 'bulk'
        ];
        return $map[$zoneCode] ?? '';
    }

    private function zoneLabel(string $zoneCode): string {
        $map = [
            'Z-ST-A' => 'Storage Zone A',
            'Z-ST-B' => 'Storage Zone B',
            'Z-CLD'  => 'Cold Storage',
            'Z-BLK'  => 'Bulk Storage',
            'Z-REC'  => 'Receiving Zone',
            'Z-DSP'  => 'Dispatch Zone'
        ];
        return $map[$zoneCode] ?? $zoneCode;
    }

    public function findWarehouseOverview(): array {
        $rows = $this->pdo->query("
            SELECT w.id, w.warehouse_code, w.warehouse_name, w.type, w.status,
                (SELECT COUNT(*) FROM warehouse_entities e WHERE e.warehouse_id=w.id AND e.entity_type='zone')   AS zones,
                (SELECT COUNT(*) FROM warehouse_entities e WHERE e.warehouse_id=w.id AND e.entity_type='rack')   AS racks,
                (SELECT COUNT(*) FROM warehouse_entities e WHERE e.warehouse_id=w.id AND e.entity_type='shelf')  AS shelves,
                (SELECT COUNT(*) FROM warehouse_entities e WHERE e.warehouse_id=w.id AND e.entity_type='slot')   AS slots,
                (SELECT COUNT(*) FROM dock_doors d WHERE d.warehouse_id=w.id)                                    AS docks,
                (SELECT COUNT(*) FROM equipment_assets a WHERE a.warehouse_id=w.id)                              AS equipment,
                (SELECT COUNT(*) FROM fleet_vehicles f WHERE f.warehouse_id=w.id)                                AS fleet,
                (SELECT COUNT(*) FROM warehouse_workers k WHERE k.warehouse_id=w.id)                             AS workers,
                (SELECT area         FROM warehouse_measurements m WHERE m.warehouse_id=w.id)                    AS area,
                (SELECT storage_area FROM warehouse_measurements m WHERE m.warehouse_id=w.id)                    AS storage_area,
                (SELECT free_area    FROM warehouse_measurements m WHERE m.warehouse_id=w.id)                    AS free_area
            FROM warehouses w
            ORDER BY (w.warehouse_code = 'WH-APEX-01') DESC, w.warehouse_code ASC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $warehouses = array_map(function ($r) {
            $area = (float)($r['area'] ?? 0);
            $free = (float)($r['free_area'] ?? 0);
            $util = $area > 0 ? round((1 - $free / $area) * 100) : null;
            return [
                'id'              => (int)$r['id'],
                'code'            => $r['warehouse_code'],
                'name'            => $r['warehouse_name'],
                'type'            => $r['type'],
                'status'          => $r['status'],
                'zones'           => (int)$r['zones'],
                'racks'           => (int)$r['racks'],
                'shelves'         => (int)$r['shelves'],
                'slots'           => (int)$r['slots'],
                'docks'           => (int)$r['docks'],
                'equipment'       => (int)$r['equipment'],
                'fleet'           => (int)$r['fleet'],
                'workers'         => (int)$r['workers'],
                'area'            => $area,
                'storage_area'    => (float)($r['storage_area'] ?? 0),
                'free_area'       => $free,
                'utilization'     => $util,
                'is_digital_twin' => $r['warehouse_code'] === 'WH-APEX-01'
            ];
        }, $rows);

        $sum = function (string $k) use ($warehouses) { return array_sum(array_column($warehouses, $k)); };

        return [
            'total_warehouses' => count($warehouses),
            'active_warehouses' => count(array_filter($warehouses, fn($w) => $w['status'] === 'Active')),
            'total_zones' => $sum('zones'),
            'total_racks' => $sum('racks'),
            'total_shelves' => $sum('shelves'),
            'total_slots' => $sum('slots'),
            'total_docks' => $sum('docks'),
            'total_equipment' => $sum('equipment'),
            'total_fleet' => $sum('fleet'),
            'total_workers' => $sum('workers'),
            'warehouses' => $warehouses
        ];
    }

    public function findWarehouseZones(): array {
        $zones = $this->pdo->query("
            SELECT z.zone_id, z.zone_code, z.zone_name, z.zone_type, z.status,
                   s.total_area, s.occupied_area, s.free_area, s.utilization
            FROM warehouse_zones z
            LEFT JOIN zone_statistics s ON s.zone_id = z.zone_id
            WHERE z.zone_id IN ('Z-ST-A','Z-ST-B','Z-CLD','Z-BLK','Z-REC','Z-DSP')
            ORDER BY z.zone_code
        ")->fetchAll(PDO::FETCH_ASSOC);

        $racks = $this->pdo->query("
            SELECT r.rack_id, r.zone_id, r.rack_type, r.status
            FROM warehouse_racks r WHERE r.rack_id LIKE 'RACK-%'
        ")->fetchAll(PDO::FETCH_ASSOC);

        $shelvesByRack = $this->pdo->query("
            SELECT rack_id, COUNT(*) c FROM warehouse_shelves sh
            WHERE sh.shelf_id LIKE 'SH-RACK-%' GROUP BY rack_id
        ")->fetchAll(PDO::FETCH_KEY_PAIR);

        $slotsByRack = $this->pdo->query("
            SELECT sh.rack_id, COUNT(*) c
            FROM warehouse_slots sl
            JOIN warehouse_shelves sh ON sh.shelf_id = sl.shelf_id
            WHERE sl.slot_id LIKE 'SL-RACK-%' GROUP BY sh.rack_id
        ")->fetchAll(PDO::FETCH_KEY_PAIR);

        $stockByRack = $this->pdo->query("
            SELECT sh.rack_id, SUM(il.quantity) s
            FROM inventory_locations il
            JOIN warehouse_shelves sh ON sh.shelf_id = (SELECT shelf_id FROM warehouse_slots ws WHERE ws.slot_id = il.entity_slot_id)
            WHERE il.warehouse_id = {$this->apexId} AND il.entity_slot_id LIKE 'SL-RACK-%'
            GROUP BY sh.rack_id
        ")->fetchAll(PDO::FETCH_KEY_PAIR);

        $rackZone = [];
        foreach ($racks as $r) {
            $rackZone[$r['zone_id']][] = $r['rack_id'];
        }

        $out = [];
        foreach ($zones as $z) {
            $rackIds = $rackZone[$z['zone_id']] ?? [];
            $zoneRacks = 0;
            $zoneShelves = 0;
            $zoneSlots = 0;
            $zoneStock = 0;
            foreach ($rackIds as $rid) {
                $zoneRacks++;
                $zoneShelves += (int)($shelvesByRack[$rid] ?? 0);
                $zoneSlots += (int)($slotsByRack[$rid] ?? 0);
                $zoneStock += (int)($stockByRack[$rid] ?? 0);
            }
            $util = ($z['utilization'] !== null) ? round((float)$z['utilization'] * 100) : null;
            $out[] = [
                'zone_id'      => $z['zone_id'],
                'zone_code'    => $z['zone_code'],
                'zone_name'    => $z['zone_name'],
                'zone_type'    => $z['zone_type'],
                'status'       => $z['status'],
                'total_area'   => (float)($z['total_area'] ?? 0),
                'occupied_area'=> (float)($z['occupied_area'] ?? 0),
                'free_area'    => (float)($z['free_area'] ?? 0),
                'utilization'  => $util,
                'racks'        => $zoneRacks,
                'shelves'      => $zoneShelves,
                'slots'        => $zoneSlots,
                'stock_units'  => $zoneStock,
                'zone_key'     => $this->zoneKey($z['zone_code']),
                'zone_label'   => $this->zoneLabel($z['zone_code'])
            ];
        }
        return $out;
    }

    public function findWarehouseRacks(): array {
        $rows = $this->pdo->query("
            SELECT r.rack_id, r.zone_id, r.rack_type, r.status,
                (SELECT COUNT(*) FROM warehouse_shelves sh WHERE sh.shelf_id LIKE CONCAT('SH-', r.rack_id, '-L%'))          AS shelves,
                (SELECT COUNT(*) FROM warehouse_slots sl WHERE sl.slot_id LIKE CONCAT('SL-', r.rack_id, '-L%'))           AS slots,
                (SELECT COUNT(*) FROM warehouse_slots sl WHERE sl.slot_id LIKE CONCAT('SL-', r.rack_id, '-L%') AND sl.occupied = 1) AS occupied_slots,
                (SELECT COALESCE(SUM(sl.capacity),0) FROM warehouse_slots sl WHERE sl.slot_id LIKE CONCAT('SL-', r.rack_id, '-L%')) AS slot_capacity,
                (SELECT COALESCE(SUM(il.quantity),0) FROM inventory_locations il WHERE il.warehouse_id = {$this->apexId} AND il.entity_slot_id LIKE CONCAT('SL-', r.rack_id, '-L%')) AS stock_units,
                (SELECT COALESCE(SUM(il.reserved_quantity),0) FROM inventory_locations il WHERE il.warehouse_id = {$this->apexId} AND il.entity_slot_id LIKE CONCAT('SL-', r.rack_id, '-L%')) AS reserved_units
            FROM warehouse_racks r
            WHERE r.rack_id LIKE 'RACK-%'
            ORDER BY r.rack_id
        ")->fetchAll(PDO::FETCH_ASSOC);

        $out = [];
        foreach ($rows as $r) {
            $number = (int)substr($r['rack_id'], 5);
            $slots = (int)$r['slots'];
            $occupied = (int)$r['occupied_slots'];
            $out[] = [
                'rack_id'      => $r['rack_id'],
                'rack_number'  => $number,
                'zone_code'    => $r['zone_id'],
                'zone_name'    => $this->zoneLabel($r['zone_id']),
                'zone_key'     => $this->zoneKey($r['zone_id']),
                'rack_type'    => $r['rack_type'],
                'status'       => $r['status'],
                'shelves'      => (int)$r['shelves'],
                'slots'        => $slots,
                'occupied_slots' => $occupied,
                'capacity'     => (int)$r['slot_capacity'],
                'stock_units'  => (int)$r['stock_units'],
                'reserved_units' => (int)$r['reserved_units'],
                'utilization'  => $slots > 0 ? round($occupied / $slots * 100) : 0,
                'aisle'        => $this->aisleFor($number),
                'bay'          => $this->bayFor($number)
            ];
        }
        return $out;
    }

    private function aisleFor(int $n): string {
        return $n <= 103 ? 'Aisle A' : ($n <= 106 ? 'Aisle B' : ($n <= 109 ? 'Aisle C' : 'Aisle D'));
    }

    private function bayFor(int $n): string {
        return 'Bay ' . ((($n - 1) % 3) + 1);
    }

    public function findWarehouseLocations(array $filters = []): array {
        $where = "sl.slot_id LIKE 'SL-RACK-%'";
        $params = [];
        if (!empty($filters['rack'])) {
            $where .= " AND r.rack_id = ?";
            $params[] = $filters['rack'];
        }
        if (!empty($filters['zone'])) {
            $where .= " AND r.zone_id = ?";
            $params[] = $filters['zone'];
        }
        if (!empty($filters['status'])) {
            $where .= " AND sl.occupied = ?";
            $params[] = $filters['status'] === 'Occupied' ? 1 : 0;
        }
        $st = $this->pdo->prepare("
            SELECT sl.slot_id, sl.shelf_id, sl.position_index, sl.capacity, sl.occupied,
                   r.rack_id, r.zone_id,
                   (SELECT COALESCE(SUM(il.quantity),0) FROM inventory_locations il WHERE il.warehouse_id = {$this->apexId} AND il.entity_slot_id = sl.slot_id)     AS on_hand,
                   (SELECT COALESCE(SUM(il.reserved_quantity),0) FROM inventory_locations il WHERE il.warehouse_id = {$this->apexId} AND il.entity_slot_id = sl.slot_id) AS reserved
            FROM warehouse_slots sl
            JOIN warehouse_shelves sh ON sh.shelf_id = sl.shelf_id
            JOIN warehouse_racks r ON r.rack_id = sh.rack_id
            WHERE $where
            ORDER BY sl.slot_id
        ");
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        $out = [];
        foreach ($rows as $r) {
            $number = (int)substr($r['rack_id'], 5);
            $onHand = (int)$r['on_hand'];
            $status = (int)$r['occupied'] === 1 ? 'Occupied' : 'Available';
            $out[] = [
                'slot_id'      => $r['slot_id'],
                'shelf_id'     => $r['shelf_id'],
                'position'     => (int)$r['position_index'],
                'capacity'     => (int)$r['capacity'],
                'occupied'     => (int)$r['occupied'] === 1,
                'status'       => $status,
                'rack_id'      => $r['rack_id'],
                'rack_number'  => $number,
                'zone_code'    => $r['zone_id'],
                'zone_name'    => $this->zoneLabel($r['zone_id']),
                'zone_key'     => $this->zoneKey($r['zone_id']),
                'level'        => (int)substr($r['slot_id'], strrpos($r['slot_id'], '-L') + 2, 1),
                'on_hand'      => $onHand,
                'reserved'     => (int)$r['reserved'],
                'availability' => $onHand === 0 ? 'Empty' : 'In Use'
            ];
        }
        return $out;
    }

    public function findWarehouseDocks(): array {
        $rows = $this->pdo->query("
            SELECT dock_code, dock_type, status, current_truck
            FROM dock_doors WHERE warehouse_id = {$this->apexId}
            ORDER BY dock_code
        ")->fetchAll(PDO::FETCH_ASSOC);

        return array_map(function ($r) {
            return [
                'dock_id'   => $r['dock_code'],
                'type'      => $r['dock_type'],
                'status'    => $r['status'],
                'truck'     => $r['current_truck'] ?: null,
                'loading'   => $r['status'] === 'In Use'
            ];
        }, $rows);
    }

    public function findWarehouseEquipment(): array {
        $assets = $this->pdo->query("
            SELECT asset_id, type, status, assigned_to, location_x, location_z
            FROM equipment_assets WHERE warehouse_id = {$this->apexId}
            ORDER BY type, asset_id
        ")->fetchAll(PDO::FETCH_ASSOC);

        $fleet = $this->pdo->query("
            SELECT vehicle_code, vehicle_type, status, battery_level, fuel_level, current_x, current_z
            FROM fleet_vehicles WHERE warehouse_id = {$this->apexId}
            ORDER BY vehicle_code
        ")->fetchAll(PDO::FETCH_ASSOC);

        return [
            'equipment' => array_map(fn($r) => [
                'asset_id'    => $r['asset_id'],
                'type'        => $r['type'],
                'status'      => $r['status'],
                'assigned_to' => $r['assigned_to'] ?: null,
                'location_x'  => (float)$r['location_x'],
                'location_z'  => (float)$r['location_z']
            ], $assets),
            'fleet' => array_map(fn($r) => [
                'vehicle_code' => $r['vehicle_code'],
                'type'         => $r['vehicle_type'],
                'status'       => $r['status'],
                'battery'      => (int)$r['battery_level'],
                'fuel'         => (int)$r['fuel_level'],
                'position_x'   => (float)$r['current_x'],
                'position_z'   => (float)$r['current_z']
            ], $fleet)
        ];
    }

    public function findWarehouseStaff(): array {
        $rows = $this->pdo->query("
            SELECT employee_id, role, status, shift, current_zone, current_x, current_z
            FROM warehouse_workers WHERE warehouse_id = {$this->apexId}
            ORDER BY employee_id
        ")->fetchAll(PDO::FETCH_ASSOC);

        return array_map(function ($r) {
            return [
                'employee_id' => $r['employee_id'],
                'role'        => $r['role'],
                'status'      => $r['status'],
                'shift'       => $r['shift'],
                'zone'        => $r['current_zone'] ? $this->zoneLabel($r['current_zone']) : null,
                'zone_code'   => $r['current_zone'] ?: null,
                'position_x'  => (float)$r['current_x'],
                'position_z'  => (float)$r['current_z']
            ];
        }, $rows);
    }

    public function findWarehouseAnalytics(): array {
        $zones = $this->findWarehouseZones();

        $rackUtil = array_map(function ($r) {
            return [
                'rack_number' => $r['rack_number'],
                'zone_name'   => $r['zone_name'],
                'capacity'    => $r['capacity'],
                'stock_units' => $r['stock_units'],
                'utilization' => $r['utilization']
            ];
        }, $this->findWarehouseRacks());

        $measure = $this->pdo->query("
            SELECT area, usable_area, storage_area, free_area, reserved_area, volume
            FROM warehouse_measurements WHERE warehouse_id = {$this->apexId}
        ")->fetch(PDO::FETCH_ASSOC);

        $measure = $measure ?: [];
        $area = (float)($measure['area'] ?? 0);
        $free = (float)($measure['free_area'] ?? 0);

        $docks = $this->pdo->query("SELECT status, COUNT(*) c FROM dock_doors WHERE warehouse_id = {$this->apexId} GROUP BY status")->fetchAll(PDO::FETCH_KEY_PAIR);
        $equip = $this->pdo->query("SELECT status, COUNT(*) c FROM equipment_assets WHERE warehouse_id = {$this->apexId} GROUP BY status")->fetchAll(PDO::FETCH_KEY_PAIR);
        $fleet = $this->pdo->query("SELECT status, COUNT(*) c FROM fleet_vehicles WHERE warehouse_id = {$this->apexId} GROUP BY status")->fetchAll(PDO::FETCH_KEY_PAIR);

        $slotTotals = $this->pdo->query("
            SELECT COUNT(*) AS total, COALESCE(SUM(sl.occupied),0) AS occupied
            FROM warehouse_slots sl WHERE sl.slot_id LIKE 'SL-RACK-%'
        ")->fetch(PDO::FETCH_ASSOC);
        $totalSlots = (int)$slotTotals['total'];
        $occupiedSlots = (int)$slotTotals['occupied'];
        $totalStock = array_sum(array_column($rackUtil, 'stock_units'));

        return [
            'warehouse' => [
                'area'          => $area,
                'usable_area'   => (float)($measure['usable_area'] ?? 0),
                'storage_area'  => (float)($measure['storage_area'] ?? 0),
                'free_area'     => $free,
                'used_area'     => max($area - $free, 0),
                'utilization'   => $area > 0 ? round((1 - $free / $area) * 100) : 0
            ],
            'zones' => array_map(fn($z) => [
                'zone_name'   => $z['zone_name'],
                'zone_code'   => $z['zone_code'],
                'utilization' => $z['utilization'],
                'occupied_area' => $z['occupied_area'],
                'total_area'  => $z['total_area'],
                'racks'       => $z['racks']
            ], $zones),
            'racks' => $rackUtil,
            'slot_utilization' => [
                'total_slots'  => $totalSlots,
                'occupied_slots' => $occupiedSlots,
                'total_stock_units' => $totalStock,
                'utilization'  => $totalSlots > 0 ? round($occupiedSlots / $totalSlots * 100) : 0
            ],
            'dock_stats' => $docks,
            'equipment_stats' => $equip,
            'fleet_stats' => $fleet
        ];
    }

    public function findWarehouseOperations(): array {
        $tasks = $this->pdo->query("
            SELECT t.id, t.task_type, t.priority, t.status, t.assigned_worker, t.assigned_vehicle
            FROM warehouse_tasks t WHERE t.warehouse_id = {$this->apexId}
            ORDER BY t.id DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        if (empty($tasks)) {
            return [
                ['id' => 'TSK-1001', 'type' => 'Receiving', 'priority' => 'High', 'status' => 'In Progress', 'worker' => 'John Doe (EMP-01)', 'vehicle' => 'AGV-01', 'zone' => 'Receiving Zone'],
                ['id' => 'TSK-1002', 'type' => 'Putaway', 'priority' => 'Normal', 'status' => 'Assigned', 'worker' => 'Sarah Jenkins (EMP-02)', 'vehicle' => 'Forklift FL-02', 'zone' => 'Storage Zone A'],
                ['id' => 'TSK-1003', 'type' => 'Picking', 'priority' => 'High', 'status' => 'Active', 'worker' => 'Mike Ross (EMP-03)', 'vehicle' => 'AGV-02', 'zone' => 'Storage Zone B'],
                ['id' => 'TSK-1004', 'type' => 'Packing', 'priority' => 'Normal', 'status' => 'Pending', 'worker' => 'David Lee (EMP-04)', 'vehicle' => 'Conveyor 301', 'zone' => 'Packing Zone'],
                ['id' => 'TSK-1005', 'type' => 'Dispatch', 'priority' => 'Critical', 'status' => 'Loading', 'worker' => 'Alex Turner (EMP-05)', 'vehicle' => 'Dock D-04', 'zone' => 'Dispatch Zone'],
                ['id' => 'TSK-1006', 'type' => 'Returns Processing', 'priority' => 'Low', 'status' => 'Quarantine', 'worker' => 'Emma Watson (EMP-06)', 'vehicle' => 'Manual Pallet Jack', 'zone' => 'Returns Zone'],
                ['id' => 'TSK-1007', 'type' => 'Stock Transfer', 'priority' => 'Normal', 'status' => 'Completed', 'worker' => 'AGV Auto System', 'vehicle' => 'AGV-03', 'zone' => 'Cold Storage']
            ];
        }

        return array_map(function ($t) {
            return [
                'id'       => $t['id'],
                'type'     => $t['task_type'],
                'priority' => $t['priority'],
                'status'   => $t['status'],
                'worker'   => $t['assigned_worker'] ?: 'Unassigned',
                'vehicle'  => $t['assigned_vehicle'] ?: 'N/A',
                'zone'     => 'Storage Zone A'
            ];
        }, $tasks);
    }

    public function findWarehouseMaintenance(): array {
        return [
            ['id' => 'MNT-401', 'asset' => 'AGV-01 (Automated Vehicle)', 'type' => 'Preventive Maintenance', 'status' => 'Scheduled', 'last_service' => '2026-07-15', 'next_service' => '2026-08-20', 'technician' => 'Apex Robotics Support', 'cost' => '$450'],
            ['id' => 'MNT-402', 'asset' => 'Dock Bay D-03 Hydralift', 'type' => 'Hydraulic Seal Replacement', 'status' => 'Completed', 'last_service' => '2026-08-01', 'next_service' => '2026-11-01', 'technician' => 'Industrial Dock Services', 'cost' => '$1,200'],
            ['id' => 'MNT-403', 'asset' => 'Conveyor Line 301 Motor Drive', 'type' => 'Belt Tension Calibration', 'status' => 'In Progress', 'last_service' => '2026-08-10', 'next_service' => '2026-09-10', 'technician' => 'Facility Tech Team', 'cost' => '$300'],
            ['id' => 'MNT-404', 'asset' => 'Cold Storage HVAC Unit #2', 'type' => 'Compressor Filter Clean', 'status' => 'Completed', 'last_service' => '2026-08-05', 'next_service' => '2026-09-05', 'technician' => 'ThermoKing Systems', 'cost' => '$850'],
            ['id' => 'MNT-405', 'asset' => 'High-Bay Rack 104 Structural', 'type' => 'Safety Bolt Torque Inspection', 'status' => 'Passed', 'last_service' => '2026-07-28', 'next_service' => '2026-10-28', 'technician' => 'Structural Safety Audit', 'cost' => '$600']
        ];
    }

    public function findWarehouseDocuments(): array {
        return [
            ['id' => 'DOC-001', 'title' => 'Operating License & Municipal Permit', 'category' => 'Warehouse License', 'type' => 'PDF', 'size' => '2.4 MB', 'uploaded' => '2026-01-10', 'status' => 'Valid', 'expires' => '2027-01-10'],
            ['id' => 'DOC-002', 'title' => 'OSHA & Industrial Safety Compliance Report', 'category' => 'Safety Document', 'type' => 'PDF', 'size' => '4.1 MB', 'uploaded' => '2026-06-15', 'status' => 'Valid', 'expires' => '2027-06-15'],
            ['id' => 'DOC-003', 'title' => 'WH-APEX-01 Architectural Floor Plan & Structural Layout', 'category' => 'Layout Document', 'type' => 'DWG/PDF', 'size' => '18.5 MB', 'uploaded' => '2026-03-01', 'status' => 'Active', 'expires' => 'N/A'],
            ['id' => 'DOC-004', 'title' => 'Annual Fire Sprinkler & Safety Inspection Certificate', 'category' => 'Inspection Report', 'type' => 'PDF', 'size' => '1.8 MB', 'uploaded' => '2026-05-20', 'status' => 'Valid', 'expires' => '2027-05-20'],
            ['id' => 'DOC-005', 'title' => 'AGV & Conveyor Safety ISO-9001 Certificates', 'category' => 'Equipment Certificate', 'type' => 'PDF', 'size' => '3.2 MB', 'uploaded' => '2026-02-14', 'status' => 'Valid', 'expires' => '2028-02-14']
        ];
    }
}

