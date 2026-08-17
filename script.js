// Thay URL bằng URL Apps Script từ Google Sheet của bạn
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwICMxnLbxoG633HyOF1lPwMB1OhCVnF3e5MqGC5EPMNXQDgzyhK4gQGTh2uobSrIOd/exec";

let webData = [];
let currentCategory = 'all';

// Trạng thái xác thực: chỉ nhập mật khẩu 1 lần cho toàn bộ thao tác
let appPassword = "";
let isUnlocked = false;
let pendingAction = null; // callback chạy sau khi mở khóa

// Element DOM
const webGrid = document.getElementById('web-grid');
const searchInput = document.getElementById('search-input');
const categoryContainer = document.getElementById('category-container');
const themeToggle = document.getElementById('theme-toggle');
const totalStats = document.getElementById('total-stats');
const toast = document.getElementById('toast');

// Modal Elements
const modalAdd = document.getElementById('modal-add');
const btnOpenModal = document.getElementById('btn-open-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelModal = document.getElementById('btn-cancel-modal');
const formAddLink = document.getElementById('form-add-link');

// Modal Xóa Link Elements
const modalDelete = document.getElementById('modal-delete');
const btnCloseDelete = document.getElementById('btn-close-delete');
const btnCancelDelete = document.getElementById('btn-cancel-delete');
const formDeleteLink = document.getElementById('form-delete-link');
const deleteTarget = document.getElementById('delete-target');
const btnConfirmDelete = document.getElementById('btn-confirm-delete');

// Modal Xác Thực Elements
const modalAuth = document.getElementById('modal-auth');
const formAuth = document.getElementById('form-auth');
const btnCloseAuth = document.getElementById('btn-close-auth');
const btnCancelAuth = document.getElementById('btn-cancel-auth');
const authToggle = document.getElementById('auth-toggle');

// Modal Sửa Link Elements
const modalEdit = document.getElementById('modal-edit');
const formEditLink = document.getElementById('form-edit-link');
const btnCloseEdit = document.getElementById('btn-close-edit');
const btnCancelEdit = document.getElementById('btn-cancel-edit');
const btnSubmitEdit = document.getElementById('btn-submit-edit');

// Biến lưu STT đang chờ xóa
let currentDeleteStt = null;

// 1. Fetch Dữ Liệu từ Google Sheet
async function fetchData() {
  try {
    const response = await fetch(SCRIPT_URL);
    const data = await response.json();
    
    // Sắp xếp dữ liệu giảm dần theo STT (STT lớn hơn nằm trên)
    webData = data.sort((a, b) => Number(b.stt) - Number(a.stt));

    totalStats.innerHTML = `<i class="fa-solid fa-cubes"></i> ${webData.length} Web Links`;

    renderCategories();
    renderCards(webData);
  } catch (error) {
    console.error("Lỗi khi kết nối Google Sheet:", error);
    webGrid.innerHTML = `
      <div class="loading-state">
        <i class="fa-solid fa-triangle-exclamation" style="color: #f85149; font-size: 2rem; margin-bottom: 0.5rem;"></i>
        <p style="color: #f85149;">Khởi tạo thất bại. Vui lòng kiểm tra lại <code>SCRIPT_URL</code>!</p>
      </div>`;
    totalStats.innerText = 'Error';
  }
}

// 2. Render Các Nút Lọc Phân Loại (Kind)
function renderCategories() {
  const kinds = ['all', ...new Set(webData.map(item => item.kind).filter(Boolean))];

  // Đếm số lượng link theo từng phân loại
  const counts = webData.reduce((acc, item) => {
    const k = item.kind || 'general';
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  
  categoryContainer.innerHTML = kinds.map(kind => {
    const count = kind === 'all' ? webData.length : (counts[kind] || 0);
    const label = kind === 'all'
      ? '<i class="fa-solid fa-border-all"></i> Tất cả'
      : `<i class="fa-solid fa-tag"></i> ${kind}`;
    return `
      <button class="cat-chip ${kind === currentCategory ? 'active' : ''}" data-kind="${kind}">
        ${label} <span class="cat-count">${count}</span>
      </button>
    `;
  }).join('');

  categoryContainer.querySelectorAll('.cat-chip').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const target = e.currentTarget;
      categoryContainer.querySelectorAll('.cat-chip').forEach(b => b.classList.remove('active'));
      target.classList.add('active');
      currentCategory = target.dataset.kind;
      filterData();
    });
  });
}

// 3. Render Web Cards
function renderCards(data) {
  if (data.length === 0) {
    webGrid.innerHTML = `
      <div class="loading-state">
        <p>Không tìm thấy liên kết phù hợp.</p>
      </div>`;
    return;
  }

  webGrid.innerHTML = data.map(item => {
    const displayLink = item.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
    
    return `
      <div class="card">
        <div class="card-top">
          <div class="card-title-group">
            <span class="stt-badge">#${item.stt}</span>
            <div class="card-title" onclick="openLink(${item.stt}, '${item.link}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLink(${item.stt}, '${item.link}');}" title="Mở trang web" role="button" tabindex="0">${displayLink}</div>
          </div>
          <span class="kind-tag">${item.kind || 'general'}</span>
        </div>
        
        <div class="card-desc">${item.description || 'Chưa có thông tin mô tả.'}</div>
        
        <div class="card-bottom">
          <span class="click-stat">
            <i class="fa-regular fa-eye"></i> 
            <span id="clicks-${item.stt}">${item.clicked || 0}</span> clicks
          </span>
          
          <div class="card-actions">
            <button class="btn-action" onclick="copyToClipboard('${item.link}')" title="Sao chép liên kết">
              <i class="fa-regular fa-copy"></i> Sao chép
            </button>
            <button class="btn-action btn-open" onclick="openLink(${item.stt}, '${item.link}')" title="Mở trang trong tab mới">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Mở
            </button>
            <button class="btn-action" onclick="openEditModal(${item.stt})" title="Sửa liên kết">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="btn-action btn-danger" onclick="openDeleteModal(${item.stt}, '${item.link}')" title="Xóa liên kết">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// 4. Chuẩn hóa URL (Tự động thêm https://)
function formatUrl(rawUrl) {
  let url = rawUrl.trim();
  
  // Kiểm tra protocol (http:// hoặc https://)
  if (!/^https?:\/\//i.test(url)) {
    url = 'http://' + url;
  }
  
  return url;
}

// 5. Xử lý Mở Link & Đếm Click
function openLink(stt, linkUrl) {
  const clickElem = document.getElementById(`clicks-${stt}`);
  if (clickElem) {
    let currentClicks = parseInt(clickElem.innerText) || 0;
    clickElem.innerText = currentClicks + 1;
  }

  const item = webData.find(d => d.stt == stt);
  if (item) {
    item.clicked = (Number(item.clicked) || 0) + 1;
  }

  window.open(linkUrl, '_blank');

  fetch(SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: "click", stt: stt })
  }).catch(err => console.error("Lỗi đếm click:", err));
}

// 6. Thêm Link Mới Về Google Sheet
formAddLink.addEventListener('submit', async (e) => {
  e.preventDefault();

  const rawUrl = document.getElementById('link-url').value;
  const desc = document.getElementById('link-desc').value.trim();
  const kind = document.getElementById('link-kind').value.trim();

  const formattedUrl = formatUrl(rawUrl);
  const btnSubmit = document.getElementById('btn-submit-link');
  
  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: "add",
        password: appPassword,
        link: formattedUrl,
        description: desc,
        kind: kind
      })
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast(" Thêm liên kết mới thành công!");
      formAddLink.reset();
      closeModal();
      fetchData(); // Tải lại dữ liệu mới nhất
    } else {
      showToast(result.message || " Mật khẩu xác thực không đúng!");
      resetUnlock();
    }
  } catch (err) {
    console.error("Lỗi thêm link:", err);
    showToast(" Lỗi kết nối khi thêm dữ liệu!");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Lưu Liên Kết`;
  }
});

// 6.1. Xóa Link Khỏi Google Sheet
function openDeleteModal(stt, linkUrl) {
  // Chỉ mở modal xóa sau khi đã xác thực mật khẩu
  ensureUnlocked(() => {
    currentDeleteStt = stt;
    const item = webData.find(d => d.stt == stt);
    const displayLink = (linkUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
    deleteTarget.innerText = displayLink || (item ? item.description : 'này');
    modalDelete.classList.add('show');
  });
}

function closeDeleteModal() {
  modalDelete.classList.remove('show');
  currentDeleteStt = null;
}

formDeleteLink.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (currentDeleteStt === null) return;

  const stt = currentDeleteStt;

  btnConfirmDelete.disabled = true;
  btnConfirmDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang xóa...`;

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: "delete",
        password: appPassword,
        stt: stt
      })
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast(" Đã xóa liên kết thành công!");
      closeDeleteModal();
      fetchData(); // Tải lại dữ liệu mới nhất
    } else {
      showToast(result.message || " Mật khẩu xác thực không đúng!");
      resetUnlock();
    }
  } catch (err) {
    console.error("Lỗi xóa link:", err);
    showToast(" Lỗi kết nối khi xóa dữ liệu!");
  } finally {
    btnConfirmDelete.disabled = false;
    btnConfirmDelete.innerHTML = `<i class="fa-solid fa-trash-can"></i> Xóa`;
  }
});

// 7. Quản lý Modal & Toast Notification
function openModal() { modalAdd.classList.add('show'); }
function closeModal() { modalAdd.classList.remove('show'); }

// --- Cổng xác thực: chỉ nhập mật khẩu 1 lần ---
function updateAuthButton() {
  if (!authToggle) return;
  const icon = authToggle.querySelector('i');
  if (isUnlocked) {
    icon.className = 'fa-solid fa-lock-open';
    authToggle.title = 'Đã mở khóa (click để nhập lại mật khẩu)';
  } else {
    icon.className = 'fa-solid fa-lock';
    authToggle.title = 'Đã khóa (click để nhập mật khẩu)';
  }
}

function openAuthModal(callback) {
  pendingAction = typeof callback === 'function' ? callback : null;
  modalAuth.classList.add('show');
  const p = document.getElementById('auth-pass');
  p.value = '';
  p.focus();
}

function closeAuthModal() {
  modalAuth.classList.remove('show');
}

// Nếu đã mở khóa thì chạy ngay, ngược lại mở modal xác thực
function ensureUnlocked(callback) {
  if (isUnlocked) {
    callback();
    return;
  }
  openAuthModal(callback);
}

// Khi sai mật khẩu ở thao tác Thêm/Sửa/Xóa -> reset để nhập lại lần sau
function resetUnlock() {
  isUnlocked = false;
  appPassword = "";
  updateAuthButton();
}

formAuth.addEventListener('submit', (e) => {
  e.preventDefault();
  appPassword = document.getElementById('auth-pass').value;
  isUnlocked = true;
  updateAuthButton();
  closeAuthModal();
  const cb = pendingAction;
  pendingAction = null;
  if (cb) cb();
});

btnCloseAuth.addEventListener('click', closeAuthModal);
btnCancelAuth.addEventListener('click', closeAuthModal);

// Click nút khóa/mở khóa trên navbar -> luôn mở modal nhập mật khẩu
authToggle.addEventListener('click', () => openAuthModal());

btnOpenModal.addEventListener('click', () => {
  ensureUnlocked(() => {
    formAddLink.reset();
    openModal();
    document.getElementById('link-url').focus();
  });
});
btnCloseModal.addEventListener('click', closeModal);
btnCancelModal.addEventListener('click', closeModal);

btnCloseDelete.addEventListener('click', closeDeleteModal);
btnCancelDelete.addEventListener('click', closeDeleteModal);

// --- Modal Sửa Liên Kết ---
function openEditModal(stt) {
  ensureUnlocked(() => {
    const item = webData.find(d => d.stt == stt);
    if (!item) return;
    document.getElementById('edit-stt').value = stt;
    document.getElementById('edit-url').value = item.link;
    document.getElementById('edit-desc').value = item.description || '';
    document.getElementById('edit-kind').value = item.kind || '';
    modalEdit.classList.add('show');
    document.getElementById('edit-url').focus();
  });
}

function closeEditModal() {
  modalEdit.classList.remove('show');
}

btnCloseEdit.addEventListener('click', closeEditModal);
btnCancelEdit.addEventListener('click', closeEditModal);

formEditLink.addEventListener('submit', async (e) => {
  e.preventDefault();

  const stt = document.getElementById('edit-stt').value;
  const rawUrl = document.getElementById('edit-url').value;
  const desc = document.getElementById('edit-desc').value.trim();
  const kind = document.getElementById('edit-kind').value.trim();
  const formattedUrl = formatUrl(rawUrl);

  btnSubmitEdit.disabled = true;
  btnSubmitEdit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: "edit",
        password: appPassword,
        stt: stt,
        link: formattedUrl,
        description: desc,
        kind: kind
      })
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast(" Cập nhật liên kết thành công!");
      closeEditModal();
      fetchData();
    } else {
      showToast(result.message || " Mật khẩu xác thực không đúng!");
      resetUnlock();
    }
  } catch (err) {
    console.error("Lỗi sửa link:", err);
    showToast(" Lỗi kết nối khi cập nhật dữ liệu!");
  } finally {
    btnSubmitEdit.disabled = false;
    btnSubmitEdit.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Lưu Thay Đổi`;
  }
});

function copyToClipboard(linkUrl) {
  navigator.clipboard.writeText(linkUrl).then(() => {
    showToast("Đã sao chép liên kết vào Clipboard!");
  });
}

function showToast(message) {
  toast.innerText = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// 8. Search & Filter
function filterData() {
  const searchTerm = searchInput.value.toLowerCase().trim();

  const filtered = webData.filter(item => {
    const matchesKind = (currentCategory === 'all') || (item.kind === currentCategory);
    const matchesSearch = 
      (item.link && item.link.toLowerCase().includes(searchTerm)) ||
      (item.description && item.description.toLowerCase().includes(searchTerm)) ||
      (item.kind && item.kind.toLowerCase().includes(searchTerm));

    return matchesKind && matchesSearch;
  });

  renderCards(filtered);
}

searchInput.addEventListener('input', filterData);

// 9. Phím tắt "/" & Theme Switcher
window.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== searchInput) {
    e.preventDefault();
    searchInput.focus();
  }
});

themeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  themeToggle.querySelector('i').className = newTheme === 'light' ? 'fa-regular fa-moon' : 'fa-regular fa-sun';
});

// Chạy ứng dụng
fetchData();