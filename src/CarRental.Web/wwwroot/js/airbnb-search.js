(function () {
    const bar = document.getElementById('airbnbSearchBar');
    if (!bar) return;

    const STORAGE_KEY = 'azu_airbnb_search_v2';
    const isFind = bar.dataset.isFind === 'true';

    const state = {
        city: 'TP. Đà Nẵng',
        startYear: 2026,
        startMonth: 12,
        startDay: 24,
        endYear: 2026,
        endMonth: 12,
        endDay: 26,
        timeStart: '09:00',
        timeEnd: '18:00',
        seats: 'Tất cả số chỗ',
        carType: 'all',
        calOffset: 0
    };

    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        Object.assign(state, saved);
    } catch (_) {}

    // Sync from URL params on /find so the bar always matches active query
    if (isFind) {
        const params = new URLSearchParams(window.location.search);
        const urlCity = params.get('location') || params.get('city');
        const urlType = params.get('carType') || params.get('type');
        if (urlCity) state.city = urlCity;
        if (urlType) {
            state.carType = urlType;
            if (urlType === '4-seats') state.seats = '4 - 5 chỗ';
            else if (urlType === '7-seats') state.seats = '7 chỗ';
            else state.seats = 'Tất cả số chỗ';
        }
    }

    function save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            sessionStorage.setItem('azuCarSelectedLocation', state.city);
        } catch (_) {}
    }

    function pad(n) { return String(n).padStart(2, '0'); }
    function toStamp(y, m, d) { return y * 10000 + m * 100 + d; }

    function getPickupText() {
        return `${state.timeStart}, ${pad(state.startDay)}/${pad(state.startMonth)}/${state.startYear}`;
    }

    function getReturnText() {
        return `${state.timeEnd}, ${pad(state.endDay)}/${pad(state.endMonth)}/${state.endYear}`;
    }

    function dispatchSearchApply() {
        save();
        window.dispatchEvent(new CustomEvent('azu:airbnb-search', {
            detail: {
                city: state.city,
                carType: state.carType,
                seats: state.seats,
                pickup: getPickupText(),
                return: getReturnText()
            }
        }));
    }

    function syncDOM() {
        const cityEl = document.getElementById(isFind ? 'filterLocationText' : 'selectedLocationText');
        if (cityEl) cityEl.textContent = state.city;

        const dateSummary = document.getElementById('airbnbDateSummary');
        if (dateSummary) {
            dateSummary.textContent = `${state.timeStart}, ${pad(state.startDay)}/${pad(state.startMonth)} – ${state.timeEnd}, ${pad(state.endDay)}/${pad(state.endMonth)}`;
        }

        const pEl = document.getElementById('pickupTimeText');
        const rEl = document.getElementById('returnTimeText');
        const fEl = document.getElementById('filterTimeText');
        const pickupText = getPickupText();
        const returnText = getReturnText();
        if (pEl) pEl.textContent = pickupText;
        if (rEl) rEl.textContent = returnText;
        if (fEl) fEl.textContent = `${pickupText} – ${returnText}`;

        const seatsEl = document.getElementById('airbnbSeatsSummary');
        if (seatsEl) seatsEl.textContent = state.seats;

        bar.querySelectorAll('[data-pick-city]').forEach(b => b.classList.toggle('active', b.dataset.pickCity === state.city));
        bar.querySelectorAll('[data-pick-seats]').forEach(b => b.classList.toggle('active', b.dataset.pickSeats === state.seats));

        const ts = document.getElementById('airbnbTimeStart');
        const te = document.getElementById('airbnbTimeEnd');
        if (ts) ts.value = state.timeStart;
        if (te) te.value = state.timeEnd;
    }

    function renderMonth(year, monthIndex, showPrev, showNext) {
        const monthNum = monthIndex + 1;
        const firstDay = new Date(year, monthIndex, 1).getDay();
        const startOffset = (firstDay + 6) % 7;
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
        const startStamp = toStamp(state.startYear, state.startMonth, state.startDay);
        const endStamp = toStamp(state.endYear, state.endMonth, state.endDay);

        const cells = [];
        for (let i = 0; i < startOffset; i++) cells.push('<span class="cal-day is-empty"></span>');
        for (let d = 1; d <= daysInMonth; d++) {
            const curStamp = toStamp(year, monthNum, d);
            let cls = 'cal-day';
            if (curStamp === startStamp || curStamp === endStamp) cls += ' is-edge';
            else if (curStamp > startStamp && curStamp < endStamp) cls += ' is-in-range';
            cells.push(`<button type="button" class="${cls}" data-airbnb-year="${year}" data-airbnb-month="${monthNum}" data-airbnb-day="${d}">${d}</button>`);
        }
        return `
            <div>
                <div class="cal-month-head">
                    ${showPrev ? '<button type="button" class="cal-nav-btn" data-airbnb-shift="-1"><i class="fa-solid fa-chevron-left"></i></button>' : '<span style="width:30px;"></span>'}
                    <div class="cal-month-title" style="margin-bottom:0;">Tháng ${monthNum}, ${year}</div>
                    ${showNext ? '<button type="button" class="cal-nav-btn" data-airbnb-shift="1"><i class="fa-solid fa-chevron-right"></i></button>' : '<span style="width:30px;"></span>'}
                </div>
                <div class="cal-weekdays">${weekdays.map(w => `<span>${w}</span>`).join('')}</div>
                <div class="cal-days-grid">${cells.join('')}</div>
            </div>
        `;
    }

    function renderCalendar() {
        const wrap = document.getElementById('airbnbCalGridWrap');
        if (!wrap) return;
        const d1 = new Date(2026, 11 + state.calOffset, 1);
        const d2 = new Date(2026, 12 + state.calOffset, 1);
        wrap.innerHTML = `<div class="cal-two-months">${renderMonth(d1.getFullYear(), d1.getMonth(), true, false)}${renderMonth(d2.getFullYear(), d2.getMonth(), false, true)}</div>`;

        wrap.querySelectorAll('[data-airbnb-shift]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                state.calOffset += Number(btn.dataset.airbnbShift);
                renderCalendar();
            });
        });

        wrap.querySelectorAll('[data-airbnb-day]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const y = Number(btn.dataset.airbnbYear);
                const m = Number(btn.dataset.airbnbMonth);
                const d = Number(btn.dataset.airbnbDay);
                const picked = toStamp(y, m, d);
                const startStamp = toStamp(state.startYear, state.startMonth, state.startDay);
                const endStamp = toStamp(state.endYear, state.endMonth, state.endDay);

                if (picked <= startStamp || startStamp !== endStamp) {
                    state.startYear = y;
                    state.startMonth = m;
                    state.startDay = d;
                    state.endYear = y;
                    state.endMonth = m;
                    state.endDay = d;
                } else {
                    state.endYear = y;
                    state.endMonth = m;
                    state.endDay = d;
                }
                save();
                syncDOM();
                renderCalendar();
            });
        });
    }

    function closeAll() {
        bar.querySelectorAll('.search-seg').forEach(s => {
            s.classList.remove('open');
            s.querySelector('.seg-dropdown')?.classList.remove('open');
        });
    }

    bar.querySelectorAll('.search-seg').forEach(seg => {
        seg.addEventListener('click', (e) => {
            e.stopPropagation();
            const wasOpen = seg.classList.contains('open');
            closeAll();
            if (!wasOpen) {
                seg.classList.add('open');
                seg.querySelector('.seg-dropdown')?.classList.add('open');
            }
        });
    });

    bar.querySelectorAll('[data-stop-close]').forEach(el => {
        el.addEventListener('click', (e) => e.stopPropagation());
    });

    bar.querySelectorAll('[data-pick-city]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            state.city = btn.dataset.pickCity;
            save();
            syncDOM();
            closeAll();
            if (isFind) dispatchSearchApply();
        });
    });

    bar.querySelectorAll('[data-pick-seats]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            state.seats = btn.dataset.pickSeats;
            state.carType = btn.dataset.type || 'all';
            save();
            syncDOM();
            closeAll();
            if (isFind) dispatchSearchApply();
        });
    });

    document.getElementById('airbnbTimeStart')?.addEventListener('change', (e) => {
        state.timeStart = e.target.value;
        save();
        syncDOM();
    });

    document.getElementById('airbnbTimeEnd')?.addEventListener('change', (e) => {
        state.timeEnd = e.target.value;
        save();
        syncDOM();
    });

    document.getElementById('applyAirbnbDatesBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAll();
        if (isFind) dispatchSearchApply();
    });

    document.getElementById('btnSearchAction')?.addEventListener('click', (e) => {
        e.preventDefault();
        closeAll();
        dispatchSearchApply();
    });

    document.getElementById('airbnbHomeSearchBtn')?.addEventListener('click', () => {
        save();
        const params = new URLSearchParams({
            location: state.city,
            carType: state.carType,
            pickup: getPickupText(),
            return: getReturnText()
        });
        window.location.href = `/find?${params.toString()}`;
    });

    document.addEventListener('click', closeAll);

    syncDOM();
    renderCalendar();
})();
