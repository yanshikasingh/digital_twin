<?php
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");
$cacheVersion = time();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
    <meta http-equiv="Pragma" content="no-cache">
    <meta http-equiv="Expires" content="0">
    <title>Warehouse Management System - 3D Digital Twin</title>
    <!-- Include FontAwesome / RemixIcon for UI Icons -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css">
    <link rel="stylesheet" href="assets/css/digital-twin-ui.css?v=<?php echo $cacheVersion; ?>">
    <!-- Early Global Error Listener -->
    <script>
        window.addEventListener('error', function(e) {
            console.error('[Digital Twin Runtime Error]:', e.error || e.message);
            const errDiv = document.getElementById('runtime-error-toast');
            if (errDiv) {
                errDiv.style.display = 'block';
                errDiv.textContent = `JS Error: ${e.message} (${e.filename ? e.filename.split('/').pop() : ''}:${e.lineno})`;
            }
        });
        window.addEventListener('unhandledrejection', function(e) {
            console.error('[Digital Twin Unhandled Promise Rejection]:', e.reason);
        });
    </script>
    <!-- Three.js & OrbitControls (Local Offline-First + Auto CDN Fallback) -->
    <script src="assets/js/vendor/three.min.js?v=<?php echo $cacheVersion; ?>"></script>
    <script src="assets/js/vendor/OrbitControls.js?v=<?php echo $cacheVersion; ?>"></script>
    <script>
        if (typeof THREE === 'undefined') {
            console.warn('[Digital Twin] Local Three.js not detected, falling back to CDN...');
            document.write('<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>');
        }
    </script>
    <script>
        if (typeof THREE !== 'undefined' && typeof THREE.OrbitControls === 'undefined') {
            console.warn('[Digital Twin] Local OrbitControls not detected, falling back to CDN...');
            document.write('<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"><\/script>');
        }
    </script>
</head>
<body>

<div id="runtime-error-toast" style="display:none; position:fixed; top:65px; left:50%; transform:translateX(-50%); background:#dc2626; color:#ffffff; font-size:12px; font-weight:700; padding:10px 20px; border-radius:8px; z-index:99999; box-shadow:0 8px 25px rgba(0,0,0,0.35); pointer-events:auto;"></div>

<div class="dt-app-container">
    <!-- Top Navigation Bar -->
    <header class="dt-top-navbar">
        <div class="dt-brand">
            <button class="dt-hamburger-btn" id="sidebar-toggle-btn" title="Toggle WMS Module Sidebar">
                <i class="ri-menu-line"></i>
            </button>
            <span>OmniStock WMS Digital Twin</span>
        </div>

        <!-- Warehouse Selector Dropdown -->
        <div class="dt-wh-selector-wrap">
            <button class="dt-wh-selector-btn" id="warehouse-switcher-btn" title="Switch Warehouse Facility">
                <i class="ri-building-4-line dt-wh-icon"></i>
                <div class="dt-wh-btn-text">
                    <span class="dt-wh-btn-code" id="current-wh-code">WH-GEN-01</span>
                    <span class="dt-wh-btn-name" id="current-wh-name">Central DC (Austin)</span>
                </div>
                <span class="status-pill green" style="font-size:10px; padding:2px 6px;">Live</span>
                <i class="ri-arrow-down-s-line dt-wh-caret"></i>
            </button>

            <!-- Dropdown Menu -->
            <div class="dt-wh-dropdown" id="warehouse-switcher-dropdown">
                <div class="dt-wh-dropdown-header">
                    <span style="font-size:12px; font-weight:700; color:#1e293b;"><i class="ri-building-4-line"></i> Select Active Facility</span>
                    <span class="status-pill blue">Multi-Site Network</span>
                </div>
                <div style="padding: 10px 14px 4px;">
                    <input type="text" id="wh-switcher-search" class="dt-search-input" placeholder="Filter facilities (Austin, Dallas, Chicago...)" style="font-size:12px; padding:6px 10px;">
                </div>
                <div class="dt-wh-dropdown-list" id="wh-switcher-list"></div>
            </div>
        </div>

        <div class="dt-search-container">
            <i class="ri-search-line dt-search-icon"></i>
            <input type="text" id="global-search-input" class="dt-search-input" placeholder="Search Warehouse name, rack, zone, SKU...">
        </div>

        <div class="dt-top-actions">
            <!-- Edit Mode & Warehouse Area Extension Toggle Button -->
            <button class="dt-edit-mode-btn" id="toggle-edit-mode-btn" title="Toggle 3D Layout & Warehouse Area Edit Mode (Permission to extend area)">
                <i class="ri-edit-2-line"></i>
                <span>Edit Mode: <b id="edit-mode-status-text">OFF</b></span>
            </button>

            <!-- Product Cards Overlay Toggle Button -->
            <button class="dt-prod-toggle-btn active" id="toggle-product-card-overlay-btn" title="Toggle 3D Product Cards Overlay on Racks">
                <i class="ri-box-3-line"></i>
                <span>Product Cards: <b id="prod-cards-status-text">ON</b></span>
            </button>

            <button class="dt-overview-btn" id="facility-overview-btn" title="View Facility Intelligence Summary">
                <i class="ri-information-line"></i>
                <span>Facility Overview</span>
            </button>
            <button class="dt-icon-btn" id="top-help-btn" title="Help"><i class="ri-question-line"></i></button>
            <button class="dt-icon-btn" title="Notifications">
                <i class="ri-notification-3-line"></i>
                <span class="dt-badge"></span>
            </button>
            <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" alt="User Profile" class="dt-user-avatar">
        </div>
    </header>

    <!-- Left Navigation Rail (Compact, Icon-First, 64px) -->
    <nav class="dt-left-rail">
        <a href="#" class="dt-rail-item" id="rail-home-btn" title="Dashboard 🏠"><i class="ri-home-5-line"></i></a>
        <a href="#" class="dt-rail-item active" id="rail-twin-btn" title="Digital Twin ◈ (Active)"><i class="ri-stack-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-inventory-btn" title="Inventory 📦"><i class="ri-box-3-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-warehouses-btn" title="Warehouses 🏭"><i class="ri-building-4-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-inbound-btn" title="Inbound ↓"><i class="ri-download-2-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-outbound-btn" title="Outbound ↑"><i class="ri-upload-2-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-logistics-btn" title="Logistics 🚚"><i class="ri-truck-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-fleet-btn" title="Fleet 🚛"><i class="ri-subway-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-suppliers-btn" title="Suppliers 👥"><i class="ri-user-shared-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-analytics-btn" title="Analytics 📊"><i class="ri-bar-chart-2-line"></i></a>
        
        <div class="dt-rail-divider"></div>
        
        <a href="#" class="dt-rail-item" id="rail-settings-btn" title="Settings ⚙️"><i class="ri-settings-4-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-help-btn" title="Help ❓"><i class="ri-question-line"></i></a>
        <a href="#" class="dt-rail-item" id="rail-logout-btn" title="Logout 🚪"><i class="ri-logout-box-r-line"></i></a>
    </nav>

    <!-- Digital Twin Operations Slide-In Drawer (Clean Light Minimal) -->
    <aside class="dt-sliding-sidebar" id="dt-sliding-sidebar">
        <div class="dt-sidebar-header">
            <div class="dt-sidebar-heading">
                <span class="dt-sidebar-icon"><i class="ri-stack-line"></i></span>
                <div class="dt-sidebar-title-block">
                    <span class="dt-sidebar-title">Digital Twin Operations</span>
                    <span class="dt-sidebar-subtitle">OmniStock Apex DC · WH-APEX-01</span>
                </div>
            </div>
            <button class="dt-sidebar-close" id="close-sidebar-btn" title="Close"><i class="ri-close-line"></i></button>
        </div>

        <div class="dt-sidebar-body">
            <!-- Live connection strip -->
            <div class="dt-live-strip">
                <span class="dt-live-dot"></span>
                <span>Live twin sync</span>
                <span class="dt-live-poll">4s</span>
            </div>

            <!-- 1. Overview Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">01</span>
                    <h3 class="dt-module-title">Overview</h3>
                </div>
                <div class="dt-stat-grid">
                    <div class="dt-stat-tile">
                        <span class="dt-stat-label">Capacity</span>
                        <span class="dt-stat-value" id="sidebar-overview-cap">14,400 Units</span>
                    </div>
                    <div class="dt-stat-tile">
                        <span class="dt-stat-label">Occupancy</span>
                        <span class="dt-stat-value" id="sidebar-overview-occ">50% Full</span>
                    </div>
                </div>
                <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="dt-sub-overview-btn">View Facility Telemetry</button>
            </section>

            <!-- 2. 3D Layout Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">02</span>
                    <h3 class="dt-module-title">3D Layout</h3>
                </div>
                <div class="dt-segmented" role="group" aria-label="3D layout levels">
                    <button class="dt-sidebar-btn" id="preset-level-1">Rack</button>
                    <button class="dt-sidebar-btn" id="preset-level-2">Indoor</button>
                    <button class="dt-sidebar-btn" id="preset-level-3">Facility</button>
                    <button class="dt-sidebar-btn" id="preset-level-4">Site</button>
                </div>
            </section>

            <!-- 3. Warehouse Area & Extents Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">03</span>
                    <h3 class="dt-module-title">Warehouse Area &amp; Extents</h3>
                </div>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin-bottom: 8px;">
                    <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px;">
                        <span style="color:#64748b;">Floor Footprint:</span>
                        <b style="color:#0f172a;" id="sidebar-wh-dimensions-text">38.0m × 28.0m</b>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:11px;">
                        <span style="color:#64748b;">Total Area:</span>
                        <b style="color:#0284c7;" id="sidebar-wh-area-text">1,064.0 m²</b>
                    </div>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                    <button class="dt-sidebar-btn" id="sidebar-toggle-edit-mode-btn">
                        <i class="ri-edit-2-line"></i> Edit Mode
                    </button>
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="sidebar-extend-area-btn">
                        <i class="ri-aspect-ratio-line"></i> Extend Area
                    </button>
                </div>
            </section>

            <!-- 3. Zones Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">03</span>
                    <h3 class="dt-module-title">Zones</h3>
                </div>
                <div class="dt-segmented" role="group" aria-label="Zones">
                    <button class="dt-sidebar-btn" id="zone-btn-storage-a">Zone A</button>
                    <button class="dt-sidebar-btn" id="zone-btn-storage-b">Zone B</button>
                    <button class="dt-sidebar-btn" id="zone-btn-cold">Cold</button>
                    <button class="dt-sidebar-btn" id="zone-btn-bulk">Bulk</button>
                </div>
            </section>

            <!-- 4. Racks & Shelves Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">04</span>
                    <h3 class="dt-module-title">Racks &amp; Shelves</h3>
                </div>
                <div class="dt-chip-grid">
                    <button class="dt-sidebar-btn" id="sub-rack-101">Rack 101</button>
                    <button class="dt-sidebar-btn" id="sub-rack-102">Rack 102</button>
                    <button class="dt-sidebar-btn" id="sub-rack-103">Rack 103</button>
                    <button class="dt-sidebar-btn" id="sub-rack-104">Rack 104</button>
                    <button class="dt-sidebar-btn" id="sub-rack-105">Rack 105</button>
                    <button class="dt-sidebar-btn" id="sub-rack-106">Rack 106</button>
                    <button class="dt-sidebar-btn" id="sub-rack-107">Rack 107</button>
                    <button class="dt-sidebar-btn" id="sub-rack-108">Rack 108</button>
                    <button class="dt-sidebar-btn" id="sub-rack-109">Rack 109</button>
                    <button class="dt-sidebar-btn" id="sub-rack-110">Rack 110</button>
                    <button class="dt-sidebar-btn" id="sub-rack-111">Rack 111</button>
                    <button class="dt-sidebar-btn" id="sub-rack-112">Rack 112</button>
                </div>
                <div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #e2e8f0;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="sidebar-toggle-prod-cards-btn" style="width:100%; display:flex; justify-content:center; align-items:center; gap:8px;">
                        <i class="ri-box-3-line"></i>
                        <span>Toggle 3D Product Cards</span>
                    </button>
                </div>
            </section>

            <!-- 5. Storage Locations Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">05</span>
                    <h3 class="dt-module-title">Storage Locations</h3>
                </div>
                <div class="dt-loc-row">
                    <span>Aisle A / Bay 1</span>
                    <span class="dt-pill dt-pill-green">Active</span>
                </div>
                <div class="dt-loc-row">
                    <span>Aisle B / Bay 2</span>
                    <span class="dt-pill dt-pill-green">Active</span>
                </div>
            </section>

            <!-- 6. Equipment Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">06</span>
                    <h3 class="dt-module-title">Equipment</h3>
                </div>
                <div class="dt-module-sub">AGV Fleet</div>
                <div class="dt-chip-grid">
                    <button class="dt-sidebar-btn" id="sub-agv-201">AGV-01</button>
                    <button class="dt-sidebar-btn" id="sub-agv-202">AGV-02</button>
                    <button class="dt-sidebar-btn" id="sub-agv-203">AGV-03</button>
                </div>
                <div class="dt-module-sub">Conveyor Lines</div>
                <div class="dt-chip-grid">
                    <button class="dt-sidebar-btn" id="sub-conv-301">Conveyor 301</button>
                    <button class="dt-sidebar-btn" id="sub-conv-302">Conveyor 302</button>
                </div>
            </section>

            <!-- 7. Loading Docks Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">07</span>
                    <h3 class="dt-module-title">Loading Docks</h3>
                </div>
                <div class="dt-loc-row">
                    <span>Dock Doors (6 Bays)</span>
                    <span class="dt-pill dt-pill-green" id="sidebar-dock-status">6 Docked</span>
                </div>
                <button class="dt-sidebar-btn dt-sidebar-btn-ghost" id="sub-docks-btn">Inspect Dock Bays</button>
            </section>

            <!-- 8. Yard / Exterior Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">08</span>
                    <h3 class="dt-module-title">Yard / Exterior</h3>
                </div>
                <div class="dt-loc-row">
                    <span>Facility:</span>
                    <span class="dt-loc-meta">1,064 m² (38×28m)</span>
                </div>
                <button class="dt-sidebar-btn dt-sidebar-btn-ghost" id="sub-yard-btn">Inspect Yard &amp; Site</button>
            </section>

            <!-- 9. Live Operations Sub-Module -->
            <section class="dt-module">
                <div class="dt-module-head">
                    <span class="dt-module-index">09</span>
                    <h3 class="dt-module-title">Live Operations</h3>
                </div>
                <div class="dt-loc-row">
                    <span>Backend Sync</span>
                    <span class="dt-pill dt-pill-blue">Connected</span>
                </div>
                <div class="dt-loc-row">
                    <span>Poll Rate</span>
                    <span class="dt-loc-meta">4000ms</span>
                </div>
            </section>
        </div>
    </aside>

    <!-- Main Viewport Workspace -->
    <main class="dt-main-viewport" id="digital-twin-viewport">
        <!-- 3D Environment Initialization Loader -->
        <div class="dt-viewport-loader" id="viewport-loader">
            <div class="dt-loader-spinner"></div>
            <div class="dt-loader-text">Loading 3D Digital Twin Environment...</div>
        </div>

        <canvas id="digital-twin-canvas"></canvas>

        <!-- Operational Command Center Dashboard View -->
        <div class="wms-dashboard-container" id="wms-dashboard-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-dashboard-3-line" style="color: #3b82f6;"></i>
                    Operational Command Center — Dashboard
                </div>
                <div style="font-size: 13px; font-weight: 600; color: #64748b;">
                    Warehouse: <span style="color: #1e293b;" id="dash-wh-name">OmniStock Apex Distribution Center (WH-APEX-01)</span>
                </div>
            </div>

            <!-- 1. Top 6 Primary KPI Cards (Linked 1:1 with 3D Scene Objects) -->
            <div class="wms-kpi-grid">
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Total Inventory</span>
                    <span class="wms-kpi-val" id="kpi-total-inventory">14,400</span>
                    <span class="wms-kpi-sub">288 cartons (72 pallets)</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Warehouse Capacity</span>
                    <span class="wms-kpi-val" id="kpi-capacity-pct">50%</span>
                    <span class="wms-kpi-sub warn">72 loaded / 144 max slots</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Inbound Today</span>
                    <span class="wms-kpi-val" id="kpi-inbound-today">48</span>
                    <span class="wms-kpi-sub">Shipments received</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Outbound Today</span>
                    <span class="wms-kpi-val" id="kpi-outbound-today">36</span>
                    <span class="wms-kpi-sub">Shipments dispatched</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Orders Today</span>
                    <span class="wms-kpi-val" id="kpi-orders-today">384</span>
                    <span class="wms-kpi-sub">Active & fulfilled</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">SKUs In Stock</span>
                    <span class="wms-kpi-val" id="kpi-low-stock-count">4</span>
                    <span class="wms-kpi-sub">4 active SKUs</span>
                </div>
            </div>

            <!-- 2. Main 3-Column Command Center Grid -->
            <div class="wms-dash-grid">
                <!-- Column 1: Redesigned Warehouse Utilization Command Card -->
                <div class="wms-dash-card">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-building-4-line" style="color: #3b82f6;"></i> Warehouse Utilization</span>
                        <span style="font-size: 11px; font-weight: 600; color: #64748b;">7-Day Trend</span>
                    </div>

                    <!-- Large Occupancy Hero -->
                    <div class="wms-util-hero-box">
                        <span class="wms-util-hero-val" id="util-hero-val">50%</span>
                        <span class="wms-util-hero-sub">Overall Storage Occupancy</span>
                        <span class="wms-util-hero-avail">50% Capacity Available</span>
                    </div>

                    <!-- Storage Capacity Progress Bar -->
                    <div class="wms-util-row" style="margin-bottom: 8px;">
                        <div class="wms-util-info">
                            <span>Storage Occupied</span>
                            <span id="util-pallets-text">72 / 144 Pallets (50%)</span>
                        </div>
                        <div class="wms-progress-track">
                            <div class="wms-progress-fill" id="util-main-progress-fill" style="width: 50%;"></div>
                        </div>
                    </div>

                    <!-- Zone-Wise Utilization Breakdown -->
                    <div class="wms-util-bar-wrapper">
                        <div class="wms-util-row">
                            <div class="wms-util-info">
                                <span>Storage Zone A <span class="wms-util-badge amber">🟠 Moderate</span></span>
                                <span>67% <button class="dt-inspect-btn" id="dash-zone-a-btn">3D →</button></span>
                            </div>
                            <div class="wms-progress-track">
                                <div class="wms-progress-fill warn" id="util-zone-a-fill" style="width: 67%;"></div>
                            </div>
                        </div>

                        <div class="wms-util-row">
                            <div class="wms-util-info">
                                <span>Storage Zone B <span class="wms-util-badge green">🟢 Healthy</span></span>
                                <span>50% <button class="dt-inspect-btn" id="dash-zone-b-btn">3D →</button></span>
                            </div>
                            <div class="wms-progress-track">
                                <div class="wms-progress-fill" id="util-zone-b-fill" style="width: 50%;"></div>
                            </div>
                        </div>

                        <div class="wms-util-row">
                            <div class="wms-util-info">
                                <span>Cold Storage <span class="wms-util-badge green">🟢 Healthy</span></span>
                                <span>50% <button class="dt-inspect-btn" id="dash-zone-cold-btn">3D →</button></span>
                            </div>
                            <div class="wms-progress-track">
                                <div class="wms-progress-fill" id="util-zone-cold-fill" style="width: 50%;"></div>
                            </div>
                        </div>

                        <div class="wms-util-row">
                            <div class="wms-util-info">
                                <span>Bulk / Dispatch <span class="wms-util-badge green">🟢 Available</span></span>
                                <span>33% <button class="dt-inspect-btn" id="dash-zone-bulk-btn">3D →</button></span>
                            </div>
                            <div class="wms-progress-track">
                                <div class="wms-progress-fill" id="util-zone-bulk-fill" style="width: 33%;"></div>
                            </div>
                        </div>
                    </div>

                    <!-- Available Space & Trend Callout -->
                    <div class="wms-util-space-callout">
                        <span>📦 72 pallet positions available (4,522 m³ volume)</span>
                        <span style="color: #059669;">📈 7-Day Trend: Filling up (+8% this week)</span>
                    </div>

                    <!-- View in 3D Digital Twin Heatmap Button -->
                    <button class="dt-overview-btn" id="util-open-heatmap-btn" style="width: 100%; justify-content: center; margin-top: 4px;">
                        <i class="ri-stack-line"></i> View Heatmap in Digital Twin →
                    </button>
                </div>

                <!-- Column 2: Today's Operations Table -->
                <div class="wms-dash-card">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-pulse-line" style="color: #059669;"></i> Today's Operations</span>
                        <span class="status-pill green">Active Live</span>
                    </div>
                    <table class="wms-ops-table">
                        <thead>
                            <tr>
                                <th>Operation</th>
                                <th>Active</th>
                                <th>Completed</th>
                            </tr>
                        </thead>
                        <tbody id="ops-table-body">
                            <tr>
                                <td>Receiving</td>
                                <td><span class="status-pill blue">1</span></td>
                                <td>0</td>
                            </tr>
                            <tr>
                                <td>Putaway</td>
                                <td><span class="status-pill blue">1</span></td>
                                <td>0</td>
                            </tr>
                            <tr>
                                <td>Picking</td>
                                <td><span class="status-pill blue">1</span></td>
                                <td>0</td>
                            </tr>
                            <tr>
                                <td>Packing</td>
                                <td><span class="status-pill blue">0</span></td>
                                <td>0</td>
                            </tr>
                            <tr>
                                <td>Dispatch</td>
                                <td><span class="status-pill blue">1</span></td>
                                <td>0</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Column 3: Alerts & Exceptions -->
                <div class="wms-dash-card">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-error-warning-line" style="color: #dc2626;"></i> Alerts & Exceptions</span>
                        <span class="status-pill red">Action Required</span>
                    </div>
                    <div id="alerts-list" style="display: flex; flex-direction: column; gap: 8px;">
                        <div class="wms-alert-item warning">
                            <i class="ri-error-warning-line"></i>
                            <div><strong>Cold Storage (Environmental):</strong> SNS-APX-CLD02 temperature -18.9°C (1.1°C above -20.0°C setpoint).</div>
                        </div>
                        <div class="wms-alert-item normal">
                            <i class="ri-checkbox-circle-line"></i>
                            <div><strong>Fleet:</strong> AGV-02-APX battery at 94%, no action required.</div>
                        </div>
                        <div class="wms-alert-item warning">
                            <i class="ri-error-warning-line"></i>
                            <div><strong>Inventory:</strong> SKU-1002 flammable solvent near dispatch staging.</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. Bottom Grid Row: Inventory Overview, Activity Feed, 3D Digital Twin Snapshot -->
            <div class="wms-dash-grid">
                <!-- Low Stock Overview -->
                <div class="wms-dash-card">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-box-3-line" style="color: #b45309;"></i> SKU Stock Levels</span>
                        <span class="status-pill orange">Top 4 SKUs</span>
                    </div>
                    <div id="sku-stock-list" style="display: flex; flex-direction: column; gap: 6px; font-size: 12px;">
                        <div class="wms-feed-item">
                            <span><strong>SKU-1004</strong> (Standard Palletized Cartons 40x40)</span>
                            <span style="color: #1e40af; font-weight: 700;">4,800 units</span>
                        </div>
                        <div class="wms-feed-item">
                            <span><strong>SKU-1001</strong> (Samsung 55" QLED 4K Smart TV)</span>
                            <span style="color: #1e40af; font-weight: 700;">4,400 units</span>
                        </div>
                        <div class="wms-feed-item">
                            <span><strong>SKU-1003</strong> (Cold-Chain Vaccine 10ml Vial)</span>
                            <span style="color: #1e40af; font-weight: 700;">3,600 units</span>
                        </div>
                        <div class="wms-feed-item">
                            <span><strong>SKU-1002</strong> (Industrial Flammable Solvent 25L)</span>
                            <span style="color: #1e40af; font-weight: 700;">1,600 units</span>
                        </div>
                    </div>
                </div>

                <!-- Live Activity Feed -->
                <div class="wms-dash-card">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-history-line" style="color: #8b5cf6;"></i> Live Activity Feed</span>
                        <span class="status-pill green">Real-Time</span>
                    </div>
                    <div id="activity-feed" style="display: flex; flex-direction: column; gap: 4px;">
                        <div class="wms-feed-item">
                            <span>Inbound trailer docked (TRK-401-APX)</span>
                            <span class="wms-feed-time" id="feed-time-0"></span>
                        </div>
                        <div class="wms-feed-item">
                            <span>Putaway completed (RACK-101)</span>
                            <span class="wms-feed-time" id="feed-time-1"></span>
                        </div>
                        <div class="wms-feed-item">
                            <span>AGV dispatched (AGV-01-APX)</span>
                            <span class="wms-feed-time" id="feed-time-2"></span>
                        </div>
                        <div class="wms-feed-item">
                            <span>Cold storage verified (SNS-APX-CLD01)</span>
                            <span class="wms-feed-time" id="feed-time-3"></span>
                        </div>
                    </div>
                </div>

                <!-- 3D Digital Twin Live Snapshot Card -->
                <div class="wms-dash-card" style="background-color: #eff6ff; border-color: #bfdbfe;">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-stack-line" style="color: #0284c7;"></i> 3D Digital Twin Live View</span>
                        <span class="status-pill green">🟢 System Live</span>
                    </div>
                    <div style="font-size: 12px; color: #334155; line-height: 1.5;">
                        Interactive 3D WebGL Digital Twin active. Live physical facility sync connected.
                    </div>
                    <div style="display: flex; gap: 12px; font-size: 11px; font-weight: 700; color: #1e40af;">
                        <span id="snapshot-objects">215</span>&nbsp;Objects
                        <span id="snapshot-vehicles">10</span>&nbsp;Vehicles
                        <span id="snapshot-occupancy">50%</span>&nbsp;Occupancy
                    </div>
                    <button class="dt-overview-btn" id="dash-open-3d-btn" style="margin-top: 8px; width: 100%; justify-content: center;">
                        <i class="ri-stack-line"></i> Open 3D Digital Twin →
                    </button>
                </div>
            </div>
        </div>

        <!-- Inventory Center View -->
        <div class="wms-dashboard-container inv-center-container" id="inventory-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-box-3-line" style="color: #2563eb;"></i>
                    Inventory Center
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">WH-APEX-01 · OmniStock Apex Distribution Center</span>
                    <button class="dt-inspect-btn" id="inv-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="inv-tabs">
                <button class="inv-tab active" data-inv-tab="overview">Overview</button>
                <button class="inv-tab" data-inv-tab="stock">Stock</button>
                <button class="inv-tab" data-inv-tab="movements">Movements</button>
                <button class="inv-tab" data-inv-tab="batches">Batches / Lots</button>
                <button class="inv-tab" data-inv-tab="reorder">Low Stock &amp; Reorder</button>
            </div>

            <!-- Overview Panel -->
            <div class="inv-panel active" data-inv-panel="overview">
                <div class="wms-kpi-grid inv-kpi-grid">
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Total SKUs</span>
                        <span class="wms-kpi-val" id="inv-ov-skus">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Total Units</span>
                        <span class="wms-kpi-val" id="inv-ov-units">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Available Stock</span>
                        <span class="wms-kpi-val" id="inv-ov-available">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Reserved Stock</span>
                        <span class="wms-kpi-val" id="inv-ov-reserved">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Blocked / Quarantine</span>
                        <span class="wms-kpi-val" id="inv-ov-blocked">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Low Stock Items</span>
                        <span class="wms-kpi-val warn" id="inv-ov-low">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Out of Stock</span>
                        <span class="wms-kpi-val" id="inv-ov-out">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Est. Inventory Value</span>
                        <span class="wms-kpi-val" id="inv-ov-value">—</span>
                    </div>
                </div>
                <div class="inv-row-2">
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-box-3-line" style="color: #b45309;"></i> SKU Stock Levels</span>
                            <span class="status-pill blue">All SKUs</span>
                        </div>
                        <div id="inv-ov-sku-list" class="inv-list"></div>
                    </div>
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-history-line" style="color: #8b5cf6;"></i> Recent Movements</span>
                            <span class="status-pill green">Latest 8</span>
                        </div>
                        <div id="inv-ov-moves" class="inv-list"></div>
                    </div>
                </div>
            </div>

            <!-- Stock Panel -->
            <div class="inv-panel" data-inv-panel="stock">
                <div class="inv-filter-bar">
                    <input type="text" id="inv-stock-search" class="inv-search" placeholder="Search SKU / product / location...">
                    <select id="inv-stock-zone" class="inv-select"></select>
                    <select id="inv-stock-rack" class="inv-select"></select>
                    <select id="inv-stock-category" class="inv-select"></select>
                    <select id="inv-stock-status" class="inv-select"></select>
                    <button class="dt-inspect-btn" id="inv-stock-reset">Reset</button>
                    <span class="inv-count" id="inv-stock-count"></span>
                </div>
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>SKU</th><th>Product</th><th class="num">Available</th><th class="num">Reserved</th>
                                <th>Location</th><th>Zone / Rack</th><th>Status</th><th>3D</th>
                            </tr>
                        </thead>
                        <tbody id="inv-stock-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Movements Panel -->
            <div class="inv-panel" data-inv-panel="movements">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>ID</th><th>Type</th><th>SKU</th><th>Product</th><th class="num">Qty</th>
                                <th>From</th><th>To</th><th>Operator</th><th>Timestamp</th>
                            </tr>
                        </thead>
                        <tbody id="inv-moves-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Batches Panel -->
            <div class="inv-panel" data-inv-panel="batches">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Batch / Lot</th><th>SKU</th><th>Product</th><th>Mfg Date</th><th>Expiry</th>
                                <th class="num">Days Left</th><th class="num">On Hand</th><th class="num">Locations</th><th>Supplier</th>
                            </tr>
                        </thead>
                        <tbody id="inv-batches-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Reorder Panel -->
            <div class="inv-panel" data-inv-panel="reorder">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>SKU</th><th>Product</th><th class="num">On Hand</th><th class="num">Reorder Level</th>
                                <th class="num">Max Level</th><th class="num">Suggested Order</th><th>Preferred Zone</th><th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="inv-reorder-body"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Inbound Center View -->
        <div class="wms-dashboard-container inv-center-container" id="inbound-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-download-2-line" style="color: #2563eb;"></i>
                    Inbound Center
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">WH-APEX-01 · Inbound Operations & Receiving Command</span>
                    <button class="dt-inspect-btn" id="inb-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="inb-tabs">
                <button class="inv-tab inb-tab active" data-inb-tab="overview">Overview</button>
                <button class="inv-tab inb-tab" data-inb-tab="asns">ASN / Expected Shipments</button>
                <button class="inv-tab inb-tab" data-inb-tab="gates">Gate Arrivals</button>
                <button class="inv-tab inb-tab" data-inb-tab="docks">Dock Management</button>
                <button class="inv-tab inb-tab" data-inb-tab="receiving">Receiving Scans</button>
                <button class="inv-tab inb-tab" data-inb-tab="quality">Quality Inspection</button>
                <button class="inv-tab inb-tab" data-inb-tab="putaway">Put-away</button>
                <button class="inv-tab inb-tab" data-inb-tab="grns">GRN Management</button>
                <button class="inv-tab inb-tab" data-inb-tab="exceptions">Exceptions</button>
                <button class="inv-tab inb-tab" data-inb-tab="documents">Inbound Documents</button>
            </div>

            <!-- Overview Panel -->
            <div class="inb-panel active" data-inb-panel="overview">
                <div class="wms-kpi-grid inv-kpi-grid">
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Expected Today</span>
                        <span class="wms-kpi-val" id="inb-ov-expected">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Arrived Vehicles</span>
                        <span class="wms-kpi-val" id="inb-ov-arrived">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Currently Receiving</span>
                        <span class="wms-kpi-val" id="inb-ov-receiving">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Completed Receipts</span>
                        <span class="wms-kpi-val" id="inb-ov-completed">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Delayed Vehicles</span>
                        <span class="wms-kpi-val warn" id="inb-ov-delayed">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Open Exceptions</span>
                        <span class="wms-kpi-val warn" id="inb-ov-exceptions">—</span>
                    </div>
                </div>

                <div class="inv-row-2" style="margin-top:16px;">
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-settings-line" style="color: #2563eb;"></i> Operational State Machine Tracking</span>
                        </div>
                        <div style="padding:16px; font-size:12px;">
                            <div style="font-weight:700; margin-bottom:8px;">Standard Workflow Pipeline:</div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:700; background:#f8fafc; padding:12px; border-radius:6px; border:1px solid #e2e8f0; overflow-x:auto;">
                                <span class="status-pill blue">EXPECTED</span> → 
                                <span class="status-pill purple">ARRIVED</span> → 
                                <span class="status-pill indigo">DOCKED</span> → 
                                <span class="status-pill amber">RECEIVING</span> → 
                                <span class="status-pill orange">INSPECTING</span> → 
                                <span class="status-pill cyan">PUTAWAY</span> → 
                                <span class="status-pill teal">GRN_PENDING</span> → 
                                <span class="status-pill green">COMPLETED</span>
                            </div>
                            <div style="margin-top:12px; line-height:1.6;">
                                <strong>Exception Intercepts:</strong> If a discrepancy (quantity mismatch or damaged goods) occurs, state intercepts into <span class="status-pill red">EXCEPTION</span> until resolved by an administrator, which gracefully returns the flow to its previous valid state.
                            </div>
                        </div>
                    </div>
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-history-line" style="color: #8b5cf6;"></i> Inbound Event Log &amp; Audit Trail</span>
                        </div>
                        <div id="inb-ov-timeline" class="inv-list" style="max-height: 220px; overflow-y: auto;"></div>
                    </div>
                </div>
            </div>

            <!-- ASN / Expected Shipments Panel -->
            <div class="inb-panel" data-inb-panel="asns">
                <div class="inb-panel-toolbar">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Advance Shipping Notices scheduled for WH-APEX-01</span>
                    <button class="dt-inspect-btn" id="inb-new-asn-btn" style="background:#2563eb; color:#fff; border-color:#2563eb;"><i class="ri-add-line"></i> New ASN</button>
                </div>

                <div id="inb-asn-create-wrap" style="display:none; margin-bottom:16px;">
                    <form class="inv-card" id="inb-asn-form" style="padding:18px;">
                        <div style="font-weight:700; margin-bottom:14px;"><i class="ri-file-add-line" style="color:#2563eb;"></i> Register Advance Shipping Notice</div>
                        <div class="inb-form-grid">
                            <div class="inb-field">
                                <label for="inb-asn-supplier">Supplier Name *</label>
                                <input type="text" id="inb-asn-supplier" required placeholder="e.g. Samsung Logistics Distributors">
                            </div>
                            <div class="inb-field">
                                <label for="inb-asn-po">Purchase Order *</label>
                                <input type="text" id="inb-asn-po" required placeholder="e.g. PO-45821">
                            </div>
                            <div class="inb-field">
                                <label for="inb-asn-eta">Expected Arrival *</label>
                                <input type="datetime-local" id="inb-asn-eta" required>
                            </div>
                            <div class="inb-field">
                                <label for="inb-asn-vehicle">Trailer / Vehicle No.</label>
                                <input type="text" id="inb-asn-vehicle" placeholder="Auto-generated if blank">
                            </div>
                            <div class="inb-field">
                                <label for="inb-asn-driver">Driver Name</label>
                                <input type="text" id="inb-asn-driver" placeholder="Unknown Driver">
                            </div>
                        </div>

                        <div style="font-weight:700; margin:16px 0 8px; font-size:12px;">Shipment Line Items *</div>
                        <table class="inv-table">
                            <thead>
                                <tr><th style="width:60%;">SKU *</th><th>Expected Qty *</th><th></th></tr>
                            </thead>
                            <tbody id="inb-asn-items-body"></tbody>
                        </table>
                        <button type="button" class="dt-inspect-btn" id="inb-asn-add-item-btn" style="margin-top:8px;"><i class="ri-add-line"></i> Add Line Item</button>

                        <div style="display:flex; gap:10px; margin-top:16px;">
                            <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:8px 24px;">Create ASN</button>
                            <button type="button" class="dt-inspect-btn" id="inb-asn-cancel-btn">Cancel</button>
                        </div>
                    </form>
                </div>

                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>ASN Number</th><th>Purchase Order</th><th>Supplier</th><th>Expected Arrival</th><th>Trailer / Driver</th><th>Assigned Dock</th><th>Status</th><th>Action</th>
                            </tr>
                        </thead>
                        <tbody id="inb-asn-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Gate Arrivals Panel -->
            <div class="inb-panel" data-inb-panel="gates">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Vehicle Number</th><th>Driver Name</th><th>Check-In Time</th><th>Assigned Dock</th><th>Security Gate</th><th>3D view</th>
                            </tr>
                        </thead>
                        <tbody id="inb-gate-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Dock Management Panel -->
            <div class="inb-panel" data-inb-panel="docks">
                <div class="wms-kpi-grid inv-kpi-grid" id="inb-dock-grid" style="margin-top:8px;"></div>
            </div>

            <!-- Receiving Scans Panel -->
            <div class="inb-panel" data-inb-panel="receiving">
                <div id="inb-rec-form-area"></div>
            </div>

            <!-- Quality Inspection Panel -->
            <div class="inb-panel" data-inb-panel="quality">
                <div id="inb-qc-form-area"></div>
            </div>

            <!-- Put-away Panel -->
            <div class="inb-panel" data-inb-panel="putaway">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>ASN Number</th><th>SKU</th><th>Quantity</th><th>Target Zone</th><th>Rack</th><th>Shelf</th><th>Slot</th><th>Action</th>
                            </tr>
                        </thead>
                        <tbody id="inb-putaway-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- GRN Management Panel -->
            <div class="inb-panel" data-inb-panel="grns">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>GRN Number</th><th>Purchase Order</th><th class="num">Expected</th><th class="num">Received</th><th class="num">Damaged</th><th class="num">Accepted</th><th>Status</th><th>Authorize Finalization</th>
                            </tr>
                        </thead>
                        <tbody id="inb-grn-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Exceptions Panel -->
            <div class="inb-panel" data-inb-panel="exceptions">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Code</th><th>Type</th><th>Description</th><th>Status</th><th>Actions</th>
                            </tr>
                        </thead>
                        <tbody id="inb-exceptions-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Inbound Documents Panel -->
            <div class="inb-panel" data-inb-panel="documents">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Document Type</th><th>Reference ID</th><th>Uploaded Time</th><th>File Attachment</th>
                            </tr>
                        </thead>
                        <tbody id="inb-doc-body"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Outbound Center View -->
        <div class="wms-dashboard-container inv-center-container" id="outbound-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-upload-2-line" style="color: #2563eb;"></i>
                    Outbound Center &amp; Dispatch Command
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">WH-APEX-01 · Order Fulfillment &amp; Wave Management</span>
                    <button class="dt-inspect-btn" id="outb-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="outb-tabs">
                <button class="inv-tab outb-tab active" data-outb-tab="overview">Overview</button>
                <button class="inv-tab outb-tab" data-outb-tab="orders">Outbound Orders</button>
                <button class="inv-tab outb-tab" data-outb-tab="waves">Waves</button>
                <button class="inv-tab outb-tab" data-outb-tab="picking">Picking Tasks</button>
                <button class="inv-tab outb-tab" data-outb-tab="packing">Packing Stations</button>
                <button class="inv-tab outb-tab" data-outb-tab="shipments">Bills of Lading (BOL)</button>
            </div>

            <!-- Overview Panel -->
            <div class="outb-panel active" data-outb-panel="overview">
                <div class="wms-kpi-grid inv-kpi-grid">
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Pending Orders</span>
                        <span class="wms-kpi-val" id="outb-ov-pending">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Picking in Progress</span>
                        <span class="wms-kpi-val" id="outb-ov-picking">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Packed &amp; Staged</span>
                        <span class="wms-kpi-val" id="outb-ov-packed">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Dock Staging</span>
                        <span class="wms-kpi-val" id="outb-ov-staged">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Dispatched Today</span>
                        <span class="wms-kpi-val" id="outb-ov-dispatched">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Active Waves</span>
                        <span class="wms-kpi-val" id="outb-ov-waves">—</span>
                    </div>
                </div>

                <div class="inv-row-2" style="margin-top:16px;">
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-route-line" style="color:#2563eb;"></i> Outbound Pipeline &amp; Life Cycle</span>
                        </div>
                        <div style="padding:16px; font-size:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:700; background:#f8fafc; padding:12px; border-radius:6px; border:1px solid #e2e8f0; overflow-x:auto;">
                                <span class="status-pill blue">PENDING</span> → 
                                <span class="status-pill amber">PICKING</span> → 
                                <span class="status-pill orange">PACKED</span> → 
                                <span class="status-pill cyan">STAGED</span> → 
                                <span class="status-pill green">DISPATCHED</span>
                            </div>
                            <div style="margin-top:12px; line-height:1.6; color:#475569;">
                                Orders are clustered into wave batches, picked via autonomous AGVs, verified and boxed on Conveyor 301/302 packing lines, and loaded onto designated Outbound Docks (B1, B2, B3).
                            </div>
                        </div>
                    </div>
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-truck-line" style="color:#0284c7;"></i> Assigned Outbound Docks</span>
                        </div>
                        <div style="padding:16px; font-size:12px; display:flex; flex-direction:column; gap:8px;">
                            <div class="wms-feed-item">
                                <span><strong>Dock B1</strong> · Swiftline Logistics (TRK-404-APX)</span>
                                <span class="status-pill green">Active Loading</span>
                            </div>
                            <div class="wms-feed-item">
                                <span><strong>Dock B2</strong> · BlueLine Carriers (TRK-405-APX)</span>
                                <span class="status-pill amber">Staging Complete</span>
                            </div>
                            <div class="wms-feed-item">
                                <span><strong>Dock B3</strong> · TransGlobal Freight (TRK-406-APX)</span>
                                <span class="status-pill blue">Trailer Docked</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Orders Panel -->
            <div class="outb-panel" data-outb-panel="orders">
                <div class="inb-panel-toolbar">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Active Customer Outbound Orders</span>
                    <button class="dt-inspect-btn" id="outb-new-order-btn" style="background:#2563eb; color:#fff; border-color:#2563eb;"><i class="ri-add-line"></i> New Outbound Order</button>
                </div>

                <div id="outb-order-create-wrap" style="display:none; margin-bottom:16px;">
                    <form class="inv-card" id="outb-order-form" style="padding:18px;">
                        <div style="font-weight:700; margin-bottom:14px;"><i class="ri-file-add-line" style="color:#2563eb;"></i> Register Outbound Order</div>
                        <div class="inb-form-grid">
                            <div class="inb-field">
                                <label for="outb-ord-customer">Customer / Store Name *</label>
                                <input type="text" id="outb-ord-customer" required placeholder="e.g. BestBuy Retail Hub #42">
                            </div>
                            <div class="inb-field">
                                <label for="outb-ord-city">Destination City *</label>
                                <input type="text" id="outb-ord-city" required placeholder="e.g. Dallas, TX">
                            </div>
                            <div class="inb-field">
                                <label for="outb-ord-carrier">Carrier</label>
                                <select id="outb-ord-carrier">
                                    <option value="TransGlobal Freight">TransGlobal Freight</option>
                                    <option value="BlueLine Carriers">BlueLine Carriers</option>
                                    <option value="Swiftline Logistics">Swiftline Logistics</option>
                                    <option value="DHL Supply Chain">DHL Supply Chain</option>
                                    <option value="FedEx Freight">FedEx Freight</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="outb-ord-priority">Priority</label>
                                <select id="outb-ord-priority">
                                    <option value="Normal">Normal</option>
                                    <option value="Urgent">Urgent</option>
                                    <option value="High">High</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="outb-ord-dock">Dock Door</label>
                                <select id="outb-ord-dock">
                                    <option value="DOCK-B1">Dock B1 (Outbound)</option>
                                    <option value="DOCK-B2">Dock B2 (Outbound)</option>
                                    <option value="DOCK-B3">Dock B3 (Outbound)</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="outb-ord-truck">Trailer Vehicle</label>
                                <select id="outb-ord-truck">
                                    <option value="TRK-404-APX">TRK-404-APX</option>
                                    <option value="TRK-405-APX">TRK-405-APX</option>
                                    <option value="TRK-406-APX">TRK-406-APX</option>
                                    <option value="TRK-407-APX">TRK-407-APX</option>
                                </select>
                            </div>
                        </div>

                        <div style="font-weight:700; margin:16px 0 8px; font-size:12px;">Order Line Items *</div>
                        <table class="inv-table">
                            <thead>
                                <tr><th style="width:45%;">SKU *</th><th style="width:25%;">Qty *</th><th>Source Rack</th><th></th></tr>
                            </thead>
                            <tbody id="outb-order-items-body"></tbody>
                        </table>
                        <button type="button" class="dt-inspect-btn" id="outb-order-add-item-btn" style="margin-top:8px;"><i class="ri-add-line"></i> Add Item Row</button>

                        <div style="display:flex; gap:10px; margin-top:16px;">
                            <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:8px 24px;">Create Order &amp; Release to Wave</button>
                            <button type="button" class="dt-inspect-btn" id="outb-order-cancel-btn">Cancel</button>
                        </div>
                    </form>
                </div>

                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Order Number</th><th>Customer</th><th>Destination</th><th>Carrier</th><th>Priority</th><th>Status</th><th>Workflow</th><th>3D View</th>
                            </tr>
                        </thead>
                        <tbody id="outb-orders-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Waves Panel -->
            <div class="outb-panel" data-outb-panel="waves">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Wave Number</th><th>Strategy</th><th>Priority</th><th class="num">Total Orders</th><th class="num">Total Items</th><th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="outb-waves-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Picking Tasks Panel -->
            <div class="outb-panel" data-outb-panel="picking">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Order</th><th>SKU</th><th class="num">Quantity</th><th>Source Rack</th><th>Assigned AGV</th><th>Status</th><th>Inspect</th>
                            </tr>
                        </thead>
                        <tbody id="outb-picking-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Packing Stations Panel -->
            <div class="outb-panel" data-outb-panel="packing">
                <div class="wms-kpi-grid inv-kpi-grid" id="outb-packing-grid"></div>
            </div>

            <!-- Shipments / BOL Panel -->
            <div class="outb-panel" data-outb-panel="shipments">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>BOL Number</th><th>Order / Customer</th><th>Carrier</th><th>Trailer Plate</th><th>Dock</th><th class="num">Manifest Weight</th><th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="outb-shipments-body"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Logistics Hub View -->
        <div class="wms-dashboard-container inv-center-container" id="logistics-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-truck-line" style="color: #0284c7;"></i>
                    Logistics Command Hub
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Freight Tracking, Fleet Dispatch &amp; Yard Management</span>
                    <button class="dt-inspect-btn" id="log-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="log-tabs">
                <button class="inv-tab log-tab active" data-log-tab="overview">Overview</button>
                <button class="inv-tab log-tab" data-log-tab="shipments">Live Shipments</button>
                <button class="inv-tab log-tab" data-log-tab="carriers">Partner Carriers</button>
                <button class="inv-tab log-tab" data-log-tab="routes">Route Optimization</button>
            </div>

            <!-- Logistics Overview -->
            <div class="log-panel active" data-log-panel="overview">
                <div class="wms-kpi-grid inv-kpi-grid">
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Active Shipments</span>
                        <span class="wms-kpi-val" id="log-ov-active">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">In Transit</span>
                        <span class="wms-kpi-val" id="log-ov-intransit">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Delivered Today</span>
                        <span class="wms-kpi-val" id="log-ov-delivered">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Transit Delays</span>
                        <span class="wms-kpi-val warn" id="log-ov-delayed">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Partner Carriers</span>
                        <span class="wms-kpi-val" id="log-ov-carriers">—</span>
                    </div>
                    <div class="wms-kpi-card">
                        <span class="wms-kpi-label">Average On-Time Rate</span>
                        <span class="wms-kpi-val" id="log-ov-ontime">—</span>
                    </div>
                </div>

                <div class="inv-row-2" style="margin-top:16px;">
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-road-map-line" style="color:#0284c7;"></i> Active Freight Corridors</span>
                        </div>
                        <div style="padding:16px; font-size:12px; display:flex; flex-direction:column; gap:8px;">
                            <div class="wms-feed-item">
                                <span><strong>I-35 North Corridor</strong> (Austin → DFW Hub)</span>
                                <span class="status-pill green">Optimal (3.5 hrs)</span>
                            </div>
                            <div class="wms-feed-item">
                                <span><strong>Hwy 71 East Corridor</strong> (Austin → Houston Port)</span>
                                <span class="status-pill green">Optimal (2.8 hrs)</span>
                            </div>
                            <div class="wms-feed-item">
                                <span><strong>I-10 West Corridor</strong> (Austin → Phoenix DC)</span>
                                <span class="status-pill amber">Congested (15.2 hrs)</span>
                            </div>
                        </div>
                    </div>
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-parking-box-line" style="color:#8b5cf6;"></i> Yard Staging Status</span>
                        </div>
                        <div style="padding:16px; font-size:12px; display:flex; flex-direction:column; gap:8px;">
                            <div class="wms-feed-item">
                                <span>Trailer TRK-401-APX (TransGlobal)</span>
                                <span class="status-pill green">Dock A1 (Inbound)</span>
                            </div>
                            <div class="wms-feed-item">
                                <span>Trailer TRK-404-APX (Swiftline)</span>
                                <span class="status-pill blue">Dock B1 (Outbound)</span>
                            </div>
                            <div class="wms-feed-item">
                                <span>Trailer TRK-407-APX (Maersk)</span>
                                <span class="status-pill purple">Yard Staging Bay 1</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Shipments Panel -->
            <div class="log-panel" data-log-panel="shipments">
                <div class="inb-panel-toolbar">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Live Freight Tracking &amp; Milestones</span>
                    <button class="dt-inspect-btn" id="log-new-shipment-btn" style="background:#0284c7; color:#fff; border-color:#0284c7;"><i class="ri-add-line"></i> Dispatch Shipment</button>
                </div>

                <div id="log-shipment-create-wrap" style="display:none; margin-bottom:16px;">
                    <form class="inv-card" id="log-shipment-form" style="padding:18px;">
                        <div style="font-weight:700; margin-bottom:14px;"><i class="ri-truck-line" style="color:#0284c7;"></i> Dispatch Freight Shipment</div>
                        <div class="inb-form-grid">
                            <div class="inb-field">
                                <label for="log-ship-dest">Destination Hub / City *</label>
                                <input type="text" id="log-ship-dest" required placeholder="e.g. Dallas Regional DC">
                            </div>
                            <div class="inb-field">
                                <label for="log-ship-carrier">Carrier Partner</label>
                                <select id="log-ship-carrier">
                                    <option value="car-01">TransGlobal Freight</option>
                                    <option value="car-02">BlueLine Carriers</option>
                                    <option value="car-03">Swiftline Logistics</option>
                                    <option value="car-04">DHL Supply Chain</option>
                                    <option value="car-05">FedEx Freight</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="log-ship-type">Type</label>
                                <select id="log-ship-type">
                                    <option value="Outbound">Outbound Delivery</option>
                                    <option value="Inbound">Inbound Supply</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="log-ship-driver">Driver Name</label>
                                <input type="text" id="log-ship-driver" placeholder="e.g. David Miller">
                            </div>
                            <div class="inb-field">
                                <label for="log-ship-phone">Driver Phone</label>
                                <input type="text" id="log-ship-phone" placeholder="+1 512-555-0101">
                            </div>
                            <div class="inb-field">
                                <label for="log-ship-cost">Freight Rate ($)</label>
                                <input type="number" id="log-ship-cost" value="650" min="0">
                            </div>
                        </div>

                        <div style="display:flex; gap:10px; margin-top:16px;">
                            <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:8px 24px;">Confirm Dispatch</button>
                            <button type="button" class="dt-inspect-btn" id="log-shipment-cancel-btn">Cancel</button>
                        </div>
                    </form>
                </div>

                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Tracking No.</th><th>Type</th><th>Carrier</th><th>Route</th><th>Driver / Vehicle</th><th>Status</th><th>Current Location</th><th>3D View</th>
                            </tr>
                        </thead>
                        <tbody id="log-shipments-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Carriers Panel -->
            <div class="log-panel" data-log-panel="carriers">
                <div class="wms-kpi-grid inv-kpi-grid" id="log-carriers-grid"></div>
            </div>

            <!-- Routes Panel -->
            <div class="log-panel" data-log-panel="routes">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Route Code</th><th>Corridor</th><th class="num">Distance</th><th class="num">Est. Time</th><th class="num">Active Trucks</th><th>Traffic Status</th>
                            </tr>
                        </thead>
                        <tbody id="log-routes-body"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Fleet Command Center View -->
        <div class="wms-dashboard-container inv-center-container" id="fleet-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-subway-line" style="color: #d97706;"></i>
                    Fleet &amp; Automation Command Center
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">AGVs, Forklifts, Yard Trucks &amp; Workforce Telemetry</span>
                    <button class="dt-inspect-btn" id="flt-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="flt-tabs">
                <button class="inv-tab flt-tab active" data-flt-tab="vehicles">Fleet Vehicles &amp; AGVs</button>
                <button class="inv-tab flt-tab" data-flt-tab="tasks">Active Missions</button>
                <button class="inv-tab flt-tab" data-flt-tab="workers">Workforce Directory</button>
            </div>

            <!-- Fleet Overview Cards -->
            <div class="wms-kpi-grid inv-kpi-grid" style="padding: 16px 20px 0 20px;">
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Total Fleet Units</span>
                    <span class="wms-kpi-val" id="flt-ov-total">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Active AGVs</span>
                    <span class="wms-kpi-val" id="flt-ov-agvs">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Active Fleet Trucks</span>
                    <span class="wms-kpi-val" id="flt-ov-trucks">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Average Battery</span>
                    <span class="wms-kpi-val" id="flt-ov-battery">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Floor Operators</span>
                    <span class="wms-kpi-val" id="flt-ov-workers">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Active Tasks</span>
                    <span class="wms-kpi-val" id="flt-ov-tasks">—</span>
                </div>
            </div>

            <!-- Vehicles Panel -->
            <div class="flt-panel active" data-flt-panel="vehicles" style="padding:16px 20px;">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Vehicle Code</th><th>Type</th><th>Status</th><th style="width:200px;">Battery / Charge</th><th class="num">Speed</th><th class="num">Payload Capacity</th><th>3D Inspect</th>
                            </tr>
                        </thead>
                        <tbody id="flt-vehicles-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Tasks Panel -->
            <div class="flt-panel" data-flt-panel="tasks" style="padding:16px 20px;">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Task ID</th><th>Operation</th><th>Priority</th><th>Assigned Unit</th><th>Status</th><th>Coordinates</th>
                            </tr>
                        </thead>
                        <tbody id="flt-tasks-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Workforce Panel -->
            <div class="flt-panel" data-flt-panel="workers" style="padding:16px 20px;">
                <div class="wms-kpi-grid inv-kpi-grid" id="flt-workers-grid"></div>
            </div>
        </div>

        <!-- Supplier Relationship Center View -->
        <div class="wms-dashboard-container inv-center-container" id="suppliers-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-user-shared-line" style="color: #059669;"></i>
                    Supplier Relationship Command
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Vendor Directory, Performance Scorecards &amp; Purchase Orders</span>
                    <button class="dt-inspect-btn" id="sup-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="sup-tabs">
                <button class="inv-tab sup-tab active" data-sup-tab="directory">Supplier Directory</button>
                <button class="inv-tab sup-tab" data-sup-tab="pos">Purchase Orders</button>
            </div>

            <!-- Overview KPIs -->
            <div class="wms-kpi-grid inv-kpi-grid" style="padding:16px 20px 0 20px;">
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Total Suppliers</span>
                    <span class="wms-kpi-val" id="sup-ov-total">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Active Approved</span>
                    <span class="wms-kpi-val" id="sup-ov-active">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Open Purchase Orders</span>
                    <span class="wms-kpi-val" id="sup-ov-openpos">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Committed PO Value</span>
                    <span class="wms-kpi-val" id="sup-ov-povalue">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">On-Time Delivery</span>
                    <span class="wms-kpi-val" id="sup-ov-otd">—</span>
                </div>
                <div class="wms-kpi-card">
                    <span class="wms-kpi-label">Quality Pass Rate</span>
                    <span class="wms-kpi-val" id="sup-ov-quality">—</span>
                </div>
            </div>

            <!-- Directory Panel -->
            <div class="sup-panel active" data-sup-panel="directory" style="padding:16px 20px;">
                <div class="inb-panel-toolbar">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Approved Vendor Partnerships</span>
                    <button class="dt-inspect-btn" id="sup-new-btn" style="background:#059669; color:#fff; border-color:#059669;"><i class="ri-add-line"></i> Register Supplier</button>
                </div>

                <div id="sup-create-wrap" style="display:none; margin-bottom:16px;">
                    <form class="inv-card" id="sup-form" style="padding:18px;">
                        <div style="font-weight:700; margin-bottom:14px;"><i class="ri-user-add-line" style="color:#059669;"></i> Onboard New Supplier</div>
                        <div class="inb-form-grid">
                            <div class="inb-field">
                                <label for="sup-input-name">Company Name *</label>
                                <input type="text" id="sup-input-name" required placeholder="e.g. Apex Industrial Solutions">
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-cat">Product Category</label>
                                <select id="sup-input-cat">
                                    <option value="Electronics">Electronics</option>
                                    <option value="Cold-Chain Pharma">Cold-Chain Pharma</option>
                                    <option value="Chemicals">Chemicals</option>
                                    <option value="General Goods">General Goods</option>
                                </select>
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-contact">Contact Person</label>
                                <input type="text" id="sup-input-contact" placeholder="e.g. Jessica Morales">
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-email">Email</label>
                                <input type="email" id="sup-input-email" placeholder="orders@supplier.com">
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-phone">Phone</label>
                                <input type="text" id="sup-input-phone" placeholder="+1 800-555-0199">
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-city">City, State</label>
                                <input type="text" id="sup-input-city" placeholder="Dallas, TX">
                            </div>
                            <div class="inb-field">
                                <label for="sup-input-lead">Standard Lead Time (Days)</label>
                                <input type="number" id="sup-input-lead" value="3" min="1">
                            </div>
                        </div>

                        <div style="display:flex; gap:10px; margin-top:16px;">
                            <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:8px 24px;">Register Supplier</button>
                            <button type="button" class="dt-inspect-btn" id="sup-cancel-btn">Cancel</button>
                        </div>
                    </form>
                </div>

                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>Supplier Name</th><th>Category</th><th>Contact</th><th>Location</th><th class="num">On-Time %</th><th class="num">Quality Pass %</th><th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="sup-directory-body"></tbody>
                    </table>
                </div>
            </div>

            <!-- Purchase Orders Panel -->
            <div class="sup-panel" data-sup-panel="pos" style="padding:16px 20px;">
                <div class="inv-table-wrap">
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>PO Number</th><th>Supplier</th><th>Issue Date</th><th>Expected Delivery</th><th class="num">Amount</th><th>Terms</th><th>Status</th>
                            </tr>
                        </thead>
                        <tbody id="sup-pos-body"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Analytics & AI Intelligence View -->
        <div class="wms-dashboard-container inv-center-container" id="analytics-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-bar-chart-2-line" style="color: #7c3aed;"></i>
                    Facility Analytics &amp; AI Intelligence
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Throughput, Space Heatmaps, Labor Productivity &amp; Anomaly Detection</span>
                    <button class="dt-inspect-btn" id="anl-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <div class="inv-tabs" id="anl-tabs">
                <button class="inv-tab anl-tab active" data-anl-tab="kpis">Intelligence KPIs</button>
            </div>

            <div class="anl-panel active" data-anl-panel="kpis" style="padding:16px 20px;">
                <div class="wms-kpi-grid inv-kpi-grid" id="anl-kpi-grid"></div>

                <div class="inv-row-2" style="margin-top:16px;">
                    <!-- ABC Classification -->
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-pie-chart-2-line" style="color:#7c3aed;"></i> ABC Inventory Velocity Distribution</span>
                        </div>
                        <div id="anl-abc-list" style="padding:12px; display:flex; flex-direction:column; gap:8px;"></div>
                    </div>

                    <!-- Hourly Throughput -->
                    <div class="inv-card">
                        <div class="wms-dash-card-title">
                            <span><i class="ri-pulse-line" style="color:#0284c7;"></i> Hourly Inbound vs Outbound Cadence</span>
                        </div>
                        <div id="anl-throughput-list" style="padding:12px; display:flex; flex-direction:column; gap:8px;"></div>
                    </div>
                </div>

                <!-- AI Anomalies -->
                <div class="inv-card" style="margin-top:16px;">
                    <div class="wms-dash-card-title">
                        <span><i class="ri-radar-line" style="color:#ea580c;"></i> Real-Time AI Operational Anomaly Detection</span>
                        <span class="status-pill green">Active Monitor</span>
                    </div>
                    <div id="anl-anomaly-list" style="padding:12px; display:flex; flex-direction:column; gap:8px;"></div>
                </div>
            </div>
        </div>

        <!-- Settings Center View -->
        <div class="wms-dashboard-container inv-center-container" id="settings-center-view">
            <div class="wms-dash-header">
                <div class="wms-dash-title">
                    <i class="ri-settings-4-line" style="color: #475569;"></i>
                    System Settings &amp; Configuration
                </div>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span style="font-size: 13px; font-weight: 600; color: #64748b;">Warehouse Profile, 3D Render Engine &amp; IoT Polling Rules</span>
                    <button class="dt-inspect-btn" id="set-close-btn"><i class="ri-close-line"></i> Close</button>
                </div>
            </div>

            <form id="set-form" style="padding:20px; max-width:800px;">
                <div class="inv-card" style="padding:18px; margin-bottom:16px;">
                    <div style="font-weight:700; margin-bottom:12px; color:#1e293b;"><i class="ri-building-line" style="color:#2563eb;"></i> Facility Information</div>
                    <div class="inb-form-grid">
                        <div class="inb-field">
                            <label for="set-fac-name">Facility Name</label>
                            <input type="text" id="set-fac-name" value="OmniStock Apex Distribution Center">
                        </div>
                        <div class="inb-field">
                            <label for="set-fac-code">Facility Code</label>
                            <input type="text" id="set-fac-code" value="WH-APEX-01">
                        </div>
                        <div class="inb-field">
                            <label for="set-fac-tz">Timezone</label>
                            <input type="text" id="set-fac-tz" value="America/Chicago">
                        </div>
                    </div>
                </div>

                <div class="inv-card" style="padding:18px; margin-bottom:16px;">
                    <div style="font-weight:700; margin-bottom:12px; color:#1e293b;"><i class="ri-stack-line" style="color:#0284c7;"></i> 3D Digital Twin Graphics</div>
                    <div class="inb-form-grid">
                        <div class="inb-field">
                            <label for="set-twin-quality">Renderer Profile</label>
                            <select id="set-twin-quality">
                                <option value="Ultra (Antialias + Shadows)">Ultra (Antialias + Dynamic Shadows)</option>
                                <option value="High (Anti-Aliasing)" selected>High (Anti-Aliasing)</option>
                                <option value="Performance (Fast)">Performance (Fast)</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="inv-card" style="padding:18px; margin-bottom:16px;">
                    <div style="font-weight:700; margin-bottom:12px; color:#1e293b;"><i class="ri-broadcast-line" style="color:#059669;"></i> Telemetry &amp; Alerts</div>
                    <div class="inb-form-grid">
                        <div class="inb-field">
                            <label for="set-iot-poll">IoT Polling Interval (Seconds)</label>
                            <input type="number" id="set-iot-poll" value="4" min="1" max="60">
                        </div>
                        <div class="inb-field">
                            <label for="set-cold-thresh">Cold Storage Alert Threshold (°C)</label>
                            <input type="number" id="set-cold-thresh" value="8.0" step="0.5">
                        </div>
                    </div>
                </div>

                <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:10px 28px;"><i class="ri-save-line"></i> Save Settings</button>
            </form>
        </div>

        <!-- Right Object Properties Drawer -->

        <!-- Right Object Properties Drawer -->
        <aside class="dt-properties-drawer collapsed" id="object-properties-drawer">
            <!-- 1-Line Mobile/Compact Summary Strip (Tap to expand full info) -->
            <div class="dt-drawer-minibar" id="drawer-minibar" title="Tap to view full object information">
                <div class="dt-minibar-content" id="drawer-minibar-content">
                    <i class="ri-archive-line dt-minibar-icon" id="drawer-minibar-icon"></i>
                    <span class="dt-minibar-text" id="drawer-minibar-text">Rack R-101 • 3 Tiers • 2,400 Units</span>
                </div>
                <div class="dt-minibar-actions">
                    <span class="dt-minibar-badge"><i class="ri-arrow-up-s-line"></i> Full Info</span>
                    <button type="button" class="dt-minibar-close" id="close-minibar-btn" title="Close Panel"><i class="ri-close-line"></i></button>
                </div>
            </div>

            <!-- Full Expanded Drawer Header -->
            <div class="dt-drawer-header">
                <span class="dt-drawer-title">Object Properties</span>
                <div class="dt-drawer-header-actions">
                    <button type="button" class="dt-drawer-minimize" id="minimize-properties-btn" title="Minimize to 1-line bar"><i class="ri-arrow-down-s-line"></i></button>
                    <button type="button" class="dt-drawer-close" id="close-properties-btn" title="Close"><i class="ri-close-line"></i></button>
                </div>
            </div>
            <div class="dt-drawer-body">
                <div class="dt-prop-group">
                    <label class="dt-prop-label">OBJECT NAME</label>
                    <div class="dt-prop-value-box" id="prop-object-name">Rack R-101 (Zone A)</div>
                </div>

                <div class="dt-prop-group">
                    <label class="dt-prop-label">ZONE</label>
                    <div class="dt-prop-value-box" id="prop-zone">High-Bay Storage A</div>
                </div>

                <div class="dt-prop-group">
                    <label class="dt-prop-label">CAPACITY</label>
                    <div class="dt-prop-value-box" id="prop-capacity">2,400 Units</div>
                </div>

                <div class="dt-prop-group">
                    <label class="dt-prop-label">STATUS</label>
                    <div>
                        <span class="status-pill green" id="prop-status">Operational</span>
                    </div>
                </div>

                <div class="dt-prop-group">
                    <label class="dt-prop-label">LOCATION</label>
                    <div class="dt-prop-value-box" id="prop-location">Aisle A / Bay 1 / Tier 1-3</div>
                </div>
            </div>
        </aside>

        <!-- Floating Camera Controls Widget (Bottom Right) -->
        <div class="dt-camera-widget" id="camera-controls-widget">
            <button class="dt-cam-btn dt-prod-card-toggle-btn active" id="floating-toggle-prod-cards-btn" title="Toggle 3D Product Cards Overlay (ON/OFF)"><i class="ri-box-3-line"></i></button>
            <button class="dt-cam-btn" id="zoom-in-btn" title="Zoom In (+)"><i class="ri-add-line"></i></button>
            <button class="dt-cam-btn" id="zoom-out-btn" title="Zoom Out (-)"><i class="ri-subtract-line"></i></button>
            <button class="dt-cam-btn" id="zoom-aerial-btn" title="Wide Aerial Overview / Full Facility Zoom Out"><i class="ri-fullscreen-line"></i></button>
            <button class="dt-cam-btn" id="zoom-topdown-btn" title="Top-Down Plan Blueprint View"><i class="ri-compass-3-line"></i></button>
            <button class="dt-cam-btn" id="reset-cam-btn" title="Reset Camera (Fit Facility)"><i class="ri-home-4-line"></i></button>
        </div>
    </main>
</div>

<!-- Facility Overview Intelligence Summary Modal -->
<div class="dt-overview-modal-backdrop" id="facility-overview-modal-backdrop">
    <div class="dt-overview-modal" id="facility-overview-modal">
        <div class="dt-modal-header">
            <span class="dt-modal-title">
                <i class="ri-building-4-line" style="color: #3b82f6;"></i>
                Warehouse Digital Twin — Facility Overview & Telemetry
            </span>
            <button class="dt-modal-close" id="close-modal-btn"><i class="ri-close-line"></i></button>
        </div>
        <div class="dt-modal-body">
            <!-- 1. Storage Racks & Shelves -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-stack-line" style="color: #ea580c;"></i> Industrial Storage Racks & Shelves</span>
                    <span class="status-pill green">12 Bays</span>
                </div>
                <div class="dt-card-desc">
                    12 heavy-duty structural steel rack bays across 4 double-sided aisles (Zone A, Zone B, Cold Storage, Bulk Storage). Features lattice cross-bracing, wire deck grates, and multi-tier storage bays.
                </div>
                <div class="dt-card-metrics">
                    <span>Total Capacity: 28,300 units</span>
                    <span>Occupancy: 50%</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-racks-btn"><i class="ri-focus-3-line"></i> Inspect Racks in 3D</button>
            </div>

            <!-- 2. Cartons & Wooden Pallets -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-box-3-line" style="color: #b45309;"></i> Cardboard Cartons & Wooden Pallets</span>
                    <span class="status-pill blue">72 Pallets</span>
                </div>
                <div class="dt-card-desc">
                    72 multi-slat wooden pallets loaded with 288 kraft brown cardboard cartons with top tape seams and labels. Features natural density variation (full, 50%, empty bays).
                </div>
                <div class="dt-card-metrics">
                    <span>Carton Count: 288 boxes</span>
                    <span>Density: Variable</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-inventory-btn"><i class="ri-focus-3-line"></i> Inspect Inventory in 3D</button>
            </div>

            <!-- 3. Delivery Trucks & Loading Bays -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-truck-line" style="color: #0284c7;"></i> Delivery Truck Fleet & Dock Bays</span>
                    <span class="status-pill green">7 Fleet Trucks</span>
                </div>
                <div class="dt-card-desc">
                    7 delivery trucks (TransGlobal Freight, BlueLine Carriers, Swiftline Logistics, DHL Supply Chain, Maersk Distribution, FedEx Freight, YellowRoad Lines); 6 backed into dock bays (A1-A3 inbound, B1-B3 outbound), 1 in yard staging.
                </div>
                <div class="dt-card-metrics">
                    <span>Dock Bays: 6 Active</span>
                    <span>Staging Bays: 1 Active</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-trucks-btn"><i class="ri-focus-3-line"></i> Inspect Trucks in 3D</button>
            </div>

            <!-- 4. AGV Forklifts -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-robot-line" style="color: #d97706;"></i> Industrial AGV Forklifts</span>
                    <span class="status-pill green">3 Active AGVs</span>
                </div>
                <div class="dt-card-desc">
                    3 industrial yellow AGV forklifts equipped with black mast channels, hydraulic cylinders, steel forks, 4 treaded wheels, operator seats, cage frames, and roof amber beacon lights.
                </div>
                <div class="dt-card-metrics">
                    <span>AGV-01: 88%</span>
                    <span>AGV-02: 94%</span>
                    <span>AGV-03: 91%</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-agvs-btn"><i class="ri-focus-3-line"></i> Inspect AGVs in 3D</button>
            </div>

            <!-- 5. Roller Conveyors & Packing Stations -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-pulse-line" style="color: #059669;"></i> Roller Conveyors & Packing Benches</span>
                    <span class="status-pill blue">2 Conveyors</span>
                </div>
                <div class="dt-card-desc">
                    2 active motor-driven roller conveyor lines (Conveyor 301 & 302), wooden packing benches, moving cartons, and floor staging pallets.
                </div>
                <div class="dt-card-metrics">
                    <span>Throughput: 120 cartons/hr</span>
                    <span>Status: Operational</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-conveyors-btn"><i class="ri-focus-3-line"></i> Inspect Conveyors in 3D</button>
            </div>

            <!-- 6. Workforce & Logistics Yard -->
            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-building-2-line" style="color: #475569;"></i> Logistics Yard & Facility Site</span>
                    <span class="status-pill green">Active Yard</span>
                </div>
                <div class="dt-card-desc">
                    Dark paved asphalt vehicle yard (120m x 100m), concrete dock apron, top-left employee car parking lot with cars, 3D tree line, high-mast LED floodlight towers, and security gate house.
                </div>
                <div class="dt-card-metrics">
                    <span>Personnel: 3 Workers</span>
                    <span>Footprint: 1,064 m²</span>
                </div>
                <button class="dt-inspect-btn" id="inspect-yard-btn"><i class="ri-focus-3-line"></i> Inspect Yard in 3D</button>
            </div>
        </div>
    </div>
</div>

<!-- Help & Documentation Center Modal -->
<div class="dt-overview-modal-backdrop" id="help-modal-backdrop">
    <div class="dt-overview-modal" id="help-modal" style="max-width: 860px;">
        <div class="dt-modal-header">
            <span class="dt-modal-title">
                <i class="ri-question-line" style="color: #2563eb;"></i>
                OmniStock Digital Twin — Documentation &amp; User Guide
            </span>
            <button class="dt-modal-close" id="help-close-btn"><i class="ri-close-line"></i></button>
        </div>
        <div class="dt-modal-body" style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
            <div class="dt-overview-card" style="grid-column: 1 / -1;">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-compass-3-line" style="color:#2563eb;"></i> 3D Digital Twin Navigation Controls</span>
                    <span class="status-pill blue">Interactive WebGL</span>
                </div>
                <div class="dt-card-desc" style="line-height:1.8;">
                    • <strong>Left Click + Drag:</strong> Orbit &amp; Rotate warehouse 3D scene around focal point.<br>
                    • <strong>Right Click + Drag:</strong> Pan camera translation across facility yard and aisles.<br>
                    • <strong>Scroll Wheel:</strong> Zoom In / Zoom Out dynamically.<br>
                    • <strong>Click on Any Object (Rack / AGV / Dock / Pallet):</strong> Selects object, highlights mesh in amber, and opens real-time properties drawer.
                </div>
            </div>

            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-keyboard-line" style="color:#7c3aed;"></i> Hotkeys &amp; Shortcuts</span>
                </div>
                <div class="dt-card-desc" style="line-height:1.8; font-size:12px;">
                    • <kbd style="background:#f1f5f9; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">1</kbd> - Zoom to Rack Level<br>
                    • <kbd style="background:#f1f5f9; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">2</kbd> - Zoom to Indoor Warehouse<br>
                    • <kbd style="background:#f1f5f9; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">3</kbd> - Zoom to Facility Overview<br>
                    • <kbd style="background:#f1f5f9; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">4</kbd> - Zoom to Site &amp; Yard View<br>
                    • <kbd style="background:#f1f5f9; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">Esc</kbd> - Clear selection / Close drawer
                </div>
            </div>

            <div class="dt-overview-card">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-terminal-box-line" style="color:#059669;"></i> RESTful API &amp; IoT Sync</span>
                </div>
                <div class="dt-card-desc" style="line-height:1.8; font-size:12px;">
                    • <strong>Base URL:</strong> <code>/api/v1/</code><br>
                    • <strong>Twin State:</strong> <code>GET /api/v1/twin/state</code><br>
                    • <strong>Telemetry Poll:</strong> Automatically syncs sensor, vehicle, and rack occupancy every 4s.<br>
                    • <strong>Inbound &amp; Outbound:</strong> Full CRUD endpoints with lifecycle state machines.
                </div>
            </div>

            <div class="dt-overview-card" style="grid-column: 1 / -1;">
                <div class="dt-card-header">
                    <span class="dt-card-title"><i class="ri-customer-service-2-line" style="color:#d97706;"></i> Submit Technical Support Request</span>
                </div>
                <form id="help-support-form" style="display:flex; gap:10px; margin-top:8px;">
                    <input type="text" placeholder="Describe issue or request assistance..." required style="flex:1; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">
                    <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width:auto; padding:8px 20px;">Submit Ticket</button>
                </form>
            </div>
        </div>
    </div>
</div>

<!-- Logout Confirmation Modal -->
<div class="dt-overview-modal-backdrop" id="logout-modal-backdrop">
    <div class="dt-overview-modal" id="logout-modal" style="max-width: 460px; text-align:center;">
        <div class="dt-modal-header" style="justify-content:center;">
            <span class="dt-modal-title" style="color:#dc2626;">
                <i class="ri-logout-box-r-line"></i> Confirm Logout
            </span>
        </div>
        <div class="dt-modal-body" style="padding: 20px;">
            <p style="font-size:14px; color:#475569; margin-bottom: 20px;">
                Are you sure you want to log out of <strong>OmniStock Digital Twin</strong>? All active live telemetry sessions and unsaved configurations will be closed.
            </p>
            <div style="display:flex; justify-content:center; gap:12px;">
                <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="logout-confirm-btn" style="background:#dc2626; border-color:#dc2626; width:auto; padding:10px 24px;">Logout</button>
                <button class="dt-inspect-btn" id="logout-cancel-btn" style="padding:10px 20px;">Cancel</button>
            </div>
        </div>
    </div>
</div>

<!-- Toast Notifications (window.UIToast) -->
<script src="assets/js/core/UIToast.js?v=<?php echo $cacheVersion; ?>"></script>

<!-- ES Module Application Initializer -->
<script type="module">
    import { ThreeManager } from './assets/js/3d/core/ThreeManager.js?v=<?php echo $cacheVersion; ?>';
    import { WarehouseScene } from './assets/js/3d/scene/WarehouseScene.js?v=<?php echo $cacheVersion; ?>';
    import { CameraController } from './assets/js/3d/camera/CameraController.js?v=<?php echo $cacheVersion; ?>';
    import { SelectionManager } from './assets/js/3d/interactions/SelectionManager.js?v=<?php echo $cacheVersion; ?>';
    import { PropertiesDrawer } from './assets/js/ui/PropertiesDrawer.js?v=<?php echo $cacheVersion; ?>';
    import { SearchManager } from './assets/js/ui/SearchManager.js?v=<?php echo $cacheVersion; ?>';
    import { SidebarManager } from './assets/js/ui/SidebarManager.js?v=<?php echo $cacheVersion; ?>';
    import { OverviewModalManager } from './assets/js/ui/OverviewModalManager.js?v=<?php echo $cacheVersion; ?>';
    import { DashboardViewManager } from './assets/js/ui/DashboardViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { InventoryViewManager } from './assets/js/ui/InventoryViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { WarehouseViewManager } from './assets/js/ui/WarehouseViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { HeatmapHighlightManager } from './assets/js/3d/effects/HeatmapHighlightManager.js?v=<?php echo $cacheVersion; ?>';
    import { ApiService } from './assets/js/services/ApiService.js?v=<?php echo $cacheVersion; ?>';
    import { TwinStateClient } from './assets/js/twin/TwinStateClient.js?v=<?php echo $cacheVersion; ?>';
    import { InboundViewManager } from './assets/js/ui/InboundViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { OutboundViewManager } from './assets/js/ui/OutboundViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { LogisticsViewManager } from './assets/js/ui/LogisticsViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { FleetViewManager } from './assets/js/ui/FleetViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { SuppliersViewManager } from './assets/js/ui/SuppliersViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { AnalyticsViewManager } from './assets/js/ui/AnalyticsViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { SettingsViewManager } from './assets/js/ui/SettingsViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { HelpViewManager } from './assets/js/ui/HelpViewManager.js?v=<?php echo $cacheVersion; ?>';
    import { LogoutModalManager } from './assets/js/ui/LogoutModalManager.js?v=<?php echo $cacheVersion; ?>';
    import { WarehouseSwitcherManager } from './assets/js/ui/WarehouseSwitcherManager.js?v=<?php echo $cacheVersion; ?>';

    function initApp() {
        try {
            if (typeof THREE === 'undefined') {
                throw new Error("Three.js engine failed to load. Please check network connection or local vendor files.");
            }

            const viewport = document.getElementById('digital-twin-viewport');
            const canvas = document.getElementById('digital-twin-canvas');
            if (!viewport || !canvas) return;

            const threeManager = new ThreeManager(viewport, canvas);
            const scene = threeManager.getScene();
            
            const getViewportSize = () => {
                const rect = viewport.getBoundingClientRect();
                const isMobile = window.innerWidth <= 768;
                const w = rect.width > 50 ? rect.width : (isMobile ? window.innerWidth : window.innerWidth - 64);
                const h = rect.height > 50 ? rect.height : (isMobile ? (window.innerHeight - 106) : window.innerHeight - 56);
                return { w: Math.max(100, Math.floor(w)), h: Math.max(100, Math.floor(h)) };
            };

            const initSize = getViewportSize();
            const camera = new THREE.PerspectiveCamera(32, initSize.w / initSize.h, 0.1, 1000);
            camera.position.set(14, 11, 15);

            const updateCameraAspect = () => {
                const size = getViewportSize();
                camera.aspect = size.w / size.h;
                camera.updateProjectionMatrix();
            };
            window.addEventListener('resize', updateCameraAspect);
            window.addEventListener('orientationchange', () => setTimeout(updateCameraAspect, 150));

            const cameraController = new CameraController(camera, threeManager.getRenderer().domElement);
            cameraController.focusOn({ x: -1, y: 1.2, z: 1 }, 13);

            // Bind Floating Camera Widget Controls
            document.getElementById('zoom-in-btn')?.addEventListener('click', () => cameraController.zoomIn(5.0));
            document.getElementById('zoom-out-btn')?.addEventListener('click', () => cameraController.zoomOut(5.0));
            document.getElementById('zoom-aerial-btn')?.addEventListener('click', () => {
                cameraController.zoomAerial();
                if (window.UIToast) window.UIToast.showInfo('Aerial Bird\'s Eye View (Wide Facility Overview)');
            });
            document.getElementById('zoom-topdown-btn')?.addEventListener('click', () => {
                cameraController.zoomTopDown();
                if (window.UIToast) window.UIToast.showInfo('Top-Down Blueprint Plan View');
            });
            document.getElementById('reset-cam-btn')?.addEventListener('click', () => {
                cameraController.reset();
                if (window.UIToast) window.UIToast.showInfo('Camera Reset to Fit Entire Facility');
            });

            const warehouseScene = new WarehouseScene(scene);
            cameraController.adaptToWarehouseDimensions(warehouseScene.getWarehouseDimensions());
            const propertiesDrawer = new PropertiesDrawer('object-properties-drawer');
            const selectionManager = new SelectionManager(camera, scene, viewport, propertiesDrawer, cameraController, warehouseScene);

            // Start 3D Render Loop immediately on frame 1
            let lastTime = performance.now();
            let firstFrameRendered = false;
            function animate() {
                requestAnimationFrame(animate);
                const now = performance.now();
                const delta = Math.min((now - lastTime) / 1000, 0.1);
                lastTime = now;

                if (cameraController && typeof cameraController.update === 'function') {
                    cameraController.update();
                }
                if (selectionManager && typeof selectionManager.updateToolbarPosition === 'function') {
                    selectionManager.updateToolbarPosition();
                }
                if (warehouseScene && typeof warehouseScene.update === 'function') {
                    warehouseScene.update(delta);
                }
                threeManager.getRenderer().render(scene, camera);

                if (!firstFrameRendered) {
                    firstFrameRendered = true;
                    document.getElementById('viewport-loader')?.classList.add('loaded');
                }
            }
            animate();
            threeManager.getRenderer().render(scene, camera);
            document.getElementById('viewport-loader')?.classList.add('loaded');

            // Initialize UI View Managers safely
            try {
                const searchManager = new SearchManager('global-search-input', warehouseScene, cameraController, selectionManager);
                const sidebarManager = new SidebarManager('dt-sliding-sidebar', 'sidebar-toggle-btn', cameraController, warehouseScene, selectionManager);
                const overviewModalManager = new OverviewModalManager('facility-overview-btn', 'facility-overview-modal-backdrop', cameraController);
                const heatmapManager = new HeatmapHighlightManager(scene);
                const dashboardViewManager = new DashboardViewManager('wms-dashboard-view', cameraController, heatmapManager, warehouseScene);
                const inventoryViewManager = new InventoryViewManager('inventory-center-view', cameraController, warehouseScene, selectionManager);
                const warehouseViewManager = new WarehouseViewManager('warehouse-center-view', cameraController, warehouseScene, selectionManager);
                const inboundViewManager = new InboundViewManager('inbound-center-view', cameraController, warehouseScene, selectionManager);
                const outboundViewManager = new OutboundViewManager('outbound-center-view', cameraController, warehouseScene, selectionManager);
                const logisticsViewManager = new LogisticsViewManager('logistics-center-view', cameraController, warehouseScene);
                const fleetViewManager = new FleetViewManager('fleet-center-view', cameraController, warehouseScene);
                const suppliersViewManager = new SuppliersViewManager('suppliers-center-view');
                const analyticsViewManager = new AnalyticsViewManager('analytics-center-view');
                const settingsViewManager = new SettingsViewManager('settings-center-view');
                const helpViewManager = new HelpViewManager('help-modal-backdrop', 'rail-help-btn');
                const logoutModalManager = new LogoutModalManager('logout-modal-backdrop', 'rail-logout-btn');
                const warehouseSwitcher = new WarehouseSwitcherManager('warehouse-switcher-btn', 'warehouse-switcher-dropdown', cameraController, warehouseScene);

                // Backend Connection & Digital Twin Live Synchronization
                const apiService = new ApiService('api.php/v1');
                const twinClient = new TwinStateClient('api.php/v1/twin/state');

                twinClient.getEventBus().on('stateUpdated', (stateData) => {
                    console.log('[Backend Connected] Live Digital Twin state update received from backend:', stateData);
                });

                twinClient.startPolling(4000);
            } catch (uiErr) {
                console.warn('[Digital Twin View Managers Init]:', uiErr);
            }

            // Default selection matching active warehouse initial rack
            setTimeout(() => {
                try {
                    const allObjs = (warehouseScene && typeof warehouseScene.getAllObjects === 'function') ? warehouseScene.getAllObjects() : [];
                    const firstRack = allObjs.find(o => o && o.constructor && o.constructor.name === 'RackObject') || warehouseScene?.getObjectById('101') || warehouseScene?.getObjectById('rack_101');
                    if (firstRack && selectionManager) {
                        selectionManager.selectObject(firstRack);
                    }
                } catch (selErr) {
                    console.warn('[Initial Rack Selection]:', selErr);
                }
            }, 500);
        } catch (err) {
            console.error('[Digital Twin Critical Initialization Error]:', err);
            const loader = document.getElementById('viewport-loader');
            if (loader) loader.style.display = 'none';
            const errDiv = document.getElementById('runtime-error-toast');
            if (errDiv) {
                errDiv.style.display = 'block';
                errDiv.style.whiteSpace = 'pre-wrap';
                errDiv.style.textAlign = 'left';
                errDiv.style.maxHeight = '280px';
                errDiv.style.overflow = 'auto';
                errDiv.innerHTML = `<strong>Initialization Error:</strong> ${err.message || err}<br><pre style="font-size:10px;margin-top:6px;background:rgba(0,0,0,0.3);padding:8px;border-radius:4px;white-space:pre-wrap;word-break:break-all;">${err.stack || 'No stack trace available'}</pre>`;
            }
        }
    }

    let isAppInitialized = false;
    function safeInit() {
        if (isAppInitialized) return;
        isAppInitialized = true;
        initApp();
    }

    // Execute immediately as module script is placed at bottom of document
    if (document.getElementById('digital-twin-viewport')) {
        safeInit();
    } else {
        document.addEventListener('DOMContentLoaded', safeInit);
        window.addEventListener('load', safeInit);
    }
</script>

</body>
</html>
