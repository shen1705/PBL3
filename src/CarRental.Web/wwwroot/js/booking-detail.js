(() => {
    const pageEl = document.getElementById('booking-detail-page');
    const tripDetailView = document.getElementById('trip-detail-view');
    const bookingId = pageEl?.dataset.bookingId || window.location.pathname.split('/').filter(Boolean).pop() || '';

    if (window.AzuStore && !window.AzuStore.isLoggedIn()) {
        window.AzuStore.requireLogin(window.location.pathname + window.location.search);
        return;
    }

    let currentBooking = null;
    let currentTab = 'overview';

    function escapeHtml(value) {
        return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    }

    function formatDate(value, includeTime = false) {
        if (!value) return '—';
        let s = String(value);
        if (s.includes('T') && !s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
            s += 'Z';
        }
        const date = new Date(s);
        if (Number.isNaN(date.getTime())) return '—';
        return date.toLocaleString('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
            ...(includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
        });
    }

    function formatMoney(value) {
        return `${Number(value || 0).toLocaleString('vi-VN')} đ`;
    }

    function detailRow(label, value) {
        return `<div class="trip-detail-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || '—')}</strong></div>`;
    }

    function getStatusBadgeInfo(status) {
        switch (status) {
            case 'Pending':
                return { text: 'Chờ chủ xe duyệt', bg: '#fef3c7', color: '#b45309' };
            case 'Accepted':
                return { text: 'Đã duyệt (Chờ nhận xe)', bg: '#dbeafe', color: '#1d4ed8' };
            case 'Ongoing':
                return { text: 'Đang thuê (Đang trong chuyến)', bg: '#e0e7ff', color: '#4338ca' };
            case 'Completed':
                return { text: 'Đã hoàn tất', bg: '#dcfce7', color: '#15803d' };
            case 'Cancelled':
                return { text: 'Đã hủy', bg: '#fee2e2', color: '#b91c1c' };
            case 'Rejected':
                return { text: 'Chủ xe từ chối', bg: '#fee2e2', color: '#b91c1c' };
            case 'Expired':
                return { text: 'Hết hạn duyệt', bg: '#f3f4f6', color: '#6b7280' };
            default:
                return { text: status || 'Không rõ', bg: '#f1f5f9', color: '#475569' };
        }
    }

    function renderRentalMonth(year, month, booking) {
        const startDate = new Date(booking.startDate);
        const endDate = new Date(booking.endDate);
        const firstDay = new Date(year, month, 1);
        const startOffset = (firstDay.getDay() + 6) % 7;
        const dayCount = new Date(year, month + 1, 0).getDate();
        const startKey = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
        const endKey = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const rangeContainsDay = (ranges, dateKey) => (ranges || []).some(range => {
            const rangeStart = new Date(range.startDate);
            const rangeEnd = new Date(range.endDate);
            return dateKey >= new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate()).getTime() &&
                dateKey <= new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate()).getTime();
        });
        const cells = Array.from({ length: startOffset }, () => '<span class="trip-calendar-day is-empty"></span>');

        for (let day = 1; day <= dayCount; day++) {
            const dateKey = new Date(year, month, day).getTime();
            const isRentalDay = dateKey >= startKey && dateKey <= endKey;
            const isBusy = rangeContainsDay(booking.bookedRanges, dateKey);
            const isOwnerBlocked = rangeContainsDay(booking.blockedRanges, dateKey);
            const isAvailable = booking.isVehicleAvailableForRent && dateKey >= today.getTime() && !isBusy && !isOwnerBlocked && !isRentalDay;
            const classes = [
                'trip-calendar-day',
                isRentalDay ? 'is-current-booking' : '',
                !isRentalDay && isBusy ? 'is-busy' : '',
                !isRentalDay && !isBusy && isOwnerBlocked ? 'is-owner-blocked' : '',
                isAvailable ? 'is-available' : '',
                dateKey < today.getTime() ? 'is-past' : '',
                dateKey === startKey ? 'is-start' : '',
                dateKey === endKey ? 'is-end' : ''
            ].filter(Boolean).join(' ');
            cells.push(`<span class="${classes}">${day}</span>`);
        }

        return `<section class="trip-calendar-month" aria-label="${escapeHtml(new Date(year, month, 1).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }))}">
            <strong>${escapeHtml(new Date(year, month, 1).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }))}</strong>
            <div class="trip-calendar-grid"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>${cells.join('')}</div>
        </section>`;
    }

    function renderRentalCalendar(booking) {
        const startDate = new Date(booking.startDate);
        const endDate = new Date(booking.endDate);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return '';

        const months = [];
        const monthCursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        const lastMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
        while (monthCursor <= lastMonth) {
            months.push([monthCursor.getFullYear(), monthCursor.getMonth()]);
            monthCursor.setMonth(monthCursor.getMonth() + 1);
        }
        const listingActive = booking.isVehicleAvailableForRent;
        return `<div class="trip-availability-status ${listingActive ? 'is-active' : 'is-inactive'}">
            <i class="fa-solid ${listingActive ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i>
            ${listingActive ? 'Xe đang hoạt động cho thuê' : 'Tin xe hiện không hoạt động cho thuê'}
        </div>
        <div class="trip-rental-months">${months.map(([year, month]) => renderRentalMonth(year, month, booking)).join('')}</div>
        <div class="trip-calendar-legend">
            <span><i class="is-available"></i> Còn trống</span>
            <span><i class="is-current-booking"></i> Đơn này</span>
            <span><i class="is-busy"></i> Có đơn khác</span>
            <span><i class="is-owner-blocked"></i> Chủ xe đã khóa ngày</span>
        </div>`;
    }

    function getIsOwner(booking) {
        const currentUserId = sessionStorage.getItem('azuCarUserId') || '';
        return Boolean(currentUserId && booking.ownerId === currentUserId && booking.renterId !== currentUserId);
    }

    function renderBookingMarkup(booking, tab = 'overview') {
        const status = booking.status || '';
        const badge = getStatusBadgeInfo(status);
        const isAccepted = ['Accepted', 'Ongoing', 'Completed', 'Returned', 'InRental', 'Approved'].includes(status);
        const isCancelled = ['Cancelled', 'Rejected', 'Expired'].includes(status);
        const statusIndex = status === 'Completed' ? 3 : status === 'Ongoing' ? 2 : isAccepted ? 1 : 0;
        const steps = ['Chờ duyệt', 'Đã duyệt', 'Đang thuê', 'Hoàn tất'];
        const milestones = [
            formatDate(booking.createdAt, true),
            booking.acceptedAt ? formatDate(booking.acceptedAt, true) : 'Chờ chủ xe',
            booking.hasPickupConfirmed ? 'Đã xác nhận nhận xe' : 'Chưa nhận xe',
            booking.completedAt ? formatDate(booking.completedAt, true) : 'Chưa hoàn tất'
        ];
        const stepMarkup = steps.map((label, index) => `
            <div class="trip-progress-step ${index <= statusIndex && !isCancelled ? 'is-reached' : ''}">
                <span class="trip-progress-dot">${index + 1}</span>
                <strong>${label}</strong>
                <small>${escapeHtml(milestones[index])}</small>
            </div>`).join('');

        const handovers = Array.isArray(booking.handovers) ? booking.handovers : [];
        const currentUserId = sessionStorage.getItem('azuCarUserId') || '';
        const isOwner = getIsOwner(booking);
        const backHref = isOwner ? '/owner#quan-ly-chuyen-content' : '/account#trips';
        const backLabel = isOwner ? 'Quay lại quản lý chuyến' : 'Quay lại lịch sử thuê';
        const canCancel = status === 'Pending' || (status === 'Accepted' && new Date() < new Date(booking.startDate));

        const renderHandover = (type, title, allowed) => {
            const confirmations = handovers.filter(item => String(item.type).toLowerCase() === type.toLowerCase());
            const action = type.toLowerCase();
            const userConfirmation = confirmations.find(item => item.confirmedBy === currentUserId);
            const isComplete = confirmations.length >= 2;
            const statusText = userConfirmation
                ? 'Bạn đã xác nhận'
                : isComplete ? 'Hai bên đã xác nhận' : confirmations.length ? 'Chờ bên còn lại' : 'Chưa xác nhận';
            const actionButtonText = action === 'pickup'
                ? (isOwner ? 'bàn giao xe' : 'nhận xe')
                : (isOwner ? 'nhận lại xe' : 'trả xe');
            const formMarkup = allowed && !userConfirmation ? `<form class="trip-handover-form" data-handover-form="${action}">
                <label>Số công-tơ-mét (km)<input name="odometer" type="number" min="0" inputmode="numeric" placeholder="Không bắt buộc"></label>
                <label>Mức nhiên liệu<select name="fuelLevel"><option value="">Chọn mức</option><option>1/4 bình</option><option>1/2 bình</option><option>3/4 bình</option><option>Đầy bình</option></select></label>
                <label class="trip-handover-notes">Ghi chú tình trạng<textarea name="notes" maxlength="1000" rows="2" placeholder="Không bắt buộc"></textarea></label>
                <button type="button" class="trip-detail-action is-primary" data-trip-detail-action="${action}">Xác nhận ${actionButtonText}</button>
            </form>` : '';
            return `<article class="trip-handover-card">
                <div class="trip-detail-title-row"><h3>${title}</h3><span class="trip-detail-state ${userConfirmation ? 'is-done' : ''}">${statusText}</span></div>
                ${confirmations.length ? confirmations.map(item => `<p>${escapeHtml(item.confirmerName || 'Thành viên')} · ${escapeHtml(formatDate(item.confirmedAt, true))}${item.odometer != null ? ` · ${escapeHtml(item.odometer)} km` : ''}${item.fuelLevel ? ` · ${escapeHtml(item.fuelLevel)}` : ''} · Thanh toán 100% online</p>${item.notes ? `<p>${escapeHtml(item.notes)}</p>` : ''}`).join('') : '<p>Chưa có xác nhận.</p>'}
                ${formMarkup}
            </article>`;
        };

        const renderTasks = () => {
            let title = 'Đơn thuê đã kết thúc';
            let description = 'Bạn có thể xem lại thông tin và biên bản của chuyến này.';
            let actions = '';

            if (status === 'Pending') {
                if (isOwner) {
                    title = 'Yêu cầu thuê xe mới';
                    description = `Khách thuê ${escapeHtml(booking.renterName || 'Khách')} đã đặt cọc và đang chờ bạn phê duyệt.`;
                    actions = '<button type="button" class="trip-detail-action is-primary" data-trip-detail-action="respond-accept">Duyệt đơn</button><button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="respond-reject">Từ chối</button>';
                } else {
                    title = 'Đang chờ chủ xe duyệt';
                    description = 'Lịch xe đang được giữ trong thời gian chờ phản hồi.';
                    actions = '<button type="button" class="trip-detail-action is-danger" data-trip-detail-action="cancel">Hủy đơn</button>';
                }
            } else if (status === 'Accepted') {
                title = 'Đơn đã được duyệt';
                description = isOwner
                    ? 'Đơn thuê đã được duyệt. Vui lòng chuẩn bị phương tiện theo lịch hẹn.'
                    : 'Đơn thuê đã được duyệt thành công. Vui lòng liên hệ chủ xe để nhận xe theo lịch hẹn.';
                actions = `${canCancel ? '<button type="button" class="trip-detail-action is-danger" data-trip-detail-action="cancel">Hủy đơn</button>' : ''}`;
            } else if (status === 'Ongoing') {
                const renterConfirmed = handovers.some(item => String(item.type).toLowerCase() === 'return' && item.confirmedBy === booking.renterId);
                const ownerConfirmed = handovers.some(item => String(item.type).toLowerCase() === 'return' && item.confirmedBy === booking.ownerId);
                if (isOwner) {
                    if (renterConfirmed && !ownerConfirmed) {
                        title = 'Khách thuê đã gửi biên bản trả xe';
                        description = 'Khách thuê đã bàn giao trả xe. Vui lòng kiểm tra xe thực tế (ODO, nhiên liệu, thân vỏ, phạt nguội) trước khi nghiệm thu hoàn tất.';
                        actions = `<button type="button" class="trip-detail-action is-primary" data-trip-detail-action="handover">Nghiệm thu nhận lại xe</button>${booking.hasDispute ? `<span class="trip-detail-state">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : '<button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="dispute">Báo sự cố</button>'}`;
                    } else if (ownerConfirmed) {
                        title = 'Đã hoàn tất nghiệm thu';
                        description = 'Bạn đã xác nhận nhận lại xe.';
                    } else {
                        title = 'Chuyến đang diễn ra';
                        description = 'Mở biên bản nhận lại xe khi khách trả xe để kiểm tra và kết thúc chuyến.';
                        actions = `<button type="button" class="trip-detail-action is-primary" data-trip-detail-action="handover">Mở biên bản nhận lại xe</button>${booking.hasDispute ? `<span class="trip-detail-state">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : '<button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="dispute">Báo sự cố</button>'}`;
                    }
                } else {
                    if (renterConfirmed) {
                        title = 'Đã gửi biên bản trả xe';
                        description = 'Đang chờ chủ xe kiểm tra thực tế và xác nhận nghiệm thu hoàn tất chuyến đi.';
                        actions = `${booking.hasDispute ? `<span class="trip-detail-state">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : '<button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="dispute">Báo sự cố</button>'}`;
                    } else {
                        title = 'Chuyến đang diễn ra';
                        description = 'Mở biên bản trả xe để ghi nhận tình trạng xe và bàn giao cho chủ xe.';
                        actions = `<button type="button" class="trip-detail-action is-primary" data-trip-detail-action="handover">Mở biên bản trả xe</button>${booking.hasDispute ? `<span class="trip-detail-state">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : '<button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="dispute">Báo sự cố</button>'}`;
                    }
                }
            } else if (status === 'Completed') {
                title = 'Chuyến đã hoàn tất';
                description = isOwner ? 'Chuyến đi đã hoàn tất quyết toán. Chia sẻ đánh giá về khách thuê.' : 'Chuyến đi đã hoàn tất quyết toán. Chia sẻ đánh giá về chuyến đi.';
                actions = `${!booking.hasReviewed ? `<button type="button" class="trip-detail-action is-primary" data-trip-detail-action="review">${isOwner ? 'Đánh giá khách thuê' : 'Đánh giá chuyến đi'}</button>` : '<span class="trip-detail-state is-done"><i class="fa-solid fa-check"></i> Đã đánh giá</span>'}${booking.hasDispute ? `<span class="trip-detail-state" style="margin-left: 8px;">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : '<button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="dispute" style="margin-left: 8px;">Khiếu nại sau chuyến</button>'}`;
            }

            return `<section class="trip-detail-task" aria-labelledby="trip-detail-task-title">
                <div><h3 id="trip-detail-task-title">${title}</h3><p>${description}</p></div>
                <div class="trip-detail-task-actions">${actions}</div>
                <p class="trip-detail-action-feedback" role="status" aria-live="polite"></p>
            </section>`;
        };

        const stepNum = status === 'Completed' ? 4 : status === 'Ongoing' ? 3 : (status === 'Accepted' || status === 'Pending') ? 2 : 1;
        const seqSteps = [
            { n: 1, l: 'Đặt xe' },
            { n: 2, l: 'Đã cọc' },
            { n: 3, l: 'Đang thuê' },
            { n: 4, l: 'Thanh toán 75% &amp; Hoàn tất' }
        ].map((st, idx) => `
            ${idx > 0 ? '<div class="seq-line"></div>' : ''}
            <div class="seq-step ${stepNum > st.n ? 'done' : stepNum === st.n ? 'current' : ''}">
                <span class="seq-dot">${stepNum > st.n ? '<i class="fa-solid fa-check"></i>' : st.n}</span>
                ${st.l}
            </div>
        `).join('');

        const vehicleName = booking.vehicleName || 'Xe thuê';
        const image = window.AzuVehicleImages?.resolve(vehicleName, booking.coverImageUrl || '') || booking.coverImageUrl || 'https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg';
        const hasPriceBreakdown = booking.pricePerDayAtBooking != null && booking.rentalSubtotal != null;
        const rentalSubtotal = hasPriceBreakdown ? Number(booking.rentalSubtotal) : Number(booking.priceLockedTotal || 0);
        const insuranceFee = Number(booking.insuranceFee || 0);
        const totalVal = Number(booking.priceLockedTotal || 0);
        const depositVal = Number(booking.depositAmount || 0);
        const remainingVal = Math.max(0, totalVal - depositVal);

        let actionButtons = '';
        if (status === 'Pending') {
            actionButtons = isOwner
                ? `<button type="button" class="soft-btn-primary" style="height:36px;padding:0 16px;" data-trip-detail-action="respond-accept">Duyệt đơn</button>
                   <button type="button" class="btn-outline" style="height:36px;border-color:#fecaca;color:#dc2626;" data-trip-detail-action="respond-reject">Từ chối</button>`
                : `<button type="button" class="flat-field-action" style="color:#dc2626;" data-trip-detail-action="cancel">Hủy đơn (Hoàn 100% cọc)</button>`;
        } else if (status === 'Accepted') {
            actionButtons = `${canCancel ? `<button type="button" class="flat-field-action" style="color:#dc2626;" data-trip-detail-action="cancel">Hủy đơn</button>` : ''}`;
        } else if (status === 'Ongoing') {
            actionButtons = `<button type="button" class="soft-btn-primary" style="height:36px;padding:0 16px;" data-trip-detail-action="handover">${isOwner ? 'Nghiệm thu trả xe' : 'Xác nhận trả xe'}</button>
                ${booking.hasDispute ? `<span style="font-size:13px;color:#dc2626;font-weight:600;">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : `<button type="button" class="flat-field-action" style="color:#dc2626;" data-trip-detail-action="dispute">Khiếu nại</button>`}`;
        } else if (status === 'Completed') {
            actionButtons = `${!booking.hasReviewed ? `<button type="button" style="height:36px;padding:0 16px;font-weight:700;background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;color:#b45309;cursor:pointer;" data-trip-detail-action="review">Đánh giá</button>` : `<span style="font-size:13px;font-weight:600;color:#008641;"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá</span>`}
                ${booking.hasDispute ? `<span style="font-size:13px;color:#dc2626;font-weight:600;">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>` : `<button type="button" class="flat-field-action" style="color:#dc2626;" data-trip-detail-action="dispute">Khiếu nại</button>`}`;
        }

        let tabContent = '';
        if (tab === 'contract') {
            const reviews = Array.isArray(booking.reviews) ? booking.reviews : [];
            tabContent = `
                <div class="soft-card-box" style="margin-bottom:18px;">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Thông tin hợp đồng</h3>
                    <div class="flat-field-list">
                        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Mã đơn</span><strong>#${escapeHtml(booking.bookingId)}</strong></div>
                        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Người thuê</span><strong>${escapeHtml(booking.renterName || '—')}</strong></div>
                        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Chủ xe</span><strong>${escapeHtml(booking.ownerName || '—')}</strong></div>
                        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Trạng thái điều khoản</span><strong>${booking.termsAcceptedAt ? `Đã đồng ý lúc ${escapeHtml(formatDate(booking.termsAcceptedAt, true))}` : 'Chờ xác nhận điều khoản'}</strong></div>
                    </div>
                    <div style="display:flex;gap:12px;align-items:center;margin-top:14px;flex-wrap:wrap;">
                        ${!booking.termsAcceptedAt ? `<label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" data-trip-terms-checkbox> Tôi đồng ý điều khoản thuê xe</label><button type="button" class="trip-detail-action is-primary" data-trip-detail-action="accept-terms" disabled>Xác nhận đồng ý</button>` : ''}
                        <button type="button" class="trip-detail-action is-secondary" data-trip-detail-action="print"><i class="fa-solid fa-print" style="margin-right:6px;"></i>In / Lưu PDF</button>
                    </div>
                </div>
                <div class="soft-card-box">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Biên bản bàn giao xe</h3>
                    <div class="flat-field-list">
                        <div class="flat-field-row" style="padding:14px 0;display:block;">
                            ${renderHandover('Pickup', isOwner ? 'Bàn giao nhận xe (Pickup)' : 'Bàn giao nhận xe (Pickup)', ['Accepted', 'Ongoing'].includes(status))}
                        </div>
                        <div class="flat-field-row" style="padding:14px 0;border-bottom:none;display:block;">
                            ${renderHandover('Return', isOwner ? 'Bàn giao trả xe (Return)' : 'Bàn giao trả xe (Return)', status === 'Ongoing')}
                        </div>
                    </div>
                </div>
                ${reviews.length ? `<div class="soft-card-box" style="margin-top:18px;"><h3 style="font-size:15px;font-weight:700;margin-bottom:8px;">Đánh giá</h3>${reviews.map(r => `<p style="font-size:13.5px;color:#334155;"><strong>${escapeHtml(r.rating)}/5</strong> · ${escapeHtml(r.comment || '')}</p>`).join('')}</div>` : ''}
            `;
        } else {
            tabContent = `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px;">
                    <div class="soft-card-box">
                        <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Thông tin xe thuê</h3>
                        <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
                            <img src="${escapeHtml(image)}" alt="${escapeHtml(vehicleName)}" style="width:104px;height:70px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;">
                            <div>
                                <div style="font-size:15px;font-weight:700;color:#222222;">${escapeHtml(vehicleName)}</div>
                                <div style="font-size:13px;color:#717171;">${escapeHtml(booking.licensePlate || '—')}</div>
                                <div style="font-size:12.5px;color:#717171;">${escapeHtml(booking.city || 'TP. Đà Nẵng')}${booking.district ? `, ${escapeHtml(booking.district)}` : ''}</div>
                            </div>
                        </div>
                        <div class="flat-field-list">
                            <div class="flat-field-row" style="padding:10px 0;"><span class="flat-field-value">Chủ xe</span><strong style="font-size:14px;color:#222222;">${escapeHtml(booking.ownerName || '—')}${booking.ownerPhone ? ` • ${escapeHtml(booking.ownerPhone)}` : ''}</strong></div>
                            <div class="flat-field-row" style="padding:10px 0;border-bottom:none;"><span class="flat-field-value">Khách thuê</span><strong style="font-size:14px;color:#222222;">${escapeHtml(booking.renterName || '—')}${booking.renterPhone ? ` • ${escapeHtml(booking.renterPhone)}` : ''}</strong></div>
                        </div>
                    </div>

                    <div class="soft-card-box">
                        <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Lịch trình thuê</h3>
                        <div class="flat-field-list">
                            <div class="flat-field-row" style="padding:10px 0;"><span class="flat-field-value">Nhận xe</span><strong style="font-size:14px;color:#222222;">${escapeHtml(formatDate(booking.startDate, true))}</strong></div>
                            <div class="flat-field-row" style="padding:10px 0;"><span class="flat-field-value">Trả xe</span><strong style="font-size:14px;color:#222222;">${escapeHtml(formatDate(booking.endDate, true))}</strong></div>
                            <div class="flat-field-row" style="padding:10px 0;"><span class="flat-field-value">Thời lượng</span><strong style="font-size:14px;color:#222222;">${escapeHtml(booking.rentalDays || 0)} ngày</strong></div>
                            <div class="flat-field-row" style="padding:10px 0;border-bottom:none;"><span class="flat-field-value">Địa điểm nhận xe</span><strong style="font-size:14px;color:#222222;">${escapeHtml(booking.deliveryAddress || booking.deliveryMethod || 'Nhận tại địa điểm xe')}</strong></div>
                        </div>
                    </div>
                </div>

                <div class="soft-card-box" style="margin-bottom:18px;">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Cọc &amp; Thanh toán</h3>
                    <div class="flat-field-list">
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Giá thuê (${booking.pricePerDayAtBooking != null ? `${formatMoney(booking.pricePerDayAtBooking)} × ${booking.rentalDays || 0} ngày` : `${booking.rentalDays || 0} ngày`})</span>
                            <strong style="font-size:14px;">${formatMoney(rentalSubtotal)}</strong>
                        </div>
                        ${insuranceFee > 0 ? `<div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Phí bảo hiểm chuyến đi</span><strong style="font-size:14px;">${formatMoney(insuranceFee)}</strong></div>` : ''}
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Tổng giá trị đơn</span>
                            <strong style="font-size:15px;color:#222222;">${formatMoney(totalVal)}</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Đã đặt cọc giữ xe (25%)</span>
                            <strong style="font-size:14px;color:#008641;">${formatMoney(depositVal)} ${status === 'Rejected' || status === 'Cancelled' ? '(Đã hoàn)' : '(Đã thanh toán)'}</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                            <span class="flat-field-value">Thanh toán khi trả xe</span>
                            <strong style="font-size:15px;color:${status === 'Completed' ? '#008641' : '#b88a32'};">${status === 'Completed' ? `${formatMoney(remainingVal)} (Đã tất toán)` : formatMoney(remainingVal)}</strong>
                        </div>
                    </div>
                    <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:16px;align-items:center;">
                        ${actionButtons}
                    </div>
                    <p class="trip-detail-action-feedback" role="status" aria-live="polite" style="font-size:13px;color:#008641;margin-top:8px;"></p>
                </div>

                ${(status === 'Accepted' || status === 'Ongoing') ? (() => {
                    const endDt = new Date(booking.endDate);
                    const pad = n => String(n).padStart(2, '0');
                    const localMin = Number.isNaN(endDt.getTime()) ? '' : `${endDt.getFullYear()}-${pad(endDt.getMonth() + 1)}-${pad(endDt.getDate())}T${pad(endDt.getHours())}:${pad(endDt.getMinutes())}`;
                    const nextDay = new Date(endDt.getTime() + 86400000);
                    const localVal = Number.isNaN(nextDay.getTime()) ? '' : `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}T${pad(nextDay.getHours())}:${pad(nextDay.getMinutes())}`;
                    return `<div class="soft-card-box">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
                            <div>
                                <h3 style="font-size:15px;font-weight:700;">Đặt thêm ngày / Gia hạn chuyến</h3>
                                <p style="font-size:13px;color:#717171;margin-top:2px;">Chọn ngày trả xe mới để gia hạn nếu xe còn lịch trống.</p>
                            </div>
                            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
                                <input type="datetime-local" id="extendEndDateInput" class="soft-input" min="${escapeHtml(localMin)}" value="${escapeHtml(localVal)}" style="width:220px;padding-right:12px;">
                                <button type="button" class="btn-add-card" data-trip-detail-action="extend" style="border-radius:8px;">Xác nhận đặt thêm</button>
                            </div>
                        </div>
                        <p class="trip-extend-feedback" style="margin:6px 0 0;font-size:12.5px;color:#b91c1c;" role="status"></p>
                    </div>`;
                })() : ''}
            `;
        }

        const parentLabel = isOwner ? 'Quản lý chuyến' : 'Lịch sử thuê';
        return `
            <div class="inline-breadcrumbs" style="margin-bottom:12px;">
                <a href="${backHref}">${parentLabel}</a><span>›</span><span>Đơn #${escapeHtml(booking.bookingId)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;">
                <a href="${backHref}" class="cal-nav-btn" aria-label="${backLabel}" title="${backLabel}" style="width:36px;height:36px;font-size:14px;text-decoration:none;"><i class="fa-solid fa-arrow-left"></i></a>
                <h1 class="flat-section-title" style="margin-bottom:0;">Chi tiết đơn thuê #${escapeHtml(booking.bookingId)}</h1>
                <span style="font-size:12px;font-weight:700;background:${badge.bg};color:${badge.color};padding:4px 10px;border-radius:999px;">${escapeHtml(badge.text)}</span>
            </div>
            <div class="sequence-map" style="margin-bottom:18px;">${seqSteps}</div>
            <div class="tabs-row" role="tablist" aria-label="Thông tin đơn thuê" style="margin-bottom:18px;">
                <button type="button" class="tab-btn ${tab !== 'contract' ? 'active' : ''}" role="tab" aria-selected="${tab !== 'contract'}" data-trip-detail-tab="overview">Tổng quan</button>
                <button type="button" class="tab-btn ${tab === 'contract' ? 'active' : ''}" role="tab" aria-selected="${tab === 'contract'}" data-trip-detail-tab="contract">Hợp đồng &amp; Bàn giao</button>
            </div>
            ${tabContent}
        `;
    }

    function renderCurrent() {
        if (!tripDetailView || !currentBooking) return;
        tripDetailView.innerHTML = renderBookingMarkup(currentBooking, currentTab);
        const detailImage = tripDetailView.querySelector('.trip-detail-vehicle img');
        detailImage?.addEventListener('error', () => {
            detailImage.src = window.AzuVehicleImages?.placeholder || '';
        }, { once: true });
    }

    async function loadBooking() {
        if (!tripDetailView || !bookingId) return;
        try {
            const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`);
            const result = await response.json();
            if (!response.ok || !result?.isSuccess || !result.data) {
                throw new Error(result?.message || 'Không thể tải chi tiết đơn thuê.');
            }
            currentBooking = result.data;
            renderCurrent();
        } catch (error) {
            tripDetailView.innerHTML = `<a class="trip-detail-back" href="/owner" style="text-decoration: none;"><i class="fa-solid fa-arrow-left"></i> Quay lại</a><p class="trip-detail-error">${escapeHtml(error.message || 'Không thể tải chi tiết đơn thuê.')}</p>`;
        }
    }

    async function handleAction(action, button) {
        if (!currentBooking) return;
        if (action === 'print') {
            window.print();
            return;
        }
        if (action === 'handover') {
            currentTab = 'handover';
            renderCurrent();
            return;
        }
        const id = currentBooking.bookingId;
        if (action === 'extend') {
            const input = tripDetailView.querySelector('#extendEndDateInput');
            const fb = tripDetailView.querySelector('.trip-extend-feedback');
            if (!input || !input.value) {
                if (fb) fb.textContent = 'Vui lòng chọn thời gian trả xe mới.';
                return;
            }
            const newEnd = new Date(input.value);
            if (Number.isNaN(newEnd.getTime())) {
                if (fb) fb.textContent = 'Thời gian trả xe mới không hợp lệ.';
                return;
            }
            button.disabled = true;
            if (fb) fb.textContent = '';
            try {
                const resp = await fetch(`/api/bookings/${id}/extend`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newEndDate: newEnd.toISOString() })
                });
                const resData = await resp.json();
                if (!resp.ok || !resData?.isSuccess) {
                    if (fb) fb.textContent = resData?.message || 'Không thể gia hạn lịch thuê.';
                    button.disabled = false;
                    return;
                }
                currentBooking = resData.data || currentBooking;
                renderCurrent();
                alert('Gia hạn thuê thêm ngày thành công! Phụ thu thuê thêm sẽ được thanh toán ở cuối chuyến.');
            } catch {
                if (fb) fb.textContent = 'Lỗi kết nối máy chủ.';
                button.disabled = false;
            }
            return;
        }
        const isOwner = getIsOwner(currentBooking);

        if (action === 'review') {
            const starsStr = prompt('Đánh giá chất lượng dịch vụ (từ 1 đến 5 sao):', '5');
            if (starsStr === null) return;
            const rating = parseInt(starsStr, 10);
            if (Number.isNaN(rating) || rating < 1 || rating > 5) {
                alert('Số sao không hợp lệ (vui lòng chọn từ 1 đến 5 sao).');
                return;
            }
            const comment = prompt('Nhận xét của bạn:', isOwner ? 'Khách thuê lịch sự, giữ xe sạch sẽ, trả xe đúng giờ.' : 'Xe đi rất êm, sạch sẽ, chủ xe nhiệt tình!');
            if (comment === null) return;
            button.disabled = true;
            try {
                const r = await fetch(`/api/bookings/${id}/review`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ rating, comment: comment || 'Tuyệt vời!' })
                });
                const d = await r.json();
                if (r.ok && d.isSuccess) {
                    alert(d?.message || 'Cảm ơn bạn đã gửi đánh giá!');
                    await loadBooking();
                } else {
                    alert('Lỗi: ' + (d?.message || 'Không thể gửi đánh giá'));
                    button.disabled = false;
                }
            } catch {
                alert('Lỗi kết nối máy chủ.');
                button.disabled = false;
            }
            return;
        }

        let url = '';
        let body = {};
        let method = 'POST';

        if (action === 'respond-accept' || action === 'respond-reject') {
            const accept = action === 'respond-accept';
            const reason = accept ? null : prompt('Nhập lý do từ chối đơn:');
            if (!accept && reason === null) return;
            url = `/api/bookings/${id}/respond`;
            body = { accept, reason: reason ? reason.trim() : null };
            method = 'PUT';
        } else if (action === 'accept-terms') {
            const consent = tripDetailView.querySelector('[data-trip-terms-checkbox]');
            if (!consent?.checked) return;
            url = `/api/bookings/${id}/accept-terms`;
        } else if (action === 'pickup' || action === 'return') {
            url = `/api/bookings/${id}/${action}`;
            const form = tripDetailView.querySelector(`[data-handover-form="${action}"]`);
            const odometerValue = form?.elements.namedItem('odometer')?.value;
            body = {
                type: action === 'pickup' ? 'Pickup' : 'Return',
                odometer: odometerValue ? Number(odometerValue) : null,
                fuelLevel: form?.elements.namedItem('fuelLevel')?.value || null,
                notes: form?.elements.namedItem('notes')?.value.trim() || null,
                remainingPaymentMethod: 'online_escrow_100pct'
            };
        } else if (action === 'cancel') {
            if (window.AzuTripModal?.openCancelBookingModal) {
                window.AzuTripModal.openCancelBookingModal({
                    trip: currentBooking,
                    isOwner,
                    onSuccess: () => loadBooking()
                });
                return;
            }
            const reason = prompt('Nhập lý do hủy đơn:');
            if (reason === null) return;
            url = `/api/bookings/${id}/cancel`;
            body = { reason: reason.trim() || (isOwner ? 'Chủ xe chủ động hủy đơn' : 'Khách thuê chủ động hủy chuyến') };
        } else if (action === 'dispute') {
            if (window.AzuDisputeModal) {
                window.AzuDisputeModal.open({
                    bookingId: currentBooking.bookingId,
                    vehicleName: currentBooking.vehicleName,
                    otherPartyName: isOwner ? currentBooking.renterName : currentBooking.ownerName,
                    isOwner,
                    depositAmount: currentBooking.depositAmount || 0,
                    onSuccess: () => loadBooking()
                });
            }
            return;
        }

        if (!url) return;
        button.disabled = true;
        try {
            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const result = await response.json();
            if (!response.ok || !result?.isSuccess) {
                throw new Error(result?.message || 'Không thể cập nhật đơn thuê.');
            }
            if (result.data && typeof result.data === 'object' && result.data.bookingId) {
                currentBooking = result.data;
                renderCurrent();
            } else {
                await loadBooking();
            }
        } catch (error) {
            const feedback = tripDetailView?.querySelector('.trip-detail-action-feedback');
            if (feedback) feedback.textContent = error.message || 'Lỗi kết nối máy chủ.';
            button.disabled = false;
        }
    }

    tripDetailView?.addEventListener('click', event => {
        const actionButton = event.target.closest('[data-trip-detail-action]');
        if (actionButton) {
            handleAction(actionButton.dataset.tripDetailAction, actionButton);
            return;
        }
        const tabButton = event.target.closest('[data-trip-detail-tab]');
        if (tabButton && currentBooking) {
            currentTab = tabButton.dataset.tripDetailTab;
            renderCurrent();
        }
    });

    tripDetailView?.addEventListener('change', event => {
        if (!event.target.matches('[data-trip-terms-checkbox]')) return;
        const acceptButton = tripDetailView.querySelector('[data-trip-detail-action="accept-terms"]');
        if (acceptButton) acceptButton.disabled = !event.target.checked;
    });

    loadBooking();
})();
