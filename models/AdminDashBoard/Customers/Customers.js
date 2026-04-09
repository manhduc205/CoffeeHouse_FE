/**
 * Customers.js - Frontend Logic for Customers Management
 * Handles View, Edit, Delete operations with Points and Status tracking
 */

    import { fetchWithAuth } from '../../../utils/api.js';
    import { exportToExcel } from '../../../utils/excel.js';
    import { notifyFromApi, notifyMessage } from '../../../utils/notification.js';

// ========== API CONFIGURATION ==========
const CUSTOMERS_ENDPOINT = '/users';

// ========== STATE ==========
let currentCustomerId = null;
let currentEditingCustomer = null;
let allCustomers = [];
let currentSearchKeyword = '';

const customersSection = document.getElementById('customers');

// ========== INITIALIZATION ==========
function initializeCustomersPage() {
    initializeEventListeners();
    fetchAndRenderCustomers();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeCustomersPage);
} else {
    initializeCustomersPage();
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    const searchInput = customersSection?.querySelector('#searchInput') || document.getElementById('searchInput');
    const btnSearch = customersSection?.querySelector('#btnSearch') || document.getElementById('btnSearch');
    const btnShowAll = customersSection?.querySelector('#btnShowAll') || document.getElementById('btnShowAll');

    // Modal Controls
    document.getElementById('btnCloseModal')?.addEventListener('click', closeCustomerModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeCustomerModal);

    // Form Submission
    document.getElementById('customerForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    btnSearch?.addEventListener('click', handleSearch);
    searchInput?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Show All
    btnShowAll?.addEventListener('click', () => {
        if (searchInput) {
            searchInput.value = '';
        }
        currentSearchKeyword = '';
        applySearchAndRenderCustomers();
        btnShowAll.style.display = 'none';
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

    // Table action buttons (avoid inline onclick issues with special characters)
    document.getElementById('customersTableBody')?.addEventListener('click', (e) => {
        const editButton = e.target.closest('.js-edit-customer');
        if (editButton) {
            const customerId = editButton.dataset.id;
            openEditModalById(customerId);
            return;
        }

        const deleteButton = e.target.closest('.js-delete-customer');
        if (deleteButton) {
            const customerId = deleteButton.dataset.id;
            const customerName = deleteButton.dataset.name || 'Khách hàng';
            handleDeleteCustomer(customerId, customerName);
        }
    });
}

// ========== FETCH & RENDER CUSTOMERS ==========
async function fetchAndRenderCustomers() {
    try {
        const data = await fetchWithAuth(CUSTOMERS_ENDPOINT);
        
        allCustomers = Array.isArray(data) ? data : (data.data || data.content || []);
        
        // Filter users to only customers if you need, or just show all users
        // allCustomers = allCustomers.filter(u => u.roleName === 'CUSTOMER' || !u.roleName);

        applySearchAndRenderCustomers();
    } catch (error) {
        console.error('Error fetching customers:', error);
        showTableEmpty();
        updateTotalCount(0);
        updateShowAllButton('');
    }
}

function applySearchAndRenderCustomers() {
    const filteredCustomers = filterCustomers(allCustomers, currentSearchKeyword);
    renderTable(filteredCustomers);
    updateTotalCount(filteredCustomers.length);
    updateShowAllButton(currentSearchKeyword);
}

function filterCustomers(customers, keyword) {
    const normalizedKeyword = normalizeSearchText(keyword);
    if (!normalizedKeyword) {
        return customers;
    }

    return customers.filter((customer) => {
        const displayName = customer.fullName || customer.full_name || '';
        return normalizeSearchText(displayName).includes(normalizedKeyword);
    });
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
        
        return `
            <tr>
                <td>${customer.id}</td>
                <td>${escapeHtml(customer.fullName || customer.full_name)}</td>
                <td>${escapeHtml(getDisplayPhone(customer) || customer.username || '-')}</td>
                <td>${escapeHtml(customer.email || '-')}</td>
                <td><strong>${formatPoints(customer.points)}</strong> điểm</td>
                
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary btn-sm js-edit-customer" data-id="${customer.id}" title="Sửa">
                            ✏️ Sửa
                        </button>
                        <button class="btn btn-danger btn-sm js-delete-customer" data-id="${customer.id}" data-name="${escapeHtml(customer.fullName || customer.full_name || '')}" title="Xóa">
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
    const btnShowAll = customersSection?.querySelector('#btnShowAll') || document.getElementById('btnShowAll');
    if (!btnShowAll) {
        return;
    }

    if (keyword && keyword.trim()) {
        btnShowAll.style.display = 'inline-flex';
    } else {
        btnShowAll.style.display = 'none';
    }
}

// ========== MODAL MANAGEMENT ==========
window.openEditModal = openEditModal;
window.openEditModalById = openEditModalById;
window.handleDeleteCustomer = handleDeleteCustomer;

function openEditModalById(customerId) {
    const customer = allCustomers.find((item) => Number(item.id) === Number(customerId));
    if (!customer) {
        notifyMessage('Không tìm thấy thông tin khách hàng để chỉnh sửa!', 404);
        return;
    }

    openEditModal(customer);
}

function openEditModal(customer) {
    const modal = document.getElementById('customerModal');
    const modalTitle = document.getElementById('modalTitle');

    modalTitle.textContent = 'Sửa Khách Hàng';
    document.getElementById('customerId').value = customer.id || '';
    document.getElementById('txtFullName').value = customer.fullName || customer.full_name || '';
    document.getElementById('txtPhone').value = getDisplayPhone(customer);
    document.getElementById('txtEmail').value = customer.email || '';
    document.getElementById('txtPoints').value = customer.points || 0;
    // Check if ddlStatus exists before setting value (it's currently missing in HTML)
    const statusEl = document.getElementById('ddlStatus');
    if (statusEl) {
        statusEl.value = customer.status ? 1 : 0;
    }

    currentCustomerId = customer.id;
    currentEditingCustomer = customer;
    
    if (modal) {
        modal.classList.add('active');
    }
}

function closeCustomerModal() {
    const modal = document.getElementById('customerModal');
    modal.classList.remove('active');
    document.getElementById('customerForm').reset();
    currentCustomerId = null;
    currentEditingCustomer = null;
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const customerId = document.getElementById('customerId').value;
    const fullName = document.getElementById('txtFullName').value.trim();
    const phone = document.getElementById('txtPhone').value.trim();
    const email = document.getElementById('txtEmail').value.trim();
    const points = document.getElementById('txtPoints').value || 0;
    const roleIdFromCustomer = currentEditingCustomer?.idRole
        ?? currentEditingCustomer?.roleId
        ?? currentEditingCustomer?.role?.id
        ?? currentEditingCustomer?.role;

    if (!fullName || !phone) {
        notifyMessage('Họ tên và số điện thoại không được để trống!', 400);
        return;
    }

    if (!/^\d{10,11}$/.test(phone)) {
        notifyMessage('Số điện thoại không hợp lệ!', 400);
        return;
    }

    const payload = {
        username: currentEditingCustomer?.username || '',
        email,
        fullName,
        points: parseInt(points, 10) || 0,
        phoneNumber: phone
    };

    if (roleIdFromCustomer !== undefined && roleIdFromCustomer !== null && !Number.isNaN(Number(roleIdFromCustomer))) {
        payload.idRole = Number(roleIdFromCustomer);
    }

    try {
        if (!customerId) {
            notifyMessage('Lỗi: Không tìm thấy mã khách hàng!', 404);
            return;
        }

        const data = await fetchWithAuth(`${CUSTOMERS_ENDPOINT}/${customerId}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });

        notifyFromApi({
            status: data?.status || data?.code || 200,
            message: data?.message || 'Cập nhật khách hàng thành công!'
        }, 'Cập nhật khách hàng thành công!', { fallbackStatus: 200 });
        closeCustomerModal();
        fetchAndRenderCustomers();
    } catch (error) {
        console.error('Error submitting form:', error);
        notifyFromApi(error, 'Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteCustomer(customerId, customerName) {
    if (!confirm(`Bạn có chắc chắn muốn xóa khách hàng "${customerName}" không?`)) {
        return;
    }

    try {
        await fetchWithAuth(`${CUSTOMERS_ENDPOINT}/${customerId}`, {
            method: 'DELETE'
        });

        notifyFromApi({ status: 200, message: 'Xóa khách hàng thành công!' }, 'Xóa khách hàng thành công!', { fallbackStatus: 200 });
        fetchAndRenderCustomers();
    } catch (error) {
        console.error('Error deleting customer:', error);
        notifyFromApi(error, 'Có lỗi xảy ra khi xóa khách hàng!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const searchInput = customersSection?.querySelector('#searchInput') || document.getElementById('searchInput');
    const keyword = searchInput?.value?.trim() || '';
    currentSearchKeyword = keyword;
    applySearchAndRenderCustomers();
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!allCustomers || allCustomers.length === 0) {
        notifyMessage('Không có dữ liệu để xuất!', 400);
        return;
    }

    exportToExcel({
        filename: 'quan-ly-khach-hang',
        sheetName: 'Khách Hàng',
        title: 'DANH SÁCH KHÁCH HÀNG – COFFEEHOUSE',
        headers: ['STT', 'Mã KH', 'Họ Tên', 'Số Điện Thoại', 'Email', 'Điểm Tích Lũy'],
        rows: allCustomers.map((cust, idx) => [
            idx + 1,
            cust.id,
            cust.fullName || cust.full_name || '-',
            getDisplayPhone(cust) || '-',
            cust.email || '-',
            cust.points || 0
        ])
    });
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

function getDisplayPhone(customer) {
    // Chỉ lấy username làm SĐT nếu username toàn chữ số và có độ dài hợp lệ (9-11 số)
    const usernameAsPhone = (customer?.username && /^\d{9,11}$/.test(customer.username)) ? customer.username : '';
    const rawPhone = customer?.phoneNumber ?? customer?.phone ?? usernameAsPhone;
    
    if (!rawPhone) return '';

    const digits = String(rawPhone).replace(/\D/g, '');
    if (!digits) return '';

    // Bù số 0 nếu DB lưu thiếu (ví dụ lưu kiểu số làm mất số 0 đầu)
    if (digits.length === 9) {
        return `0${digits}`;
    }

    return digits;
}

function normalizeSearchText(value) {
    if (value === null || value === undefined) {
        return '';
    }

    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
}
