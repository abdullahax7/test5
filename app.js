// Inventory Management App - PHP/XAMPP Version

let currentUser = null;
let inventory = [];
let categories = [];
let brands = [];

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const app = document.getElementById('app');
const loginForm = document.getElementById('login-form');
const addItemBtn = document.getElementById('add-item-btn');
const modal = document.getElementById('modal');
const itemForm = document.getElementById('item-form');

// Stats elements
const statSkus = document.getElementById('stat-skus');
const statUnits = document.getElementById('stat-units');
const statCost = document.getElementById('stat-cost');
const statSales = document.getElementById('stat-sales');
const statLow = document.getElementById('stat-low');

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    await checkSession();
    setupEventListeners();
});

// API functions
async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };

    if (data) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(endpoint, options);
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('API call failed:', error);
        return { success: false, error: error.message };
    }
}

async function checkSession() {
    const result = await apiCall('api.php?action=check_session');
    if (result.success && result.logged_in) {
        currentUser = result.user;
        loginScreen.classList.add('hidden');
        app.classList.remove('hidden');
        app.setAttribute('aria-hidden', 'false');
        await loadInitialData();
        updateUI();
    } else {
        showLoginScreen();
    }
}

function showLoginScreen() {
    loginScreen.classList.remove('hidden');
    app.classList.add('hidden');
    app.setAttribute('aria-hidden', 'true');
}

async function loadInitialData() {
    const result = await apiCall('api.php?action=load');
    if (result.success) {
        inventory = result.data.inventory || [];
        categories = result.data.categories || [];
        brands = result.data.brands || [];
    } else if (result.error === 'Authentication required') {
        showLoginScreen();
    }
}

async function login(username, password) {
    const result = await apiCall('api.php', 'POST', {
        action: 'login',
        username,
        password
    });
    
    if (result.success) {
        currentUser = result.user;
        loginScreen.classList.add('hidden');
        app.classList.remove('hidden');
        app.setAttribute('aria-hidden', 'false');
        await loadInitialData();
        updateUI();
    } else {
        alert('Invalid credentials');
    }
}

async function logout() {
    const result = await apiCall('api.php', 'POST', {
        action: 'logout'
    });
    
    if (result.success) {
        currentUser = null;
        showLoginScreen();
        document.getElementById('login-form').reset();
        // Clear data
        inventory = [];
        categories = [];
        brands = [];
    }
}

async function addItem(itemData) {
    const result = await apiCall('api.php', 'POST', {
        action: 'add_item',
        ...itemData
    });
    
    if (result.success) {
        inventory.push(result.item);
        updateUI();
        return true;
    } else {
        if (result.error === 'Authentication required') {
            showLoginScreen();
        } else {
            alert('Failed to add item: ' + (result.error || 'Unknown error'));
        }
        return false;
    }
}

async function updateItem(itemId, itemData) {
    const result = await apiCall('api.php', 'PUT', {
        action: 'update_item',
        id: itemId,
        ...itemData
    });
    
    if (result.success) {
        const index = inventory.findIndex(item => item.id === itemId);
        if (index !== -1) {
            Object.assign(inventory[index], itemData, { last_updated: new Date().toISOString() });
        }
        updateUI();
        return true;
    } else {
        if (result.error === 'Authentication required') {
            showLoginScreen();
        } else {
            alert('Failed to update item: ' + (result.error || 'Unknown error'));
        }
        return false;
    }
}

async function deleteItem(itemId) {
    const result = await apiCall('api.php', 'DELETE', {
        action: 'delete_item',
        id: itemId
    });
    
    if (result.success) {
        inventory = inventory.filter(item => item.id !== itemId);
        updateUI();
        return true;
    } else {
        if (result.error === 'Authentication required') {
            showLoginScreen();
        } else {
            alert('Failed to delete item: ' + (result.error || 'Unknown error'));
        }
        return false;
    }
}

// Event Listeners
function setupEventListeners() {
    // Login form
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        login(username, password);
    });

    // Logout button
    document.getElementById('logout-btn').addEventListener('click', async () => {
        await logout();
    });

    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            const target = e.target.dataset.target;
            showView(target);
        });
    });

    // Add item button
    addItemBtn.addEventListener('click', () => {
        openModal();
    });

    // Modal events
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);

    // Item form
    itemForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(itemForm);
        const itemData = {
            name: formData.get('name') || document.getElementById('item-name').value,
            sku: formData.get('sku') || document.getElementById('item-sku').value,
            category: formData.get('category') || document.getElementById('item-category').value,
            brand: formData.get('brand') || document.getElementById('item-brand').value,
            cost_price: parseFloat(document.getElementById('item-cost').value),
            sale_price: parseFloat(document.getElementById('item-sale').value),
            stock: parseInt(document.getElementById('item-stock').value),
            low_stock_threshold: parseInt(document.getElementById('item-low').value),
            compatibility: document.getElementById('item-compat').value
        };

        const itemId = document.getElementById('item-id').value;
        
        let success;
        if (itemId) {
            success = await updateItem(itemId, itemData);
        } else {
            success = await addItem(itemData);
        }

        if (success) {
            closeModal();
        }
    });

    // Search functionality
    document.getElementById('global-search').addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        filterInventory({ search: query });
    });

    // Filters
    document.getElementById('filter-category').addEventListener('change', applyFilters);
    document.getElementById('filter-brand').addEventListener('change', applyFilters);
    document.getElementById('filter-compat').addEventListener('input', applyFilters);
    document.getElementById('filter-low').addEventListener('change', applyFilters);
    document.getElementById('clear-filters').addEventListener('click', clearFilters);

    // Export/Import
    document.getElementById('export-json').addEventListener('click', exportData);
    document.getElementById('import-json').addEventListener('change', importData);
}

// UI Functions
function showView(viewName) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.add('hidden');
        view.setAttribute('aria-hidden', 'true');
    });

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        link.setAttribute('aria-selected', 'false');
    });

    const targetView = document.getElementById(viewName);
    const targetLink = document.querySelector(`[data-target="${viewName}"]`);

    if (targetView) {
        targetView.classList.remove('hidden');
        targetView.setAttribute('aria-hidden', 'false');
    }

    if (targetLink) {
        targetLink.classList.add('active');
        targetLink.setAttribute('aria-selected', 'true');
    }
}

function updateUI() {
    updateStats();
    updateInventoryTable();
    updateFilters();
    updateChart();
}

function updateStats() {
    const totalSkus = inventory.length;
    const totalUnits = inventory.reduce((sum, item) => sum + item.stock, 0);
    const totalCost = inventory.reduce((sum, item) => sum + (item.cost_price * item.stock), 0);
    const totalSales = inventory.reduce((sum, item) => sum + (item.sale_price * item.stock), 0);
    const lowStock = inventory.filter(item => item.stock <= item.low_stock_threshold).length;

    statSkus.textContent = totalSkus;
    statUnits.textContent = totalUnits;
    statCost.textContent = `Rs ${totalCost.toLocaleString()}`;
    statSales.textContent = `Rs ${totalSales.toLocaleString()}`;
    statLow.textContent = lowStock;
}

function updateInventoryTable(filteredInventory = inventory) {
    const tbody = document.getElementById('inventory-body');
    const emptyState = document.getElementById('empty-state');

    if (filteredInventory.length === 0) {
        tbody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    
    tbody.innerHTML = filteredInventory.map(item => {
        const isLowStock = item.stock <= item.low_stock_threshold;
        const compatibilityText = Array.isArray(item.compatibility) 
            ? item.compatibility.join(', ') 
            : item.compatibility || '';

        return `
            <tr class="${isLowStock ? 'low-stock' : ''}">
                <td>${item.name}</td>
                <td><code>${item.sku}</code></td>
                <td>${item.category}</td>
                <td>${item.brand}</td>
                <td>Rs ${item.sale_price.toLocaleString()}</td>
                <td><span class="stock-badge ${isLowStock ? 'low' : ''}">${item.stock}</span></td>
                <td>${item.low_stock_threshold}</td>
                <td class="compat">${compatibilityText}</td>
                <td class="actions">
                    <button class="btn ghost tiny" onclick="editItem('${item.id}')">Edit</button>
                    <button class="btn danger tiny" onclick="confirmDeleteItem('${item.id}')">Delete</button>
                </td>
            </tr>
        `;
    }).join('');
}

function updateFilters() {
    const categoryFilter = document.getElementById('filter-category');
    const brandFilter = document.getElementById('filter-brand');

    // Update category options
    const uniqueCategories = [...new Set(inventory.map(item => item.category))].sort();
    categoryFilter.innerHTML = '<option value="">All</option>' +
        uniqueCategories.map(cat => `<option value="${cat}">${cat}</option>`).join('');

    // Update brand options
    const uniqueBrands = [...new Set(inventory.map(item => item.brand))].sort();
    brandFilter.innerHTML = '<option value="">All</option>' +
        uniqueBrands.map(brand => `<option value="${brand}">${brand}</option>`).join('');

    // Update datalists
    const categoryList = document.getElementById('category-list');
    const brandList = document.getElementById('brand-list');

    categoryList.innerHTML = categories.map(cat => `<option value="${cat}"></option>`).join('');
    brandList.innerHTML = brands.map(brand => `<option value="${brand}"></option>`).join('');
}

function updateChart() {
    const canvas = document.getElementById('category-chart');
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Get category data
    const categoryData = {};
    inventory.forEach(item => {
        categoryData[item.category] = (categoryData[item.category] || 0) + item.stock;
    });
    
    const categories = Object.keys(categoryData);
    const values = Object.values(categoryData);
    const maxValue = Math.max(...values, 1);
    
    if (categories.length === 0) return;
    
    // Chart dimensions
    const padding = 40;
    const chartWidth = canvas.width - padding * 2;
    const chartHeight = canvas.height - padding * 2;
    const barWidth = chartWidth / categories.length - 10;
    
    ctx.fillStyle = '#3b82f6';
    ctx.font = '12px system-ui';
    
    categories.forEach((category, index) => {
        const barHeight = (values[index] / maxValue) * chartHeight;
        const x = padding + index * (barWidth + 10);
        const y = canvas.height - padding - barHeight;
        
        // Draw bar
        ctx.fillRect(x, y, barWidth, barHeight);
        
        // Draw value label
        ctx.fillStyle = '#374151';
        ctx.textAlign = 'center';
        ctx.fillText(values[index].toString(), x + barWidth / 2, y - 5);
        
        // Draw category label (rotated)
        ctx.save();
        ctx.translate(x + barWidth / 2, canvas.height - 10);
        ctx.rotate(-Math.PI / 4);
        ctx.textAlign = 'right';
        ctx.fillText(category, 0, 0);
        ctx.restore();
        
        ctx.fillStyle = '#3b82f6';
    });
}

// Modal functions
function openModal(item = null) {
    const modal = document.getElementById('modal');
    const title = document.getElementById('modal-title');
    const form = document.getElementById('item-form');

    if (item) {
        title.textContent = 'Edit Item';
        document.getElementById('item-id').value = item.id;
        document.getElementById('item-name').value = item.name;
        document.getElementById('item-sku').value = item.sku;
        document.getElementById('item-category').value = item.category;
        document.getElementById('item-brand').value = item.brand;
        document.getElementById('item-cost').value = item.cost_price;
        document.getElementById('item-sale').value = item.sale_price;
        document.getElementById('item-stock').value = item.stock;
        document.getElementById('item-low').value = item.low_stock_threshold;
        document.getElementById('item-compat').value = Array.isArray(item.compatibility) 
            ? item.compatibility.join(', ') 
            : item.compatibility || '';
    } else {
        title.textContent = 'Add Item';
        form.reset();
        document.getElementById('item-id').value = '';
        document.getElementById('item-low').value = '5';
    }

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('item-name').focus();
}

function closeModal() {
    const modal = document.getElementById('modal');
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
}

// Global functions for button callbacks
window.editItem = function(itemId) {
    const item = inventory.find(item => item.id === itemId);
    if (item) {
        openModal(item);
    }
};

window.confirmDeleteItem = function(itemId) {
    const item = inventory.find(item => item.id === itemId);
    if (item && confirm(`Are you sure you want to delete "${item.name}"?`)) {
        deleteItem(itemId);
    }
};

// Filter functions
function applyFilters() {
    const category = document.getElementById('filter-category').value;
    const brand = document.getElementById('filter-brand').value;
    const compat = document.getElementById('filter-compat').value.toLowerCase();
    const lowOnly = document.getElementById('filter-low').checked;

    const filtered = inventory.filter(item => {
        if (category && item.category !== category) return false;
        if (brand && item.brand !== brand) return false;
        if (compat) {
            const itemCompat = Array.isArray(item.compatibility) 
                ? item.compatibility.join(' ').toLowerCase()
                : (item.compatibility || '').toLowerCase();
            if (!itemCompat.includes(compat)) return false;
        }
        if (lowOnly && item.stock > item.low_stock_threshold) return false;
        return true;
    });

    updateInventoryTable(filtered);
}

function clearFilters() {
    document.getElementById('filter-category').value = '';
    document.getElementById('filter-brand').value = '';
    document.getElementById('filter-compat').value = '';
    document.getElementById('filter-low').checked = false;
    updateInventoryTable();
}

function filterInventory(filters) {
    let filtered = inventory;

    if (filters.search) {
        filtered = filtered.filter(item => 
            item.name.toLowerCase().includes(filters.search) ||
            item.sku.toLowerCase().includes(filters.search) ||
            item.category.toLowerCase().includes(filters.search) ||
            item.brand.toLowerCase().includes(filters.search)
        );
    }

    updateInventoryTable(filtered);
}

// Export/Import functions
function exportData() {
    const data = {
        version: 3,
        admin: { username: 'admin', password: 'admin123' },
        categories,
        brands,
        inventory
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'db.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);
        
        if (data.inventory && Array.isArray(data.inventory)) {
            inventory = data.inventory;
            if (data.categories) categories = data.categories;
            if (data.brands) brands = data.brands;
            
            updateUI();
            alert('Data imported successfully!');
        } else {
            alert('Invalid file format');
        }
    } catch (error) {
        alert('Error importing file: ' + error.message);
    }
}