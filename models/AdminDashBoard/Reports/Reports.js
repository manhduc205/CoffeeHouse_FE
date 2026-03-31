/**
 * Reports.js - Frontend Logic for Financial Reports
 * Báo cáo Thu Chi - Coffee Shop
 * Sử dụng api.js và config.js theo chuẩn dự án
 */

import { fetchWithAuth } from '../../../utils/api.js';

// ========== ENDPOINTS ==========
const ORDERS_ENDPOINT = '/orders';
const EMPLOYEES_ENDPOINT = '/employees';
const INVENTORY_IMPORTS_ENDPOINT = '/inventory-imports';
const PRODUCTS_ENDPOINT = '/products';
const CATEGORIES_ENDPOINT = '/categories';

// ========== STATE ==========
let allOrders = [];
let allEmployees = [];
let allInventoryImports = [];
let allProducts = [];
let allCategories = [];

// Dữ liệu đã lọc theo khoảng thời gian
let filteredOrders = [];
let filteredEmployees = [];
let filteredInventoryImports = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    setDefaultDates();
    fetchAllDataAndRender();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Form lọc ngày
    document.getElementById('dateFilterForm')?.addEventListener('submit', handleFilter);

    // Nút làm mới
    document.getElementById('btnRefresh')?.addEventListener('click', handleRefresh);

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Chi tiết - Click card để mở
    document.getElementById('linkRevenue')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('revenue');
    });

    document.getElementById('linkSalary')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('employee');
    });

    document.getElementById('linkInventory')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('inventory');
    });

    // Đóng chi tiết
    document.getElementById('btnCloseRevenue')?.addEventListener('click', () => hideDetailSection('revenue'));
    document.getElementById('btnCloseEmployee')?.addEventListener('click', () => hideDetailSection('employee'));
    document.getElementById('btnCloseInventory')?.addEventListener('click', () => hideDetailSection('inventory'));

    // Export Excel buttons
    document.getElementById('exportForm')?.addEventListener('submit', handleExportSummary);
}

// ========== SET DEFAULT DATES ==========
function setDefaultDates() {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const fromDateInput = document.getElementById('from_date');
    const toDateInput = document.getElementById('to_date');

    if (fromDateInput) fromDateInput.valueAsDate = firstDayOfMonth;
    if (toDateInput) toDateInput.valueAsDate = today;

    updateExportDates();
}

// ========== FETCH ALL DATA ==========
async function fetchAllDataAndRender() {
    try {
        // Fetch song song để tăng hiệu suất
        const [ordersData, employeesData, importsData, productsData, categoriesData] = await Promise.all([
            fetchWithAuth(ORDERS_ENDPOINT).catch(err => {
                console.error('Error fetching orders:', err);
                return { data: [] };
            }),
            fetchWithAuth(EMPLOYEES_ENDPOINT).catch(err => {
                console.error('Error fetching employees:', err);
                return { data: [] };
            }),
            fetchWithAuth(INVENTORY_IMPORTS_ENDPOINT).catch(err => {
                console.error('Error fetching inventory imports:', err);
                return { data: [] };
            }),
            fetchWithAuth(PRODUCTS_ENDPOINT).catch(err => {
                console.error('Error fetching products:', err);
                return { data: [] };
            }),
            fetchWithAuth(CATEGORIES_ENDPOINT).catch(err => {
                console.error('Error fetching categories:', err);
                return { data: [] };
            })
        ]);

        // Extract data từ response
        allOrders = extractListData(ordersData);
        allEmployees = extractListData(employeesData);
        allInventoryImports = extractListData(importsData);
        allProducts = extractListData(productsData);
        allCategories = extractListData(categoriesData);

        console.log('[Reports] Loaded data:', {
            orders: allOrders.length,
            employees: allEmployees.length,
            inventoryImports: allInventoryImports.length,
            products: allProducts.length,
            categories: allCategories.length
        });

        // Debug: In chi tiết orders để kiểm tra
        if (allOrders.length > 0) {
            console.log('[Reports] Sample order structure:', allOrders[0]);
            console.log('[Reports] Order items:', allOrders[0]?.items);
        }

        // Lọc và render theo ngày mặc định
        filterDataByDate();
        renderAllData();

    } catch (error) {
        console.error('Error fetching report data:', error);
        alert('Có lỗi khi tải dữ liệu báo cáo!');
    }
}

// ========== GET CATEGORY NAME BY PRODUCT NAME ==========
function getCategoryNameByProductName(productName) {
    if (!productName) return '-';
    
    // Tìm product theo tên (bỏ qua size trong ngoặc nếu có)
    const baseName = productName.replace(/\s*\([^)]*\)\s*$/, '').trim();
    
    const product = allProducts.find(p => 
        (p.name || '').toLowerCase() === baseName.toLowerCase() ||
        (p.name || '').toLowerCase().includes(baseName.toLowerCase()) ||
        baseName.toLowerCase().includes((p.name || '').toLowerCase())
    );
    
    if (!product) return '-';
    
    // Tìm category theo categoryId
    const category = allCategories.find(c => c.id === product.categoryId);
    return category ? category.name : '-';
}

// ========== FILTER BY DATE ==========
function filterDataByDate() {
    const fromDate = document.getElementById('from_date')?.value;
    const toDate = document.getElementById('to_date')?.value;

    if (!fromDate || !toDate) {
        filteredOrders = allOrders;
        filteredEmployees = allEmployees;
        filteredInventoryImports = allInventoryImports;
        return;
    }

    const from = new Date(fromDate);
    from.setHours(0, 0, 0, 0); // Set to start of day
    
    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999); // Set to end of day

    console.log('[Reports] Filter range:', { from, to });

    // Lọc orders theo created_at và chỉ tính COMPLETED
    filteredOrders = allOrders.filter(order => {
        if (order.status !== 'COMPLETED') {
            console.log(`[Reports] Order ${order.id} skipped - status: ${order.status}`);
            return false;
        }
        const orderDate = new Date(order.createdAt || order.created_at);
        const inRange = orderDate >= from && orderDate <= to;
        if (!inRange) {
            console.log(`[Reports] Order ${order.id} skipped - date ${orderDate} not in range`);
        }
        return inRange;
    });

    console.log('[Reports] Filtered orders:', filteredOrders.length, filteredOrders.map(o => ({ id: o.id, status: o.status, date: o.createdAt })));

    // Lọc employees theo hireDate hoặc createdAt
    filteredEmployees = allEmployees.filter(emp => {
        const empDate = new Date(emp.hireDate || emp.createdAt || emp.created_at);
        return empDate >= from && empDate <= to;
    });

    // Lọc inventory imports theo importDate
    filteredInventoryImports = allInventoryImports.filter(imp => {
        const impDate = new Date(imp.importDate || imp.import_date);
        return impDate >= from && impDate <= to;
    });
}

// ========== HANDLE FILTER ==========
function handleFilter(e) {
    e.preventDefault();

    const fromDate = document.getElementById('from_date').value;
    const toDate = document.getElementById('to_date').value;

    if (!fromDate || !toDate) {
        alert('Vui lòng chọn đầy đủ khoảng thời gian!');
        return;
    }

    if (new Date(fromDate) > new Date(toDate)) {
        alert('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc!');
        return;
    }

    updateExportDates();
    filterDataByDate();
    renderAllData();
}

// ========== HANDLE REFRESH ==========
function handleRefresh() {
    setDefaultDates();
    fetchAllDataAndRender();
}

// ========== RENDER ALL DATA ==========
function renderAllData() {
    updateSummaryCards();
    renderRevenueTable();
    renderEmployeeTable();
    renderInventoryTable();
}

// ========== CALCULATE TOTAL REVENUE FROM ITEMS ==========
function calculateTotalRevenueFromItems() {
    // Tính tổng thu từ order items (quantity × priceAtPurchase)
    // Theo REPORT_README: Tổng Thu = SUM(order_items.quantity × order_items.price_at_purchase)
    let total = 0;
    
    filteredOrders.forEach(order => {
        const items = order.items || order.orderItems || [];
        items.forEach(item => {
            const quantity = item.quantity || 0;
            const price = item.priceAtPurchase || item.price_at_purchase || item.price || 0;
            const lineTotal = item.lineTotal || item.line_total || (quantity * price);
            total += lineTotal;
        });
    });
    
    return total;
}

// ========== UPDATE SUMMARY CARDS ==========
function updateSummaryCards() {
    // Tổng Thu - Doanh thu từ order items (không dùng totalAmount vì có thể bao gồm shipping fee)
    const totalRevenue = calculateTotalRevenueFromItems();

    // Lương NV - Tổng lương nhân viên trong kỳ
    const totalSalary = filteredEmployees.reduce((sum, emp) => {
        return sum + (emp.salary || emp.luong || 0);
    }, 0);

    // Nhập NVL - Tổng chi phí nhập nguyên liệu
    const totalInventory = filteredInventoryImports.reduce((sum, imp) => {
        return sum + (imp.totalCost || imp.total_cost || 0);
    }, 0);

    // Tổng Chi = Lương + Nhập NVL
    const totalExpense = totalSalary + totalInventory;

    // Lợi Nhuận = Thu - Chi
    const profit = totalRevenue - totalExpense;

    // Update UI
    document.getElementById('totalRevenue').textContent = formatCurrency(totalRevenue);
    document.getElementById('totalSalary').textContent = formatCurrency(totalSalary);
    document.getElementById('totalInventory').textContent = formatCurrency(totalInventory);
    document.getElementById('totalExpense').textContent = formatCurrency(totalExpense);
    document.getElementById('totalProfit').textContent = formatCurrency(profit);

    // Update profit icon color
    const profitIcon = document.getElementById('profitIcon');
    const profitCard = document.getElementById('profitCard');
    if (profitIcon && profitCard) {
        if (profit >= 0) {
            profitIcon.textContent = '💚';
            profitCard.classList.remove('card-loss');
            profitCard.classList.add('card-profit');
        } else {
            profitIcon.textContent = '💔';
            profitCard.classList.remove('card-profit');
            profitCard.classList.add('card-loss');
        }
    }

    // Update totals in detail sections
    document.getElementById('revenueTotal').textContent = formatCurrency(totalRevenue);
    document.getElementById('salaryTotal').textContent = formatCurrency(totalSalary);
    document.getElementById('inventoryTotal').textContent = formatCurrency(totalInventory);
}

// ========== RENDER REVENUE TABLE ==========
function renderRevenueTable() {
    const tbody = document.getElementById('revenueTableBody');
    if (!tbody) return;

    if (!filteredOrders || filteredOrders.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 30px; color: #9ca3af;">
                    📭 Không có dữ liệu doanh thu trong khoảng thời gian này
                </td>
            </tr>
        `;
        return;
    }

    // Tổng hợp doanh thu theo sản phẩm từ order items
    const productRevenue = {};
    let hasItems = false;

    filteredOrders.forEach(order => {
        const items = order.items || order.orderItems || [];
        items.forEach(item => {
            hasItems = true;
            // Tạo key từ productName + sizeName vì response không có productId
            const productName = item.productName || item.product_name || 'Sản phẩm không xác định';
            const sizeName = item.sizeName || item.size_name || '';
            const productKey = `${productName}_${sizeName}`;
            // Lấy category từ products/categories đã fetch
            const categoryName = getCategoryNameByProductName(productName);
            const quantity = item.quantity || 0;
            // Sử dụng lineTotal nếu có, hoặc tính từ quantity * price
            const revenue = item.lineTotal || item.line_total || (quantity * (item.priceAtPurchase || item.price_at_purchase || item.price || 0));

            if (!productRevenue[productKey]) {
                productRevenue[productKey] = {
                    name: sizeName ? `${productName} (${sizeName})` : productName,
                    category: categoryName,
                    quantity: 0,
                    revenue: 0
                };
            }
            productRevenue[productKey].quantity += quantity;
            productRevenue[productKey].revenue += revenue;
        });
    });

    const products = Object.values(productRevenue).sort((a, b) => b.revenue - a.revenue);

    if (!hasItems || products.length === 0) {
        // Nếu không có chi tiết items, hiển thị tổng từ orders
        tbody.innerHTML = filteredOrders.map((order, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>Đơn hàng #${order.orderCode || order.id}</td>
                <td>${escapeHtml(order.orderType || '-')}</td>
                <td>-</td>
                <td class="td-currency">${formatCurrency(order.totalAmount || order.total_amount || 0)}</td>
            </tr>
        `).join('');
    } else {
        tbody.innerHTML = products.map((product, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(product.name)}</td>
                <td>${escapeHtml(product.category)}</td>
                <td>${formatNumber(product.quantity)}</td>
                <td class="td-currency">${formatCurrency(product.revenue)}</td>
            </tr>
        `).join('');
    }
}

// ========== RENDER EMPLOYEE TABLE ==========
function renderEmployeeTable() {
    const tbody = document.getElementById('employeeTableBody');
    if (!tbody) return;

    if (!filteredEmployees || filteredEmployees.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 30px; color: #9ca3af;">
                    📭 Không có nhân viên trong khoảng thời gian này
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredEmployees.map(emp => `
        <tr>
            <td>${emp.id}</td>
            <td>${escapeHtml(emp.fullName || emp.fullname || emp.name || '-')}</td>
            <td>
                <span class="role-badge ${emp.roleName || emp.role || ''}">
                    ${escapeHtml(emp.roleName || emp.role || 'N/A')}
                </span>
            </td>
            <td class="td-currency">${formatCurrency(emp.salary || emp.luong || 0)}</td>
            <td>${formatDate(emp.hireDate || emp.createdAt || emp.created_at)}</td>
        </tr>
    `).join('');
}

// ========== RENDER INVENTORY TABLE ==========
function renderInventoryTable() {
    const tbody = document.getElementById('inventoryTableBody');
    if (!tbody) return;

    if (!filteredInventoryImports || filteredInventoryImports.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 30px; color: #9ca3af;">
                    📭 Không có phiếu nhập trong khoảng thời gian này
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredInventoryImports.map(imp => `
        <tr>
            <td>${imp.id}</td>
            <td>${escapeHtml(imp.ingredientName || imp.ingredient_name || '-')}</td>
            <td>${formatNumber(imp.importQuantity || imp.import_quantity || 0)}</td>
            <td>${escapeHtml(imp.ingredientUnit || imp.unit || '-')}</td>
            <td class="td-currency">${formatCurrency(imp.totalCost || imp.total_cost || 0)}</td>
            <td>${formatDate(imp.importDate || imp.import_date)}</td>
        </tr>
    `).join('');
}

// ========== SHOW/HIDE DETAIL SECTIONS ==========
function showDetailSection(section) {
    document.getElementById('revenueDetail').style.display = section === 'revenue' ? 'block' : 'none';
    document.getElementById('employeeDetail').style.display = section === 'employee' ? 'block' : 'none';
    document.getElementById('inventoryDetail').style.display = section === 'inventory' ? 'block' : 'none';
}

function hideDetailSection(section) {
    document.getElementById(`${section}Detail`).style.display = 'none';
}

// ========== UPDATE EXPORT DATES ==========
function updateExportDates() {
    const fromDate = document.getElementById('from_date')?.value || '';
    const toDate = document.getElementById('to_date')?.value || '';

    // Update all export form hidden fields
    const exportFields = [
        'export_from_date', 'export_to_date',
        'revenue_from_date', 'revenue_to_date',
        'employee_from_date', 'employee_to_date',
        'inventory_from_date', 'inventory_to_date'
    ];

    exportFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.value = id.includes('from') ? fromDate : toDate;
        }
    });
}

// ========== EXPORT SUMMARY ==========
function handleExportSummary(e) {
    e.preventDefault();

    const fromDate = document.getElementById('from_date')?.value || '';
    const toDate = document.getElementById('to_date')?.value || '';

    // Calculate values - sử dụng hàm tính từ items
    const totalRevenue = calculateTotalRevenueFromItems();
    const totalSalary = filteredEmployees.reduce((sum, e) => sum + (e.salary || e.luong || 0), 0);
    const totalInventory = filteredInventoryImports.reduce((sum, i) => sum + (i.totalCost || i.total_cost || 0), 0);
    const totalExpense = totalSalary + totalInventory;
    const profit = totalRevenue - totalExpense;

    // Prepare CSV
    const headers = ['Hạng mục', 'Giá trị (VNĐ)', 'Mô tả'];
    const rows = [
        ['TỔNG THU', totalRevenue, 'Doanh thu từ đơn hàng hoàn thành'],
        ['Lương Nhân Viên', totalSalary, 'Tổng lương nhân viên trong kỳ'],
        ['Nhập Nguyên Liệu', totalInventory, 'Chi phí nhập nguyên liệu'],
        ['TỔNG CHI', totalExpense, 'Tổng chi phí (Lương + NVL)'],
        ['LỢI NHUẬN', profit, profit >= 0 ? 'Lãi' : 'Lỗ']
    ];

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

    downloadCSV(csvContent, `BaoCaoTongHop_${formatDateForFile(fromDate)}_den_${formatDateForFile(toDate)}.csv`);
}

// ========== EXPORT REVENUE DETAIL ==========
window.handleExportRevenue = function () {
    const fromDate = document.getElementById('from_date')?.value || '';
    const toDate = document.getElementById('to_date')?.value || '';

    const headers = ['STT', 'Tên sản phẩm', 'Danh mục', 'Số lượng bán', 'Tổng doanh thu'];
    const productRevenue = {};

    filteredOrders.forEach(order => {
        const items = order.items || order.orderItems || [];
        items.forEach(item => {
            const productName = item.productName || item.product_name || 'Sản phẩm không xác định';
            const sizeName = item.sizeName || item.size_name || '';
            const productKey = `${productName}_${sizeName}`;
            const categoryName = getCategoryNameByProductName(productName);
            const quantity = item.quantity || 0;
            const revenue = item.lineTotal || item.line_total || (quantity * (item.priceAtPurchase || item.price_at_purchase || item.price || 0));

            if (!productRevenue[productKey]) {
                productRevenue[productKey] = {
                    name: sizeName ? `${productName} (${sizeName})` : productName,
                    category: categoryName,
                    quantity: 0,
                    revenue: 0
                };
            }
            productRevenue[productKey].quantity += quantity;
            productRevenue[productKey].revenue += revenue;
        });
    });

    const products = Object.values(productRevenue).sort((a, b) => b.revenue - a.revenue);
    const rows = products.map((p, idx) => [idx + 1, p.name, p.category, p.quantity, p.revenue]);

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

    downloadCSV(csvContent, `ChiTietDoanhThu_${formatDateForFile(fromDate)}_den_${formatDateForFile(toDate)}.csv`);
};

// ========== EXPORT EMPLOYEE DETAIL ==========
window.handleExportEmployee = function () {
    const fromDate = document.getElementById('from_date')?.value || '';
    const toDate = document.getElementById('to_date')?.value || '';

    const headers = ['ID', 'Tên nhân viên', 'Vai trò', 'Lương', 'Ngày tạo'];
    const rows = filteredEmployees.map(emp => [
        emp.id,
        emp.fullName || emp.fullname || emp.name || '-',
        emp.roleName || emp.role || 'N/A',
        emp.salary || emp.luong || 0,
        formatDate(emp.hireDate || emp.createdAt || emp.created_at)
    ]);

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

    downloadCSV(csvContent, `ChiTietNhanVienVaLuong_${formatDateForFile(fromDate)}_den_${formatDateForFile(toDate)}.csv`);
};

// ========== EXPORT INVENTORY DETAIL ==========
window.handleExportInventory = function () {
    const fromDate = document.getElementById('from_date')?.value || '';
    const toDate = document.getElementById('to_date')?.value || '';

    const headers = ['ID', 'Tên nguyên liệu', 'Số lượng', 'Đơn vị', 'Tổng tiền', 'Ngày nhập'];
    const rows = filteredInventoryImports.map(imp => [
        imp.id,
        imp.ingredientName || imp.ingredient_name || '-',
        imp.importQuantity || imp.import_quantity || 0,
        imp.ingredientUnit || imp.unit || '-',
        imp.totalCost || imp.total_cost || 0,
        formatDate(imp.importDate || imp.import_date)
    ]);

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

    downloadCSV(csvContent, `ChiTietNhapNguyenLieu_${formatDateForFile(fromDate)}_den_${formatDateForFile(toDate)}.csv`);
};

// ========== DOWNLOAD CSV ==========
function downloadCSV(csvContent, fileName) {
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function extractListData(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount || 0);
}

function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(num || 0);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return dateString;
    }
}

function formatDateForFile(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
}

function escapeHtml(text) {
    if (text == null) return '';
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
