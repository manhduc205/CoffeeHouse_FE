/**
 * Login.js - Frontend Logic for User Authentication
 * Handles login/signup navigation, form validation, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const LOGIN_ENDPOINT = `${API_BASE_URL}/auth/login`;

// ========== DOM ELEMENTS ==========
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const userTypeInput = document.getElementById('userType');
const togglePasswordBtn = document.getElementById('togglePassword');
const rememberCheckbox = document.getElementById('remember');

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

    // Enter key to submit
    if (loginForm) {
        loginForm.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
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
async function loginAs(userType) {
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

    // Set user type
    userTypeInput.value = userType;

    try {
        // Set loading state
        const buttons = document.querySelectorAll('.btn-login');
        buttons.forEach(btn => {
            btn.disabled = true;
            btn.classList.add('loading');
        });

        // Make API call
        const response = await fetch(LOGIN_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                username: usernameInput.value.trim(),
                password: passwordInput.value,
                userType: userType
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        // Store auth token and user data
        if (data.token) {
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('user', JSON.stringify(data.user || { userType }));
            localStorage.setItem('userType', userType);

            // Remember username if checkbox is checked
            if (rememberCheckbox.checked) {
                localStorage.setItem('rememberedUsername', usernameInput.value);
            } else {
                localStorage.removeItem('rememberedUsername');
            }

            showAlert('Đăng nhập thành công! Đang chuyển hướng...', 'success');

            // Redirect based on user type
            setTimeout(() => {
                redirectToAppropriatePages(userType);
            }, 500);
        } else {
            throw new Error('No token received from server');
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
        employee: '../EmployeeDashBoard/index.html',
        bartender: '../BaristaDashBoard/index.html',
        shipper: '../ShipperDashBoard/index.html',
        admin: '../AdminDashBoard/index.html'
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
    const token = localStorage.getItem('authToken');
    const userType = localStorage.getItem('userType');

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
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    window.location.href = './Login.html';
}
