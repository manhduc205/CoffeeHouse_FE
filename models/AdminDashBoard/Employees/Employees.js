/**
 * Employees.js - Frontend Logic for Employees Management (HR)
 * Handles CRUD operations, modal management, search, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const EMPLOYEES_ENDPOINT = `${API_BASE_URL}/employees`;
const ROLES_ENDPOINT = `${API_BASE_URL}/employees/roles`;

// ========== STATE ==========
let currentMode = 'add'; // 'add' or 'edit'
let currentEmployeeId = null;
let allEmployees = [];
let allRoles = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadRolesForDropdown();
    fetchAndRenderEmployees();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnAddEmployee')?.addEventListener('click', () => openEmployeeModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeEmployeeModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeEmployeeModal);

    // Form Submission
    document.getElementById('employeeForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Close modal when clicking outside
    document.getElementById('employeeModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'employeeModal') {
            closeEmployeeModal();
        }
    });
}

// ========== LOAD ROLES DROPDOWN ==========
async function loadRolesForDropdown() {
    try {
        const response = await fetch(ROLES_ENDPOINT);
        if (!response.ok) {
            console.warn('Could not load roles from API, using default');
            // Use default roles if API fails
            populateRoleDropdown(['ORDER', 'BARTENDER', 'SHIPPER']);
            return;
        }

        const roles = await response.json();
        // If roles is an array
        if (Array.isArray(roles)) {
            populateRoleDropdown(roles);
        } else if (roles.data && Array.isArray(roles.data)) {
            // If roles is wrapped in a data property
            populateRoleDropdown(roles.data);
        }
    } catch (error) {
        console.error('Error loading roles:', error);
        // Fallback to default roles
        populateRoleDropdown(['ORDER', 'BARTENDER', 'SHIPPER']);
    }
}

function populateRoleDropdown(roles) {
    const roleSelect = document.getElementById('role');
    if (!roleSelect) return;

    // Clear existing options except the default
    roleSelect.innerHTML = '<option value="">-- Chọn vai trò --</option>';

    // Add roles
    roles.forEach(role => {
        const option = document.createElement('option');
        option.value = typeof role === 'string' ? role : role.name || role.id;
        option.textContent = typeof role === 'string' ? role : role.name || role.id;
        roleSelect.appendChild(option);
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderEmployees(keyword = '') {
    try {
        let url = EMPLOYEES_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();
        // Handle both direct array and wrapped response
        allEmployees = Array.isArray(data) ? data : (data.data || data.content || []);
        renderTable(allEmployees);
        updateTotalCount(allEmployees.length);
    } catch (error) {
        console.error('Error fetching employees:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(employees) {
    const tbody = document.getElementById('employeesTableBody');

    if (!employees || employees.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có nhân viên nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = employees.map((employee, index) => {
        const avatarLetter = (employee.fullname || employee.name || 'E').charAt(0).toUpperCase();
        const salary = employee.salary ? formatCurrency(employee.salary) : '0 VND';
        const hireDate = employee.createdAt ? formatDate(employee.createdAt) : '-';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <strong>${escapeHtml(employee.username || '-')}</strong>
                </td>
                <td>
                    <div class="employee-name">
                        <div class="employee-avatar">${avatarLetter}</div>
                        <span>${escapeHtml(employee.fullname || employee.name || '-')}</span>
                    </div>
                </td>
                <td>
                    <span class="role-badge ${employee.role || 'ORDER'}">
                        ${escapeHtml(employee.role || 'N/A')}
                    </span>
                </td>
                <td>${escapeHtml(employee.email || '-')}</td>
                <td>${escapeHtml(employee.phone || '-')}</td>
                <td>
                    <span class="salary-display">${salary}</span>
                </td>
                <td>
                    <span class="date-display">${hireDate}</span>
                </td>
                <td>
                    <button class="btn-edit" onclick="openEmployeeModal('edit', ${escapeJson(employee)})" title="Sửa">
                        ✏️ Sửa
                    </button>
                    <button class="btn-delete" onclick="handleDeleteEmployee(${employee.id})" title="Xóa">
                        🗑️ Xóa
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('employeesTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có nhân viên nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalEmployees').textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openEmployeeModal(mode, employee = null) {
    currentMode = mode;
    const modal = document.getElementById('employeeModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('employeeForm');
    const passwordField = document.getElementById('password');

    // Reset form
    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm nhân viên mới';
        document.getElementById('employeeId').value = '';
        currentEmployeeId = null;
        passwordField.required = true;
        passwordField.style.display = 'block';
    } else if (mode === 'edit' && employee) {
        modalTitle.textContent = 'Sửa thông tin nhân viên';
        document.getElementById('employeeId').value = employee.id || '';
        document.getElementById('username').value = employee.username || '';
        document.getElementById('password').value = ''; // Don't pre-fill password
        document.getElementById('fullname').value = employee.fullname || employee.name || '';
        document.getElementById('email').value = employee.email || '';
        document.getElementById('phone').value = employee.phone || '';
        document.getElementById('role').value = employee.role || '';
        document.getElementById('salary').value = employee.salary || '';
        document.getElementById('createdAt').value = formatDateForInput(employee.createdAt) || '';
        document.getElementById('address').value = employee.address || '';
        currentEmployeeId = employee.id;

        // Password is optional when editing
        passwordField.required = false;
        // Optionally hide password field for edit mode
        // passwordField.style.display = 'none';
    }

    modal.classList.add('active');
}

function closeEmployeeModal() {
    const modal = document.getElementById('employeeModal');
    modal.classList.remove('active');
    document.getElementById('employeeForm').reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const employeeId = document.getElementById('employeeId').value;
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const fullname = document.getElementById('fullname').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const role = document.getElementById('role').value.trim();
    const salary = parseFloat(document.getElementById('salary').value);
    const createdAt = document.getElementById('createdAt').value;
    const address = document.getElementById('address').value.trim();

    // Validation
    if (!username) {
        alert('Username không được để trống!');
        return;
    }

    if (currentMode === 'add' && !password) {
        alert('Mật khẩu không được để trống!');
        return;
    }

    if (!fullname) {
        alert('Họ tên không được để trống!');
        return;
    }

    if (!email || !isValidEmail(email)) {
        alert('Email không hợp lệ!');
        return;
    }

    if (!phone) {
        alert('Số điện thoại không được để trống!');
        return;
    }

    if (!role) {
        alert('Vai trò không được để trống!');
        return;
    }

    if (isNaN(salary) || salary < 0) {
        alert('Lương phải là số dương!');
        return;
    }

    if (!createdAt) {
        alert('Ngày vào làm không được để trống!');
        return;
    }

    const payload = {
        username,
        fullname,
        email,
        phone,
        role,
        salary,
        createdAt,
        address
    };

    // Only include password if provided
    if (password) {
        payload.password = password;
    }

    try {
        let url = EMPLOYEES_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && employeeId) {
            url += `/${employeeId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        alert(currentMode === 'add' ? 'Thêm nhân viên thành công!' : 'Cập nhật nhân viên thành công!');

        closeEmployeeModal();
        fetchAndRenderEmployees(); // Refresh list
    } catch (error) {
        console.error('Error submitting form:', error);
        alert(`Có lỗi xảy ra: ${error.message || 'Vui lòng thử lại!'}`);
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteEmployee(employeeId) {
    if (!confirm('Bạn có chắc chắn muốn xóa nhân viên này không?')) {
        return;
    }

    try {
        const response = await fetch(`${EMPLOYEES_ENDPOINT}/${employeeId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        alert('Xóa nhân viên thành công!');
        fetchAndRenderEmployees(); // Refresh list
    } catch (error) {
        console.error('Error deleting employee:', error);
        alert(`Có lỗi xảy ra: ${error.message || 'Vui lòng thử lại!'}`);
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderEmployees(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (allEmployees.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    // Prepare CSV data
    const headers = ['STT', 'Username', 'Họ tên', 'Email', 'Số điện thoại', 'Vai trò', 'Lương', 'Ngày vào làm', 'Địa chỉ'];
    const rows = allEmployees.map((emp, idx) => [
        idx + 1,
        emp.username,
        emp.fullname || emp.name,
        emp.email,
        emp.phone,
        emp.role,
        emp.salary,
        formatDate(emp.createdAt),
        emp.address || '-'
    ]);

    // Create CSV
    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
        csv += row.map(cell => `"${cell}"`).join(',') + '\n';
    });

    // Download CSV
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `employees_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    alert('Xuất Excel thành công!');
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

function escapeJson(obj) {
    try {
        return JSON.stringify(obj).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    } catch {
        return '{}';
    }
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function formatCurrency(value) {
    if (typeof value !== 'number') {
        value = parseFloat(value);
    }
    if (isNaN(value)) return '0 VND';
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(value);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('vi-VN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    } catch {
        return dateString;
    }
}

function formatDateForInput(dateString) {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch {
        return '';
    }
}
