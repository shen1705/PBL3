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
    let extendCalOffset = 0;
    let selectedExtendIso = null;

    function escapeHtml(value) {
        return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    }

    function parseUtcDate(value) {
        if (!value) return null;
        let s = String(value);
        if (s.includes('T') && !s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
            s += 'Z';
        }
        const d = new Date(s);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function toIsoDate(d) {
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }

    function formatDateTimeDemo(value) {
        const d = parseUtcDate(value);
        if (!d) return '—';
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Ho_Chi_Minh',
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour12: false
        }).formatToParts(d).reduce((acc, p) => { acc[p.type] = p.value; return acc; }, {});
        return `${parts.hour}:${parts.minute}, ${parts.day}/${parts.month}/${parts.year}`;
    }

    function formatDateOnlyDemo(iso) {
        if (!iso) return '—';
        const [y, m, d] = iso.split('-');
        return `${d}/${m}/${y}`;
    }

    function formatMoney(value) {
        return `${Number(value || 0).toLocaleString('vi-VN')}đ`;
    }

    function getStatusInfo(status) {
        switch (status) {
            case 'Pending':
                return { text: 'Chờ duyệt', bg: '#fff8e9', color: '#b88a32', step: 2 };
            case 'Accepted':
                return { text: 'Đã duyệt (Chờ giao xe)', bg: '#e8f8ef', color: '#008641', step: 2 };
            case 'Ongoing':
                return { text: 'Đang thuê', bg: '#eff6ff', color: '#1d4ed8', step: 3 };
            case 'Completed':
                return { text: 'Hoàn tất', bg: '#e8f8ef', color: '#008641', step: 4 };
            case 'Rejected':
                return { text: 'Đã từ chối', bg: '#fef2f2', color: '#dc2626', step: 1 };
            case 'Cancelled':
                return { text: 'Đã hủy', bg: '#fef2f2', color: '#dc2626', step: 1 };
            case 'Expired':
                return { text: 'Hết hạn duyệt', bg: '#f3f4f6', color: '#64748b', step: 1 };
            default:
                return { text: status || 'Không rõ', bg: '#f1f5f9', color: '#475569', step: 1 };
        }
    }

    function getIsOwner(booking) {
        const currentUserId = sessionStorage.getItem('azuCarUserId') || '';
        return Boolean(currentUserId && booking.ownerId === currentUserId && booking.renterId !== currentUserId);
    }

    function initExtendCalendarState(booking) {
        const endDate = parseUtcDate(booking.endDate) || new Date();
        const defaultNewEnd = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + 1);
        selectedExtendIso = toIsoDate(defaultNewEnd);
        extendCalOffset = 0;
    }

    function isIsoInRanges(iso, ranges) {
        return (ranges || []).some(r => {
            const s = parseUtcDate(r.startDate);
            const e = parseUtcDate(r.endDate);
            if (!s || !e) return false;
            return iso >= toIsoDate(s) && iso <= toIsoDate(e);
        });
    }

    function renderMonthGrid(year, month, baseEndIso, targetEndIso, bookedRanges, blockedRanges) {
        const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
        const firstDay = new Date(year, month, 1);
        const offsetDays = (firstDay.getDay() + 6) % 7;
        const totalDays = new Date(year, month + 1, 0).getDate();
        const title = `Tháng ${month + 1}, ${year}`;
        const cells = [];

        for (let i = 0; i < offsetDays; i++) {
            cells.push('<span class="cal-day is-empty"></span>');
        }
        for (let d = 1; d <= totalDays; d++) {
            const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
            let cls = 'cal-day';
            const isBooked = iso > baseEndIso && isIsoInRanges(iso, bookedRanges);
            const isBlocked = iso > baseEndIso && isIsoInRanges(iso, blockedRanges);

            if (iso === baseEndIso || iso === targetEndIso) {
                cls += ' is-edge';
            } else if (targetEndIso && iso > baseEndIso && iso < targetEndIso) {
                cls += ' is-in-range';
            } else if (isBooked) {
                cls += ' is-booked';
            } else if (isBlocked) {
                cls += ' is-blocked';
            }

            const disabled = iso <= baseEndIso || isBooked || isBlocked;
            const style = iso < baseEndIso ? 'style="opacity:0.4;cursor:default;"' : '';
            cells.push(`<button type="button" class="${cls}" data-extend-iso="${iso}" ${disabled ? 'disabled' : ''} ${style}>${d}</button>`);
        }

        return `
            <div>
                <div class="cal-month-title">${title}</div>
                <div class="cal-weekdays">${weekdays.map(w => `<span>${w}</span>`).join('')}</div>
                <div class="cal-days-grid">${cells.join('')}</div>
            </div>
        `;
    }

    function renderExtendCalendar(booking) {
        const endDate = parseUtcDate(booking.endDate) || new Date();
        const baseEndIso = toIsoDate(endDate);
        const m1Date = new Date(endDate.getFullYear(), endDate.getMonth() + extendCalOffset, 1);
        const m2Date = new Date(endDate.getFullYear(), endDate.getMonth() + extendCalOffset + 1, 1);

        return `
            <div style="position:relative;">
                <div class="cal-nav-head" style="position:absolute;left:0;right:0;top:-4px;pointer-events:none;">
                    <button type="button" class="cal-nav-btn" data-extend-cal-shift="-1" style="pointer-events:auto;" aria-label="Tháng trước"><i class="fa-solid fa-chevron-left"></i></button>
                    <button type="button" class="cal-nav-btn" data-extend-cal-shift="1" style="pointer-events:auto;" aria-label="Tháng sau"><i class="fa-solid fa-chevron-right"></i></button>
                </div>
                <div class="cal-two-months">
                    ${renderMonthGrid(m1Date.getFullYear(), m1Date.getMonth(), baseEndIso, selectedExtendIso, booking.bookedRanges, booking.blockedRanges)}
                    ${renderMonthGrid(m2Date.getFullYear(), m2Date.getMonth(), baseEndIso, selectedExtendIso, booking.bookedRanges, booking.blockedRanges)}
                </div>
            </div>
        `;
    }

    function buildHandoverNote(handovers, type, status) {
        const list = (handovers || []).filter(item => String(item.type).toLowerCase() === type.toLowerCase());
        if (list.length) {
            return list.map(item => {
                const parts = [
                    escapeHtml(item.confirmerName || 'Thành viên'),
                    escapeHtml(formatDateTimeDemo(item.confirmedAt))
                ];
                if (item.odometer != null) parts.push(`ODO: ${Number(item.odometer).toLocaleString('vi-VN')} km`);
                if (item.fuelLevel) parts.push(`Nhiên liệu/Pin: ${escapeHtml(item.fuelLevel)}`);
                if (item.notes) parts.push(escapeHtml(item.notes));
                return parts.join(' • ');
            }).join('<br>');
        }
        if (status === 'Rejected' || status === 'Cancelled' || status === 'Expired') {
            return type === 'Pickup' ? 'Đơn đã kết thúc trước khi nhận xe.' : 'Không áp dụng.';
        }
        if (type === 'Pickup') {
            return status === 'Accepted' ? 'Chờ bàn giao xe cho khách.' : 'Chưa thực hiện bàn giao nhận xe.';
        }
        return 'Chưa thực hiện nghiệm thu trả xe.';
    }

    function renderBookingMarkup(booking, tab = 'overview') {
        const status = booking.status || '';
        const badge = getStatusInfo(status);
        const isOwner = getIsOwner(booking);
        const fromOwnerParam = new URLSearchParams(window.location.search).get('from') === 'owner';
        const showAsOwner = isOwner || fromOwnerParam;
        const backHref = showAsOwner ? '/owner#quan-ly-chuyen-content' : '/account#trips';
        const backLabel = showAsOwner ? 'Quay lại Quản lý chuyến' : 'Quay lại Lịch sử thuê';
        const parentLabel = showAsOwner ? 'Quản lý chuyến' : 'Lịch sử thuê';

        const handovers = Array.isArray(booking.handovers) ? booking.handovers : [];
        const currentUserId = sessionStorage.getItem('azuCarUserId') || '';
        const canCancel = status === 'Pending' || (status === 'Accepted' && new Date() < (parseUtcDate(booking.startDate) || new Date(0)));

        const vehicleName = booking.vehicleName || 'Xe thuê';
        const image = window.AzuVehicleImages?.resolve(vehicleName, booking.coverImageUrl || '') || booking.coverImageUrl || 'https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg';
        const locationText = [booking.district, booking.city].filter(Boolean).join(', ') || 'TP. Đà Nẵng';
        const ownerDisplay = `${booking.ownerName || '—'}${booking.ownerPhone ? ` • ${booking.ownerPhone}` : ''}`;
        const renterDisplay = `${booking.renterName || '—'}${booking.renterPhone ? ` • ${booking.renterPhone}` : ''}`;

        const hasPriceBreakdown = booking.pricePerDayAtBooking != null && booking.rentalSubtotal != null;
        const rentalSubtotal = hasPriceBreakdown ? Number(booking.rentalSubtotal) : Number(booking.priceLockedTotal || 0);
        const insuranceFee = Number(booking.insuranceFee || 0);
        const totalVal = Number(booking.priceLockedTotal || 0);
        const depositVal = Number(booking.depositAmount || 0);
        const totalPaid = booking.totalPaidAmount != null ? Number(booking.totalPaidAmount) : depositVal;
        const remainingVal = Math.max(0, totalVal - depositVal);
        const isRemainingPaid = Boolean(booking.isRemainingPaid) || status === 'Completed' || totalPaid >= totalVal;

        let actionButtons = '';
        if (status === 'Pending') {
            actionButtons = isOwner
                ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;" data-trip-detail-action="respond-accept">Duyệt chuyến</button>
                   <button type="button" style="height:38px;padding:0 16px;font-size:13px;font-weight:600;background:#fff;border:1px solid #fecaca;border-radius:8px;color:var(--danger);cursor:pointer;" data-trip-detail-action="respond-reject">Từ chối</button>`
                : `<button type="button" class="flat-field-action" style="color:var(--danger);" data-trip-detail-action="cancel">Hủy đơn (Hoàn 100% cọc)</button>`;
        } else if (status === 'Accepted') {
            const pickupConfirmedByMe = handovers.some(h => String(h.type).toLowerCase() === 'pickup' && h.confirmedBy === currentUserId);
            actionButtons = `${!pickupConfirmedByMe ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;" data-trip-detail-action="pickup-modal">${isOwner ? 'Bàn giao xe' : 'Xác nhận nhận xe'}</button>` : ''}
                ${canCancel ? `<button type="button" class="flat-field-action" style="color:var(--danger);" data-trip-detail-action="cancel">Hủy đơn</button>` : ''}`;
        } else if (status === 'Ongoing') {
            const returnConfirmedByMe = handovers.some(h => String(h.type).toLowerCase() === 'return' && h.confirmedBy === currentUserId);
            const payBtn = (!isOwner && !isRemainingPaid)
                ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;" data-trip-detail-action="pay-remaining">Thanh toán 75% còn lại</button>`
                : '';
            const returnBtn = !returnConfirmedByMe
                ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;" data-trip-detail-action="return-modal">${isOwner ? 'Nghiệm thu trả xe' : 'Xác nhận trả xe'}</button>`
                : `<span style="font-size:13.5px;font-weight:600;color:var(--primary-dark);"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã xác nhận trả xe</span>`;
            const disputeBtn = booking.hasDispute
                ? `<span style="font-size:13px;color:var(--danger);font-weight:600;">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>`
                : `<button type="button" class="flat-field-action" style="color:var(--danger);" data-trip-detail-action="dispute">Khiếu nại</button>`;
            actionButtons = `${disputeBtn}${payBtn}${returnBtn}`;
        } else if (status === 'Completed') {
            actionButtons = `${booking.hasDispute
                ? `<span style="font-size:13px;color:var(--danger);font-weight:600;">Khiếu nại: ${escapeHtml(booking.disputeStatus || 'Đang xử lý')}</span>`
                : `<button type="button" class="flat-field-action" style="color:var(--danger);" data-trip-detail-action="dispute">Khiếu nại</button>`}
                ${booking.hasReviewed
                    ? `<span style="font-size:13.5px;font-weight:600;color:var(--primary-dark);"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá</span>`
                    : `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;" data-trip-detail-action="review">Đánh giá chuyến</button>`}`;
        } else {
            const reasonText = booking.cancellationReason || (status === 'Rejected' ? `Đơn bị từ chối — Đã hoàn 100% tiền cọc (${formatMoney(depositVal)}).` : '');
            actionButtons = reasonText ? `<span style="font-size:13px;color:var(--danger);font-weight:600;">${escapeHtml(reasonText)}</span>` : '';
        }

        // Extend booking block (chỉ dành cho Khách thuê, không hiển thị cho Chủ xe)
        let extendBlock = '';
        if (!isOwner && (status === 'Accepted' || status === 'Ongoing')) {
            const endDt = parseUtcDate(booking.endDate) || new Date();
            const baseEndIso = toIsoDate(endDt);
            const targetIso = selectedExtendIso || baseEndIso;
            const diffDays = Math.max(1, Math.round((new Date(`${targetIso}T00:00:00`) - new Date(`${baseEndIso}T00:00:00`)) / 86400000));
            const pricePerDay = Number(booking.pricePerDayAtBooking || (booking.rentalDays ? rentalSubtotal / booking.rentalDays : 0));
            const extraCost = diffDays * pricePerDay;
            const endTimeStr = formatDateTimeDemo(booking.endDate).split(',')[0];

            extendBlock = `
                <div class="soft-card-box">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="font-size:15px;font-weight:700;">Đặt thêm ngày / Gia hạn chuyến</h3>
                            <p style="font-size:13px;color:#717171;margin-top:2px;">Chọn ngày trả xe mới trên lịch để gia hạn trực tiếp từ ${formatDateOnlyDemo(baseEndIso)}.</p>
                        </div>
                        <div style="font-size:14px;font-weight:700;color:var(--primary-dark);">
                            Trả mới: ${escapeHtml(endTimeStr)}, ${formatDateOnlyDemo(targetIso)} (+${diffDays} ngày${extraCost > 0 ? ` • +${formatMoney(extraCost)}` : ''})
                        </div>
                    </div>
                    <div style="margin-bottom:16px;padding:16px;border:1px solid #ebebeb;border-radius:10px;">
                        ${renderExtendCalendar(booking)}
                    </div>
                    <p class="trip-extend-feedback" style="margin:0 0 10px;font-size:13px;color:var(--danger);" role="status"></p>
                    <div style="display:flex;justify-content:flex-end;">
                        <button type="button" class="btn-add-card" data-trip-detail-action="extend" style="border-radius:8px;">Xác nhận đặt thêm</button>
                    </div>
                </div>
            `;
        }

        const overviewTab = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px;">
                <div class="soft-card-box">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:14px;">Thông tin xe thuê</h3>
                    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px;">
                        <img src="${escapeHtml(image)}" alt="${escapeHtml(vehicleName)}" style="width:110px;height:74px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;">
                        <div>
                            <div style="font-size:16px;font-weight:700;color:#222222;">${escapeHtml(vehicleName)}</div>
                            <div style="font-size:13px;color:#64748b;margin:2px 0;">${escapeHtml(booking.licensePlate || '—')}</div>
                            <div style="font-size:13px;color:#717171;">${escapeHtml(locationText)}</div>
                        </div>
                    </div>
                    <div class="flat-field-list">
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Chủ xe</span>
                            <strong style="font-size:14px;">${escapeHtml(ownerDisplay)}</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                            <span class="flat-field-value">Khách thuê</span>
                            <strong style="font-size:14px;">${escapeHtml(renterDisplay)}</strong>
                        </div>
                    </div>
                </div>

                <div class="soft-card-box">
                    <h3 style="font-size:15px;font-weight:700;margin-bottom:14px;">Lịch trình thuê</h3>
                    <div class="flat-field-list">
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Nhận xe</span>
                            <strong style="font-size:14px;">${escapeHtml(formatDateTimeDemo(booking.startDate))}</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Trả xe</span>
                            <strong style="font-size:14px;">${escapeHtml(formatDateTimeDemo(booking.endDate))}</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Thời lượng</span>
                            <strong style="font-size:14px;">${escapeHtml(booking.rentalDays || 0)} ngày</strong>
                        </div>
                        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                            <span class="flat-field-value">Địa điểm nhận xe</span>
                            <strong style="font-size:14px;">${escapeHtml(booking.deliveryAddress || locationText)}</strong>
                        </div>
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
                    ${insuranceFee > 0 ? `
                        <div class="flat-field-row" style="padding:12px 0;">
                            <span class="flat-field-value">Phí bảo hiểm chuyến đi</span>
                            <strong style="font-size:14px;">${formatMoney(insuranceFee)}</strong>
                        </div>
                    ` : ''}
                    <div class="flat-field-row" style="padding:12px 0;">
                        <span class="flat-field-value">Tổng giá trị đơn</span>
                        <strong style="font-size:15px;color:#222222;">${formatMoney(totalVal)}</strong>
                    </div>
                    <div class="flat-field-row" style="padding:12px 0;">
                        <span class="flat-field-value">Đã đặt cọc giữ xe (25%)</span>
                        <strong style="font-size:14px;color:var(--primary-dark);">${formatMoney(depositVal)} ${status === 'Rejected' || status === 'Cancelled' ? '(Đã hoàn 100%)' : '(Đã thanh toán)'}</strong>
                    </div>
                    <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                        <span class="flat-field-value">Thanh toán khi trả xe</span>
                        <strong style="font-size:15px;color:${isRemainingPaid ? 'var(--primary-dark)' : '#b88a32'};">${isRemainingPaid ? `${formatMoney(remainingVal)} (Đã tất toán)` : formatMoney(remainingVal)}</strong>
                    </div>
                </div>
                ${actionButtons ? `<div style="display:flex;justify-content:flex-end;gap:12px;margin-top:16px;align-items:center;flex-wrap:wrap;">${actionButtons}</div>` : ''}
                <p class="trip-detail-action-feedback" role="status" aria-live="polite" style="font-size:13px;color:var(--danger);margin-top:8px;text-align:right;"></p>
            </div>

            ${extendBlock}
        `;

        const pickupConfirmedByMe = handovers.some(h => String(h.type).toLowerCase() === 'pickup' && h.confirmedBy === currentUserId);
        const returnConfirmedByMe = handovers.some(h => String(h.type).toLowerCase() === 'return' && h.confirmedBy === currentUserId);
        const pickupActionBtn = (['Accepted', 'Ongoing'].includes(status) && !pickupConfirmedByMe)
            ? `<button type="button" class="soft-btn-primary" style="height:36px;padding:0 16px;font-size:13px;flex-shrink:0;" data-trip-detail-action="pickup-modal">${isOwner ? 'Xác nhận bàn giao xe' : 'Xác nhận nhận xe'}</button>`
            : '';
        const returnActionBtn = (status === 'Ongoing' && !returnConfirmedByMe)
            ? `<button type="button" class="soft-btn-primary" style="height:36px;padding:0 16px;font-size:13px;flex-shrink:0;" data-trip-detail-action="return-modal">${isOwner ? 'Nghiệm thu trả xe' : 'Xác nhận trả xe'}</button>`
            : '';

        const contractTab = `
            <div class="soft-card-box" style="margin-bottom:18px;">
                <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Thông tin hợp đồng</h3>
                <div class="flat-field-list">
                    <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Mã đơn</span><strong>#${escapeHtml(booking.bookingId)}</strong></div>
                    <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Người thuê</span><strong>${escapeHtml(renterDisplay)}</strong></div>
                    <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Chủ xe</span><strong>${escapeHtml(ownerDisplay)}</strong></div>
                    <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                        <span class="flat-field-value">Trạng thái hợp đồng</span>
                        <strong style="color:var(--primary-dark);">${booking.termsAcceptedAt ? 'Đã ký xác nhận điều khoản' : 'Chờ xác nhận điều khoản'}</strong>
                    </div>
                </div>
            </div>

            <div class="soft-card-box">
                <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Biên bản bàn giao xe</h3>
                <div class="flat-field-list">
                    <div class="flat-field-row" style="padding:12px 0;">
                        <div>
                            <div class="flat-field-label">Bàn giao nhận xe (Pickup)</div>
                            <div class="flat-field-value">${buildHandoverNote(handovers, 'Pickup', status)}</div>
                        </div>
                        ${pickupActionBtn}
                    </div>
                    <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
                        <div>
                            <div class="flat-field-label">Bàn giao trả xe (Return)</div>
                            <div class="flat-field-value">${buildHandoverNote(handovers, 'Return', status)}</div>
                        </div>
                        ${returnActionBtn}
                    </div>
                </div>
            </div>
        `;

        return `
            <nav class="inline-breadcrumbs" aria-label="Breadcrumb">
                <a href="${backHref}">${parentLabel}</a>
                <i class="fa-solid fa-chevron-right" style="font-size:10px;"></i>
                <span class="current">Đơn #${escapeHtml(booking.bookingId)}</span>
            </nav>
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
                <a href="${backHref}" class="icon-btn" title="${backLabel}" aria-label="${backLabel}"><i class="fa-solid fa-arrow-left"></i></a>
                <h2 style="font-size:22px;font-weight:800;">Chi tiết đơn thuê #${escapeHtml(booking.bookingId)}</h2>
                <span style="font-size:12px;font-weight:700;color:${badge.color};background:${badge.bg};padding:4px 10px;border-radius:999px;">${escapeHtml(badge.text)}</span>
            </div>

            <div class="sequence-map">
                <div class="seq-step ${badge.step > 1 ? 'done' : 'current'}"><span class="seq-dot">${badge.step > 1 ? '<i class="fa-solid fa-check"></i>' : '1'}</span> Đặt xe</div>
                <div class="seq-line"></div>
                <div class="seq-step ${badge.step > 2 ? 'done' : badge.step === 2 ? 'current' : ''}"><span class="seq-dot">${badge.step > 2 ? '<i class="fa-solid fa-check"></i>' : '2'}</span> Đã cọc</div>
                <div class="seq-line"></div>
                <div class="seq-step ${badge.step > 3 ? 'done' : badge.step === 3 ? 'current' : ''}"><span class="seq-dot">${badge.step > 3 ? '<i class="fa-solid fa-check"></i>' : '3'}</span> Đang thuê</div>
                <div class="seq-line"></div>
                <div class="seq-step ${badge.step >= 4 ? 'done' : ''}"><span class="seq-dot">${badge.step >= 4 ? '<i class="fa-solid fa-check"></i>' : '4'}</span> Thanh toán 75% &amp; Hoàn tất</div>
            </div>

            <div class="tabs-row" role="tablist" aria-label="Thông tin đơn thuê" style="margin-bottom:18px;">
                <button type="button" class="tab-btn ${tab !== 'contract' ? 'active' : ''}" role="tab" aria-selected="${tab !== 'contract'}" data-trip-detail-tab="overview">Tổng quan</button>
                <button type="button" class="tab-btn ${tab === 'contract' ? 'active' : ''}" role="tab" aria-selected="${tab === 'contract'}" data-trip-detail-tab="contract">Hợp đồng &amp; Bàn giao</button>
            </div>

            ${tab === 'contract' ? contractTab : overviewTab}
        `;
    }

    function renderCurrent() {
        if (!tripDetailView || !currentBooking) return;
        tripDetailView.innerHTML = renderBookingMarkup(currentBooking, currentTab);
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
            initExtendCalendarState(currentBooking);
            renderCurrent();
        } catch (error) {
            tripDetailView.innerHTML = `<a class="icon-btn" href="/owner" aria-label="Quay lại"><i class="fa-solid fa-arrow-left"></i></a><p class="trip-detail-error">${escapeHtml(error.message || 'Không thể tải chi tiết đơn thuê.')}</p>`;
        }
    }

    async function handleAction(action, button) {
        if (!currentBooking) return;
        const id = currentBooking.bookingId;
        const isOwner = getIsOwner(currentBooking);

        if (action === 'pickup-modal' || action === 'return-modal') {
            const handoverType = action === 'pickup-modal' ? 'Pickup' : 'Return';
            if (window.AzuTripModal?.openHandoverModal) {
                window.AzuTripModal.openHandoverModal({
                    type: handoverType,
                    trip: currentBooking,
                    isOwner,
                    onSuccess: () => loadBooking()
                });
                return;
            }
            button.disabled = true;
            try {
                const resp = await fetch(`/api/bookings/${id}/${handoverType.toLowerCase()}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type: handoverType, remainingPaymentMethod: 'online_escrow_100pct' })
                });
                const resData = await resp.json();
                if (!resp.ok || !resData?.isSuccess) throw new Error(resData?.message || 'Không thể xác nhận bàn giao.');
                await loadBooking();
            } catch (err) {
                alert(err.message || 'Lỗi kết nối máy chủ.');
                button.disabled = false;
            }
            return;
        }

        if (action === 'pay-remaining') {
            if (!confirm('Xác nhận thanh toán 75% phần tiền thuê còn lại trực tuyến qua sàn AZU Car?')) return;
            button.disabled = true;
            try {
                const resp = await fetch(`/api/bookings/${id}/pay-remaining`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({})
                });
                const resData = await resp.json();
                if (!resp.ok || !resData?.isSuccess) throw new Error(resData?.message || 'Không thể thanh toán phần còn lại.');
                alert('Thanh toán phần còn lại thành công!');
                await loadBooking();
            } catch (err) {
                alert(err.message || 'Lỗi kết nối máy chủ.');
                button.disabled = false;
            }
            return;
        }

        if (action === 'extend') {
            if (isOwner) return;
            const fb = tripDetailView.querySelector('.trip-extend-feedback');
            if (!selectedExtendIso) {
                if (fb) fb.textContent = 'Vui lòng chọn ngày trả xe mới trên lịch.';
                return;
            }
            const origEnd = parseUtcDate(currentBooking.endDate) || new Date();
            const [y, m, d] = selectedExtendIso.split('-').map(Number);
            const newEnd = new Date(y, m - 1, d, origEnd.getHours(), origEnd.getMinutes(), 0);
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
                initExtendCalendarState(currentBooking);
                renderCurrent();
                alert('Gia hạn thuê thêm ngày thành công! Phụ thu thuê thêm sẽ được thanh toán ở cuối chuyến.');
            } catch {
                if (fb) fb.textContent = 'Lỗi kết nối máy chủ.';
                button.disabled = false;
            }
            return;
        }

        if (action === 'review') {
            openBookingReviewModal({
                bookingId: id,
                isOwner,
                subtitle: isOwner
                    ? `Đơn #${id} · Khách thuê: ${currentBooking?.renterName || 'Khách thuê'}`
                    : `${currentBooking?.vehicleName || `Đơn #${id}`}${currentBooking?.ownerName ? ` · Chủ xe: ${currentBooking.ownerName}` : ''}`,
                onSuccess: () => loadBooking()
            });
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
        const shiftBtn = event.target.closest('[data-extend-cal-shift]');
        if (shiftBtn && currentBooking) {
            extendCalOffset += Number(shiftBtn.dataset.extendCalShift || 0);
            renderCurrent();
            return;
        }
        const dayBtn = event.target.closest('[data-extend-iso]');
        if (dayBtn && !dayBtn.disabled && currentBooking) {
            selectedExtendIso = dayBtn.dataset.extendIso;
            renderCurrent();
            return;
        }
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

    let bookingReviewModal = null;
    let activeBookingReviewCtx = null;

    function ensureBookingReviewModal() {
        if (bookingReviewModal) return bookingReviewModal;

        bookingReviewModal = document.createElement('div');
        bookingReviewModal.className = 'review-modal-backdrop';
        bookingReviewModal.hidden = true;
        bookingReviewModal.innerHTML = `
            <form class="review-modal" aria-labelledby="booking-review-modal-title">
                <button class="review-modal-close" type="button" aria-label="Đóng popup đánh giá"><i class="fa-solid fa-xmark"></i></button>
                <h2 id="booking-review-modal-title">Đánh giá chuyến đi</h2>
                <p class="review-modal-vehicle" id="booking-review-subtitle"></p>
                <label class="review-rating-label" id="booking-review-rating-label">Mức độ hài lòng của bạn về xe và chủ xe:</label>
                <div class="review-stars" role="group" aria-label="Chọn số sao đánh giá">
                    ${[1, 2, 3, 4, 5].map(rating => `<button type="button" class="review-star" data-rating="${rating}" aria-label="${rating} sao" aria-pressed="false"><i class="fa-solid fa-star"></i></button>`).join('')}
                </div>
                <p class="review-rating-hint" aria-live="polite">Chọn số sao</p>
                <label class="review-comment-label" for="booking-review-comment" id="booking-review-comment-label">Nhận xét về chuyến đi <span>(không bắt buộc)</span></label>
                <textarea id="booking-review-comment" maxlength="1000" rows="3" placeholder="Ví dụ: Xe sạch sẽ, vận hành êm ái, chủ xe giao nhận đúng giờ..."></textarea>
                <p class="review-error" role="alert" hidden></p>
                <button class="review-submit" type="submit" disabled>Gửi đánh giá</button>
            </form>`;
        document.body.appendChild(bookingReviewModal);

        const form = bookingReviewModal.querySelector('form');
        const stars = Array.from(bookingReviewModal.querySelectorAll('.review-star'));
        const ratingHint = bookingReviewModal.querySelector('.review-rating-hint');
        const submitBtn = bookingReviewModal.querySelector('.review-submit');
        const errEl = bookingReviewModal.querySelector('.review-error');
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

        const closeModal = () => {
            bookingReviewModal.hidden = true;
            activeBookingReviewCtx = null;
        };

        stars.forEach(star => star.addEventListener('click', () => setRating(Number(star.dataset.rating))));
        bookingReviewModal.querySelector('.review-modal-close').addEventListener('click', closeModal);
        bookingReviewModal.addEventListener('click', (e) => {
            if (e.target === bookingReviewModal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && bookingReviewModal && !bookingReviewModal.hidden) closeModal();
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!activeBookingReviewCtx || selectedRating < 1) return;

            submitBtn.disabled = true;
            submitBtn.textContent = 'Đang gửi...';
            errEl.hidden = true;

            const ctx = activeBookingReviewCtx;
            const fallbackComment = ctx.isOwner ? 'Khách thuê rất tốt!' : 'Chuyến đi tuyệt vời!';
            try {
                const res = await fetch(`/api/bookings/${ctx.bookingId}/review`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        rating: selectedRating,
                        comment: bookingReviewModal.querySelector('#booking-review-comment').value.trim() || fallbackComment
                    })
                });
                const data = await res.json();
                if (!res.ok || !data.isSuccess) {
                    throw new Error(data?.message || 'Không thể gửi đánh giá.');
                }

                closeModal();
                alert(data?.message || 'Cảm ơn bạn đã gửi đánh giá!');
                if (typeof ctx.onSuccess === 'function') await ctx.onSuccess();
            } catch (err) {
                errEl.textContent = err.message || 'Lỗi gửi đánh giá.';
                errEl.hidden = false;
                submitBtn.disabled = false;
            } finally {
                submitBtn.textContent = 'Gửi đánh giá';
            }
        });

        bookingReviewModal._reset = (ownerMode) => {
            setRating(0);
            const titleEl = bookingReviewModal.querySelector('#booking-review-modal-title');
            const ratingLabel = bookingReviewModal.querySelector('#booking-review-rating-label');
            const commentLabel = bookingReviewModal.querySelector('#booking-review-comment-label');
            const ta = bookingReviewModal.querySelector('#booking-review-comment');
            if (titleEl) titleEl.textContent = ownerMode ? 'Đánh giá khách thuê' : 'Đánh giá chuyến đi';
            if (ratingLabel) ratingLabel.textContent = ownerMode ? 'Mức độ hài lòng của bạn về khách thuê:' : 'Mức độ hài lòng của bạn về xe và chủ xe:';
            if (commentLabel) commentLabel.innerHTML = ownerMode ? 'Nhận xét về khách thuê <span>(không bắt buộc)</span>' : 'Nhận xét về chuyến đi <span>(không bắt buộc)</span>';
            if (ta) {
                ta.value = '';
                ta.placeholder = ownerMode
                    ? 'Ví dụ: Khách trả xe đúng giờ, bảo quản xe cẩn thận...'
                    : 'Ví dụ: Xe sạch sẽ, vận hành êm ái, chủ xe giao nhận đúng giờ...';
            }
            errEl.hidden = true;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Gửi đánh giá';
        };

        return bookingReviewModal;
    }

    function openBookingReviewModal({ bookingId, isOwner, subtitle, onSuccess }) {
        const modal = ensureBookingReviewModal();
        activeBookingReviewCtx = { bookingId, isOwner: Boolean(isOwner), onSuccess };
        modal._reset(Boolean(isOwner));
        const subEl = modal.querySelector('#booking-review-subtitle');
        if (subEl) subEl.textContent = subtitle || `Đơn #${bookingId}`;
        modal.hidden = false;
    }

    loadBooking();
})();
