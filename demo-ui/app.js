const VEHICLES = [
  { id: 1, name: "VinFast VF8 Plus", brand: "VinFast", type: "suv", typeLabel: "SUV Điện", seats: 5, trans: "Tự động", area: "Liên Chiểu, Đà Nẵng", price: 1100000, rate: 4.9, instant: true },
  { id: 2, name: "Hyundai Tucson 2024", brand: "Hyundai", type: "suv", typeLabel: "SUV", seats: 5, trans: "Tự động", area: "Hải Châu, Đà Nẵng", price: 950000, rate: 4.8, instant: true },
  { id: 3, name: "Mazda CX-5 Premium", brand: "Mazda", type: "suv", typeLabel: "SUV", seats: 5, trans: "Tự động", area: "Sơn Trà, Đà Nẵng", price: 900000, rate: 4.9, instant: false },
  { id: 4, name: "Toyota Veloz Cross", brand: "Toyota", type: "mpv", typeLabel: "MPV 7 chỗ", seats: 7, trans: "Tự động", area: "Thanh Khê, Đà Nẵng", price: 850000, rate: 4.7, instant: true },
  { id: 5, name: "Honda City RS", brand: "Honda", type: "sedan", typeLabel: "Sedan", seats: 5, trans: "Tự động", area: "Ngũ Hành Sơn, Đà Nẵng", price: 700000, rate: 4.8, instant: true },
  { id: 6, name: "VinFast VF5 Plus", brand: "VinFast", type: "electric", typeLabel: "Xe điện", seats: 5, trans: "Tự động", area: "Hải Châu, Đà Nẵng", price: 650000, rate: 4.6, instant: false },
  { id: 7, name: "Mitsubishi Xpander", brand: "Toyota", type: "mpv", typeLabel: "MPV 7 chỗ", seats: 7, trans: "Tự động", area: "Cẩm Lệ, Đà Nẵng", price: 800000, rate: 4.7, instant: true },
  { id: 8, name: "Kia Seltos Premium", brand: "Hyundai", type: "suv", typeLabel: "SUV", seats: 5, trans: "Tự động", area: "Sơn Trà, Đà Nẵng", price: 850000, rate: 4.8, instant: true }
];

const state = {
  homeTab: "all",
  profileTab: "info",
  ownerTab: "cars",
  ownerTripFilter: "all",
  renterTripFilter: "all",
  bookingTab: "overview",
  bookingStatusVariant: "ongoing",
  authRoleVariant: "owner",
  cardsEmptyVariant: false,
  tripsEmptyVariant: false,
  isEditingListing: false,
  selectedOwnerCar: "VinFast VF8 Plus • 43A-567.89",
  selectedCardId: 1,
  estimateDays: 10,
  searchCity: "TP. Đà Nẵng",
  searchDates: "24/12 – 26/12/2026",
  pickStartDay: 24,
  pickEndDay: 26,
  pickTimeStart: "09:00",
  pickTimeEnd: "18:00",
  calOffset: 0,
  ownerBlockStart: "2027-01-01",
  ownerBlockEnd: "2027-01-02",
  extendReturnDay: 28,
  searchSeats: "Tất cả số chỗ",
  openSearchSeg: null,
  findType: "all",
  findBrand: "all",
  findMaxPrice: 1200000,
  findInstantOnly: false,
  showAdvancedFilter: false,
  findView: "grid",
  wizardStep: 1,
  wizardType: "suv",
  wizardPlate: "",
  wizardBrand: "VinFast",
  wizardPrice: "950000",
  guideOpenKey: "docs",
  checkoutMethod: "qr",
  checkoutDone: false,
  findPopupCarId: null
};

const PERSIST_KEY = "azu_demo_midstream_v1";
const PERSIST_FIELDS = [
  "searchCity", "searchSeats", "pickStartDay", "pickEndDay",
  "pickTimeStart", "pickTimeEnd", "ownerBlockStart", "ownerBlockEnd",
  "extendReturnDay", "findType", "findBrand", "findMaxPrice", "findInstantOnly"
];

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    PERSIST_FIELDS.forEach(k => {
      if (saved[k] !== undefined) state[k] = saved[k];
    });
  } catch (_) {}
}

function savePersistedState() {
  try {
    const data = {};
    PERSIST_FIELDS.forEach(k => { data[k] = state[k]; });
    localStorage.setItem(PERSIST_KEY, JSON.stringify(data));
  } catch (_) {}
}

loadPersistedState();

const fmtMoney = (n) => Number(n).toLocaleString("vi-VN") + "đ";

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [path, queryStr] = raw.split("?");
  const params = new URLSearchParams(queryStr || "");
  return { path, params };
}

function setBreadcrumbs(items) {
  const bar = document.getElementById("breadcrumbsBar");
  const list = document.getElementById("breadcrumbsList");
  if (!items || items.length <= 1) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  list.innerHTML = items.map((item, idx) => {
    const isLast = idx === items.length - 1;
    if (isLast) return `<span class="current">${item.label}</span>`;
    return `<a href="${item.href}">${item.label}</a> <i class="fa-solid fa-chevron-right" style="font-size:10px;"></i>`;
  }).join(" ");
}

function updateGlobalNav(path, params) {
  document.querySelectorAll(".nav-link, .header-tab").forEach(el => el.classList.remove("active"));
  const ownerNav = document.querySelector('[data-nav="owner"]');
  const tripsNav = document.querySelector('[data-nav="trips"]');
  const trigger = document.getElementById("userTrigger");
  const bell = document.querySelector('.nav-actions .icon-btn');

  if (state.authRoleVariant === "guest") {
    if (ownerNav) ownerNav.style.display = "none";
    if (tripsNav) tripsNav.style.display = "none";
    if (bell) bell.style.display = "none";
    if (trigger) trigger.innerHTML = `<span style="white-space:nowrap;">Đăng nhập / Đăng ký</span>`;
  } else if (state.authRoleVariant === "renter") {
    if (ownerNav) ownerNav.style.display = "none";
    if (tripsNav) tripsNav.style.display = "";
    if (bell) bell.style.display = "";
    if (trigger) trigger.innerHTML = `<span class="user-avatar">AN</span><span style="white-space:nowrap;">Nguyễn Văn An</span><i class="fa-solid fa-chevron-down"></i>`;
  } else {
    if (ownerNav) ownerNav.style.display = "";
    if (tripsNav) tripsNav.style.display = "";
    if (bell) bell.style.display = "";
    if (trigger) trigger.innerHTML = `<span class="user-avatar">AD</span><span style="white-space:nowrap;">Phạm Quốc Dũng</span><i class="fa-solid fa-chevron-down"></i>`;
  }

  if (path.startsWith("/find")) document.querySelector('[data-nav="find"]')?.classList.add("active");
  else if (path.startsWith("/become-owner")) document.querySelector('[data-nav="become-owner"]')?.classList.add("active");
  else if (path.startsWith("/trips") || (path.startsWith("/booking/") && params?.get("from") !== "owner")) document.querySelector('[data-nav="trips"]')?.classList.add("active");
  else if (path.startsWith("/owner") || path.startsWith("/carregistermode") || (path.startsWith("/booking/") && params?.get("from") === "owner")) document.querySelector('[data-nav="owner"]')?.classList.add("active");
}

function getMonthMeta(offsetFromDec2026) {
  const base = new Date(2026, 11 + offsetFromDec2026, 1);
  const year = base.getFullYear();
  const month = base.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const jsDay = base.getDay();
  const mondayOffset = (jsDay + 6) % 7;
  return {
    title: `Tháng ${month + 1}, ${year}`,
    year,
    month,
    offsetDays: mondayOffset,
    totalDays: daysInMonth,
    isDec2026: year === 2026 && month === 11,
    isJan2027: year === 2027 && month === 0
  };
}

function renderTwoMonthCalendar(opts = {}) {
  const m1 = getMonthMeta(state.calOffset);
  const m2 = getMonthMeta(state.calOffset + 1);
  const m1Opts = {
    year: m1.year,
    month: m1.month,
    interactive: opts.interactive,
    ownerInteractive: opts.ownerInteractive,
    rangeStartIso: opts.rangeStartIso,
    rangeEndIso: opts.rangeEndIso,
    start: m1.isDec2026 ? opts.start : null,
    end: m1.isDec2026 ? opts.end : null,
    booked: m1.isDec2026 ? opts.booked1 : opts.booked2 && m1.isJan2027 ? opts.booked2 : null,
    blocked: m1.isDec2026 ? opts.blocked1 : opts.blocked2 && m1.isJan2027 ? opts.blocked2 : null
  };
  const m2Opts = {
    year: m2.year,
    month: m2.month,
    interactive: false,
    ownerInteractive: opts.ownerInteractive,
    rangeStartIso: opts.rangeStartIso,
    rangeEndIso: opts.rangeEndIso,
    booked: m2.isJan2027 ? opts.booked2 : m2.isDec2026 ? opts.booked1 : null,
    blocked: m2.isJan2027 ? opts.blocked2 : m2.isDec2026 ? opts.blocked1 : null
  };
  return `
    <div style="position:relative;">
      <div class="cal-nav-head" style="position:absolute;left:0;right:0;top:-4px;pointer-events:none;">
        <button type="button" class="cal-nav-btn" data-cal-shift="-1" style="pointer-events:auto;" aria-label="Tháng trước"><i class="fa-solid fa-chevron-left"></i></button>
        <button type="button" class="cal-nav-btn" data-cal-shift="1" style="pointer-events:auto;" aria-label="Tháng sau"><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="cal-two-months">
        ${renderMonthGrid(m1.title, m1.offsetDays, m1.totalDays, m1Opts)}
        ${renderMonthGrid(m2.title, m2.offsetDays, m2.totalDays, m2Opts)}
      </div>
    </div>
  `;
}

function renderMonthGrid(title, offsetDays, totalDays, opts = {}) {
  const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const cells = [];
  for (let i = 0; i < offsetDays; i++) cells.push(`<span class="cal-day is-empty"></span>`);
  for (let d = 1; d <= totalDays; d++) {
    const mm = String((opts.month ?? 0) + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    const iso = `${opts.year || 2026}-${mm}-${dd}`;
    let cls = "cal-day";
    if (opts.rangeStartIso && opts.rangeEndIso && (iso === opts.rangeStartIso || iso === opts.rangeEndIso)) {
      cls += " is-edge";
    } else if (opts.rangeStartIso && opts.rangeEndIso && iso > opts.rangeStartIso && iso < opts.rangeEndIso) {
      cls += " is-in-range";
    } else if (opts.booked?.includes(d)) {
      cls += " is-booked";
    } else if (opts.blocked?.includes(d)) {
      cls += " is-blocked";
    } else if (opts.start && opts.end) {
      if (d === opts.start || d === opts.end) cls += " is-edge";
      else if (d > opts.start && d < opts.end) cls += " is-in-range";
    }
    const dataAttr = opts.ownerInteractive ? `data-owner-cal-date="${iso}"` : opts.interactive ? `data-cal-day="${d}"` : "";
    cells.push(`<button type="button" class="${cls}" ${dataAttr}>${d}</button>`);
  }
  return `
    <div>
      <div class="cal-month-title">${title}</div>
      <div class="cal-weekdays">${weekdays.map(w => `<span>${w}</span>`).join("")}</div>
      <div class="cal-days-grid">${cells.join("")}</div>
    </div>
  `;
}

function renderAirbnbSearchBar() {
  const cities = ["TP. Đà Nẵng", "TP. Hà Nội", "TP. Hồ Chí Minh"];
  const seatPresets = ["Tất cả số chỗ", "4 - 5 chỗ", "7 chỗ"];

  return `
    <section class="airbnb-search-section" aria-label="Tìm kiếm xe">
      <div class="airbnb-search-bar">
        <div class="search-seg ${state.openSearchSeg === "city" ? "open" : ""}" data-seg="city">
          <label>Địa điểm</label>
          <div class="seg-val">${state.searchCity}</div>
          <div class="seg-dropdown ${state.openSearchSeg === "city" ? "open" : ""}">
            ${cities.map(c => `<button type="button" class="seg-option ${state.searchCity === c ? "active" : ""}" data-pick-city="${c}"><span>${c}</span></button>`).join("")}
          </div>
        </div>

        <span class="search-seg-divider"></span>

        <div class="search-seg ${state.openSearchSeg === "dates" ? "open" : ""}" data-seg="dates">
          <label>Thời gian thuê</label>
          <div class="seg-val">${state.pickTimeStart}, ${state.pickStartDay}/12 – ${state.pickTimeEnd}, ${state.pickEndDay}/12</div>
          <div class="seg-dropdown cal-popover ${state.openSearchSeg === "dates" ? "open" : ""}" data-stop-close="true">
            ${renderTwoMonthCalendar({ start: state.pickStartDay, end: state.pickEndDay, interactive: true })}
            <div class="cal-time-row">
              <div style="display:flex;gap:8px;align-items:center;">
                <span style="color:#717171;">Nhận xe:</span>
                <select id="pickTimeStartSelect" class="soft-input" style="height:32px;width:92px;padding:0 8px;">
                  <option ${state.pickTimeStart === "08:00" ? "selected" : ""}>08:00</option>
                  <option ${state.pickTimeStart === "09:00" ? "selected" : ""}>09:00</option>
                  <option ${state.pickTimeStart === "14:00" ? "selected" : ""}>14:00</option>
                </select>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <span style="color:#717171;">Trả xe:</span>
                <select id="pickTimeEndSelect" class="soft-input" style="height:32px;width:92px;padding:0 8px;">
                  <option ${state.pickTimeEnd === "18:00" ? "selected" : ""}>18:00</option>
                  <option ${state.pickTimeEnd === "20:00" ? "selected" : ""}>20:00</option>
                  <option ${state.pickTimeEnd === "21:00" ? "selected" : ""}>21:00</option>
                </select>
              </div>
              <button type="button" class="soft-btn-primary" id="applyCalDatesBtn" style="height:32px;padding:0 14px;font-size:12px;">Áp dụng</button>
            </div>
          </div>
        </div>

        <span class="search-seg-divider"></span>

        <div class="search-seg ${state.openSearchSeg === "seats" ? "open" : ""}" data-seg="seats">
          <label>Loại xe</label>
          <div class="seg-val">${state.searchSeats}</div>
          <div class="seg-dropdown ${state.openSearchSeg === "seats" ? "open" : ""}">
            ${seatPresets.map(s => `<button type="button" class="seg-option ${state.searchSeats === s ? "active" : ""}" data-pick-seats="${s}"><span>${s}</span></button>`).join("")}
          </div>
        </div>

        <button type="button" class="search-go-circle" id="airbnbSearchSubmit">
          <i class="fa-solid fa-magnifying-glass"></i>
          <span>Tìm kiếm</span>
        </button>
      </div>
    </section>
  `;
}

function renderHome() {
  setBreadcrumbs([]);
  const homeCars = [
    {
      id: 1,
      cats: ["all", "suv", "electric", "4-seats"],
      badge: "ĐẶT NHANH",
      rate: "4.9",
      img: "https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg",
      name: "VinFast VF8",
      trans: "Xe điện • Tự động",
      loc: "Phường Liên Chiểu, TP. Đà Nẵng",
      price: "1.100.000đ"
    },
    {
      id: 2,
      cats: ["all", "suv", "4-seats"],
      badge: "ĐẶT NHANH",
      rate: "4.8",
      img: "https://upload.wikimedia.org/wikipedia/commons/b/ba/Hyundai_Tucson_Plug-in_N-Line_Auto_Zuerich_2021_IMG_0366.jpg",
      name: "Hyundai Tucson 2022",
      trans: "SUV • Tự động",
      loc: "Phường Hải Châu, TP. Đà Nẵng",
      price: "950.000đ"
    },
    {
      id: 4,
      cats: ["all", "7-seats"],
      badge: "7 CHỖ HOT",
      rate: "5.0",
      img: "https://upload.wikimedia.org/wikipedia/commons/3/38/Mitsubishi_Xpander_Sport_%28depan%29%2C_Palangkaraya.jpg",
      name: "Mitsubishi Xpander 2024",
      trans: "7 chỗ • Số tự động",
      loc: "Phường Cẩm Lệ, TP. Đà Nẵng",
      price: "800.000đ"
    }
  ];
  const visibleCars = homeCars.filter(c => c.cats.includes(state.homeTab));

  return `
    ${renderAirbnbSearchBar()}
    <div class="page-wrap">
      <!-- Hero Banner Box (Old Homepage UI) -->
      <section class="hero-card">
        <div class="hero-left">
          <div class="hero-badge">
            <i class="fa-solid fa-car-side"></i> Hơn 10.000 xe khắp Việt Nam
          </div>
          <h1>Thuê xe tự lái, <span class="underline-text">dễ như đặt</span> <br>phòng khách sạn</h1>
          <p class="hero-desc">
            Chỉ cần GPLX &amp; CCCD, nhận xe trong 30 phút. Giá minh bạch từ 600K/ngày, miễn phí huỷ trước 6h chuyến đi.
          </p>
          <div class="hero-stats">
            <div class="stat-item"><h3>10.000+</h3><p>XE TRÊN NỀN TẢNG</p></div>
            <div class="stat-divider"></div>
            <div class="stat-item"><h3>63</h3><p>TỈNH THÀNH TOÀN QUỐC</p></div>
            <div class="stat-divider"></div>
            <div class="stat-item"><h3>4.8 <i class="fa-solid fa-star"></i></h3><p>ĐÁNH GIÁ TRUNG BÌNH</p></div>
          </div>
        </div>
        <div class="hero-right">
          <div class="car-preview-card">
            <div class="car-preview-img">
              <span class="preview-badge"><i class="fa-solid fa-circle"></i> SUV điện hiện đại 2026</span>
              <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="VinFast VF8">
              <div class="car-preview-overlay">
                <div class="car-info">
                  <h4>VinFast VF8 Plus</h4>
                  <p>Pin đầy 100% • Tự động</p>
                </div>
                <div class="car-price">
                  <span class="price-val">1.100.000đ</span>
                  <span class="price-unit">/ngày</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Tại sao chọn AZU Car ? -->
      <section class="section-why">
        <h2 class="section-title">Tại sao chọn AZU Car ?</h2>
        <p class="section-desc">Chúng tôi mang lại trải nghiệm thuê xe tự lái trọn vẹn, an tâm và tối ưu nhất cho mỗi chuyến hành trình của bạn.</p>
        <div class="why-grid">
          <div class="why-card">
            <div class="why-icon"><i class="fa-solid fa-shield-halved"></i></div>
            <h3>An toàn &amp; Bảo hiểm</h3>
            <p>Mọi chuyến đi đều được bảo vệ bởi gói bảo hiểm chuyến đi vững chắc từ MIC &amp; VNI toàn diện.</p>
          </div>
          <div class="why-card">
            <div class="why-icon"><i class="fa-regular fa-clock"></i></div>
            <h3>Giao xe tận nơi 24/7</h3>
            <p>Nhận xe ngay tại sân bay, khách sạn hoặc tại nhà riêng bất kể khung giờ nào trong ngày.</p>
          </div>
          <div class="why-card">
            <div class="why-icon"><i class="fa-solid fa-tag"></i></div>
            <h3>Giá tốt, minh bạch</h3>
            <p>Thông tin chi phí rõ ràng, không phí ẩn. Cam kết hoàn tiền nếu khách hàng không hài lòng.</p>
          </div>
          <div class="why-card">
            <div class="why-icon"><i class="fa-solid fa-headset"></i></div>
            <h3>Hỗ trợ 24/7</h3>
            <p>Đội ngũ chăm sóc khách hàng luôn đồng hành cùng bạn trên mọi nẻo đường Việt Nam.</p>
          </div>
        </div>
      </section>

      <!-- Xe phổ biến tại TP. Đà Nẵng -->
      <section class="section-cars">
        <h2 class="section-title">Xe phổ biến tại ${state.searchCity}</h2>
        <p class="section-desc">Khám phá các mẫu xe chất lượng hàng đầu được nhiều người thuê nhất.</p>

        <div class="car-filter-tabs">
          ${[
            { k: "all", l: "Tất cả" },
            { k: "4-seats", l: "4 chỗ" },
            { k: "7-seats", l: "7 chỗ" },
            { k: "suv", l: "SUV" },
            { k: "electric", l: "Xe điện" }
          ].map(t => `<button type="button" class="filter-tab ${state.homeTab === t.k ? "active" : ""}" data-home-tab="${t.k}">${t.l}</button>`).join("")}
        </div>

        <div class="cars-grid">
          ${visibleCars.map(c => `
            <div class="car-item-card">
              <div class="car-img-box">
                <span class="car-badge-top">${c.badge}</span>
                <span class="car-badge-rate"><i class="fa-solid fa-star"></i> ${c.rate}</span>
                <img src="${c.img}" alt="${c.name}">
              </div>
              <div class="car-info-box">
                <div class="car-name-row">
                  <h3>${c.name}</h3>
                  <span class="car-trans">${c.trans}</span>
                </div>
                <p class="car-loc"><i class="fa-solid fa-location-dot"></i> ${c.loc}</p>
                <div class="car-bottom-row">
                  <div class="car-price-box">
                    <span class="lbl">ĐƠN GIÁ</span>
                    <div class="val">${c.price}<span> / ngày</span></div>
                  </div>
                  <a href="#/find?vehicleId=${c.id}" class="btn-detail">Xem chi tiết</a>
                </div>
              </div>
            </div>
          `).join("")}
        </div>

        <div class="view-all-container">
          <a href="#/find" class="btn-view-all" style="text-decoration: none; display: inline-flex; align-items: center; gap: 8px;"><span>Xem thêm xe</span> <i class="fa-solid fa-arrow-right"></i></a>
        </div>
      </section>

      <!-- Chỉ 3 bước để có xe -->
      <section class="section-steps-box">
        <h2>Chỉ 3 bước để có xe</h2>
        <p>Hệ thống quy trình đơn giản, nhanh chóng giúp bạn bắt đầu chuyến đi ngay lập tức.</p>
        <div class="steps-grid">
          <div class="step-card">
            <div class="step-num">01</div>
            <div class="step-icon"><i class="fa-solid fa-magnifying-glass"></i></div>
            <h4>Bước 1: Tìm &amp; đặt xe</h4>
            <p>Tìm chiếc xe bạn ưng ý nhất trên website hoặc ứng dụng, kiểm tra thông tin chi tiết và chọn đặt nhanh.</p>
          </div>
          <div class="step-card">
            <div class="step-num">02</div>
            <div class="step-icon"><i class="fa-solid fa-car-side"></i></div>
            <h4>Bước 2: Nhận xe</h4>
            <p>Bàn giao giấy tờ cần thiết, nhận xe tận nơi hoặc đến trực tiếp bãi đỗ của chủ xe đã hẹn trước.</p>
          </div>
          <div class="step-card">
            <div class="step-num">03</div>
            <div class="step-icon"><i class="fa-solid fa-thumbs-up"></i></div>
            <h4>Bước 3: Trả xe &amp; đánh giá</h4>
            <p>Hoàn trả xe đúng hạn và tình trạng ban đầu, gửi đánh giá 5 sao cho chủ xe nhiệt tình và uy tín.</p>
          </div>
        </div>
      </section>

      <!-- Khách hàng nói gì về AZU Car? -->
      <section class="section-testimonials">
        <h2 class="section-title">Khách hàng nói gì về AZU Car?</h2>
        <p class="section-desc">Đã có hàng vạn chuyến đi an toàn cùng những phản hồi chân thực từ cộng đồng người dùng.</p>
        <div class="testimonials-grid">
          <div class="testimonial-card">
            <i class="fa-solid fa-quote-left quote-icon"></i>
            <p>"Thuê chiếc VinFast VF8 ở đây siêu tiện lợi, xe còn mới nguyên và sạc đầy pin. Chủ xe rất chu đáo hướng dẫn nhiệt tình."</p>
            <div class="user-info">
              <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200" alt="User">
              <div><h4>Nguyễn Minh Tuấn</h4><p>Du khách Hà Nội</p></div>
            </div>
          </div>
          <div class="testimonial-card">
            <i class="fa-solid fa-quote-left quote-icon"></i>
            <p>"Lần đầu tiên trải nghiệm tự lái đi Đà Lạt cùng gia đình. Thủ tục nhận xe nhanh chóng chỉ mất 15 phút là lăn bánh."</p>
            <div class="user-info">
              <img src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=200" alt="User">
              <div><h4>Trần Thị Nụ</h4><p>Nhà thiết kế đồ họa</p></div>
            </div>
          </div>
          <div class="testimonial-card">
            <i class="fa-solid fa-quote-left quote-icon"></i>
            <p>"Giá cả cực kỳ minh bạch và bảo hiểm đầy đủ làm mình rất yên tâm khi di chuyển trên quãng đường dài miền Trung."</p>
            <div class="user-info">
              <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200" alt="User">
              <div><h4>Phạm Hoàng Nam</h4><p>Nhiếp ảnh gia tự do</p></div>
            </div>
          </div>
        </div>
      </section>

      <!-- Bạn có xe nhàn rỗi? -->
      <section class="section-owner-banner">
        <div class="owner-text">
          <h2>Bạn có xe nhàn rỗi? Cho thuê &amp; kiếm thêm thu nhập</h2>
          <p>Gia nhập cộng đồng chủ xe AZU Car để tối ưu hoá chi phí vận hành xe và tạo ra nguồn lợi nhuận thụ động vững chắc mỗi tháng.</p>
          <ul class="owner-list">
            <li><i class="fa-solid fa-check"></i> Thu nhập từ 10 - 15 triệu đồng hàng tháng đơn giản</li>
            <li><i class="fa-solid fa-check"></i> Hệ thống bảo hiểm toàn diện bảo vệ tài sản của bạn</li>
            <li><i class="fa-solid fa-check"></i> Công cụ định giá tự động và hỗ trợ vận hành 24/7</li>
          </ul>
        </div>
        <div class="owner-img">
          <img src="https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&q=80&w=800" alt="Chủ xe AZU Car">
        </div>
      </section>

      <!-- Thuê xe tại các thành phố lớn -->
      <section class="section-cities">
        <h2 class="section-title">Thuê xe tại các thành phố lớn</h2>
        <p class="section-desc">Tìm kiếm những hành trình tuyệt vời tại những địa điểm du lịch hàng đầu Việt Nam.</p>
        <div class="cities-grid">
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>TP. Hồ Chí Minh</h3><p>3.200+ xe đang sẵn sàng</p></div></div>
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>Hà Nội</h3><p>2.400+ xe đang sẵn sàng</p></div></div>
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>Đà Nẵng</h3><p>1.100+ xe đang sẵn sàng</p></div></div>
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>Nha Trang</h3><p>800+ xe đang sẵn sàng</p></div></div>
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>Đà Lạt</h3><p>950+ xe đang sẵn sàng</p></div></div>
          <div class="city-card" style="background-image: url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=600')"><div class="city-overlay"><h3>Phú Quốc</h3><p>600+ xe đang sẵn sàng</p></div></div>
        </div>
      </section>
    </div>
  `;
}

function renderFind(params) {
  setBreadcrumbs([]);
  const selectedId = Number(params.get("vehicleId"));
  const selectedCar = VEHICLES.find(v => v.id === selectedId);

  const list = VEHICLES.filter(v => {
    if (state.findType !== "all" && v.type !== state.findType) return false;
    if (state.findBrand !== "all" && v.brand !== state.findBrand) return false;
    if (v.price > state.findMaxPrice) return false;
    if (state.findInstantOnly && !v.instant) return false;
    return true;
  });

  const activeChips = [];
  if (state.findType !== "all") activeChips.push({ k: "type", label: `Loại: ${state.findType.toUpperCase()}` });
  if (state.findBrand !== "all") activeChips.push({ k: "brand", label: `Hãng: ${state.findBrand}` });
  if (state.findMaxPrice < 1200000) activeChips.push({ k: "price", label: `Giá <= ${fmtMoney(state.findMaxPrice)}` });
  if (state.findInstantOnly) activeChips.push({ k: "instant", label: "Đặt nhanh" });

  return `
    ${renderAirbnbSearchBar()}
    <div class="find-container">
      <div class="airbnb-filter-bar" aria-label="Bộ lọc tìm kiếm nhanh">
        <div class="filter-pills-group">
          ${[
            { k: "all", l: "Tất cả xe" },
            { k: "suv", l: "SUV (4–5 chỗ)" },
            { k: "sedan", l: "Sedan" },
            { k: "mpv", l: "MPV (7 chỗ)" },
            { k: "electric", l: "Xe điện" }
          ].map(t => `
            <button type="button" class="filter-pill-btn ${state.findType === t.k ? "active" : ""}" data-filter-type="${t.k}">${t.l}</button>
          `).join("")}
        </div>

        <div class="filter-pills-group">
          <select id="findBrandSelect" class="filter-select-pill" aria-label="Hãng xe">
            ${["all", "VinFast", "Hyundai", "Mazda", "Toyota", "Honda"].map(b => `
              <option value="${b}" ${state.findBrand === b ? "selected" : ""}>${b === "all" ? "Tất cả hãng" : b}</option>
            `).join("")}
          </select>

          <select id="findPriceSelect" class="filter-select-pill" aria-label="Mức giá tối đa">
            <option value="1200000" ${state.findMaxPrice >= 1200000 ? "selected" : ""}>Mọi mức giá</option>
            <option value="1000000" ${state.findMaxPrice === 1000000 ? "selected" : ""}>Dưới 1.000.000đ</option>
            <option value="850000" ${state.findMaxPrice === 850000 ? "selected" : ""}>Dưới 850.000đ</option>
          </select>

          <button type="button" class="filter-pill-btn ${state.findInstantOnly ? "active" : ""}" id="toggleInstantPill">
            <i class="fa-solid fa-bolt" style="margin-right:4px;"></i>Đặt nhanh
          </button>

          ${activeChips.length ? `<button type="button" class="flat-field-action" id="resetFiltersBtn" style="font-size:13px;">Xóa lọc</button>` : ""}
        </div>
      </div>

      ${selectedCar ? `
        <div class="selected-vehicle-banner">
          <div>
            <strong><i class="fa-solid fa-circle-check" style="color:var(--primary);"></i> Xe bạn đã chọn: ${selectedCar.name}</strong>
            <div style="font-size:13px;color:var(--muted);">${selectedCar.area} • ${fmtMoney(selectedCar.price)}/ngày</div>
          </div>
          <div style="display:flex;gap:8px;">
            <a href="#/checkout?vehicleId=${selectedCar.id}" class="btn-primary">Đặt xe này</a>
            <a href="#/find" class="btn-outline">Bỏ chọn</a>
          </div>
        </div>
      ` : ""}

      <div class="section-header" style="margin-bottom:14px;">
        <div>
          <h2 style="font-size:20px;">Xe tự lái tại ${state.searchCity} (${list.length} xe)</h2>
          <p style="font-size:13px;color:var(--muted);margin-top:2px;">Lịch đã chọn: ${state.pickTimeStart}, ${state.pickStartDay}/12 – ${state.pickTimeEnd}, ${state.pickEndDay}/12 (${Math.max(1, state.pickEndDay - state.pickStartDay)} ngày)</p>
        </div>
      </div>

      ${activeChips.length ? `
        <div class="active-chips">
          ${activeChips.map(c => `<span class="active-chip">${c.label} <button type="button" data-clear-chip="${c.k}">×</button></span>`).join("")}
        </div>
      ` : ""}

      <div class="cars-grid">
        ${list.length ? list.map(v => `
          <article class="car-card" data-open-car-popup="${v.id}" style="cursor:pointer;${v.id === selectedId ? "border-color:var(--primary);box-shadow:0 0 0 2px var(--primary-soft);" : ""}">
            <div class="car-thumb">
              ${v.instant ? `<span class="car-badge">ĐẶT NHANH</span>` : ""}
              <span class="car-rate"><i class="fa-solid fa-star" style="color:#f59e0b;"></i> ${v.rate}</span>
              <i class="fa-solid fa-car-side"></i>
            </div>
            <div class="car-body">
              <div class="car-title">${v.name}</div>
              <div class="car-meta">${v.typeLabel} • ${v.seats} chỗ • ${v.trans}</div>
              <div class="car-meta"><i class="fa-solid fa-location-dot"></i> ${v.area}</div>
              <div class="car-footer">
                <div class="car-price"><strong>${fmtMoney(v.price)}</strong> <span>/ ngày</span></div>
                <button type="button" class="btn-primary" data-open-car-popup="${v.id}" style="height:34px;font-size:12px;">Đặt xe</button>
              </div>
            </div>
          </article>
        `).join("") : `<div class="panel-box" style="grid-column:1/-1;text-align:center;">Không có xe khớp bộ lọc hiện tại.</div>`}
      </div>
    </div>
    ${state.findPopupCarId ? renderFindPopupModal(state.findPopupCarId) : ""}
  `;
}

function renderFindPopupModal(carId) {
  const car = VEHICLES.find(v => v.id === carId) || VEHICLES[0];
  const days = Math.max(1, state.pickEndDay - state.pickStartDay);
  const total = car.price * days;
  const deposit = Math.round(total * 0.25);

  return `
    <div style="position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;" id="findPopupOverlay">
      <div style="background:#ffffff;border-radius:16px;max-width:860px;width:100%;max-height:90vh;overflow-y:auto;padding:24px 28px;position:relative;box-shadow:0 20px 50px rgba(15,23,42,0.22);" data-stop-close="true">
        <button type="button" id="closeFindPopupBtn" style="position:absolute;top:16px;right:16px;width:36px;height:36px;border-radius:50%;border:1px solid #e2e8f0;background:#ffffff;cursor:pointer;font-size:16px;"><i class="fa-solid fa-xmark"></i></button>

        <div class="car-popup-header" style="margin-bottom:14px;">
          <h2 style="font-size:22px;font-weight:800;color:#0f172a;margin-bottom:6px;">${car.name}</h2>
          <div style="display:flex;gap:14px;font-size:13.5px;color:#475569;flex-wrap:wrap;">
            <span><i class="fa-solid fa-star" style="color:#f59e0b;"></i> <strong>${car.rate}</strong> (18 đánh giá)</span>
            <span><i class="fa-solid fa-location-dot" style="color:#00a550;"></i> ${car.area}</span>
            <span>${car.seats} chỗ • ${car.trans}</span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:22px;align-items:start;">
          <div>
            <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="${car.name}" style="width:100%;height:240px;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0;margin-bottom:16px;">
            <h4 style="font-size:15px;font-weight:700;margin-bottom:8px;">Đặc điểm &amp; Tiện nghi</h4>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;color:#334155;margin-bottom:14px;">
              <div><i class="fa-solid fa-users" style="width:18px;color:#64748b;"></i> ${car.seats} chỗ</div>
              <div><i class="fa-solid fa-gears" style="width:18px;color:#64748b;"></i> ${car.trans}</div>
              <div><i class="fa-solid fa-shield-halved" style="width:18px;color:#64748b;"></i> Bảo hiểm chuyến đi</div>
              <div><i class="fa-solid fa-snowflake" style="width:18px;color:#64748b;"></i> Điều hòa tự động</div>
            </div>
            <p style="font-size:13.5px;color:#475569;line-height:1.6;">Xe đời mới bảo dưỡng định kỳ tại hãng, nội thất sạch sẽ, hỗ trợ giao nhận linh hoạt tại ${car.area}.</p>
          </div>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:18px;">
            <div style="font-size:20px;font-weight:800;color:#008641;margin-bottom:12px;">${fmtMoney(car.price)} <span style="font-size:13px;font-weight:500;color:#64748b;">/ ngày</span></div>
            <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:13px;">
              <div style="color:#64748b;font-size:11.5px;font-weight:700;">THỜI GIAN THUÊ</div>
              <div style="font-weight:700;color:#0f172a;margin-top:2px;">${state.pickTimeStart}, ${state.pickStartDay}/12 – ${state.pickTimeEnd}, ${state.pickEndDay}/12 (${days} ngày)</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;font-size:13.5px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #e2e8f0;">
              <div style="display:flex;justify-content:space-between;"><span>Đơn giá thuê (${days} ngày)</span><strong>${fmtMoney(total)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Đặt cọc giữ xe (25%)</span><strong style="color:#008641;">${fmtMoney(deposit)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Thanh toán khi trả xe (75%)</span><span>${fmtMoney(total - deposit)}</span></div>
            </div>
            <a href="#/checkout?vehicleId=${car.id}" id="proceedToCheckoutBtn" class="btn-primary" style="width:100%;height:44px;justify-content:center;font-size:14.5px;">Chọn thuê &amp; Thanh toán cọc</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderAccountPage() {
  setBreadcrumbs([]);
  const pt = state.profileTab;
  const titles = {
    info: "Thông tin cá nhân",
    license: "Giấy phép lái xe",
    cards: "Thẻ thanh toán",
    security: "Đăng nhập và bảo mật"
  };

  const infoPanel = `
    <div class="flat-section-wrap">
      <h1 class="flat-section-title">Thông tin cá nhân</h1>
      <div class="flat-field-list">
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Họ và tên</div>
            <div class="flat-field-value">Phạm Quốc Dũng</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Tên đăng nhập</div>
            <div class="flat-field-value">owner1</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Địa chỉ email</div>
            <div class="flat-field-value">d***m@azucar.vn</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Số điện thoại</div>
            <div class="flat-field-value">0900 000 004 • Đã xác thực cho giao dịch nhận xe và liên hệ chủ xe.</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Ngày sinh</div>
            <div class="flat-field-value">12/05/1996</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
      </div>
    </div>
  `;

  const licensePanel = `
    <div class="flat-section-wrap">
      <h1 class="flat-section-title">Giấy phép lái xe</h1>
      <div class="flat-field-list">
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Số GPLX</div>
            <div class="flat-field-value">430198001234 • Hạng B2 (Đã xác thực)</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Họ và tên trên GPLX</div>
            <div class="flat-field-value">Phạm Quốc Dũng</div>
          </div>
          <button type="button" class="flat-field-action">Chỉnh sửa</button>
        </div>
        <div class="flat-field-row" style="display:block;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div class="flat-field-label" style="margin-bottom:0;">Ảnh mặt trước GPLX</div>
            <button type="button" class="flat-field-action">Cập nhật ảnh</button>
          </div>
          <label class="license-upload" style="max-width:360px;min-height:190px;display:flex;align-items:center;justify-content:center;border:1.5px dashed #cbd5e1;background:#f8fafc;cursor:pointer;">
            <span class="upload-prompt">
              <i class="fa-solid fa-cloud-arrow-up"></i>
              <span>Nhấn để tải ảnh GPLX</span>
              <small>JPG, PNG hoặc WEBP</small>
            </span>
          </label>
        </div>
      </div>
    </div>
  `;

  const cardsPanel = `
    <div class="flat-section-wrap">
      <h1 class="flat-section-title">Thẻ thanh toán</h1>
      <p style="font-size:14px;color:#717171;margin-bottom:16px;">Quản lý thẻ nội địa &amp; quốc tế dùng để đặt cọc 25%.</p>
      <div class="soft-card-box">
        ${state.cardsEmptyVariant ? `
          <div class="payment-card-empty" style="padding:20px 0 12px;">
            <div class="payment-empty-illustration" aria-hidden="true">
              <img src="payment-card-empty.png" alt="Chưa có thẻ nào" class="payment-empty-img" style="max-width: 180px; height: auto;">
            </div>
            <p class="payment-empty-text" style="margin-top:10px;color:#717171;">Bạn chưa có thẻ nào</p>
          </div>
        ` : `
        <div class="payment-card-list">
          <div class="payment-card-item ${state.selectedCardId === 1 ? "is-default" : ""}" data-select-card="1">
            <div class="payment-card-top">
              <div class="payment-card-brand-wrap">
                <i class="fa-brands fa-cc-visa payment-card-brand-icon"></i>
                <span class="payment-card-bank-name">Vietcombank</span>
              </div>
              ${state.selectedCardId === 1 ? `<span class="payment-card-default-badge" style="font-size:11px;font-weight:700;color:#b88a32;">Mặc định</span>` : ""}
            </div>
            <div class="payment-card-number">•••• •••• •••• 4829</div>
            <div class="payment-card-bottom">
              <div>
                <div class="payment-card-holder-name">PHAM QUOC DUNG</div>
                <div class="payment-card-expiry">Hết hạn 08/2028</div>
              </div>
              <div class="payment-card-actions">
                <button type="button" class="flat-field-action" style="font-size:12px;">Gỡ thẻ</button>
              </div>
            </div>
          </div>

          <div class="payment-card-item ${state.selectedCardId === 2 ? "is-default" : ""}" data-select-card="2">
            <div class="payment-card-top">
              <div class="payment-card-brand-wrap">
                <i class="fa-brands fa-cc-mastercard payment-card-brand-icon"></i>
                <span class="payment-card-bank-name">Techcombank</span>
              </div>
              ${state.selectedCardId === 2 ? `<span class="payment-card-default-badge" style="font-size:11px;font-weight:700;color:#b88a32;">Mặc định</span>` : ""}
            </div>
            <div class="payment-card-number">•••• •••• •••• 1094</div>
            <div class="payment-card-bottom">
              <div>
                <div class="payment-card-holder-name">PHAM QUOC DUNG</div>
                <div class="payment-card-expiry">Hết hạn 11/2027</div>
              </div>
              <div class="payment-card-actions">
                <button type="button" class="flat-field-action" style="font-size:12px;color:var(--danger);">Xóa</button>
              </div>
            </div>
          </div>
        </div>
        `}
        <div style="display:flex;justify-content:flex-end;margin-top:20px;">
          <button class="btn-add-card" type="button" style="border-radius:8px;">
            <span>Thêm thẻ</span>
            <i class="fa-solid fa-plus" style="font-size:12px;"></i>
          </button>
        </div>
      </div>
    </div>
  `;

  const securityPanel = `
    <div class="flat-section-wrap">
      <h1 class="flat-section-title">Đăng nhập và bảo mật</h1>
      <p style="font-size:14px;color:#717171;margin-bottom:16px;">Để bảo mật tài khoản, vui lòng sử dụng mật khẩu mạnh và không chia sẻ cho bất kỳ ai.</p>
      <form class="flat-field-list" autocomplete="off">
        <div class="flat-field-row" style="display:block;">
          <label for="current-password-input" class="flat-field-label" style="display:block;margin-bottom:8px;">Mật khẩu hiện tại</label>
          <div class="soft-input-wrap">
            <input id="current-password-input" class="soft-input" type="password" placeholder="Nhập mật khẩu hiện tại" required>
            <button type="button" class="soft-eye-btn" aria-label="Hiện/ẩn mật khẩu" tabindex="-1"><i class="fa-regular fa-eye"></i></button>
          </div>
        </div>
        <div class="flat-field-row" style="display:block;">
          <label for="new-password-input" class="flat-field-label" style="display:block;margin-bottom:8px;">Mật khẩu mới</label>
          <div class="soft-input-wrap">
            <input id="new-password-input" class="soft-input" type="password" placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)" minlength="6" required>
            <button type="button" class="soft-eye-btn" aria-label="Hiện/ẩn mật khẩu" tabindex="-1"><i class="fa-regular fa-eye"></i></button>
          </div>
          <div class="soft-rules">
            <span>• Tối thiểu 6 ký tự</span>
            <span>• Không trùng mật khẩu hiện tại</span>
          </div>
        </div>
        <div class="flat-field-row" style="display:block;">
          <label for="confirm-password-input" class="flat-field-label" style="display:block;margin-bottom:8px;">Xác nhận mật khẩu mới</label>
          <div class="soft-input-wrap">
            <input id="confirm-password-input" class="soft-input" type="password" placeholder="Nhập lại mật khẩu mới" minlength="6" required>
            <button type="button" class="soft-eye-btn" aria-label="Hiện/ẩn mật khẩu" tabindex="-1"><i class="fa-regular fa-eye"></i></button>
          </div>
        </div>
        <div style="padding-top:22px;">
          <button class="soft-btn-primary" type="button">Cập nhật mật khẩu</button>
        </div>
      </form>
    </div>
  `;

  const activeContent = pt === "info" ? infoPanel : pt === "license" ? licensePanel : pt === "cards" ? cardsPanel : securityPanel;

  return `
    <main class="account-flat-shell">
      <aside class="account-flat-sidebar" aria-label="Cài đặt tài khoản">
        <div style="padding:0 18px 18px;margin-bottom:14px;border-bottom:1px solid #ebebeb;">
          <strong style="font-size:22px;color:#222222;">Cài đặt tài khoản</strong>
        </div>
        <nav class="account-flat-nav">
          <button type="button" class="account-flat-link ${pt === "info" ? "active" : ""}" data-profile-tab="info"><i class="fa-regular fa-user"></i><span>Thông tin cá nhân</span></button>
          <button type="button" class="account-flat-link ${pt === "license" ? "active" : ""}" data-profile-tab="license"><i class="fa-regular fa-id-card"></i><span>Giấy phép lái xe</span></button>
          <button type="button" class="account-flat-link ${pt === "cards" ? "active" : ""}" data-profile-tab="cards"><i class="fa-regular fa-credit-card"></i><span>Thẻ thanh toán</span></button>
          <button type="button" class="account-flat-link ${pt === "security" ? "active" : ""}" data-profile-tab="security"><i class="fa-solid fa-lock"></i><span>Đăng nhập và bảo mật</span></button>
        </nav>
      </aside>
      <section class="account-flat-main">
        ${activeContent}
      </section>
    </main>
  `;
}

function renderOwnerPage() {
  setBreadcrumbs([]);
  const ot = state.ownerTab;

  const carsContent = `
    <div class="owner-car-list">
      <div class="owner-car-card" data-open-manage="VinFast VF8 Plus • 43A-567.89">
        <div style="display:flex;gap:20px;align-items:center;">
          <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="VinFast VF8 Plus" style="width:140px;height:94px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
          <div>
            <div class="flat-field-label" style="font-size:17px;margin-bottom:6px;">VinFast VF8 Plus <span class="plate-badge">43A-567.89</span></div>
            <div class="flat-field-value" style="font-size:14.5px;"><i class="fa-solid fa-location-dot" style="margin-right:5px;"></i>Phường Liên Chiểu, TP. Đà Nẵng</div>
          </div>
        </div>
        <div style="display:flex;gap:16px;align-items:center;flex-shrink:0;">
          <span style="font-size:13px;font-weight:700;color:var(--primary-dark);background:var(--primary-soft);padding:6px 12px;border-radius:999px;">Đang hoạt động</span>
        </div>
      </div>

      <div class="owner-car-card" data-open-inspect="Hyundai Tucson 2024 • 43A-234.56">
        <div style="display:flex;gap:20px;align-items:center;">
          <img src="https://upload.wikimedia.org/wikipedia/commons/b/ba/Hyundai_Tucson_Plug-in_N-Line_Auto_Zuerich_2021_IMG_0366.jpg" alt="Hyundai Tucson 2024" style="width:140px;height:94px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
          <div>
            <div class="flat-field-label" style="font-size:17px;margin-bottom:6px;">Hyundai Tucson 2024 <span class="plate-badge">43A-234.56</span></div>
            <div class="flat-field-value" style="font-size:14.5px;"><i class="fa-solid fa-location-dot" style="margin-right:5px;"></i>Phường Hải Châu, TP. Đà Nẵng</div>
          </div>
        </div>
        <div style="display:flex;gap:16px;align-items:center;flex-shrink:0;">
          <span style="font-size:13px;font-weight:700;color:#b88a32;background:#fff8e9;padding:6px 12px;border-radius:999px;">Xe chờ duyệt</span>
          <button type="button" class="flat-field-action" style="font-size:14.5px;">Xem hồ sơ</button>
        </div>
      </div>
    </div>
  `;

  const ownerTrips = [
    {
      id: 1031, status: "pending", statusLabel: "Chờ duyệt", badgeStyle: "color:#b88a32;background:#fff8e9;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", renter: "Nguyễn Văn An",
      dates: "27/12/2026 – 29/12/2026", loc: "Phường Liên Chiểu, TP. Đà Nẵng", total: "2.200.000đ"
    },
    {
      id: 1025, status: "accepted", statusLabel: "Đã duyệt (Chờ giao xe)", badgeStyle: "color:#008641;background:#e8f8ef;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", renter: "Võ Văn Phúc",
      dates: "25/12/2026 – 27/12/2026", loc: "Phường Liên Chiểu, TP. Đà Nẵng", total: "2.200.000đ"
    },
    {
      id: 1024, status: "ongoing", statusLabel: "Đang thuê", badgeStyle: "color:#1d4ed8;background:#eff6ff;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", renter: "Lê Minh Cường",
      dates: "24/12/2026 – 26/12/2026", loc: "Phường Liên Chiểu, TP. Đà Nẵng", total: "2.320.000đ"
    },
    {
      id: 1018, status: "completed", statusLabel: "Hoàn tất", badgeStyle: "color:var(--primary-dark);background:var(--primary-soft);",
      car: "VinFast VF8 Plus", plate: "43A-567.89", renter: "Trần Thị Bình",
      dates: "10/12/2026 – 12/12/2026", loc: "Phường Liên Chiểu, TP. Đà Nẵng", total: "2.200.000đ", reviewed: false
    },
    {
      id: 1012, status: "completed", statusLabel: "Hoàn tất", badgeStyle: "color:var(--primary-dark);background:var(--primary-soft);",
      car: "VinFast VF8 Plus", plate: "43A-567.89", renter: "Hoàng Thị Em",
      dates: "01/12/2026 – 03/12/2026", loc: "Phường Liên Chiểu, TP. Đà Nẵng", total: "2.200.000đ", reviewed: true, reviewRating: "5.0"
    },
    {
      id: 1015, status: "rejected", statusLabel: "Đã từ chối", badgeStyle: "color:var(--danger);background:var(--danger-soft);",
      car: "Hyundai Tucson 2024", plate: "43A-234.56", renter: "Đỗ Thị Mai",
      dates: "05/12/2026 – 06/12/2026", loc: "Phường Hải Châu, TP. Đà Nẵng", total: "950.000đ",
      rejectNote: "Lý do: Xe bảo dưỡng đột xuất"
    }
  ];
  const filteredOwnerTrips = ownerTrips.filter(t => state.ownerTripFilter === "all" || t.status === state.ownerTripFilter);

  const btnPrimarySm = `height:32px;padding:0 14px;font-size:12.5px;`;
  const btnSlateSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#1c2635;border:none;border-radius:8px;color:#ffffff;cursor:pointer;`;
  const btnOutlineDarkSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#ffffff;border:1px solid #1c2635;border-radius:8px;color:#1c2635;cursor:pointer;`;
  const btnOutlineNeutralSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:700;background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;color:#b45309;cursor:pointer;`;
  const btnDangerOutlineSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#ffffff;border:1px solid #fecaca;border-radius:8px;color:var(--danger);cursor:pointer;`;

  const tripsContent = `
    <div class="tabs-row" style="margin-bottom:16px;">
      <button type="button" class="tab-btn ${state.ownerTripFilter === "all" ? "active" : ""}" data-owner-trip-filter="all">Tất cả (6)</button>
      <button type="button" class="tab-btn ${state.ownerTripFilter === "pending" ? "active" : ""}" data-owner-trip-filter="pending">Chờ duyệt (1)</button>
      <button type="button" class="tab-btn ${state.ownerTripFilter === "accepted" ? "active" : ""}" data-owner-trip-filter="accepted">Đã duyệt (1)</button>
      <button type="button" class="tab-btn ${state.ownerTripFilter === "ongoing" ? "active" : ""}" data-owner-trip-filter="ongoing">Đang thuê (1)</button>
      <button type="button" class="tab-btn ${state.ownerTripFilter === "completed" ? "active" : ""}" data-owner-trip-filter="completed">Hoàn tất (2)</button>
      <button type="button" class="tab-btn ${state.ownerTripFilter === "rejected" ? "active" : ""}" data-owner-trip-filter="rejected">Đã từ chối (1)</button>
    </div>

    <div class="owner-car-list">
      ${filteredOwnerTrips.map(t => `
        <div class="owner-car-card" data-open-booking="${t.id}">
          <div style="display:flex;gap:18px;align-items:center;">
            <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="${t.car}" style="width:130px;height:88px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div class="flat-field-label" style="font-size:16px;margin-bottom:2px;">#${t.id} - ${t.car} <span class="plate-badge">${t.plate}</span></div>
              <div class="flat-field-value" style="font-size:13.5px;">Khách thuê: <strong>${t.renter}</strong></div>
              <div class="flat-field-value" style="font-size:13.5px;">Thời gian: ${t.dates}${t.rejectNote ? ` • <span style="color:var(--danger);">${t.rejectNote}</span>` : ""}</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex-shrink:0;">
            <span style="font-size:12px;font-weight:700;${t.badgeStyle}padding:4px 10px;border-radius:999px;">${t.statusLabel}</span>
            <div style="font-size:16px;font-weight:800;color:#222222;">${t.total}</div>
            ${t.status === "pending" ? `
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" class="soft-btn-primary" data-stop-card style="${btnPrimarySm}">Duyệt</button>
                <button type="button" data-stop-card style="${btnDangerOutlineSm}">Từ chối</button>
              </div>
            ` : t.status === "accepted" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                <button type="button" data-stop-card style="${btnSlateSm}">Bàn giao xe</button>
                <button type="button" class="flat-field-action" data-stop-card style="font-size:13px;color:var(--danger);">Hủy</button>
              </div>
            ` : t.status === "ongoing" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                <button type="button" data-stop-card style="${btnOutlineDarkSm}">Nghiệm thu trả xe</button>
              </div>
            ` : t.status === "completed" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                ${t.reviewed
                  ? `<span style="font-size:13px;font-weight:600;color:var(--primary-dark);"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá</span>`
                  : `<button type="button" data-stop-card style="${btnOutlineNeutralSm}">Đánh giá</button>`}
                <button type="button" class="flat-field-action" data-stop-card style="font-size:13px;color:var(--danger);">Khiếu nại</button>
              </div>
            ` : ""}
          </div>
        </div>
      `).join("")}
    </div>
  `;

  const ed = state.isEditingListing;
  const manageContent = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <button type="button" class="flat-field-action" id="backToCarsBtn"><i class="fa-solid fa-arrow-left"></i> Quay lại Danh sách xe</button>
      <button type="button" class="${ed ? "soft-btn-primary" : "btn-add-card"}" id="toggleEditListingBtn" style="border-radius:8px;${ed ? "height:38px;padding:0 16px;font-size:13px;" : ""}">
        ${ed ? '<i class="fa-solid fa-check"></i> Xong chỉnh sửa' : '<i class="fa-solid fa-pen" style="font-size:12px;"></i> Chỉnh sửa bài đăng'}
      </button>
    </div>

    ${ed ? `
      <div style="background:#fff8e9;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#92400e;">
        <strong>Chế độ chỉnh sửa bài đăng đang BẬT:</strong> Bạn có thể chỉnh trực tiếp <strong>Đơn giá, Mô tả, Phụ phí, Thế chấp, Điều khoản, Vị trí</strong> (thông số đăng kiểm cố định).
      </div>
    ` : ""}

    <div class="soft-card-box" style="margin-bottom:18px;padding:32px;">
      <!-- Ảnh xe (từ Find.cshtml) -->
      <div class="car-gallery-grid" style="margin-bottom:24px;">
        <div class="gallery-main-img">
          <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="VinFast VF8 Plus">
        </div>
        <div class="gallery-thumb-stack">
          <div class="gallery-thumb">
            <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="Góc chụp 1">
          </div>
          <div class="gallery-thumb">
            <img src="https://upload.wikimedia.org/wikipedia/commons/b/ba/Hyundai_Tucson_Plug-in_N-Line_Auto_Zuerich_2021_IMG_0366.jpg" alt="Góc chụp 2">
          </div>
          <div class="gallery-thumb has-view-more">
            <img src="https://upload.wikimedia.org/wikipedia/commons/3/38/Mitsubishi_Xpander_Sport_%28depan%29%2C_Palangkaraya.jpg" alt="Góc chụp 3">
            <button type="button" class="btn-gallery-more"><i class="fa-regular fa-images"></i> Xem tất cả ảnh</button>
          </div>
        </div>
      </div>

      <div class="car-popup-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;">
        <div>
          <h1 class="car-popup-title">VINFAST VF8 PLUS 2026</h1>
          <p class="car-popup-meta">
            <i class="fa-solid fa-star star-gold"></i> <span>4.9</span> • <span>12 chuyến</span> • <span>TP. Đà Nẵng</span>
          </p>
          <div class="car-badges-row">
            <span class="badge-pill badge-safe">Miễn thế chấp</span>
            <span class="badge-pill badge-delivery">Giao xe tận nơi</span>
          </div>
        </div>
        <div style="text-align:right;">
          ${ed ? `
            <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:4px;">Đơn giá thuê / ngày (đ)</label>
            <input type="number" class="soft-input" value="1100000" step="50000" style="width:180px;height:38px;padding-right:12px;font-weight:700;">
          ` : `
            <div style="font-size:24px;font-weight:800;color:var(--primary-dark);">1.100.000đ <span style="font-size:13px;font-weight:500;color:#64748b;">/ ngày</span></div>
          `}
        </div>
      </div>

      <!-- Đặc điểm (cố định theo đăng kiểm) -->
      <div class="car-popup-section">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h2 class="section-subheading" style="margin-bottom:0;">Đặc điểm</h2>
          ${ed ? `<small style="color:#94a3b8;">Thông số cố định theo đăng kiểm</small>` : ""}
        </div>
        <div class="car-specs-grid">
          <div class="spec-card">
            <i class="fa-solid fa-bolt-lightning spec-icon"></i>
            <div class="spec-info"><span class="spec-label">Nhiên liệu</span><strong class="spec-value">Điện</strong></div>
          </div>
          <div class="spec-card">
            <i class="fa-solid fa-gauge-high spec-icon"></i>
            <div class="spec-info"><span class="spec-label">Tiêu hao</span><strong class="spec-value">420km</strong></div>
          </div>
          <div class="spec-card">
            <i class="fa-solid fa-users spec-icon"></i>
            <div class="spec-info"><span class="spec-label">Số chỗ</span><strong class="spec-value">5 chỗ</strong></div>
          </div>
          <div class="spec-card">
            <i class="fa-solid fa-gears spec-icon"></i>
            <div class="spec-info"><span class="spec-label">Truyền động</span><strong class="spec-value">Số tự động</strong></div>
          </div>
        </div>
      </div>

      <!-- Mô tả -->
      <div class="car-popup-section">
        <h2 class="section-subheading">Mô tả</h2>
        ${ed ? `
          <textarea class="soft-input" rows="4" style="height:auto;padding:12px;width:100%;max-width:100%;">Xe đời mới, sạch sẽ, bảo dưỡng định kỳ chính hãng. Miễn phí sạc tại các trạm sạc đối với xe điện. Trang bị camera lùi và camera hành trình góc rộng sắc nét.</textarea>
        ` : `
          <div class="car-description-content">
            <p>Xe đời mới, sạch sẽ, bảo dưỡng định kỳ chính hãng.</p>
            <p>Miễn phí sạc tại các trạm sạc đối với xe điện hoặc giao nhận xe sạch sẽ đầy nhiên liệu.</p>
            <p>Trang bị camera lùi và camera hành trình góc rộng sắc nét.</p>
          </div>
        `}
      </div>

      <!-- Các tiện nghi khác -->
      <div class="car-popup-section">
        <h2 class="section-subheading">Các tiện nghi khác</h2>
        <div class="car-amenities-grid">
          <div class="amenity-item"><i class="fa-solid fa-map-location-dot"></i> <span>Bản đồ</span></div>
          <div class="amenity-item"><i class="fa-brands fa-bluetooth-b"></i> <span>Bluetooth</span></div>
          <div class="amenity-item"><i class="fa-solid fa-video"></i> <span>Camera hành trình</span></div>
          <div class="amenity-item"><i class="fa-solid fa-camera"></i> <span>Camera lùi</span></div>
          <div class="amenity-item"><i class="fa-solid fa-satellite-dish"></i> <span>Cảm biến va chạm</span></div>
          <div class="amenity-item"><i class="fa-solid fa-location-crosshairs"></i> <span>Định vị GPS</span></div>
          <div class="amenity-item"><i class="fa-solid fa-child"></i> <span>Ghế trẻ em</span></div>
          <div class="amenity-item"><i class="fa-solid fa-usb"></i> <span>Khe cắm USB</span></div>
          <div class="amenity-item"><i class="fa-solid fa-shield-heart"></i> <span>Túi khí an toàn</span></div>
        </div>
      </div>

      <!-- Phụ phí phát sinh -->
      <div class="car-popup-section">
        <h2 class="section-subheading">Phụ phí phát sinh</h2>
        ${ed ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí vượt giới hạn km (đ/km)</label><input type="number" class="soft-input" value="5000" style="padding-right:12px;"></div>
            <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí quá giờ (đ/giờ)</label><input type="number" class="soft-input" value="100000" style="padding-right:12px;"></div>
            <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí vệ sinh (đ)</label><input type="number" class="soft-input" value="100000" style="padding-right:12px;"></div>
            <div><label style="font-size:12px;color:#717171;display:block;margin-bottom:4px;">Phí khử mùi (đ)</label><input type="number" class="soft-input" value="300000" style="padding-right:12px;"></div>
          </div>
        ` : `
          <p class="section-plain-text">Vượt km: 5.000đ/km • Quá giờ: 100.000đ/giờ • Vệ sinh: 100.000đ • Khử mùi: 300.000đ</p>
        `}
      </div>

      <!-- Tài sản thế chấp -->
      <div class="car-popup-section">
        <h2 class="section-subheading">Tài sản thế chấp</h2>
        ${ed ? `
          <select class="soft-input" style="max-width:460px;padding-right:12px;">
            <option selected>Miễn thế chấp (Không yêu cầu tiền mặt hoặc xe máy)</option>
            <option>Yêu cầu thế chấp: Xe máy (kèm cà vẹt gốc) hoặc Tiền mặt</option>
            <option>Yêu cầu thế chấp Tiền mặt ký quỹ</option>
          </select>
        ` : `
          <p class="section-plain-text">Không yêu cầu khách thuê thế chấp Tiền mặt hoặc Xe máy.</p>
        `}
      </div>

      <!-- Điều khoản -->
      <div class="car-popup-section">
        <h2 class="section-subheading">Điều khoản riêng của xe</h2>
        ${ed ? `
          <textarea class="soft-input" rows="3" style="height:auto;padding:12px;width:100%;max-width:100%;">Sử dụng xe đúng mục đích di chuyển an toàn.
Không sử dụng xe vào mục đích phi pháp, vi phạm pháp luật.
Không hút thuốc, nhả kẹo cao su, xả rác bừa bãi trong xe.</textarea>
        ` : `
          <div class="terms-content">
            <ul>
              <li>Sử dụng xe đúng mục đích di chuyển an toàn.</li>
              <li>Không sử dụng xe vào mục đích phi pháp, vi phạm pháp luật.</li>
              <li>Không hút thuốc, nhả kẹo cao su, xả rác bừa bãi trong xe.</li>
            </ul>
          </div>
        `}
      </div>

      <!-- Vị trí xe -->
      <div class="car-popup-section" style="border-bottom:none;margin-bottom:0;padding-bottom:0;">
        <h2 class="section-subheading">Vị trí xe</h2>
        ${ed ? `
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;">
            <select class="soft-input" style="padding-right:12px;"><option selected>TP. Đà Nẵng</option><option>Hà Nội</option></select>
            <select class="soft-input" style="padding-right:12px;"><option selected>Quận Liên Chiểu</option><option>Quận Hải Châu</option></select>
            <input type="text" class="soft-input" value="Phường Liên Chiểu" style="padding-right:12px;">
          </div>
        ` : `
          <p class="location-exact"><i class="fa-solid fa-location-dot"></i> <strong>Phường Liên Chiểu, Quận Liên Chiểu, TP. Đà Nẵng</strong></p>
        `}
      </div>
    </div>

    <!-- Lịch xe & Khóa ngày bận (lịch tháng trực quan) -->
    <div class="soft-card-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
        <h3 style="font-size:16px;font-weight:700;">Lịch xe &amp; Khóa ngày bận</h3>
        <div class="cal-legend" style="margin-bottom:0;">
          <span><i class="cal-legend-dot" style="background:#ffffff;border:1px solid #cbd5e1;"></i>Còn trống</span>
          <span><i class="cal-legend-dot" style="background:#e8f8ef;border:1px solid #86efac;"></i>Đã có khách đặt</span>
          <span><i class="cal-legend-dot" style="background:#fff8e9;border:1px solid #fde68a;"></i>Chủ xe khóa bận</span>
        </div>
      </div>

      <div style="margin-bottom:20px;padding:16px;border:1px solid #ebebeb;border-radius:10px;">
        ${renderTwoMonthCalendar({
          ownerInteractive: true,
          rangeStartIso: state.ownerBlockStart,
          rangeEndIso: state.ownerBlockEnd,
          booked1: [24, 25, 26],
          blocked1: [30, 31],
          booked2: [8, 9, 10],
          blocked2: [1, 2]
        })}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1.2fr auto;gap:12px;align-items:end;margin-bottom:16px;">
        <div>
          <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Từ ngày</label>
          <input type="date" id="ownerBlockStartInput" class="soft-input" value="${state.ownerBlockStart}" style="padding-right:12px;">
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Đến ngày</label>
          <input type="date" id="ownerBlockEndInput" class="soft-input" value="${state.ownerBlockEnd}" style="padding-right:12px;">
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:600;color:#717171;margin-bottom:6px;">Lý do</label>
          <input type="text" class="soft-input" placeholder="VD: Bảo dưỡng định kỳ" style="padding-right:12px;">
        </div>
        <button type="button" class="soft-btn-primary" style="height:44px;">Khóa lịch</button>
      </div>
      <div class="flat-field-list">
        <div class="flat-field-row" style="border-bottom:none;padding-bottom:4px;">
          <div>
            <div class="flat-field-label">30/12/2026 – 02/01/2027</div>
            <div class="flat-field-value">Lý do: Bảo dưỡng định kỳ</div>
          </div>
          <button type="button" class="flat-field-action" style="color:var(--danger);">Mở khóa</button>
        </div>
      </div>
    </div>
  `;

  const inspectContent = `
    <div style="margin-bottom:16px;">
      <button type="button" class="flat-field-action" id="backToCarsBtn"><i class="fa-solid fa-arrow-left"></i> Quay lại Danh sách xe</button>
    </div>

    <div class="soft-card-box" style="margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="font-size:16px;font-weight:700;">Hồ sơ xe — ${state.selectedOwnerCar}</h3>
        <span style="font-size:12px;font-weight:700;color:#b88a32;background:#fff8e9;padding:4px 10px;border-radius:999px;">Đang chờ duyệt</span>
      </div>
      <div class="flat-field-list">
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Thông số cơ bản</div>
            <div class="flat-field-value">Hyundai Tucson 2024 • 5 chỗ • Tự động • Xăng • Biển số 43A-234.56</div>
          </div>
        </div>
        <div class="flat-field-row">
          <div>
            <div class="flat-field-label">Giá thuê đề xuất &amp; Địa điểm</div>
            <div class="flat-field-value">950.000đ/ngày • Phường Hải Châu, TP. Đà Nẵng</div>
          </div>
        </div>
        <div class="flat-field-row" style="border-bottom:none;padding-bottom:4px;">
          <div>
            <div class="flat-field-label">Giấy tờ pháp lý đã nộp</div>
            <div class="flat-field-value">Cà vẹt xe (Đã tải) • Đăng kiểm còn hạn (Đã tải) • Bảo hiểm TNDS (Đã tải)</div>
          </div>
          <button type="button" class="flat-field-action">Cập nhật hồ sơ</button>
        </div>
      </div>
    </div>
  `;

  const revenueContent = `
    <div class="soft-card-box" style="padding:24px;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px;">
        <div style="background:#eff6ff;border-radius:12px;padding:18px;border:1px solid #bfdbfe;">
          <span style="font-size:13px;color:#1e40af;font-weight:600;">Tổng doanh thu (Gross)</span>
          <h2 style="font-size:24px;font-weight:800;color:#1d4ed8;margin:8px 0 0 0;">4.400.000 đ</h2>
        </div>
        <div style="background:#fef2f2;border-radius:12px;padding:18px;border:1px solid #fecaca;">
          <span style="font-size:13px;color:#991b1b;font-weight:600;">Phí nền tảng (5%)</span>
          <h2 style="font-size:24px;font-weight:800;color:#dc2626;margin:8px 0 0 0;">220.000 đ</h2>
        </div>
        <div style="background:#f0fdf4;border-radius:12px;padding:18px;border:1px solid #bbf7d0;">
          <span style="font-size:13px;color:#166534;font-weight:600;">Thu nhập thực nhận (95%)</span>
          <h2 style="font-size:24px;font-weight:800;color:#16a34a;margin:8px 0 0 0;">4.180.000 đ</h2>
        </div>
        <div style="background:#f8fafc;border-radius:12px;padding:18px;border:1px solid #e2e8f0;">
          <span style="font-size:13px;color:#475569;font-weight:600;">Số chuyến hoàn tất</span>
          <h2 style="font-size:24px;font-weight:800;color:#0f172a;margin:8px 0 0 0;">2</h2>
        </div>
      </div>

      <h3 style="font-size:16px;font-weight:700;color:#1e293b;margin-bottom:14px;">Bảng kê các chuyến xe đã hoàn tất</h3>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:13.5px;">
          <thead>
            <tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0;text-align:left;color:#475569;">
              <th style="padding:10px 12px;">Mã đơn</th>
              <th style="padding:10px 12px;">Xe thuê</th>
              <th style="padding:10px 12px;">Khách thuê</th>
              <th style="padding:10px 12px;">Thời gian</th>
              <th style="padding:10px 12px;text-align:right;">Tổng giá thuê</th>
              <th style="padding:10px 12px;text-align:right;">Phí sàn (5%)</th>
              <th style="padding:10px 12px;text-align:right;">Chủ xe nhận</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #e2e8f0;">
              <td style="padding:12px;font-weight:700;">#1018</td>
              <td style="padding:12px;">VinFast VF8 Plus</td>
              <td style="padding:12px;">Trần Thị Bình</td>
              <td style="padding:12px;">10/12 – 12/12/2026</td>
              <td style="padding:12px;text-align:right;">2.200.000 đ</td>
              <td style="padding:12px;text-align:right;color:#dc2626;">-110.000 đ</td>
              <td style="padding:12px;text-align:right;font-weight:700;color:#16a34a;">2.090.000 đ</td>
            </tr>
            <tr>
              <td style="padding:12px;font-weight:700;">#1012</td>
              <td style="padding:12px;">VinFast VF8 Plus</td>
              <td style="padding:12px;">Hoàng Thị Em</td>
              <td style="padding:12px;">01/12 – 03/12/2026</td>
              <td style="padding:12px;text-align:right;">2.200.000 đ</td>
              <td style="padding:12px;text-align:right;color:#dc2626;">-110.000 đ</td>
              <td style="padding:12px;text-align:right;font-weight:700;color:#16a34a;">2.090.000 đ</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  const contractContent = `
    <div class="simple-doc-card" style="margin:0;max-width:100%;width:100%;">
      <div class="doc-section">
        <h2 class="doc-sec-title">Hợp đồng cho thuê</h2>
        <p class="doc-sec-sub">Chọn loại hợp đồng bạn muốn xem</p>
        <div class="doc-btn-row">
          <button class="doc-green-btn" type="button">
            <i class="fa-regular fa-file-lines"></i>
            <span>Hợp đồng cho thuê</span>
          </button>
          <button class="doc-green-btn" type="button">
            <i class="fa-solid fa-car-side"></i>
            <span>Biên bản bàn giao xe</span>
          </button>
        </div>
      </div>
    </div>
  `;

  const guideContent = `
    <div class="guide-card" style="margin:0;max-width:100%;width:100%;">
      <div class="guide-decor" aria-hidden="true">
        <div class="guide-decor-circle"></div>
        <svg class="guide-decor-star star-top" width="13" height="13" viewBox="0 0 24 24" fill="#c49a49">
          <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z"/>
        </svg>
        <svg class="guide-decor-star star-bottom" width="9" height="9" viewBox="0 0 24 24" fill="#c49a49">
          <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z"/>
        </svg>
      </div>

      <div class="guide-list">
        <article class="guide-item">
          <div class="guide-icon-box badge-gold">
            <i class="fa-regular fa-file-lines"></i>
          </div>
          <div class="guide-info">
            <a href="javascript:void(0)" class="guide-link-title">
              Quy trình cho thuê xe <span class="guide-chevron">›</span>
            </a>
            <p class="guide-sub-gold">Cẩm nang cho thuê xe an toàn</p>
          </div>
        </article>

        <div class="guide-divider"></div>

        <article class="guide-item">
          <div class="guide-icon-box badge-red">
            <i class="fa-regular fa-bell"></i>
          </div>
          <div class="guide-info">
            <h2 class="guide-news-heading">Cập nhật thông tin mới</h2>
            <a href="javascript:void(0)" class="guide-news-link">
              <span class="news-bullet">•</span>
              <span class="news-text">Nghị định 336/2025/NĐ-CP (Hiệu lực từ 01/03/2026)</span>
              <span class="guide-chevron">›</span>
            </a>
            <p class="guide-news-desc">Quy định mới khi cho thuê xe tự lái</p>
          </div>
        </article>
      </div>
    </div>
  `;

  const titles = {
    cars: "Danh sách xe",
    manage: "Chi tiết bài đăng",
    inspect: "Hồ sơ xe chờ duyệt",
    trips: "Quản lý chuyến",
    revenue: "Doanh thu",
    contract: "Hợp đồng",
    guide: "Cẩm nang"
  };

  const body = ot === "cars" ? carsContent
    : ot === "manage" ? manageContent
    : ot === "inspect" ? inspectContent
    : ot === "trips" ? tripsContent
    : ot === "revenue" ? revenueContent
    : ot === "contract" ? contractContent
    : guideContent;

  return `
    <main class="account-flat-shell">
      <aside class="account-flat-sidebar" aria-label="Quản lý xe">
        <div style="padding:0 18px 18px;margin-bottom:14px;border-bottom:1px solid #ebebeb;">
          <strong style="font-size:22px;color:#222222;">Quản lý xe</strong>
        </div>
        <nav class="account-flat-nav">
          <button type="button" class="account-flat-link ${ot === "cars" || ot === "manage" || ot === "inspect" ? "active" : ""}" data-owner-tab="cars"><i class="fa-solid fa-car-side"></i><span>Danh sách xe (2)</span></button>
          <button type="button" class="account-flat-link ${ot === "trips" ? "active" : ""}" data-owner-tab="trips"><i class="fa-regular fa-calendar-check"></i><span>Quản lý chuyến (1)</span></button>
          <button type="button" class="account-flat-link ${ot === "revenue" ? "active" : ""}" data-owner-tab="revenue"><i class="fa-solid fa-chart-line"></i><span>Doanh thu</span></button>
          <button type="button" class="account-flat-link ${ot === "contract" ? "active" : ""}" data-owner-tab="contract"><i class="fa-regular fa-file-lines"></i><span>Hợp đồng</span></button>
          <button type="button" class="account-flat-link ${ot === "guide" ? "active" : ""}" data-owner-tab="guide"><i class="fa-regular fa-book-open"></i><span>Cẩm nang</span></button>
          <a href="#/carregistermode" class="account-flat-link"><i class="fa-solid fa-plus"></i><span>Đăng ký xe mới</span></a>
        </nav>
      </aside>
      <section class="account-flat-main">
        <div class="flat-section-wrap is-wide">
          <h1 class="flat-section-title">${titles[ot] || titles.cars}</h1>
          ${body}
        </div>
      </section>
    </main>
  `;
}

function renderWorkspace(path) {
  setBreadcrumbs([]);
  if (path === "/privacy") {
    return `
      <div class="page-wrap">
        <div class="flat-section-wrap is-wide">
          <h1 class="flat-section-title">Chính sách bảo vệ dữ liệu</h1>
          <div class="soft-card-box">
            <p style="font-size:14px;color:#475569;line-height:1.6;">Thông tin cam kết bảo mật dữ liệu người dùng, thông tin CCCD/GPLX và giao dịch thanh toán trên nền tảng AZU Car.</p>
          </div>
        </div>
      </div>
    `;
  }

  const isFav = path === "/trips/favorites";
  const btnPrimarySm = `height:32px;padding:0 14px;font-size:12.5px;`;
  const btnSlateSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#1c2635;border:none;border-radius:8px;color:#ffffff;cursor:pointer;`;
  const btnOutlineNeutralSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:700;background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;color:#b45309;cursor:pointer;`;
  const btnDangerOutlineSm = `height:32px;padding:0 14px;font-size:12.5px;font-weight:600;background:#ffffff;border:1px solid #fecaca;border-radius:8px;color:var(--danger);cursor:pointer;`;

  const renterTrips = [
    {
      id: 1031, status: "pending", statusLabel: "Chờ duyệt", badgeStyle: "color:#b88a32;background:#fff8e9;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", owner: "Phạm Quốc Dũng",
      dates: "27/12/2026 – 29/12/2026", total: "2.200.000đ"
    },
    {
      id: 1025, status: "accepted", statusLabel: "Đã duyệt (Chờ nhận xe)", badgeStyle: "color:#008641;background:#e8f8ef;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", owner: "Phạm Quốc Dũng",
      dates: "25/12/2026 – 27/12/2026", total: "2.200.000đ"
    },
    {
      id: 1024, status: "ongoing", statusLabel: "Đang thuê", badgeStyle: "color:#1d4ed8;background:#eff6ff;",
      car: "VinFast VF8 Plus", plate: "43A-567.89", owner: "Phạm Quốc Dũng",
      dates: "24/12/2026 – 26/12/2026", total: "2.320.000đ"
    },
    {
      id: 1018, status: "completed", statusLabel: "Hoàn tất", badgeStyle: "color:var(--primary-dark);background:var(--primary-soft);",
      car: "VinFast VF8 Plus", plate: "43A-567.89", owner: "Phạm Quốc Dũng",
      dates: "10/12/2026 – 12/12/2026", total: "2.200.000đ", reviewed: false
    },
    {
      id: 1012, status: "completed", statusLabel: "Hoàn tất", badgeStyle: "color:var(--primary-dark);background:var(--primary-soft);",
      car: "VinFast VF8 Plus", plate: "43A-567.89", owner: "Phạm Quốc Dũng",
      dates: "01/12/2026 – 03/12/2026", total: "2.200.000đ", reviewed: true
    },
    {
      id: 1015, status: "rejected", statusLabel: "Đã từ chối", badgeStyle: "color:var(--danger);background:var(--danger-soft);",
      car: "Hyundai Tucson 2024", plate: "43A-234.56", owner: "Phạm Quốc Dũng",
      dates: "05/12/2026 – 06/12/2026", total: "950.000đ", rejectNote: "Lý do: Xe bảo dưỡng đột xuất"
    }
  ];
  const filteredRenterTrips = renterTrips.filter(t => state.renterTripFilter === "all" || t.status === state.renterTripFilter);

  const tripsBody = state.tripsEmptyVariant ? `
    <div class="soft-card-box" style="text-align:center;padding:42px 24px;">
      <h3 style="font-size:18px;font-weight:700;margin-bottom:8px;">Bạn chưa có chuyến đi nào</h3>
      <p style="font-size:14px;color:#717171;margin-bottom:18px;">Hãy lên kế hoạch cho chuyến hành trình sắp tới và trải nghiệm dịch vụ xe tự lái từ AZU Car.</p>
      <a href="#/find" class="soft-btn-primary" style="display:inline-flex;align-items:center;">Khám phá xe ngay</a>
    </div>
  ` : `
    <div class="tabs-row" style="margin-bottom:16px;">
      <button type="button" class="tab-btn ${state.renterTripFilter === "all" ? "active" : ""}" data-renter-trip-filter="all">Tất cả (6)</button>
      <button type="button" class="tab-btn ${state.renterTripFilter === "pending" ? "active" : ""}" data-renter-trip-filter="pending">Chờ duyệt (1)</button>
      <button type="button" class="tab-btn ${state.renterTripFilter === "accepted" ? "active" : ""}" data-renter-trip-filter="accepted">Đã duyệt (1)</button>
      <button type="button" class="tab-btn ${state.renterTripFilter === "ongoing" ? "active" : ""}" data-renter-trip-filter="ongoing">Đang thuê (1)</button>
      <button type="button" class="tab-btn ${state.renterTripFilter === "completed" ? "active" : ""}" data-renter-trip-filter="completed">Hoàn tất (2)</button>
      <button type="button" class="tab-btn ${state.renterTripFilter === "rejected" ? "active" : ""}" data-renter-trip-filter="rejected">Đã từ chối (1)</button>
    </div>

    <div class="owner-car-list">
      ${filteredRenterTrips.map(t => `
        <div class="owner-car-card" data-open-renter-booking="${t.id}">
          <div style="display:flex;gap:18px;align-items:center;">
            <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="${t.car}" style="width:130px;height:88px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div class="flat-field-label" style="font-size:16px;margin-bottom:2px;">#${t.id} - ${t.car} <span class="plate-badge">${t.plate}</span></div>
              <div class="flat-field-value" style="font-size:13.5px;">Chủ xe: <strong>${t.owner}</strong></div>
              <div class="flat-field-value" style="font-size:13.5px;">Thời gian: ${t.dates}${t.rejectNote ? ` • <span style="color:var(--danger);">${t.rejectNote}</span>` : ""}</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex-shrink:0;">
            <span style="font-size:12px;font-weight:700;${t.badgeStyle}padding:4px 10px;border-radius:999px;">${t.statusLabel}</span>
            <div style="font-size:16px;font-weight:800;color:#222222;">${t.total}</div>
            ${t.status === "pending" ? `
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" data-stop-card style="${btnDangerOutlineSm}">Hủy đơn</button>
              </div>
            ` : t.status === "accepted" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                <button type="button" data-stop-card style="${btnSlateSm}">Nhận xe</button>
                <button type="button" class="flat-field-action" data-stop-card style="font-size:13px;color:var(--danger);">Hủy</button>
              </div>
            ` : t.status === "ongoing" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                <button type="button" class="soft-btn-primary" data-stop-card style="${btnPrimarySm}">Trả xe</button>
              </div>
            ` : t.status === "completed" ? `
              <div style="display:flex;gap:12px;align-items:center;">
                ${t.reviewed
                  ? `<span style="font-size:13px;font-weight:600;color:var(--primary-dark);"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá</span>`
                  : `<button type="button" data-stop-card style="${btnOutlineNeutralSm}">Đánh giá</button>`}
                <button type="button" class="flat-field-action" data-stop-card style="font-size:13px;color:var(--danger);">Khiếu nại</button>
              </div>
            ` : ""}
          </div>
        </div>
      `).join("")}
    </div>
  `;

  const favBody = `
    <div class="owner-car-list">
      <div class="owner-car-card" onclick="window.location.hash='#/find?vehicleId=1'">
        <div style="display:flex;gap:20px;align-items:center;">
          <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="VinFast VF8 Plus" style="width:140px;height:94px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
          <div>
            <div class="flat-field-label" style="font-size:17px;margin-bottom:6px;">VinFast VF8 Plus <span class="plate-badge">43A-567.89</span></div>
            <div class="flat-field-value" style="font-size:14px;">Phường Liên Chiểu, TP. Đà Nẵng • 1.100.000đ/ngày</div>
          </div>
        </div>
        <div style="display:flex;gap:14px;align-items:center;flex-shrink:0;">
          <a href="#/find?vehicleId=1" class="soft-btn-primary" data-stop-card style="height:34px;padding:0 14px;font-size:13px;display:inline-flex;align-items:center;">Đặt xe</a>
          <button type="button" class="flat-field-action" data-stop-card style="color:var(--danger);">Bỏ lưu</button>
        </div>
      </div>

      <div class="owner-car-card" onclick="window.location.hash='#/find?vehicleId=2'">
        <div style="display:flex;gap:20px;align-items:center;">
          <img src="https://upload.wikimedia.org/wikipedia/commons/b/ba/Hyundai_Tucson_Plug-in_N-Line_Auto_Zuerich_2021_IMG_0366.jpg" alt="Hyundai Tucson 2024" style="width:140px;height:94px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;flex-shrink:0;">
          <div>
            <div class="flat-field-label" style="font-size:17px;margin-bottom:6px;">Hyundai Tucson 2024 <span class="plate-badge">43A-234.56</span></div>
            <div class="flat-field-value" style="font-size:14px;">Phường Hải Châu, TP. Đà Nẵng • 950.000đ/ngày</div>
          </div>
        </div>
        <div style="display:flex;gap:14px;align-items:center;flex-shrink:0;">
          <a href="#/find?vehicleId=2" class="soft-btn-primary" data-stop-card style="height:34px;padding:0 14px;font-size:13px;display:inline-flex;align-items:center;">Đặt xe</a>
          <button type="button" class="flat-field-action" data-stop-card style="color:var(--danger);">Bỏ lưu</button>
        </div>
      </div>
    </div>
  `;

  return `
    <main class="account-flat-shell">
      <aside class="account-flat-sidebar" aria-label="Lịch sử thuê">
        <div style="padding:0 18px 18px;margin-bottom:14px;border-bottom:1px solid #ebebeb;">
          <strong style="font-size:22px;color:#222222;">Lịch sử thuê</strong>
        </div>
        <nav class="account-flat-nav">
          <a href="#/trips" class="account-flat-link ${!isFav ? "active" : ""}"><i class="fa-solid fa-clock-rotate-left"></i><span>Lịch sử thuê xe (6)</span></a>
          <a href="#/trips/favorites" class="account-flat-link ${isFav ? "active" : ""}"><i class="fa-regular fa-heart"></i><span>Xe đã lưu (2)</span></a>
        </nav>
      </aside>
      <section class="account-flat-main">
        <div class="flat-section-wrap is-wide">
          <h1 class="flat-section-title">${isFav ? "Xe đã lưu" : "Lịch sử thuê xe"}</h1>
          ${isFav ? favBody : tripsBody}
        </div>
      </section>
    </main>
  `;
}

const BOOKING_SCENARIOS = {
  1031: {
    id: 1031, status: "pending", statusLabel: "Chờ duyệt", bg: "#fff8e9", color: "#b88a32", step: 2,
    car: "VinFast VF8 Plus", plate: "43A-567.89", loc: "Phường Liên Chiểu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Nguyễn Văn An • 0900 000 001",
    pickup: "09:00, 27/12/2026", ret: "18:00, 29/12/2026", days: 2,
    pricePerDay: 1100000, insurance: 0, total: 2200000, deposit: 550000, remaining: 1650000,
    pickupNote: "Chưa thực hiện bàn giao nhận xe.", returnNote: "Chưa thực hiện nghiệm thu trả xe."
  },
  1025: {
    id: 1025, status: "accepted", statusLabel: "Đã duyệt (Chờ giao xe)", bg: "#e8f8ef", color: "#008641", step: 2,
    car: "VinFast VF8 Plus", plate: "43A-567.89", loc: "Phường Liên Chiểu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Võ Văn Phúc • 0900 000 006",
    pickup: "09:00, 25/12/2026", ret: "18:00, 27/12/2026", days: 2,
    pricePerDay: 1100000, insurance: 0, total: 2200000, deposit: 550000, remaining: 1650000,
    pickupNote: "Chờ bàn giao xe cho khách.", returnNote: "Chưa thực hiện nghiệm thu trả xe."
  },
  1024: {
    id: 1024, status: "ongoing", statusLabel: "Đang thuê", bg: "#eff6ff", color: "#1d4ed8", step: 3,
    car: "VinFast VF8 Plus", plate: "43A-567.89", loc: "Phường Liên Chiểu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Lê Minh Cường • 0900 000 003",
    pickup: "09:00, 24/12/2026", ret: "18:00, 26/12/2026", days: 2,
    pricePerDay: 1100000, insurance: 120000, total: 2320000, deposit: 580000, remaining: 1740000,
    pickupNote: "Phạm Quốc Dũng & Lê Minh Cường • 09:05, 24/12/2026 • ODO: 14.250 km • Pin: 100%",
    returnNote: "Chưa thực hiện nghiệm thu trả xe."
  },
  1018: {
    id: 1018, status: "completed", statusLabel: "Hoàn tất", bg: "#e8f8ef", color: "#008641", step: 4,
    car: "VinFast VF8 Plus", plate: "43A-567.89", loc: "Phường Liên Chiểu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Trần Thị Bình • 0900 000 002",
    pickup: "09:00, 10/12/2026", ret: "18:00, 12/12/2026", days: 2,
    pricePerDay: 1100000, insurance: 0, total: 2200000, deposit: 550000, remaining: 1650000,
    pickupNote: "Phạm Quốc Dũng & Trần Thị Bình • 09:00, 10/12/2026 • ODO: 14.000 km • Pin: 100%",
    returnNote: "Đã nghiệm thu trả xe lúc 17:45, 12/12/2026 • ODO: 14.250 km • Không phụ phí."
  },
  1012: {
    id: 1012, status: "completed", statusLabel: "Hoàn tất", bg: "#e8f8ef", color: "#008641", step: 4,
    car: "VinFast VF8 Plus", plate: "43A-567.89", loc: "Phường Liên Chiểu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Hoàng Thị Em • 0900 000 005",
    pickup: "09:00, 01/12/2026", ret: "18:00, 03/12/2026", days: 2,
    pricePerDay: 1100000, insurance: 0, total: 2200000, deposit: 550000, remaining: 1650000,
    reviewed: true, reviewText: "5.0 ★ — Khách thuê giữ xe rất sạch sẽ, trả xe đúng giờ.",
    pickupNote: "Phạm Quốc Dũng & Hoàng Thị Em • 09:00, 01/12/2026 • ODO: 13.500 km • Pin: 100%",
    returnNote: "Đã nghiệm thu trả xe lúc 17:50, 03/12/2026 • ODO: 13.810 km • Không phụ phí."
  },
  1015: {
    id: 1015, status: "rejected", statusLabel: "Đã từ chối", bg: "#fef2f2", color: "#dc2626", step: 1,
    car: "Hyundai Tucson 2024", plate: "43A-234.56", loc: "Phường Hải Châu, TP. Đà Nẵng",
    owner: "Phạm Quốc Dũng • 0900 000 004", renter: "Đỗ Thị Mai • 0900 000 011",
    pickup: "09:00, 05/12/2026", ret: "18:00, 06/12/2026", days: 1,
    pricePerDay: 950000, insurance: 0, total: 950000, deposit: 237500, remaining: 0,
    rejectReason: "Xe bảo dưỡng đột xuất — Đã hoàn 100% tiền cọc (237.500đ).",
    pickupNote: "Đơn đã bị từ chối trước khi nhận xe.", returnNote: "Không áp dụng."
  }
};

function renderBookingDetail(params, bookingId) {
  const fromOwner = params?.get("from") === "owner";
  const backHref = fromOwner ? "#/owner/trips" : "#/trips";
  const backLabel = fromOwner ? "Quay lại Quản lý chuyến" : "Quay lại Lịch sử thuê";
  const bt = state.bookingTab;

  const b = BOOKING_SCENARIOS[Number(bookingId)] || BOOKING_SCENARIOS[1024];

  setBreadcrumbs([]);
  const crumbHtml = fromOwner ? `
    <nav class="inline-breadcrumbs" aria-label="Breadcrumb">
      <a href="#/owner/trips">Quản lý chuyến</a>
      <i class="fa-solid fa-chevron-right" style="font-size:10px;"></i>
      <span class="current">Đơn #${b.id}</span>
    </nav>
  ` : `
    <nav class="inline-breadcrumbs" aria-label="Breadcrumb">
      <a href="#/trips">Lịch sử thuê</a>
      <i class="fa-solid fa-chevron-right" style="font-size:10px;"></i>
      <span class="current">Đơn #${b.id}</span>
    </nav>
  `;

  const actionButtons = b.status === "pending"
    ? (fromOwner
      ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;">Duyệt chuyến</button>
         <button type="button" style="height:38px;padding:0 16px;font-size:13px;font-weight:600;background:#fff;border:1px solid #fecaca;border-radius:8px;color:var(--danger);cursor:pointer;">Từ chối</button>`
      : `<button type="button" class="flat-field-action" style="color:var(--danger);">Hủy đơn (Hoàn 100% cọc)</button>`)
    : b.status === "ongoing"
    ? `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;">Xác nhận trả xe</button>`
    : b.status === "completed"
    ? `<button type="button" class="flat-field-action" style="color:var(--danger);">Khiếu nại</button>
       ${b.reviewed
         ? `<span style="font-size:13.5px;font-weight:600;color:var(--primary-dark);"><i class="fa-solid fa-check" style="margin-right:4px;"></i>Đã gửi đánh giá</span>`
         : `<button type="button" class="soft-btn-primary" style="height:38px;padding:0 18px;font-size:13px;">Đánh giá chuyến</button>`}`
    : `<span style="font-size:13px;color:var(--danger);font-weight:600;">${b.rejectReason || ""}</span>`;

  const overviewTab = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px;">
      <!-- Xe thuê -->
      <div class="soft-card-box">
        <h3 style="font-size:15px;font-weight:700;margin-bottom:14px;">Thông tin xe thuê</h3>
        <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px;">
          <img src="https://vinfasthanoi247.com/wp-content/uploads/2025/03/e96dddcc-ac5e-4c84-ac0a-e3bbd9950979-800x600-1.jpeg" alt="${b.car}" style="width:110px;height:74px;object-fit:cover;border-radius:8px;border:1px solid #ebebeb;">
          <div>
            <div style="font-size:16px;font-weight:700;color:#222222;">${b.car}</div>
            <div style="font-size:13px;color:#64748b;margin:2px 0;">${b.plate}</div>
            <div style="font-size:13px;color:#717171;">${b.loc}</div>
          </div>
        </div>
        <div class="flat-field-list">
          <div class="flat-field-row" style="padding:12px 0;">
            <span class="flat-field-value">Chủ xe</span>
            <strong style="font-size:14px;">${b.owner}</strong>
          </div>
          <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
            <span class="flat-field-value">Khách thuê</span>
            <strong style="font-size:14px;">${b.renter}</strong>
          </div>
        </div>
      </div>

      <!-- Lịch trình -->
      <div class="soft-card-box">
        <h3 style="font-size:15px;font-weight:700;margin-bottom:14px;">Lịch trình thuê</h3>
        <div class="flat-field-list">
          <div class="flat-field-row" style="padding:12px 0;">
            <span class="flat-field-value">Nhận xe</span>
            <strong style="font-size:14px;">${b.pickup}</strong>
          </div>
          <div class="flat-field-row" style="padding:12px 0;">
            <span class="flat-field-value">Trả xe</span>
            <strong style="font-size:14px;">${b.ret}</strong>
          </div>
          <div class="flat-field-row" style="padding:12px 0;">
            <span class="flat-field-value">Thời lượng</span>
            <strong style="font-size:14px;">${b.days} ngày</strong>
          </div>
          <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
            <span class="flat-field-value">Địa điểm nhận xe</span>
            <strong style="font-size:14px;">${b.loc}</strong>
          </div>
        </div>
      </div>
    </div>

    <!-- Cọc & thanh toán -->
    <div class="soft-card-box" style="margin-bottom:18px;">
      <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Cọc &amp; Thanh toán</h3>
      <div class="flat-field-list">
        <div class="flat-field-row" style="padding:12px 0;">
          <span class="flat-field-value">Giá thuê (${fmtMoney(b.pricePerDay)} × ${b.days} ngày)</span>
          <strong style="font-size:14px;">${fmtMoney(b.pricePerDay * b.days)}</strong>
        </div>
        ${b.insurance ? `
          <div class="flat-field-row" style="padding:12px 0;">
            <span class="flat-field-value">Phí bảo hiểm chuyến đi</span>
            <strong style="font-size:14px;">${fmtMoney(b.insurance)}</strong>
          </div>
        ` : ""}
        <div class="flat-field-row" style="padding:12px 0;">
          <span class="flat-field-value">Tổng giá trị đơn</span>
          <strong style="font-size:15px;color:#222222;">${fmtMoney(b.total)}</strong>
        </div>
        <div class="flat-field-row" style="padding:12px 0;">
          <span class="flat-field-value">Đã đặt cọc giữ xe (25%)</span>
          <strong style="font-size:14px;color:var(--primary-dark);">${fmtMoney(b.deposit)} ${b.status === "rejected" ? "(Đã hoàn 100%)" : "(Đã thanh toán)"}</strong>
        </div>
        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
          <span class="flat-field-value">Thanh toán khi trả xe</span>
          <strong style="font-size:15px;color:${b.status === "completed" ? "var(--primary-dark)" : "#b88a32"};">${b.status === "completed" ? `${fmtMoney(b.remaining)} (Đã tất toán)` : fmtMoney(b.remaining)}</strong>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:16px;align-items:center;">
        ${actionButtons}
      </div>
    </div>

    ${b.status === "ongoing" ? `
      <div class="soft-card-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
          <div>
            <h3 style="font-size:15px;font-weight:700;">Đặt thêm ngày / Gia hạn chuyến</h3>
            <p style="font-size:13px;color:#717171;margin-top:2px;">Chọn ngày trả xe mới trên lịch để gia hạn trực tiếp từ 26/12/2026.</p>
          </div>
          <div style="font-size:14px;font-weight:700;color:var(--primary-dark);">
            Trả mới: 18:00, ${state.extendReturnDay}/12/2026 (+${Math.max(1, state.extendReturnDay - 26)} ngày • +${fmtMoney(Math.max(1, state.extendReturnDay - 26) * 1100000)})
          </div>
        </div>
        <div style="margin-bottom:16px;padding:16px;border:1px solid #ebebeb;border-radius:10px;">
          ${renderTwoMonthCalendar({ start: 26, end: state.extendReturnDay, interactive: true })}
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn-add-card" style="border-radius:8px;">Xác nhận đặt thêm</button>
        </div>
      </div>
    ` : ""}
  `;

  const contractTab = `
    <div class="soft-card-box" style="margin-bottom:18px;">
      <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Thông tin hợp đồng</h3>
      <div class="flat-field-list">
        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Mã đơn</span><strong>#${b.id}</strong></div>
        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Người thuê</span><strong>${b.renter}</strong></div>
        <div class="flat-field-row" style="padding:12px 0;"><span class="flat-field-value">Chủ xe</span><strong>${b.owner}</strong></div>
        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;"><span class="flat-field-value">Trạng thái hợp đồng</span><strong style="color:var(--primary-dark);">Đã ký xác nhận điều khoản</strong></div>
      </div>
    </div>

    <div class="soft-card-box">
      <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">Biên bản bàn giao xe</h3>
      <div class="flat-field-list">
        <div class="flat-field-row" style="padding:12px 0;">
          <div>
            <div class="flat-field-label">Bàn giao nhận xe (Pickup)</div>
            <div class="flat-field-value">${b.pickupNote}</div>
          </div>
        </div>
        <div class="flat-field-row" style="padding:12px 0;border-bottom:none;">
          <div>
            <div class="flat-field-label">Bàn giao trả xe (Return)</div>
            <div class="flat-field-value">${b.returnNote}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  return `
    <div class="page-wrap">
      ${crumbHtml}
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
        <a href="${backHref}" class="icon-btn" ${fromOwner ? 'data-back-owner-trips="true"' : ""} title="${backLabel}" aria-label="${backLabel}"><i class="fa-solid fa-arrow-left"></i></a>
        <h2 style="font-size:22px;font-weight:800;">Chi tiết đơn thuê #${b.id}</h2>
        <span style="font-size:12px;font-weight:700;color:${b.color};background:${b.bg};padding:4px 10px;border-radius:999px;">${b.statusLabel}</span>
      </div>

      <div class="sequence-map">
        <div class="seq-step ${b.step > 1 ? "done" : "current"}"><span class="seq-dot">${b.step > 1 ? '<i class="fa-solid fa-check"></i>' : "1"}</span> Đặt xe</div>
        <div class="seq-line"></div>
        <div class="seq-step ${b.step > 2 ? "done" : b.step === 2 ? "current" : ""}"><span class="seq-dot">${b.step > 2 ? '<i class="fa-solid fa-check"></i>' : "2"}</span> Đã cọc</div>
        <div class="seq-line"></div>
        <div class="seq-step ${b.step > 3 ? "done" : b.step === 3 ? "current" : ""}"><span class="seq-dot">${b.step > 3 ? '<i class="fa-solid fa-check"></i>' : "3"}</span> Đang thuê</div>
        <div class="seq-line"></div>
        <div class="seq-step ${b.step >= 4 ? "done" : ""}"><span class="seq-dot">${b.step >= 4 ? '<i class="fa-solid fa-check"></i>' : "4"}</span> Thanh toán 75% &amp; Hoàn tất</div>
      </div>

      <div class="tabs-row" style="margin-bottom:18px;">
        <button type="button" class="tab-btn ${bt === "overview" ? "active" : ""}" data-booking-tab="overview">Tổng quan</button>
        <button type="button" class="tab-btn ${bt === "contract" ? "active" : ""}" data-booking-tab="contract">Hợp đồng &amp; Bàn giao</button>
      </div>

      ${bt === "overview" ? overviewTab : contractTab}
    </div>
  `;
}

function renderWizard() {
  setBreadcrumbs([]);
  const s = state.wizardStep;
  return `
    <div class="page-wrap">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2 style="font-size:20px;font-weight:800;">Đăng ký xe cho thuê</h2>
      <a href="#/owner" class="btn-outline"><i class="fa-solid fa-arrow-left"></i> Quay lại</a>
    </div>
    <div class="sequence-map">
      ${[
        { n: 1, l: "Thông tin xe" },
        { n: 2, l: "Hình ảnh & Giấy tờ" },
        { n: 3, l: "Giá & Chính sách" },
        { n: 4, l: "Xác nhận gửi duyệt" }
      ].map((step, i) => `
        ${i > 0 ? `<div class="seq-line"></div>` : ""}
        <div class="seq-step ${s > step.n ? "done" : s === step.n ? "current" : ""}">
          <span class="seq-dot">${s > step.n ? '<i class="fa-solid fa-check"></i>' : step.n}</span>
          ${step.l}
        </div>
      `).join("")}
    </div>

    <div class="panel-box">
      <div class="error-banner" id="wizardErrorBanner"></div>

      ${s === 1 ? `
        <h3 style="margin-bottom:12px;">Bước 1: Chọn phân khúc &amp; Thông tin cơ bản</h3>
        <div class="illustrated-grid">
          ${[
            { k: "suv", i: "fa-truck-monster", l: "SUV" },
            { k: "sedan", i: "fa-car", l: "Sedan" },
            { k: "mpv", i: "fa-van-shuttle", l: "MPV 7 chỗ" },
            { k: "electric", i: "fa-charging-station", l: "Xe điện" }
          ].map(c => `
            <div class="illu-card ${state.wizardType === c.k ? "selected" : ""}" data-illu="${c.k}">
              <i class="fa-solid ${c.i}"></i>
              <span>${c.l}</span>
            </div>
          `).join("")}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
          <div class="field-box" id="plateField">
            <label>Biển số xe *</label>
            <input type="text" id="wizardPlateInput" value="${state.wizardPlate}" placeholder="VD: 43A-123.45 hoặc 43A12345">
            <div class="input-hint">Nhập có hoặc không có dấu gạch/chấm đều hợp lệ.</div>
          </div>
          <div class="field-box">
            <label>Hãng xe</label>
            <select id="wizardBrandInput">
              ${["VinFast", "Hyundai", "Mazda", "Toyota", "Honda"].map(b => `<option ${state.wizardBrand === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <a href="#/owner" class="btn-outline">Hủy</a>
          <button type="button" class="btn-primary" id="wizardNext1">Tiếp tục <i class="fa-solid fa-arrow-right"></i></button>
        </div>
      ` : s === 2 ? `
        <h3 style="margin-bottom:10px;">Bước 2: Hình ảnh &amp; Giấy tờ xe</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:16px;">Tải tối thiểu 4 ảnh ngoại thất/nội thất và giấy đăng kiểm (Demo bỏ qua upload).</p>
        <div style="display:flex;justify-content:space-between;">
          <button type="button" class="btn-outline" id="wizardPrev">Quay lại</button>
          <button type="button" class="btn-primary" id="wizardNext2">Tiếp tục <i class="fa-solid fa-arrow-right"></i></button>
        </div>
      ` : s === 3 ? `
        <h3 style="margin-bottom:10px;">Bước 3: Giá thuê đề xuất</h3>
        <div class="field-box" style="max-width:320px;margin-bottom:16px;">
          <label>Đơn giá / ngày (VNĐ)</label>
          <input type="number" id="wizardPriceInput" value="${state.wizardPrice}">
          <div class="input-hint">Gợi ý thị trường Đà Nẵng: 850.000đ – 1.150.000đ/ngày</div>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <button type="button" class="btn-outline" id="wizardPrev">Quay lại</button>
          <button type="button" class="btn-primary" id="wizardNext3">Tiếp tục <i class="fa-solid fa-arrow-right"></i></button>
        </div>
      ` : `
        <h3 style="margin-bottom:12px;">Bước 4: Kiểm tra &amp; Gửi duyệt</h3>
        <div class="property-sheet" style="margin-bottom:16px;">
          <div class="prop-key">Phân khúc</div><div class="prop-val">${state.wizardType.toUpperCase()}</div>
          <div class="prop-key">Hãng xe</div><div class="prop-val">${state.wizardBrand}</div>
          <div class="prop-key">Biển số</div><div class="prop-val">${state.wizardPlate || "43A-12345"}</div>
          <div class="prop-key">Giá thuê / ngày</div><div class="prop-val">${fmtMoney(state.wizardPrice)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <button type="button" class="btn-outline" id="wizardPrev">Quay lại</button>
          <a href="#/owner" class="btn-primary" id="wizardFinish"><i class="fa-solid fa-check"></i> Hoàn tất đăng ký</a>
        </div>
      `}
    </div>
    </div>
  `;
}

function renderBecomeOwner() {
  setBreadcrumbs([]);
  const monthly = state.estimateDays * 950000;
  return `
    <div class="page-wrap">
      <div class="become-owner-hero">
        <div>
          <h1 class="income-estimate">Xe của bạn có thể giúp bạn kiếm được <span id="estMoneyText">${fmtMoney(monthly)}</span> / tháng trên AZU Car</h1>
          <p style="color:var(--muted);margin-bottom:20px;">Ước tính với mức giá trung bình <strong>950.000đ/ngày</strong> tại TP. Đà Nẵng (${state.estimateDays} ngày/tháng).</p>
          <div style="margin-bottom:22px;">
            <label for="estDaysRange" style="display:block;font-size:13px;font-weight:700;margin-bottom:8px;">Số ngày cho thuê mỗi tháng: <strong id="estDaysVal">${state.estimateDays} ngày</strong></label>
            <input type="range" id="estDaysRange" min="2" max="25" value="${state.estimateDays}" style="width:100%;max-width:420px;">
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;">
            <a href="#/carregistermode" class="btn-primary"><i class="fa-solid fa-plus"></i> Bắt đầu đăng ký xe</a>
            <a href="#/owner" class="btn-outline"><i class="fa-solid fa-key"></i> Vào Quản lý xe</a>
          </div>
        </div>

        <div class="area-rate-card">
          <h3 style="margin-bottom:4px;">Mức giá cho thuê tham khảo theo khu vực</h3>
          <p style="font-size:13px;color:var(--muted);">Dữ liệu xe đang hoạt động tại TP. Đà Nẵng</p>
          <div class="area-rate-grid">
            <div class="area-pin"><strong>Quận Hải Châu</strong><span>950.000đ – 1.200.000đ/ngày</span></div>
            <div class="area-pin"><strong>Quận Liên Chiểu</strong><span>850.000đ – 1.100.000đ/ngày</span></div>
            <div class="area-pin"><strong>Quận Sơn Trà</strong><span>900.000đ – 1.150.000đ/ngày</span></div>
            <div class="area-pin"><strong>Quận Thanh Khê</strong><span>750.000đ – 950.000đ/ngày</span></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderGuidePage() {
  setBreadcrumbs([]);
  const sections = [
    {
      k: "docs",
      title: "1. Giấy tờ cần chuẩn bị khi nhận xe",
      body: `<ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li><strong>Bắt buộc có GPLX hợp lệ:</strong> Hạng B1/B2 trở lên đã được xác thực trên mục <em>Giấy phép lái xe</em>.</li>
        <li><strong>CCCD gắn chip:</strong> Đối chiếu khi làm biên bản bàn giao xe với chủ xe.</li>
        <li><strong>Tài sản thế chấp (nếu chủ xe yêu cầu):</strong> Tiền mặt 15 triệu đồng hoặc xe máy kèm cà vẹt gốc.</li>
      </ul>`
    },
    {
      k: "process",
      title: "2. Quy trình đặt cọc 25% & thanh toán 75% khi trả xe",
      body: `<ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li><strong>Đặt cọc giữ xe (25%):</strong> Thanh toán qua VietQR hoặc thẻ liên kết ngay khi đặt đơn để giữ lịch xe.</li>
        <li><strong>Nhận xe:</strong> Kiểm tra ngoại thất, nội thất, mức nhiên liệu và xác nhận biên bản bàn giao.</li>
        <li><strong>Trả xe &amp; tất toán (75%):</strong> Thanh toán phần tiền thuê còn lại + phụ phí phát sinh (nếu có) trực tiếp khi trả xe.</li>
      </ul>`
    },
    {
      k: "cancel",
      title: "3. Chính sách hủy chuyến & hoàn tiền cọc",
      body: `<ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li>Hủy trong vòng 1 giờ sau khi giữ chỗ (trước nhận xe &gt; 7 ngày): <strong>Hoàn 100% tiền cọc</strong>.</li>
        <li>Chủ xe từ chối đơn hoặc không giao xe đúng hẹn: <strong>Hoàn 100% tiền cọc</strong> vào tài khoản.</li>
        <li>Hủy sát giờ nhận xe (&lt; 24h): Áp dụng phí hủy theo quy định trên từng bài đăng xe.</li>
      </ul>`
    },
    {
      k: "faq",
      title: "4. Lưu ý giao nhận xe & nhiên liệu",
      body: `<p>Nhận xe tại vị trí chủ xe hoặc chọn giao xe tận nơi (có thể tính phụ phí theo km). Khách thuê vui lòng trả xe với mức nhiên liệu tương đương lúc nhận và giữ gìn vệ sinh xe.</p>`
    }
  ];

  return `
    <div class="page-wrap" style="max-width:1040px;margin:0 auto;">
      <div style="margin-bottom:24px;">
        <h1 style="font-size:28px;font-weight:800;color:#1c2635;margin-bottom:6px;">Hướng dẫn thuê xe tự lái</h1>
        <p style="font-size:15px;color:#64748b;">Chỉ 4 bước đơn giản để nhận xe nhanh chóng cùng AZU Car. Bấm vào từng mục bên dưới để xem quy định chi tiết.</p>
      </div>

      <div class="guide-steps-grid">
        <div class="guide-step-card">
          <div class="guide-step-num">1</div>
          <h3 style="font-size:15px;font-weight:700;margin-bottom:6px;">Tìm &amp; chọn xe</h3>
          <p style="font-size:13px;color:#64748b;">Chọn địa điểm, thời gian nhận/trả xe và dòng xe phù hợp nhu cầu.</p>
        </div>
        <div class="guide-step-card">
          <div class="guide-step-num">2</div>
          <h3 style="font-size:15px;font-weight:700;margin-bottom:6px;">Đặt cọc giữ xe 25%</h3>
          <p style="font-size:13px;color:#64748b;">Thanh toán cọc an toàn qua mã VietQR bảo chứng hoặc thẻ đã liên kết.</p>
        </div>
        <div class="guide-step-card">
          <div class="guide-step-num">3</div>
          <h3 style="font-size:15px;font-weight:700;margin-bottom:6px;">Nhận xe &amp; ký biên bản</h3>
          <p style="font-size:13px;color:#64748b;">Xuất trình GPLX/CCCD, kiểm tra tình trạng xe cùng chủ xe.</p>
        </div>
        <div class="guide-step-card">
          <div class="guide-step-num">4</div>
          <h3 style="font-size:15px;font-weight:700;margin-bottom:6px;">Trả xe &amp; tất toán</h3>
          <p style="font-size:13px;color:#64748b;">Thanh toán 75% còn lại khi trả xe và gửi đánh giá chuyến đi.</p>
        </div>
      </div>

      <h2 style="font-size:18px;font-weight:800;color:#1c2635;margin-bottom:14px;">Thông tin chi tiết (Bấm để mở rộng)</h2>
      <div class="guide-accordion-list">
        ${sections.map(sec => {
          const isOpen = state.guideOpenKey === sec.k;
          return `
            <div class="guide-acc-item">
              <button type="button" class="guide-acc-btn" data-guide-toggle="${sec.k}">
                <span>${sec.title}</span>
                <i class="fa-solid fa-chevron-${isOpen ? "up" : "down"}" style="color:#64748b;font-size:13px;"></i>
              </button>
              ${isOpen ? `<div class="guide-acc-body">${sec.body}</div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function renderCheckoutPage(params) {
  setBreadcrumbs([]);
  const vid = Number(params.get("vehicleId")) || 1;
  const car = VEHICLES.find(v => v.id === vid) || VEHICLES[0];
  const days = Math.max(1, state.pickEndDay - state.pickStartDay);
  const total = car.price * days;
  const deposit = Math.round(total * 0.25);

  return `
    <div class="page-wrap">
      <div class="pay-sim-card">
        <div class="pay-sim-header">
          <h3>Đặt cọc giữ xe (25%)</h3>
        </div>

        <div class="pay-sim-body">
          <div class="pay-sim-amount-card">
            <div>
              <span class="pay-sim-amount-label">SỐ TIỀN CỌC ĐẶT XE (25%)</span>
              <div class="pay-sim-car-meta">Thuê xe ${car.name} • ${days} ngày (${state.pickStartDay}/12 – ${state.pickEndDay}/12/2026)</div>
            </div>
            <strong class="pay-sim-amount-val">${fmtMoney(deposit)}</strong>
          </div>

          <div style="display:flex;gap:10px;margin-bottom:16px;">
            <button type="button" class="filter-pill-btn ${state.checkoutMethod === "qr" ? "active" : ""}" data-pay-method="qr"><i class="fa-solid fa-qrcode" style="margin-right:6px;"></i>Chuyển khoản QR / VietQR</button>
            <button type="button" class="filter-pill-btn ${state.checkoutMethod === "card" ? "active" : ""}" data-pay-method="card"><i class="fa-regular fa-credit-card" style="margin-right:6px;"></i>Thẻ liên kết</button>
          </div>

          ${state.checkoutMethod === "qr" ? `
            <div class="pay-sim-qr-box">
              <div class="qr-frame">
                <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=AZU_BAOCHUNG_CAR_RENTAL" alt="Mã VietQR Thanh toán bảo chứng">
              </div>
              <div class="qr-details">
                <div class="qr-detail-row">
                  <span style="color:#64748b;">Ngân hàng thụ hưởng:</span>
                  <strong>MBBank (Quân Đội)</strong>
                </div>
                <div class="qr-detail-row">
                  <span style="color:#64748b;">Số tài khoản bảo chứng:</span>
                  <strong style="color:#0284c7;font-size:14.5px;">AZU-BAOCHUNG-88899</strong>
                </div>
                <div class="qr-detail-row">
                  <span style="color:#64748b;">Chủ tài khoản:</span>
                  <strong>AZU CAR RENTAL</strong>
                </div>
                <div class="qr-detail-row">
                  <span style="color:#64748b;">Nội dung chuyển khoản:</span>
                  <strong style="color:#b45309;">AZUPAY 202612${car.id}</strong>
                </div>
                <div class="qr-timer-pill">
                  <i class="fa-solid fa-clock-rotate-left"></i> Giao dịch hết hạn trong: <strong>14:59</strong>
                </div>
              </div>
            </div>
          ` : `
            <div style="padding:18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:14px;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span style="font-size:26px;color:#1e293b;"><i class="fa-brands fa-cc-visa"></i></span>
                  <div>
                    <strong style="display:block;font-size:15px;color:#0f172a;font-family:monospace;">•••• •••• •••• 8899</strong>
                    <span style="font-size:12.5px;color:#64748b;text-transform:uppercase;">PHAM QUOC DUNG</span>
                  </div>
                </div>
                <span style="font-size:12px;background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:6px;font-weight:600;">Thẻ liên kết</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding-top:10px;border-top:1px dashed #cbd5e1;">
                <div>
                  <span style="font-size:12px;color:#64748b;display:block;">Hạn sử dụng</span>
                  <strong style="font-size:13.5px;color:#334155;">12/28</strong>
                </div>
                <div>
                  <span style="font-size:12px;color:#64748b;display:block;">Mã xác thực CVV</span>
                  <input type="password" maxlength="3" value="•••" readonly style="width:60px;padding:3px 8px;font-size:13px;text-align:center;border:1px solid #cbd5e1;border-radius:4px;background:#ffffff;">
                </div>
              </div>
            </div>
          `}

          ${state.checkoutDone ? `
            <div style="padding:12px 16px;background:#e8f8ef;border:1px solid #86efac;border-radius:10px;color:#008641;font-size:13.5px;font-weight:600;margin-bottom:14px;">
              <i class="fa-solid fa-circle-check" style="margin-right:6px;"></i> Đã xác nhận thanh toán cọc! Đơn thuê đang chờ chủ xe duyệt.
            </div>
          ` : ""}
        </div>

        <div class="pay-sim-footer">
          <button type="button" class="btn-confirm-sim-payment" id="btnConfirmPaySim">
            <i class="fa-solid fa-circle-check"></i> Xác nhận thanh toán thành công
          </button>
          <a href="#/find" class="btn-cancel-sim-payment" style="display:flex;align-items:center;justify-content:center;">
            Quay lại tìm xe
          </a>
        </div>
      </div>
    </div>
  `;
}

function renderAuditPage() {
  setBreadcrumbs([]);
  return `
    <div class="page-wrap">
      <div class="flat-section-wrap is-wide">
        <h1 class="flat-section-title">Design Audit &amp; Biến thể trạng thái (AZU Car)</h1>
        <p style="font-size:14px;color:#717171;margin-bottom:22px;">Chuyển nhanh giữa các biến thể thực tế từ hệ thống để kiểm tra tính nhất quán của UI &amp; Navigation.</p>

        <div class="soft-card-box" style="margin-bottom:18px;">
          <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">1. Biến thể Vai trò trên Header (Auth Role)</h3>
          <div class="tabs-row" style="margin-bottom:0;">
            <button type="button" class="tab-btn ${state.authRoleVariant === "owner" ? "active" : ""}" data-var-role="owner">Chủ xe (Owner + Renter)</button>
            <button type="button" class="tab-btn ${state.authRoleVariant === "renter" ? "active" : ""}" data-var-role="renter">Khách thuê (Renter)</button>
            <button type="button" class="tab-btn ${state.authRoleVariant === "guest" ? "active" : ""}" data-var-role="guest">Khách vãng lai (Guest)</button>
          </div>
        </div>

        <div class="soft-card-box" style="margin-bottom:18px;">
          <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">2. Biến thể Trạng thái Đơn thuê (Chi tiết đơn #1024)</h3>
          <div class="tabs-row" style="margin-bottom:12px;">
            <button type="button" class="tab-btn ${state.bookingStatusVariant === "pending" ? "active" : ""}" data-var-booking="pending">Chờ duyệt</button>
            <button type="button" class="tab-btn ${state.bookingStatusVariant === "accepted" ? "active" : ""}" data-var-booking="accepted">Đã duyệt (Chờ nhận)</button>
            <button type="button" class="tab-btn ${state.bookingStatusVariant === "ongoing" ? "active" : ""}" data-var-booking="ongoing">Đang thuê</button>
            <button type="button" class="tab-btn ${state.bookingStatusVariant === "completed" ? "active" : ""}" data-var-booking="completed">Hoàn tất</button>
            <button type="button" class="tab-btn ${state.bookingStatusVariant === "rejected" ? "active" : ""}" data-var-booking="rejected">Đã từ chối</button>
          </div>
          <a href="#/booking/1024" class="flat-field-action">Mở trang Chi tiết đơn để kiểm tra →</a>
        </div>

        <div class="soft-card-box">
          <h3 style="font-size:15px;font-weight:700;margin-bottom:12px;">3. Biến thể Trạng thái rỗng (Empty States)</h3>
          <div style="display:flex;gap:14px;flex-wrap:wrap;">
            <button type="button" class="tab-btn ${state.cardsEmptyVariant ? "active" : ""}" id="toggleCardsEmptyVar">Thẻ thanh toán: ${state.cardsEmptyVariant ? "Đang rỗng" : "Có 2 thẻ"}</button>
            <button type="button" class="tab-btn ${state.tripsEmptyVariant ? "active" : ""}" id="toggleTripsEmptyVar">Lịch sử thuê: ${state.tripsEmptyVariant ? "Đang rỗng" : "Có đơn"}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSimplePage(title, desc) {
  setBreadcrumbs([{ label: "Trang chủ", href: "#/" }, { label: title }]);
  return `
    <div class="page-wrap">
    <div class="panel-box">
      <h2 style="margin-bottom:8px;">${title}</h2>
      <p style="color:var(--muted);font-size:14px;">${desc}</p>
    </div>
    </div>
  `;
}

function render() {
  const { path, params } = parseRoute();
  updateGlobalNav(path, params);
  const root = document.getElementById("appRoot");

  if (path === "/" || path === "") root.innerHTML = renderHome();
  else if (path === "/find") root.innerHTML = renderFind(params);
  else if (path === "/become-owner") root.innerHTML = renderBecomeOwner();
  else if (path.startsWith("/account")) root.innerHTML = renderAccountPage();
  else if (path.startsWith("/owner")) {
    if (path === "/owner/trips") state.ownerTab = "trips";
    else if (path === "/owner/cars") state.ownerTab = "cars";
    root.innerHTML = renderOwnerPage();
  }
  else if (path.startsWith("/trips") || path === "/privacy") root.innerHTML = renderWorkspace(path);
  else if (path.startsWith("/booking/")) {
    const id = path.split("/").pop();
    root.innerHTML = renderBookingDetail(params, id);
  }
  else if (path === "/guide") root.innerHTML = renderGuidePage();
  else if (path === "/checkout") root.innerHTML = renderCheckoutPage(params);
  else if (path === "/audit") root.innerHTML = renderAuditPage();
  else if (path === "/carregistermode") root.innerHTML = renderWizard();
  else if (path === "/about") root.innerHTML = renderSimplePage("Về AZU Car", "Trang giới thiệu nền tảng chia sẻ xe tự lái AZU Car.");
  else if (path === "/support") root.innerHTML = renderSimplePage("Trung tâm Trợ giúp", "FAQ, liên hệ hotline 1900 9217 hoặc mở Trợ lý AI.");
  else root.innerHTML = renderHome();

  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-seg]").forEach(seg => {
    seg.addEventListener("click", (e) => {
      e.stopPropagation();
      const k = seg.dataset.seg;
      state.openSearchSeg = state.openSearchSeg === k ? null : k;
      render();
    });
  });
  document.querySelectorAll("[data-pick-city]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.searchCity = btn.dataset.pickCity;
      state.openSearchSeg = null;
      savePersistedState();
      render();
    });
  });
  document.querySelectorAll("[data-stop-close]").forEach(el => {
    el.addEventListener("click", (e) => e.stopPropagation());
  });
  document.querySelectorAll("[data-cal-shift]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.calOffset += Number(btn.dataset.calShift);
      render();
    });
  });
  document.querySelectorAll("[data-cal-day]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const d = Number(btn.dataset.calDay);
      const { path } = parseRoute();
      if (path.startsWith("/booking/")) {
        state.extendReturnDay = Math.max(27, d);
      } else if (d <= state.pickStartDay || state.pickStartDay !== state.pickEndDay) {
        state.pickStartDay = d;
        state.pickEndDay = d;
      } else {
        state.pickEndDay = d;
      }
      savePersistedState();
      render();
    });
  });
  document.getElementById("pickTimeStartSelect")?.addEventListener("change", (e) => {
    state.pickTimeStart = e.target.value;
    savePersistedState();
    render();
  });
  document.getElementById("pickTimeEndSelect")?.addEventListener("change", (e) => {
    state.pickTimeEnd = e.target.value;
    savePersistedState();
    render();
  });
  document.getElementById("applyCalDatesBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.openSearchSeg = null;
    savePersistedState();
    render();
  });
  document.querySelectorAll("[data-pick-seats]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.searchSeats = btn.dataset.pickSeats;
      if (state.searchSeats === "7 chỗ") state.findType = "mpv";
      else if (state.searchSeats === "4 - 5 chỗ") state.findType = "suv";
      else state.findType = "all";
      state.openSearchSeg = null;
      savePersistedState();
      render();
    });
  });
  document.getElementById("airbnbSearchSubmit")?.addEventListener("click", () => {
    state.openSearchSeg = null;
    window.location.hash = "#/find";
  });

  document.querySelectorAll("[data-home-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.homeTab = btn.dataset.homeTab;
      render();
    });
  });

  document.querySelectorAll("[data-profile-tab]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      state.profileTab = btn.dataset.profileTab;
      render();
    });
  });

  document.querySelectorAll("[data-crumb-owner]").forEach(el => {
    el.addEventListener("click", () => {
      state.ownerTab = el.dataset.crumbOwner;
    });
  });

  document.querySelectorAll("[data-booking-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.bookingTab = btn.dataset.bookingTab;
      render();
    });
  });

  document.querySelector('[data-back-owner-trips]')?.addEventListener("click", () => {
    state.ownerTab = "trips";
  });

  document.querySelectorAll("[data-var-role]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.authRoleVariant = btn.dataset.varRole;
      render();
    });
  });
  document.querySelectorAll("[data-var-booking]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.bookingStatusVariant = btn.dataset.varBooking;
      render();
    });
  });
  document.getElementById("toggleCardsEmptyVar")?.addEventListener("click", () => {
    state.cardsEmptyVariant = !state.cardsEmptyVariant;
    render();
  });
  document.getElementById("toggleTripsEmptyVar")?.addEventListener("click", () => {
    state.tripsEmptyVariant = !state.tripsEmptyVariant;
    render();
  });

  document.querySelectorAll("[data-stop-card]").forEach(btn => {
    btn.addEventListener("click", (e) => e.stopPropagation());
  });
  document.querySelectorAll("[data-open-booking]").forEach(card => {
    card.addEventListener("click", () => {
      window.location.hash = `#/booking/${card.dataset.openBooking}?from=owner`;
    });
  });

  document.querySelectorAll("[data-open-renter-booking]").forEach(card => {
    card.addEventListener("click", () => {
      window.location.hash = `#/booking/${card.dataset.openRenterBooking}`;
    });
  });
  document.querySelectorAll("[data-renter-trip-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.renterTripFilter = btn.dataset.renterTripFilter;
      render();
    });
  });

  document.querySelectorAll("[data-owner-trip-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.ownerTripFilter = btn.dataset.ownerTripFilter;
      render();
    });
  });

  document.querySelectorAll("[data-owner-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.ownerTab = btn.dataset.ownerTab;
      render();
    });
  });

  document.querySelectorAll("[data-open-manage]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.selectedOwnerCar = btn.dataset.openManage;
      state.ownerTab = "manage";
      render();
    });
  });

  document.querySelectorAll("[data-open-inspect]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.selectedOwnerCar = btn.dataset.openInspect;
      state.ownerTab = "inspect";
      render();
    });
  });

  document.querySelectorAll("[data-owner-cal-date]").forEach(btn => {
    btn.addEventListener("click", () => {
      const iso = btn.dataset.ownerCalDate;
      if (iso <= state.ownerBlockStart || state.ownerBlockStart !== state.ownerBlockEnd) {
        state.ownerBlockStart = iso;
        state.ownerBlockEnd = iso;
      } else {
        state.ownerBlockEnd = iso;
      }
      savePersistedState();
      render();
    });
  });
  document.getElementById("ownerBlockStartInput")?.addEventListener("change", (e) => {
    state.ownerBlockStart = e.target.value;
    if (state.ownerBlockEnd < state.ownerBlockStart) state.ownerBlockEnd = state.ownerBlockStart;
    savePersistedState();
    render();
  });
  document.getElementById("ownerBlockEndInput")?.addEventListener("change", (e) => {
    state.ownerBlockEnd = e.target.value;
    if (state.ownerBlockEnd < state.ownerBlockStart) state.ownerBlockStart = state.ownerBlockEnd;
    savePersistedState();
    render();
  });
  document.getElementById("backToCarsBtn")?.addEventListener("click", () => {
    state.isEditingListing = false;
    state.ownerTab = "cars";
    render();
  });

  document.getElementById("toggleEditListingBtn")?.addEventListener("click", () => {
    state.isEditingListing = !state.isEditingListing;
    render();
  });

  document.querySelectorAll("[data-select-card]").forEach(card => {
    card.addEventListener("click", () => {
      state.selectedCardId = Number(card.dataset.selectCard);
      render();
    });
  });

  document.getElementById("estDaysRange")?.addEventListener("input", (e) => {
    state.estimateDays = Number(e.target.value);
    document.getElementById("estDaysVal").textContent = `${state.estimateDays} ngày`;
    document.getElementById("estMoneyText").textContent = fmtMoney(state.estimateDays * 950000);
  });

  document.querySelectorAll("[data-filter-type]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.findType = btn.dataset.filterType;
      state.searchSeats = state.findType === "mpv" ? "7 chỗ" : state.findType === "all" ? "Tất cả số chỗ" : "4 - 5 chỗ";
      savePersistedState();
      render();
    });
  });
  document.getElementById("findBrandSelect")?.addEventListener("change", (e) => {
    state.findBrand = e.target.value;
    savePersistedState();
    render();
  });
  document.getElementById("findPriceSelect")?.addEventListener("change", (e) => {
    state.findMaxPrice = Number(e.target.value);
    savePersistedState();
    render();
  });
  document.getElementById("toggleInstantPill")?.addEventListener("click", () => {
    state.findInstantOnly = !state.findInstantOnly;
    savePersistedState();
    render();
  });
  document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
    state.findType = "all"; state.findBrand = "all"; state.findMaxPrice = 1200000; state.findInstantOnly = false;
    state.searchSeats = "Tất cả số chỗ";
    savePersistedState();
    render();
  });
  document.querySelectorAll("[data-clear-chip]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.clearChip;
      if (k === "type") { state.findType = "all"; state.searchSeats = "Tất cả số chỗ"; }
      if (k === "brand") state.findBrand = "all";
      if (k === "price") state.findMaxPrice = 1200000;
      if (k === "instant") state.findInstantOnly = false;
      savePersistedState();
      render();
    });
  });
  document.querySelectorAll("[data-guide-toggle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.guideToggle;
      state.guideOpenKey = state.guideOpenKey === k ? null : k;
      render();
    });
  });
  document.querySelectorAll("[data-pay-method]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.checkoutMethod = btn.dataset.payMethod;
      render();
    });
  });
  document.getElementById("btnConfirmPaySim")?.addEventListener("click", () => {
    state.checkoutDone = true;
    render();
  });
  document.querySelectorAll("[data-open-car-popup]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      state.findPopupCarId = Number(el.dataset.openCarPopup);
      render();
    });
  });
  document.getElementById("closeFindPopupBtn")?.addEventListener("click", () => {
    state.findPopupCarId = null;
    render();
  });
  document.getElementById("findPopupOverlay")?.addEventListener("click", (e) => {
    if (e.target.id === "findPopupOverlay") {
      state.findPopupCarId = null;
      render();
    }
  });
  document.getElementById("proceedToCheckoutBtn")?.addEventListener("click", () => {
    state.findPopupCarId = null;
  });

  document.querySelectorAll("[data-illu]").forEach(card => {
    card.addEventListener("click", () => { state.wizardType = card.dataset.illu; render(); });
  });
  document.getElementById("wizardNext1")?.addEventListener("click", () => {
    const rawPlate = (document.getElementById("wizardPlateInput")?.value || "").trim();
    const normalized = rawPlate.replace(/[\s\-.]/g, "").toUpperCase();
    state.wizardPlate = rawPlate;
    state.wizardBrand = document.getElementById("wizardBrandInput")?.value || "VinFast";
    if (!/^[0-9]{2}[A-Z][0-9]{4,5}$/.test(normalized)) {
      const banner = document.getElementById("wizardErrorBanner");
      banner.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> <strong>Vui lòng kiểm tra lại:</strong> Biển số xe chưa đúng định dạng (VD: 43A-123.45 hoặc 43A12345).`;
      banner.classList.add("show");
      document.getElementById("plateField")?.classList.add("field-error");
      return;
    }
    state.wizardPlate = normalized;
    state.wizardStep = 2;
    render();
  });
  document.getElementById("wizardNext2")?.addEventListener("click", () => { state.wizardStep = 3; render(); });
  document.getElementById("wizardNext3")?.addEventListener("click", () => {
    state.wizardPrice = document.getElementById("wizardPriceInput")?.value || "950000";
    state.wizardStep = 4;
    render();
  });
  document.getElementById("wizardPrev")?.addEventListener("click", () => {
    state.wizardStep = Math.max(1, state.wizardStep - 1);
    render();
  });
  document.getElementById("wizardFinish")?.addEventListener("click", () => { state.wizardStep = 1; });
}

document.getElementById("userTrigger")?.addEventListener("click", (e) => {
  e.stopPropagation();
  document.getElementById("userDropdown").classList.toggle("open");
});
document.addEventListener("click", () => {
  document.getElementById("userDropdown")?.classList.remove("open");
  if (state.openSearchSeg !== null) {
    state.openSearchSeg = null;
    render();
  }
});
window.addEventListener("hashchange", () => {
  window.scrollTo(0, 0);
  render();
});
render();
