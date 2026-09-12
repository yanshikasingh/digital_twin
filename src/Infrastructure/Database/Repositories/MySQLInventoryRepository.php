<?php
namespace App\Infrastructure\Database\Repositories;

use PDO;

/**
 * Infrastructure MySQL Repository for Inventory & Product data access.
 */
class MySQLInventoryRepository {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function findAllProducts(): array {
        $stmt = $this->pdo->query("
            SELECT p.*, prof.profile_name 
            FROM products p 
            LEFT JOIN product_profiles prof ON p.profile_id = prof.id 
            ORDER BY p.name ASC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findProductProfiles(): array {
        $stmt = $this->pdo->query("SELECT * FROM product_profiles ORDER BY profile_name ASC");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findInventoryLocations(): array {
        $stmt = $this->pdo->query("
            SELECT il.*, p.name as product_name, p.weight_class, b.batch_number, s.slot_code
            FROM inventory_locations il
            JOIN products p ON il.product_id = p.sku
            LEFT JOIN inventory_batches b ON il.batch_id = b.id
            LEFT JOIN warehouse_slots s ON il.entity_slot_id = s.slot_id
            ORDER BY il.updated_at DESC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findInventoryMovements(int $limit = 100): array {
        $stmt = $this->pdo->prepare("
            SELECT im.*, p.name as product_name
            FROM inventory_movements im
            JOIN products p ON im.product_id = p.sku
            ORDER BY im.timestamp DESC
            LIMIT ?
        ");
        $stmt->bindValue(1, $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function calculateInventoryStatistics(): array {
        $totalProducts = $this->pdo->query("SELECT COUNT(*) FROM products")->fetchColumn();
        $totalStock = $this->pdo->query("SELECT SUM(quantity) FROM inventory_locations")->fetchColumn() ?: 0;
        $reservedStock = $this->pdo->query("SELECT SUM(reserved_quantity) FROM inventory_locations")->fetchColumn() ?: 0;
        $activeLocations = $this->pdo->query("SELECT COUNT(DISTINCT entity_slot_id) FROM inventory_locations WHERE quantity > 0")->fetchColumn();

        return [
            'total_skus' => (int)$totalProducts,
            'total_units' => (int)$totalStock,
            'reserved_units' => (int)$reservedStock,
            'available_units' => (int)($totalStock - $reservedStock),
            'occupied_slots' => (int)$activeLocations
        ];
    }

    public function findInventoryOverview(): array {
        $scalar = function (string $sql, array $params = []) {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($params);
            return (int)$stmt->fetchColumn();
        };

        $totalSkus = $scalar("SELECT COUNT(*) FROM products");
        $totalUnits = $scalar("SELECT COALESCE(SUM(quantity),0) FROM inventory_locations");
        $reservedUnits = $scalar("SELECT COALESCE(SUM(reserved_quantity),0) FROM inventory_locations");
        $blockedUnits = $scalar("SELECT COALESCE(SUM(quantity),0) FROM inventory_locations WHERE status IN ('Quarantine','Damaged','Blocked')");
        $availableUnits = $totalUnits - $reservedUnits - $blockedUnits;

        $onHand = [];
        foreach ($this->pdo->query("SELECT product_id, COALESCE(SUM(quantity),0) AS qty FROM inventory_locations GROUP BY product_id")->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $onHand[$row['product_id']] = (int)$row['qty'];
        }
        $rules = $this->pdo->query("SELECT product_id, minimum_quantity FROM replenishment_rules")->fetchAll(PDO::FETCH_KEY_PAIR);

        $lowStockItems = [];
        $lowCount = 0;
        $outCount = 0;
        $allSkus = $this->pdo->query("SELECT sku FROM products")->fetchAll(PDO::FETCH_COLUMN);
        foreach ($allSkus as $sku) {
            $qty = $onHand[$sku] ?? 0;
            $min = isset($rules[$sku]) ? (int)$rules[$sku] : 0;
            if ($qty <= 0) {
                $outCount++;
            } else if ($min > 0 && $qty < $min) {
                $lowCount++;
                $lowStockItems[] = ['sku' => $sku, 'quantity' => $qty, 'reorder_level' => $min];
            }
        }

        $unitValues = [
            'SKU-1001' => 599, 'SKU-1002' => 189, 'SKU-1003' => 450, 'SKU-1004' => 64,
            'SKU-ELEC-002' => 3499, 'SKU-ELEC-003' => 399, 'SKU-ELEC-004' => 789, 'SKU-ELEC-005' => 1799,
            'SKU-ELEC-006' => 99, 'SKU-ELEC-007' => 169, 'SKU-ELEC-008' => 179,
            'SKU-CHEM-002' => 450, 'SKU-CHEM-003' => 135, 'SKU-CHEM-004' => 210, 'SKU-CHEM-005' => 980,
            'SKU-PHAR-001' => 1950, 'SKU-PHAR-002' => 310, 'SKU-PHAR-003' => 650, 'SKU-PHAR-004' => 45,
            'SKU-PHAR-005' => 88, 'SKU-PHAR-006' => 72,
            'SKU-FOOD-001' => 24, 'SKU-FOOD-002' => 120, 'SKU-FOOD-003' => 64, 'SKU-FOOD-004' => 380,
            'SKU-FOOD-005' => 240, 'SKU-FOOD-006' => 42,
            'SKU-TOOL-001' => 229, 'SKU-TOOL-002' => 299, 'SKU-TOOL-003' => 549, 'SKU-TOOL-004' => 189, 'SKU-TOOL-005' => 699,
            'SKU-AUTO-001' => 119, 'SKU-AUTO-002' => 329, 'SKU-AUTO-003' => 1150, 'SKU-AUTO-004' => 460,
            'SKU-PACK-002' => 84, 'SKU-PACK-003' => 95, 'SKU-PACK-004' => 28,
            'SKU-APPA-001' => 165, 'SKU-APPA-002' => 149, 'SKU-APPA-003' => 58, 'SKU-APPA-004' => 210,
            'SKU-OFFC-001' => 1450, 'SKU-OFFC-002' => 68, 'SKU-OFFC-003' => 1295,
            'GEN-AUD-101' => 249, 'GEN-PWR-102' => 49, 'GEN-APP-103' => 89, 'GEN-HYG-104' => 69,
            'GEN-ACC-105' => 129, 'GEN-ACC-106' => 44, 'GEN-TLS-107' => 219, 'GEN-TLS-108' => 159,
            'GEN-FIT-109' => 349, 'GEN-OUT-110' => 32, 'GEN-AUT-111' => 179, 'GEN-AUT-112' => 79,
            'COLD-MLK-107' => 6, 'COLD-CHS-107' => 8, 'COLD-YOG-107' => 5, 'COLD-BER-108' => 4,
            'COLD-GRN-108' => 3, 'COLD-JUC-108' => 7, 'COLD-BEEF-109' => 34, 'COLD-CHK-109' => 12,
            'COLD-KEG-109' => 145, 'GEN-PCK-113' => 38, 'GEN-PCK-114' => 74, 'GEN-PCK-115' => 110
        ];
        $totalValue = 0;
        foreach ($onHand as $sku => $qty) {
            $val = $unitValues[$sku] ?? 75.0;
            $totalValue += $qty * $val;
        }

        $skuStock = [];
        $names = [];
        foreach ($this->pdo->query("SELECT sku, name FROM products")->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $names[$p['sku']] = $p['name'];
        }
        foreach ($names as $sku => $name) {
            $qty = $onHand[$sku] ?? 0;
            $min = isset($rules[$sku]) ? (int)$rules[$sku] : 0;
            $skuStock[] = [
                'sku' => $sku,
                'name' => $name,
                'quantity' => $qty,
                'status' => $qty <= 0 ? 'Out of Stock' : ($min > 0 && $qty < $min ? 'Low Stock' : 'In Stock')
            ];
        }

        return [
            'total_skus' => $totalSkus,
            'total_units' => $totalUnits,
            'available_units' => $availableUnits,
            'reserved_units' => $reservedUnits,
            'blocked_units' => $blockedUnits,
            'low_stock_count' => $lowCount,
            'out_of_stock_count' => $outCount,
            'estimated_value' => $totalValue,
            'low_stock_items' => $lowStockItems,
            'sku_stock' => $skuStock
        ];
    }

    public function findStockLevels(array $filters = []): array {
        $rows = $this->pdo->query("
            SELECT il.entity_slot_id AS slot_code,
                   il.product_id AS sku,
                   p.name AS product_name,
                   COALESCE(pp.profile_name, '') AS category,
                   SUM(il.quantity) AS quantity,
                   SUM(il.reserved_quantity) AS reserved,
                   MAX(il.status) AS status
            FROM inventory_locations il
            JOIN products p ON p.sku = il.product_id
            LEFT JOIN product_profiles pp ON pp.id = p.profile_id
            GROUP BY il.entity_slot_id, il.product_id, p.name, pp.profile_name
            ORDER BY il.product_id ASC, il.entity_slot_id ASC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $zone = isset($filters['zone']) ? trim($filters['zone']) : '';
        $rack = isset($filters['rack']) ? trim($filters['rack']) : '';
        $category = isset($filters['category']) ? trim($filters['category']) : '';
        $status = isset($filters['status']) ? trim($filters['status']) : '';
        $search = isset($filters['search']) ? mb_strtolower(trim($filters['search'])) : '';

        $result = [];
        foreach ($rows as $row) {
            $loc = $this->deriveLocation((string)$row['slot_code']);
            $row['zone'] = $loc['zone'];
            $row['rack'] = $loc['rack'];
            if ($zone !== '' && $row['zone'] !== $zone) continue;
            if ($rack !== '' && $row['rack'] !== $rack) continue;
            if ($category !== '' && $row['category'] !== $category) continue;
            if ($status !== '' && $row['status'] !== $status) continue;
            if ($search !== '') {
                $hay = mb_strtolower($row['sku'] . ' ' . $row['product_name'] . ' ' . $row['slot_code']);
                if (strpos($hay, $search) === false) continue;
            }
            $result[] = [
                'sku' => $row['sku'],
                'product_name' => $row['product_name'],
                'category' => $row['category'],
                'available' => (int)$row['quantity'] - (int)$row['reserved'],
                'reserved' => (int)$row['reserved'],
                'location' => $row['slot_code'],
                'zone' => $row['zone'],
                'rack' => $row['rack'],
                'status' => $row['status']
            ];
        }
        return $result;
    }

    public function findInventoryBatches(): array {
        $rows = $this->pdo->query("
            SELECT b.batch_number,
                   b.product_id AS sku,
                   p.name AS product_name,
                   MAX(b.manufacture_date) AS manufacture_date,
                   MAX(b.expiry_date) AS expiry_date,
                   MAX(b.supplier_id) AS supplier,
                   COALESCE(SUM(il.quantity), 0) AS on_hand,
                   COUNT(DISTINCT il.entity_slot_id) AS locations
            FROM inventory_batches b
            JOIN products p ON p.sku = b.product_id
            LEFT JOIN inventory_locations il ON il.batch_id = b.id
            GROUP BY b.batch_number, b.product_id, p.name
            ORDER BY b.batch_number ASC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $today = new \DateTime();
        foreach ($rows as &$row) {
            $daysLeft = null;
            if ($row['expiry_date']) {
                $expiry = new \DateTime($row['expiry_date']);
                $daysLeft = (int)$today->diff($expiry)->format('%r%a');
            }
            $row['on_hand'] = (int)$row['on_hand'];
            $row['locations'] = (int)$row['locations'];
            $row['days_left'] = $daysLeft;
        }
        return $rows;
    }

    public function findReorderNeeds(): array {
        $stmt = $this->pdo->query("
            SELECT rr.product_id AS sku,
                   p.name AS product_name,
                   rr.minimum_quantity,
                   rr.maximum_quantity,
                   rr.preferred_zone,
                   rr.strategy,
                   COALESCE(SUM(il.quantity), 0) AS on_hand
            FROM replenishment_rules rr
            JOIN products p ON p.sku = rr.product_id
            LEFT JOIN inventory_locations il ON il.product_id = rr.product_id
            GROUP BY rr.product_id, p.name, rr.minimum_quantity, rr.maximum_quantity, rr.preferred_zone, rr.strategy
            ORDER BY (COALESCE(SUM(il.quantity), 0) / rr.minimum_quantity) ASC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $result = [];
        foreach ($stmt as $row) {
            $onHand = (int)$row['on_hand'];
            $min = (int)$row['minimum_quantity'];
            $status = $onHand <= 0 ? 'Out of Stock' : ($onHand < $min ? 'Low Stock' : 'OK');
            $result[] = [
                'sku' => $row['sku'],
                'product_name' => $row['product_name'],
                'on_hand' => $onHand,
                'minimum_quantity' => $min,
                'maximum_quantity' => (int)$row['maximum_quantity'],
                'suggested_order' => max(0, (int)$row['maximum_quantity'] - $onHand),
                'preferred_zone' => $row['preferred_zone'],
                'strategy' => $row['strategy'],
                'status' => $status
            ];
        }
        return $result;
    }

    private function deriveLocation(string $slotCode): array {
        if (preg_match('/SL-RACK-(\d{3})/', $slotCode, $m)) {
            $rackNum = (int)$m[1];
            return ['rack' => (string)$rackNum, 'zone' => $this->rackZoneMap($rackNum)];
        }
        if (preg_match('/SL-R-A[12]/', $slotCode)) return ['rack' => '', 'zone' => 'Storage Zone A'];
        if (preg_match('/SL-R-B/', $slotCode)) return ['rack' => '', 'zone' => 'Storage Zone B'];
        if (preg_match('/SL-R-C/', $slotCode)) return ['rack' => '', 'zone' => 'Cold Storage'];
        if (preg_match('/SL-R-D/', $slotCode)) return ['rack' => '', 'zone' => 'Bulk Storage'];
        return ['rack' => '', 'zone' => 'Other'];
    }

    private function rackZoneMap(int $rackNum): string {
        if ($rackNum >= 101 && $rackNum <= 103) return 'Storage Zone A';
        if ($rackNum >= 104 && $rackNum <= 106) return 'Storage Zone B';
        if ($rackNum >= 107 && $rackNum <= 109) return 'Cold Storage';
        if ($rackNum >= 110 && $rackNum <= 112) return 'Bulk Storage';
        return 'Other';
    }
}
