/**
 * Signup.js - Frontend Logic for User Registration
 * Handles form validation, API integration, and signup process
 */

import { fetchWithoutAuth } from '../../utils/api.js';
import { showNotification } from '../../utils/notification.js';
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
// const alertBox = document.getElementById('alertBox'); // No longer needed as we use global notifications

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
        showNotification({ message: errors.join('<br>') }, 'error');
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
        const responseData = await fetchWithoutAuth('/users', {
            method: 'POST',
            body: JSON.stringify(signupData)
        });

        // Store auth token and user data if included (auto-login support)
        if (responseData.success) {
            if (responseData.data && responseData.data.token) {
                const token = responseData.data.token;
                sessionStorage.setItem('authToken', token);
                sessionStorage.setItem('user', JSON.stringify(responseData.data.user || signupData));
                sessionStorage.setItem('userType', 'customer');

                showNotification('Đăng ký thành công! Đang chuyển hướng...', 'success');

                // Redirect after 1 second
                setTimeout(() => {
                    window.location.href = '../UserDashBoard/index.html';
                }, 1000);
            } else {
                showNotification('Đăng ký thành công! Vui lòng đăng nhập.', 'success');
                
                // Redirect to login after 2 seconds
                setTimeout(() => {
                    window.location.href = './Login.html';
                }, 2000);
            }
        } else {
            throw new Error(responseData.message || 'Đăng ký thất bại.');
        }
    } catch (error) {
        console.error('Signup error:', error);
        showNotification(error, 'error', 'Đăng ký thất bại. Vui lòng thử lại.');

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

// Local showAlert removed in favor of global showNotification
