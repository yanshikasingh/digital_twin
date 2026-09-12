<?php
/**
 * Application Core Configuration
 */
return [
    'name' => 'OmniStock Enterprise Warehouse Digital Twin',
    'version' => '1.0.0',
    'environment' => getenv('APP_ENV') ?: 'development',
    'debug' => true,
    'api_prefix' => '/api/v1',
    'timezone' => 'UTC',
    'units' => [
        'default_spatial' => 'm',
        'default_temperature' => 'C',
        'default_weight' => 'kg'
    ]
];
