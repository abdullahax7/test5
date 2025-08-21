<?php
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

switch ($method) {
    case 'GET':
        handleGet();
        break;
    case 'POST':
        handlePost($input);
        break;
    case 'PUT':
        handlePut($input);
        break;
    case 'DELETE':
        handleDelete($input);
        break;
    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method not allowed']);
        break;
}

function handleGet() {
    $action = $_GET['action'] ?? '';
    
    switch ($action) {
        case 'check_session':
            if (isLoggedIn()) {
                echo json_encode(['success' => true, 'logged_in' => true, 'user' => $_SESSION['user']]);
            } else {
                echo json_encode(['success' => true, 'logged_in' => false]);
            }
            break;
        case 'load':
            requireAuth();
            $data = loadDatabase();
            echo json_encode(['success' => true, 'data' => $data]);
            break;
        case 'inventory':
            requireAuth();
            $data = loadDatabase();
            echo json_encode(['success' => true, 'inventory' => $data['inventory']]);
            break;
        case 'categories':
            requireAuth();
            $data = loadDatabase();
            echo json_encode(['success' => true, 'categories' => $data['categories']]);
            break;
        case 'brands':
            requireAuth();
            $data = loadDatabase();
            echo json_encode(['success' => true, 'brands' => $data['brands']]);
            break;
        default:
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
            break;
    }
}

function handlePost($input) {
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'login':
            $username = $input['username'] ?? '';
            $password = $input['password'] ?? '';
            
            if ($username === ADMIN_USERNAME && $password === ADMIN_PASSWORD) {
                loginUser($username);
                echo json_encode(['success' => true, 'user' => $username]);
            } else {
                echo json_encode(['success' => false, 'error' => 'Invalid credentials']);
            }
            break;
            
        case 'logout':
            logoutUser();
            echo json_encode(['success' => true]);
            break;
            
        case 'add_item':
            requireAuth();
            $data = loadDatabase();
            
            $item = [
                'id' => generateId(),
                'name' => $input['name'],
                'sku' => $input['sku'],
                'category' => $input['category'],
                'brand' => $input['brand'],
                'cost_price' => floatval($input['cost_price']),
                'sale_price' => floatval($input['sale_price']),
                'stock' => intval($input['stock']),
                'low_stock_threshold' => intval($input['low_stock_threshold']),
                'compatibility' => explode(',', trim($input['compatibility'] ?? '')),
                'last_updated' => date('c')
            ];
            
            // Filter empty compatibility values
            $item['compatibility'] = array_filter($item['compatibility'], 'trim');
            
            $data['inventory'][] = $item;
            
            if (saveDatabase($data)) {
                echo json_encode(['success' => true, 'item' => $item]);
            } else {
                echo json_encode(['success' => false, 'error' => 'Failed to save']);
            }
            break;
            
        default:
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
            break;
    }
}

function handlePut($input) {
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'update_item':
            requireAuth();
            $data = loadDatabase();
            $itemId = $input['id'];
            
            $found = false;
            foreach ($data['inventory'] as &$item) {
                if ($item['id'] === $itemId) {
                    $item['name'] = $input['name'];
                    $item['sku'] = $input['sku'];
                    $item['category'] = $input['category'];
                    $item['brand'] = $input['brand'];
                    $item['cost_price'] = floatval($input['cost_price']);
                    $item['sale_price'] = floatval($input['sale_price']);
                    $item['stock'] = intval($input['stock']);
                    $item['low_stock_threshold'] = intval($input['low_stock_threshold']);
                    $item['compatibility'] = array_filter(explode(',', trim($input['compatibility'] ?? '')), 'trim');
                    $item['last_updated'] = date('c');
                    $found = true;
                    break;
                }
            }
            
            if ($found && saveDatabase($data)) {
                echo json_encode(['success' => true]);
            } else {
                echo json_encode(['success' => false, 'error' => 'Item not found or save failed']);
            }
            break;
            
        default:
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
            break;
    }
}

function handleDelete($input) {
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'delete_item':
            requireAuth();
            $data = loadDatabase();
            $itemId = $input['id'];
            
            $originalCount = count($data['inventory']);
            $data['inventory'] = array_filter($data['inventory'], function($item) use ($itemId) {
                return $item['id'] !== $itemId;
            });
            
            // Reindex array
            $data['inventory'] = array_values($data['inventory']);
            
            if (count($data['inventory']) < $originalCount && saveDatabase($data)) {
                echo json_encode(['success' => true]);
            } else {
                echo json_encode(['success' => false, 'error' => 'Item not found or delete failed']);
            }
            break;
            
        default:
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
            break;
    }
}
?>