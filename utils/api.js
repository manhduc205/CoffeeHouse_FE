import { BASE_URL } from './config.js';

/**
 * Hàm gọi API không đính kèm JWT (Dùng cho Public endpoints: Login, Đăng ký, etc.)
 * @param {string} endpoint - API endpoint (ví dụ: '/auth/login')
 * @param {object} options - Cấu hình fetch bổ sung (method, body, headers...)
 */
export async function fetchWithoutAuth(endpoint, options = {}) {
    try {
        const url = `${BASE_URL}${endpoint}`;
        
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || `HTTP error! status: ${response.status}`);
        }

        return data;
    } catch (error) {
        console.error(`Error calling ${endpoint}:`, error);
        throw error; // Quăng lỗi ra để phía gọi xử lý (ví dụ: hiển thị thông báo)
    }
}

/**
 * Hàm gọi API có đính kèm JWT (Dùng cho Protected endpoints)
 * @param {string} endpoint - API endpoint (ví dụ: '/users/1')
 * @param {object} options - Cấu hình fetch bổ sung (method, body, headers...)
 */
export async function fetchWithAuth(endpoint, options = {}) {
    try {
        const token = localStorage.getItem('authToken');
        const url = `${BASE_URL}${endpoint}`;

        const defaultHeaders = {
            'Content-Type': 'application/json',
        };

        // Đính kèm token nếu cần
        if (token) {
            defaultHeaders['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...options.headers,
            },
        });

        // Xử lý logic JWT token hết hạn tại đây (nếu có Refresh Token có thể gọi làm mới, hoặc redirect login)
        if (response.status === 401) {
            console.error('Unauthorized - Token expired or invalid');
            // Ví dụ logout cục bộ:
            // localStorage.removeItem('authToken');
            // window.location.href = '/models/Auth/Login.html';
            throw new Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || `HTTP error! status: ${response.status}`);
        }

        return data;
    } catch (error) {
        console.error(`Error calling ${endpoint} (Auth):`, error);
        throw error;
    }
}

// ================= API ENDPOINTS =================

/**
 * Đăng nhập (Sử dụng fetch không cần auth)
 * 
 * LoginRequest { username, password }
 * 
 * @param {object} loginRequest - Object chứa username và password
 */
export async function loginApi(loginRequest) {
    return await fetchWithoutAuth('/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginRequest)
    });
}

