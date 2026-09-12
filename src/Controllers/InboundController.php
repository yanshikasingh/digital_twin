<?php
namespace App\Controllers;

use PDO;
use Exception;

/**
 * src/Controllers/InboundController.php
 * Presentation Controller & Core Service for WMS Inbound Module.
 */
class InboundController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    /**
     * Enforce role-based access control server-side.
     */
    private function checkPermission(string $permission): void {
        $headers = [];
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
        } else {
            foreach ($_SERVER as $name => $value) {
                if (substr($name, 0, 5) == 'HTTP_') {
                    $headers[str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($name, 5)))))] = $value;
                }
            }
        }
        $userPermsHeader = $headers['X-User-Permissions'] ?? $headers['x-user-permissions'] ?? $headers['X-USER-PERMISSIONS'] ?? null;
        
        // If not specified, default to standard operator permissions (excludes finalize)
        $defaultPerms = 'inbound.view,inbound.asn.create,inbound.gate.checkin,inbound.receiving.perform,inbound.quality.inspect,inbound.putaway.execute,inbound.exception.resolve';
        $perms = explode(',', $userPermsHeader ?? $defaultPerms);
        
        if (!in_array($permission, $perms, true)) {
            http_response_code(403);
            echo json_encode([
                'status' => 'error',
                'error' => 'FORBIDDEN',
                'message' => "Insufficient permissions. Action requires: $permission"
            ]);
            exit;
        }
    }

    /**
     * Enforce ASN/Inbound state transitions.
     */
    private function validateStateTransition(string $current, string $new): void {
        if ($new === 'EXCEPTION' || $current === 'EXCEPTION') {
            return; // exception side-state transitions are allowed from any active state
        }

        if ($current === $new) {
            return; // idempotent re-entry into the same stage is allowed (e.g. submitting QC while INSPECTING)
        }

        $allowed = [
            'EXPECTED' => ['ARRIVED'],
            'ARRIVED' => ['EXPECTED', 'DOCKED'],
            'DOCKED' => ['ARRIVED', 'RECEIVING'],
            'RECEIVING' => ['DOCKED', 'INSPECTING'],
            'INSPECTING' => ['RECEIVING', 'PUTAWAY'],
            'PUTAWAY' => ['INSPECTING', 'GRN_PENDING'],
            'GRN_PENDING' => ['PUTAWAY', 'COMPLETED']
        ];

        if (!isset($allowed[$current]) || !in_array($new, $allowed[$current], true)) {
            throw new Exception("INVALID_STATE_TRANSITION: Cannot transition inbound status from '$current' to '$new'.");
        }
    }

    /**
     * Log audit events for inbound timeline.
     */
    private function logEvent(string $asnId, string $eventType, string $metadata, string $oldStatus = null, string $newStatus = null): void {
        $stmt = $this->pdo->prepare("
            INSERT INTO `inbound_events` (`inbound_id`, `event_type`, `old_status`, `new_status`, `metadata`)
            VALUES (?, ?, ?, ?, ?)
        ");
        $stmt->execute([$asnId, $eventType, $oldStatus, $newStatus, $metadata]);
    }

    /**
     * Fetch Inbound KPI Dashboard metrics.
     */
    public function getOverview(): void {
        $this->checkPermission('inbound.view');
        try {
            $expected = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_asns WHERE status = 'EXPECTED'")->fetchColumn();
            $arrived = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_asns WHERE status = 'ARRIVED'")->fetchColumn();
            $receiving = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_asns WHERE status = 'RECEIVING'")->fetchColumn();
            $completed = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_asns WHERE status = 'COMPLETED'")->fetchColumn();
            $delayed = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_asns WHERE status = 'EXPECTED' AND expected_arrival < NOW()")->fetchColumn();
            $exceptions = (int)$this->pdo->query("SELECT COUNT(*) FROM inbound_exceptions WHERE status = 'PENDING REVIEW'")->fetchColumn();

            echo json_encode([
                'status' => 'success',
                'data' => [
                    'expected' => $expected,
                    'arrived' => $arrived,
                    'receiving' => $receiving,
                    'completed' => $completed,
                    'delayed' => $delayed,
                    'exceptions' => $exceptions
                ]
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve ASNs list.
     */
    public function listASNs(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM inbound_asns ORDER BY created_at DESC");
            $asns = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Fetch items for each ASN
            $stmtItems = $this->pdo->prepare("SELECT sku, expected_qty FROM inbound_asn_items WHERE asn_id = ?");
            foreach ($asns as &$asn) {
                $stmtItems->execute([$asn['id']]);
                $asn['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
            }

            echo json_encode(['status' => 'success', 'data' => $asns]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Create a new Advance Shipping Notice (ASN).
     */
    public function createASN(): void {
        $this->checkPermission('inbound.asn.create');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['supplier_name']) || empty($input['purchase_order']) || empty($input['expected_arrival']) || empty($input['items'])) {
                throw new Exception("Missing required fields: supplier_name, purchase_order, expected_arrival, and items are required.");
            }

            $asnId = 'asn_' . uniqid();
            $asnNum = 'ASN-' . date('Y') . '-' . str_pad(rand(1, 99999), 5, '0', STR_PAD_LEFT);

            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("
                INSERT INTO `inbound_asns` (`id`, `asn_number`, `supplier_id`, `supplier_name`, `purchase_order`, `expected_arrival`, `vehicle_number`, `driver_name`, `status`)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'EXPECTED')
            ");
            $stmt->execute([
                $asnId,
                $asnNum,
                $input['supplier_id'] ?? 'SUPP-' . rand(100, 999),
                $input['supplier_name'],
                $input['purchase_order'],
                $input['expected_arrival'],
                $input['vehicle_number'] ?? 'TRK-' . rand(100, 999) . '-APX',
                $input['driver_name'] ?? 'Unknown Driver'
            ]);

            $stmtItem = $this->pdo->prepare("
                INSERT INTO `inbound_asn_items` (`asn_id`, `sku`, `expected_qty`)
                VALUES (?, ?, ?)
            ");
            foreach ($input['items'] as $item) {
                $stmtItem->execute([$asnId, $item['sku'], $item['expected_qty']]);
            }

            $this->logEvent($asnId, 'ASN_CREATED', "ASN $asnNum created for PO " . $input['purchase_order'], null, 'EXPECTED');

            $this->pdo->commit();
            echo json_encode(['status' => 'success', 'message' => 'ASN created successfully', 'data' => ['id' => $asnId, 'asn_number' => $asnNum]]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve gate logs.
     */
    public function listGateArrivals(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM gate_arrivals ORDER BY gate_in_time DESC");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Check-in vehicle at gate and run Auto-Dock Allocation.
     */
    public function registerGateArrival(): void {
        $this->checkPermission('inbound.gate.checkin');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['asn_id'])) {
                throw new Exception("ASN ID is required.");
            }
            $asnId = $input['asn_id'];

            // Fetch ASN detail
            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            $this->validateStateTransition($asn['status'], 'ARRIVED');

            $this->pdo->beginTransaction();

            // Run Dock Doors selection algorithm
            // Match with available inbound docks in the active warehouse
            $stmt = $this->pdo->prepare("
                SELECT * FROM dock_doors 
                WHERE status = 'Available' AND dock_type = 'Inbound'
                ORDER BY id ASC 
                LIMIT 1
            ");
            $stmt->execute();
            $dock = $stmt->fetch();

            $assignedDock = $dock ? $dock['id'] : null;

            // Insert gate arrival log
            $stmt = $this->pdo->prepare("
                INSERT INTO `gate_arrivals` (`asn_id`, `vehicle_number`, `driver_name`, `gate_in_time`, `assigned_dock`, `security_verified`, `status`)
                VALUES (?, ?, ?, NOW(), ?, 1, ?)
            ");
            $gateStatus = $assignedDock ? 'Docked' : 'Checked-In';
            $stmt->execute([$asnId, $asn['vehicle_number'], $asn['driver_name'], $assignedDock, $gateStatus]);

            // Update dock door occupancy if dock is assigned
            if ($assignedDock) {
                $stmt = $this->pdo->prepare("UPDATE dock_doors SET status = 'In Use', current_truck = ? WHERE id = ?");
                $stmt->execute([$asn['vehicle_number'], $assignedDock]);
            }

            // Update ASN state
            $nextState = $assignedDock ? 'DOCKED' : 'ARRIVED';
            $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = ?, assigned_dock = ? WHERE id = ?");
            $stmt->execute([$nextState, $assignedDock, $asnId]);

            $this->logEvent($asnId, 'GATE_CHECKIN', "Vehicle checked in at gate. Assigned dock: " . ($dock ? $dock['dock_code'] : 'None'), $asn['status'], $nextState);

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => 'Gate arrival registered successfully',
                'data' => [
                    'status' => $nextState,
                    'assigned_dock' => $assignedDock,
                    'dock_code' => $dock ? $dock['dock_code'] : null
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve dock occupancy list.
     */
    public function listDockStatuses(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM dock_doors");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Submit scanned receiving quantities (Supports Partial Receiving and logs Exceptions).
     */
    public function submitReceiving(): void {
        $this->checkPermission('inbound.receiving.perform');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['asn_id']) || empty($input['scans'])) {
                throw new Exception("ASN ID and scan quantities are required.");
            }
            $asnId = $input['asn_id'];

            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            // Guard state transition
            $this->validateStateTransition($asn['status'], 'RECEIVING');

            $this->pdo->beginTransaction();

            // Set state to RECEIVING if not already
            $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = 'RECEIVING' WHERE id = ?");
            $stmt->execute([$asnId]);

            $hasException = false;
            $mismatchLogs = [];

            $stmtAsnItem = $this->pdo->prepare("SELECT expected_qty FROM inbound_asn_items WHERE asn_id = ? AND sku = ?");
            $stmtInsertLog = $this->pdo->prepare("
                INSERT INTO `receiving_log` (`asn_id`, `sku`, `expected_qty`, `received_qty`, `damaged_qty`, `missing_qty`, `received_by`, `received_at`)
                VALUES (?, ?, ?, ?, ?, ?, 'EMP-102', NOW())
            ");

            foreach ($input['scans'] as $scan) {
                $sku = $scan['sku'];
                $scanned = (int)$scan['received_qty'];
                $damaged = (int)($scan['damaged_qty'] ?? 0);
                
                $stmtAsnItem->execute([$asnId, $sku]);
                $expected = (int)$stmtAsnItem->fetchColumn();

                $missing = $expected - $scanned;
                if ($missing < 0) $missing = 0; // extra received items

                $stmtInsertLog->execute([$asnId, $sku, $expected, $scanned, $damaged, $missing,]);
                $logId = $this->pdo->lastInsertId();

                // Auto-generate Exceptions if variance exists
                if ($scanned !== $expected) {
                    $hasException = true;
                    $mismatchLogs[] = "SKU $sku mismatch: Expected $expected, Received $scanned. Missing: $missing.";
                    
                    $exCode = 'EX-INC-' . uniqid();
                    $stmtEx = $this->pdo->prepare("
                        INSERT INTO `inbound_exceptions` (`exception_code`, `type`, `reference_id`, `description`, `status`)
                        VALUES (?, 'Quantity Mismatch', ?, ?, 'PENDING REVIEW')
                    ");
                    $stmtEx->execute([$exCode, $asnId, "Quantity Mismatch for SKU $sku. Expected: $expected, Scanned: $scanned."]);
                }

                if ($damaged > 0) {
                    $hasException = true;
                    $mismatchLogs[] = "SKU $sku has $damaged damaged units.";

                    $exCode = 'EX-INC-' . uniqid();
                    $stmtEx = $this->pdo->prepare("
                        INSERT INTO `inbound_exceptions` (`exception_code`, `type`, `reference_id`, `description`, `status`)
                        VALUES (?, 'Damaged Goods', ?, ?, 'PENDING REVIEW')
                    ");
                    $stmtEx->execute([$exCode, $asnId, "$damaged units of SKU $sku arrived damaged."]);
                }

                // If items are received, auto-create Putaway Recommendations
                $acceptedQty = $scanned - $damaged;
                if ($acceptedQty > 0) {
                    // Direct targeting ID mapping: find the best-fit slot with enough FREE capacity
                    // (capacity minus stock already registered in inventory_locations for that slot)
                    $stmtSlot = $this->pdo->prepare("
                        SELECT s.slot_id, r.rack_id,
                               (s.capacity - COALESCE((
                                   SELECT SUM(il.quantity)
                                   FROM inventory_locations il
                                   WHERE il.entity_slot_id = s.slot_id
                               ), 0)) AS free_qty
                        FROM warehouse_slots s
                        INNER JOIN warehouse_shelves sh ON s.shelf_id = sh.shelf_id
                        INNER JOIN warehouse_racks r ON sh.rack_id = r.rack_id
                        INNER JOIN warehouse_entities we ON r.rack_id = we.id
                        WHERE s.capacity > 0
                        HAVING free_qty >= ?
                        ORDER BY free_qty ASC, s.slot_id ASC
                        LIMIT 1
                    ");
                    $stmtSlot->execute([$acceptedQty]);
                    $slot = $stmtSlot->fetch();

                    // No auto-slot when nothing fits; operators assign a location manually in Put-away
                    $recZone = 'storage-a';
                    $recRack = $slot ? $slot['rack_id'] : null;
                    $recSlot = $slot ? $slot['slot_id'] : null;

                    $stmtRec = $this->pdo->prepare("
                        INSERT INTO `putaway_recommendations` (`receiving_log_id`, `sku`, `qty`, `recommended_zone`, `recommended_rack`, `recommended_shelf`, `recommended_slot`, `warehouse_entity_id`, `status`)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
                    ");
                    $stmtRec->execute([$logId, $sku, $acceptedQty, $recZone, $recRack, null, $recSlot, $recRack]);
                }
            }

            // Update state machine and set previous_status to support exception restoration
            $nextState = $hasException ? 'EXCEPTION' : 'INSPECTING';
            $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = ?, previous_status = 'INSPECTING' WHERE id = ?");
            $stmt->execute([$nextState, $asnId]);

            $metadata = $hasException ? implode('; ', $mismatchLogs) : "Receiving scanned successfully. All quantities match.";
            $this->logEvent($asnId, $hasException ? 'RECEIVING_EXCEPTION' : 'RECEIVING_COMPLETED', $metadata, 'RECEIVING', $nextState);

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => $hasException ? 'Receiving logged with exceptions.' : 'Receiving completed.',
                'data' => [
                    'status' => $nextState,
                    'exceptions_found' => $hasException
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Submit quality control inspection report.
     */
    public function submitQualityCheck(): void {
        $this->checkPermission('inbound.quality.inspect');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['asn_id']) || empty($input['inspections'])) {
                throw new Exception("ASN ID and quality inspection metrics are required.");
            }
            $asnId = $input['asn_id'];

            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            $this->validateStateTransition($asn['status'], 'INSPECTING');

            $this->pdo->beginTransaction();

            $hasQcFail = false;
            $stmtUpdateQc = $this->pdo->prepare("
                INSERT INTO `quality_inspections` (`receiving_log_id`, `sku`, `inspection_status`, `inspector`, `damaged_qty`, `rejected_qty`, `reason`, `quarantine_location`, `inspected_at`)
                VALUES (?, ?, ?, 'Alex Vance', ?, ?, ?, ?, NOW())
            ");

            foreach ($input['inspections'] as $insp) {
                $logId = $insp['receiving_log_id'];
                $sku = $insp['sku'];
                $status = $insp['status']; // 'PASS', 'FAIL', 'PARTIAL_PASS'
                $rejected = (int)($insp['rejected_qty'] ?? 0);
                $reason = $insp['reason'] ?? '';

                $stmtUpdateQc->execute([$logId, $sku, $status, 0, $rejected, $reason, $rejected > 0 ? 'Z-REC' : null]);

                if ($status === 'FAIL' || $status === 'PARTIAL_PASS') {
                    $hasQcFail = true;
                    // Log Exception
                    $exCode = 'EX-INC-' . uniqid();
                    $stmtEx = $this->pdo->prepare("
                        INSERT INTO `inbound_exceptions` (`exception_code`, `type`, `reference_id`, `description`, `status`)
                        VALUES (?, 'Quality Failure', ?, ?, 'PENDING REVIEW')
                    ");
                    $stmtEx->execute([$exCode, $asnId, "QC Inspection failed for SKU $sku. Rejected quantity: $rejected. Reason: $reason."]);
                }
            }

            $nextState = $hasQcFail ? 'EXCEPTION' : 'PUTAWAY';
            $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = ?, previous_status = 'PUTAWAY' WHERE id = ?");
            $stmt->execute([$nextState, $asnId]);

            $this->logEvent($asnId, $hasQcFail ? 'QUALITY_CHECK_EXCEPTION' : 'QUALITY_CHECK_PASSED', $hasQcFail ? 'QA Failures recorded.' : 'All items passed quality check.', 'INSPECTING', $nextState);

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => $hasQcFail ? 'Quality check logged with failures.' : 'Quality check passed.',
                'data' => [
                    'status' => $nextState
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve put-away recommendations.
     */
    public function listPutawayRecommendations(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("
                SELECT r.*, asn.asn_number 
                FROM putaway_recommendations r
                LEFT JOIN receiving_log rl ON r.receiving_log_id = rl.id
                LEFT JOIN inbound_asns asn ON rl.asn_id = asn.id
                WHERE r.status = 'PENDING'
            ");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Complete Put-away task with row locking and quantity capacity checks.
     */
    public function completePutaway(): void {
        $this->checkPermission('inbound.putaway.execute');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['recommendation_id']) || empty($input['slot_id'])) {
                throw new Exception("Recommendation ID and target Slot ID are required.");
            }
            $recId = $input['recommendation_id'];
            $slotId = $input['slot_id'];

            // Fetch recommendation
            $stmt = $this->pdo->prepare("
                SELECT r.*, rl.asn_id 
                FROM putaway_recommendations r
                LEFT JOIN receiving_log rl ON r.receiving_log_id = rl.id
                WHERE r.id = ?
            ");
            $stmt->execute([$recId]);
            $rec = $stmt->fetch();
            if (!$rec) {
                throw new Exception("Putaway recommendation not found: $recId");
            }
            $asnId = $rec['asn_id'];

            // Fetch ASN detail
            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            $this->validateStateTransition($asn['status'], 'PUTAWAY');

            // 1. Begin Database Transaction
            $this->pdo->beginTransaction();

            // 2. Concurrency Lock: SELECT FOR UPDATE on target slot
            $stmt = $this->pdo->prepare("SELECT capacity, occupied FROM warehouse_slots WHERE slot_id = ? FOR UPDATE");
            $stmt->execute([$slotId]);
            $slot = $stmt->fetch();
            if (!$slot) {
                throw new Exception("Slot not found in warehouse_slots: $slotId");
            }

            // 3. Sum occupied quantity currently in this slot
            $stmt = $this->pdo->prepare("SELECT COALESCE(SUM(quantity), 0) FROM inventory_locations WHERE entity_slot_id = ?");
            $stmt->execute([$slotId]);
            $currentOccupied = (int)$stmt->fetchColumn();

            $capacity = (int)$slot['capacity'];
            $qty = (int)$rec['qty'];

            if ($currentOccupied + $qty > $capacity) {
                throw new Exception("CAPACITY_EXCEEDED: Slot $slotId available capacity is " . ($capacity - $currentOccupied) . " units, but tried to put away $qty units.");
            }

            // 4. Resolve Warehouse ID (slots have no direct warehouse ref; walk up the hierarchy)
            $stmt = $this->pdo->prepare("
                SELECT we.warehouse_id
                FROM warehouse_slots s
                LEFT JOIN warehouse_shelves sh ON s.shelf_id = sh.shelf_id
                INNER JOIN warehouse_entities we ON sh.rack_id = we.id
                WHERE s.slot_id = ?
                LIMIT 1
            ");
            $stmt->execute([$slotId]);
            $whId = (int)$stmt->fetchColumn();
            if (!$whId) {
                throw new Exception("Unable to resolve warehouse for slot $slotId.");
            }

            // 5. Create or Update Inventory Location record
            $stmt = $this->pdo->prepare("
                SELECT id FROM inventory_locations 
                WHERE entity_slot_id = ? AND product_id = ? AND warehouse_id = ?
            ");
            $stmt->execute([$slotId, $rec['sku'], $whId]);
            $existing = $stmt->fetch();

            if ($existing) {
                $stmt = $this->pdo->prepare("UPDATE inventory_locations SET quantity = quantity + ?, updated_at = NOW() WHERE id = ?");
                $stmt->execute([$qty, $existing['id']]);
            } else {
                $stmt = $this->pdo->prepare("
                    INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, quantity, status)
                    VALUES (?, ?, ?, ?, 'Available')
                ");
                $stmt->execute([$whId, $slotId, $rec['sku'], $qty]);
            }

            // 6. Update Slot occupied status flag
            $stmt = $this->pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?");
            $stmt->execute([$slotId]);

            // 7. Complete recommendation
            $stmt = $this->pdo->prepare("UPDATE putaway_recommendations SET status = 'COMPLETED', completed_at = NOW() WHERE id = ?");
            $stmt->execute([$recId]);

            // Log event
            $this->logEvent($asnId, 'PUTAWAY_COMPLETED', "Putaway of $qty units of " . $rec['sku'] . " to Slot $slotId complete.");

            // 8. Auto-transition ASN status to GRN_PENDING if all items are put away
            $stmt = $this->pdo->prepare("
                SELECT COUNT(*) FROM putaway_recommendations r
                LEFT JOIN receiving_log rl ON r.receiving_log_id = rl.id
                WHERE rl.asn_id = ? AND r.status = 'PENDING'
            ");
            $stmt->execute([$asnId]);
            $pendingRecs = (int)$stmt->fetchColumn();

            $nextState = $asn['status'];
            if ($pendingRecs === 0) {
                $nextState = 'GRN_PENDING';
                $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = 'GRN_PENDING' WHERE id = ?");
                $stmt->execute([$asnId]);

                // Auto-create GRN Draft
                $stmtItemSum = $this->pdo->prepare("
                    SELECT COALESCE(SUM(expected_qty), 0) as expected, 
                           COALESCE(SUM(received_qty), 0) as received, 
                           COALESCE(SUM(damaged_qty), 0) as damaged
                    FROM receiving_log WHERE asn_id = ?
                ");
                $stmtItemSum->execute([$asnId]);
                $sum = $stmtItemSum->fetch();

                $grnNum = 'GRN-' . date('Y') . '-' . str_pad(rand(1, 99999), 5, '0', STR_PAD_LEFT);
                $totalAccepted = $sum['received'] - $sum['damaged'];

                $stmtGrn = $this->pdo->prepare("
                    INSERT INTO `goods_received_notes` (`grn_number`, `asn_id`, `purchase_order`, `total_expected`, `total_received`, `total_damaged`, `total_accepted`, `status`)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'DRAFT')
                ");
                $stmtGrn->execute([$grnNum, $asnId, $asn['purchase_order'], $sum['expected'], $sum['received'], $sum['damaged'], $totalAccepted]);
            }

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => 'Put-away completed successfully.',
                'data' => [
                    'status' => $nextState
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Resolve exception and restore status to the previous operational state.
     */
    public function resolveException(): void {
        $this->checkPermission('inbound.exception.resolve');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['exception_id'])) {
                throw new Exception("Exception ID is required.");
            }
            $exId = $input['exception_id'];

            $this->pdo->beginTransaction();

            // Fetch Exception details
            $stmt = $this->pdo->prepare("SELECT * FROM inbound_exceptions WHERE id = ?");
            $stmt->execute([$exId]);
            $ex = $stmt->fetch();
            if (!$ex) {
                throw new Exception("Exception not found: $exId");
            }
            $asnId = $ex['reference_id'];

            // Fetch ASN details
            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            // Restore state to previous_status
            $restoreState = $asn['previous_status'] ?? 'RECEIVING';
            
            // Update Exception Status
            $stmt = $this->pdo->prepare("UPDATE inbound_exceptions SET status = 'RESOLVED', resolved_at = NOW() WHERE id = ?");
            $stmt->execute([$exId]);

            // Check if there are other pending exceptions for this ASN
            $stmt = $this->pdo->prepare("
                SELECT COUNT(*) FROM inbound_exceptions 
                WHERE reference_id = ? AND status = 'PENDING REVIEW'
            ");
            $stmt->execute([$asnId]);
            $pending = (int)$stmt->fetchColumn();

            $nextState = $asn['status'];
            if ($pending === 0) {
                // Return to the previous active operational state
                $nextState = $restoreState;
                $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = ?, previous_status = NULL WHERE id = ?");
                $stmt->execute([$restoreState, $asnId]);
            }

            // Log event
            $this->logEvent($asnId, 'EXCEPTION_RESOLVED', "Exception " . $ex['exception_code'] . " resolved. Returning to state: $nextState.", 'EXCEPTION', $nextState);

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => 'Exception resolved successfully.',
                'data' => [
                    'status' => $nextState
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve Goods Received Notes (GRNs).
     */
    public function listGRNs(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM goods_received_notes ORDER BY created_at DESC");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Finalize GRN (restricted to authorized managers).
     */
    public function finalizeGRN(): void {
        $this->checkPermission('inbound.grn.finalize');
        try {
            $input = json_decode(file_get_contents('php://input'), true);
            if (empty($input['grn_id'])) {
                throw new Exception("GRN ID is required.");
            }
            $grnId = $input['grn_id'];

            // Fetch GRN details
            $stmt = $this->pdo->prepare("SELECT * FROM goods_received_notes WHERE id = ?");
            $stmt->execute([$grnId]);
            $grn = $stmt->fetch();
            if (!$grn) {
                throw new Exception("GRN not found: $grnId");
            }
            $asnId = $grn['asn_id'];

            // Fetch ASN details
            $stmt = $this->pdo->prepare("SELECT * FROM inbound_asns WHERE id = ?");
            $stmt->execute([$asnId]);
            $asn = $stmt->fetch();
            if (!$asn) {
                throw new Exception("ASN not found: $asnId");
            }

            // Enforce GRN Guard: Put-away must be complete (status GRN_PENDING)
            if ($asn['status'] !== 'GRN_PENDING') {
                throw new Exception("GRN_FINALIZE_ERROR: Cannot finalize GRN. Inbound status must be 'GRN_PENDING' (all items must be fully received, inspected, and put away).");
            }

            $this->pdo->beginTransaction();

            // Enforce all required items satisfy their expected quantities
            // Unless exception is resolved or user overrides.
            $stmtPendingRec = $this->pdo->prepare("
                SELECT COUNT(*) FROM putaway_recommendations r
                LEFT JOIN receiving_log rl ON r.receiving_log_id = rl.id
                WHERE rl.asn_id = ? AND r.status = 'PENDING'
            ");
            $stmtPendingRec->execute([$asnId]);
            $pendingRecs = (int)$stmtPendingRec->fetchColumn();
            if ($pendingRecs > 0) {
                throw new Exception("GRN_FINALIZE_ERROR: Cannot finalize GRN. Putaway tasks are still pending.");
            }

            // Update GRN status
            $stmt = $this->pdo->prepare("UPDATE goods_received_notes SET status = 'COMPLETED', completed_at = NOW() WHERE id = ?");
            $stmt->execute([$grnId]);

            // Update ASN status
            $stmt = $this->pdo->prepare("UPDATE inbound_asns SET status = 'COMPLETED' WHERE id = ?");
            $stmt->execute([$asnId]);

            // Log event
            $this->logEvent($asnId, 'GRN_FINALIZED', "GRN " . $grn['grn_number'] . " finalized by authorized user.", 'GRN_PENDING', 'COMPLETED');

            $this->pdo->commit();
            echo json_encode([
                'status' => 'success',
                'message' => 'GRN finalized successfully. Inbound run is complete.',
                'data' => [
                    'status' => 'COMPLETED'
                ]
            ]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve Inbound exceptions.
     */
    public function listExceptions(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM inbound_exceptions ORDER BY created_at DESC");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve Inbound audit events logs.
     */
    public function listEvents(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("
                SELECT e.*, asn.asn_number 
                FROM inbound_events e
                LEFT JOIN inbound_asns asn ON e.inbound_id = asn.id
                ORDER BY e.timestamp DESC
            ");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Retrieve Inbound documents list.
     */
    public function listDocuments(): void {
        $this->checkPermission('inbound.view');
        try {
            $stmt = $this->pdo->query("SELECT * FROM inbound_documents ORDER BY uploaded_at DESC");
            echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
