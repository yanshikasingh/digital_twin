/**
 * WarehouseProductCatalog.js (PharmaCatalog.js)
 * Enterprise Multi-Warehouse Inventory & Product Catalog.
 * Provides distinct, realistic, high-fidelity products, common uses,
 * SKU codes, batch numbers, storage specs, and dynamic SVG product photos
 * for EVERY rack across ALL 7 warehouse facilities:
 * 1. 🏢 WH-GEN-01: Central DC (Consumer Electronics, Tools, Home Appliances, Office, Packaging)
 * 2. ❄️ WH-COLD-02: Cold-Chain Logistics (-4°C to 4°C Chilled Dairy, Produce, Meats, Poultry)
 * 3. 🧊 WH-FROST-03: Sub-Zero Blast Freeze (-25°C to -28°C Flash Salmon, Ice Cream, Cryo Plasma)
 * 4. 🌾 WH-GRAIN-04: Agricultural Silo Elevator (Yellow Corn, Non-GMO Soy, Winter Wheat, Seed Bags)
 * 5. 💊 WH-PHARMA-05: Cleanroom Pharma Hub (20 Essential Medicines, Antipyretics, Antibiotics, etc.)
 * 6. 🔥 WH-HAZMAT-06: Hazardous Depot (Class 3 Solvents, Class 8 Acids, Class 5.1 Oxidizers, Gas Cylinders)
 * 7. 📦 WH-FULFILL-07: Mega Fulfillment (4K Smart TVs, RTX Laptops, Audio, Robotics, Apparel, Kitchen)
 */

// Helper to generate photo / product mockup image as Data-URI SVG
export function generateProductPhotoSvg(title, subtitle, type, primaryColor, secondaryColor, iconSymbol, badgeText) {
    const cleanPrimary = (primaryColor || '#2563eb').replace('#', '');
    const cleanSecondary = (secondaryColor || '#38bdf8').replace('#', '');
    
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
        <defs>
            <linearGradient id="bgGrad_${cleanPrimary}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#f8fafc"/>
                <stop offset="100%" stop-color="#e2e8f0"/>
            </linearGradient>
            <linearGradient id="boxGrad_${cleanPrimary}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#ffffff"/>
                <stop offset="100%" stop-color="#f1f5f9"/>
            </linearGradient>
            <linearGradient id="accentGrad_${cleanPrimary}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#${cleanPrimary}"/>
                <stop offset="100%" stop-color="#${cleanSecondary}"/>
            </linearGradient>
            <filter id="dropShadow" x="-10%" y="-10%" width="130%" height="130%">
                <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.15"/>
            </filter>
        </defs>

        <!-- Studio Background -->
        <rect width="200" height="200" rx="14" fill="url(#bgGrad_${cleanPrimary})"/>
        
        <!-- Grid Accents -->
        <line x1="20" y1="0" x2="20" y2="200" stroke="#cbd5e1" stroke-width="0.5" stroke-dasharray="3,3" opacity="0.4"/>
        <line x1="180" y1="0" x2="180" y2="200" stroke="#cbd5e1" stroke-width="0.5" stroke-dasharray="3,3" opacity="0.4"/>
        <line x1="0" y1="150" x2="200" y2="150" stroke="#cbd5e1" stroke-width="0.5" opacity="0.3"/>

        <!-- 3D Product Box Packaging -->
        <g filter="url(#dropShadow)">
            <!-- Box Base -->
            <rect x="30" y="38" width="140" height="122" rx="8" fill="url(#boxGrad_${cleanPrimary})" stroke="#cbd5e1" stroke-width="1.2"/>
            
            <!-- Top Branding Stripe -->
            <path d="M 30 46 Q 30 38 38 38 L 162 38 Q 170 38 170 46 L 170 72 L 30 72 Z" fill="url(#accentGrad_${cleanPrimary})"/>
            
            <!-- Category Tag -->
            <text x="42" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="10" font-weight="900" fill="#ffffff" letter-spacing="0.5">${badgeText || 'OMNISTOCK'}</text>
            
            <!-- Product Title on Box -->
            <text x="42" y="92" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11.5" font-weight="800" fill="#1e293b">${title.substring(0, 18)}</text>
            <text x="42" y="106" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="8.5" font-weight="600" fill="#64748b">${subtitle.substring(0, 24)}</text>
            
            <!-- Type Pill -->
            <rect x="42" y="118" width="60" height="18" rx="4" fill="#${cleanPrimary}18" stroke="#${cleanPrimary}45" stroke-width="0.8"/>
            <text x="46" y="130" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="7.5" font-weight="700" fill="#${cleanPrimary}">${type}</text>
            
            <!-- Icon Symbol -->
            <g transform="translate(126, 110)">
                <circle cx="16" cy="16" r="16" fill="#${cleanPrimary}18"/>
                <text x="16" y="22" font-family="sans-serif" font-size="16" text-anchor="middle" fill="#${cleanPrimary}">${iconSymbol}</text>
            </g>

            <!-- Barcode Graphic -->
            <line x1="42" y1="148" x2="42" y2="152" stroke="#475569" stroke-width="1.2"/>
            <line x1="45" y1="148" x2="45" y2="152" stroke="#475569" stroke-width="2"/>
            <line x1="49" y1="148" x2="49" y2="152" stroke="#475569" stroke-width="0.8"/>
            <line x1="53" y1="148" x2="53" y2="152" stroke="#475569" stroke-width="1.8"/>
            <line x1="58" y1="148" x2="58" y2="152" stroke="#475569" stroke-width="1.2"/>
            <line x1="62" y1="148" x2="62" y2="152" stroke="#475569" stroke-width="1.5"/>
            <line x1="66" y1="148" x2="66" y2="152" stroke="#475569" stroke-width="0.8"/>
            <line x1="70" y1="148" x2="70" y2="152" stroke="#475569" stroke-width="1.6"/>
            
            <!-- Quality Seal -->
            <circle cx="156" cy="148" r="6" fill="#16a34a"/>
            <path d="M 153 148 L 155 150 L 159 146" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
        </g>

        <!-- Top Verified Badge -->
        <rect x="12" y="10" width="84" height="20" rx="10" fill="#0f172a" opacity="0.85"/>
        <text x="54" y="23" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="8.5" font-weight="700" fill="#38bdf8" text-anchor="middle">VERIFIED SKU</text>
    </svg>`;

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// 💊 20 Pharmaceutical Products Catalog for WH-PHARMA-05
export const PHARMACEUTICAL_PRODUCTS = [
    { id: 1, name: "Paracetamol", dosage: "500mg / 650mg Tablets", commonUse: "Fever, pain", category: "Antipyretic & Analgesic", sku: "PHARM-PARA-500", form: "Tablet (10x10 Blister)", batch: "LOT-2026-PC01", expiry: "2028-06", stockQty: 12500, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Paracetamol", "500mg IP Blister Pack", "10x10 Tabs", "#2563eb", "#38bdf8", "💊", "ANALGESIC") },
    { id: 2, name: "Ibuprofen", dosage: "400mg Softgels", commonUse: "Pain, inflammation", category: "NSAID", sku: "PHARM-IBU-400", form: "Softgel Capsules", batch: "LOT-2026-IB02", expiry: "2027-11", stockQty: 8200, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Ibuprofen", "400mg Rapid Relief", "Softgel Cap", "#ea580c", "#fb923c", "🔸", "ANTI-INFLAM") },
    { id: 3, name: "Diclofenac", dosage: "50mg Gastro-Resistant", commonUse: "Pain, inflammation", category: "NSAID & Anti-Arthritic", sku: "PHARM-DICL-050", form: "Enteric Coated Tab", batch: "LOT-2026-DC03", expiry: "2028-02", stockQty: 7400, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Diclofenac", "50mg Sodium EC", "Blister Foil", "#0d9488", "#2dd4bf", "⚡", "PAIN RELIEF") },
    { id: 4, name: "Cetirizine", dosage: "10mg Film-Coated", commonUse: "Allergy, sneezing", category: "2nd Gen Antihistamine", sku: "PHARM-CETI-010", form: "Film-Coated Tablets", batch: "LOT-2026-CT04", expiry: "2028-09", stockQty: 9600, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Cetirizine HCl", "10mg 24hr Allergy", "10 Tabs Pack", "#7c3aed", "#a855f7", "🌸", "ALLERGY") },
    { id: 5, name: "Levocetirizine", dosage: "5mg Pure Isomer", commonUse: "Allergy", category: "Advanced Antihistamine", sku: "PHARM-LEVO-005", form: "Oral Tablets", batch: "LOT-2026-LC05", expiry: "2027-10", stockQty: 8100, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Levocetirizine", "5mg Dihydrochloride", "Strip Pack", "#6366f1", "#a5b4fc", "🛡️", "ANTI-ALLERGY") },
    { id: 6, name: "Pantoprazole", dosage: "40mg Gastro-Resistant", commonUse: "Acidity, GERD", category: "Proton Pump Inhibitor (PPI)", sku: "PHARM-PANT-040", form: "EC Delayed Release", batch: "LOT-2026-PT06", expiry: "2028-04", stockQty: 11000, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Pantoprazole", "40mg Gastro-Resistant", "Alu-Alu Strip", "#059669", "#34d399", "🌿", "GI CARE") },
    { id: 7, name: "Omeprazole", dosage: "20mg Enteric Pellets", commonUse: "Acidity, acid reflux", category: "Proton Pump Inhibitor", sku: "PHARM-OMEP-020", form: "Hard Gelatin Capsule", batch: "LOT-2026-OM07", expiry: "2027-08", stockQty: 9500, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Omeprazole", "20mg Enteric Pellets", "Bottle 30 Cap", "#15803d", "#4ade80", "🛡️", "REFLUX") },
    { id: 8, name: "Ondansetron", dosage: "4mg ODT / 2ml IV Vial", commonUse: "Nausea, vomiting", category: "5-HT3 Receptor Antagonist", sku: "PHARM-ONDA-004", form: "Melt Tablets & IV Vials", batch: "LOT-2026-OD08", expiry: "2028-01", stockQty: 5300, storageTemp: "2-8°C Vault", photo: generateProductPhotoSvg("Ondansetron", "4mg Rapid Melt & IV", "Orally Disint.", "#db2777", "#f472b6", "🧪", "ANTI-EMETIC") },
    { id: 9, name: "Amoxicillin", dosage: "500mg Trihydrate", commonUse: "Bacterial infections", category: "Broad-Spectrum Penicillin", sku: "PHARM-AMOX-500", form: "Capsules (Blister 10x10)", batch: "LOT-2026-AM09", expiry: "2027-12", stockQty: 14200, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Amoxicillin", "500mg Trihydrate USP", "100 Caps Box", "#1d4ed8", "#60a5fa", "🦠", "ANTIBIOTIC") },
    { id: 10, name: "Amoxicillin + Clavulanic Acid", dosage: "625mg Potent DUO (500/125)", commonUse: "Bacterial infections", category: "Beta-Lactamase Inhibitor", sku: "PHARM-AMCL-625", form: "Coated Tablets & Syrup", batch: "LOT-2026-AC10", expiry: "2027-09", stockQty: 8400, storageTemp: "2-8°C Controlled", photo: generateProductPhotoSvg("Amox-Clav DUO", "625mg Co-Amoxiclav", "Alu Strip 10T", "#0369a1", "#38bdf8", "💉", "ADV-ANTIBIOTIC") },
    { id: 11, name: "Azithromycin", dosage: "500mg 3-Day Course", commonUse: "Bacterial infections", category: "Macrolide Antibiotic", sku: "PHARM-AZIT-500", form: "Film-Coated Tab (1x3)", batch: "LOT-2026-AZ11", expiry: "2028-03", stockQty: 7800, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Azithromycin", "500mg 3-Day Course", "3 Tablets Strip", "#b91c1c", "#f87171", "🔬", "MACROLIDE") },
    { id: 12, name: "Cefixime", dosage: "200mg 3rd Gen Cephalosporin", commonUse: "Bacterial infections", category: "Cephalosporin Antibiotic", sku: "PHARM-CEFI-200", form: "Dispersible Tablets", batch: "LOT-2026-CF12", expiry: "2028-05", stockQty: 6900, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Cefixime", "200mg Oral DT", "Blister 10 Tabs", "#c2410c", "#fb923c", "🧬", "CEPHALOSPORIN") },
    { id: 13, name: "Metformin", dosage: "500mg / 1000mg ER", commonUse: "Type 2 diabetes", category: "Biguanide Antidiabetic", sku: "PHARM-METF-500", form: "Extended-Release Tabs", batch: "LOT-2026-MF13", expiry: "2028-11", stockQty: 16500, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Metformin HCl", "500mg ER Extended", "100 Tablets Box", "#d97706", "#fbbf24", "🩸", "DIABETES") },
    { id: 14, name: "Amlodipine", dosage: "5mg Besylate", commonUse: "High blood pressure", category: "Calcium Channel Blocker", sku: "PHARM-AMLO-005", form: "Oral Tablets (30s)", batch: "LOT-2026-AL14", expiry: "2028-07", stockQty: 11200, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Amlodipine", "5mg Besylate USP", "Blister 30 Tabs", "#be123c", "#fb7185", "❤️", "HYPERTENSION") },
    { id: 15, name: "Telmisartan", dosage: "40mg ARB", commonUse: "High blood pressure", category: "Angiotensin Receptor Blocker", sku: "PHARM-TELM-040", form: "Bilayer Tablets", batch: "LOT-2026-TS15", expiry: "2028-08", stockQty: 9800, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Telmisartan", "40mg IP / USP", "Alu-Alu 10x10", "#881337", "#f43f5e", "💓", "CARDIO-CARE") },
    { id: 16, name: "Atorvastatin", dosage: "20mg Calcium Trihydrate", commonUse: "High cholesterol", category: "HMG-CoA Reductase Inhibitor", sku: "PHARM-ATOR-020", form: "Film Coated Tablets", batch: "LOT-2026-AT16", expiry: "2028-10", stockQty: 10500, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Atorvastatin", "20mg Lipid Regulator", "30 Tablets Box", "#4338ca", "#818cf8", "📊", "CHOLESTEROL") },
    { id: 17, name: "Levothyroxine", dosage: "100mcg Sodium", commonUse: "Thyroid hormone replacement", category: "Synthetic Thyroid Hormone", sku: "PHARM-LEVO-100", form: "Tablets (Amber Glass Bottle)", batch: "LOT-2026-LT17", expiry: "2027-12", stockQty: 6200, storageTemp: "2-8°C Vault", photo: generateProductPhotoSvg("Levothyroxine", "100mcg Thyroxine", "100 Tabs Bottle", "#0284c7", "#7dd3fc", "🦋", "THYROID-COLD") },
    { id: 18, name: "ORS", dosage: "WHO Oral Rehydration Formula", commonUse: "Dehydration", category: "Electrolyte & Fluid Replacer", sku: "PHARM-ORS-021", form: "Powder Sachets (21.8g)", batch: "LOT-2026-OR18", expiry: "2029-01", stockQty: 18500, storageTemp: "15-30°C Dry", photo: generateProductPhotoSvg("ORS Formula", "WHO Electrolyte Salts", "50 Sachets Pack", "#0891b2", "#22d3ee", "💧", "HYDRATION") },
    { id: 19, name: "Albendazole", dosage: "400mg Chewable", commonUse: "Worm/parasite infections", category: "Broad Anthelmintic", sku: "PHARM-ALBN-400", form: "Chewable Tablet (Single Dose)", batch: "LOT-2026-AB19", expiry: "2028-09", stockQty: 7100, storageTemp: "15-25°C Dry", photo: generateProductPhotoSvg("Albendazole", "400mg Single Dose", "Chewable Tab Pack", "#4d7c0f", "#84cc16", "🐛", "ANTHELMINTIC") },
    { id: 20, name: "Vitamin B-Complex", dosage: "Therapeutic B1+B6+B12+Niacin", commonUse: "Vitamin supplementation", category: "Therapeutic Multivitamin", sku: "PHARM-VBCO-100", form: "Capsules & 2ml Ampoules", batch: "LOT-2026-VB20", expiry: "2028-04", stockQty: 13800, storageTemp: "15-25°C Cool", photo: generateProductPhotoSvg("Vitamin B-Complex", "High Potency B12+B6", "60 Veg Capsules", "#b45309", "#fbbf24", "☀️", "SUPPLEMENT") }
];

function getGenericProductsForRackId(id) {
    const genCatalog = {
        101: [
            { id: 1101, name: "ProSound ANC Wireless Headphones", commonUse: "Wireless Audio & Noise Cancellation", category: "Consumer Audio", sku: "GEN-AUD-101", form: "Master Carton (24 units)", batch: "LOT-AUD-8801", expiry: "2029-12", stockQty: 1800, photo: generateProductPhotoSvg("ANC Headphones", "Bluetooth 5.3 Hi-Res", "Master Ctn", "#4338ca", "#818cf8", "🎧", "AUDIO") },
            { id: 1102, name: "UltraFast 65W GaN Dual Charger", commonUse: "High-Speed Laptop & Phone Charging", category: "Power Electronics", sku: "GEN-PWR-102", form: "Blister Pack (48 units)", batch: "LOT-PWR-3310", expiry: "N/A", stockQty: 3200, photo: generateProductPhotoSvg("65W GaN Charger", "Dual USB-C PD 3.0", "Blister Box", "#0284c7", "#38bdf8", "⚡", "CHARGERS") }
        ],
        102: [
            { id: 1103, name: "Smart Roast Programmable Coffee Maker", commonUse: "Automatic Coffee Brewing & Thermal Carafe", category: "Small Kitchen Appliances", sku: "GEN-APP-103", form: "Retail Display Box", batch: "LOT-APP-5520", expiry: "N/A", stockQty: 950, photo: generateProductPhotoSvg("Coffee Maker", "12-Cup Programmable", "Display Box", "#b45309", "#f59e0b", "☕", "APPLIANCES") },
            { id: 1104, name: "SonicPulse Electric Toothbrush Set", commonUse: "Daily Dental Hygiene & Plaque Removal", category: "Personal Care", sku: "GEN-HYG-104", form: "Retail 4-Brush Pack", batch: "LOT-HYG-9021", expiry: "2028-06", stockQty: 2400, photo: generateProductPhotoSvg("Sonic Toothbrush", "40,000 VPM Whitening", "4-Pack Box", "#0d9488", "#2dd4bf", "🪥", "HYGIENE") }
        ],
        103: [
            { id: 1105, name: "ErgoDesk Mechanical RGB Keyboard", commonUse: "Ergonomic Typing & Office Productivity", category: "Computer Peripherals", sku: "GEN-ACC-105", form: "Master Pack (12 units)", batch: "LOT-KB-1023", expiry: "N/A", stockQty: 1400, photo: generateProductPhotoSvg("RGB Keyboard", "Hot-Swap Mechanical", "Master Pack", "#7c3aed", "#a855f7", "⌨️", "PERIPHERALS") },
            { id: 1106, name: "Precision 4K Wireless Optical Mouse", commonUse: "High-Precision Computer Navigation", category: "Computer Peripherals", sku: "GEN-ACC-106", form: "Retail Pack (36 units)", batch: "LOT-MS-7712", expiry: "N/A", stockQty: 2800, photo: generateProductPhotoSvg("4K Optical Mouse", "Silent Click Multi-Device", "Retail Pack", "#475569", "#94a3b8", "🖱️", "ACCESSORIES") }
        ],
        104: [
            { id: 1107, name: "Titan 20V Cordless Brushless Drill", commonUse: "Construction Drilling & Heavy Fastening", category: "Power Tools", sku: "GEN-TLS-107", form: "Heavy-Duty Case (6 units)", batch: "LOT-TLS-4401", expiry: "N/A", stockQty: 820, photo: generateProductPhotoSvg("20V Cordless Drill", "Brushless High-Torque", "Tough Case", "#ea580c", "#f97316", "🛠️", "POWER TOOLS") },
            { id: 1108, name: "ProGrip 120-Piece Mechanics Tool Set", commonUse: "Automotive & Equipment Maintenance", category: "Hand Tools", sku: "GEN-TLS-108", form: "Blow-Molded Toolbox", batch: "LOT-TLS-9921", expiry: "N/A", stockQty: 650, photo: generateProductPhotoSvg("Mechanics Tool Set", "Chrome Vanadium Sockets", "Tool Box", "#b91c1c", "#ef4444", "🔧", "HARDWARE") }
        ],
        105: [
            { id: 1109, name: "AeroFit Adjustable Dumbbell Set (50lbs)", commonUse: "Strength Training & Home Gym Workouts", category: "Fitness Equipment", sku: "GEN-FIT-109", form: "Palletized Crate", batch: "LOT-FIT-3011", expiry: "N/A", stockQty: 520, photo: generateProductPhotoSvg("Adj. Dumbbell 50lb", "Quick-Lock Steel", "Pallet Crate", "#15803d", "#22c55e", "🏋️", "FITNESS") },
            { id: 1110, name: "ThermalFlask 1L Insulated Steel Bottle", commonUse: "All-Day Hydration & 24hr Temp Retention", category: "Hydration & Outdoor", sku: "GEN-OUT-110", form: "Crate of 24 units", batch: "LOT-OUT-8120", expiry: "N/A", stockQty: 2100, photo: generateProductPhotoSvg("Thermal Flask 1L", "Vacuum Double Wall", "24-Crate", "#0891b2", "#06b6d4", "🍶", "OUTDOOR") }
        ],
        106: [
            { id: 1111, name: "Apex Pro 4K Dash Cam with GPS", commonUse: "Vehicle Safety & Road Video Recording", category: "Automotive Tech", sku: "GEN-AUT-111", form: "Retail Gift Box", batch: "LOT-AUT-6022", expiry: "N/A", stockQty: 1350, photo: generateProductPhotoSvg("4K Dash Camera", "Night Vision HDR GPS", "Gift Box", "#1e293b", "#3b82f6", "📹", "AUTO TECH") },
            { id: 1112, name: "SmartTire Digital Air Compressor 150PSI", commonUse: "Emergency Tire Inflation & Pressure Check", category: "Automotive Care", sku: "GEN-AUT-112", form: "Master Carton (16 units)", batch: "LOT-AUT-9411", expiry: "N/A", stockQty: 1600, photo: generateProductPhotoSvg("Air Compressor", "Digital Auto-Shutoff", "Master Box", "#d97706", "#f59e0b", "🚗", "AUTO TOOLS") }
        ],
        107: [
            { id: 1201, name: "Horizon Organic Whole Milk 1 Gal", commonUse: "Chilled Dairy Beverage & Daily Nutrition", category: "Refrigerated Dairy", sku: "COLD-MLK-107", form: "Cold Crate (4 jugs)", batch: "LOT-MLK-9102", expiry: "2026-10-28", stockQty: 2400, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Organic Milk 1G", "Grade A Pasteurized", "4-Jug Crate", "#0284c7", "#38bdf8", "🥛", "DAIRY") },
            { id: 1202, name: "Aged Vermont White Cheddar 500g", commonUse: "Specialty Dairy & Culinary Preparation", category: "Refrigerated Cheese", sku: "COLD-CHS-107", form: "Vacuum Pack (20 blocks)", batch: "LOT-CHS-8812", expiry: "2027-02-15", stockQty: 3100, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Aged Cheddar", "Sharp White 12-Month", "Vacuum Box", "#d97706", "#fbbf24", "🧀", "CHEESE") },
            { id: 1203, name: "Greek Probiotic Plain Yogurt 1kg", commonUse: "Digestive Health & Breakfast Nutrition", category: "Cultured Dairy", sku: "COLD-YOG-107", form: "Chilled Tray (12 tubs)", batch: "LOT-YOG-4411", expiry: "2026-11-04", stockQty: 4200, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Greek Yogurt", "Live Probiotic Cultures", "12-Tub Tray", "#0369a1", "#0284c7", "🥣", "YOGURT") }
        ],
        108: [
            { id: 1204, name: "Fresh Organic Blueberries 500g", commonUse: "Fresh Dietary Fruit & High Antioxidants", category: "Chilled Produce", sku: "COLD-BER-108", form: "Clamshell Master Crate (16 clams)", batch: "LOT-BER-1090", expiry: "2026-10-18", stockQty: 2800, storageTemp: "3-5°C Chilled", photo: generateProductPhotoSvg("Organic Blueberries", "Hand-Picked Grade A", "16-Clam Crate", "#4338ca", "#818cf8", "🫐", "BERRIES") },
            { id: 1205, name: "Crisp Hydroponic Romaine Hearts", commonUse: "Fresh Salad Preparation & Commercial Kitchens", category: "Chilled Greens", sku: "COLD-GRN-108", form: "Vented Poly Crate (24 bags)", batch: "LOT-GRN-6612", expiry: "2026-10-22", stockQty: 2200, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Romaine Hearts", "Pesticide-Free Hydroponic", "Vented Crate", "#15803d", "#22c55e", "🥬", "PRODUCE") },
            { id: 1206, name: "Cold-Pressed Valencia Orange Juice 2L", commonUse: "Natural Vitamin C Breakfast Beverage", category: "Fresh Juices", sku: "COLD-JUC-108", form: "Insulated Crate (6 bottles)", batch: "LOT-JUC-3011", expiry: "2026-11-12", stockQty: 1900, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Valencia Orange 2L", "100% Pure Cold-Pressed", "6-Bottle Crate", "#ea580c", "#f97316", "🍊", "JUICE") }
        ],
        109: [
            { id: 1207, name: "USDA Prime Angus Ribeye Steaks 1kg", commonUse: "Gourmet Protein & Culinary Preparation", category: "Chilled Meat", sku: "COLD-BEEF-109", form: "Cryovac Sealed Master Box", batch: "LOT-MEAT-9901", expiry: "2026-11-20", stockQty: 1600, storageTemp: "-2°C Cold Vault", photo: generateProductPhotoSvg("Prime Angus Ribeye", "Hand-Trimmed Aged Beef", "Cryovac Box", "#991b1b", "#ef4444", "🥩", "MEAT") },
            { id: 1208, name: "Organic Free-Range Chicken Breast", commonUse: "Lean Protein & Food Processing", category: "Chilled Poultry", sku: "COLD-CHK-109", form: "Insulated Totes (10kg)", batch: "LOT-CHK-7714", expiry: "2026-10-25", stockQty: 2300, storageTemp: "-1°C Cold Vault", photo: generateProductPhotoSvg("Chicken Breast", "Air-Chilled Free-Range", "Insulated Tote", "#be123c", "#f43f5e", "🍗", "POULTRY") },
            { id: 1209, name: "Cold-Brew Nitro Craft Coffee Keg 20L", commonUse: "Café Beverage Supply & Draft Dispensing", category: "Chilled Beverages", sku: "COLD-KEG-109", form: "Stainless Chilled Keg", batch: "LOT-KEG-4402", expiry: "2026-12-30", stockQty: 480, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Nitro Cold Brew", "Single-Origin Arabica", "20L Steel Keg", "#334155", "#64748b", "☕", "BEVERAGE") }
        ],
        110: [
            { id: 1113, name: "Corrugated Kraft Shipping Boxes 40x30x30", commonUse: "Heavy-Duty Cargo Packaging & Freight", category: "Packaging Logistics", sku: "GEN-PCK-113", form: "Palletized Flat-Packs (500 units)", batch: "LOT-PCK-1100", expiry: "N/A", stockQty: 8500, photo: generateProductPhotoSvg("Kraft Cartons", "Heavy-Duty 3-Ply 40x30", "Pallet Bundle", "#d97706", "#f59e0b", "📦", "PACKAGING") }
        ],
        111: [
            { id: 1114, name: "Reinforced Filament Packing Tape 50m", commonUse: "High-Tensile Carton & Pallet Sealing", category: "Packaging Logistics", sku: "GEN-PCK-114", form: "Master Carton (72 Rolls)", batch: "LOT-PCK-2201", expiry: "N/A", stockQty: 4800, photo: generateProductPhotoSvg("Filament Tape", "Fiberglass Reinforced", "72-Roll Box", "#059669", "#10b981", "🏷️", "PACKAGING") }
        ],
        112: [
            { id: 1115, name: "Heavy-Duty Polypropylene Strapping Coil", commonUse: "Pallet Unitization & Cargo Binding", category: "Shipping Logistics", sku: "GEN-PCK-115", form: "Industrial Coil (3000m)", batch: "LOT-PCK-3302", expiry: "N/A", stockQty: 350, photo: generateProductPhotoSvg("PP Strapping Coil", "16mm Break Strength", "Coil Spool", "#2563eb", "#60a5fa", "🔄", "LOGISTICS") }
        ]
    };
    return genCatalog[id] || genCatalog[101];
}

/**
 * Multi-Warehouse Comprehensive Rack Product Mapping
 */
export function getProductsForRack(rackId, warehouseCode) {
    const code = (warehouseCode || 'WH-GEN-01').toUpperCase();
    let id = 101;
    if (typeof rackId === 'number') {
        id = rackId;
    } else if (typeof rackId === 'string') {
        const match = rackId.match(/\d+/);
        id = match ? parseInt(match[0], 10) : 101;
    }

    // 1. 🏢 WH-GEN-01 / WH-APEX-01 (General Distribution Center)
    if (code === 'WH-GEN-01' || code.includes('GEN') || code.includes('APEX')) {
        return getGenericProductsForRackId(id);
    }

    // 2. ❄️ WH-COLD-02 / WH-DFW-02 (Cold-Chain Refrigerated Logistics Center)
    if (code === 'WH-COLD-02' || code.includes('COLD') || code.includes('DFW')) {
        const coldCatalog = {
            201: [
                { id: 2201, name: "Horizon Organic Whole Milk 1 Gal", commonUse: "Chilled Dairy Beverage & Fresh Nutrition", category: "Refrigerated Dairy", sku: "COLD-MLK-201", form: "Cold Crate (4 jugs)", batch: "LOT-MLK-2026", expiry: "2026-10-28", stockQty: 2400, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Organic Milk 1G", "Grade A Pasteurized", "4-Jug Crate", "#0284c7", "#38bdf8", "🥛", "DAIRY") }
            ],
            202: [
                { id: 2202, name: "Aged Vermont Cheddar Block 500g", commonUse: "Specialty Dairy & Culinary Preparation", category: "Refrigerated Cheese", sku: "COLD-CHS-202", form: "Vacuum Pack (20 blocks)", batch: "LOT-CHS-8812", expiry: "2027-02-15", stockQty: 3100, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Aged Cheddar", "Sharp White 12-Month", "Vacuum Box", "#d97706", "#fbbf24", "🧀", "CHEESE") }
            ],
            203: [
                { id: 2203, name: "Greek Probiotic Plain Yogurt 1kg", commonUse: "Digestive Health & Breakfast Nutrition", category: "Cultured Dairy", sku: "COLD-YOG-203", form: "Chilled Tray (12 tubs)", batch: "LOT-YOG-4411", expiry: "2026-11-04", stockQty: 4200, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Greek Yogurt", "Live Probiotic Cultures", "12-Tub Tray", "#0369a1", "#0284c7", "🥣", "YOGURT") }
            ],
            204: [
                { id: 2204, name: "Fresh Organic Blueberries 500g", commonUse: "Fresh Dietary Fruit & High Antioxidants", category: "Chilled Produce", sku: "COLD-BER-204", form: "Clamshell Master Crate (16 clams)", batch: "LOT-BER-1090", expiry: "2026-10-18", stockQty: 2800, storageTemp: "3-5°C Chilled", photo: generateProductPhotoSvg("Organic Blueberries", "Hand-Picked Grade A", "16-Clam Crate", "#4338ca", "#818cf8", "🫐", "BERRIES") }
            ],
            205: [
                { id: 2205, name: "Crisp Hydroponic Romaine Hearts", commonUse: "Fresh Salad Preparation & Commercial Food", category: "Chilled Greens", sku: "COLD-GRN-205", form: "Vented Poly Crate (24 bags)", batch: "LOT-GRN-6612", expiry: "2026-10-22", stockQty: 2200, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Romaine Hearts", "Pesticide-Free Hydroponic", "Vented Crate", "#15803d", "#22c55e", "🥬", "PRODUCE") }
            ],
            206: [
                { id: 2206, name: "Cold-Pressed Valencia Orange Juice 2L", commonUse: "Natural Vitamin C Breakfast Beverage", category: "Fresh Juices", sku: "COLD-JUC-206", form: "Insulated Crate (6 bottles)", batch: "LOT-JUC-3011", expiry: "2026-11-12", stockQty: 1900, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Valencia Orange 2L", "100% Pure Cold-Pressed", "6-Bottle Crate", "#ea580c", "#f97316", "🍊", "JUICE") }
            ],
            207: [
                { id: 2207, name: "USDA Prime Angus Ribeye Steaks 1kg", commonUse: "Gourmet Protein & Culinary Preparation", category: "Chilled Meat", sku: "COLD-BEEF-207", form: "Cryovac Sealed Master Box", batch: "LOT-MEAT-9901", expiry: "2026-11-20", stockQty: 1600, storageTemp: "-2°C Cold Vault", photo: generateProductPhotoSvg("Prime Angus Ribeye", "Hand-Trimmed Aged Beef", "Cryovac Box", "#991b1b", "#ef4444", "🥩", "MEAT") }
            ],
            208: [
                { id: 2208, name: "Organic Free-Range Chicken Breast", commonUse: "Lean Protein & Food Processing", category: "Chilled Poultry", sku: "COLD-CHK-208", form: "Insulated Totes (10kg)", batch: "LOT-CHK-7714", expiry: "2026-10-25", stockQty: 2300, storageTemp: "-1°C Cold Vault", photo: generateProductPhotoSvg("Chicken Breast", "Air-Chilled Free-Range", "Insulated Tote", "#be123c", "#f43f5e", "🍗", "POULTRY") }
            ],
            209: [
                { id: 2209, name: "Smoked Black Forest Ham Slices 500g", commonUse: "Deli Sandwiches & Charcuterie Platters", category: "Deli Cold Cuts", sku: "COLD-HAM-209", form: "Gas-Flushed Tray (20 packs)", batch: "LOT-HAM-5521", expiry: "2026-12-05", stockQty: 3400, storageTemp: "1-3°C Chilled", photo: generateProductPhotoSvg("Black Forest Ham", "Naturally Hardwood Smoked", "20-Tray Ctn", "#881337", "#e11d48", "🥓", "DELI") }
            ],
            210: [
                { id: 2210, name: "European Style Unsalted Butter 250g", commonUse: "Baking, Pastries & Creamery Food Supply", category: "Chilled Butter", sku: "COLD-BTR-210", form: "Master Box (36 blocks)", batch: "LOT-BTR-1209", expiry: "2027-03-30", stockQty: 4500, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Unsalted Butter", "82% Milkfat European", "36-Block Ctn", "#ca8a04", "#eab308", "🧈", "BUTTER") }
            ],
            211: [
                { id: 2211, name: "Wild-Caught Pacific Halibut Fillets", commonUse: "High-End Seafood & Omega-3 Protein", category: "Chilled Seafood", sku: "COLD-SEA-211", form: "Wet-Ice Poly Box (15kg)", batch: "LOT-SEA-8802", expiry: "2026-10-20", stockQty: 1100, storageTemp: "0-2°C Wet Ice", photo: generateProductPhotoSvg("Pacific Halibut", "Fresh Line-Caught Fillet", "Wet-Ice Box", "#0f766e", "#14b8a6", "🐟", "SEAFOOD") }
            ],
            212: [
                { id: 2212, name: "Cold-Brew Nitro Craft Coffee Keg 20L", commonUse: "Café Beverage Supply & Draft Dispensing", category: "Chilled Beverages", sku: "COLD-KEG-212", form: "Stainless Chilled Keg", batch: "LOT-KEG-4402", expiry: "2026-12-30", stockQty: 480, storageTemp: "2-4°C Chilled", photo: generateProductPhotoSvg("Nitro Cold Brew", "Single-Origin Arabica", "20L Steel Keg", "#334155", "#64748b", "☕", "BEVERAGE") }
            ]
        };
        let coldId = id;
        if (coldId >= 101 && coldId <= 112) coldId = coldId - 100 + 200;
        else if (coldId >= 1 && coldId <= 12) coldId = coldId + 200;
        return coldCatalog[coldId] || coldCatalog[201 + (Math.abs(id - 1) % 12)];
    }

    // 3. 🧊 WH-FROST-03 / WH-ORD-03 (Sub-Zero Blast Freeze Warehouse)
    if (code === 'WH-FROST-03' || code.includes('FROST') || code.includes('FREEZ') || code.includes('ORD')) {
        const frostCatalog = {
            301: [
                { id: 3301, name: "Flash-Frozen Atlantic Salmon Portions", commonUse: "Sub-Zero Seafood Preservation & Export", category: "Deep Frozen Seafood", sku: "FROST-SLM-301", form: "Vacuum Master Carton (10kg)", batch: "LOT-FRZ-9901", expiry: "2027-09", stockQty: 2600, storageTemp: "-25°C Deep Freeze", photo: generateProductPhotoSvg("Atlantic Salmon", "Flash-Frozen Skin-On", "10kg Master", "#0284c7", "#38bdf8", "🐟", "FROZEN FISH") }
            ],
            302: [
                { id: 3302, name: "IQF Jumbo King Crab Legs", commonUse: "Luxury Seafood & Restaurant Distribution", category: "Deep Frozen Crustaceans", sku: "FROST-CRB-302", form: "Insulated Cryo Box (10kg)", batch: "LOT-FRZ-8812", expiry: "2027-11", stockQty: 1400, storageTemp: "-25°C Deep Freeze", photo: generateProductPhotoSvg("King Crab Legs", "Individually Quick Frozen", "10kg Cryo Box", "#ea580c", "#f97316", "🦀", "FROZEN CRAB") }
            ],
            303: [
                { id: 3303, name: "Cryo-Preserved Blood Plasma Units", commonUse: "Medical Transfusion & Emergency Care", category: "Cryogenic Biologics", sku: "FROST-PLS-303", form: "Cryo Pouch Master Safe (20 units)", batch: "LOT-BIO-4411", expiry: "2028-04", stockQty: 850, storageTemp: "-25°C Cryo Safe", photo: generateProductPhotoSvg("Blood Plasma", "Sterile Cryo-Preserved", "Cryo Safe 20U", "#be123c", "#f43f5e", "🩸", "CRYO PLASMA") }
            ],
            304: [
                { id: 3304, name: "Artisan Bourbon Vanilla Ice Cream 5L", commonUse: "Food Service & Gelato Parlors", category: "Sub-Zero Ice Cream", sku: "FROST-ICM-304", form: "Sub-Zero Food Pail (4 pails)", batch: "LOT-ICM-3301", expiry: "2027-08", stockQty: 1900, storageTemp: "-28°C Sub-Zero", photo: generateProductPhotoSvg("Vanilla Ice Cream", "Madagascar Bourbon Bean", "5L Pail Pack", "#b45309", "#f59e0b", "🍨", "ICE CREAM") }
            ],
            305: [
                { id: 3305, name: "Butter Croissant Pre-Proofed Dough", commonUse: "Commercial Bakery & Fresh Baking", category: "Frozen Pastry", sku: "FROST-DGH-305", form: "Lined Master Carton (120 pcs)", batch: "LOT-DGH-2210", expiry: "2027-06", stockQty: 2400, storageTemp: "-25°C Deep Freeze", photo: generateProductPhotoSvg("Croissant Dough", "Pre-Proofed French Butter", "120-Piece Box", "#ca8a04", "#eab308", "🥐", "BAKERY") }
            ],
            306: [
                { id: 3306, name: "IQF Mixed Berry Medley 2.5kg", commonUse: "Smoothie Production & Baking Mix", category: "Frozen Fruits", sku: "FROST-BRY-306", form: "Poly Bag Master Pack (4 bags)", batch: "LOT-BRY-6612", expiry: "2027-10", stockQty: 3100, storageTemp: "-25°C Deep Freeze", photo: generateProductPhotoSvg("IQF Berry Medley", "Strawberry, Blueberry, Razz", "10kg Box", "#7c3aed", "#a855f7", "🍓", "FROZEN FRUIT") }
            ],
            310: [
                { id: 3310, name: "Blast-Frozen Angus Beef Primal Cuts", commonUse: "Industrial Meat Processing & Bulk Export", category: "Blast Meat", sku: "FROST-MT-310", form: "Palletized Cryo Shippers (500kg)", batch: "LOT-BLST-1100", expiry: "2028-02", stockQty: 920, storageTemp: "-28°C Blast Vault", photo: generateProductPhotoSvg("Beef Primal Cuts", "Blast-Frozen Bone-In", "500kg Pallet", "#881337", "#e11d48", "🥩", "BLAST MEAT") }
            ]
        };
        let frostId = id;
        if (frostId >= 101 && frostId <= 110) frostId = frostId - 100 + 300;
        else if (frostId >= 1 && frostId <= 10) frostId = frostId + 300;
        return frostCatalog[frostId] || frostCatalog[301 + (Math.abs(id - 1) % 6)];
    }

    // 4. 🌾 WH-GRAIN-04 (Agricultural Silo & Grain Elevator)
    if (code === 'WH-GRAIN-04' || code.includes('GRAIN')) {
        const grainCatalog = {
            401: [
                { id: 4401, name: "No. 2 Yellow Dent Corn (13.2% Moist)", commonUse: "Ethanol Refining & Animal Feed Grain", category: "Bulk Grains", sku: "GRAIN-CRN-401", form: "Bulk Silo Storage (50 MT)", batch: "LOT-CRN-2026-A", expiry: "2027-12", stockQty: 4800, storageTemp: "Aerated Vented Silo", photo: generateProductPhotoSvg("Yellow Dent Corn", "No. 2 Clean Moisture 13.2%", "Bulk 50MT", "#ca8a04", "#eab308", "🌽", "CORN SILO") }
            ],
            402: [
                { id: 4402, name: "Specialty High-Oil Grain Corn", commonUse: "High-Calorie Livestock Nutrition & Milling", category: "Bulk Grains", sku: "GRAIN-CRN-402", form: "Bulk Silo Storage (50 MT)", batch: "LOT-CRN-2026-B", expiry: "2027-12", stockQty: 4600, storageTemp: "Aerated Vented Silo", photo: generateProductPhotoSvg("High-Oil Corn", "Specialty Livestock Grade", "Bulk 50MT", "#d97706", "#f59e0b", "🌽", "GRAIN SILO") }
            ],
            403: [
                { id: 4403, name: "Non-GMO Food Grade Soybeans", commonUse: "Tofu, Soy Milk & Protein Processing", category: "Oilseeds & Legumes", sku: "GRAIN-SOY-403", form: "Aerated Hopper Bin (40 MT)", batch: "LOT-SOY-1011", expiry: "2027-10", stockQty: 3900, storageTemp: "Aerated Hopper", photo: generateProductPhotoSvg("Non-GMO Soybeans", "Identity Preserved 99.5%", "Hopper 40MT", "#15803d", "#22c55e", "🌱", "SOYBEAN") }
            ],
            404: [
                { id: 4404, name: "Commodity Crushing Soybeans", commonUse: "Soybean Oil Extraction & Meal Production", category: "Oilseeds & Legumes", sku: "GRAIN-SOY-404", form: "Aerated Hopper Bin (40 MT)", batch: "LOT-SOY-2022", expiry: "2027-10", stockQty: 4100, storageTemp: "Aerated Hopper", photo: generateProductPhotoSvg("Crushing Soybeans", "High-Protein Feed Grade", "Hopper 40MT", "#4d7c0f", "#84cc16", "🌱", "SOY CRUSH") }
            ],
            405: [
                { id: 4405, name: "Hard Red Winter Wheat (12.5% Protein)", commonUse: "Bread Flour Milling & Commercial Bakeries", category: "Cereal Grains", sku: "GRAIN-WHT-405", form: "Hopper Intake Stream (35 MT)", batch: "LOT-WHT-8812", expiry: "2028-01", stockQty: 3600, storageTemp: "Moisture Sealed", photo: generateProductPhotoSvg("Hard Red Wheat", "12.5% High-Protein Flour", "Stream 35MT", "#b45309", "#d97706", "🌾", "WHEAT") }
            ],
            406: [
                { id: 4406, name: "Soft White Wheat (Pastry Grade)", commonUse: "Cake, Cookie & Pastry Flour Production", category: "Cereal Grains", sku: "GRAIN-WHT-406", form: "Hopper Intake Stream (35 MT)", batch: "LOT-WHT-9901", expiry: "2028-01", stockQty: 3700, storageTemp: "Moisture Sealed", photo: generateProductPhotoSvg("Soft White Wheat", "Fine Pastry Flour Grade", "Stream 35MT", "#a16207", "#ca8a04", "🌾", "PASTRY GRAIN") }
            ],
            407: [
                { id: 4407, name: "Certified Hybrid Seed Corn Bags 25kg", commonUse: "Agricultural Planting & Crop Sowing", category: "Seed Preservation", sku: "GRAIN-SED-407", form: "Palletized Multi-Wall Bags (40 bags)", batch: "LOT-SED-4401", expiry: "2027-05", stockQty: 2800, storageTemp: "15°C Climate Vault", photo: generateProductPhotoSvg("Hybrid Seed Corn", "Fungicide Treated 25kg", "Pallet 40-Bag", "#059669", "#10b981", "🌰", "SEEDS") }
            ]
        };
        return grainCatalog[id] || grainCatalog[401];
    }

    // 5. 💊 WH-PHARMA-05 (Pharmaceutical Cleanroom Hub - 20 Medicines)
    if (code === 'WH-PHARMA-05' || code.includes('PHARMA')) {
        return getProductsForPharmaRack(rackId);
    }

    // 6. 🔥 WH-HAZMAT-06 (Hazardous Materials Depot)
    if (code === 'WH-HAZMAT-06' || code.includes('HAZMAT')) {
        const hazCatalog = {
            601: [
                { id: 6601, name: "Isopropyl Alcohol 99.8% ACS Grade", commonUse: "Semiconductor & Precision Solvent Degreasing", category: "Class 3 Flammable Liquid", sku: "HAZ-IPA-601", form: "25L UN Steel Drum (Class 3)", batch: "LOT-HAZ-4011", expiry: "2029-12", stockQty: 1600, storageTemp: "Vented Spill Bund", photo: generateProductPhotoSvg("IPA 99.8% ACS", "25L UN Approved Drum", "Class 3 Drum", "#ea580c", "#f97316", "🔥", "FLAMMABLE") }
            ],
            602: [
                { id: 6602, name: "Industrial Acetone 99.5% Pure", commonUse: "Resin Dissolution & Chemical Synthesis", category: "Class 3 Flammable Solvent", sku: "HAZ-ACT-602", form: "200L Steel Barrel (Class 3)", batch: "LOT-HAZ-5502", expiry: "2029-08", stockQty: 450, storageTemp: "Vented Spill Bund", photo: generateProductPhotoSvg("Acetone 99.5%", "200L Heavy Steel Barrel", "Class 3 Barrel", "#b91c1c", "#ef4444", "⚠️", "SOLVENT") }
            ],
            603: [
                { id: 6603, name: "Concentrated Sulfuric Acid 98%", commonUse: "Battery Acid, Fertilizer & Industrial pH Control", category: "Class 8 Corrosive Acid", sku: "HAZ-SUL-603", form: "HDPE Acid Carboy (30L, Class 8)", batch: "LOT-HAZ-6611", expiry: "2030-01", stockQty: 820, storageTemp: "Acid Resistant Bund", photo: generateProductPhotoSvg("Sulfuric Acid 98%", "30L HDPE Acid Carboy", "Class 8 Acid", "#ca8a04", "#eab308", "☣️", "CORROSIVE") }
            ],
            604: [
                { id: 6604, name: "Nitric Acid 68% Pure Reagent", commonUse: "Metal Etching, Passivation & Synthesis", category: "Class 8 Corrosive Acid", sku: "HAZ-NIT-604", form: "Fluoropolymer Lined Drum (Class 8)", batch: "LOT-HAZ-7712", expiry: "2029-11", stockQty: 680, storageTemp: "Acid Resistant Bund", photo: generateProductPhotoSvg("Nitric Acid 68%", "Fluoropolymer Lined Drum", "Class 8 Reagent", "#475569", "#ca8a04", "☠️", "CORROSIVE") }
            ],
            605: [
                { id: 6605, name: "Hydrogen Peroxide 50% High-Purity", commonUse: "Industrial Bleaching & Powerful Oxidation", category: "Class 5.1 Oxidizer", sku: "HAZ-H2O-605", form: "Vented Safety Drum (Class 5.1)", batch: "LOT-HAZ-8801", expiry: "2028-06", stockQty: 720, storageTemp: "Blast Barrier Cell", photo: generateProductPhotoSvg("Peroxide 50%", "Vented Pressure Drum", "Class 5.1", "#0284c7", "#ca8a04", "⚡", "OXIDIZER") }
            ],
            606: [
                { id: 6606, name: "Industrial Sodium Hypochlorite 12.5%", commonUse: "Municipal Water Treatment & Sanitization", category: "Class 8 Corrosive", sku: "HAZ-HYP-606", form: "Intermediate Bulk Container (1000L IBC)", batch: "LOT-HAZ-9914", expiry: "2027-10", stockQty: 280, storageTemp: "Spill Containment Basin", photo: generateProductPhotoSvg("Hypochlorite 12.5%", "1000L Industrial IBC Tote", "1000L IBC", "#0f766e", "#14b8a6", "💧", "TREATMENT") }
            ],
            607: [
                { id: 6607, name: "High-Purity Argon Gas Cylinders (300 Bar)", commonUse: "TIG/MIG Welding Shielding & Inert Atmosphere", category: "Class 2 Compressed Gas", sku: "HAZ-ARG-607", form: "Steel Cylinder Bundle (16 Cylinders)", batch: "LOT-GAS-3301", expiry: "2031-12", stockQty: 520, storageTemp: "Vented Cylinder Yard", photo: generateProductPhotoSvg("Argon Gas 300Bar", "16-Cylinder Steel Manifold", "Gas Bundle", "#1e293b", "#38bdf8", "🧯", "COMPRESSED") }
            ]
        };
        return hazCatalog[id] || hazCatalog[601];
    }

    // 7. 📦 WH-FULFILL-07 (Mega E-Commerce Omni-Fulfillment Center)
    if (code === 'WH-FULFILL-07' || code.includes('FULFILL')) {
        const fulCatalog = {
            701: [
                { id: 7701, name: "Samsung 65\" Neo QLED 4K Smart TV", commonUse: "Home Entertainment & Ultra-HD Cinema", category: "Flagship TVs", sku: "FUL-TV-701", form: "Slotted Pallet Pack (10 units)", batch: "LOT-TV-9921", expiry: "N/A", stockQty: 320, photo: generateProductPhotoSvg("65\" Neo QLED 4K", "Mini-LED Quantum HDR", "10-Pack Pallet", "#0369a1", "#38bdf8", "📺", "SMART TV") }
            ],
            702: [
                { id: 7702, name: "Apex Predator 16\" RTX 4080 Gaming Laptop", commonUse: "High-End PC Gaming & 3D Content Creation", category: "Gaming Laptops", sku: "FUL-LAP-702", form: "Master Carton (5 units)", batch: "LOT-LAP-4412", expiry: "N/A", stockQty: 650, photo: generateProductPhotoSvg("RTX 4080 Laptop", "i9-14900HX 240Hz QHD", "5-Unit Master", "#6366f1", "#a855f7", "💻", "LAPTOPS") }
            ],
            703: [
                { id: 7703, name: "Sonos Beam Gen 2 Smart Soundbar", commonUse: "Dolby Atmos Home Theater & Voice Control", category: "Smart Audio", sku: "FUL-SND-703", form: "Retail Master Box (8 units)", batch: "LOT-SND-1022", expiry: "N/A", stockQty: 1100, photo: generateProductPhotoSvg("Sonos Beam Gen2", "Dolby Atmos Wireless", "8-Unit Master", "#1e293b", "#64748b", "🔊", "SOUNDBARS") }
            ],
            704: [
                { id: 7704, name: "UltraWatch Titanium GPS Smartwatch", commonUse: "Fitness Tracking & Cellular Communication", category: "Smart Wearables", sku: "FUL-WAT-704", form: "Display Master Pack (20 units)", batch: "LOT-WAT-8819", expiry: "N/A", stockQty: 1850, photo: generateProductPhotoSvg("Titanium GPS Watch", "ECG Blood O2 Sapphire", "20-Unit Pack", "#ea580c", "#f97316", "⌚", "WEARABLES") }
            ],
            705: [
                { id: 7705, name: "RoboVac LiDAR Auto-Empty Robotic Vacuum", commonUse: "Automated Floor Mopping & Laser Mapping", category: "Smart Home", sku: "FUL-VAC-705", form: "Individual Box (Palletized)", batch: "LOT-VAC-5520", expiry: "N/A", stockQty: 780, photo: generateProductPhotoSvg("LiDAR RoboVac", "Auto-Empty Dock 6000Pa", "Pallet Box", "#0f766e", "#14b8a6", "🤖", "SMART VAC") }
            ],
            706: [
                { id: 7706, name: "SkyView 4K HDR Foldable Camera Drone", commonUse: "Aerial Cinematography & Property Surveying", category: "Drones & Cameras", sku: "FUL-DRN-706", form: "Fly-More Combo Master (6 units)", batch: "LOT-DRN-3301", expiry: "N/A", stockQty: 920, photo: generateProductPhotoSvg("4K HDR Drone", "3-Axis Gimbal 45min Fly", "6-Combo Box", "#0284c7", "#0ea5e9", "🛸", "DRONES") }
            ],
            707: [
                { id: 7707, name: "Nike Air Zoom Alpha Running Shoes", commonUse: "Athletic Performance & Road Marathon Running", category: "Footwear & Sports", sku: "FUL-SHU-707", form: "Shoe Box Master Case (12 pairs)", batch: "LOT-SHU-7721", expiry: "N/A", stockQty: 2400, photo: generateProductPhotoSvg("Air Zoom Alpha", "Responsive ZoomX Foam", "12-Pair Case", "#dc2626", "#f87171", "👟", "FOOTWEAR") }
            ],
            708: [
                { id: 7708, name: "NorthFace ThermoBall Eco Winter Parka", commonUse: "Cold Weather Outdoor Thermal Protection", category: "Outerwear & Apparel", sku: "FUL-APP-708", form: "Garment Poly Bag Crate (25 units)", batch: "LOT-APP-6610", expiry: "N/A", stockQty: 1600, photo: generateProductPhotoSvg("ThermoBall Parka", "Waterproof Insulated", "25-Garment Ctn", "#1e293b", "#2563eb", "🧥", "APPAREL") }
            ],
            709: [
                { id: 7709, name: "Ninja Foodi 8-in-1 DualZone Air Fryer", commonUse: "Healthy Convection Air Frying & Roasting", category: "Kitchen Appliances", sku: "FUL-KTN-709", form: "Retail Display Carton", batch: "LOT-KTN-9940", expiry: "N/A", stockQty: 1250, photo: generateProductPhotoSvg("DualZone Air Fryer", "8-Quart 2-Basket Cook", "Display Box", "#d97706", "#f59e0b", "🍳", "KITCHEN") }
            ],
            710: [
                { id: 7710, name: "iPad Air 11\" M2 Liquid Retina Display", commonUse: "Mobile Computing & Digital Drawing", category: "Tablets & Stylus", sku: "FUL-TAB-710", form: "Master Shipper (20 units)", batch: "LOT-TAB-1102", expiry: "N/A", stockQty: 1400, photo: generateProductPhotoSvg("iPad Air 11\" M2", "Liquid Retina Wi-Fi 256GB", "20-Unit Ship", "#475569", "#3b82f6", "📱", "TABLETS") }
            ],
            711: [
                { id: 7711, name: "PlayStation 5 Pro Console (2TB SSD)", commonUse: "4K 120Hz Next-Gen Video Gaming", category: "Gaming Consoles", sku: "FUL-CON-711", form: "Palletized Master Carton (8 units)", batch: "LOT-CON-7703", expiry: "N/A", stockQty: 850, photo: generateProductPhotoSvg("PlayStation 5 Pro", "2TB High-Speed SSD 4K", "8-Console Box", "#2563eb", "#38bdf8", "🎮", "GAMING") }
            ],
            712: [
                { id: 7712, name: "Breville Barista Touch Espresso Machine", commonUse: "Specialty Café Espresso & Milk Texturing", category: "Premium Coffee", sku: "FUL-COF-712", form: "Heavy Palletized Carton", batch: "LOT-COF-8819", expiry: "N/A", stockQty: 420, photo: generateProductPhotoSvg("Barista Touch Pro", "Automated Touchscreen Mill", "Heavy Carton", "#64748b", "#94a3b8", "☕", "ESPRESSO") }
            ]
        };
        return fulCatalog[id] || fulCatalog[701];
    }

    return getGenericProductsForRackId(id);
}

/**
 * Returns products for a given warehouse rack in WH-PHARMA-05
 */
export function getProductsForPharmaRack(rackId) {
    const idNum = parseInt(rackId, 10) || 501;
    
    // Comprehensive distribution of all 20 pharmaceutical products across the 12 racks
    const rackAssignments = {
        501: [17, 8],     // Levothyroxine, Ondansetron
        502: [10, 12],    // Amoxicillin + Clavulanic Acid, Cefixime
        503: [18, 20],    // ORS, Vitamin B-Complex
        504: [1, 2],      // Paracetamol, Ibuprofen
        505: [3, 19],     // Diclofenac, Albendazole
        506: [4, 5],      // Cetirizine, Levocetirizine
        507: [6, 7],      // Pantoprazole, Omeprazole
        508: [9, 11],     // Amoxicillin, Azithromycin
        509: [14, 15],    // Amlodipine, Telmisartan
        510: [13, 16],    // Metformin, Atorvastatin
        511: [1, 3, 8],   // Paracetamol, Diclofenac, Ondansetron
        512: [9, 6, 18]   // Amoxicillin, Pantoprazole, ORS
    };

    const assignedIds = rackAssignments[idNum] || [1, 2];
    return assignedIds.map(pId => PHARMACEUTICAL_PRODUCTS.find(p => p.id === pId)).filter(Boolean);
}

/**
 * Generic product fallback for other warehouses
 */
export function getProductsForGenericRack(rackId) {
    const id = parseInt(rackId, 10) || 101;
    return getGenericProductsForRackId(id);
}

/**
 * Resolves which specific product item is stored in a given Floor & Bay slot.
 */
export function getProductForSlot(products, floorNum, slotNum, totalTiers = 3) {
    if (!products || products.length === 0) return null;
    if (products.length === 1) return products[0];
    
    // If multiple products match number of floors, assign 1 product per floor
    if (products.length === totalTiers) {
        const floorIdx = Math.max(0, Math.min(products.length - 1, floorNum - 1));
        return products[floorIdx];
    }
    
    // General logical distribution across floor and bay
    const idx = ((floorNum - 1) * 3 + (slotNum - 1)) % products.length;
    return products[idx];
}

/**
 * Returns a human-readable list of slots/floors where a product is stored in a rack.
 */
export function getProductStorageSummary(product, products, numTiers = 3, numSlots = 3, slots = {}) {
    if (!products || products.length <= 1) {
        return {
            locationText: `All Floors (F1–F${numTiers}, Bays 1–${numSlots})`,
            boxCount: null
        };
    }
    
    const prodIndex = products.findIndex(p => p.id === product.id || p.sku === product.sku || p.name === product.name);
    const assignedSlots = [];
    let totalBoxes = 0;
    
    for (let t = 1; t <= numTiers; t++) {
        for (let s = 1; s <= numSlots; s++) {
            const mappedProd = getProductForSlot(products, t, s, numTiers);
            if (mappedProd && (mappedProd.id === product.id || mappedProd.sku === product.sku || mappedProd.name === product.name)) {
                const key = `F${t}_S${s}`;
                const sl = slots[key];
                const count = sl && sl.count > 0 ? sl.count : 0;
                totalBoxes += count;
                assignedSlots.push({ floor: t, slot: s, count });
            }
        }
    }
    
    if (assignedSlots.length === 0) {
        return { locationText: `Unassigned`, boxCount: 0 };
    }
    
    // Group by floor
    const floorGroups = {};
    assignedSlots.forEach(as => {
        if (!floorGroups[as.floor]) floorGroups[as.floor] = [];
        floorGroups[as.floor].push(as.slot);
    });
    
    const floorParts = Object.keys(floorGroups).map(f => {
        const bayList = floorGroups[f];
        if (bayList.length === numSlots) {
            return `Floor ${f} (Bays 1–${numSlots})`;
        }
        return `Floor ${f} (Bay ${bayList.join(', ')})`;
    });
    
    return {
        locationText: floorParts.join(' · '),
        boxCount: totalBoxes
    };
}
