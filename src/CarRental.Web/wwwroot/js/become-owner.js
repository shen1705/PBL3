const isOwnerDashboardRoute = window.location.pathname.toLowerCase().startsWith('/owner');
if (isOwnerDashboardRoute && !window.AzuStore.isLoggedIn()) {
    window.AzuStore.requireLogin('/owner');
}



const filterTrigger = document.querySelector('.filter-trigger');

const filterMenu = document.querySelector('.filter-menu');

const filterLabel = document.getElementById('filter-label');

const profileName = document.getElementById('profile-name');

const profileAvatar = document.getElementById('profile-avatar');

const profileLink = document.getElementById('owner-account-link');

const emptyState = document.getElementById('empty-state');

const vehicleList = document.getElementById('owner-vehicle-list');

const displayName = sessionStorage.getItem('azuCarFullName') || sessionStorage.getItem('azuCarDisplayName');

let currentFilter = 'all';



if (profileName && profileAvatar && profileLink) {

    if (displayName) {

        profileName.textContent = displayName;

        profileAvatar.textContent = Array.from(displayName)[0].toLocaleUpperCase('vi');

        profileLink.href = '/account';

        profileLink.setAttribute('aria-label', `Tài khoản ${displayName}`);

    } else {

        profileName.textContent = 'Đăng nhập';

        profileAvatar.textContent = '?';

        profileLink.href = '/';

        profileLink.addEventListener('click', (e) => {

            e.preventDefault();

            sessionStorage.removeItem('azuCarReturnTo');

            sessionStorage.setItem('azuCarPromptLogin', '1');

            window.location.href = '/';

        });

    }

}



const tripSidebarName = document.getElementById('trip-sidebar-name');

if (tripSidebarName) {

    const userGreetingName = displayName || sessionStorage.getItem('azuCarAccountName');

    if (userGreetingName) {

        tripSidebarName.textContent = userGreetingName;

        tripSidebarName.style.display = 'block';

    }

}



window.addEventListener('azu:auth-changed', (e) => {

    const u = e.detail;

    const name = (u?.fullName && u.fullName.trim()) || u?.userName;

    if (name) {

        if (profileName) profileName.textContent = name;

        if (profileAvatar) profileAvatar.textContent = Array.from(name.trim())[0].toLocaleUpperCase('vi');

        if (tripSidebarName) {

            tripSidebarName.textContent = name;

            tripSidebarName.style.display = 'block';

        }

    }

    applyRolePermissions();

});



window.addEventListener('azu:role-changed', () => {

    applyRolePermissions();

});



const statusLabels = {

    pending: 'Chờ duyệt',

    approved: 'Đang hoạt động',

    rejected: 'Bị từ chối',

    inactive: 'Dừng hoạt động'

};



let cachedOwnerCars = [];



async function loadOwnerCars() {
    if (!window.AzuStore?.isLoggedIn()) {
        cachedOwnerCars = [];
        return;
    }

    try {

        const res = await fetch('/api/vehicles/my-cars');

        if (res.ok) {

            const data = await res.json();

            if (data && data.isSuccess && Array.isArray(data.data)) {

                cachedOwnerCars = data.data;

            }

        }

    } catch (e) {

        console.warn('Lỗi khi tải danh sách xe của chủ xe từ API:', e);

    }

    renderOwnerCars();

}



function renderOwnerCars() {

    const apiCars = cachedOwnerCars || [];

    const localCars = window.AzuStore?.getOwnerCars ? window.AzuStore.getOwnerCars() : [];

    // merge cars

    const cars = [...apiCars];

    localCars.forEach(lc => {

        if (!cars.some(c => (c.vehicleId && c.vehicleId === lc.id) || (c.name === lc.name && c.licensePlate === lc.plate))) {

            cars.push({

                vehicleId: lc.id,

                name: lc.name,

                licensePlate: lc.plate || '',

                brand: lc.brand || '',

                model: lc.model || '',

                seats: lc.seats || 5,

                pricePerDay: lc.price || 600000,

                location: lc.location || 'TP. Đà Nẵng',

                status: lc.status || 'pending',

                coverImageUrl: lc.coverImageUrl || '',

                isAvailable: lc.status === 'approved'

            });

        }

    });



    const visibleCars = currentFilter === 'all'

        ? cars

        : cars.filter(car => {

            const st = (car.status || '').toLowerCase();

            const mod = (car.moderationStatus || '').toLowerCase();

            if (currentFilter === 'approved') return st === 'approved' || mod === 'public';

            if (currentFilter === 'pending') return st === 'pendingapproval' || st === 'pending' || mod === 'pendingapproval';

            if (currentFilter === 'rejected') return st === 'rejected';

            if (currentFilter === 'inactive') return st === 'removed' || mod === 'hidden' || st === 'inactive';

            return true;

        });



    if (!vehicleList) return;

    vehicleList.replaceChildren();

    

    // empty state

    if (!cars.length) {

        if (emptyState) emptyState.hidden = false;

        vehicleList.hidden = true;

        return;

    }



    if (emptyState) emptyState.hidden = true;

    vehicleList.hidden = false;



    // no match

    if (!visibleCars.length) {

        const message = document.createElement('p');

        message.className = 'owner-filter-empty';

        message.textContent = 'Không có xe trong mục này.';

        vehicleList.append(message);

        return;

    }



    visibleCars.forEach(car => {

        const card = document.createElement('div');
        card.className = 'owner-car-card';
        card.addEventListener('click', () => {
            const vId = car.vehicleId || car.id;
            if (vId) {
                openOwnerVehicleDetail(vId);
            } else {
                window.location.href = '/find';
            }
        });

        const leftGroup = document.createElement('div');
        leftGroup.style.cssText = 'display:flex;align-items:center;gap:18px;';

        const thumb = document.createElement('div');
        thumb.style.cssText = 'width:130px;height:88px;border-radius:8px;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#f8fafc;border:1px solid #ebebeb;';



        if (car.coverImageUrl) {

            thumb.innerHTML = `<img src="${car.coverImageUrl}" alt="${car.name}" style="width: 100%; height: 100%; object-fit: cover;">`;

        } else {

            thumb.innerHTML = '<i class="fa-solid fa-car-side" style="font-size: 26px; color: #94a3b8;"></i>';

        }



        const info = document.createElement('div');

        const titleWrap = document.createElement('div');

        titleWrap.style.display = 'flex';

        titleWrap.style.alignItems = 'center';

        titleWrap.style.gap = '8px';

        titleWrap.style.flexWrap = 'wrap';



        const vehId = car.vehicleId || car.id;
        const carPostUrl = vehId
            ? (window.location.pathname.includes('.html') ? `find.html?vehicleId=${vehId}` : `/find?vehicleId=${vehId}`)
            : (window.location.pathname.includes('.html') ? `find.html?keyword=${encodeURIComponent(car.model || car.name || '')}` : `/find?keyword=${encodeURIComponent(car.model || car.name || '')}`);

        const title = document.createElement('h3');
        title.style.margin = '0';
        title.style.fontSize = '15px';
        title.style.fontWeight = '700';

        const titleLink = document.createElement('span');
        titleLink.textContent = car.name;
        titleLink.style.cssText = 'color: #1e293b; font-weight: 700; cursor: pointer;';

        title.appendChild(titleLink);
        titleWrap.appendChild(title);



        if (car.licensePlate) {
            const plateBadge = document.createElement('span');
            plateBadge.className = 'plate-badge';
            plateBadge.textContent = car.licensePlate;
            titleWrap.appendChild(plateBadge);
        }



        const specs = document.createElement('p');
        specs.style.display = 'none';

        const transText = car.transmission || 'Tự động';

        const fuelText = car.fuelType || 'Xăng';

        const seatsText = car.seats ? `${car.seats} chỗ` : '5 chỗ';

        specs.textContent = `${seatsText} • ${transText} • ${fuelText} • ${Number(car.pricePerDay || 0).toLocaleString('vi-VN')} đ/ngày`;



        const loc = document.createElement('p');

        loc.style.margin = '0';

        loc.style.fontSize = '12px';

        loc.style.color = '#94a3b8';

        const locText = (car.district ? car.district + ', ' : '') + (car.city || car.location || 'Toàn quốc');

        loc.innerHTML = `<i class="fa-solid fa-location-dot" style="margin-right: 4px;"></i>${locText}`;



        info.append(titleWrap, specs, loc);

        leftGroup.append(thumb, info);



        const rightGroup = document.createElement('div');

        rightGroup.style.display = 'flex';

        rightGroup.style.alignItems = 'center';

        rightGroup.style.gap = '10px';

        rightGroup.style.flexWrap = 'wrap';



        const status = document.createElement('span');

        const stLower = (car.status || '').toLowerCase();

        const modLower = (car.moderationStatus || '').toLowerCase();

        let statusText = 'Đang hoạt động';

        let statusBg = '#ecfdf5';

        let statusColor = '#059669';



        if (stLower === 'pendingapproval' || stLower === 'pending' || modLower === 'pendingapproval') {

            statusText = 'Chờ duyệt';

            statusBg = '#fffbeb';

            statusColor = '#d97706';

        } else if (stLower === 'rejected') {

            statusText = 'Bị từ chối';

            statusBg = '#fef2f2';

            statusColor = '#dc2626';

        } else if (stLower === 'removed' || modLower === 'hidden') {

            statusText = 'Tạm ẩn';

            statusBg = '#f1f5f9';

            statusColor = '#64748b';

        }



        const isPending = (stLower === 'pendingapproval' || stLower === 'pending' || modLower === 'pendingapproval');
        if (isPending) statusText = 'Xe chờ duyệt';

        status.style.cssText = `background: ${isPending ? '#fff8e9' : statusBg}; color: ${isPending ? '#b88a32' : statusColor}; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;`;
        status.textContent = statusText;

        rightGroup.append(status);

        card.append(leftGroup, rightGroup);

        vehicleList.append(card);

    });

}

async function openOwnerVehicleDetail(vehicleId) {
    const detailEl = document.getElementById('owner-vehicle-detail-view');
    const headingEl = document.querySelector('#danh-sach-xe-content .section-page-heading');
    if (!detailEl) return;

    if (vehicleList) vehicleList.hidden = true;
    if (emptyState) emptyState.hidden = true;
    if (headingEl) headingEl.hidden = true;
    detailEl.hidden = false;
    detailEl.innerHTML = '<div class="soft-card-box" style="text-align:center;color:#64748b;padding:36px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right:8px;"></i>Đang tải thông tin xe...</div>';

    try {
        const res = await fetch(`/api/vehicles/${encodeURIComponent(vehicleId)}`);
        const json = await res.json();
        if (!res.ok || !json?.isSuccess || !json.data) {
            throw new Error(json?.message || 'Không thể tải thông tin xe.');
        }
        renderOwnerVehicleDetail(json.data, false);
    } catch (err) {
        detailEl.innerHTML = `
            <div style="margin-bottom:14px;"><button type="button" class="flat-field-action" id="backToOwnerCarsBtn"><i class="fa-solid fa-arrow-left"></i> Quay lại Danh sách xe</button></div>
            <div class="soft-card-box" style="color:#dc2626;">${err.message || 'Không thể tải thông tin xe.'}</div>
        `;
        detailEl.querySelector('#backToOwnerCarsBtn')?.addEventListener('click', closeOwnerVehicleDetail);
    }
}

function closeOwnerVehicleDetail() {
    const detailEl = document.getElementById('owner-vehicle-detail-view');
    const headingEl = document.querySelector('#danh-sach-xe-content .section-page-heading');
    if (detailEl) {
        detailEl.hidden = true;
        detailEl.innerHTML = '';
    }
    if (headingEl) headingEl.hidden = false;
    renderOwnerCars();
}

function parseOwnerCarPolicy(rawDesc) {
    let meta = {};
    let cleanDesc = String(rawDesc || '');
    const m = cleanDesc.match(/<!--AZU_POLICY:(.*?)-->/);
    if (m) {
        try { meta = JSON.parse(m[1]) || {}; } catch (_) {}
        cleanDesc = cleanDesc.replace(/<!--AZU_POLICY:.*?-->/g, '').trim();
    }
    const fees = meta.extraFees || {};
    return {
        cleanDesc,
        meta,
        limitKm: Number(fees.limitKm || 300),
        limitFee: Number(fees.limitFee || fees.feeLimit || 5000),
        overtimeFee: Number(fees.overtimeFee || fees.feeOvertime || 100000),
        cleanFee: Number(fees.cleanFee || fees.feeClean || 100000),
        deodorFee: Number(fees.deodorFee || fees.feeDeodor || 300000),
        collateralText: meta.collateral?.text || 'Không yêu cầu khách thuê thế chấp Tiền mặt hoặc Xe máy.',
        collateralType: meta.collateral?.type || 'none',
        terms: Array.isArray(meta.terms) && meta.terms.length > 0
            ? meta.terms
            : [
                'Sử dụng xe đúng mục đích di chuyển an toàn.',
                'Không sử dụng xe vào mục đích phi pháp, vi phạm pháp luật.',
                'Không hút thuốc, nhả kẹo cao su, xả rác bừa bãi trong xe.'
            ]
    };
}

let ownerDetailCalOffset = 0;
let ownerDetailBlockStart = '';
let ownerDetailBlockEnd = '';

function renderOwnerVehicleDetail(car, isEditing) {
    const detailEl = document.getElementById('owner-vehicle-detail-view');
    if (!detailEl) return;

    const vId = car.vehicleId || car.id;
    const carName = car.name || `${car.brand || ''} ${car.model || ''} ${car.year || ''}`.trim();
    const fallbackImg = window.AzuVehicleImages?.resolve(carName, car.coverImageUrl) || 'https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg';
    const galleryImgs = (Array.isArray(car.images) && car.images.length > 0)
        ? car.images.map(i => i.imagePath || i.imageUrl).filter(Boolean)
        : [car.coverImageUrl || fallbackImg];
    if (galleryImgs.length === 0) galleryImgs.push(fallbackImg);
    while (galleryImgs.length < 3) galleryImgs.push(galleryImgs[0]);

    const esc = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    const locFull = [car.location, car.district, car.city].filter(Boolean).join(', ') || 'Chưa cập nhật';
    const priceNum = Number(car.pricePerDay || 0);
    const parsed = parseOwnerCarPolicy(car.description);
    const bookedRanges = Array.isArray(car.bookedRanges) ? car.bookedRanges : [];
    const blockedRanges = Array.isArray(car.blockedRanges) ? car.blockedRanges : [];

    const pad = (n) => String(n).padStart(2, '0');
    const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
    const today = new Date();
    if (!ownerDetailBlockStart) {
        const d1 = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
        const d2 = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
        ownerDetailBlockStart = toIso(d1.getFullYear(), d1.getMonth() + 1, d1.getDate());
        ownerDetailBlockEnd = toIso(d2.getFullYear(), d2.getMonth() + 1, d2.getDate());
    }

    function dayInRanges(isoDate, ranges) {
        const t = new Date(`${isoDate}T12:00:00`).getTime();
        return ranges.some(r => {
            const s = new Date(r.startDate); s.setHours(0, 0, 0, 0);
            const e = new Date(r.endDate); e.setHours(23, 59, 59, 999);
            return t >= s.getTime() && t <= e.getTime();
        });
    }

    function buildMonthHtml(year, monthIndex, showPrev, showNext) {
        const monthNum = monthIndex + 1;
        const firstDay = new Date(year, monthIndex, 1).getDay();
        const startOffset = (firstDay + 6) % 7;
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
        const cells = [];
        for (let i = 0; i < startOffset; i++) cells.push('<span class="cal-day is-empty"></span>');
        for (let d = 1; d <= daysInMonth; d++) {
            const iso = toIso(year, monthNum, d);
            const isBooked = dayInRanges(iso, bookedRanges);
            const isBlocked = dayInRanges(iso, blockedRanges);
            let cls = 'cal-day';
            if (isBooked) cls += ' is-booked';
            else if (isBlocked) cls += ' is-blocked';
            if (ownerDetailBlockStart && ownerDetailBlockEnd) {
                if (iso === ownerDetailBlockStart || iso === ownerDetailBlockEnd) cls += ' is-edge';
                else if (iso > ownerDetailBlockStart && iso < ownerDetailBlockEnd) cls += ' is-in-range';
            }
            cells.push(`<button type="button" class="${cls}" data-owner-cal-iso="${iso}" ${isBooked ? 'disabled title="Đã có khách đặt"' : ''}>${d}</button>`);
        }
        return `
            <div>
                <div class="cal-month-head">
                    ${showPrev ? '<button type="button" class="cal-nav-btn" data-owner-cal-shift="-1"><i class="fa-solid fa-chevron-left"></i></button>' : '<span style="width:30px;"></span>'}
                    <div class="cal-month-title" style="margin-bottom:0;">Tháng ${monthNum}, ${year}</div>
                    ${showNext ? '<button type="button" class="cal-nav-btn" data-owner-cal-shift="1"><i class="fa-solid fa-chevron-right"></i></button>' : '<span style="width:30px;"></span>'}
                </div>
                <div class="cal-weekdays">${weekdays.map(w => `<span>${w}</span>`).join('')}</div>
                <div class="cal-days-grid">${cells.join('')}</div>
            </div>
        `;
    }

    const baseMonth = new Date(today.getFullYear(), today.getMonth() + ownerDetailCalOffset, 1);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + ownerDetailCalOffset + 1, 1);
    const twoMonthHtml = `<div class="cal-two-months">${buildMonthHtml(baseMonth.getFullYear(), baseMonth.getMonth(), true, false)}${buildMonthHtml(nextMonth.getFullYear(), nextMonth.getMonth(), false, true)}</div>`;

    const ratingText = (typeof car.rating === 'number' && car.rating > 0) ? car.rating.toFixed(1) : 'Mới';
    const tripsCount = car.totalTrips || 0;
    const fuelLabel = /electric|điện/i.test(car.fuelType || '') ? 'Điện' : (/diesel|dầu/i.test(car.fuelType || '') ? 'Dầu' : 'Xăng');
    const transLabel = /manual|sàn/i.test(car.transmission || '') ? 'Số sàn' : 'Số tự động';

    const blockedListHtml = blockedRanges.length === 0
        ? '<p style="font-size:13px;color:#94a3b8;margin:4px 0 0;">Chưa có lịch khóa bận nào.</p>'
        : blockedRanges.map(b => {
            const sStr = new Date(b.startDate).toLocaleDateString('vi-VN');
            const eStr = new Date(b.endDate).toLocaleDateString('vi-VN');
            return `
                <div class="flat-field-row" style="padding:14px 0;">
                    <div>
                        <div class="flat-field-label">${esc(sStr)} – ${esc(eStr)}</div>
                        <div class="flat-field-value">Lý do: ${esc(b.reason || 'Chủ xe bận')}</div>
                    </div>
                    <button type="button" class="flat-field-action" data-unblock-id="${esc(b.id)}" style="color:var(--danger);">Mở khóa</button>
                </div>
            `;
        }).join('');

    detailEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
            <button type="button" class="flat-field-action" id="backToOwnerCarsBtn"><i class="fa-solid fa-arrow-left" style="margin-right:6px;"></i>Quay lại Danh sách xe</button>
            <div style="display:flex;gap:10px;align-items:center;">
                <a href="/find?vehicleId=${vId}" target="_blank" class="btn-add-card" style="border-radius:8px;text-decoration:none;">Xem bài đăng</a>
                <button type="button" class="${isEditing ? 'soft-btn-primary' : 'btn-add-card'}" id="toggleOwnerEditBtn" style="border-radius:8px;${isEditing ? 'height:38px;padding:0 16px;font-size:13px;' : ''}">
                    ${isEditing ? 'Lưu thay đổi' : 'Chỉnh sửa bài đăng'}
                </button>
                ${isEditing ? '<button type="button" class="flat-field-action" id="cancelOwnerEditBtn">Hủy</button>' : ''}
            </div>
        </div>

        ${isEditing ? `
            <div style="background:#fff8e9;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#92400e;">
                <strong>Chế độ chỉnh sửa bài đăng đang BẬT:</strong> Bạn có thể chỉnh trực tiếp <strong>Đơn giá, Mô tả, Phụ phí, Thế chấp, Điều khoản, Vị trí</strong> (thông số đăng kiểm cố định).
            </div>
        ` : ''}

        <div class="soft-card-box" style="margin-bottom:18px;padding:28px;">
            <div class="owner-gallery-grid">
                <div class="owner-gallery-main">
                    <img id="ownerDetailMainImg" src="${esc(galleryImgs[0])}" alt="${esc(carName)}">
                </div>
                <div class="owner-gallery-thumbs">
                    ${galleryImgs.slice(0, 3).map((src, idx) => `
                        <div class="owner-gallery-thumb" data-owner-thumb="${esc(src)}">
                            <img src="${esc(src)}" alt="Góc chụp ${idx + 1}">
                        </div>
                    `).join('')}
                </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid #ebebeb;">
                <div>
                    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                        <h1 style="font-size:24px;font-weight:800;color:#1c2635;margin:0;">${esc(carName)}</h1>
                        ${car.licensePlate ? `<span class="plate-badge">${esc(car.licensePlate)}</span>` : ''}
                    </div>
                    <p style="font-size:13.5px;color:#64748b;margin:0;">
                        ${esc(ratingText)} sao • ${tripsCount} chuyến • ${esc(car.city || 'TP. Đà Nẵng')}
                    </p>
                </div>
                <div style="text-align:right;">
                    ${isEditing ? `
                        <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:4px;">Đơn giá thuê / ngày (đ)</label>
                        <input type="number" id="ownerEditPrice" class="soft-input" min="100000" max="100000000" step="50000" value="${priceNum}" style="width:190px;height:38px;padding-right:12px;font-weight:700;">
                    ` : `
                        <div style="font-size:24px;font-weight:800;color:#008641;">${priceNum.toLocaleString('vi-VN')}đ <span style="font-size:13px;font-weight:500;color:#64748b;">/ ngày</span></div>
                    `}
                </div>
            </div>

            <!-- Đặc điểm -->
            <div class="owner-detail-section">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <h2 class="owner-detail-subheading" style="margin:0;">Đặc điểm</h2>
                    ${isEditing ? '<small style="color:#94a3b8;">Thông số cố định theo đăng kiểm</small>' : ''}
                </div>
                <div class="owner-specs-grid">
                    <div class="owner-spec-card"><span class="owner-spec-label">Nhiên liệu</span><strong class="owner-spec-value">${esc(fuelLabel)}</strong></div>
                    <div class="owner-spec-card"><span class="owner-spec-label">Số chỗ</span><strong class="owner-spec-value">${car.seats || 5} chỗ</strong></div>
                    <div class="owner-spec-card"><span class="owner-spec-label">Truyền động</span><strong class="owner-spec-value">${esc(transLabel)}</strong></div>
                    <div class="owner-spec-card"><span class="owner-spec-label">Năm sản xuất</span><strong class="owner-spec-value">${esc(car.year || '—')}</strong></div>
                </div>
            </div>

            <!-- Mô tả -->
            <div class="owner-detail-section">
                <h2 class="owner-detail-subheading">Mô tả</h2>
                ${isEditing ? `
                    <textarea id="ownerEditDescription" class="soft-input" rows="4" style="height:auto;padding:12px;width:100%;max-width:100%;line-height:1.55;">${esc(parsed.cleanDesc)}</textarea>
                ` : `
                    <div style="font-size:14px;color:#475569;white-space:pre-line;line-height:1.65;">${esc(parsed.cleanDesc || 'Chưa có mô tả chi tiết.')}</div>
                `}
            </div>

            <!-- Phụ phí phát sinh -->
            <div class="owner-detail-section">
                <h2 class="owner-detail-subheading">Phụ phí phát sinh</h2>
                ${isEditing ? `
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                        <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí vượt giới hạn km (đ/km)</label><input type="number" id="ownerEditFeeLimit" class="soft-input" step="500" value="${parsed.limitFee}" style="padding-right:12px;"></div>
                        <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí quá giờ (đ/giờ)</label><input type="number" id="ownerEditFeeOvertime" class="soft-input" step="10000" value="${parsed.overtimeFee}" style="padding-right:12px;"></div>
                        <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí vệ sinh (đ)</label><input type="number" id="ownerEditFeeClean" class="soft-input" step="10000" value="${parsed.cleanFee}" style="padding-right:12px;"></div>
                        <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí khử mùi (đ)</label><input type="number" id="ownerEditFeeDeodor" class="soft-input" step="50000" value="${parsed.deodorFee}" style="padding-right:12px;"></div>
                    </div>
                ` : `
                    <p style="font-size:14px;color:#475569;margin:0;">
                        Vượt km: ${parsed.limitFee.toLocaleString('vi-VN')}đ/km • Quá giờ: ${parsed.overtimeFee.toLocaleString('vi-VN')}đ/giờ • Vệ sinh: ${parsed.cleanFee.toLocaleString('vi-VN')}đ • Khử mùi: ${parsed.deodorFee.toLocaleString('vi-VN')}đ
                    </p>
                `}
            </div>

            <!-- Tài sản thế chấp -->
            <div class="owner-detail-section">
                <h2 class="owner-detail-subheading">Tài sản thế chấp</h2>
                ${isEditing ? `
                    <select id="ownerEditCollateral" class="soft-input" style="max-width:480px;padding-right:12px;">
                        <option value="none" ${parsed.collateralType === 'none' ? 'selected' : ''}>Không yêu cầu khách thuê thế chấp Tiền mặt hoặc Xe máy.</option>
                        <option value="bike_or_cash" ${parsed.collateralType === 'bike_or_cash' ? 'selected' : ''}>Yêu cầu thế chấp: Xe máy (kèm cà vẹt gốc) hoặc Tiền mặt 15 triệu.</option>
                        <option value="cash_only" ${parsed.collateralType === 'cash_only' ? 'selected' : ''}>Yêu cầu thế chấp Tiền mặt ký quỹ 15 triệu.</option>
                    </select>
                ` : `
                    <p style="font-size:14px;color:#475569;margin:0;">${esc(parsed.collateralText)}</p>
                `}
            </div>

            <!-- Điều khoản riêng -->
            <div class="owner-detail-section">
                <h2 class="owner-detail-subheading">Điều khoản riêng của xe</h2>
                ${isEditing ? `
                    <textarea id="ownerEditTerms" class="soft-input" rows="4" style="height:auto;padding:12px;width:100%;max-width:100%;line-height:1.55;" placeholder="Mỗi dòng một điều khoản...">${esc(parsed.terms.join('\n'))}</textarea>
                ` : `
                    <ul style="margin:0;padding-left:18px;font-size:14px;color:#475569;line-height:1.65;">
                        ${parsed.terms.map(t => `<li>${esc(t)}</li>`).join('')}
                    </ul>
                `}
            </div>

            <!-- Vị trí xe -->
            <div class="owner-detail-section">
                <h2 class="owner-detail-subheading">Vị trí xe</h2>
                ${isEditing ? `
                    <div style="display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:10px;">
                        <input type="text" id="ownerEditCity" class="soft-input" value="${esc(car.city || '')}" placeholder="Tỉnh / Thành phố" style="padding-right:12px;">
                        <input type="text" id="ownerEditDistrict" class="soft-input" value="${esc(car.district || '')}" placeholder="Quận / Huyện" style="padding-right:12px;">
                        <input type="text" id="ownerEditLocation" class="soft-input" value="${esc(car.location || '')}" placeholder="Địa chỉ chi tiết" style="padding-right:12px;">
                    </div>
                ` : `
                    <p style="font-size:14px;color:#1c2635;font-weight:600;margin:0;">${esc(locFull)}</p>
                `}
            </div>

            <p id="ownerEditFeedback" style="font-size:13px;color:#dc2626;margin:12px 0 0;"></p>
        </div>

        <!-- Lịch xe & Khóa ngày bận (tích hợp trực tiếp theo demo-ui + API) -->
        <div class="soft-card-box" style="padding:28px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
                <h3 style="font-size:16px;font-weight:700;margin:0;">Lịch xe &amp; Khóa ngày bận</h3>
                <div class="cal-legend" style="margin-bottom:0;">
                    <span><i class="cal-legend-dot" style="background:#ffffff;border:1px solid #cbd5e1;"></i>Còn trống</span>
                    <span><i class="cal-legend-dot" style="background:#e2e8f0;border:1px solid #cbd5e1;"></i>Đã có khách đặt</span>
                    <span><i class="cal-legend-dot" style="background:#fff8e9;border:1px solid #fde68a;"></i>Chủ xe khóa bận</span>
                </div>
            </div>

            <div style="margin-bottom:20px;padding:16px;border:1px solid #ebebeb;border-radius:10px;">
                ${twoMonthHtml}
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr 1.3fr auto;gap:12px;align-items:end;margin-bottom:14px;">
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Từ ngày</label>
                    <input type="date" id="ownerBlockStartInput" class="soft-input" value="${esc(ownerDetailBlockStart)}" style="padding-right:12px;">
                </div>
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Đến ngày</label>
                    <input type="date" id="ownerBlockEndInput" class="soft-input" value="${esc(ownerDetailBlockEnd)}" style="padding-right:12px;">
                </div>
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Lý do</label>
                    <input type="text" id="ownerBlockReasonInput" class="soft-input" placeholder="VD: Bảo dưỡng định kỳ" value="Bảo dưỡng định kỳ" style="padding-right:12px;">
                </div>
                <button type="button" id="btnOwnerDetailBlock" class="soft-btn-primary" style="height:44px;">Khóa lịch</button>
            </div>
            <p id="ownerCalFeedback" style="font-size:13px;color:#dc2626;margin:0 0 12px;"></p>

            <div class="flat-field-list">
                ${blockedListHtml}
            </div>
        </div>
    `;

    // Gallery thumbnail switcher
    detailEl.querySelectorAll('[data-owner-thumb]').forEach(thumb => {
        thumb.addEventListener('click', () => {
            const mainImg = detailEl.querySelector('#ownerDetailMainImg');
            if (mainImg) mainImg.src = thumb.dataset.ownerThumb;
        });
    });

    detailEl.querySelector('#backToOwnerCarsBtn')?.addEventListener('click', closeOwnerVehicleDetail);
    detailEl.querySelector('#cancelOwnerEditBtn')?.addEventListener('click', () => renderOwnerVehicleDetail(car, false));

    // Calendar month shift
    detailEl.querySelectorAll('[data-owner-cal-shift]').forEach(btn => {
        btn.addEventListener('click', () => {
            ownerDetailCalOffset += Number(btn.dataset.ownerCalShift || 0);
            renderOwnerVehicleDetail(car, isEditing);
        });
    });

    // Calendar date click -> syncs 2-way with Từ ngày / Đến ngày
    detailEl.querySelectorAll('[data-owner-cal-iso]').forEach(btn => {
        btn.addEventListener('click', () => {
            const iso = btn.dataset.ownerCalIso;
            if (!ownerDetailBlockStart || (ownerDetailBlockStart && ownerDetailBlockEnd && ownerDetailBlockStart !== ownerDetailBlockEnd) || iso < ownerDetailBlockStart) {
                ownerDetailBlockStart = iso;
                ownerDetailBlockEnd = iso;
            } else {
                ownerDetailBlockEnd = iso;
            }
            renderOwnerVehicleDetail(car, isEditing);
        });
    });

    // Date input change -> sync calendar highlight
    detailEl.querySelector('#ownerBlockStartInput')?.addEventListener('change', (e) => {
        ownerDetailBlockStart = e.target.value;
        if (ownerDetailBlockEnd && ownerDetailBlockStart > ownerDetailBlockEnd) ownerDetailBlockEnd = ownerDetailBlockStart;
        renderOwnerVehicleDetail(car, isEditing);
    });
    detailEl.querySelector('#ownerBlockEndInput')?.addEventListener('change', (e) => {
        ownerDetailBlockEnd = e.target.value;
        renderOwnerVehicleDetail(car, isEditing);
    });

    // Block schedule API: POST /api/vehicles/{id}/unavailabilities
    detailEl.querySelector('#btnOwnerDetailBlock')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const fb = detailEl.querySelector('#ownerCalFeedback');
        const startDate = detailEl.querySelector('#ownerBlockStartInput')?.value;
        const endDate = detailEl.querySelector('#ownerBlockEndInput')?.value;
        const reason = detailEl.querySelector('#ownerBlockReasonInput')?.value.trim() || 'Chủ xe bận';

        if (fb) fb.textContent = '';
        if (!startDate || !endDate) {
            if (fb) fb.textContent = 'Vui lòng chọn ngày bắt đầu và ngày kết thúc.';
            return;
        }
        if (endDate < startDate) {
            if (fb) fb.textContent = 'Ngày kết thúc không được trước ngày bắt đầu.';
            return;
        }

        btn.disabled = true;
        try {
            const resp = await fetch(`/api/vehicles/${encodeURIComponent(vId)}/unavailabilities`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    startDate: `${startDate}T00:00:00`,
                    endDate: `${endDate}T23:59:59`,
                    reason
                })
            });
            const resData = await resp.json();
            if (!resp.ok || !resData?.isSuccess) {
                if (fb) fb.textContent = resData?.message || 'Không thể khóa lịch.';
                btn.disabled = false;
                return;
            }
            await openOwnerVehicleDetail(vId);
        } catch {
            if (fb) fb.textContent = 'Lỗi kết nối máy chủ.';
            btn.disabled = false;
        }
    });

    // Unblock schedule API: DELETE /api/vehicles/unavailabilities/{id}
    detailEl.querySelectorAll('[data-unblock-id]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const blockId = btn.dataset.unblockId;
            if (!blockId || !confirm('Bạn có chắc muốn mở khóa khoảng lịch này?')) return;
            btn.disabled = true;
            try {
                const delResp = await fetch(`/api/vehicles/unavailabilities/${encodeURIComponent(blockId)}`, { method: 'DELETE' });
                const delData = await delResp.json();
                if (!delResp.ok || !delData?.isSuccess) {
                    alert(delData?.message || 'Không thể mở khóa lịch.');
                    btn.disabled = false;
                    return;
                }
                await openOwnerVehicleDetail(vId);
            } catch {
                alert('Lỗi kết nối máy chủ.');
                btn.disabled = false;
            }
        });
    });

    // Save listing edits API: PUT /api/vehicles/{id}
    detailEl.querySelector('#toggleOwnerEditBtn')?.addEventListener('click', async (e) => {
        if (!isEditing) {
            renderOwnerVehicleDetail(car, true);
            return;
        }
        const btn = e.currentTarget;
        const fb = detailEl.querySelector('#ownerEditFeedback');
        const colSelect = detailEl.querySelector('#ownerEditCollateral');
        const colType = colSelect?.value || parsed.collateralType;
        const colText = colSelect?.options?.[colSelect.selectedIndex]?.text || parsed.collateralText;
        const termsRaw = detailEl.querySelector('#ownerEditTerms')?.value || '';
        const termsList = termsRaw.split('\n').map(s => s.trim()).filter(Boolean);

        const nextMeta = {
            ...parsed.meta,
            collateral: { type: colType, text: colText },
            terms: termsList,
            extraFees: {
                limitKm: parsed.limitKm,
                limitFee: Number(detailEl.querySelector('#ownerEditFeeLimit')?.value || parsed.limitFee),
                overtimeFee: Number(detailEl.querySelector('#ownerEditFeeOvertime')?.value || parsed.overtimeFee),
                cleanFee: Number(detailEl.querySelector('#ownerEditFeeClean')?.value || parsed.cleanFee),
                deodorFee: Number(detailEl.querySelector('#ownerEditFeeDeodor')?.value || parsed.deodorFee)
            }
        };

        const descBody = (detailEl.querySelector('#ownerEditDescription')?.value || '').trim();
        const packedDescription = `${descBody}\n<!--AZU_POLICY:${JSON.stringify(nextMeta)}-->`.trim();

        const payload = {
            pricePerDay: Number(detailEl.querySelector('#ownerEditPrice')?.value || priceNum),
            city: detailEl.querySelector('#ownerEditCity')?.value.trim() || car.city,
            district: detailEl.querySelector('#ownerEditDistrict')?.value.trim() || car.district,
            location: detailEl.querySelector('#ownerEditLocation')?.value.trim() || car.location,
            description: packedDescription
        };

        btn.disabled = true;
        if (fb) fb.textContent = '';
        try {
            const resp = await fetch(`/api/vehicles/${encodeURIComponent(vId)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const resData = await resp.json();
            if (!resp.ok || !resData?.isSuccess) {
                if (fb) fb.textContent = resData?.message || 'Không thể cập nhật bài đăng.';
                btn.disabled = false;
                return;
            }
            await loadOwnerCars();
            await openOwnerVehicleDetail(vId);
        } catch {
            if (fb) fb.textContent = 'Lỗi kết nối máy chủ.';
            btn.disabled = false;
        }
    });
}



// filter menu

filterTrigger?.addEventListener('click', (e) => {

    e.stopPropagation();

    const isOpen = filterTrigger.getAttribute('aria-expanded') === 'true';

    filterTrigger.setAttribute('aria-expanded', String(!isOpen));

    if (filterMenu) filterMenu.hidden = isOpen;

});



// close filter outside

document.addEventListener('click', (event) => {

    if (!filterTrigger?.contains(event.target) && !filterMenu?.contains(event.target)) {

        if (filterMenu && !filterMenu.hidden) {

            filterMenu.hidden = true;

            filterTrigger?.setAttribute('aria-expanded', 'false');

        }

    }

});



filterMenu?.addEventListener('click', event => {

    const option = event.target.closest('[data-filter]');

    if (!option || !filterLabel) return;



    currentFilter = option.dataset.filter;

    filterLabel.textContent = option.textContent.trim();

    filterTrigger.setAttribute('aria-expanded', 'false');

    filterMenu.hidden = true;

    renderOwnerCars();

});



// switch car tab

document.querySelectorAll('.vehicle-tab:not(.owner-trip-tab)').forEach(tab => {

    tab.addEventListener('click', () => {

        document.querySelectorAll('.vehicle-tab:not(.owner-trip-tab)').forEach(item => {

            const isActive = item === tab;

            item.classList.toggle('active', isActive);

            item.setAttribute('aria-selected', String(isActive));

        });

        renderOwnerCars();

    });

});



document.querySelectorAll('.register-trigger').forEach(button => {
    button.addEventListener('click', (e) => {
        e.preventDefault();
        if (!window.AzuStore?.isLoggedIn()) {
            sessionStorage.setItem('azuCarReturnTo', '/carregistermode?start=true');
            const loginModal = document.getElementById('loginModal');
            if (loginModal) {
                loginModal.classList.add('active');
                return;
            }
        }
        window.location.href = '/carregistermode?start=true';
    });
});



renderOwnerCars();



// sidebar navigation


// owner submenu toggle
const ownerMenuToggle = document.getElementById('nav-become-owner');
const ownerSubmenu = document.getElementById('owner-submenu');

if (ownerMenuToggle && ownerSubmenu) {
    ownerMenuToggle.addEventListener('click', event => {
        event.preventDefault();
        const isExpanded = ownerMenuToggle.getAttribute('aria-expanded') === 'true';
        ownerMenuToggle.setAttribute('aria-expanded', String(!isExpanded));
        ownerSubmenu.hidden = isExpanded;
        ownerSubmenu.style.display = isExpanded ? 'none' : 'flex';
    });
}

const sideLinks = document.querySelectorAll('.side-link');

const contentSections = document.querySelectorAll('.content-section');



function applyRolePermissions() {

    loadOwnerCars();

    const isOwner = window.AzuStore?.isOwner ? window.AzuStore.isOwner() : false;



    // update label

    const navTextEl = document.getElementById('nav-become-owner-text');

    if (navTextEl) {

        navTextEl.textContent = isOwner ? 'Quản lý xe' : 'Trở thành chủ xe';

    }



    const pageHeadingTitle = document.getElementById('page-title');

    if (pageHeadingTitle) {

        pageHeadingTitle.textContent = isOwner ? 'Danh sách xe' : 'Trở thành chủ xe';

    }



    // owner links

    const ownerOnlyLinks = document.querySelectorAll('.side-link.owner-only');

    ownerOnlyLinks.forEach(link => {

        link.style.display = isOwner ? 'flex' : 'none';

    });



    // register button

    const sidebarRegisterBtn = document.getElementById('sidebarRegisterBtn');

    if (sidebarRegisterBtn) {

        sidebarRegisterBtn.style.display = isOwner ? 'none' : 'inline-flex';

    }



    // register banner

    const registerBanner = document.getElementById('renterRegisterBanner');

    if (registerBanner) {

        registerBanner.style.display = isOwner ? 'none' : 'flex';

    }



    // redirect non-owner

    const currentHash = (window.location.hash || '').replace('#', '');

    const ownerSections = ['danh-sach-xe', 'danh-sach-xe-content', 'quan-ly-chuyen', 'quan-ly-chuyen-content', 'lich-xe', 'lich-xe-content', 'doanh-thu', 'doanh-thu-content', 'hop-dong', 'hop-dong-content'];

    if (!isOwner) {

        if (document.getElementById('cam-nang-content') && (!currentHash || ownerSections.includes(currentHash))) {

            switchSection('cam-nang');

            window.history.replaceState(null, '', '#cam-nang');

        }

    } else {

        if (!currentHash) {

            switchSection('danh-sach-xe-content');

            window.history.replaceState(null, '', '#danh-sach-xe-content');

        }

    }

}



function switchSection(targetId) {

    if (!targetId) return;

    const cleanId = targetId.startsWith('#') ? targetId.slice(1) : targetId;



    // check owner role

    const isOwner = window.AzuStore?.isOwner ? window.AzuStore.isOwner() : false;

    const ownerSections = ['danh-sach-xe', 'danh-sach-xe-content', 'quan-ly-chuyen', 'quan-ly-chuyen-content', 'lich-xe', 'lich-xe-content', 'doanh-thu', 'doanh-thu-content', 'hop-dong', 'hop-dong-content'];

    if (!isOwner && ownerSections.includes(cleanId)) {

        targetId = 'cam-nang';

    }



    // route aliases

    let resolvedId = cleanId;

    if (cleanId === 'cam-nang') resolvedId = 'cam-nang-content';

    if (cleanId === 'lich-xe' || cleanId === 'lich-xe-content') {
        resolvedId = 'danh-sach-xe-content';
        if (isOwner) loadOwnerCars();
    }

    if (cleanId === 'danh-sach-xe') {

        resolvedId = 'danh-sach-xe-content';

        loadOwnerCars();

    }

    if (cleanId === 'quan-ly-chuyen' || cleanId === 'quan-ly-chuyen-content') {

        resolvedId = 'quan-ly-chuyen-content';

        if (isOwner) loadOwnerTrips();

    }

    if (cleanId === 'hop-dong') resolvedId = 'hop-dong-content';

    if (cleanId === 'bao-mat') resolvedId = 'bao-mat-content';

    if (cleanId === 'doanh-thu') {

        resolvedId = 'doanh-thu-content';

        if (isOwner) loadOwnerRevenue();

    }

    if (!isOwner && ownerSections.includes(cleanId)) {

        resolvedId = 'cam-nang-content';

    }



    let sectionEl = document.getElementById(resolvedId);

    if (!sectionEl && !resolvedId.endsWith('-content')) {

        sectionEl = document.getElementById(`${resolvedId}-content`);

    }



    if (!sectionEl) return;



    // active sidebar

    sideLinks.forEach(link => {

        const href = (link.getAttribute('href') || '').replace('#', '');

        const isMatch = href === cleanId || 

                        href === resolvedId || 

                        `${href}-content` === resolvedId ||

                        href === resolvedId.replace('-content', '');

        link.classList.toggle('active', isMatch);

    });



    // show section

    contentSections.forEach(section => {

        section.hidden = (section !== sectionEl);

    });

}



sideLinks.forEach(link => {

    link.addEventListener('click', function(e) {

        const targetHref = this.getAttribute('href');

        if (!targetHref?.startsWith('#')) return;

        e.preventDefault();

        switchSection(targetHref);

        window.history.replaceState(null, '', targetHref);

    });

});



// back buttons

document.querySelectorAll('.btn-back').forEach(btn => {

    btn.addEventListener('click', () => {

        if (btn.classList.contains('btn-back-home')) {

            window.location.href = '/';

        } else {

            switchSection('danh-sach-xe-content');

            window.history.replaceState(null, '', '#danh-sach-xe-content');

        }

    });

});



// guide modal
const processModal = document.getElementById('processModal');
const decreeModal = document.getElementById('decreeModal');

document.querySelectorAll('[data-open-modal="process"], #open-process-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (processModal) processModal.hidden = false;
    });
});

document.querySelectorAll('[data-open-modal="decree"], #open-decree-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (decreeModal) decreeModal.hidden = false;
    });
});



document.querySelectorAll('.dialog-backdrop').forEach(modal => {

    modal.querySelector('.dialog-close')?.addEventListener('click', () => {

        modal.hidden = true;

    });

    modal.addEventListener('click', (e) => {

        if (e.target === modal) modal.hidden = true;

    });

});



document.addEventListener('keydown', (e) => {

    if (e.key === 'Escape') {

        document.querySelectorAll('.dialog-backdrop').forEach(modal => {

            modal.hidden = true;

        });

    }

});







// doc templates

const DOC_TEMPLATES = {

    rentalContract: {

        title: 'HỢP ĐỒNG CHO THUÊ XE TỰ LÁI',

        subtitle: 'Mẫu số 01/HĐ-AZU • Xác thực điện tử VNeID Mức 2',

        badge: 'Hợp đồng cho thuê',

        content: `

            <div class="contract-info-grid">

                <div class="info-block">

                    <h4>BÊN CHO THUÊ (BÊN A)</h4>

                    <p><strong>Chủ xe:</strong> Ai đó (Chủ xe AZU Car)</p>

                    <p><strong>Số điện thoại:</strong> 0905 123 456</p>

                    <p><strong>Định danh:</strong> CCCD gắn chip (VNeID Cấp 2)</p>

                </div>

                <div class="info-block">

                    <h4>BÊN THUÊ XE (BÊN B)</h4>

                    <p><strong>Khách thuê:</strong> Nguyễn Hoàng Nam</p>

                    <p><strong>Số điện thoại:</strong> 0912 345 678</p>

                    <p><strong>GPLX:</strong> Hạng B2 • Số: 790182******</p>

                </div>

            </div>



            <div class="info-block">

                <h4>THÔNG TIN PHƯƠNG TIỆN CHO THUÊ</h4>

                <p><strong>Phương tiện:</strong> VinFast VF8 Plus (Biển số: 43A-888.99)</p>

                <p><strong>Thời gian thuê:</strong> 24/10/2026 08:00 - 26/10/2026 20:00 (2 ngày)</p>

                <p><strong>Đơn giá thuê:</strong> 1.600.000 đ/ngày • <strong>Tổng:</strong> <span style="color: #2563eb; font-weight: 700;">3.200.000 đ</span></p>

                <p><strong>Tiền cọc đảm bảo:</strong> 15.000.000 đ (Được giữ an toàn qua AZU Car)</p>

            </div>



            <div class="contract-terms-box">

                <p><strong>Điều khoản cam kết:</strong> Bên B cam kết điều khiển phương tiện đúng luật giao thông, chịu hoàn toàn trách nhiệm đối với các lỗi vi phạm và phạt nguội phát sinh trong thời gian thuê. Bên A cam kết xe đầy đủ đăng kiểm, bảo hiểm bắt buộc và thiết bị giám sát hành trình hoạt động ổn định.</p>

            </div>



            <div class="contract-signature-row">

                <div class="sig-box">

                    <h5>CHỮ KÝ ĐIỆN TỬ BÊN A</h5>

                    <div class="sig-badge">

                        <i class="fa-solid fa-signature"></i> ĐÃ KÝ ĐIỆN TỬ (VNeID)

                    </div>

                </div>

                <div class="sig-box">

                    <h5>CHỮ KÝ ĐIỆN TỬ BÊN B</h5>

                    <div class="sig-badge">

                        <i class="fa-solid fa-signature"></i> ĐÃ KÝ ĐIỆN TỬ (VNeID)

                    </div>

                </div>

            </div>

        `

    },

    handoverContract: {

        title: 'BIÊN BẢN BÀN GIAO XE & HIỆN TRẠNG',

        subtitle: 'Mẫu số 02/BBBG-AZU • Kèm hình ảnh hiện trạng 4 góc xe',

        badge: 'Biên bản mẫu',

        content: `

            <div class="contract-info-grid">

                <div class="info-block">

                    <h4>THÔNG TIN PHƯƠNG TIỆN</h4>

                    <p><strong>Xe:</strong> VinFast VF8 Plus (43A-888.99)</p>

                    <p><strong>Chỉ số ODO:</strong> 14.250 km</p>

                    <p><strong>Mức năng lượng:</strong> Pin 95%</p>

                </div>

                <div class="info-block">

                    <h4>GIẤY TỜ BÀN GIAO KÈM THEO</h4>

                    <p>• Bản sao công chứng Đăng ký xe</p>

                    <p>• Giấy chứng nhận Đăng kiểm (Hạn 2028)</p>

                    <p>• Giấy chứng nhận Bảo hiểm bắt buộc TNDS</p>

                </div>

            </div>



            <div class="info-block">

                <h4>HIỆN TRẠNG NGOẠI THẤT & PHỤ KIỆN</h4>

                <p><strong>Ngoại thất:</strong> Thân vỏ nguyên vẹn, chụp ảnh 4 góc xe đã lưu trên hệ thống.</p>

                <p><strong>Nội thất & Tiện ích:</strong> Ghế da sạch sẽ, màn hình trung tâm hoạt động tốt, bộ sạc di động theo xe đầy đủ, lốp dự phòng và bộ cứu hộ đạt chuẩn.</p>

            </div>



            <div class="contract-terms-box">

                <p><strong>Xác nhận bàn giao:</strong> Hai bên đã cùng kiểm tra thực tế tình trạng phương tiện, đồng ý ký tên xác nhận hiện trạng xe tại thời điểm giao dịch và cam kết hoàn trả đúng nguyên trạng khi kết thúc thời gian thuê.</p>

            </div>



            <div class="contract-signature-row">

                <div class="sig-box">

                    <h5>ĐẠI DIỆN BÀN GIAO (BÊN A)</h5>

                    <div class="sig-badge">

                        <i class="fa-solid fa-check"></i> ĐÃ XÁC NHẬN GIAO XE

                    </div>

                </div>

                <div class="sig-box">

                    <h5>ĐẠI DIỆN NHẬN XE (BÊN B)</h5>

                    <div class="sig-badge">

                        <i class="fa-solid fa-check"></i> ĐÃ NHẬN XE & GIẤY TỜ

                    </div>

                </div>

            </div>

        `

    },

    policyDecree: {

        title: 'CHÍNH SÁCH BẢO MẬT THEO NGHỊ ĐỊNH 13/2023/NĐ-CP',

        subtitle: 'Quy chuẩn bảo vệ dữ liệu cá nhân & phương tiện của Chủ xe AZU Car',

        badge: 'Quy định pháp luật',

        content: `

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>1. Nguyên tắc tuân thủ pháp luật:</strong> AZU Car cam kết thực hiện đầy đủ các biện pháp kỹ thuật và pháp lý nhằm bảo vệ dữ liệu cá nhân của Chủ xe theo đúng tinh thần Nghị định số 13/2023/NĐ-CP của Chính phủ về bảo vệ dữ liệu cá nhân.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>2. Phạm vi dữ liệu được bảo vệ:</strong> Bao gồm họ tên, số điện thoại, CCCD gắn chip, giấy chứng nhận đăng ký xe, đăng kiểm, tài khoản ngân hàng và toàn bộ lịch sử giao dịch cho thuê xe trên nền tảng.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>3. Biện pháp kỹ thuật an toàn:</strong> Toàn bộ dữ liệu được mã hóa đa tầng bằng thuật toán chuẩn ngân hàng AES-256 khi lưu trữ và truyền qua giao thức HTTPS/TLS 1.3. Hệ thống có tường lửa chống tấn công mạng và tự động sao lưu định kỳ.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>4. Cam kết không chia sẻ thương mại:</strong> AZU Car tuyệt đối không bán, cho thuê hoặc chia sẻ dữ liệu của Chủ xe cho bất kỳ bên tiếp thị quảng cáo nào khi chưa có sự đồng ý rõ ràng bằng văn bản điện tử.</p>

            </div>

        `

    },

    policyGps: {

        title: 'CHÍNH SÁCH QUẢN LÝ THIẾT BỊ ĐỊNH VỊ GPS & GIÁM SÁT HÀNH TRÌNH',

        subtitle: 'Quy chuẩn bảo vệ tài sản và tôn trọng quyền riêng tư của Chủ xe',

        badge: 'Quy chế an toàn',

        content: `

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>1. Mục đích giám sát:</strong> Dữ liệu GPS được sử dụng nhằm mục đích bảo vệ tài sản của Chủ xe, hỗ trợ cứu hộ khẩn cấp và giải quyết các sự cố va chạm hoặc vi phạm giao thông phát sinh trong chuyến đi.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>2. Giới hạn thời gian theo dõi:</strong> Hệ thống chỉ ghi nhận dữ liệu định vị và lộ trình khi chuyến thuê xe đang có hiệu lực. Ngoài khoảng thời gian cho thuê, hệ thống tự động ngừng ghi nhận vị trí nhằm bảo đảm quyền riêng tư cá nhân của Chủ xe.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>3. Cảnh báo thông minh:</strong> Tự động cảnh báo ngay cho Chủ xe khi xe di chuyển quá tốc độ tối đa cho phép, có dấu hiệu đi qua biên giới hoặc thiết bị GPS bị ngắt nguồn đột ngột.</p>

            </div>

        `

    },

    policyDataCollection: {

        title: 'QUY ĐỊNH THU THẬP VÀ XỬ LÝ DỮ LIỆU CÁ NHÂN',

        subtitle: 'Minh bạch quy trình tiếp nhận và quản lý thông tin Chủ xe',

        badge: 'Điều khoản chi tiết',

        content: `

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>1. Mục đích thu thập:</strong> Phục vụ thẩm định điều kiện xe cho thuê, khởi tạo hợp đồng điện tử tự động và kết nối khách thuê an toàn.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>2. Thời hạn lưu trữ:</strong> Dữ liệu hồ sơ phương tiện và chứng từ điện tử được lưu trữ tối thiểu 03 năm theo quy định về lưu trữ dữ liệu điện tử tại Việt Nam.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>3. Cơ chế bảo vệ:</strong> Áp dụng cơ chế phân quyền truy cập nghiêm ngặt. Chỉ nhân sự phụ trách nghiệp vụ thẩm định được cấp quyền xem xét hồ sơ của Chủ xe.</p>

            </div>

        `

    },

    policyContractSecurity: {

        title: 'QUY CHẾ BẢO MẬT HỢP ĐỒNG & THÔNG TIN TÀI KHOẢN',

        subtitle: 'Đảm bảo an toàn tuyệt đối cho mọi giao dịch tài chính',

        badge: 'Bảo mật tài chính',

        content: `

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>1. Ký số bảo mật:</strong> Hợp đồng điện tử và biên bản bàn giao được ký bằng định danh điện tử VNeID Mức 2, có giá trị pháp lý tương đương văn bản công chứng.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>2. Bảo mật tài khoản thanh toán:</strong> Mọi khoản thanh toán tiền thuê xe và đối soát được thực hiện qua cổng thanh toán bảo mật liên kết ngân hàng. Thông tin tài khoản được mã hóa và không bao giờ lộ ra bên ngoài.</p>

            </div>

        `

    },

    policyDataRights: {

        title: 'QUYỀN KIỂM SOÁT VÀ YÊU CẦU XÓA THÔNG TIN CỦA CHỦ XE',

        subtitle: 'Quyền của Chủ thể dữ liệu theo Điều 9 Nghị định 13/2023/NĐ-CP',

        badge: 'Quyền chủ xe',

        content: `

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>1. Quyền tra cứu:</strong> Chủ xe có quyền tra cứu toàn bộ lịch sử truy cập dữ liệu, xuất bản sao chứng từ và xem lại tất cả các chuyến đi đã thực hiện.</p>

            </div>

            <div class="contract-terms-box" style="margin-bottom: 12px;">

                <p><strong>2. Quyền yêu cầu xóa thông tin:</strong> Khi Chủ xe ngừng kinh doanh cho thuê xe trên AZU Car, Chủ xe có quyền yêu cầu hệ thống gỡ bỏ toàn bộ ảnh chụp giấy tờ và dữ liệu cá nhân theo quy định.</p>

            </div>

        `

    }

};



function openDocPreview(docKey) {

    const doc = DOC_TEMPLATES[docKey];

    if (!doc) return;

    const modal = document.getElementById('docPreviewModal');

    const titleEl = document.getElementById('docModalTitle');

    const subEl = document.getElementById('docModalSubtitle');

    const badgeEl = document.getElementById('docModalBadge');

    const bodyEl = document.getElementById('docModalBody');



    if (titleEl) titleEl.textContent = doc.title;

    if (subEl) subEl.textContent = doc.subtitle;

    if (badgeEl) badgeEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${doc.badge}`;

    if (bodyEl) bodyEl.innerHTML = doc.content;



    if (modal) modal.hidden = false;

}



// contract buttons

document.getElementById('openRentalContractBtn')?.addEventListener('click', () => openDocPreview('rentalContract'));

document.getElementById('openHandoverContractBtn')?.addEventListener('click', () => openDocPreview('handoverContract'));



// privacy links

document.getElementById('openDataCollectionPolicyBtn')?.addEventListener('click', () => openDocPreview('policyDataCollection'));

document.getElementById('openContractSecurityPolicyBtn')?.addEventListener('click', () => openDocPreview('policyContractSecurity'));

document.getElementById('openDataRightsPolicyBtn')?.addEventListener('click', () => openDocPreview('policyDataRights'));



// close modal

document.getElementById('closeDocModalBtn')?.addEventListener('click', () => {

    const modal = document.getElementById('docPreviewModal');

    if (modal) modal.hidden = true;

});



// init tab

if (window.location.hash) {

    switchSection(window.location.hash);

} else {

    const activeLink = document.querySelector('.side-link.active');

    if (activeLink) {

        switchSection(activeLink.getAttribute('href'));

    }

}



// calendar & vehicle schedule
const calendarDays = document.getElementById('calendarDays');
const calendarMonthLabel = document.getElementById('calendarMonthLabel');
let displayedMonth = new Date();
let currentCalendarVehicleId = null;
let currentVehicleDetail = null;

function toLocalDateValue(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

async function populateCalendarVehicleSelect(selectedVehicleId) {
    const sel = document.getElementById('calendarVehicleSelect');
    if (!sel) return;

    if (!cachedOwnerCars || cachedOwnerCars.length === 0) {
        await loadOwnerCars();
    }

    sel.replaceChildren();
    if (!cachedOwnerCars || cachedOwnerCars.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Bạn chưa có xe nào để quản lý lịch';
        sel.appendChild(opt);
        return;
    }

    cachedOwnerCars.forEach(car => {
        const opt = document.createElement('option');
        opt.value = car.vehicleId;
        opt.textContent = `${car.licensePlate || 'Chưa biển'} - ${car.name}`;
        if (selectedVehicleId && String(selectedVehicleId) === String(car.vehicleId)) {
            opt.selected = true;
        }
        sel.appendChild(opt);
    });

    const targetId = selectedVehicleId || sel.value || cachedOwnerCars[0].vehicleId;
    sel.value = targetId;
    await loadVehicleSchedule(targetId);
}

async function loadVehicleSchedule(vehicleId) {
    if (!vehicleId) return;
    currentCalendarVehicleId = vehicleId;

    const car = (cachedOwnerCars || []).find(c => String(c.vehicleId) === String(vehicleId));
    if (car) {
        const thumb = document.getElementById('calVehicleThumb');
        const nameEl = document.getElementById('calVehicleName');
        const plateEl = document.getElementById('calVehiclePlate');
        const priceEl = document.getElementById('calVehiclePrice');
        const statusEl = document.getElementById('calVehicleStatus');

        if (thumb) thumb.src = car.coverImageUrl || '/images/logo_transparent.png';
        if (nameEl) nameEl.textContent = car.name;
        if (plateEl) plateEl.textContent = car.licensePlate || 'Chưa có biển';
        if (priceEl) priceEl.textContent = Number(car.pricePerDay || 0).toLocaleString('vi-VN') + ' đ/ngày';
        if (statusEl) {
            statusEl.textContent = car.moderationStatus === 'Public' ? 'Đang hoạt động' : (car.status || 'Chờ duyệt');
            statusEl.style.color = car.moderationStatus === 'Public' ? '#16a34a' : '#ea580c';
        }
    }

    try {
        const resp = await fetch(`/api/vehicles/${vehicleId}`);
        if (!resp.ok) return;
        const resData = await resp.json();
        const detail = resData?.data || resData;
        currentVehicleDetail = detail;

        renderCalendar();
        renderBlockedRangesList(detail.blockedRanges || []);
    } catch(e) {
        console.warn('Lỗi khi tải lịch xe:', e);
    }
}

function renderBlockedRangesList(blockedRanges) {
    const listEl = document.getElementById('blockedRangesList');
    const countEl = document.getElementById('blockedRangesCount');
    if (!listEl) return;

    if (countEl) countEl.textContent = String(blockedRanges.length);
    listEl.replaceChildren();

    if (blockedRanges.length === 0) {
        listEl.innerHTML = '<p style="font-size: 12.5px; color: #94a3b8; margin: 0;">Chưa có khoảng lịch bận nào.</p>';
        return;
    }

    blockedRanges.forEach(b => {
        const startStr = new Date(b.startDate).toLocaleDateString('vi-VN');
        const endStr = new Date(b.endDate).toLocaleDateString('vi-VN');
        const item = document.createElement('div');
        item.style.cssText = 'background: #fff; border: 1px solid #fee2e2; border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;';

        const textDiv = document.createElement('div');
        textDiv.innerHTML = `
            <div style="font-weight: 700; font-size: 13px; color: #991b1b;"><i class="fa-solid fa-lock" style="font-size: 11px;"></i> ${startStr} - ${endStr}</div>
            <div style="font-size: 12px; color: #64748b;">${b.reason || 'Chủ xe bận'}</div>
        `;

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.style.cssText = 'background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;';
        delBtn.textContent = 'Mở khóa';
        delBtn.title = 'Gỡ bỏ lịch bận này';
        delBtn.addEventListener('click', async () => {
            if (!b.id) {
                alert('Không tìm thấy mã lịch bận.');
                return;
            }
            if (!confirm(`Bạn có chắc muốn mở khóa khoảng lịch ${startStr} - ${endStr}?`)) return;
            try {
                delBtn.disabled = true;
                const delResp = await fetch(`/api/vehicles/unavailabilities/${b.id}`, { method: 'DELETE' });
                const delResData = await delResp.json();
                if (delResp.ok && delResData.isSuccess) {
                    alert('Đã mở khóa lịch thành công!');
                    await loadVehicleSchedule(currentCalendarVehicleId);
                } else {
                    alert('Lỗi: ' + (delResData?.message || 'Không thể mở khóa lịch.'));
                }
            } catch(e) {
                alert('Lỗi kết nối máy chủ.');
            } finally {
                delBtn.disabled = false;
            }
        });

        item.append(textDiv, delBtn);
        listEl.appendChild(item);
    });
}

function renderCalendar() {
    if (!calendarDays || !calendarMonthLabel) return;

    const year = displayedMonth.getFullYear();
    const month = displayedMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const firstWeekday = (monthStart.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    calendarMonthLabel.textContent = new Intl.DateTimeFormat('vi-VN', {
        month: 'long',
        year: 'numeric'
    }).format(monthStart);

    calendarDays.replaceChildren();

    const blocked = currentVehicleDetail?.blockedRanges || [];
    const booked = currentVehicleDetail?.bookedRanges || [];
    const todayMid = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();

    for (let cellIndex = 0; cellIndex < cellCount; cellIndex++) {
        const date = new Date(year, month, cellIndex - firstWeekday + 1);
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day';
        dayCell.setAttribute('role', 'gridcell');
        dayCell.classList.toggle('is-adjacent', date.getMonth() !== month);

        const dayNumber = document.createElement('span');
        dayNumber.className = 'calendar-day-number';
        dayNumber.textContent = String(date.getDate());
        dayCell.appendChild(dayNumber);

        if (date.getMonth() === month) {
            const dateMid = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
            const isPast = dateMid < todayMid;

            const matchedBooked = booked.find(b => {
                const bS = new Date(b.startDate);
                const bE = new Date(b.endDate);
                const sMid = new Date(bS.getFullYear(), bS.getMonth(), bS.getDate()).getTime();
                const eMid = new Date(bE.getFullYear(), bE.getMonth(), bE.getDate()).getTime();
                return dateMid >= sMid && dateMid <= eMid;
            });

            const matchedBlocked = blocked.find(b => {
                const bS = new Date(b.startDate);
                const bE = new Date(b.endDate);
                const sMid = new Date(bS.getFullYear(), bS.getMonth(), bS.getDate()).getTime();
                const eMid = new Date(bE.getFullYear(), bE.getMonth(), bE.getDate()).getTime();
                return dateMid >= sMid && dateMid <= eMid;
            });

            const availability = document.createElement('span');
            availability.className = 'calendar-availability';

            if (isPast) {
                dayCell.style.background = '#f8fafc';
                dayCell.style.color = '#94a3b8';
                availability.textContent = 'Đã qua';
                availability.style.background = '#f1f5f9';
                availability.style.color = '#94a3b8';
            } else if (matchedBooked) {
                dayCell.style.background = '#dbeafe';
                dayCell.style.color = '#1e40af';
                dayCell.style.border = '1px solid #93c5fd';
                availability.textContent = 'Có chuyến';
                availability.style.background = '#bfdbfe';
                availability.style.color = '#1e3a8a';
                dayCell.title = 'Đã có khách thuê đặt chuyến';
            } else if (matchedBlocked) {
                dayCell.style.background = '#fee2e2';
                dayCell.style.color = '#991b1b';
                dayCell.style.border = '1px solid #fca5a5';
                availability.innerHTML = '<i class="fa-solid fa-lock" style="font-size: 8px;"></i> Đã khóa';
                availability.style.background = '#fecaca';
                availability.style.color = '#7f1d1d';
                dayCell.title = `Chủ xe tự khóa: ${matchedBlocked.reason || 'Bận'}`;
            } else {
                dayCell.style.background = '#ffffff';
                dayCell.style.color = '#16a34a';
                dayCell.style.cursor = 'pointer';
                availability.textContent = 'Trống';
                availability.style.background = '#dcfce7';
                availability.style.color = '#15803d';

                dayCell.addEventListener('click', () => {
                    const dateStr = toLocalDateValue(date);
                    const startInp = document.getElementById('blockStartDate');
                    const endInp = document.getElementById('blockEndDate');
                    if (startInp) startInp.value = dateStr;
                    if (endInp) endInp.value = dateStr;
                    dayCell.style.outline = '2px solid #ea580c';
                    setTimeout(() => { dayCell.style.outline = 'none'; }, 1000);
                });
            }

            dayCell.appendChild(availability);
        }

        calendarDays.appendChild(dayCell);
    }
}

function switchToCarCalendar(vehicleId) {
    switchSection('lich-xe');
    window.history.pushState(null, '', '#lich-xe');
    populateCalendarVehicleSelect(vehicleId);
}

document.getElementById('previousMonth')?.addEventListener('click', () => {
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
    renderCalendar();
});

document.getElementById('nextMonth')?.addEventListener('click', () => {
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1);
    renderCalendar();
});

document.getElementById('calendarVehicleSelect')?.addEventListener('change', (e) => {
    loadVehicleSchedule(e.target.value);
});

document.getElementById('quickReasonSelect')?.addEventListener('change', (e) => {
    const val = e.target.value;
    const input = document.getElementById('blockReasonInput');
    if (input) {
        if (val === 'custom') {
            input.value = '';
            input.focus();
        } else {
            input.value = val;
        }
    }
});

document.getElementById('btnSubmitBlockSchedule')?.addEventListener('click', async () => {
    const vehicleId = document.getElementById('calendarVehicleSelect')?.value;
    const startDate = document.getElementById('blockStartDate')?.value;
    const endDate = document.getElementById('blockEndDate')?.value;
    const reason = document.getElementById('blockReasonInput')?.value.trim();

    if (!vehicleId) {
        alert('Vui lòng chọn xe để khóa lịch.');
        return;
    }
    if (!startDate || !endDate) {
        alert('Vui lòng chọn ngày bắt đầu và ngày kết thúc.');
        return;
    }
    if (new Date(endDate) < new Date(startDate)) {
        alert('Ngày kết thúc không được trước ngày bắt đầu.');
        return;
    }

    const btn = document.getElementById('btnSubmitBlockSchedule');
    btn.disabled = true;
    try {
        const resp = await fetch(`/api/vehicles/${vehicleId}/unavailabilities`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                startDate: startDate + 'T00:00:00',
                endDate: endDate + 'T23:59:59',
                reason: reason || 'Chủ xe bận'
            })
        });
        const resData = await resp.json();
        if (resp.ok && resData.isSuccess) {
            alert('Đã khóa lịch xe thành công!');
            await loadVehicleSchedule(vehicleId);
        } else {
            alert('Lỗi: ' + (resData?.message || 'Không thể khóa lịch. Vui lòng kiểm tra lại.'));
        }
    } catch(e) {
        alert('Lỗi kết nối máy chủ.');
    } finally {
        btn.disabled = false;
    }
});



let cachedOwnerBookings = [];

let currentOwnerTripStatus = 'all';

function getOwnerTripStatusBadge(status) {
    switch (status) {
        case 'Pending':
            return { text: 'Chờ duyệt', bg: '#fef3c7', color: '#b45309' };
        case 'Accepted':
            return { text: 'Đã duyệt (Chờ giao xe)', bg: '#dcfce7', color: '#15803d' };
        case 'Ongoing':
            return { text: 'Đang trong chuyến', bg: '#dbeafe', color: '#1d4ed8' };
        case 'Completed':
            return { text: 'Hoàn tất', bg: '#f1f5f9', color: '#475569' };
        case 'Cancelled':
            return { text: 'Đã hủy', bg: '#fee2e2', color: '#b91c1c' };
        case 'Rejected':
            return { text: 'Đã từ chối', bg: '#fee2e2', color: '#b91c1c' };
        case 'Expired':
            return { text: 'Hết hạn', bg: '#f3f4f6', color: '#6b7280' };
        default:
            return { text: status, bg: '#f1f5f9', color: '#475569' };
    }
}

function filterOwnerBookingsByTab(allItems, status) {
    if (!status || status === 'all') return allItems;
    if (status === 'Cancelled' || status === 'Rejected') {
        return allItems.filter(b => ['Cancelled', 'Rejected', 'Expired'].includes(b.status));
    }
    return allItems.filter(b => b.status === status);
}

function updateOwnerTripTabCounts(allItems) {
    const counts = {
        all: allItems.length,
        Pending: allItems.filter(b => b.status === 'Pending').length,
        Accepted: allItems.filter(b => b.status === 'Accepted').length,
        Ongoing: allItems.filter(b => b.status === 'Ongoing').length,
        Completed: allItems.filter(b => b.status === 'Completed').length,
        Cancelled: allItems.filter(b => ['Cancelled', 'Rejected', 'Expired'].includes(b.status)).length
    };
    const labels = {
        all: 'Tất cả',
        Pending: 'Chờ duyệt',
        Accepted: 'Đã duyệt',
        Ongoing: 'Đang thuê',
        Completed: 'Hoàn tất',
        Cancelled: 'Đã từ chối'
    };
    document.querySelectorAll('.owner-trip-tab').forEach(tab => {
        const key = tab.dataset.tripStatus || 'all';
        if (labels[key] !== undefined) {
            tab.textContent = `${labels[key]} (${counts[key] ?? 0})`;
        }
    });
}

async function loadOwnerTrips(status = currentOwnerTripStatus) {
    currentOwnerTripStatus = status;
    const listEl = document.getElementById('owner-trips-list');
    const emptyEl = document.getElementById('owner-trips-empty');
    if (!listEl) return;

    listEl.innerHTML = '<div style="text-align: center; padding: 32px; color: #64748b;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 8px;"></i> Đang tải danh sách chuyến đi...</div>';
    listEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;

    try {
        const resp = await fetch('/api/bookings/owner-requests');
        if (!resp.ok) {
            listEl.innerHTML = '<div style="text-align: center; color: #ef4444; padding: 24px;">Vui lòng đăng nhập với tài khoản chủ xe để xem các chuyến đi.</div>';
            return;
        }

        const resData = await resp.json();
        const allItems = resData?.data || [];
        cachedOwnerBookings = allItems;
        updateOwnerTripTabCounts(allItems);
        renderCalendar();
        renderOwnerTrips(filterOwnerBookingsByTab(allItems, currentOwnerTripStatus));
    } catch (e) {
        console.warn('Lỗi khi tải chuyến của chủ xe:', e);
        listEl.innerHTML = '<div style="text-align: center; color: #ef4444; padding: 24px;">Lỗi kết nối máy chủ khi tải danh sách chuyến đi.</div>';
    }
}

function formatVnTripDate(val, includeTime = false) {
    if (!val) return '—';
    let s = String(val);
    if (s.includes('T') && !s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
        s += 'Z';
    }
    const d = new Date(s);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        ...(includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
    });
}

function renderOwnerTrips(items) {
    const listEl = document.getElementById('owner-trips-list');
    const emptyEl = document.getElementById('owner-trips-empty');
    if (!listEl) return;

    listEl.replaceChildren();

    if (!items || items.length === 0) {
        listEl.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        return;
    }

    listEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;

    items.forEach(req => {
        const card = document.createElement('div');
        card.className = 'owner-car-card';
        card.addEventListener('click', () => {
            window.location.href = `/booking/${req.bookingId}?from=owner`;
        });

        const leftWrap = document.createElement('div');
        leftWrap.style.cssText = 'display:flex;gap:18px;align-items:center;';

        const img = document.createElement('img');
        img.src = req.coverImageUrl || 'https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg';
        img.alt = req.vehicleName || 'Xe tự lái';
        img.style.cssText = 'width:130px;height:88px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;';

        const info = document.createElement('div');
        info.style.cssText = 'display:flex;flex-direction:column;gap:4px;';

        const title = document.createElement('div');
        title.className = 'flat-field-label';
        title.style.cssText = 'font-size:16px;margin-bottom:2px;';
        title.textContent = `#${req.bookingId} - ${req.vehicleName || 'Xe tự lái'} `;
        if (req.licensePlate) {
            const plateBadge = document.createElement('span');
            plateBadge.className = 'plate-badge';
            plateBadge.textContent = req.licensePlate;
            title.appendChild(plateBadge);
        }

        const renterLine = document.createElement('div');
        renterLine.className = 'flat-field-value';
        renterLine.style.fontSize = '13.5px';
        renterLine.innerHTML = `Khách thuê: <strong>${req.renterName || 'Khách thuê'}</strong>`;

        const startStr = formatVnTripDate(req.startDate);
        const endStr = formatVnTripDate(req.endDate);
        const timeLine = document.createElement('div');
        timeLine.className = 'flat-field-value';
        timeLine.style.fontSize = '13.5px';
        timeLine.textContent = `Thời gian: ${startStr} – ${endStr}`;
        if (req.rejectReason) {
            const rejSpan = document.createElement('span');
            rejSpan.style.color = '#dc2626';
            rejSpan.textContent = ` • Lý do: ${req.rejectReason}`;
            timeLine.appendChild(rejSpan);
        }

        info.append(title, renterLine, timeLine);
        leftWrap.append(img, info);

        const rightWrap = document.createElement('div');
        rightWrap.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex-shrink:0;';

        const badge = getOwnerTripStatusBadge(req.status);
        const statusSpan = document.createElement('span');
        statusSpan.style.cssText = `font-size:12px;font-weight:700;background:${badge.bg};color:${badge.color};padding:4px 10px;border-radius:999px;`;
        statusSpan.textContent = badge.text;

        const price = document.createElement('div');
        price.style.cssText = 'font-size:16px;font-weight:800;color:#222222;';
        price.textContent = `${Number(req.priceLockedTotal || 0).toLocaleString('vi-VN')}đ`;

        const actionsRow = document.createElement('div');
        actionsRow.style.cssText = 'display:flex;gap:10px;align-items:center;';

        if (req.status === 'Pending') {
            const acceptBtn = document.createElement('button');
            acceptBtn.type = 'button';
            acceptBtn.className = 'soft-btn-primary';
            acceptBtn.style.cssText = 'height:32px;padding:0 14px;font-size:12.5px;';
            acceptBtn.textContent = 'Duyệt';
            acceptBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!confirm(`Bạn có chắc muốn chấp nhận đơn thuê #${req.bookingId} (${req.vehicleName}) của ${req.renterName}?`)) return;
                acceptBtn.disabled = true;
                try {
                    const r = await fetch(`/api/bookings/${req.bookingId}/respond`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ accept: true })
                    });
                    const d = await r.json();
                    if (r.ok && d.isSuccess) { loadOwnerTrips(); loadOwnerRevenue(); }
                    else { alert('Lỗi: ' + (d?.message || 'Không thể chấp nhận đơn')); }
                } catch { alert('Lỗi kết nối máy chủ.'); }
                finally { acceptBtn.disabled = false; }
            });

            const rejectBtn = document.createElement('button');
            rejectBtn.type = 'button';
            rejectBtn.style.cssText = 'height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#ffffff;border:1px solid #fecaca;border-radius:8px;color:#dc2626;cursor:pointer;';
            rejectBtn.textContent = 'Từ chối';
            rejectBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const reason = prompt('Nhập lý do từ chối đơn thuê:');
                if (reason === null) return;
                rejectBtn.disabled = true;
                try {
                    const r = await fetch(`/api/bookings/${req.bookingId}/respond`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ accept: false, reason: reason || 'Chủ xe bận lịch' })
                    });
                    const d = await r.json();
                    if (r.ok && d.isSuccess) { loadOwnerTrips(); loadOwnerRevenue(); }
                    else { alert('Lỗi: ' + (d?.message || 'Không thể từ chối đơn')); }
                } catch { alert('Lỗi kết nối máy chủ.'); }
                finally { rejectBtn.disabled = false; }
            });

            actionsRow.append(acceptBtn, rejectBtn);
        } else if (req.status === 'Accepted') {
            const handoverBtn = document.createElement('button');
            handoverBtn.type = 'button';
            handoverBtn.style.cssText = 'height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#1c2635;border:none;border-radius:8px;color:#ffffff;cursor:pointer;';
            handoverBtn.textContent = 'Bàn giao xe';
            handoverBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.AzuTripModal?.openHandoverModal) {
                    window.AzuTripModal.openHandoverModal({ type: 'Pickup', trip: req, isOwner: true, onSuccess: () => { loadOwnerTrips(); loadOwnerRevenue(); } });
                }
            });
            actionsRow.appendChild(handoverBtn);
        } else if (req.status === 'Ongoing') {
            const completeBtn = document.createElement('button');
            completeBtn.type = 'button';
            completeBtn.style.cssText = 'height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#ffffff;border:1px solid #1c2635;border-radius:8px;color:#1c2635;cursor:pointer;';
            completeBtn.textContent = 'Nghiệm thu trả xe';
            completeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.AzuTripModal?.openHandoverModal) {
                    window.AzuTripModal.openHandoverModal({ type: 'Return', trip: req, isOwner: true, onSuccess: () => { loadOwnerTrips(); loadOwnerRevenue(); } });
                }
            });
            actionsRow.appendChild(completeBtn);

            if (!req.hasDispute) {
                const disputeBtn = document.createElement('button');
                disputeBtn.type = 'button';
                disputeBtn.className = 'flat-field-action';
                disputeBtn.style.cssText = 'font-size:13px;color:#dc2626;';
                disputeBtn.textContent = 'Khiếu nại';
                disputeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.AzuDisputeModal?.open({ bookingId: req.bookingId, vehicleName: req.vehicleName, otherPartyName: req.renterName, isOwner: true, depositAmount: req.depositAmount || 0, onSuccess: () => loadOwnerTrips() });
                });
                actionsRow.appendChild(disputeBtn);
            }
        } else if (req.status === 'Completed') {
            if (!req.hasReviewed) {
                const reviewBtn = document.createElement('button');
                reviewBtn.type = 'button';
                reviewBtn.style.cssText = 'height:32px;padding:0 14px;font-size:12.5px;font-weight:700;background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;color:#b45309;cursor:pointer;';
                reviewBtn.textContent = 'Đánh giá';
                reviewBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openOwnerReviewModal(req);
                });
                actionsRow.appendChild(reviewBtn);
            } else {
                const reviewedBadge = document.createElement('span');
                reviewedBadge.style.cssText = 'font-size:13px;font-weight:600;color:#008641;';
                reviewedBadge.innerHTML = '<i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá';
                actionsRow.appendChild(reviewedBadge);
            }

            if (!req.hasDispute) {
                const disputeAfterBtn = document.createElement('button');
                disputeAfterBtn.type = 'button';
                disputeAfterBtn.className = 'flat-field-action';
                disputeAfterBtn.style.cssText = 'font-size:13px;color:#dc2626;';
                disputeAfterBtn.textContent = 'Khiếu nại';
                disputeAfterBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.AzuDisputeModal?.open({ bookingId: req.bookingId, vehicleName: req.vehicleName, otherPartyName: req.renterName, isOwner: true, depositAmount: req.depositAmount || 0, onSuccess: () => loadOwnerTrips() });
                });
                actionsRow.appendChild(disputeAfterBtn);
            }
        }

        rightWrap.append(statusSpan, price);
        if (actionsRow.children.length > 0) rightWrap.append(actionsRow);

        card.append(leftWrap, rightWrap);
        listEl.appendChild(card);
    });
}

async function loadOwnerBookingRequests() {
    await loadOwnerTrips();
}

document.querySelectorAll('.owner-trip-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.owner-trip-tab').forEach(t => {
            t.classList.remove('active');
            t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        loadOwnerTrips(tab.dataset.tripStatus || 'all');
    });
});



async function loadOwnerRevenue() {

    const grossEl = document.getElementById('revenueGross');

    const commEl = document.getElementById('revenueCommission');

    const netEl = document.getElementById('revenueNet');

    const countEl = document.getElementById('revenueCompletedTrips');

    const tableEl = document.getElementById('revenueTripsTable');

    const bodyEl = document.getElementById('revenueTripsBody');

    const emptyMsgEl = document.getElementById('revenueEmptyMsg');



    if (!grossEl) return;



    try {

        const resp = await fetch('/api/bookings/owner-revenue');

        if (!resp.ok) return;



        const resData = await resp.json();

        if (!resData || !resData.isSuccess || !resData.data) return;



        const data = resData.data;
        const gross = data.grossRentalRevenue ?? data.grossRevenue ?? 0;
        const comm = data.totalCommissionPaid ?? data.platformCommission ?? 0;
        const net = data.netEarnings ?? 0;
        const count = data.totalCompletedTrips ?? data.completedTripsCount ?? 0;

        grossEl.textContent = Number(gross).toLocaleString('vi-VN') + ' đ';
        commEl.textContent = Number(comm).toLocaleString('vi-VN') + ' đ';
        netEl.textContent = Number(net).toLocaleString('vi-VN') + ' đ';
        countEl.textContent = String(count);

        if (Array.isArray(data.trips) && data.trips.length > 0) {
            if (emptyMsgEl) emptyMsgEl.style.display = 'none';
            if (tableEl) tableEl.style.display = 'table';
            if (bodyEl) {
                bodyEl.replaceChildren();
                data.trips.forEach(t => {
                    const tr = document.createElement('tr');
                    tr.style.cssText = 'border-bottom: 1px solid #f1f5f9; transition: background 0.15s;';
                    tr.addEventListener('mouseenter', () => tr.style.background = '#f8fafc');
                    tr.addEventListener('mouseleave', () => tr.style.background = 'transparent');
                    const startStr = new Date(t.startDate).toLocaleDateString('vi-VN');
                    const endStr = new Date(t.endDate).toLocaleDateString('vi-VN');
                    const total = t.totalAmount ?? t.priceLockedTotal ?? 0;
                    const commAmount = t.commissionAmount ?? 0;
                    const netEarning = t.netEarning ?? t.netEarnings ?? 0;

                    tr.innerHTML = `
                        <td style="padding: 10px 12px; font-weight: 600;"><a href="/booking/${t.bookingId}?from=owner" class="booking-link" style="color: #2563eb; text-decoration: none; font-weight: 700;">#${t.bookingId}</a></td>
                        <td style="padding: 10px 12px; color: #334155;"><a href="/booking/${t.bookingId}?from=owner" class="booking-link" style="color: #1e293b; text-decoration: none; font-weight: 600;">${t.vehicleName}</a></td>
                        <td style="padding: 10px 12px; color: #334155;">${t.renterName}</td>
                        <td style="padding: 10px 12px; color: #64748b;">${startStr} - ${endStr} (${t.rentalDays} ngày)</td>
                        <td style="padding: 10px 12px; text-align: right; font-weight: 600; color: #0f172a;">${Number(total).toLocaleString('vi-VN')} đ</td>
                        <td style="padding: 10px 12px; text-align: right; color: #dc2626;">-${Number(commAmount).toLocaleString('vi-VN')} đ</td>
                        <td style="padding: 10px 12px; text-align: right; font-weight: 700; color: #16a34a;">+${Number(netEarning).toLocaleString('vi-VN')} đ</td>
                    `;
                    bodyEl.appendChild(tr);
                });
            }
        } else {

            if (emptyMsgEl) emptyMsgEl.style.display = 'block';

            if (tableEl) tableEl.style.display = 'none';

        }

    } catch (e) {

        console.warn('Lỗi khi tải dữ liệu doanh thu của chủ xe:', e);

    }

}



// owner review modal
let ownerReviewModal = null;
let activeOwnerReviewReq = null;

function ensureOwnerReviewModal() {
    if (ownerReviewModal) return ownerReviewModal;

    ownerReviewModal = document.createElement('div');
    ownerReviewModal.className = 'review-modal-backdrop';
    ownerReviewModal.hidden = true;
    ownerReviewModal.innerHTML = `
        <form class="review-modal" aria-labelledby="owner-review-modal-title">
            <button class="review-modal-close" type="button" aria-label="Đóng popup đánh giá"><i class="fa-solid fa-xmark"></i></button>
            <h2 id="owner-review-modal-title">Đánh giá khách thuê</h2>
            <p class="review-modal-vehicle" id="owner-review-subtitle"></p>
            <label class="review-rating-label">Mức độ hài lòng của bạn về khách thuê:</label>
            <div class="review-stars" role="group" aria-label="Chọn số sao đánh giá">
                ${[1, 2, 3, 4, 5].map(rating => `<button type="button" class="review-star" data-rating="${rating}" aria-label="${rating} sao" aria-pressed="false"><i class="fa-solid fa-star"></i></button>`).join('')}
            </div>
            <p class="review-rating-hint" aria-live="polite">Chọn số sao</p>
            <label class="review-comment-label" for="owner-review-comment">Nhận xét về khách thuê <span>(không bắt buộc)</span></label>
            <textarea id="owner-review-comment" maxlength="1000" rows="3" placeholder="Ví dụ: Khách trả xe đúng giờ, bảo quản xe cẩn thận..."></textarea>
            <p class="review-error" role="alert" hidden></p>
            <button class="review-submit" type="submit" disabled>Gửi đánh giá</button>
        </form>`;
    document.body.appendChild(ownerReviewModal);

    const form = ownerReviewModal.querySelector('form');
    const stars = Array.from(ownerReviewModal.querySelectorAll('.review-star'));
    const ratingHint = ownerReviewModal.querySelector('.review-rating-hint');
    const submitBtn = ownerReviewModal.querySelector('.review-submit');
    const errEl = ownerReviewModal.querySelector('.review-error');
    const ratingLabels = ['', 'Rất tệ', 'Chưa tốt', 'Bình thường', 'Tốt', 'Tuyệt vời'];
    let selectedRating = 0;

    const setRating = (r) => {
        selectedRating = r;
        stars.forEach(star => {
            const isSel = Number(star.dataset.rating) <= r;
            star.classList.toggle('is-selected', isSel);
            star.setAttribute('aria-pressed', String(Number(star.dataset.rating) === r));
        });
        ratingHint.textContent = ratingLabels[r] || 'Chọn số sao';
        submitBtn.disabled = r === 0;
        errEl.hidden = true;
    };

    stars.forEach(star => star.addEventListener('click', () => setRating(Number(star.dataset.rating))));
    ownerReviewModal.querySelector('.review-modal-close').addEventListener('click', () => {
        ownerReviewModal.hidden = true;
        activeOwnerReviewReq = null;
    });
    ownerReviewModal.addEventListener('click', (e) => {
        if (e.target === ownerReviewModal) {
            ownerReviewModal.hidden = true;
            activeOwnerReviewReq = null;
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!activeOwnerReviewReq || selectedRating < 1) return;

        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang gửi...';
        errEl.hidden = true;

        try {
            const res = await fetch(`/api/bookings/${activeOwnerReviewReq.bookingId}/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rating: selectedRating,
                    comment: ownerReviewModal.querySelector('#owner-review-comment').value.trim() || 'Khách thuê rất tốt!'
                })
            });
            const data = await res.json();
            if (!res.ok || !data.isSuccess) {
                throw new Error(data?.message || 'Không thể gửi đánh giá.');
            }

            ownerReviewModal.hidden = true;
            activeOwnerReviewReq = null;
            alert(data?.message || 'Đã gửi đánh giá khách thuê thành công!');
            loadOwnerBookingRequests();
        } catch (err) {
            errEl.textContent = err.message || 'Lỗi gửi đánh giá.';
            errEl.hidden = false;
            submitBtn.disabled = false;
        } finally {
            submitBtn.textContent = 'Gửi đánh giá';
        }
    });

    ownerReviewModal.reset = () => {
        setRating(0);
        ownerReviewModal.querySelector('#owner-review-comment').value = '';
        errEl.hidden = true;
    };

    return ownerReviewModal;
}

function openOwnerReviewModal(req) {
    const modal = ensureOwnerReviewModal();
    activeOwnerReviewReq = req;
    modal.reset();
    const subTitle = modal.querySelector('#owner-review-subtitle');
    if (subTitle) {
        subTitle.textContent = `Khách thuê: ${req.renterName || 'Khách thuê'} · Xe: ${req.vehicleName || 'Xe của bạn'}`;
    }
    modal.hidden = false;
}

applyRolePermissions();

if (window.AzuStore?.isOwner && window.AzuStore.isOwner()) {
    populateCalendarVehicleSelect();
    loadOwnerTrips();
    loadOwnerRevenue();
}

// Logout Modal
const logoutBtn = document.getElementById('trip-logout');
const logoutModal = document.getElementById('logout-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const confirmLogoutBtn = document.getElementById('confirm-logout-btn');

logoutBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    if (logoutModal) logoutModal.hidden = false;
});

closeModalBtn?.addEventListener('click', () => {
    if (logoutModal) logoutModal.hidden = true;
});

logoutModal?.addEventListener('click', (e) => {
    if (e.target === logoutModal) {
        logoutModal.hidden = true;
    }
});

if (confirmLogoutBtn && !confirmLogoutBtn.dataset.bound) {
    confirmLogoutBtn.dataset.bound = 'true';
    confirmLogoutBtn.addEventListener('click', async () => {
        if (window.AzuStore?.logout) {
            await window.AzuStore.logout();
        } else {
            sessionStorage.clear();
            window.location.href = '/';
        }
    });
}

