<?php
// config/db.php

// 1. Check for standard cloud connection string (e.g. Railway, Render, PlanetScale, TiDB, Aiven)
$dbUrl = getenv('DATABASE_URL') ?: getenv('MYSQL_URL') ?: getenv('JAWSDB_URL') ?: getenv('CLEARDB_DATABASE_URL');

if ($dbUrl) {
    $parsedUrl = parse_url($dbUrl);
    $host = $parsedUrl['host'] ?? 'localhost';
    $port = $parsedUrl['port'] ?? 3306;
    $user = $parsedUrl['user'] ?? 'root';
    $pass = $parsedUrl['pass'] ?? '';
    $db   = ltrim($parsedUrl['path'] ?? '/omnistock_twin', '/');
} else {
    $host = getenv('DB_HOST') ?: 'localhost';
    $port = getenv('DB_PORT') ?: 3306;
    $db   = getenv('DB_DATABASE') ?: getenv('DB_NAME') ?: 'omnistock_twin';
    $user = getenv('DB_USERNAME') ?: getenv('DB_USER') ?: 'root';
    $pass = getenv('DB_PASSWORD') ?: getenv('DB_PASS') ?: '';
}

$charset = 'utf8mb4';

$dsn = "mysql:host=$host;port=$port;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
    PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4"
];

try {
     $pdo = new PDO($dsn, $user, $pass, $options);
} catch (\PDOException $e) {
     // If API call, output JSON error, else throw or print
     if (php_sapi_name() !== 'cli') {
         header('Content-Type: application/json', true, 500);
         echo json_encode([
             'status' => 'error',
             'message' => 'Database connection failed: ' . $e->getMessage()
         ]);
         exit;
     } else {
         throw new \PDOException($e->getMessage(), (int)$e->getCode());
     }
}

return $pdo;
