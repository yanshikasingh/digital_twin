<?php
namespace App\Controllers;

use PDO;

class SupplierController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `supplier_directory` (
                `id` VARCHAR(50) PRIMARY KEY,
                `supplier_code` VARCHAR(50) UNIQUE NOT NULL,
                `company_name` VARCHAR(100) NOT NULL,
                `category` VARCHAR(50) NOT NULL,
                `contact_person` VARCHAR(100) NOT NULL,
                `email` VARCHAR(100) NOT NULL,
                `phone` VARCHAR(50) NOT NULL,
                `city` VARCHAR(100) NOT NULL,
                `country` VARCHAR(100) DEFAULT 'USA',
                `on_time_delivery_pct` DECIMAL(5,2) DEFAULT 98.0,
                `quality_pass_pct` DECIMAL(5,2) DEFAULT 99.2,
                `lead_time_days` INT DEFAULT 3,
                `status` VARCHAR(50) DEFAULT 'Active'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `purchase_orders` (
                `id` VARCHAR(50) PRIMARY KEY,
                `po_number` VARCHAR(50) UNIQUE NOT NULL,
                `supplier_id` VARCHAR(50) NOT NULL,
                `issue_date` DATE NOT NULL,
                `expected_delivery` DATE NOT NULL,
                `total_amount` DECIMAL(12,2) NOT NULL,
                `status` VARCHAR(50) DEFAULT 'Approved',
                `payment_terms` VARCHAR(50) DEFAULT 'Net 30'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");
    }

    public function getOverview(): void {
        $stats = [
            'total_suppliers'     => (int)($this->pdo->query("SELECT COUNT(*) FROM supplier_directory")->fetchColumn() ?: 0),
            'active_suppliers'    => (int)($this->pdo->query("SELECT COUNT(*) FROM supplier_directory WHERE status = 'Active'")->fetchColumn() ?: 0),
            'open_pos'            => (int)($this->pdo->query("SELECT COUNT(*) FROM purchase_orders WHERE status IN ('Approved', 'Shipped')")->fetchColumn() ?: 0),
            'total_po_value'      => round((float)($this->pdo->query("SELECT SUM(total_amount) FROM purchase_orders WHERE status != 'Closed'")->fetchColumn() ?: 0.0), 2),
            'avg_otd_pct'         => round((float)($this->pdo->query("SELECT AVG(on_time_delivery_pct) FROM supplier_directory")->fetchColumn() ?: 97.2), 1),
            'avg_quality_pass'    => round((float)($this->pdo->query("SELECT AVG(quality_pass_pct) FROM supplier_directory")->fetchColumn() ?: 99.0), 1),
        ];

        if ($stats['total_suppliers'] === 0) {
            $this->seedInitialSuppliers();
            $this->getOverview();
            return;
        }

        echo json_encode(['status' => 'success', 'data' => $stats]);
    }

    public function getSuppliers(): void {
        $stmt = $this->pdo->query("SELECT * FROM supplier_directory ORDER BY on_time_delivery_pct DESC");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getPurchaseOrders(): void {
        $stmt = $this->pdo->query("
            SELECT po.*, s.company_name, s.category, s.contact_person 
            FROM purchase_orders po 
            LEFT JOIN supplier_directory s ON po.supplier_id = s.id 
            ORDER BY po.issue_date DESC
        ");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function createSupplier(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input || empty($input['company_name'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Supplier company name is required.']);
            return;
        }

        $id = 'sup-' . substr(uniqid(), 8);
        $code = 'SUP-' . strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $input['company_name']), 0, 4)) . rand(10, 99);
        $name = $input['company_name'];
        $category = $input['category'] ?? 'General Goods';
        $contact = $input['contact_person'] ?? 'Primary Rep';
        $email = $input['email'] ?? 'contact@vendor.com';
        $phone = $input['phone'] ?? '+1 800-555-0100';
        $city = $input['city'] ?? 'Austin, TX';
        $country = $input['country'] ?? 'USA';
        $leadTime = (int)($input['lead_time_days'] ?? 3);

        $stmt = $this->pdo->prepare("
            INSERT INTO supplier_directory (id, supplier_code, company_name, category, contact_person, email, phone, city, country, on_time_delivery_pct, quality_pass_pct, lead_time_days, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 98.0, 99.5, ?, 'Active')
        ");
        $stmt->execute([$id, $code, $name, $category, $contact, $email, $phone, $city, $country, $leadTime]);

        echo json_encode([
            'status' => 'success',
            'message' => "Supplier '{$name}' registered successfully.",
            'supplier_id' => $id,
            'supplier_code' => $code
        ]);
    }

    private function seedInitialSuppliers(): void {
        $this->pdo->exec("
            INSERT IGNORE INTO supplier_directory (id, supplier_code, company_name, category, contact_person, email, phone, city, country, on_time_delivery_pct, quality_pass_pct, lead_time_days, status) VALUES
            ('sup-01', 'SUP-SAMS', 'Samsung Logistics & Electronics Corp', 'Electronics', 'Min-Jun Park', 'b2b@samsung-supply.com', '+1 (800) 726-7864', 'Dallas, TX', 'USA', 98.4, 99.8, 2, 'Active'),
            ('sup-02', 'SUP-PHAR', 'BioVax Cold-Chain Pharma Ltd', 'Cold-Chain Pharma', 'Dr. Claire Laurent', 'orders@biovaxpharma.com', '+1 (800) 412-9900', 'Cambridge, MA', 'USA', 99.2, 100.0, 1, 'Active'),
            ('sup-03', 'SUP-CHEM', 'Apex Industrial Chemical Solvents', 'Chemicals', 'Arthur Pendelton', 'sales@apexsolvents.com', '+1 (800) 334-1122', 'Houston, TX', 'USA', 94.6, 97.5, 4, 'Active'),
            ('sup-04', 'SUP-PACK', 'OmniBox Kraft Packaging Supplies', 'General Goods', 'Jessica Morales', 'orders@omniboxpackaging.com', '+1 (800) 887-2233', 'Chicago, IL', 'USA', 96.0, 99.1, 3, 'Active');

            INSERT IGNORE INTO purchase_orders (id, po_number, supplier_id, issue_date, expected_delivery, total_amount, status, payment_terms) VALUES
            ('po-01', 'PO-45821', 'sup-01', '2026-09-01', '2026-09-12', 125000.00, 'Approved', 'Net 30'),
            ('po-02', 'PO-45822', 'sup-02', '2026-09-05', '2026-09-14', 280000.00, 'Approved', 'Net 15'),
            ('po-03', 'PO-45823', 'sup-03', '2026-09-08', '2026-09-18', 45000.00, 'Approved', 'Net 45'),
            ('po-04', 'PO-45820', 'sup-04', '2026-08-25', '2026-09-05', 18500.00, 'Received', 'Net 30');
        ");
    }
}
