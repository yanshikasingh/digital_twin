<?php
/**
 * Environment Initialization & Error Settings
 */
$appConfig = require __DIR__ . '/app.php';

if ($appConfig['debug']) {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
    error_reporting(0);
}

date_default_timezone_set($appConfig['timezone']);

return $appConfig;
