/**
 * Employees.js - Frontend Logic for Employees Management (HR)
 * Handles CRUD operations, modal management, search, and API integration
 */

import { fetchWithAuth } from '../../../utils/api.js';
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';
import { notifyFromApi, notifyMessage } from '../../../utils/notification.js';

// ========== API CONFIGURATION ==========
const EMPLOYEES_ENDPOINT = '/employees';
const ROLES_ENDPOINT = '/roles';

// ========== STATE ==========
let currentMode = 'add'; // 'add' or 'edit'
let currentEmployeeId = null;
let allEmployees = [];
let allRoles = [];
let displayedEmployees = [];
let currentSearchKeyword = '';

const employeesSection = document.getElementById('employees');

// ========== INITIALIZATION ==========
function initializeEmployeesPage() {
    initializeEventListeners();
    loadRolesForDropdown();
    fetchAndRenderEmployees();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeEmployeesPage);
} else {
    initializeEmployeesPage();
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    const searchInput = employeesSection?.querySelector('#searchInput') || document.getElementById('searchInput');
    const btnSearch = employeesSection?.querySelector('#btnSearch') || document.getElementById('btnSearch');

    // Modal Controls
    document.getElementById('btnAddEmployee')?.addEventListener('click', () => openEmployeeModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeEmployeeModal);
    document.getElementById('btnCancelModastaffl')?.addEventListener('click', closeEmployeeModal);

    // Form Submission
    document.getElementById('employeeForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    btnSearch?.addEventListener('click', handleSearch);
    searchInput?.addEventListener('keypress', (e) => {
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

// ========== LOAD ROLES DROPDOWN ==========fetchwi
async function loadRolesForDropdown() {
    try {
        const responseData = await fetchWithAuth(ROLES_ENDPOINT);
        const roles = responseData.data || responseData;
        allRoles = Array.isArray(roles) ? roles : [];
        populateRoleDropdown(allRoles);
    } catch (error) {
        console.error('Error loading roles:', error);
    }
}

function populateRoleDropdown(roles) {
    const roleSelect = document.getElementById('role');
    if (!roleSelect) return;

    // Clear existing options except the default
    roleSelect.innerHTML = '<option value="">-- Chọn vai trò --</option>';

    // Add roles
    roles.forEach(role => {
        // Assume you only want specific roles, or you can just add all that aren't CUSTOMER
        const option = document.createElement('option');
        const roleId = role.id || role;
        const roleName = role.name || role;
        option.value = roleId;
        option.textContent = roleName;
        roleSelect.appendChild(option);
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderEmployees() {
    try {
        const data = await fetchWithAuth(EMPLOYEES_ENDPOINT);
        
        // Handle both direct array and wrapped response
        allEmployees = Array.isArray(data) ? data : (data.data || data.content || []);
        applySearchAndRenderEmployees();
    } catch (error) {
        console.error('Error fetching employees:', error);
        displayedEmployees = [];
        showTableEmpty();
        updateTotalCount(0);
    }
}

function applySearchAndRenderEmployees() {
    displayedEmployees = filterEmployees(allEmployees, currentSearchKeyword);
    renderTable(displayedEmployees);
    updateTotalCount(displayedEmployees.length);
}

function filterEmployees(employees, keyword) {
    const normalizedKeyword = normalizeSearchText(keyword);
    if (!normalizedKeyword) {
        return employees;
    }

    return employees.filter((employee) => {
        const displayName = employee.fullName || employee.fullname || employee.name || '';
        return normalizeSearchText(displayName).includes(normalizedKeyword);
    });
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
        const displayName = employee.fullName || employee.fullname || employee.name || '-';
        const salary = employee.salary ? formatCurrency(employee.salary) : '0 VND';
        const hireDate = employee.hireDate || employee.createdAt ? formatDate(employee.hireDate || employee.createdAt) : '-';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <strong>${escapeHtml(employee.username || '-')}</strong>
                </td>
                <td>
                    <span>${escapeHtml(displayName)}</span>
                </td>
                <td>
                    <span class="role-badge ${employee.roleName || employee.role || 'ORDER'}">
                        ${escapeHtml(employee.roleName || employee.role || 'N/A')}
                    </span>
                </td>
                <td>${escapeHtml(employee.email || '-')}</td>
                <td>${escapeHtml(getDisplayPhone(employee) || '-')}</td>
                <td>
                    <span class="salary-display">${salary}</span>
                </td>
                <td>
                    <span class="date-display">${hireDate}</span>
                </td>
                <td>
                    <button class="btn-edit" onclick="window.openEmployeeModal('edit', ${escapeJson(employee)})" title="Sửa">
                        ✏️ Sửa
                    </button>
                    <button class="btn-delete" onclick="window.handleDeleteEmployee(${employee.id})" title="Xóa">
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

// ========== SUBMIT & UTILITY FUNCTIONS ==========
window.openEmployeeModal = openEmployeeModal;
window.handleDeleteEmployee = handleDeleteEmployee;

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
        document.getElementById('fullname').value = employee.fullName || employee.fullname || employee.name || '';
        document.getElementById('email').value = employee.email || '';
        document.getElementById('phone').value = getDisplayPhone(employee);
        document.getElementById('role').value = employee.roleId || employee.role || '';
        document.getElementById('salary').value = employee.salary || '';
        document.getElementById('createdAt').value = formatDateForInput(employee.hireDate || employee.createdAt) || '';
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
    const phoneNumber = document.getElementById('phone').value.trim();
    const roleId = document.getElementById('role').value;
    const salary = parseFloat(document.getElementById('salary').value);
    const createdAt = document.getElementById('createdAt').value;
    const address = document.getElementById('address').value.trim();

    // Validation
    if (!username) {
        notifyMessage('Username không được để trống!', 400);
        return;
    }

    if (currentMode === 'add' && !password) {
        notifyMessage('Mật khẩu không được để trống!', 400);
        return;
    }

    if (!fullname) {
        notifyMessage('Họ tên không được để trống!', 400);
        return;
    }

    if (!email || !isValidEmail(email)) {
        notifyMessage('Email không hợp lệ!', 400);
        return;
    }

    if (!phoneNumber) {
        notifyMessage('Số điện thoại không được để trống!', 400);
        return;
    }

    if (!/^\d{10,11}$/.test(phoneNumber)) {
        notifyMessage('Số điện thoại phải có 10-11 chữ số!', 400);
        return;
    }

    if (!roleId) {
        notifyMessage('Vai trò không được để trống!', 400);
        return;
    }

    if (isNaN(salary) || salary < 0) {
        notifyMessage('Lương phải là số dương!', 400);
        return;
    }

    if (!createdAt) {
        notifyMessage('Ngày vào làm không được để trống!', 400);
        return;
    }

    const payload = {
        username,
        fullName: fullname,
        email,
        phoneNumber,
        idRole: parseInt(roleId), // Updated to use idRole as per request
        salary,
        hireDate: createdAt,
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

        const data = await fetchWithAuth(url, {
            method: method,
            body: JSON.stringify(payload)
        });

        notifyFromApi({
            status: data?.status || data?.code || 200,
            message: data?.message || (currentMode === 'add' ? 'Thêm nhân viên thành công!' : 'Cập nhật nhân viên thành công!')
        }, currentMode === 'add' ? 'Thêm nhân viên thành công!' : 'Cập nhật nhân viên thành công!', { fallbackStatus: 200 });

        closeEmployeeModal();
        fetchAndRenderEmployees(); // Refresh list
    } catch (error) {
        console.error('Error submitting form:', error);
        notifyFromApi(error, 'Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteEmployee(employeeId) {
    if (!confirm('Bạn có chắc chắn muốn xóa nhân viên này không?')) {
        return;
    }

    try {
        await fetchWithAuth(`${EMPLOYEES_ENDPOINT}/${employeeId}`, {
            method: 'DELETE'
        });

        notifyFromApi({ status: 200, message: 'Xóa nhân viên thành công!' }, 'Xóa nhân viên thành công!', { fallbackStatus: 200 });
        fetchAndRenderEmployees(); // Refresh list
    } catch (error) {
        console.error('Error deleting employee:', error);
        notifyFromApi(error, 'Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const searchInput = employeesSection?.querySelector('#searchInput') || document.getElementById('searchInput');
    const keyword = searchInput?.value?.trim() || '';
    currentSearchKeyword = keyword;
    applySearchAndRenderEmployees();
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!allEmployees || allEmployees.length === 0) {
        notifyMessage('Không có dữ liệu để xuất!', 400);
        return;
    }

    exportToExcel({
        filename: 'quan-ly-nhan-vien',
        sheetName: 'Nhân Viên',
        title: 'DANH SÁCH NHÂN VIÊN – COFFEEHOUSE',
        headers: ['STT', 'Username', 'Họ Tên', 'Email', 'Số Điện Thoại', 'Vai Trò', 'Lương', 'Ngày Vào Làm', 'Địa Chỉ'],
        rows: allEmployees.map((emp, idx) => [
            idx + 1,
            emp.username || '-',
            emp.fullName || emp.fullname || emp.name || '-',
            emp.email || '-',
            getDisplayPhone(emp) || '-',
            emp.roleName || emp.role || 'N/A',
            emp.salary || 0,
            formatDateVN(emp.hireDate || emp.createdAt),
            emp.address || '-'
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

function getDisplayPhone(employee) {
    // Chỉ lấy username làm SĐT nếu username toàn chữ số và có độ dài hợp lệ (9-11 số)
    const usernameAsPhone = (employee?.username && /^\d{9,11}$/.test(employee.username)) ? employee.username : '';
    const rawPhone = employee?.phoneNumber ?? employee?.phone ?? usernameAsPhone;
    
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
