/**
 * Reports.js - Frontend Logic for Financial Reports
 * Báo cáo Thu Chi - Coffee Shop
 * Sử dụng api.js và config.js theo chuẩn dự án
 */

import { fetchWithAuth } from '../../../utils/api.js';

// ========== ENDPOINTS ==========
const REVENUE_ENDPOINT = '/product-report/revenue';
const INVENTORY_EXPENSE_ENDPOINT = '/product-report/inventory-expense';
const SALARY_EXPENSE_ENDPOINT = '/product-report/salary-expense';

const ORDERS_ENDPOINT = '/orders';
const EMPLOYEES_ENDPOINT = '/employees';
const INVENTORY_IMPORTS_ENDPOINT = '/inventory-imports';

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    setDefaultDates();
    fetchSummaryData();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Form lọc ngày
    document.getElementById('dateFilterForm')?.addEventListener('submit', handleFilter);

    // Nút làm mới
    document.getElementById('btnRefresh')?.addEventListener('click', handleRefresh);

    // Mở Detail Sections
    document.getElementById('linkRevenue')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('revenue');
        loadRevenueDetails();
    });

    document.getElementById('linkSalary')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('employee');
        loadEmployeeDetails();
    });

    document.getElementById('linkInventory')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('inventory');
        loadInventoryDetails();
    });

    // Đóng Detail Sections
    document.getElementById('btnCloseRevenue')?.addEventListener('click', () => hideDetailSection('revenue'));
    document.getElementById('btnCloseEmployee')?.addEventListener('click', () => hideDetailSection('employee'));
    document.getElementById('btnCloseInventory')?.addEventListener('click', () => hideDetailSection('inventory'));
}

// ========== SET DEFAULT DATES ==========
function setDefaultDates() {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const fromDateInput = document.getElementById('from_date');
    const toDateInput = document.getElementById('to_date');

    if (fromDateInput) fromDateInput.valueAsDate = firstDayOfMonth;
    if (toDateInput) toDateInput.valueAsDate = today;
}

function getFormattedDate(dateValue) {
    const d = new Date(dateValue);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// ========== DISPLAY/HIDE DETAILS ==========
function showDetailSection(section) {
    document.getElementById('revenueDetail').style.display = section === 'revenue' ? 'block' : 'none';
    document.getElementById('employeeDetail').style.display = section === 'employee' ? 'block' : 'none';
    document.getElementById('inventoryDetail').style.display = section === 'inventory' ? 'block' : 'none';
}

function hideDetailSection(section) {
    document.getElementById(`${section}Detail`).style.display = 'none';
}

// ========== LOAD DETAIL LISTS ==========
async function loadRevenueDetails() {
    const tbody = document.getElementById('revenueTableBody');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px;">Đang tải dữ liệu...</td></tr>';
    try {
        const fromDateInput = document.getElementById('from_date').value;
        const toDateInput = document.getElementById('to_date').value;
        if (!fromDateInput || !toDateInput) return;

        const from = new Date(fromDateInput);
        from.setHours(0,0,0,0);
        const to = new Date(toDateInput);
        to.setHours(23,59,59,999);

        // Fetch completed orders directly via query param status=COMPLETED
        const res = await fetchWithAuth(`${ORDERS_ENDPOINT}?status=COMPLETED`);
        const allOrders = extractListData(res);
        
        // Just to be sure, cross-check status and filter by date locally
        const filteredOrders = allOrders.filter(o => {
            if (o.status !== 'COMPLETED') return false;
            const d = new Date(o.createdAt || o.created_at);
            return d >= from && d <= to;
        });

        if (!filteredOrders.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px;">📭 Không có đơn hàng hoàn thành nào trong khoảng này</td></tr>';
            return;
        }

        tbody.innerHTML = filteredOrders.map(order => `
            <tr>
                <td>#${order.orderCode || order.id}</td>
                <td>${escapeHtml(order.orderType || '-')}</td>
                <td><span style="color: green; font-weight: bold;">${order.status}</span></td>
                <td>${formatDate(order.createdAt || order.created_at)}</td>
                <td class="td-currency">${formatCurrency(order.totalAmount || order.total_amount || 0)}</td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: red;">Lỗi tải dữ liệu</td></tr>';
    }
}

async function loadEmployeeDetails() {
    const tbody = document.getElementById('employeeTableBody');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px;">Đang tải dữ liệu...</td></tr>';
    try {
        const res = await fetchWithAuth(EMPLOYEES_ENDPOINT);
        const allEmployees = extractListData(res);
        
        if (!allEmployees.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px;">📭 Không có nhân viên nào</td></tr>';
            return;
        }

        tbody.innerHTML = allEmployees.map(emp => `
            <tr>
                <td>${emp.id}</td>
                <td>${escapeHtml(emp.fullName || emp.fullname || emp.name || '-')}</td>
                <td><span class="role-badge ${emp.roleName || emp.role || ''}">${escapeHtml(emp.roleName || emp.role || 'N/A')}</span></td>
                <td class="td-currency">${formatCurrency(emp.salary || emp.luong || 0)}</td>
                <td>${formatDate(emp.hireDate || emp.createdAt || emp.created_at)}</td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: red;">Lỗi tải dữ liệu</td></tr>';
    }
}

async function loadInventoryDetails() {
    const tbody = document.getElementById('inventoryTableBody');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">Đang tải dữ liệu...</td></tr>';
    try {
        const fromDateInput = document.getElementById('from_date').value;
        const toDateInput = document.getElementById('to_date').value;
        if (!fromDateInput || !toDateInput) return;

        const from = new Date(fromDateInput);
        from.setHours(0,0,0,0);
        const to = new Date(toDateInput);
        to.setHours(23,59,59,999);

        const res = await fetchWithAuth(INVENTORY_IMPORTS_ENDPOINT);
        const allImports = extractListData(res);
        
        const filteredImports = allImports.filter(imp => {
            const d = new Date(imp.importDate || imp.import_date);
            return d >= from && d <= to;
        });

        if (!filteredImports.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">📭 Không có phiếu nhập nào trong khoảng này</td></tr>';
            return;
        }

        tbody.innerHTML = filteredImports.map(imp => `
            <tr>
                <td>${imp.id}</td>
                <td>${escapeHtml(imp.ingredientName || imp.ingredient_name || '-')}</td>
                <td>${formatNumber(imp.importQuantity || imp.import_quantity || 0)}</td>
                <td>${escapeHtml(imp.ingredientUnit || imp.unit || '-')}</td>
                <td class="td-currency">${formatCurrency(imp.totalCost || imp.total_cost || 0)}</td>
                <td>${formatDate(imp.importDate || imp.import_date)}</td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: red;">Lỗi tải dữ liệu</td></tr>';
    }
}

// ========== FETCH SUMMARY DATA ==========
async function fetchSummaryData() {
    try {
        const fromDateInput = document.getElementById('from_date').value;
        const toDateInput = document.getElementById('to_date').value;

        if (!fromDateInput || !toDateInput) return;

        const startDate = getFormattedDate(fromDateInput);
        const endDate = getFormattedDate(toDateInput);

        // Fetch song song
        const [revRes, invRes, salRes] = await Promise.all([
            fetchWithAuth(`${REVENUE_ENDPOINT}?startDate=${startDate}&endDate=${endDate}`).catch(err => {
                console.error('Error fetching revenue:', err);
                return { data: { totalRevenue: 0 } };
            }),
            fetchWithAuth(`${INVENTORY_EXPENSE_ENDPOINT}?startDate=${startDate}&endDate=${endDate}`).catch(err => {
                console.error('Error fetching inventory expense:', err);
                return { data: { inventoryExpense: 0 } };
            }),
            fetchWithAuth(SALARY_EXPENSE_ENDPOINT).catch(err => {
                console.error('Error fetching salary expense:', err);
                return { data: { totalSalaryExpense: 0 } };
            })
        ]);

        const totalRevenue = revRes?.data?.totalRevenue || 0;
        const totalInventory = invRes?.data?.inventoryExpense || 0;
        const totalSalary = salRes?.data?.totalSalaryExpense || 0;

        const totalExpense = totalSalary + totalInventory;
        const profit = totalRevenue - totalExpense;

        console.log('[Reports] Summary data:', { totalRevenue, totalInventory, totalSalary, totalExpense, profit });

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

    } catch (error) {
        console.error('Error fetching report data:', error);
        alert('Có lỗi khi tải dữ liệu báo cáo!');
    }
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

    fetchSummaryData();
    
    // Nêú section nào đang mở thì reload luôn section đó
    if (document.getElementById('revenueDetail').style.display === 'block') loadRevenueDetails();
    if (document.getElementById('employeeDetail').style.display === 'block') loadEmployeeDetails();
    if (document.getElementById('inventoryDetail').style.display === 'block') loadInventoryDetails();
}

// ========== HANDLE REFRESH ==========
function handleRefresh() {
    setDefaultDates();
    fetchSummaryData();
    
    if (document.getElementById('revenueDetail').style.display === 'block') loadRevenueDetails();
    if (document.getElementById('employeeDetail').style.display === 'block') loadEmployeeDetails();
    if (document.getElementById('inventoryDetail').style.display === 'block') loadInventoryDetails();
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

function escapeHtml(text) {
    if (text == null) return '';
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
