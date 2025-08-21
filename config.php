<?php
// Start session
session_start();

// JSON Database configuration for XAMPP
define('DB_FILE', __DIR__ . '/db.json');
define('ADMIN_USERNAME', 'admin');
define('ADMIN_PASSWORD', 'admin123');

// Headers for API
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

// Session management functions
function isLoggedIn() {
    return isset($_SESSION['user']) && $_SESSION['user'] === ADMIN_USERNAME;
}

function loginUser($username) {
    $_SESSION['user'] = $username;
    $_SESSION['login_time'] = time();
}

function logoutUser() {
    session_destroy();
}

function requireAuth() {
    if (!isLoggedIn()) {
        http_response_code(401);
        echo json_encode(['error' => 'Authentication required']);
        exit();
    }
}

// JSON Database functions
function loadDatabase() {
    if (!file_exists(DB_FILE)) {
        return [
            'version' => 3,
            'admin' => [
                'username' => ADMIN_USERNAME,
                'password' => ADMIN_PASSWORD
            ],
            'categories' => [],
            'brands' => [],
            'inventory' => []
        ];
    }
    
    $content = file_get_contents(DB_FILE);
    return json_decode($content, true);
}

function saveDatabase($data) {
    return file_put_contents(DB_FILE, json_encode($data, JSON_PRETTY_PRINT));
}

function generateId() {
    return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
        mt_rand(0, 0xffff), mt_rand(0, 0xffff),
        mt_rand(0, 0xffff),
        mt_rand(0, 0x0fff) | 0x4000,
        mt_rand(0, 0x3fff) | 0x8000,
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
    );
}
?>