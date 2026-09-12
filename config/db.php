<?php
// config/db.php

$host = 'localhost';
$db   = 'omnistock_twin';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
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
