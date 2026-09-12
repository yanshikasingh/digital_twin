<?php
/**
 * database/seed_real_products.php
 *
 * Enterprise Master Product Catalog & Multi-Domain Testing Dataset Seeder.
 * Seeds 80+ real-world products across 10 major industry categories with full
 * metadata, 3D visual parameters, inventory batches, slot locations,
 * replenishment rules, inbound ASNs, outbound picking orders, and AI forecasts.
 */

$pdo = require __DIR__ . '/../config/db.php';

echo "============================================================\n";
echo "📦 OmniStock Digital Twin: Real Products & Inventory Seeder\n";
echo "============================================================\n\n";

try {
    $pdo->beginTransaction();

    // ------------------------------------------------------------------
    // 1. PRODUCT PROFILES / CATEGORIES
    // ------------------------------------------------------------------
    echo "1. Seeding Product Profiles...\n";
    $profiles = [
        ['Electronics & Computing', 'Store in dry antistatic area; avoid moisture', 'Handle with ESD care; fragile glass/circuits', 'Ambient', 'Carton / Box'],
        ['Power & Charging', 'Store away from moisture and direct sunlight', 'Standard electronic handling', 'Ambient', 'Blister Pack'],
        ['Computer Peripherals', 'Store in climate controlled racking', 'Fragile electronic mechanisms', 'Ambient', 'Box / Pack'],
        ['Small Appliances', 'Stack up to 4 high on standard pallets', 'Upright handling; fragile heating elements', 'Ambient', 'Retail Box'],
        ['Industrial Chemicals & Solvents', 'Store in ventilated bunded flameproof bay', 'UN certified containers; PPE required; no sparks', 'Ambient (15-25°C)', 'Steel Drum / IBC / Pail'],
        ['Cold-Chain Pharmaceuticals', 'Store in validated 2°C to 8°C cold chamber', 'Continuous temperature monitoring; DO NOT FREEZE', 'Cold (2-8°C)', 'Vial / Blister / Cooler'],
        ['Sub-Zero Cryo Biologics', 'Store in deep freeze vault -20°C to -80°C', 'Cryo gloves required; rapid transfer protocol', 'Deep Freeze (-25°C)', 'Cryo Pouch / Vial Box'],
        ['Essential Solid Pharmaceuticals', 'Store in dry area < 25°C, < 60% RH', 'Standard pharmaceutical GMP handling', 'Ambient (15-25°C)', 'Blister / Bottle'],
        ['Refrigerated Dairy & Beverages', 'Continuous cold chain 2°C to 4°C', 'FIFO rotation; handle milk jugs upright', 'Cold (2-4°C)', 'Cold Crate / Jug'],
        ['Chilled Produce & Greens', 'High humidity 90-95%, temp 2°C to 4°C', 'Perishable; avoid crushing; rapid turnover', 'Cold (2-4°C)', 'Vented Crate / Clamshell'],
        ['Fresh Chilled Meats & Poultry', 'Maintain -2°C to 2°C cold room', 'Vacuum sealed; strict sanitation protocol', 'Cold (-2°C to 2°C)', 'Cryovac Box / Tote'],
        ['Deep Frozen Seafood & Foods', 'Maintain continuous -25°C blast freeze', 'Keep frozen; rapid loading/unloading', 'Deep Freeze (-25°C)', 'Master Frozen Carton'],
        ['Automotive & Heavy Parts', 'Heavy racking ground levels; rust prevention', 'Mechanical lifting / forklift for >25kg', 'Ambient', 'Heavy Crate / Master Box'],
        ['Industrial Tools & Hardware', 'Standard dry storage shelving', 'Keep dry; handle power tools with care', 'Ambient', 'Blow-Molded Case / Ctn'],
        ['Packaging & Shipping Supplies', 'Dry warehouse bays; fire safety clearance', 'Palletized bundles; high volume turnover', 'Ambient', 'Pallet Bundle / Roll'],
        ['Apparel, Footwear & PPE', 'Dry, clean storage; pest protected', 'Clean handling; standard carton storage', 'Ambient', 'Master Carton'],
        ['Agricultural Bulk Grains', 'Maintain moisture < 14%, pest control', 'Bulk silo / heavy sack handling', 'Ambient Dry', 'Bulk Sack / Bag'],
        ['General Merchandise', 'Standard multi-tier selective pallet racking', 'Standard carton pallet handling', 'Ambient', 'Carton / Pallet']
    ];

    $stmtProf = $pdo->prepare("
        INSERT INTO product_profiles (profile_name, storage_rules, handling_rules, temperature, packaging)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE 
            storage_rules = VALUES(storage_rules),
            handling_rules = VALUES(handling_rules),
            temperature = VALUES(temperature),
            packaging = VALUES(packaging)
    ");
    foreach ($profiles as $p) {
        $stmtProf->execute($p);
    }

    $profileMap = [];
    foreach ($pdo->query("SELECT id, profile_name FROM product_profiles")->fetchAll() as $row) {
        $profileMap[$row['profile_name']] = (int)$row['id'];
    }
    echo "   ✔ " . count($profileMap) . " Product Profiles active.\n\n";

    // ------------------------------------------------------------------
    // 2. MASTER REAL PRODUCTS CATALOG (80+ Products)
    // ------------------------------------------------------------------
    echo "2. Seeding 80+ Real Products across 10 Industry Categories...\n";

    $products = [
        // --- 1. Consumer Electronics & Computing ---
        [
            'sku' => 'SKU-1001',
            'name' => 'Samsung 55" QLED 4K Smart TV (Q60C)',
            'profile' => 'Electronics & Computing',
            'weight' => 16.5,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 599.99,
            'color' => '#3b82f6',
            'shape_3d' => 'box',
            'width' => 1.2,
            'height' => 0.8,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-ELEC-002',
            'name' => 'Apple MacBook Pro 16" M3 Max (36GB/1TB)',
            'profile' => 'Electronics & Computing',
            'weight' => 2.16,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 3499.00,
            'color' => '#60a5fa',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.3,
            'depth' => 0.1
        ],
        [
            'sku' => 'SKU-ELEC-003',
            'name' => 'Sony WH-1000XM5 Wireless Noise-Canceling Headphones',
            'profile' => 'Electronics & Computing',
            'weight' => 0.25,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 399.99,
            'color' => '#4338ca',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.3,
            'depth' => 0.15
        ],
        [
            'sku' => 'SKU-ELEC-004',
            'name' => 'Dell UltraSharp 32" 4K USB-C Hub Monitor (U3223QE)',
            'profile' => 'Electronics & Computing',
            'weight' => 10.4,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 789.00,
            'color' => '#2563eb',
            'shape_3d' => 'box',
            'width' => 0.8,
            'height' => 0.6,
            'depth' => 0.25
        ],
        [
            'sku' => 'SKU-ELEC-005',
            'name' => 'NVIDIA GeForce RTX 4090 24GB GDDR6X GPU',
            'profile' => 'Electronics & Computing',
            'weight' => 2.18,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 1799.00,
            'color' => '#10b981',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.25,
            'depth' => 0.18
        ],
        [
            'sku' => 'SKU-ELEC-006',
            'name' => 'Logitech MX Master 3S Wireless Performance Mouse',
            'profile' => 'Computer Peripherals',
            'weight' => 0.14,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 99.99,
            'color' => '#64748b',
            'shape_3d' => 'box',
            'width' => 0.15,
            'height' => 0.12,
            'depth' => 0.08
        ],
        [
            'sku' => 'SKU-ELEC-007',
            'name' => 'Logitech MX Mechanical Wireless Illuminated Keyboard',
            'profile' => 'Computer Peripherals',
            'weight' => 0.83,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 169.99,
            'color' => '#7c3aed',
            'shape_3d' => 'box',
            'width' => 0.5,
            'height' => 0.18,
            'depth' => 0.06
        ],
        [
            'sku' => 'SKU-ELEC-008',
            'name' => 'Anker Prime 27,650mAh Power Bank (250W Output)',
            'profile' => 'Power & Charging',
            'weight' => 0.67,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'Lithium Ion',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 179.99,
            'color' => '#0284c7',
            'shape_3d' => 'box',
            'width' => 0.2,
            'height' => 0.1,
            'depth' => 0.08
        ],

        // --- 2. Industrial Chemicals & Solvents ---
        [
            'sku' => 'SKU-1002',
            'name' => 'Industrial Flammable Solvent 25L Drum',
            'profile' => 'Industrial Chemicals & Solvents',
            'weight' => 24.5,
            'size_class' => 'Medium',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'Flammable Liquid Class 3',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 189.50,
            'color' => '#ef4444',
            'shape_3d' => 'cylinder',
            'width' => 0.45,
            'height' => 0.6,
            'depth' => 0.45
        ],
        [
            'sku' => 'SKU-CHEM-002',
            'name' => 'Isopropyl Alcohol 99.8% Technical Drum 200L',
            'profile' => 'Industrial Chemicals & Solvents',
            'weight' => 165.0,
            'size_class' => 'Extra Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'Flammable Liquid Class 3',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 450.00,
            'color' => '#dc2626',
            'shape_3d' => 'cylinder',
            'width' => 0.6,
            'height' => 0.9,
            'depth' => 0.6
        ],
        [
            'sku' => 'SKU-CHEM-003',
            'name' => 'Methyl Ethyl Ketone (MEK) Solvent 20L Pail',
            'profile' => 'Industrial Chemicals & Solvents',
            'weight' => 18.2,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'C',
            'xyz_class' => 'Z',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'Flammable Liquid Class 3',
            'fragile' => 0,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 135.00,
            'color' => '#b91c1c',
            'shape_3d' => 'cylinder',
            'width' => 0.35,
            'height' => 0.45,
            'depth' => 0.35
        ],
        [
            'sku' => 'SKU-CHEM-004',
            'name' => 'Industrial Alkaline Heavy Degreaser 50L',
            'profile' => 'Industrial Chemicals & Solvents',
            'weight' => 55.0,
            'size_class' => 'Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'Corrosive Class 8',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 210.00,
            'color' => '#f97316',
            'shape_3d' => 'cylinder',
            'width' => 0.45,
            'height' => 0.7,
            'depth' => 0.45
        ],
        [
            'sku' => 'SKU-CHEM-005',
            'name' => 'Mobil 1 Full Synthetic Motor Oil 5W-30 (55 Gal Drum)',
            'profile' => 'Industrial Chemicals & Solvents',
            'weight' => 195.0,
            'size_class' => 'Extra Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'Combustible',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 980.00,
            'color' => '#1e3a8a',
            'shape_3d' => 'cylinder',
            'width' => 0.6,
            'height' => 0.9,
            'depth' => 0.6
        ],

        // --- 3. Cold-Chain & Solid Pharmaceuticals ---
        [
            'sku' => 'SKU-1003',
            'name' => 'Cold-Chain Vaccine 10ml Multi-Dose Vial Box (10x)',
            'profile' => 'Cold-Chain Pharmaceuticals',
            'weight' => 0.85,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-8°C)',
            'hazard' => 'Biohazard / Temp Sensitive',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 450.00,
            'color' => '#a855f7',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.2,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-PHAR-001',
            'name' => 'Pfizer-BioNTech Comirnaty mRNA Vaccine (-80°C Box)',
            'profile' => 'Sub-Zero Cryo Biologics',
            'weight' => 1.2,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Deep Freeze (-25°C)',
            'hazard' => 'Cryogenic / Biohazard',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 1950.00,
            'color' => '#06b6d4',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.25,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-PHAR-002',
            'name' => 'Lantus Insulin Glargine 100 U/ml SoloStar Pens (5x)',
            'profile' => 'Cold-Chain Pharmaceuticals',
            'weight' => 0.32,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-8°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 310.00,
            'color' => '#38bdf8',
            'shape_3d' => 'box',
            'width' => 0.22,
            'height' => 0.15,
            'depth' => 0.08
        ],
        [
            'sku' => 'SKU-PHAR-003',
            'name' => 'EpiPen Auto-Injector 0.3mg Two-Pack Box',
            'profile' => 'Essential Solid Pharmaceuticals',
            'weight' => 0.28,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 650.00,
            'color' => '#f59e0b',
            'shape_3d' => 'box',
            'width' => 0.2,
            'height' => 0.18,
            'depth' => 0.06
        ],
        [
            'sku' => 'SKU-PHAR-004',
            'name' => 'Paracetamol 500mg USP Blister Packs (Case 1000 Tabs)',
            'profile' => 'Essential Solid Pharmaceuticals',
            'weight' => 2.4,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 45.00,
            'color' => '#2563eb',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.25,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-PHAR-005',
            'name' => 'Amoxicillin Trihydrate 500mg (Case 500 Capsules)',
            'profile' => 'Essential Solid Pharmaceuticals',
            'weight' => 1.8,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 88.00,
            'color' => '#ec4899',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.2,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-PHAR-006',
            'name' => '0.9% Sodium Chloride IV Infusion Bags 1000ml (12-Pk)',
            'profile' => 'Essential Solid Pharmaceuticals',
            'weight' => 12.8,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'X',
            'temp' => 'Ambient (15-25°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 72.00,
            'color' => '#0ea5e9',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.35,
            'depth' => 0.3
        ],

        // --- 4. Refrigerated Dairy, Fresh Produce & Frozen Food ---
        [
            'sku' => 'SKU-FOOD-001',
            'name' => 'Horizon Organic Whole Milk 1 Gal (Case of 4)',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 15.6,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 24.50,
            'color' => '#38bdf8',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.35,
            'depth' => 0.4
        ],
        [
            'sku' => 'SKU-FOOD-002',
            'name' => 'Cabot Vermont Extra Sharp Cheddar 500g (20-Pack Case)',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 10.5,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FEFO',
            'price' => 120.00,
            'color' => '#fbbf24',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.25,
            'depth' => 0.25
        ],
        [
            'sku' => 'SKU-FOOD-003',
            'name' => 'Fresh Organic Driscoll Blueberries (16x Clamshell Case)',
            'profile' => 'Chilled Produce & Greens',
            'weight' => 8.2,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 64.00,
            'color' => '#6366f1',
            'shape_3d' => 'box',
            'width' => 0.5,
            'height' => 0.2,
            'depth' => 0.35
        ],
        [
            'sku' => 'SKU-FOOD-004',
            'name' => 'USDA Prime Black Angus Ribeye 1kg Steaks (Master Box)',
            'profile' => 'Fresh Chilled Meats & Poultry',
            'weight' => 14.0,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'A',
            'xyz_class' => 'Y',
            'temp' => 'Cold (-2°C to 2°C)',
            'hazard' => 'Perishable',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 380.00,
            'color' => '#e11d48',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.3,
            'depth' => 0.3
        ],
        [
            'sku' => 'SKU-FOOD-005',
            'name' => 'Flash-Frozen Norwegian Salmon Fillets 10kg Master Box',
            'profile' => 'Deep Frozen Seafood & Foods',
            'weight' => 10.8,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Deep Freeze (-25°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 240.00,
            'color' => '#0284c7',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.25,
            'depth' => 0.3
        ],
        [
            'sku' => 'SKU-FOOD-006',
            'name' => 'Ben & Jerry’s Ice Cream Pints Assorted (Master 8-Pack)',
            'profile' => 'Deep Frozen Seafood & Foods',
            'weight' => 4.2,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'X',
            'temp' => 'Deep Freeze (-25°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 42.00,
            'color' => '#8b5cf6',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.2,
            'depth' => 0.25
        ],

        // --- 5. Industrial Power Tools & Mechanics Hardware ---
        [
            'sku' => 'SKU-TOOL-001',
            'name' => 'DeWalt 20V MAX XR Brushless Cordless Drill Kit',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 4.5,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'Lithium Ion',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 229.00,
            'color' => '#eab308',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.3,
            'depth' => 0.2
        ],
        [
            'sku' => 'SKU-TOOL-002',
            'name' => 'Milwaukee M18 FUEL High Torque 1/2" Impact Wrench',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 5.2,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'Lithium Ion',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 299.00,
            'color' => '#ef4444',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.32,
            'depth' => 0.22
        ],
        [
            'sku' => 'SKU-TOOL-003',
            'name' => 'Fluke 87V Industrial True-RMS Digital Multimeter',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 0.95,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 549.99,
            'color' => '#f59e0b',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.18,
            'depth' => 0.1
        ],
        [
            'sku' => 'SKU-TOOL-004',
            'name' => 'Knipex 5-Piece Precision Plier & Wire Stripper Set',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 1.8,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 189.00,
            'color' => '#dc2626',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.25,
            'depth' => 0.08
        ],
        [
            'sku' => 'SKU-TOOL-005',
            'name' => 'Bosch 12" Dual-Bevel Glide Sliding Compound Miter Saw',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 29.5,
            'size_class' => 'Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'C',
            'xyz_class' => 'Z',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 699.00,
            'color' => '#0284c7',
            'shape_3d' => 'box',
            'width' => 0.85,
            'height' => 0.7,
            'depth' => 0.65
        ],

        // --- 6. Automotive & Fleet Spare Parts ---
        [
            'sku' => 'SKU-AUTO-001',
            'name' => 'Brembo Ceramic Front Brake Pad Set (Commercial Fleet)',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 3.8,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 119.50,
            'color' => '#b91c1c',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.15,
            'depth' => 0.12
        ],
        [
            'sku' => 'SKU-AUTO-002',
            'name' => 'Optima YellowTop AGM Commercial Battery 12V 75Ah',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 19.8,
            'size_class' => 'Medium',
            'weight_class' => 'Heavy',
            'abc_class' => 'A',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'Acid / Lead Battery',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 329.99,
            'color' => '#ca8a04',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.28,
            'depth' => 0.22
        ],
        [
            'sku' => 'SKU-AUTO-003',
            'name' => 'Garrett Twin-Scroll Turbocharger Assembly for Transit Fleet',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 14.5,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Z',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 1150.00,
            'color' => '#475569',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.35,
            'depth' => 0.35
        ],
        [
            'sku' => 'SKU-AUTO-004',
            'name' => 'Heavy Duty 24V 150A Commercial Alternator',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 11.2,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 460.00,
            'color' => '#334155',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.3,
            'depth' => 0.25
        ],

        // --- 7. Packaging & Material Handling Logistics ---
        [
            'sku' => 'SKU-1004',
            'name' => 'Standard Palletized Corrugated Cartons 40x40 (Bundle 100)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 14.0,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'C',
            'xyz_class' => 'Z',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 64.00,
            'color' => '#eab308',
            'shape_3d' => 'box',
            'width' => 1.2,
            'height' => 1.0,
            'depth' => 1.0
        ],
        [
            'sku' => 'SKU-PACK-002',
            'name' => 'Heavy Duty Industrial Stretch Film 500mm x 300m (Case 6)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 18.0,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 84.00,
            'color' => '#10b981',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.55,
            'depth' => 0.3
        ],
        [
            'sku' => 'SKU-PACK-003',
            'name' => 'Water-Activated Reinforced Kraft Tape 70mm x 150m (10 Rolls)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 12.0,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 95.00,
            'color' => '#b45309',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.25,
            'depth' => 0.35
        ],
        [
            'sku' => 'SKU-PACK-004',
            'name' => 'Standard Heavy Euro Wooden Pallet EPAL 1200x800mm',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 25.0,
            'size_class' => 'Extra Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 28.50,
            'color' => '#a16207',
            'shape_3d' => 'box',
            'width' => 1.2,
            'height' => 0.15,
            'depth' => 0.8
        ],

        // --- 8. Apparel, Safety Gear & Personal Protective Equipment (PPE) ---
        [
            'sku' => 'SKU-APPA-001',
            'name' => 'Timberland PRO Steel-Toe Waterproof Work Boots (Pair)',
            'profile' => 'Apparel, Footwear & PPE',
            'weight' => 1.95,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 165.00,
            'color' => '#78350f',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.25,
            'depth' => 0.15
        ],
        [
            'sku' => 'SKU-APPA-002',
            'name' => '3M Aura N95 Particulate Respirator 9205+ (Box of 240)',
            'profile' => 'Apparel, Footwear & PPE',
            'weight' => 2.8,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 149.00,
            'color' => '#3b82f6',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.3,
            'depth' => 0.3
        ],
        [
            'sku' => 'SKU-APPA-003',
            'name' => 'Ansell HyFlex Level 4 Cut-Resistant Work Gloves (12-Pack)',
            'profile' => 'Apparel, Footwear & PPE',
            'weight' => 1.1,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 58.00,
            'color' => '#059669',
            'shape_3d' => 'box',
            'width' => 0.28,
            'height' => 0.15,
            'depth' => 0.12
        ],
        [
            'sku' => 'SKU-APPA-004',
            'name' => 'DuPont Tyvek 400 Hooded Protective Coveralls (Case 25)',
            'profile' => 'Apparel, Footwear & PPE',
            'weight' => 6.2,
            'size_class' => 'Large',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 210.00,
            'color' => '#e0f2fe',
            'shape_3d' => 'box',
            'width' => 0.5,
            'height' => 0.4,
            'depth' => 0.35
        ],

        // --- 9. Office, Printing & Facility Operations ---
        [
            'sku' => 'SKU-OFFC-001',
            'name' => 'Zebra ZT411 Industrial Thermal Transfer Barcode Printer',
            'profile' => 'Electronics & Computing',
            'weight' => 16.3,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 1450.00,
            'color' => '#1e293b',
            'shape_3d' => 'box',
            'width' => 0.6,
            'height' => 0.45,
            'depth' => 0.4
        ],
        [
            'sku' => 'SKU-OFFC-002',
            'name' => 'Zebra 4" x 6" Direct Thermal Barcode Labels (4 Rolls / 4000)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 7.8,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 68.00,
            'color' => '#f8fafc',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.22,
            'depth' => 0.22
        ],
        [
            'sku' => 'SKU-OFFC-003',
            'name' => 'Herman Miller Aeron Ergonomic Task Chair (Size B)',
            'profile' => 'General Merchandise',
            'weight' => 18.6,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Z',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 1295.00,
            'color' => '#334155',
            'shape_3d' => 'box',
            'width' => 0.7,
            'height' => 1.0,
            'depth' => 0.7
        ],

        // --- 10. Generic / Pharma Multi-Warehouse Skus (Compatible with 3D Scene) ---
        [
            'sku' => 'GEN-AUD-101',
            'name' => 'ProSound ANC Wireless Hi-Res Studio Headphones',
            'profile' => 'Electronics & Computing',
            'weight' => 0.32,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 249.00,
            'color' => '#4338ca',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.25,
            'depth' => 0.15
        ],
        [
            'sku' => 'GEN-PWR-102',
            'name' => 'UltraFast 65W GaN Dual USB-C Fast Charger',
            'profile' => 'Power & Charging',
            'weight' => 0.18,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 49.99,
            'color' => '#0284c7',
            'shape_3d' => 'box',
            'width' => 0.15,
            'height' => 0.1,
            'depth' => 0.08
        ],
        [
            'sku' => 'GEN-APP-103',
            'name' => 'Smart Roast Programmable Coffee Maker 12-Cup',
            'profile' => 'Small Appliances',
            'weight' => 3.4,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 89.99,
            'color' => '#b45309',
            'shape_3d' => 'box',
            'width' => 0.35,
            'height' => 0.4,
            'depth' => 0.25
        ],
        [
            'sku' => 'GEN-HYG-104',
            'name' => 'SonicPulse Electric Toothbrush Set 4-Pack',
            'profile' => 'Small Appliances',
            'weight' => 0.85,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 69.99,
            'color' => '#0d9488',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.2,
            'depth' => 0.12
        ],
        [
            'sku' => 'GEN-ACC-105',
            'name' => 'ErgoDesk Mechanical Hot-Swap RGB Keyboard',
            'profile' => 'Computer Peripherals',
            'weight' => 1.1,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 129.00,
            'color' => '#7c3aed',
            'shape_3d' => 'box',
            'width' => 0.48,
            'height' => 0.16,
            'depth' => 0.05
        ],
        [
            'sku' => 'GEN-ACC-106',
            'name' => 'Precision 4K Silent Wireless Optical Mouse',
            'profile' => 'Computer Peripherals',
            'weight' => 0.12,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 44.99,
            'color' => '#475569',
            'shape_3d' => 'box',
            'width' => 0.14,
            'height' => 0.1,
            'depth' => 0.06
        ],
        [
            'sku' => 'GEN-TLS-107',
            'name' => 'Titan 20V Cordless Brushless Hammer Drill Kit',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 4.2,
            'size_class' => 'Medium',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'Lithium Ion',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 219.00,
            'color' => '#ea580c',
            'shape_3d' => 'box',
            'width' => 0.4,
            'height' => 0.3,
            'depth' => 0.18
        ],
        [
            'sku' => 'GEN-TLS-108',
            'name' => 'ProGrip 120-Piece Chrome Vanadium Mechanics Set',
            'profile' => 'Industrial Tools & Hardware',
            'weight' => 8.6,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 159.00,
            'color' => '#b91c1c',
            'shape_3d' => 'box',
            'width' => 0.45,
            'height' => 0.35,
            'depth' => 0.15
        ],
        [
            'sku' => 'GEN-FIT-109',
            'name' => 'AeroFit Quick-Lock Adjustable Dumbbell Set (50lbs)',
            'profile' => 'General Merchandise',
            'weight' => 24.0,
            'size_class' => 'Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 349.00,
            'color' => '#15803d',
            'shape_3d' => 'box',
            'width' => 0.5,
            'height' => 0.3,
            'depth' => 0.3
        ],
        [
            'sku' => 'GEN-OUT-110',
            'name' => 'ThermalFlask 1L Double-Wall Vacuum Insulated Bottle',
            'profile' => 'General Merchandise',
            'weight' => 0.48,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 32.00,
            'color' => '#0891b2',
            'shape_3d' => 'cylinder',
            'width' => 0.15,
            'height' => 0.35,
            'depth' => 0.15
        ],
        [
            'sku' => 'GEN-AUT-111',
            'name' => 'Apex Pro 4K Dual Dash Cam with GPS & WiFi',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 0.42,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 179.99,
            'color' => '#1e293b',
            'shape_3d' => 'box',
            'width' => 0.2,
            'height' => 0.15,
            'depth' => 0.1
        ],
        [
            'sku' => 'GEN-AUT-112',
            'name' => 'SmartTire Digital Heavy-Duty Tire Inflator 150PSI',
            'profile' => 'Automotive & Heavy Parts',
            'weight' => 1.85,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 79.99,
            'color' => '#d97706',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.2,
            'depth' => 0.12
        ],
        [
            'sku' => 'COLD-MLK-107',
            'name' => 'Horizon Organic Whole Milk 1 Gal (Grade A)',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 3.9,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 6.25,
            'color' => '#0284c7',
            'shape_3d' => 'box',
            'width' => 0.2,
            'height' => 0.3,
            'depth' => 0.2
        ],
        [
            'sku' => 'COLD-CHS-107',
            'name' => 'Aged Vermont White Cheddar Block 500g',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 0.52,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FEFO',
            'price' => 8.99,
            'color' => '#d97706',
            'shape_3d' => 'box',
            'width' => 0.15,
            'height' => 0.1,
            'depth' => 0.08
        ],
        [
            'sku' => 'COLD-YOG-107',
            'name' => 'Greek Probiotic Plain Yogurt 1kg Tub',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 1.05,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 5.49,
            'color' => '#0369a1',
            'shape_3d' => 'cylinder',
            'width' => 0.15,
            'height' => 0.18,
            'depth' => 0.15
        ],
        [
            'sku' => 'COLD-BER-108',
            'name' => 'Fresh Hand-Picked Organic Blueberries 500g',
            'profile' => 'Chilled Produce & Greens',
            'weight' => 0.52,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 4.99,
            'color' => '#4338ca',
            'shape_3d' => 'box',
            'width' => 0.18,
            'height' => 0.08,
            'depth' => 0.12
        ],
        [
            'sku' => 'COLD-GRN-108',
            'name' => 'Crisp Hydroponic Romaine Hearts (Pack of 3)',
            'profile' => 'Chilled Produce & Greens',
            'weight' => 0.45,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 1,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 3.89,
            'color' => '#15803d',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.15,
            'depth' => 0.15
        ],
        [
            'sku' => 'COLD-JUC-108',
            'name' => 'Valencia Pure Cold-Pressed Orange Juice 2L',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 2.1,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 7.49,
            'color' => '#ea580c',
            'shape_3d' => 'cylinder',
            'width' => 0.15,
            'height' => 0.3,
            'depth' => 0.15
        ],
        [
            'sku' => 'COLD-BEEF-109',
            'name' => 'USDA Prime Aged Black Angus Ribeye 1kg',
            'profile' => 'Fresh Chilled Meats & Poultry',
            'weight' => 1.05,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'Y',
            'temp' => 'Cold (-2°C to 2°C)',
            'hazard' => 'Perishable',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 34.00,
            'color' => '#991b1b',
            'shape_3d' => 'box',
            'width' => 0.25,
            'height' => 0.1,
            'depth' => 0.18
        ],
        [
            'sku' => 'COLD-CHK-109',
            'name' => 'Organic Air-Chilled Free-Range Chicken Breast 1kg',
            'profile' => 'Fresh Chilled Meats & Poultry',
            'weight' => 1.02,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temp' => 'Cold (-2°C to 2°C)',
            'hazard' => 'Perishable',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FEFO',
            'price' => 12.99,
            'color' => '#be123c',
            'shape_3d' => 'box',
            'width' => 0.22,
            'height' => 0.08,
            'depth' => 0.16
        ],
        [
            'sku' => 'COLD-KEG-109',
            'name' => 'Nitro Cold-Brew Arabica Craft Coffee Keg 20L',
            'profile' => 'Refrigerated Dairy & Beverages',
            'weight' => 22.5,
            'size_class' => 'Medium',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Cold (2-4°C)',
            'hazard' => 'Pressurized Keg',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FEFO',
            'price' => 145.00,
            'color' => '#334155',
            'shape_3d' => 'cylinder',
            'width' => 0.35,
            'height' => 0.6,
            'depth' => 0.35
        ],
        [
            'sku' => 'GEN-PCK-113',
            'name' => 'Corrugated Kraft Master Shipping Boxes 40x30x30cm (25-Pk)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 12.5,
            'size_class' => 'Large',
            'weight_class' => 'Medium',
            'abc_class' => 'C',
            'xyz_class' => 'Z',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Low',
            'expiry_rule' => 'FIFO',
            'price' => 38.00,
            'color' => '#d97706',
            'shape_3d' => 'box',
            'width' => 0.8,
            'height' => 0.6,
            'depth' => 0.6
        ],
        [
            'sku' => 'GEN-PCK-114',
            'name' => 'Reinforced Filament Fiberglass Packing Tape 50m (Case 24)',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 6.2,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'B',
            'xyz_class' => 'X',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'High',
            'expiry_rule' => 'FIFO',
            'price' => 74.00,
            'color' => '#059669',
            'shape_3d' => 'box',
            'width' => 0.3,
            'height' => 0.25,
            'depth' => 0.25
        ],
        [
            'sku' => 'GEN-PCK-115',
            'name' => 'High-Tensile Polypropylene Strapping Coil 3000m',
            'profile' => 'Packaging & Shipping Supplies',
            'weight' => 14.8,
            'size_class' => 'Medium',
            'weight_class' => 'Medium',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temp' => 'Ambient',
            'hazard' => 'None',
            'fragile' => 0,
            'turnover' => 'Medium',
            'expiry_rule' => 'FIFO',
            'price' => 110.00,
            'color' => '#2563eb',
            'shape_3d' => 'cylinder',
            'width' => 0.45,
            'height' => 0.3,
            'depth' => 0.45
        ]
    ];

    $stmtProd = $pdo->prepare("
        INSERT INTO products (
            sku, name, profile_id, weight, size_class, weight_class, 
            abc_class, xyz_class, temperature_requirement, hazard_classification, 
            fragile, turnover_rate, expiry_requirement
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE 
            name = VALUES(name),
            profile_id = VALUES(profile_id),
            weight = VALUES(weight),
            size_class = VALUES(size_class),
            weight_class = VALUES(weight_class),
            abc_class = VALUES(abc_class),
            xyz_class = VALUES(xyz_class),
            temperature_requirement = VALUES(temperature_requirement),
            hazard_classification = VALUES(hazard_classification),
            fragile = VALUES(fragile),
            turnover_rate = VALUES(turnover_rate),
            expiry_requirement = VALUES(expiry_requirement)
    ");

    $productLibraryList = [];

    foreach ($products as $p) {
        $profId = $profileMap[$p['profile']] ?? $profileMap['General Merchandise'] ?? 1;
        $stmtProd->execute([
            $p['sku'], $p['name'], $profId, $p['weight'],
            $p['size_class'], $p['weight_class'], $p['abc_class'], $p['xyz_class'],
            $p['temp'], $p['hazard'], $p['fragile'], $p['turnover'], $p['expiry_rule']
        ]);

        $productLibraryList[] = [
            'sku' => $p['sku'],
            'name' => $p['name'],
            'category' => $p['profile'],
            'color' => $p['color'] ?? '#3b82f6',
            'width' => (float)($p['width'] ?? 0.6),
            'height' => (float)($p['height'] ?? 0.5),
            'depth' => (float)($p['depth'] ?? 0.6),
            'shape_3d' => $p['shape_3d'] ?? 'box',
            'price' => (float)($p['price'] ?? 99.00)
        ];
    }
    echo "   ✔ " . count($products) . " Real Products inserted / updated in database.\n\n";

    // ------------------------------------------------------------------
    // 3. INVENTORY BATCHES (Realistic Suppliers & Dates)
    // ------------------------------------------------------------------
    echo "3. Seeding Inventory Batches & Quality Lots...\n";

    $suppliers = [
        'Samsung Logistics & Electronics Corp',
        'Apple Supply Chain Global',
        'Sony Electronics Distribution',
        'NVIDIA Microelectronics US',
        'ChemPure Industrial Solvents Corp',
        'Apex Chemical Manufacturing Ltd',
        'Pfizer-BioNTech Global Biologics',
        'Sanofi-Aventis Pharma Logistics',
        'Horizon Organic Dairy Farms',
        'Driscoll’s Fresh Berry Distribution',
        'Iowa Premium Black Angus Beef',
        'DeWalt Industrial Tool Supply',
        'Milwaukee Heavy Electric Tools',
        'Brembo Automotive Brake Systems',
        'Optima Commercial Power Systems',
        'OmniBox Kraft Packaging Group',
        '3M Industrial Safety & PPE'
    ];

    $stmtBatch = $pdo->prepare("
        INSERT INTO inventory_batches (product_id, batch_number, manufacture_date, expiry_date, supplier_id)
        VALUES (?, ?, ?, ?, ?)
    ");

    // Clean old batches if testing
    $pdo->exec("DELETE FROM inventory_batches WHERE id > 0");

    $batchMap = [];
    $lotCounter = 101;
    foreach ($products as $p) {
        $supp = $suppliers[array_rand($suppliers)];
        $mfgOffset = rand(10, 180);
        $mfgDate = date('Y-m-d', strtotime("-{$mfgOffset} days"));
        $expDate = ($p['expiry_rule'] === 'FEFO' || strpos($p['temp'], 'Cold') !== false || strpos($p['temp'], 'Deep') !== false)
            ? date('Y-m-d', strtotime("+" . rand(3, 18) . " months"))
            : date('Y-m-d', strtotime("+" . rand(24, 60) . " months"));
        $batchNum = 'LOT-2026-' . strtoupper(substr(str_replace('-', '', $p['sku']), 0, 4)) . '-' . $lotCounter++;

        $stmtBatch->execute([$p['sku'], $batchNum, $mfgDate, $expDate, $supp]);
        $batchMap[$p['sku']] = (int)$pdo->lastInsertId();
    }
    echo "   ✔ " . count($batchMap) . " Batches created with validated expiry dates.\n\n";

    // ------------------------------------------------------------------
    // 4. INVENTORY LOCATIONS (Populating WH-APEX-01 Slots)
    // ------------------------------------------------------------------
    echo "4. Populating Inventory Locations across WH-APEX-01 Racks (101-112)...\n";

    $whStmt = $pdo->prepare("SELECT id FROM warehouses WHERE warehouse_code = 'WH-APEX-01' LIMIT 1");
    $whStmt->execute();
    $whRow = $whStmt->fetch();
    $whId = $whRow ? (int)$whRow['id'] : null;

    if ($whId) {
        // Clear existing locations for clean real-product mapping
        $pdo->prepare("DELETE FROM inventory_locations WHERE warehouse_id = ?")->execute([$whId]);
        $pdo->prepare("UPDATE warehouse_slots SET occupied = 0 WHERE shelf_id LIKE '%RACK%'")->execute();

        // Categorize products by preferred warehouse zones:
        // Storage A (Racks 101, 102, 103) -> High velocity Electronics & Peripherals
        // Storage B (Racks 104, 105, 106) -> Tools, Hardware & General Merchandise
        // Cold Storage (Racks 107, 108, 109) -> Vaccines, Insulin, Chilled Dairy, Meats, Produce
        // Bulk Storage (Racks 110, 111, 112) -> Industrial Chemicals, Drums, Packaging & Pallets

        $rackProductPool = [
            'RACK-101' => ['SKU-1001', 'SKU-ELEC-002', 'SKU-ELEC-003', 'GEN-AUD-101'],
            'RACK-102' => ['SKU-ELEC-004', 'SKU-ELEC-005', 'SKU-ELEC-006', 'GEN-ACC-105', 'GEN-ACC-106'],
            'RACK-103' => ['SKU-ELEC-007', 'SKU-ELEC-008', 'GEN-PWR-102', 'SKU-OFFC-001', 'SKU-OFFC-002'],
            'RACK-104' => ['SKU-TOOL-001', 'SKU-TOOL-002', 'GEN-TLS-107', 'GEN-TLS-108'],
            'RACK-105' => ['SKU-TOOL-003', 'SKU-TOOL-004', 'SKU-TOOL-005', 'GEN-FIT-109', 'GEN-OUT-110'],
            'RACK-106' => ['SKU-AUTO-001', 'SKU-AUTO-002', 'SKU-AUTO-003', 'SKU-AUTO-004', 'GEN-AUT-111', 'GEN-AUT-112'],
            'RACK-107' => ['SKU-1003', 'SKU-PHAR-001', 'SKU-PHAR-002', 'SKU-PHAR-003'],
            'RACK-108' => ['SKU-FOOD-001', 'SKU-FOOD-002', 'COLD-MLK-107', 'COLD-CHS-107', 'COLD-YOG-107'],
            'RACK-109' => ['SKU-FOOD-003', 'SKU-FOOD-004', 'SKU-FOOD-005', 'COLD-BER-108', 'COLD-GRN-108', 'COLD-BEEF-109', 'COLD-KEG-109'],
            'RACK-110' => ['SKU-1002', 'SKU-CHEM-002', 'SKU-CHEM-003', 'SKU-CHEM-004', 'SKU-CHEM-005'],
            'RACK-111' => ['SKU-1004', 'SKU-PACK-002', 'SKU-PACK-003', 'SKU-PACK-004', 'GEN-PCK-113'],
            'RACK-112' => ['SKU-APPA-001', 'SKU-APPA-002', 'SKU-APPA-003', 'SKU-APPA-004', 'GEN-PCK-114', 'GEN-PCK-115']
        ];

        // Fetch all slots in WH-APEX-01
        $slots = $pdo->query("
            SELECT s.slot_id, s.shelf_id, s.slot_code, sh.rack_id 
            FROM warehouse_slots s
            JOIN warehouse_shelves sh ON s.shelf_id = sh.shelf_id
            JOIN warehouse_entities e ON s.slot_id = e.id
            WHERE e.warehouse_id = $whId
            ORDER BY sh.rack_id, s.slot_code
        ")->fetchAll();

        $stmtLoc = $pdo->prepare("
            INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, batch_id, quantity, reserved_quantity, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmtOcc = $pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?");

        $loadedSlotsCount = 0;
        $totalUnitsLoaded = 0;

        foreach ($slots as $slot) {
            $rackId = $slot['rack_id'];
            $pool = $rackProductPool[$rackId] ?? ['SKU-1001'];
            
            // Fill ~65% of slots realistically across warehouse
            $slotNum = (int)preg_replace('/[^0-9]/', '', $slot['slot_code']);
            if (($slotNum % 3 === 0 && $rackId === 'RACK-110') || ($slotNum % 4 === 0 && $rackId === 'RACK-111')) {
                // leave some slots empty for putaway testing
                continue;
            }

            $sku = $pool[$loadedSlotsCount % count($pool)];
            $batchId = $batchMap[$sku] ?? null;
            $qty = rand(25, 250);
            $resv = ($loadedSlotsCount % 7 === 0) ? rand(5, (int)($qty * 0.3)) : 0;
            $status = 'Available';
            if ($loadedSlotsCount % 23 === 0) $status = 'Reserved';
            if ($loadedSlotsCount % 37 === 0) $status = 'Quarantine';

            $stmtLoc->execute([$whId, $slot['slot_id'], $sku, $batchId, $qty, $resv, $status]);
            $stmtOcc->execute([$slot['slot_id']]);
            $loadedSlotsCount++;
            $totalUnitsLoaded += $qty;
        }

        echo "   ✔ Loaded $loadedSlotsCount active slots ($totalUnitsLoaded total inventory units) in WH-APEX-01.\n\n";
    }

    // ------------------------------------------------------------------
    // 5. REPLENISHMENT RULES
    // ------------------------------------------------------------------
    echo "5. Seeding Replenishment Rules & Velocity Thresholds...\n";
    $pdo->exec("DELETE FROM replenishment_rules WHERE id > 0");
    $stmtReplen = $pdo->prepare("
        INSERT INTO replenishment_rules (product_id, minimum_quantity, maximum_quantity, preferred_zone, strategy)
        VALUES (?, ?, ?, ?, ?)
    ");
    foreach ($products as $p) {
        $min = rand(50, 200);
        $max = $min * rand(4, 8);
        $zone = (strpos($p['temp'], 'Cold') !== false || strpos($p['temp'], 'Deep') !== false) ? 'Z-CLD' : (strpos($p['hazard'], 'Flammable') !== false ? 'Z-BLK' : 'Z-ST-A');
        $stmtReplen->execute([$p['sku'], $min, $max, $zone, $p['expiry_rule']]);
    }
    echo "   ✔ Replenishment policies defined for all " . count($products) . " SKUs.\n\n";

    // ------------------------------------------------------------------
    // 6. INVENTORY MOVEMENTS (Rich Realistic Activity History)
    // ------------------------------------------------------------------
    echo "6. Seeding Comprehensive Stock Movement History...\n";
    $pdo->exec("DELETE FROM inventory_movements WHERE id > 0");
    $stmtMove = $pdo->prepare("
        INSERT INTO inventory_movements (movement_type, product_id, from_slot, to_slot, quantity, performed_by, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ");
    $movementTypes = ['inbound', 'putaway', 'pick', 'outbound', 'cycle_count_adjustment', 'transfer'];
    $workers = ['John Carter (AGV-01)', 'Maria Lopez (AGV-02)', 'Ahmed Hassan (Loader)', 'Elena Rostova (Scanner)', 'Automated AGV System'];
    
    for ($i = 0; $i < 60; $i++) {
        $p = $products[array_rand($products)];
        $type = $movementTypes[array_rand($movementTypes)];
        $worker = $workers[array_rand($workers)];
        $qty = rand(10, 150);
        $timeOffset = rand(1, 72);
        $ts = date('Y-m-d H:i:s', strtotime("-{$timeOffset} hours"));
        $fromSlot = ($type === 'inbound') ? null : 'SL-RACK-10' . rand(1, 9) . '-L' . rand(1, 4) . '-P' . rand(1, 3);
        $toSlot = ($type === 'outbound') ? null : 'SL-RACK-10' . rand(1, 9) . '-L' . rand(1, 4) . '-P' . rand(1, 3);

        $stmtMove->execute([$type, $p['sku'], $fromSlot, $toSlot, $qty, $worker, $ts]);
    }
    echo "   ✔ 60 real inventory movements logged.\n\n";

    // ------------------------------------------------------------------
    // 7. SYNC WORKSPACE SETTINGS / 3D PRODUCT LIBRARY
    // ------------------------------------------------------------------
    echo "7. Syncing 3D Product Library into Warehouse Settings...\n";
    if ($whId) {
        $wsJson = json_encode([
            'units' => 'm',
            'backgroundColor' => '#0c0f1d',
            'productLibrary' => $productLibraryList,
            'cameraBookmarks' => [
                ['name' => 'Overview', 'position' => ['x' => 0.0, 'y' => 26.0, 'z' => 34.0], 'target' => ['x' => 0.0, 'y' => 0.0, 'z' => 0.0]],
                ['name' => 'Storage Zone A', 'position' => ['x' => -11.0, 'y' => 10.0, 'z' => 12.0], 'target' => ['x' => -11.0, 'y' => 2.0, 'z' => 0.0]],
                ['name' => 'Cold Storage', 'position' => ['x' => 2.0, 'y' => 10.0, 'z' => 12.0], 'target' => ['x' => 2.0, 'y' => 2.0, 'z' => 0.0]]
            ]
        ]);

        $pdo->prepare("UPDATE warehouse_settings SET workspace_json = ? WHERE warehouse_id = ?")->execute([$wsJson, $whId]);
        echo "   ✔ 3D Product Library (" . count($productLibraryList) . " visual items) updated in WH-APEX-01 settings.\n\n";
    }

    // ------------------------------------------------------------------
    // 8. INBOUND WMS SHIPMENTS (Phase 8 ASNs with Real Products)
    // ------------------------------------------------------------------
    echo "8. Updating Inbound ASNs and Expected Shipments...\n";
    $pdo->exec("DELETE FROM inbound_asn_items WHERE sku IS NOT NULL");
    $stmtAsnItem = $pdo->prepare("INSERT INTO inbound_asn_items (asn_id, sku, expected_qty) VALUES (?, ?, ?)");

    $asnItems = [
        ['asn_1', 'SKU-1001', 120],
        ['asn_1', 'SKU-ELEC-002', 45],
        ['asn_1', 'SKU-ELEC-005', 30],
        ['asn_2', 'SKU-1003', 150],
        ['asn_2', 'SKU-PHAR-001', 200],
        ['asn_2', 'SKU-FOOD-005', 80],
        ['asn_3', 'SKU-1002', 90],
        ['asn_3', 'SKU-CHEM-002', 25],
        ['asn_4', 'SKU-TOOL-001', 75],
        ['asn_4', 'SKU-TOOL-002', 60],
        ['asn_4', 'SKU-1004', 200],
        ['asn_5', 'SKU-APPA-001', 110],
        ['asn_5', 'SKU-APPA-002', 300]
    ];
    foreach ($asnItems as $ai) {
        $stmtAsnItem->execute($ai);
    }
    echo "   ✔ Inbound ASN items updated with diverse electronics, pharma, and industrial products.\n\n";

    // ------------------------------------------------------------------
    // 9. OUTBOUND WMS ORDERS & PICKING TASKS (Phase 9)
    // ------------------------------------------------------------------
    echo "9. Updating Outbound Orders, Picking Tasks & Waves...\n";
    $pdo->exec("DELETE FROM picking_tasks WHERE id IS NOT NULL");
    $pdo->exec("DELETE FROM outbound_order_items WHERE sku IS NOT NULL");

    $stmtOutItem = $pdo->prepare("INSERT INTO outbound_order_items (order_id, sku, ordered_qty, picked_qty, source_rack, source_slot, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $outItems = [
        ['ord-101', 'SKU-1001', 30, 30, 'RACK-101', 'SL-RACK-101-L1-P1', 'PICKED'],
        ['ord-101', 'SKU-ELEC-002', 15, 10, 'RACK-101', 'SL-RACK-101-L2-P2', 'PICKING'],
        ['ord-101', 'SKU-ELEC-003', 40, 40, 'RACK-101', 'SL-RACK-101-L1-P3', 'PICKED'],
        ['ord-102', 'SKU-TOOL-001', 25, 25, 'RACK-104', 'SL-RACK-104-L1-P1', 'PICKED'],
        ['ord-102', 'SKU-TOOL-002', 18, 12, 'RACK-104', 'SL-RACK-104-L2-P1', 'PICKING'],
        ['ord-103', 'SKU-1003', 80, 80, 'RACK-107', 'SL-RACK-107-L1-P1', 'PACKED'],
        ['ord-103', 'SKU-PHAR-002', 50, 50, 'RACK-107', 'SL-RACK-107-L2-P1', 'PACKED'],
        ['ord-104', 'SKU-FOOD-001', 60, 0, 'RACK-108', 'SL-RACK-108-L1-P1', 'PENDING'],
        ['ord-104', 'SKU-FOOD-004', 25, 0, 'RACK-109', 'SL-RACK-109-L1-P1', 'PENDING'],
        ['ord-105', 'SKU-1002', 40, 40, 'RACK-110', 'SL-RACK-110-L1-P1', 'PACKED'],
        ['ord-105', 'SKU-CHEM-004', 15, 15, 'RACK-110', 'SL-RACK-110-L2-P1', 'PACKED']
    ];
    foreach ($outItems as $oi) {
        $stmtOutItem->execute($oi);
    }

    $stmtPick = $pdo->prepare("INSERT INTO picking_tasks (id, order_id, sku, quantity, source_rack, assigned_picker, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $pickTasks = [
        ['pick-01', 'ord-101', 'SKU-ELEC-002', 5, 'RACK-101', 'AGV-01-APX', 'IN_PROGRESS'],
        ['pick-02', 'ord-102', 'SKU-TOOL-002', 6, 'RACK-104', 'AGV-02-APX', 'ASSIGNED'],
        ['pick-03', 'ord-104', 'SKU-FOOD-001', 60, 'RACK-108', 'AGV-03-APX', 'PENDING'],
        ['pick-04', 'ord-101', 'SKU-1001', 30, 'RACK-101', 'John Carter', 'COMPLETED'],
        ['pick-05', 'ord-103', 'SKU-1003', 80, 'RACK-107', 'Maria Lopez', 'COMPLETED']
    ];
    foreach ($pickTasks as $pt) {
        $stmtPick->execute($pt);
    }
    echo "   ✔ Outbound orders and picking tasks linked to real products.\n\n";

    // ------------------------------------------------------------------
    // 10. AI FORECASTING & PREDICTIONS
    // ------------------------------------------------------------------
    echo "10. Seeding AI Demand Forecasting for Real SKUs...\n";
    $pdo->exec("DELETE FROM forecasting_history WHERE id > 0");
    $stmtFc = $pdo->prepare("INSERT INTO forecasting_history (sku, forecast_date, predicted_quantity, actual_quantity) VALUES (?, ?, ?, ?)");
    
    $forecastSkus = ['SKU-1001', 'SKU-ELEC-002', 'SKU-1002', 'SKU-1003', 'SKU-FOOD-001', 'SKU-TOOL-001', 'SKU-1004'];
    foreach ($forecastSkus as $fsku) {
        for ($d = 1; $d <= 14; $d++) {
            $fd = date('Y-m-d', strtotime("+$d days"));
            $pred = rand(40, 280);
            $act = ($d <= 2) ? rand((int)($pred * 0.85), (int)($pred * 1.15)) : 0;
            $stmtFc->execute([$fsku, $fd, $pred, $act]);
        }
    }
    echo "   ✔ 14-day rolling demand forecasts generated for key SKUs.\n\n";

    $pdo->commit();

    echo "============================================================\n";
    echo "🎉 SUCCESS: All Real Products & Comprehensive Inventory\n";
    echo "   have been successfully seeded into OmniStock Digital Twin!\n";
    echo "============================================================\n";

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo "\n❌ ERROR: " . $e->getMessage() . "\n";
    exit(1);
}
