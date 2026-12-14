<?php

return [
    'route_prefix' => env('ADMIN_ROUTE_PREFIX', 'admin'),
    'username' => env('ADMIN_USER'),
    'password' => env('ADMIN_PASSWORD'),
    'login_attempts' => (int) env('ADMIN_LOGIN_ATTEMPTS', 5),
    'mysqldump_binary' => env('MYSQLDUMP_BINARY', 'mysqldump'),
    'session_key' => 'platform_admin.authenticated',
    'impersonation_key' => 'platform_admin.impersonation',
];
