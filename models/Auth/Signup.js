/**
 * Signup.js - Frontend Logic for User Registration
 * Handles form validation, API integration, and signup process
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080';
const REGISTER_ENDPOINT = `${API_BASE_URL}/users`;

// ========== DOM ELEMENTS ==========
const signupForm = document.getElementById('signupForm');
const fullnameInput = document.getElementById('fullName') || document.getElementById('fullname');
const phoneInput = document.getElementById('phone');
const emailInput = document.getElementById('email');
const addressInput = document.getElementById('address');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirmPassword');
const termsCheckbox = document.getElementById('terms');
const togglePassword1Btn = document.getElementById('togglePassword1');
const togglePassword2Btn = document.getElementById('togglePassword2');
const alertBox = document.getElementById('alertBox');

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    checkExistingToken();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Form submission
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }

    // Password visibility toggles
    if (togglePassword1Btn) {
        togglePassword1Btn.addEventListener('click', () => togglePasswordVisibility(passwordInput, togglePassword1Btn));
    }

    if (togglePassword2Btn) {
        togglePassword2Btn.addEventListener('click', () => togglePasswordVisibility(confirmPasswordInput, togglePassword2Btn));
    }

    // Real-time validation
    if (emailInput) {
        emailInput.addEventListener('blur', validateEmail);
    }

    if (passwordInput) {
        passwordInput.addEventListener('input', validatePasswordStrength);
    }

    if (confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', validatePasswordMatch);
    }
}

// ========== PASSWORD VISIBILITY TOGGLE ==========
function togglePasswordVisibility(input, button) {
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';

    const icon = button.querySelector('i');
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

// ========== VALIDATION FUNCTIONS ==========
function validateEmail() {
    const email = emailInput.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email) {
        emailInput.classList.remove('error');
        return true;
    }

    if (!emailRegex.test(email)) {
        emailInput.classList.add('error');
        return false;
    }

    emailInput.classList.remove('error');
    return true;
}

function validatePasswordStrength() {
    const password = passwordInput.value;

    if (password.length < 6) {
        passwordInput.classList.add('error');
        return false;
    }

    passwordInput.classList.remove('error');
    return true;
}

function validatePasswordMatch() {
    if (passwordInput.value !== confirmPasswordInput.value) {
        confirmPasswordInput.classList.add('error');
        return false;
    }

    confirmPasswordInput.classList.remove('error');
    return true;
}

function validatePhone() {
    const phone = phoneInput.value.trim();
    const phoneRegex = /^[0-9]{10,11}$/;
    return phoneRegex.test(phone);
}

// ========== SIGNUP HANDLER ==========
async function handleSignup(e) {
    e.preventDefault();

    // Validate all fields
    const errors = validateAllFields();

    if (errors.length > 0) {
        showAlert(errors.join('<br>'), 'error');
        return;
    }

    try {
        // Set loading state
        const submitBtn = signupForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.classList.add('loading');

        // Prepare data
        const signupData = {
            fullName: fullnameInput.value.trim(),
            phone: phoneInput.value.trim(),
            email: emailInput.value.trim(),
            address: addressInput.value.trim(),
            username: usernameInput.value.trim(),
            password: passwordInput.value,
            userType: 'customer'
        };

        // Make API call
        const response = await fetch(REGISTER_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(signupData)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        // Store auth token and user data
        if (data.token) {
            sessionStorage.setItem('authToken', data.token);
            sessionStorage.setItem('user', JSON.stringify(data.user || signupData));
            sessionStorage.setItem('userType', 'customer');

            showAlert('Đăng ký thành công! Đang chuyển hướng...', 'success');

            // Redirect after 1 second
            setTimeout(() => {
                window.location.href = '../UserDashBoard/index.html';
            }, 1000);
        } else {
            throw new Error('No token received from server');
        }
    } catch (error) {
        console.error('Signup error:', error);
        showAlert(error.message || 'Đăng ký thất bại. Vui lòng thử lại.', 'error');

        // Remove loading state
        const submitBtn = signupForm.querySelector('button[type="submit"]');
        submitBtn.disabled = false;
        submitBtn.classList.remove('loading');
    }
}

// ========== VALIDATION HELPER ==========
function validateAllFields() {
    const errors = [];

    // Fullname
    if (!fullnameInput.value.trim()) {
        errors.push('Vui lòng nhập họ và tên');
    }

    // Phone
    if (!phoneInput.value.trim()) {
        errors.push('Vui lòng nhập số điện thoại');
    } else if (!validatePhone()) {
        errors.push('Số điện thoại không hợp lệ (10-11 chữ số)');
    }

    // Email
    if (!emailInput.value.trim()) {
        errors.push('Vui lòng nhập email');
    } else if (!validateEmail()) {
        errors.push('Email không hợp lệ');
    }

    // Address
    if (!addressInput.value.trim()) {
        errors.push('Vui lòng nhập địa chỉ');
    }

    // Username
    if (!usernameInput.value.trim()) {
        errors.push('Vui lòng nhập tên đăng nhập');
    } else if (usernameInput.value.trim().length < 3) {
        errors.push('Tên đăng nhập phải có ít nhất 3 ký tự');
    }

    // Password
    if (!passwordInput.value) {
        errors.push('Vui lòng nhập mật khẩu');
    } else if (!validatePasswordStrength()) {
        errors.push('Mật khẩu phải có ít nhất 6 ký tự');
    }

    // Confirm Password
    if (!confirmPasswordInput.value) {
        errors.push('Vui lòng xác nhận mật khẩu');
    } else if (!validatePasswordMatch()) {
        errors.push('Mật khẩu xác nhận không khớp');
    }

    // Terms
    if (!termsCheckbox.checked) {
        errors.push('Vui lòng đồng ý với Điều khoản dịch vụ');
    }

    return errors;
}

// ========== CHECK EXISTING TOKEN ==========
function checkExistingToken() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');

    // If user is already logged in, redirect them
    if (token && userType) {
        window.location.href = '../UserDashBoard/index.html';
    }
}

// ========== ALERT HELPER ==========
function showAlert(message, type = 'info') {
    // Clear existing alerts
    alertBox.innerHTML = '';

    // Create alert element
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.setAttribute('role', 'alert');
    alertDiv.innerHTML = message;

    // Add to alert box
    alertBox.appendChild(alertDiv);

    // Auto-remove success alerts after 3 seconds
    if (type === 'success') {
        setTimeout(() => {
            alertDiv.remove();
        }, 3000);
    }

    // Scroll to alert
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
