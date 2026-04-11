/**
 * Login.js - Frontend Logic for User Authentication
 * Handles login/signup navigation, form validation, and API integration
 */

import { loginApi, fetchWithAuth } from '../../utils/api.js';

// ========== DOM ELEMENTS ==========
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const togglePasswordBtn = document.getElementById('togglePassword');
const rememberCheckbox = document.getElementById('remember');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    restoreRememberedUsername();
    checkExistingToken();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Password visibility toggle
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
    }

    if (loginBtn) {
        loginBtn.addEventListener('click', loginAs);
    }

    if (registerBtn) {
        registerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleRegister();
        });
    }

    // Enter key to submit
    if (loginForm) {
        loginForm.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                loginAs();
            }
        });
    }
}

// ========== PASSWORD VISIBILITY TOGGLE ==========
function togglePasswordVisibility() {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';

    const icon = togglePasswordBtn.querySelector('i');
    if (icon) {
        if (isPassword) {
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
        } else {
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
        }
    }
}

// ========== LOGIN HANDLER ==========
async function loginAs() {
    // Validate form
    if (!usernameInput.value.trim()) {
        showAlert('Vui lòng nhập tên đăng nhập', 'error');
        usernameInput.focus();
        return;
    }

    if (!passwordInput.value) {
        showAlert('Vui lòng nhập mật khẩu', 'error');
        passwordInput.focus();
        return;
    }

    try {
        // Set loading state
        const buttons = document.querySelectorAll('.btn-login');
        buttons.forEach(btn => {
            btn.disabled = true;
            btn.classList.add('loading');
        });

        // Make API call
        const responseData = await loginApi({
            username: usernameInput.value.trim(),
            password: passwordInput.value
        });

        // Store auth token and user data
        if (responseData.success && responseData.data) {
            const token = responseData.data;
            sessionStorage.setItem('authToken', token);

            // Giải mã JWT để lấy authorities
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            const decodedToken = JSON.parse(jsonPayload);

            const authorities = decodedToken.authorities || [];
            let determinedUserType = 'customer'; // mặc định

            if (authorities.includes('ADMIN')) {
                determinedUserType = 'admin';
            } else if (authorities.includes('USER')) {
                determinedUserType = 'customer'; // Hoặc 'user' tùy bạn map ở hàm chuyển hướng
            }
            else if (authorities.includes('STAFF')){
                determinedUserType = 'employee';
            }
            else if (authorities.includes('SHIPPER')) {
                determinedUserType = 'shipper';
            }
            else if (authorities.includes('BARISTA')) {
                determinedUserType = 'barista';
            }

            const fallbackUser = {
                username: decodedToken.sub,
                id: decodedToken.id,
                role: determinedUserType
            };

            let resolvedUser = fallbackUser;
            try {
                const meResponse = await fetchWithAuth('/users/me');
                const profile = (meResponse && meResponse.success) ? meResponse.data : (meResponse?.data || meResponse);
                if (profile && typeof profile === 'object') {
                    resolvedUser = { ...fallbackUser, ...profile, role: determinedUserType };
                }
            } catch (profileError) {
                console.warn('Không thể lấy thông tin /users/me ngay sau login, dùng dữ liệu fallback từ token.', profileError);
            }

            sessionStorage.setItem('user', JSON.stringify(resolvedUser));
            sessionStorage.setItem('userType', determinedUserType);

            // Remember username if checkbox is checked
            if (rememberCheckbox.checked) {
                localStorage.setItem('rememberedUsername', usernameInput.value);
            } else {
                localStorage.removeItem('rememberedUsername');
            }

            showAlert(responseData.message || 'Đăng nhập thành công! Đang chuyển hướng...', 'success');

            // Redirect based on user type
            setTimeout(() => {
                redirectToAppropriatePages(determinedUserType);
            }, 500);
        } else {
            throw new Error(responseData.message || 'Đăng nhập thất bại.');
        }
    } catch (error) {
        console.error('Login error:', error);
        showAlert(error.message || 'Đăng nhập thất bại. Vui lòng thử lại.', 'error');

        // Remove loading state
        const buttons = document.querySelectorAll('.btn-login');
        buttons.forEach(btn => {
            btn.disabled = false;
            btn.classList.remove('loading');
        });
    }
}

// ========== REDIRECT TO APPROPRIATE PAGES ==========
function redirectToAppropriatePages(userType) {
    const redirectMap = {
        customer: '../UserDashBoard/index.html',
        employee: '../EmployeeDashBoard/MasterLayout.html',
        barista: '../BaristaDashBoard/BaristaDashLayout.html',
        shipper: '../ShipperDashBoard/ShipperLayout.html',
        admin: '../AdminDashBoard/AdminLayout.html'
    };

    const redirectPath = redirectMap[userType] || '../UserDashBoard/index.html';
    window.location.href = redirectPath;
}

// ========== SIGNUP NAVIGATION ==========
function handleRegister() {
    window.location.href = './Signup.html';
}

// ========== RESTORE REMEMBERED USERNAME ==========
function restoreRememberedUsername() {
    const rememberedUsername = localStorage.getItem('rememberedUsername');
    if (rememberedUsername) {
        usernameInput.value = rememberedUsername;
        rememberCheckbox.checked = true;
    }
}

// ========== CHECK EXISTING TOKEN ==========
function checkExistingToken() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');

    // If user is already logged in, redirect them
    if (token && userType) {
        // Give them 1 second to see the page
        setTimeout(() => {
            redirectToAppropriatePages(userType);
        }, 500);
    }
}

// ========== ALERT HELPER ==========
function showAlert(message, type = 'info') {
    // Remove existing alerts
    const existingAlerts = document.querySelectorAll('.alert');
    existingAlerts.forEach(alert => alert.remove());

    // Create alert element
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} show`;
    alertDiv.setAttribute('role', 'alert');
    alertDiv.textContent = message;

    // Insert at the top of the form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.parentNode.insertBefore(alertDiv, loginForm);
    }

    // Auto-remove success alerts after 3 seconds
    if (type === 'success') {
        setTimeout(() => {
            alertDiv.remove();
        }, 3000);
    }
}

// ========== LOGOUT HELPER ==========
function logout() {
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('userType');
    window.location.href = './Login.html';
}
