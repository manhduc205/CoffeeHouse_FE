# Coffee House Admin Dashboard - Frontend Microservices

## 📋 Tổng Quan

Dự án chuyển đổi từ PHP (MVC truyền thống) sang kiến trúc **Microservices** với Frontend thuần **HTML/CSS/JavaScript (ES6+)** kết nối Backend **Spring Boot**.

## 🎯 Mục Tiêu

- ✅ Xây dựng giao diện quản lý Admin Dashboard hoàn toàn mới
- ✅ Loại bỏ tất cả PHP code, sử dụng JavaScript thuần để xử lý
- ✅ Kết nối với Spring Boot Backend qua REST API
- ✅ Maintain Matcha Green UI Theme (consistent design)
- ✅ Responsive design (Mobile-friendly)

## 📁 Cấu Trúc Folder

```
AdminDashBoard/
├── index.html                 # Main entry point (MasterLayout)
├── MasterLayout.js            # Navigation controller
├── Categories/                # Danh mục quản lý
│   ├── Categories.html
│   ├── Categories.css
│   └── Categories.js
├── Products/                  # Sản phẩm quản lý
│   ├── Products.html
│   ├── Products.css
│   └── Products.js
├── Customers/                 # Khách hàng quản lý
│   ├── Customers.html
│   ├── Customers.css
│   └── Customers.js
├── Employees/                 # Nhân viên quản lý
│   ├── Employees.html
│   ├── Employees.css
│   └── Employees.js
├── Orders/                    # Đơn hàng quản lý
├── Vouchers/                  # Khuyến mãi quản lý
├── Ingredients/               # Nguyên liệu quản lý
├── Recipe/                    # Công thức / Tài liệu
├── InventoryImports/          # Nhập kho
├── InventoryCheck/            # Kiểm kho
├── Reports/                   # Báo cáo tài chính
├── ProductReports/            # Báo cáo sản phẩm
└── InventoryCheckMonth/       # Báo cáo thất thoát hàng tháng
```

## 🚀 Các Modules Đã Hoàn Thành

| Module | Status | HTML | CSS | JS | Tính Năng |
|--------|--------|------|-----|----|----------|
| **Categories** | ✅ | ✓ | ✓ | ✓ | CRUD, Search, Modal form |
| **Products** | ✅ | ✓ | ✓ | ✓ | CRUD, Multi-size pricing, Image upload, 2 modals |
| **Customers** | ✅ | ✓ | ✓ | ✓ | Edit/Delete, Points tracking, Search |
| **Employees** | ✅ | ✓ | ✓ | ✓ | CRUD, Form grid 2-col, Role management, Salary tracking |
| **Orders** | ⏳ | ✓ | ✓ | ✓ | Status tracking (7 types), Payment status, Details modal |
| **Vouchers** | ⏳ | ✓ | ✓ | ✓ | Discount types (FIXED/%), Point redemption |
| **Ingredients** | ⏳ | ✓ | ✓ | ✓ | Simple CRUD, Unit management |
| **Recipe** | ⏳ | ✓ | ✓ | ✓ | Ingredient linking, Product management |
| **InventoryImports** | ⏳ | ✓ | ✓ | ✓ | Supplier tracking, Unit pricing |
| **InventoryCheck** | ⏳ | ✓ | ✓ | ✓ | Expected vs Actual qty, Loss tracking |
| **Reports** | ⏳ | ✓ | ✓ | ✓ | Sales summary, Revenue tracking (Display-only) |
| **ProductReports** | ⏳ | ✓ | ✓ | ✓ | Product analytics, Sales ranking |
| **InventoryCheckMonth** | ⏳ | ✓ | ✓ | ✓ | Monthly loss tracking |

**Total: 4 ✅ | 9 ⏳ (In progress)**

## 🎨 Design System

### Color Palette (Matcha Green Theme)
- **Primary:** `#b6da9f` (Matcha Green)
- **Primary Dark:** `#9fc885`
- **Primary Darker:** `#8ab670`
- **Success:** `#48bb78` (Green)
- **Danger:** `#f56565` (Red)
- **Info:** `#63b3ed` (Blue)
- **Background:** `#f5f7f5` (Light Gray)
- **Text Dark:** `#2d3748`
- **Text Light:** `#718096`

### Typography
- **Font Family:** Inter, sans-serif
- **Font Weights:** 400, 500, 600, 700, 800, 900

### Component Patterns

#### Button Styles
- `.btn-primary` - Matcha gradient button
- `.btn-edit` - Light green edit button
- `.btn-delete` - Red delete button
- `.btn-info` - Blue info button
- `.btn-secondary` - Gray secondary button

#### Modal Pattern
```javascript
// Open modal
openModuleModal('add', data)    // mode: 'add' or 'edit'
openModuleModal('edit', object)

// Close modal
closeModuleModal()

// Form submission
handleFormSubmit(e)  // POST (add) or PUT (edit)
```

#### Table Pattern
```html
<table class="data-table">
  <thead>
    <tr>
      <th>Column 1</th>
      ...
    </tr>
  </thead>
  <tbody id="dataTableBody">
    <!-- Rendered by JavaScript -->
  </tbody>
</table>
```

## 🔗 API Integration

### Base URL
```javascript
const API_BASE_URL = 'http://localhost:8080/api';
```

### API Endpoints Pattern
- `GET /api/{resource}?search=keyword` - List with search
- `GET /api/{resource}/{id}` - Get single item
- `POST /api/{resource}` - Create new item
- `PUT /api/{resource}/{id}` - Update item
- `DELETE /api/{resource}/{id}` - Delete item

### Example: Categories API
```javascript
// Fetch categories
const response = await fetch('http://localhost:8080/api/categories?search=keyword');
const data = await response.json();

// Create category
const response = await fetch('http://localhost:8080/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '...', description: '...' })
});

// Update category
const response = await fetch('http://localhost:8080/api/categories/1', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '...', description: '...' })
});

// Delete category
const response = await fetch('http://localhost:8080/api/categories/1', {
    method: 'DELETE'
});
```

## 📱 Navigation

### Sidebar Menu Items
1. 🛒 **SẢN PHẨM** - Products management
2. 📦 **NGUYÊN LIỆU** - Ingredients management
3. 📋 **CÔNG THỨC** - Recipe/Formulas management
4. 📥 **NHẬP KHO** - Inventory imports
5. 📦 **ĐƠN HÀNG** - Orders management
6. 🏷️ **DANH MỤC** - Categories management
7. 👥 **NHÂN VIÊN** - Employees management
8. 👤 **KHÁCH HÀNG** - Customers management
9. 🎁 **KHUYẾN MÃI** - Vouchers management
10. 📋 **KIỂM KHO** - Inventory checks
11. 📊 **BÁO CÁO THU CHI** - Financial reports
12. 📈 **PHÂN TÍCH SẢN PHẨM** - Product analytics
13. 📊 **BÁO CÁO THẤT THOÁT** - Monthly inventory loss

## 🛠️ Development Guide

### Setup & Installation

1. **Clone Repository**
   ```bash
   git clone https://github.com/your-repo/CoffeeHouse_FE.git
   cd CoffeeHouse_FE
   ```

2. **No Build Required**
   - Just open `AdminDashBoard/index.html` in browser
   - Or serve with local server (recommended)

3. **Local Server** (Optional but recommended)
   ```bash
   # Using Python 3
   python -m http.server 8000
   # Visit: http://localhost:8000/AdminDashBoard/

   # Or using Node.js (http-server)
   npm install -g http-server
   http-server
   ```

### Module Development Pattern

Each module follows this structure:

1. **Module.html** - UI structure (static, no PHP)
2. **Module.css** - Styling (theme from admin-style.css)
3. **Module.js** - Logic (ES6+, API calls, event handlers)

### Creating a New Module

1. Create folder: `AdminDashBoard/ModuleName/`
2. Create files:
   ```
   ModuleName/
   ├── ModuleName.html
   ├── ModuleName.css
   └── ModuleName.js
   ```

3. Implement following template:
   - Include Sidebar + Header in HTML
   - Reference global `admin-style.css`
   - Include module-specific CSS
   - Initialize event listeners on DOMContentLoaded
   - Implement API calls (fetch)
   - Render data into table

4. Update `MasterLayout.js` module mapping:
   ```javascript
   const MODULES = {
       'module-name': {
           path: './ModuleName/ModuleName.html',
           title: 'MODULE TITLE'
       },
       ...
   };
   ```

## 📝 Best Practices

### 1. Security
- ✅ Escape HTML to prevent XSS: `escapeHtml(text)`
- ✅ Validate form inputs
- ✅ Use HTTPS in production
- ✅ Implement authentication/authorization (future)

### 2. Performance
- ✅ Load modules dynamically via iframe
- ✅ Minimize unnecessary re-renders
- ✅ Cache API responses where appropriate
- ✅ Lazy load resources

### 3. Code Quality
- ✅ Use ES6+ features
- ✅ Follow consistent naming conventions
- ✅ DRY principle (Don't Repeat Yourself)
- ✅ Comment complex logic
- ✅ Use const/let instead of var

### 4. UI/UX
- ✅ Consistent Matcha Green theme
- ✅ Responsive design (mobile-first)
- ✅ Clear error messages
- ✅ Loading states
- ✅ Confirmation dialogs for destructive actions

## 🧪 Testing

### Manual Testing Checklist
- [ ] Test on Desktop (Chrome, Firefox, Safari, Edge)
- [ ] Test on Tablet (iPad, Android)
- [ ] Test on Mobile (iPhone, Android phones)
- [ ] Test all CRUD operations
- [ ] Test search functionality
- [ ] Test form validation
- [ ] Test error handling (network errors, invalid data)
- [ ] Test XSS prevention
- [ ] Test with slow network (DevTools throttling)

### API Testing
- Use Postman or Insomnia to test endpoints
- Verify request/response formats
- Test edge cases (empty, null, wrong data types)

## 📦 Deployment

### Prerequisites
- Node.js or Python (for local server)
- Spring Boot Backend running on port 8080
- CORS enabled on backend

### Deploy to Production
```bash
# Build (optional - no build step needed for this project)
# Just copy files to web server

# Example with Docker
docker-compose up -d
```

## 🐛 Troubleshooting

### Issue: Modules not loading
- **Solution:** Check browser console for errors
- **Solution:** Verify `MasterLayout.js` module mapping
- **Solution:** Ensure iframe src paths are correct

### Issue: API calls failing
- **Solution:** Check backend is running on port 8080
- **Solution:** Verify CORS headers on backend
- **Solution:** Check network tab in DevTools

### Issue: Styles not applying
- **Solution:** Clear browser cache (Ctrl+Shift+Del)
- **Solution:** Verify CSS file paths
- **Solution:** Check for CSS conflicts

## 📚 Resources

- [MDN Web Docs](https://developer.mozilla.org/)
- [Fetch API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)
- [CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout)
- [ES6+ Features](https://es6.io/)

## 👥 Team

- **Frontend Developer:** Claude (AI)
- **UI/UX Design:** Matcha Green Theme
- **Project Manager:** [Your Team Name]

## 📄 License

[Your License Here]

## 🗓️ Timeline

- **Phase 1 ✅:** Categories, Products, Customers, Employees (4 modules)
- **Phase 2 ⏳:** Orders, Vouchers, Ingredients, Recipe, InventoryImports, InventoryCheck, Reports, ProductReports, InventoryCheckMonth (9 modules)
- **Phase 3:** Integration testing, Performance optimization, Security audit
- **Phase 4:** Deployment to production

---

**Last Updated:** 2026-03-20
**Status:** 31% Complete (4/13 modules finished)
