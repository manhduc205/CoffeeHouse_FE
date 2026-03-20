/**
 * Customers.js - Frontend Logic for Customers Management
 * Handles View, Edit, Delete operations with Points and Status tracking
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api'; // Spring Boot API endpoint
const CUSTOMERS_ENDPOINT = `${API_BASE_URL}/customers`;

// ========== STATE ==========
let currentCustomerId = null;
let allCustomers = [];
let currentSearchKeyword = '';

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderCustomers();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnCloseModal')?.addEventListener('click', closeCustomerModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeCustomerModal);

    // Form Submission
    document.getElementById('customerForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Show All
    document.getElementById('btnShowAll')?.addEventListener('click', () => {
        document.getElementById('searchInput').value = '';
        currentSearchKeyword = '';
        fetchAndRenderCustomers();
        document.getElementById('btnShowAll').style.display = 'none';
    });

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Close modal when clicking outside
    document.getElementById('customerModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'customerModal') {
            closeCustomerModal();
        }
    });
}

// ========== FETCH & RENDER CUSTOMERS ==========
async function fetchAndRenderCustomers(keyword = '') {
    try {
        let url = CUSTOMERS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allCustomers = await response.json();
        renderTable(allCustomers);
        updateTotalCount(allCustomers.length);
        updateShowAllButton(keyword);
    } catch (error) {
        console.error('Error fetching customers:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(customers) {
    const tbody = document.getElementById('customersTableBody');

    if (!customers || customers.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="7" class="no-data">
                    <p>📭 Không có dữ liệu khách hàng</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = customers.map((customer) => {
        const statusBadge = customer.status
            ? '<span class="badge badge-active">Hoạt động</span>'
            : '<span class="badge badge-inactive">Không hoạt động</span>';

        return `
            <tr>
                <td>${customer.id}</td>
                <td>${escapeHtml(customer.full_name)}</td>
                <td>${escapeHtml(customer.phone)}</td>
                <td>${escapeHtml(customer.email || '-')}</td>
                <td><strong>${formatPoints(customer.points)}</strong> điểm</td>
                <td>${statusBadge}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary btn-sm" onclick="openEditModal(${escapeHtml(JSON.stringify(customer))})" title="Sửa">
                            ✏️ Sửa
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="handleDeleteCustomer(${customer.id}, '${escapeHtml(customer.full_name)}')" title="Xóa">
                            🗑️ Xóa
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('customersTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="7" class="no-data">
                <p>📭 Không có dữ liệu khách hàng</p>
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalCustomers').textContent = count;
}

function updateShowAllButton(keyword) {
    const btnShowAll = document.getElementById('btnShowAll');
    if (keyword && keyword.trim()) {
        btnShowAll.style.display = 'inline-flex';
    } else {
        btnShowAll.style.display = 'none';
    }
}

// ========== MODAL MANAGEMENT ==========
function openEditModal(customer) {
    const modal = document.getElementById('customerModal');
    const modalTitle = document.getElementById('modalTitle');

    modalTitle.textContent = 'Sửa Khách Hàng';
    document.getElementById('customerId').value = customer.id || '';
    document.getElementById('txtFullName').value = customer.full_name || '';
    document.getElementById('txtPhone').value = customer.phone || '';
    document.getElementById('txtEmail').value = customer.email || '';
    document.getElementById('txtPoints').value = customer.points || 0;
    document.getElementById('ddlStatus').value = customer.status ? 1 : 0;

    currentCustomerId = customer.id;
    modal.classList.add('active');
}

function closeCustomerModal() {
    const modal = document.getElementById('customerModal');
    modal.classList.remove('active');
    document.getElementById('customerForm').reset();
    currentCustomerId = null;
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const customerId = document.getElementById('customerId').value;
    const fullName = document.getElementById('txtFullName').value.trim();
    const phone = document.getElementById('txtPhone').value.trim();
    const email = document.getElementById('txtEmail').value.trim();
    const points = document.getElementById('txtPoints').value || 0;
    const status = document.getElementById('ddlStatus').value == 1;

    if (!fullName || !phone) {
        alert('Họ tên và số điện thoại không được để trống!');
        return;
    }

    const payload = {
        full_name: fullName,
        phone: phone,
        email: email,
        points: parseInt(points),
        status: status
    };

    try {
        if (!customerId) {
            alert('Lỗi: Không tìm thấy mã khách hàng!');
            return;
        }

        const response = await fetch(`${CUSTOMERS_ENDPOINT}/${customerId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Cập nhật khách hàng thành công!');
        closeCustomerModal();
        fetchAndRenderCustomers(currentSearchKeyword);
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteCustomer(customerId, customerName) {
    if (!confirm(`Bạn có chắc chắn muốn xóa khách hàng "${customerName}" không?`)) {
        return;
    }

    try {
        const response = await fetch(`${CUSTOMERS_ENDPOINT}/${customerId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa khách hàng thành công!');
        fetchAndRenderCustomers(currentSearchKeyword);
    } catch (error) {
        console.error('Error deleting customer:', error);
        alert('Có lỗi xảy ra khi xóa khách hàng!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    currentSearchKeyword = keyword;
    fetchAndRenderCustomers(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    // Placeholder for Excel export functionality
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatPoints(points) {
    return new Intl.NumberFormat('vi-VN').format(points || 0);
}
