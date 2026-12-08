(() => {
  "use strict";

  const CONFIG = window.APP_CONFIG || {};
  const STATUS_PENDING = CONFIG.STATUS_VALUES?.PENDING || "ยังไม่ทำ";
  const STATUS_DONE = CONFIG.STATUS_VALUES?.DONE || "ทำแล้ว";
  const PAY_UNPAID = CONFIG.PAYMENT_VALUES?.UNPAID || "ยังไม่จ่าย";
  const PAY_PARTIAL = CONFIG.PAYMENT_VALUES?.PARTIAL || "จ่ายบางส่วน";
  const PAY_PAID = CONFIG.PAYMENT_VALUES?.PAID || "จ่ายครบแล้ว";

  const DONE_KEYWORDS = (
    CONFIG.DONE_STATUS_KEYWORDS || [
      "ทำแล้ว",
      "ทำเสร็จแล้ว",
      "เสร็จแล้ว",
      "ส่งแล้ว",
      "จัดส่งแล้ว",
      "เรียบร้อย",
      "done",
      "completed",
    ]
  ).map((k) => k.toLowerCase());

  const THAI_MONTHS = [
    "มกราคม",
    "กุมภาพันธ์",
    "มีนาคม",
    "เมษายน",
    "พฤษภาคม",
    "มิถุนายน",
    "กรกฎาคม",
    "สิงหาคม",
    "กันยายน",
    "ตุลาคม",
    "พฤศจิกายน",
    "ธันวาคม",
  ];

  const THAI_MONTHS_SHORT = [
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
  ];

  const DEMO_STORAGE_KEY = "pastel_ifloral_demo_v3";
  const PIN_SESSION_KEY = "pastel_ifloral_pin_unlocked";
  const isDemoMode = !CONFIG.API_URL || CONFIG.API_URL.trim() === "";

  const nowDate = new Date();

  const state = {
    isCleanSchema: true,
    headers: [],
    orders: [], // Normalized order objects
    viewYear: nowDate.getFullYear(),
    viewMonth: nowDate.getMonth(), // 0-11
    scopeMode: "month", // 'month' | 'all'
    selectedDate: null, // 'YYYY-MM-DD' or null
    calendarVisible: true,
    filter: "all", // 'all' | 'pending' | 'done'
    payFilter: "all", // 'all' | 'unpaid' | 'partial' | 'paid' | 'outstanding'
    delFilter: "all", // 'all' | 'to_deliver' | 'delivered' | 'จัดส่งเอง' | 'ส่งแกร็ป' | 'ส่ง EMS' | 'มารับเอง'
    search: "",
    loading: false,
    saving: false,
    togglingRow: null,
    togglingDeliveryRow: null,
    activeDetailRow: null,
    activePaymentOrder: null,
    paymentSelectedStatus: PAY_UNPAID,
    editingOrder: null,
    formBouquets: [],
    formPayStatus: PAY_UNPAID,
    formDeliveryType: "จัดส่งเอง",
    didInitialMonthPick: false,
  };

  const el = {
    pinOverlay: document.getElementById("pin-overlay"),
    pinForm: document.getElementById("pin-form"),
    pinInput: document.getElementById("pin-input"),
    pinError: document.getElementById("pin-error"),

    shopName: document.getElementById("shop-name"),
    shopSubtitle: document.getElementById("shop-subtitle"),
    syncBadgeText: document.getElementById("sync-badge-text"),
    demoBanner: document.getElementById("demo-banner"),
    btnResetDemo: document.getElementById("btn-reset-demo"),

    btnToggleCalendar: document.getElementById("btn-toggle-calendar"),
    iosCalendarCard: document.getElementById("ios-calendar-card"),
    btnRefresh: document.getElementById("btn-refresh"),
    refreshIcon: document.getElementById("refresh-icon"),
    btnAddDesktop: document.getElementById("btn-add-desktop"),
    btnAddMobile: document.getElementById("btn-add-mobile"),
    btnEmptyAdd: document.getElementById("btn-empty-add"),
    btnRetry: document.getElementById("btn-retry"),

    btnPrevMonth: document.getElementById("btn-prev-month"),
    btnNextMonth: document.getElementById("btn-next-month"),
    btnJumpThisMonth: document.getElementById("btn-jump-this-month"),
    btnToggleScope: document.getElementById("btn-toggle-scope"),
    monthLabel: document.getElementById("month-label"),
    badgeThisMonth: document.getElementById("badge-this-month"),
    monthScopeHint: document.getElementById("month-scope-hint"),
    monthPillsBar: document.getElementById("month-pills-bar"),

    allOrdersCount: document.getElementById("all-orders-count"),
    allBouquetsCount: document.getElementById("all-bouquets-count"),
    allRevPaid: document.getElementById("all-rev-paid"),
    allRevTotal: document.getElementById("all-rev-total"),
    allPendingCount: document.getElementById("all-pending-count"),
    allRevRemaining: document.getElementById("all-rev-remaining"),
    btnViewAllOrders: document.getElementById("btn-view-all-orders"),
    btnAllPending: document.getElementById("btn-all-pending"),
    btnAllUnpaid: document.getElementById("btn-all-unpaid"),

    revPaid: document.getElementById("rev-paid"),
    revTotal: document.getElementById("rev-total"),
    revPercent: document.getElementById("rev-percent"),
    revProgress: document.getElementById("rev-progress"),
    revRemaining: document.getElementById("rev-remaining"),
    revBouquetCount: document.getElementById("rev-bouquet-count"),

    statTotal: document.getElementById("stat-total"),
    statPending: document.getElementById("stat-pending"),
    statDone: document.getElementById("stat-done"),

    btnCalToday: document.getElementById("btn-cal-today"),
    calendarGrid: document.getElementById("calendar-grid"),
    selectedDateBar: document.getElementById("selected-date-bar"),
    selectedDateText: document.getElementById("selected-date-text"),
    btnClearDate: document.getElementById("btn-clear-date"),

    searchInput: document.getElementById("search-input"),
    btnClearSearch: document.getElementById("btn-clear-search"),
    resultInfo: document.getElementById("result-info"),
    lastUpdated: document.getElementById("last-updated"),

    skeletonGrid: document.getElementById("skeleton-grid"),
    errorState: document.getElementById("error-state"),
    errorMessage: document.getElementById("error-message"),
    emptyState: document.getElementById("empty-state"),
    ordersGrid: document.getElementById("orders-grid"),

    detailSheet: document.getElementById("detail-sheet"),
    detailStatusBadge: document.getElementById("detail-status-badge"),
    detailPayBadge: document.getElementById("detail-pay-badge"),
    detailDeliveryBadge: document.getElementById("detail-delivery-badge"),
    detailOrderId: document.getElementById("detail-order-id"),
    detailTitle: document.getElementById("detail-title"),
    detailBody: document.getElementById("detail-body"),
    btnDetailToggle: document.getElementById("btn-detail-toggle"),
    btnDetailDelivery: document.getElementById("btn-detail-delivery"),
    btnDetailPayment: document.getElementById("btn-detail-payment"),
    btnDetailEdit: document.getElementById("btn-detail-edit"),

    paymentSheet: document.getElementById("payment-sheet"),
    paymentSheetCustomer: document.getElementById("payment-sheet-customer"),
    paymentForm: document.getElementById("payment-form"),
    payTotalInput: document.getElementById("pay-total-input"),
    payPaidInput: document.getElementById("pay-paid-input"),
    payRemainingPreview: document.getElementById("pay-remaining-preview"),
    btnSavePayment: document.getElementById("btn-save-payment"),
    paySpinner: document.getElementById("pay-spinner"),
    paySaveText: document.getElementById("pay-save-text"),

    formSheet: document.getElementById("form-sheet"),
    formTitle: document.getElementById("form-title"),
    orderForm: document.getElementById("order-form"),
    fCustomer: document.getElementById("f-customer"),
    fChannel: document.getElementById("f-channel"),
    fDate: document.getElementById("f-date"),
    fTime: document.getElementById("f-time"),
    fPrepDate: document.getElementById("f-prep-date"),
    fPrepTime: document.getElementById("f-prep-time"),
    btnPrepPrevDay: document.getElementById("btn-prep-prev-day"),
    btnPrepSameDay: document.getElementById("btn-prep-same-day"),
    fDeliveryPlace: document.getElementById("f-delivery-place"),
    fDeliveryPlaceLabel: document.getElementById("f-delivery-place-label"),
    fDeliveryStatus: document.getElementById("f-delivery-status"),
    btnAddBouquet: document.getElementById("btn-add-bouquet"),
    bouquetsContainer: document.getElementById("bouquets-container"),
    fTotal: document.getElementById("f-total"),
    fPaid: document.getElementById("f-paid"),
    fRemaining: document.getElementById("f-remaining"),
    fStatus: document.getElementById("f-status"),
    fNote: document.getElementById("f-note"),
    btnSaveOrder: document.getElementById("btn-save-order"),
    saveSpinner: document.getElementById("save-spinner"),
    saveBtnText: document.getElementById("save-btn-text"),

    toastContainer: document.getElementById("toast-container"),
  };

  // =========================================================================
  // Utility & Parsing Helpers
  // =========================================================================

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(n) {
    const num = Number(n) || 0;
    return `฿${num.toLocaleString("th-TH")}`;
  }

  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getOffsetISO(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return toISODate(d);
  }

  function formatNowThaiTimestamp() {
    const d = new Date();
    const day = d.getDate();
    const mo = THAI_MONTHS_SHORT[d.getMonth()];
    const y = String(d.getFullYear() + 543).slice(-2);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${day} ${mo} ${y} ${hh}:${mm} น.`;
  }

  function getSelectedFormTime() {
    const hh = el.fTimeHour.value;
    if (!hh) return "";
    const mm = el.fTimeMin.value || "00";
    return `${hh}:${mm}`;
  }

  function setSelectedFormTime(timeStr) {
    const m = String(timeStr || "").match(/(\d{1,2})[:.](\d{2})/);
    if (!m) {
      el.fTimeHour.value = "";
      el.fTimeMin.value = "00";
      updateQuickTimeChips("");
      return;
    }
    const hh = m[1].padStart(2, "0");
    const mm = m[2].padStart(2, "0");
    if (!Array.from(el.fTimeHour.options).some((o) => o.value === hh)) {
      const opt = document.createElement("option");
      opt.value = hh;
      opt.textContent = `${hh} น.`;
      el.fTimeHour.appendChild(opt);
    }
    if (!Array.from(el.fTimeMin.options).some((o) => o.value === mm)) {
      const opt = document.createElement("option");
      opt.value = mm;
      opt.textContent = `${mm} นาที`;
      el.fTimeMin.appendChild(opt);
    }
    el.fTimeHour.value = hh;
    el.fTimeMin.value = mm;
    updateQuickTimeChips(`${hh}:${mm}`);
  }

  function updateQuickTimeChips(activeVal) {
    document.querySelectorAll(".quick-time-chip").forEach((btn) => {
      const active = activeVal && btn.dataset.quickTime === activeVal;
      btn.className = active
        ? "quick-time-chip shrink-0 whitespace-nowrap rounded-full border-2 border-blush-400 bg-blush-100 px-3 py-1 text-[11px] font-semibold text-blush-500 transition"
        : "quick-time-chip shrink-0 whitespace-nowrap rounded-full border border-blush-200/80 bg-white px-3 py-1 text-[11px] font-medium text-ink-muted hover:bg-blush-100 hover:text-blush-500 transition";
    });
  }

  function parseThaiDateToISO(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      let y = parseInt(isoMatch[1], 10);
      // Auto-fix Google Sheets mis-parsing 2-digit Thai Buddhist year 68/69/70 as 1968/1969/1970!
      if (y >= 1965 && y <= 1985) {
        y = 2500 + (y - 1900) - 543;
      } else if (y > 2400) {
        y = y - 543;
      }
      return `${y}-${isoMatch[2]}-${isoMatch[3]}`;
    }

    const monthMap = {
      มค: 1, "ม.ค": 1, มกราคม: 1,
      กพ: 2, "ก.พ": 2, กุมภาพันธ์: 2,
      มีค: 3, "มี.ค": 3, มีนาคม: 3,
      เมย: 4, "เม.ย": 4, เมษายน: 4,
      พค: 5, "พ.ค": 5, พฤษภาคม: 5,
      มิย: 6, "มิ.ย": 6, มิถุนายน: 6,
      กค: 7, "ก.ค": 7, กรกฎาคม: 7,
      สค: 8, "ส.ค": 8, สิงหาคม: 8,
      กย: 9, "ก.ย": 9, กันยายน: 9,
      ตค: 10, "ต.ค": 10, ตุลาคม: 10,
      พย: 11, "พ.ย": 11, พฤศจิกายน: 11,
      ธค: 12, "ธ.ค": 12, ธันวาคม: 12,
    };

    const m = s.match(/(\d{1,2})\s*([ก-ฮ\.]+)\s*(\d{2,4})?/);
    if (!m) return "";

    const day = parseInt(m[1], 10);
    const key = m[2].replace(/\.+$/, "");
    const month = monthMap[key] || monthMap[m[2]];
    if (!month || day < 1 || day > 31) return "";

    let year = new Date().getFullYear();
    if (m[3]) {
      const yNum = parseInt(m[3], 10);
      if (yNum < 100) year = 2500 + yNum - 543;
      else if (yNum > 2400) year = yNum - 543;
      else year = yNum;
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(
      2,
      "0"
    )}`;
  }

  function formatThaiDateDisplay(iso, fallbackRaw = "") {
    if (!iso) return fallbackRaw || "";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return fallbackRaw || iso;
    const y = parseInt(m[1], 10) + 543;
    const mo = parseInt(m[2], 10) - 1;
    const d = parseInt(m[3], 10);
    return `${d} ${THAI_MONTHS_SHORT[mo]} ${String(y).slice(-2)}`;
  }

  function formatThaiDateLong(iso) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    const y = parseInt(m[1], 10) + 543;
    const mo = parseInt(m[2], 10) - 1;
    const d = parseInt(m[3], 10);
    return `${d} ${THAI_MONTHS[mo]} ${y}`;
  }

  function parseLegacyPayment(raw) {
    const s = String(raw || "").trim();
    let total = 0;
    let paid = 0;
    let status = PAY_UNPAID;

    if (!s) return { total: 0, paid: 0, status };

    const eqMatch = s.match(/=\s*(\d+(?:\.\d+)?)/);
    if (eqMatch) {
      total = Number(eqMatch[1]);
    } else {
      const totalMatch = s.match(/(?:ยอดรวม|ยอด)\s*(\d+(?:\.\d+)?)/);
      if (totalMatch) total = Number(totalMatch[1]);
      else {
        const firstNum = s.match(/(\d+(?:\.\d+)?)/);
        if (firstNum) total = Number(firstNum[1]);
      }
    }

    const paidMatch = s.match(/(?:จ่ายแล้ว|มัดจำ|โอนแล้ว)\s*(\d+(?:\.\d+)?)/);
    if (paidMatch) {
      paid = Number(paidMatch[1]);
    } else if (s.includes("จ่ายครบ") || s.includes("โอนครบ")) {
      paid = total;
    }

    if (total > 0 && paid >= total) {
      status = PAY_PAID;
      paid = total;
    } else if (paid > 0) {
      status = PAY_PARTIAL;
    } else {
      status = PAY_UNPAID;
    }

    return { total, paid, status };
  }

  function computePayStatus(total, paid, explicitStatus = "") {
    const t = Number(total) || 0;
    const p = Number(paid) || 0;
    if (explicitStatus === PAY_PAID) return PAY_PAID;
    if (explicitStatus === PAY_PARTIAL && p > 0) return PAY_PARTIAL;
    if (t > 0 && p >= t) return PAY_PAID;
    if (p > 0) return PAY_PARTIAL;
    return PAY_UNPAID;
  }

  function parseBouquetLines(text) {
    const raw = String(text || "").trim();
    if (!raw) return [{ size: "", detail: "", card: "" }];
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        let cleaned = line.replace(/^[•\-\d\)\.\s]+/, "").trim();
        let size = "";
        let card = "";

        const sizeMatch = cleaned.match(/^\[([^\]]+)\]\s*/);
        if (sizeMatch) {
          size = sizeMatch[1].trim();
          cleaned = cleaned.slice(sizeMatch[0].length).trim();
        }

        const cardIdx = cleaned.indexOf("| การ์ด:");
        if (cardIdx !== -1) {
          card = cleaned.slice(cardIdx + "| การ์ด:".length).trim();
          cleaned = cleaned.slice(0, cardIdx).trim();
        }

        return { size, detail: cleaned === "-" ? "" : cleaned, card };
      });
  }

  function serializeBouquets(bouquets) {
    return bouquets
      .filter((b) => b.size || b.detail || b.card)
      .map((b) => {
        const sizePart = b.size ? `[${b.size.trim()}] ` : "";
        const detailPart = b.detail ? b.detail.trim() : "-";
        const cardPart = b.card ? ` | การ์ด: ${b.card.trim()}` : "";
        return `• ${sizePart}${detailPart}${cardPart}`;
      })
      .join("\n");
  }

  function isWorkDone(statusText) {
    const raw = String(statusText || "").trim().toLowerCase();
    if (!raw) return false;
    return DONE_KEYWORDS.some((kw) => raw === kw || raw.includes(kw));
  }

  function showToast(message, type = "success") {
    const colors = {
      success: "bg-mint-100 text-mint-700 border-emerald-200",
      error: "bg-rose-100 text-rose-800 border-rose-200",
      info: "bg-lavender-100 text-lavender-700 border-purple-200",
    };
    const icons = { success: "✓", error: "!", info: "✦" };

    const toast = document.createElement("div");
    toast.className = `toast-enter pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${colors[type] || colors.info
      }`;
    toast.innerHTML = `
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-xs font-bold">${icons[type] || icons.info
      }</span>
      <span class="leading-snug">${escapeHtml(message)}</span>
    `;
    el.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      setTimeout(() => toast.remove(), 260);
    }, 3000);
  }

  // =========================================================================
  // Dual-Schema Normalizer (รองรับทั้งชีตใหม่ 12 คอลัมน์ และชีตเดิม 9 คอลัมน์)
  // =========================================================================

  function ensureSelectOption(selectEl, value, label) {
    if (!value) {
      selectEl.value = "";
      return;
    }
    const exists = Array.from(selectEl.options).some((o) => o.value === value);
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label || value;
      selectEl.appendChild(opt);
    }
    selectEl.value = value;
  }

  function parseDeliveryInfo(raw, explicitType = "", explicitStatus = "") {
    const s = String(raw || "").trim();
    let type = String(explicitType || "").trim() || "จัดส่งเอง";
    let place = "";
    let time = "";
    let status = String(explicitStatus || "").trim() || "รอส่ง";
    let prepDateISO = "";
    let prepTime = "";

    if (s) {
      // Extract embedded prep date/time if present: "| อัปเดต 2026-12-09 18:00" or "| อัปเดต 2026-12-09"
      const prepMatch = s.match(/อัปเดต\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?/);
      if (prepMatch) {
        prepDateISO = prepMatch[1];
        prepTime = prepMatch[2] || "";
      }

      const cleanedForPlace = s
        .replace(/\|\s*อัปเดต\s+\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?/g, "")
        .trim();

      // Structured format: [วิธีจัดส่ง] สถานที่ | เวลา HH:mm | ส่งแล้ว/รอส่ง
      const structMatch = cleanedForPlace.match(/^\[([^\]]+)\]\s*(.*)$/);
      if (structMatch) {
        if (!explicitType) type = structMatch[1].trim();
        const parts = structMatch[2].split("|").map((p) => p.trim());
        place = parts[0] || "";
        for (let i = 1; i < parts.length; i++) {
          const p = parts[i];
          if (p.startsWith("เวลา")) {
            time = p.replace(/^เวลา\s*/, "").replace(/\s*น\.?$/, "").trim();
          } else if (!explicitStatus && (p === "ส่งแล้ว" || p === "รับแล้ว")) {
            status = "ส่งแล้ว";
          } else if (!explicitStatus && (p === "รอส่ง" || p === "ยังไม่ส่ง")) {
            status = "รอส่ง";
          }
        }
        return { type, place, time, status, prepDateISO, prepTime };
      }

      // Pipe-separated place/time without [type] prefix (e.g. "จัดส่งในระแวกมข | เวลา 16:00")
      const parts = cleanedForPlace.split("|").map((p) => p.trim()).filter(Boolean);
      const placeParts = [];
      for (const p of parts) {
        if (p.startsWith("เวลา")) {
          time = p.replace(/^เวลา\s*/, "").replace(/\s*น\.?$/, "").trim();
        } else if (p === "ส่งแล้ว" || p === "รับแล้ว") {
          if (!explicitStatus) status = "ส่งแล้ว";
        } else if (p === "รอส่ง" || p === "ยังไม่ส่ง") {
          if (!explicitStatus) status = "รอส่ง";
        } else {
          placeParts.push(p);
        }
      }
      place = placeParts.join(" ");

      if (!explicitType) {
        const lower = cleanedForPlace.toLowerCase();
        if (lower.includes("ems") || cleanedForPlace.includes("ปณ")) type = "ส่ง EMS";
        else if (lower.includes("grab") || cleanedForPlace.includes("แกร็ป") || cleanedForPlace.includes("แกรบ"))
          type = "ส่งแกร็ป";
        else if (cleanedForPlace.includes("รับเอง") || cleanedForPlace.includes("โนนม่วง"))
          type = "มารับเอง";
      }

      if (!time) {
        const timeMatch = place.match(/(\d{1,2})[:.](\d{2})/);
        if (timeMatch) {
          time = `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}`;
        }
      }
    }

    if (type === "มารับเอง" && !place) place = "ที่บ้านโนนม่วง";
    return { type, place, time, status, prepDateISO, prepTime };
  }

  function serializeDeliveryPlaceCell({ place, time, prepDateISO, prepTime }) {
    const parts = [];
    if (place && place.trim()) parts.push(place.trim());
    if (time && time.trim()) parts.push(`เวลา ${time.trim()}`);
    if (prepDateISO && prepDateISO.trim()) {
      parts.push(`อัปเดต ${prepDateISO.trim()}${prepTime ? " " + prepTime.trim() : ""}`);
    }
    return parts.join(" | ");
  }

  function serializeDeliveryInfo({ type, place, time, status, prepDateISO, prepTime }) {
    const t = String(type || "จัดส่งเอง").trim();
    const p =
      String(place || "").trim() ||
      (t === "มารับเอง" ? "ที่บ้านโนนม่วง" : "");
    const parts = [`[${t}]${p ? " " + p : ""}`];
    if (time && String(time).trim()) parts.push(`เวลา ${String(time).trim()}`);
    if (prepDateISO && String(prepDateISO).trim()) {
      parts.push(`อัปเดต ${String(prepDateISO).trim()}${prepTime ? " " + String(prepTime).trim() : ""}`);
    }
    parts.push(status === "ส่งแล้ว" ? "ส่งแล้ว" : "รอส่ง");
    return parts.join(" | ");
  }

  function normalizeSheetRows(headers, rawRows) {
    // Support ANY combination of clean/Gemini/legacy headers directly by column name!
    const hasStructuredCols =
      headers.includes("ยอดรวม") ||
      headers.includes("จ่ายแล้ว") ||
      headers.includes("รูปแบบการจัดส่ง") ||
      headers.includes("รหัสออเดอร์");
    state.isCleanSchema = hasStructuredCols;

    const grouped = [];
    let current = null;
    const sorted = [...rawRows].sort(
      (a, b) => (Number(a.rowIndex) || 0) - (Number(b.rowIndex) || 0)
    );

    for (const r of sorted) {
      const name = String(r["ชื่อลูกค้า"] || "").trim();
      const rawOrderText = String(
        r["รายการช่อ"] || r["ออเดอร์ (ลักษณะคำสั่งซื้อ)"] || ""
      ).trim();
      const size = String(r["ช่อsize"] || "").trim();
      const card = String(r["การ์ด"] || "").trim();

      if (name || !current || hasStructuredCols) {
        // Payment: read dedicated ยอดรวม / จ่ายแล้ว / สถานะการจ่ายเงิน first, fallback to legacy ชำระเงิน
        let totalAmount = 0;
        let paidAmount = 0;
        let paymentStatus = PAY_UNPAID;

        if (headers.includes("ยอดรวม") || headers.includes("จ่ายแล้ว")) {
          totalAmount =
            Number(String(r["ยอดรวม"] || 0).replace(/[,฿\s]/g, "")) || 0;
          paidAmount =
            Number(String(r["จ่ายแล้ว"] || 0).replace(/[,฿\s]/g, "")) || 0;
          paymentStatus = computePayStatus(
            totalAmount,
            paidAmount,
            String(r["สถานะการจ่ายเงิน"] || "").trim()
          );
        } else {
          const pay = parseLegacyPayment(r["ชำระเงิน"]);
          totalAmount = pay.total;
          paidAmount = pay.paid;
          paymentStatus = pay.status;
        }

        // Bouquets: parse multi-line bullets if present, else single bouquet from size/detail/card
        let bouquets = [];
        if (rawOrderText.includes("• [") || rawOrderText.includes("\n")) {
          bouquets = parseBouquetLines(rawOrderText);
        } else {
          bouquets = [{ size, detail: rawOrderText, card }];
        }
        const explicitCount = parseInt(r["จำนวนช่อ"], 10);
        const bouquetCount = !isNaN(explicitCount) && explicitCount > 0
          ? explicitCount
          : bouquets.length || 1;

        // Date & Delivery
        const dateISO = parseThaiDateToISO(r["วันที่รับ"]);
        const explicitDelType = String(r["รูปแบบการจัดส่ง"] || "").trim();
        const explicitDelStatus = String(r["สถานะการจัดส่ง"] || "").trim();
        const delRaw = String(
          r["สถานที่/เวลาจัดส่ง"] ||
            r["วิธีจัดส่ง/สถานที่"] ||
            r["เวลา/วิธีจัดส่ง"] ||
            r["จัดส่ง/รับเอง เวลา"] ||
            ""
        ).trim();
        const delInfo = parseDeliveryInfo(delRaw, explicitDelType, explicitDelStatus);
        const separateTime = String(r["เวลา"] || "").trim();
        const finalTime = separateTime || delInfo.time;

        // Prep / Update schedule date & time (defaults to dateISO on calendar if not explicitly set)
        const explicitPrepDate = parseThaiDateToISO(r["วันที่อัพเดท"] || r["วันที่อัปเดตช่อ"] || "");
        const prepDateISO = explicitPrepDate || delInfo.prepDateISO || "";
        const prepTime = String(r["เวลาอัพเดท"] || "").trim() || delInfo.prepTime || "";

        // Work status
        const workStatus =
          String(r["สถานะงาน"] || r["สถานะ"] || STATUS_PENDING).trim() ||
          STATUS_PENDING;

        // Order ID
        const rawId = String(r["รหัสออเดอร์"] || r["ลำดับ"] || "").trim();
        const orderId = rawId
          ? rawId.startsWith("ORD") || rawId.startsWith("#")
            ? rawId
            : `#${rawId}`
          : `#${grouped.length + 1}`;

        current = {
          rowIndex: Number(r.rowIndex),
          orderId,
          dateISO,
          dateRaw: String(r["วันที่รับ"] || "").trim(),
          prepDateISO,
          prepTime,
          deliveryMethod: delRaw,
          deliveryType: delInfo.type,
          deliveryPlace: delInfo.place,
          deliveryTime: finalTime,
          deliveryStatus: delInfo.status,
          customerName: name || "ไม่ระบุชื่อ",
          contactChannel: String(r["ช่องทางติดต่อ"] || "").trim(),
          bouquets,
          bouquetCount,
          totalAmount,
          paidAmount,
          paymentStatus,
          workStatus,
          note: String(r["หมายเหตุ"] || "").trim(),
          updatedAt: String(r["อัปเดตล่าสุด"] || "").trim(),
          raw: r,
        };
        grouped.push(current);
      } else {
        const alreadyHas = current.bouquets.some(
          (b) => b.detail && rawOrderText && b.detail.includes(rawOrderText.slice(0, 18))
        );
        if (!alreadyHas) {
          current.bouquets.push({ size, detail: rawOrderText, card });
          current.bouquetCount = current.bouquets.length;
        }
      }
    }

    return grouped;
  }

  // =========================================================================
  // Demo Mode Data
  // =========================================================================

  function createDemoRows() {
    const y = nowDate.getFullYear();
    const m = String(nowDate.getMonth() + 1).padStart(2, "0");
    return [
      {
        rowIndex: 2,
        "รหัสออเดอร์": "ORD-001",
        "วันที่รับ": `${y}-${m}-10`,
        "เวลา/วิธีจัดส่ง": "จัดส่งค่ะ",
        "ชื่อลูกค้า": "K.Yam",
        "ช่องทางติดต่อ": "line @",
        "จำนวนช่อ": 2,
        "รายการช่อ":
          "• [ช่อฝากจัด 200] จัดช่อดอกกำมะหยี่ กุหลาบสีแดง โฟมขาว\n• [ช่อเงินช่อเปล่า 350] ช่อเงินเปล่า สีเทา ซอง3x6 50 ใบ",
        "ยอดรวม": 550,
        "จ่ายแล้ว": 250,
        "สถานะการจ่ายเงิน": PAY_PARTIAL,
        "สถานะงาน": STATUS_PENDING,
        "หมายเหตุ": "",
      },
      {
        rowIndex: 3,
        "รหัสออเดอร์": "ORD-002",
        "วันที่รับ": `${y}-${m}-16`,
        "เวลา/วิธีจัดส่ง": "จัดส่งค่ะ",
        "ชื่อลูกค้า": "K. Gamui",
        "ช่องทางติดต่อ": "line @",
        "จำนวนช่อ": 1,
        "รายการช่อ": "• [L] ช่อสีดำ ดอกไม้สีม่วงเข้ม พ่นสีเงิน | การ์ด: ฝากข้อความ",
        "ยอดรวม": 699,
        "จ่ายแล้ว": 699,
        "สถานะการจ่ายเงิน": PAY_PAID,
        "สถานะงาน": STATUS_DONE,
        "หมายเหตุ": "",
      },
    ];
  }

  function loadDemoRows() {
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (_) { }
    const rows = createDemoRows();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(rows));
    return rows;
  }

  function saveDemoRows(rows) {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(rows));
    } catch (_) { }
  }

  // =========================================================================
  // API Layer
  // =========================================================================

  async function apiGetOrders() {
    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 200));
      return {
        ok: true,
        headers: Object.values(CONFIG.CLEAN_COLUMNS),
        orders: loadDemoRows(),
      };
    }

    const url = new URL(CONFIG.API_URL);
    url.searchParams.set("action", "getOrders");
    url.searchParams.set("t", String(Date.now()));

    const res = await fetch(url.toString(), { method: "GET", redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status} — ไม่สามารถเชื่อมต่อได้`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "ดึงข้อมูลจาก Google Sheet ไม่สำเร็จ");
    return data;
  }

  async function apiPost(payload) {
    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 200));
      const rows = loadDemoRows();

      if (payload.action === "addOrder") {
        const nextRow = rows.reduce((m, r) => Math.max(m, r.rowIndex), 1) + 1;
        const num = rows.length + 1;
        const pad = String(num).padStart(3, "0");
        rows.push({
          rowIndex: nextRow,
          "รหัสออเดอร์": `ORD-${pad}`,
          ...payload.data,
        });
        saveDemoRows(rows);
        return { ok: true };
      }

      if (payload.action === "updateOrder") {
        const idx = rows.findIndex((r) => Number(r.rowIndex) === Number(payload.rowIndex));
        if (idx !== -1) {
          rows[idx] = { ...rows[idx], ...payload.data, rowIndex: payload.rowIndex };
          saveDemoRows(rows);
        }
        return { ok: true };
      }

      if (payload.action === "toggleStatus") {
        const idx = rows.findIndex((r) => Number(r.rowIndex) === Number(payload.rowIndex));
        if (idx !== -1) {
          rows[idx]["สถานะงาน"] = payload.status;
          saveDemoRows(rows);
        }
        return { ok: true };
      }

      if (payload.action === "updatePayment") {
        const idx = rows.findIndex((r) => Number(r.rowIndex) === Number(payload.rowIndex));
        if (idx !== -1) {
          rows[idx]["ยอดรวม"] = payload.totalAmount;
          rows[idx]["จ่ายแล้ว"] = payload.paidAmount;
          rows[idx]["สถานะการจ่ายเงิน"] = payload.paymentStatus;
          saveDemoRows(rows);
        }
        return { ok: true };
      }
      return { ok: true };
    }

    const res = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow",
    });

    if (!res.ok) throw new Error(`HTTP ${res.status} — ส่งข้อมูลไม่สำเร็จ`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "บันทึกข้อมูลไม่สำเร็จ");
    return data;
  }

  // =========================================================================
  // Instant Local Cache (Stale-While-Revalidate) + Background Sync Queue
  // =========================================================================

  const LIVE_CACHE_KEY = "pastel_ifloral_live_cache_v1";
  let pendingSyncCount = 0;

  function saveOrdersCache() {
    if (isDemoMode) return;
    try {
      localStorage.setItem(
        LIVE_CACHE_KEY,
        JSON.stringify({
          headers: state.headers,
          orders: state.orders,
          isCleanSchema: state.isCleanSchema,
          ts: Date.now(),
        })
      );
    } catch (_) {}
  }

  function loadOrdersCache() {
    if (isDemoMode) return false;
    try {
      const raw = localStorage.getItem(LIVE_CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.orders) && parsed.orders.length > 0) {
        state.headers = parsed.headers || [];
        state.orders = parsed.orders;
        state.isCleanSchema = Boolean(parsed.isCleanSchema);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function setSyncIndicator(delta) {
    pendingSyncCount = Math.max(0, pendingSyncCount + delta);
    if (pendingSyncCount > 0) {
      el.refreshIcon.classList.add("animate-spin");
      el.syncBadgeText.textContent = "กำลังซิงก์ชีต...";
    } else {
      el.refreshIcon.classList.remove("animate-spin");
      el.syncBadgeText.textContent = isDemoMode
        ? "โหมดทดลอง"
        : "ซิงก์ Google Sheet แล้ว ✓";
    }
  }

  // =========================================================================
  // Data Fetching & Smart Month Scoping
  // =========================================================================

  async function fetchOrders(showSkeleton = true) {
    state.loading = true;
    el.errorState.classList.add("hidden");
    el.refreshIcon.classList.add("animate-spin");

    // Instant 0ms startup from localStorage cache while fetching fresh data in background!
    let showedCache = false;
    if (showSkeleton && state.orders.length === 0 && loadOrdersCache()) {
      showedCache = true;
      if (!state.didInitialMonthPick) {
        state.didInitialMonthPick = true;
        const today = new Date();
        state.viewYear = today.getFullYear();
        state.viewMonth = today.getMonth();
      }
      renderAll();
      el.syncBadgeText.textContent = "กำลังอัปเดตล่าสุด...";
    }

    if (showSkeleton && !showedCache) {
      el.ordersGrid.classList.add("hidden");
      el.emptyState.classList.add("hidden");
      el.skeletonGrid.classList.remove("hidden");
      el.skeletonGrid.classList.add("grid");
    }

    try {
      const result = await apiGetOrders();
      state.headers = Array.isArray(result.headers) ? result.headers : [];
      state.orders = normalizeSheetRows(state.headers, result.orders || []);
      saveOrdersCache();

      if (!state.didInitialMonthPick) {
        state.didInitialMonthPick = true;
        const today = new Date();
        state.viewYear = today.getFullYear();
        state.viewMonth = today.getMonth();
      }

      const nowStr = new Date().toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
      });
      el.lastUpdated.textContent = `อัปเดตล่าสุด ${nowStr} น.`;
      el.syncBadgeText.textContent = isDemoMode
        ? "โหมดทดลอง"
        : "ซิงก์ Google Sheet แล้ว ✓";

      renderAll();

      if (state.activeDetailRow !== null) {
        const updated = state.orders.find(
          (o) => Number(o.rowIndex) === Number(state.activeDetailRow)
        );
        if (updated) renderDetailContent(updated);
        else closeDetailSheet();
      }
    } catch (err) {
      console.error("fetchOrders error:", err);
      if (!showedCache) {
        el.skeletonGrid.classList.add("hidden");
        el.ordersGrid.classList.add("hidden");
        el.emptyState.classList.add("hidden");
        el.errorMessage.textContent = err.message || "โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต";
        el.errorState.classList.remove("hidden");
      }
      showToast("โหลดข้อมูลไม่สำเร็จ", "error");
    } finally {
      state.loading = false;
      if (pendingSyncCount === 0) el.refreshIcon.classList.remove("animate-spin");
      el.skeletonGrid.classList.add("hidden");
      el.skeletonGrid.classList.remove("grid");
    }
  }

  function getOrdersInActiveScope() {
    if (state.scopeMode === "all") return state.orders;
    const ymPrefix = `${state.viewYear}-${String(state.viewMonth + 1).padStart(
      2,
      "0"
    )}`;
    return state.orders.filter((o) => o.dateISO.startsWith(ymPrefix));
  }

  function getFilteredOrders() {
    const q = state.search.trim().toLowerCase();
    let list = getOrdersInActiveScope();

    if (state.selectedDate) {
      list = list.filter(
        (o) =>
          o.dateISO === state.selectedDate ||
          (o.prepDateISO && o.prepDateISO === state.selectedDate)
      );
    }

    return list
      .filter((o) => {
        const done = isWorkDone(o.workStatus);
        if (state.filter === "pending" && done) return false;
        if (state.filter === "done" && !done) return false;

        if (state.payFilter === "unpaid" && o.paymentStatus !== PAY_UNPAID)
          return false;
        if (state.payFilter === "partial" && o.paymentStatus !== PAY_PARTIAL)
          return false;
        if (state.payFilter === "paid" && o.paymentStatus !== PAY_PAID)
          return false;
        if (
          state.payFilter === "outstanding" &&
          o.paymentStatus === PAY_PAID
        )
          return false;

        if (state.delFilter === "to_deliver" && o.deliveryStatus === "ส่งแล้ว")
          return false;
        if (state.delFilter === "delivered" && o.deliveryStatus !== "ส่งแล้ว")
          return false;
        if (
          ["จัดส่งเอง", "ส่งแกร็ป", "ส่ง EMS", "มารับเอง"].includes(state.delFilter) &&
          o.deliveryType !== state.delFilter
        )
          return false;

        if (!q) return true;
        const haystack = [
          o.orderId,
          o.customerName,
          o.contactChannel,
          o.dateRaw,
          formatThaiDateDisplay(o.dateISO),
          o.deliveryMethod,
          o.paymentStatus,
          o.note,
          ...o.bouquets.map((b) => `${b.size} ${b.detail} ${b.card}`),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        const doneA = isWorkDone(a.workStatus) ? 1 : 0;
        const doneB = isWorkDone(b.workStatus) ? 1 : 0;
        if (state.filter === "all" && doneA !== doneB) return doneA - doneB;
        if (a.dateISO && b.dateISO && a.dateISO !== b.dateISO) {
          return a.dateISO.localeCompare(b.dateISO);
        }
        return a.rowIndex - b.rowIndex;
      });
  }

  // =========================================================================
  // Rendering: Monthly Summary, iPhone Calendar, Filters, Cards
  // =========================================================================

  function renderAll() {
    renderAllTimeOverview();
    renderMonthlySummary();
    renderMonthPills();
    renderCalendar();
    renderFilterControls();
    renderOrdersGrid();
  }

  function renderAllTimeOverview() {
    let totalOrders = state.orders.length;
    let totalBouquets = 0;
    let pendingCount = 0;
    let totalMoney = 0;
    let paidMoney = 0;

    for (const o of state.orders) {
      totalBouquets += o.bouquetCount || 1;
      if (!isWorkDone(o.workStatus)) pendingCount++;
      totalMoney += Number(o.totalAmount) || 0;
      paidMoney += Math.min(
        Number(o.paidAmount) || 0,
        Number(o.totalAmount) || Number(o.paidAmount) || 0
      );
    }

    const remaining = Math.max(0, totalMoney - paidMoney);

    el.allOrdersCount.textContent = `${totalOrders.toLocaleString("th-TH")} ออเดอร์`;
    el.allBouquetsCount.textContent = `รวม ${totalBouquets.toLocaleString("th-TH")} ช่อ`;
    el.allRevPaid.textContent = formatMoney(paidMoney);
    el.allRevTotal.textContent = `จากยอดรวม ${formatMoney(totalMoney)}`;
    el.allPendingCount.textContent = `${pendingCount.toLocaleString("th-TH")} งาน`;
    el.allRevRemaining.textContent = formatMoney(remaining);
  }

  function renderMonthPills() {
    const today = new Date();
    const curYm = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}`;
    const activeYm = `${state.viewYear}-${String(state.viewMonth + 1).padStart(
      2,
      "0"
    )}`;

    // Collect all months present in orders + current month + viewed month
    const countsByYm = {};
    countsByYm[curYm] = 0;
    countsByYm[activeYm] = 0;

    for (const o of state.orders) {
      if (o.dateISO && /^\d{4}-\d{2}/.test(o.dateISO)) {
        const ym = o.dateISO.slice(0, 7);
        countsByYm[ym] = (countsByYm[ym] || 0) + 1;
      }
    }

    const sortedYms = Object.keys(countsByYm).sort();
    el.monthPillsBar.innerHTML = sortedYms
      .map((ym) => {
        const [yStr, mStr] = ym.split("-");
        const y = parseInt(yStr, 10);
        const m = parseInt(mStr, 10) - 1;
        const thaiShortY = String(y + 543).slice(-2);
        const count = countsByYm[ym] || 0;
        const isSelected = state.scopeMode === "month" && ym === activeYm;
        const isCurrent = ym === curYm;

        const cls = isSelected
          ? "shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold bg-blush-400 text-white shadow-sm transition"
          : "shrink-0 rounded-full px-3 py-1 text-[11px] font-medium bg-warm text-ink-muted border border-blush-200/50 hover:bg-blush-50 hover:text-ink transition";

        return `
          <button type="button" data-pick-ym="${ym}" class="${cls}">
            ${THAI_MONTHS_SHORT[m]} ${thaiShortY}${isCurrent ? " •" : ""} (${count})
          </button>
        `;
      })
      .join("");
  }

  function renderMonthlySummary() {
    const today = new Date();
    const isCurrentMonth =
      state.scopeMode === "month" &&
      state.viewYear === today.getFullYear() &&
      state.viewMonth === today.getMonth();

    const thaiYear = state.viewYear + 543;
    el.monthLabel.textContent =
      state.scopeMode === "all"
        ? "ออเดอร์ทั้งหมด"
        : `${THAI_MONTHS[state.viewMonth]} ${thaiYear}`;

    el.badgeThisMonth.classList.toggle("hidden", !isCurrentMonth);

    el.monthScopeHint.textContent =
      state.scopeMode === "all"
        ? "กำลังดูรวมทุกเดือนใน Google Sheet"
        : isCurrentMonth
          ? "ยอดประจำเดือนนี้ (รีเซ็ตอัตโนมัติทุกเดือน)"
          : "กำลังดูข้อมูลย้อนหลัง / ล่วงหน้าของเดือนที่เลือก";

    el.btnToggleScope.textContent =
      state.scopeMode === "all" ? "ดูรายเดือน" : "ดูทั้งหมด";

    const scoped = getOrdersInActiveScope();
    let totalOrders = scoped.length;
    let totalBouquets = 0;
    let doneCount = 0;
    let totalMoney = 0;
    let paidMoney = 0;

    for (const o of scoped) {
      totalBouquets += o.bouquetCount || 1;
      if (isWorkDone(o.workStatus)) doneCount++;
      totalMoney += Number(o.totalAmount) || 0;
      paidMoney += Math.min(Number(o.paidAmount) || 0, Number(o.totalAmount) || Number(o.paidAmount) || 0);
    }

    const pendingCount = totalOrders - doneCount;
    const remaining = Math.max(0, totalMoney - paidMoney);
    const pct = totalMoney > 0 ? Math.min(100, Math.round((paidMoney / totalMoney) * 100)) : 0;

    el.revPaid.textContent = formatMoney(paidMoney);
    el.revTotal.textContent = formatMoney(totalMoney);
    el.revRemaining.textContent = formatMoney(remaining);
    el.revPercent.textContent = `${pct}%`;
    el.revProgress.style.width = `${pct}%`;
    el.revBouquetCount.textContent = `${totalOrders} ออเดอร์ • ${totalBouquets} ช่อ`;

    el.statTotal.textContent = totalOrders.toLocaleString("th-TH");
    el.statPending.textContent = pendingCount.toLocaleString("th-TH");
    el.statDone.textContent = doneCount.toLocaleString("th-TH");
  }

  function renderCalendar() {
    el.iosCalendarCard.classList.toggle("hidden", !state.calendarVisible);
    if (!state.calendarVisible) return;

    const year = state.viewYear;
    const month = state.viewMonth;
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayISO = toISODate(new Date());

    // Build day -> bouquet counts:
    // 🌷 toMake = counted on prepDateISO (วันที่อัปเดตช่อ, fallback dateISO) when work not done
    // 🚚 toDeliver = counted on dateISO (วันที่รับ/จัดส่ง) when not yet delivered
    // ✅ delivered = counted on dateISO when delivered
    const ymPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const dayStats = {};
    function ensureDay(iso) {
      if (!dayStats[iso]) {
        dayStats[iso] = { toMake: 0, toDeliver: 0, delivered: 0, orders: 0 };
      }
      return dayStats[iso];
    }

    for (const o of state.orders) {
      const bCount = o.bouquetCount || 1;
      const prepDay = o.prepDateISO || o.dateISO;

      if (prepDay && prepDay.startsWith(ymPrefix) && !isWorkDone(o.workStatus)) {
        const st = ensureDay(prepDay);
        st.toMake += bCount;
        st.orders++;
      }

      if (o.dateISO && o.dateISO.startsWith(ymPrefix)) {
        const st = ensureDay(o.dateISO);
        st.orders++;
        if (o.deliveryStatus !== "ส่งแล้ว") {
          st.toDeliver += bCount;
        } else {
          st.delivered += bCount;
        }
      }
    }

    let cellsHtml = "";
    for (let i = 0; i < firstDayOfWeek; i++) {
      cellsHtml += `<div class="cal-day"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      const info = dayStats[iso];
      const totalForDay = info ? info.orders : 0;
      const isSelected = state.selectedDate === iso;
      const isToday = iso === todayISO;

      let cellClasses =
        "cal-day flex flex-col items-center justify-center p-1 cursor-pointer select-none ";
      if (isSelected) {
        cellClasses += "cal-day-selected font-semibold ";
      } else if (isToday) {
        cellClasses += "cal-day-today font-semibold text-blush-500 ";
      } else if (totalForDay > 0) {
        cellClasses += "bg-warm/90 hover:bg-blush-50 text-ink font-medium ";
      } else {
        cellClasses += "hover:bg-warm text-ink-muted ";
      }

      // 3-color bouquet count pills: Peach (ต้องจัด), Blue (เสร็จแล้วรอส่ง), Mint (ส่งแล้ว)
      let dotsHtml = `<div class="mt-1 flex items-center justify-center gap-0.5 flex-wrap min-h-[14px]">`;
      if (info) {
        if (info.toMake > 0) {
          dotsHtml += `<span title="ต้องจัด ${info.toMake} ช่อ" class="inline-flex items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none h-3.5 ${
            isSelected
              ? "bg-white/25 text-white"
              : "bg-peach-100 text-peach-700"
          }">${info.toMake}</span>`;
        }
        if (info.toDeliver > 0) {
          dotsHtml += `<span title="จัดเสร็จรอส่ง ${info.toDeliver} ช่อ" class="inline-flex items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none h-3.5 ${
            isSelected
              ? "bg-white/25 text-white"
              : "badge-delivery-pending"
          }">🚚${info.toDeliver}</span>`;
        }
        if (info.delivered > 0) {
          dotsHtml += `<span title="ส่งแล้ว ${info.delivered} ช่อ" class="inline-flex items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none h-3.5 ${
            isSelected
              ? "bg-white/25 text-white"
              : "bg-mint-100 text-mint-700"
          }">✓${info.delivered}</span>`;
        }
      }
      dotsHtml += `</div>`;

      cellsHtml += `
        <button type="button" data-cal-date="${iso}" class="${cellClasses}">
          <span class="text-xs sm:text-sm leading-none">${d}</span>
          ${dotsHtml}
        </button>
      `;
    }

    el.calendarGrid.innerHTML = cellsHtml;

    if (state.selectedDate) {
      const sInfo = dayStats[state.selectedDate] || {
        toMake: 0,
        toDeliver: 0,
        delivered: 0,
        orders: 0,
      };
      el.selectedDateText.textContent = `📅 ${formatThaiDateLong(
        state.selectedDate
      )} — 🌷 ต้องจัด ${sInfo.toMake} ช่อ • 🚚 รอส่ง ${
        sInfo.toDeliver
      } ช่อ • ✅ ส่งแล้ว ${sInfo.delivered} ช่อ`;
      el.selectedDateBar.classList.remove("hidden");
    } else {
      el.selectedDateBar.classList.add("hidden");
    }
  }

  function renderFilterControls() {
    document.querySelectorAll(".filter-tab").forEach((btn) => {
      const active = btn.dataset.filter === state.filter;
      btn.className = active
        ? "filter-tab touch-target rounded-xl px-4 py-2 text-sm font-medium bg-blush-400 text-white shadow-sm transition"
        : "filter-tab touch-target rounded-xl px-4 py-2 text-sm font-medium text-ink-muted hover:bg-blush-50 hover:text-ink transition";
    });

    document.querySelectorAll(".pay-filter-chip").forEach((btn) => {
      const active = btn.dataset.payFilter === state.payFilter;
      btn.className = active
        ? "pay-filter-chip shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium bg-ink text-white shadow-sm transition"
        : "pay-filter-chip shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium bg-white border border-blush-200/70 text-ink-muted hover:bg-blush-50 transition";
    });

    document.querySelectorAll(".del-filter-chip").forEach((btn) => {
      const active = btn.dataset.delFilter === state.delFilter;
      btn.className = active
        ? "del-filter-chip shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium bg-blue-600 text-white shadow-sm transition"
        : "del-filter-chip shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium bg-white border border-blush-200/70 text-ink-muted hover:bg-blue-50 transition";
    });
  }

  function getPayBadgeClass(payStatus) {
    if (payStatus === PAY_PAID) return "badge-pay-paid";
    if (payStatus === PAY_PARTIAL) return "badge-pay-partial";
    return "badge-pay-unpaid";
  }

  function renderOrdersGrid() {
    const filtered = getFilteredOrders();
    const scopedCount = getOrdersInActiveScope().length;
    el.resultInfo.textContent = `แสดง ${filtered.length} จาก ${scopedCount} ออเดอร์`;

    if (filtered.length === 0) {
      el.ordersGrid.classList.add("hidden");
      el.emptyState.classList.remove("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");
    el.ordersGrid.classList.remove("hidden");

    el.ordersGrid.innerHTML = filtered.map(buildOrderCardHtml).join("");
  }

  function buildOrderCardHtml(o) {
    const done = isWorkDone(o.workStatus);
    const delivered = o.deliveryStatus === "ส่งแล้ว";
    const isToggling = state.togglingRow === o.rowIndex;
    const isTogglingDelivery = state.togglingDeliveryRow === o.rowIndex;
    const statusBadgeClass = done ? "badge-done" : "badge-pending";
    const statusDotClass = done ? "bg-mint-700" : "bg-peach-700";
    const payBadgeClass = getPayBadgeClass(o.paymentStatus);
    const delBadgeClass = delivered
      ? "badge-delivery-done"
      : "badge-delivery-pending";
    const remaining = Math.max(0, (o.totalAmount || 0) - (o.paidAmount || 0));

    const displayDate = formatThaiDateDisplay(o.dateISO, o.dateRaw);
    const deliverySummary = [
      o.deliveryType,
      o.deliveryPlace ? `• ${o.deliveryPlace}` : "",
      o.deliveryTime ? `(${o.deliveryTime} น.)` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const bouquetsHtml = o.bouquets
      .slice(0, 3)
      .map(
        (b, idx) => `
        <div class="rounded-xl bg-warm/90 px-3 py-2 text-xs sm:text-sm text-ink/90 leading-relaxed">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${o.bouquets.length > 1
            ? `<span class="text-[11px] font-semibold text-blush-500">ช่อ ${idx + 1
            }</span>`
            : ""
          }
            ${b.size
            ? `<span class="rounded-lg bg-blush-100 px-2 py-0.5 text-[11px] font-semibold text-blush-500">${escapeHtml(
              b.size
            )}</span>`
            : ""
          }
          </div>
          <p class="mt-0.5 line-clamp-2">${escapeHtml(b.detail || "-")}</p>
          ${b.card
            ? `<p class="mt-0.5 text-[11px] text-ink-muted">💌 การ์ด: ${escapeHtml(
              b.card
            )}</p>`
            : ""
          }
        </div>
      `
      )
      .join("");

    const extraBouquetsNote =
      o.bouquets.length > 3
        ? `<p class="text-xs text-blush-500 font-medium">+ อีก ${o.bouquets.length - 3
        } ช่อ (กดดูรายละเอียด)</p>`
        : "";

    const toggleBtnClass = done
      ? "bg-warm text-ink-muted hover:bg-peach-100/70 hover:text-peach-700 border border-blush-200/50"
      : "bg-mint-100 text-mint-700 hover:bg-emerald-200/70 border border-emerald-200/70";

    return `
      <article
        class="order-card flex flex-col justify-between rounded-2xl p-4 sm:p-5 cursor-pointer"
        data-open-detail="${o.rowIndex}"
      >
        <div>
          <!-- Top Badges: Work Status + Payment Status + Channel -->
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadgeClass}">
                <span class="h-1.5 w-1.5 rounded-full ${statusDotClass}"></span>
                ${escapeHtml(o.workStatus)}
              </span>
              <button
                type="button"
                data-open-payment="${o.rowIndex}"
                title="กดเพื่ออัปเดตการจ่ายเงิน"
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${payBadgeClass} hover:opacity-85 transition"
              >
                💳 ${escapeHtml(o.paymentStatus)}
              </button>
              <button
                type="button"
                data-toggle-delivery="${o.rowIndex}"
                title="กดเพื่อสลับสถานะจัดส่ง"
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${delBadgeClass} hover:opacity-85 transition"
              >
                ${delivered ? "✅ ส่งแล้ว" : "🚚 รอส่ง"}
              </button>
            </div>
            <div class="flex items-center gap-1.5 text-[11px]">
              ${o.contactChannel
        ? `<span class="rounded-full bg-lavender-100/80 px-2 py-0.5 font-medium text-lavender-700">${escapeHtml(
          o.contactChannel
        )}</span>`
        : ""
      }
              <span class="font-medium text-ink-muted">${escapeHtml(
        o.orderId
      )}</span>
            </div>
          </div>

          <!-- Customer Name & Bouquet Count -->
          <div class="mt-2.5 flex items-baseline justify-between gap-2">
            <h3 class="text-base font-semibold text-ink leading-snug">
              ${escapeHtml(o.customerName)}
            </h3>
            <span class="shrink-0 rounded-lg bg-blush-50 px-2 py-0.5 text-[11px] font-semibold text-blush-500">
              💐 ${o.bouquetCount} ช่อ
            </span>
          </div>

          <!-- Date & Time & Delivery (Separated cleanly) -->
          ${
            displayDate || o.deliveryTime || deliverySummary
              ? `
              <div class="mt-2 space-y-1 text-xs text-ink-muted">
                ${
                  displayDate || o.deliveryTime
                    ? `<div class="flex items-center gap-2 flex-wrap">
                        ${
                          displayDate
                            ? `<span class="whitespace-nowrap font-medium text-ink">📅 ${escapeHtml(
                                displayDate
                              )}</span>`
                            : ""
                        }
                        ${
                          o.deliveryTime
                            ? `<span class="whitespace-nowrap rounded-lg bg-blush-50 px-2 py-0.5 font-medium text-blush-500">⏰ ${escapeHtml(
                                o.deliveryTime
                              )} น.</span>`
                            : ""
                        }
                      </div>`
                    : ""
                }
                ${
                  o.deliveryType || o.deliveryPlace
                    ? `<div class="break-words leading-snug">🚚 <span class="font-medium text-ink">${escapeHtml(
                        o.deliveryType || ""
                      )}</span>${
                        o.deliveryPlace
                          ? ` • ${escapeHtml(o.deliveryPlace)}`
                          : ""
                      }</div>`
                    : ""
                }
                ${
                  o.prepDateISO
                    ? `<div class="flex items-center gap-1.5 flex-wrap text-lavender-700">
                        <span class="whitespace-nowrap font-medium">🌷 อัปเดตช่อ: ${escapeHtml(
                          formatThaiDateDisplay(o.prepDateISO)
                        )}</span>
                        ${
                          o.prepTime
                            ? `<span class="whitespace-nowrap rounded-md bg-lavender-100/70 px-1.5 py-0.5 text-[11px] font-medium">${escapeHtml(
                                o.prepTime
                              )} น.</span>`
                            : ""
                        }
                      </div>`
                    : ""
                }
              </div>
            `
              : ""
          }

          <!-- Bouquets List -->
          <div class="mt-3 space-y-1.5">
            ${bouquetsHtml}
            ${extraBouquetsNote}
          </div>

          <!-- Payment Numbers Summary -->
          <div class="mt-3 flex items-center justify-between gap-2 rounded-xl bg-blush-50/50 px-3 py-2 text-xs flex-wrap">
            <span class="text-ink-muted whitespace-nowrap">
              ยอด <strong class="text-ink">${formatMoney(o.totalAmount)}</strong>
              • จ่ายแล้ว <strong class="text-mint-700">${formatMoney(
        o.paidAmount
      )}</strong>
            </span>
            ${remaining > 0
        ? `<span class="whitespace-nowrap font-semibold text-rose-600">ค้าง ${formatMoney(
          remaining
        )}</span>`
        : o.totalAmount > 0
          ? `<span class="whitespace-nowrap font-semibold text-mint-700">ครบแล้ว ✓</span>`
          : ""
      }
          </div>
          ${
            o.updatedAt
              ? `<p class="mt-2 text-[11px] text-ink-muted/80">🕒 อัปเดตช่อล่าสุด: ${escapeHtml(
                  o.updatedAt
                )}</p>`
              : ""
          }
        </div>

        <!-- Card Actions -->
        <div class="mt-3.5 flex items-center gap-1.5 pt-3 border-t border-blush-100/80">
          <button
            type="button"
            data-toggle-status="${o.rowIndex}"
            ${isToggling ? "disabled" : ""}
            class="touch-target flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium transition active:scale-[0.98] disabled:opacity-60 ${toggleBtnClass}"
          >
            ${
              isToggling
                ? `<span>กำลังอัปเดต...</span>`
                : `<span>${done ? "↺ ยังไม่ทำ" : "✓ จัดเสร็จ"}</span>`
            }
          </button>

          <button
            type="button"
            data-toggle-delivery="${o.rowIndex}"
            ${isTogglingDelivery ? "disabled" : ""}
            class="touch-target flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium transition active:scale-[0.98] disabled:opacity-60 ${
              delivered
                ? "bg-warm text-ink-muted border border-blush-200/50 hover:bg-blue-50 hover:text-blue-700"
                : "badge-delivery-pending border border-blue-200/70 hover:bg-blue-200/70"
            }"
          >
            ${
              isTogglingDelivery
                ? `<span>อัปเดต...</span>`
                : `<span>${delivered ? "↺ รอส่ง" : "🚚 ส่งแล้ว"}</span>`
            }
          </button>

          <button
            type="button"
            data-open-payment="${o.rowIndex}"
            class="touch-target inline-flex items-center justify-center rounded-xl bg-lavender-100/80 px-2.5 py-2 text-xs font-medium text-lavender-700 hover:bg-lavender-100 transition"
          >
            💳 เงิน
          </button>
        </div>
      </article>
    `;
  }

  // =========================================================================
  // Detail Sheet
  // =========================================================================

  function openDetailSheet(rowIndex) {
    const order = state.orders.find((o) => o.rowIndex === Number(rowIndex));
    if (!order) return;
    state.activeDetailRow = order.rowIndex;
    renderDetailContent(order);
    el.detailSheet.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function renderDetailContent(o) {
    const done = isWorkDone(o.workStatus);
    const remaining = Math.max(0, (o.totalAmount || 0) - (o.paidAmount || 0));

    el.detailStatusBadge.className = `inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${done ? "badge-done" : "badge-pending"
      }`;
    el.detailStatusBadge.textContent = o.workStatus;

    el.detailPayBadge.className = `inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${getPayBadgeClass(
      o.paymentStatus
    )}`;
    el.detailPayBadge.textContent = `💳 ${o.paymentStatus}`;

    const delivered = o.deliveryStatus === "ส่งแล้ว";
    el.detailDeliveryBadge.className = `inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
      delivered ? "badge-delivery-done" : "badge-delivery-pending"
    }`;
    el.detailDeliveryBadge.textContent = delivered ? "✅ ส่งแล้ว" : "🚚 รอส่ง";

    el.detailOrderId.textContent = o.orderId;
    el.detailTitle.textContent = `${o.customerName} (${o.bouquetCount} ช่อ)`;

    const bouquetsDetailHtml = o.bouquets
      .map(
        (b, idx) => `
        <div class="rounded-2xl bg-blush-50/70 p-3.5 border border-blush-200/50">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-blush-500">💐 ช่อที่ ${idx + 1
          }</span>
            ${b.size
            ? `<span class="rounded-lg bg-white px-2.5 py-0.5 text-xs font-semibold text-ink">${escapeHtml(
              b.size
            )}</span>`
            : ""
          }
          </div>
          <p class="mt-1.5 text-sm text-ink leading-relaxed">${escapeHtml(
            b.detail || "-"
          )}</p>
          ${b.card
            ? `<p class="mt-1 text-xs text-ink-muted">💌 การ์ด: <span class="text-ink">${escapeHtml(
              b.card
            )}</span></p>`
            : ""
          }
        </div>
      `
      )
      .join("");

    el.detailBody.innerHTML = `
      <div class="grid grid-cols-2 gap-2.5">
        <div class="rounded-2xl bg-warm/80 px-3.5 py-2.5">
          <div class="text-[11px] text-ink-muted">วันที่รับ</div>
          <div class="mt-0.5 text-sm font-medium text-ink">${escapeHtml(
      o.dateISO ? formatThaiDateLong(o.dateISO) : o.dateRaw || "-"
    )}</div>
        </div>
        <div class="rounded-2xl bg-warm/80 px-3.5 py-2.5">
          <div class="text-[11px] text-ink-muted">ช่องทางติดต่อ</div>
          <div class="mt-0.5 text-sm font-medium text-ink">${escapeHtml(
      o.contactChannel || "-"
    )}</div>
        </div>
      </div>

      <div class="rounded-2xl bg-warm/80 px-3.5 py-2.5 space-y-1">
        <div class="text-[11px] text-ink-muted">การจัดส่ง / รับสินค้า</div>
        <div class="text-sm font-medium text-ink">🚚 ${escapeHtml(
          o.deliveryType || "-"
        )}${o.deliveryTime ? ` • เวลา ${escapeHtml(o.deliveryTime)} น.` : ""}</div>
        ${
          o.deliveryPlace
            ? `<div class="text-xs text-ink-muted">📍 ${escapeHtml(
                o.deliveryPlace
              )}</div>`
            : ""
        }
      </div>

      <div class="space-y-2">
        <div class="text-xs font-semibold text-ink">รายการช่อดอกไม้ (${o.bouquets.length
      } ช่อ)</div>
        ${bouquetsDetailHtml}
      </div>

      <div class="rounded-2xl bg-warm/90 p-3.5 border border-blush-100 space-y-1.5 text-sm">
        <div class="flex justify-between">
          <span class="text-ink-muted">ยอดรวมทั้งหมด</span>
          <strong class="text-ink">${formatMoney(o.totalAmount)}</strong>
        </div>
        <div class="flex justify-between">
          <span class="text-ink-muted">จ่ายแล้ว</span>
          <strong class="text-mint-700">${formatMoney(o.paidAmount)}</strong>
        </div>
        <div class="flex justify-between border-t border-blush-200/50 pt-1.5">
          <span class="text-ink-muted">คงเหลือค้างชำระ</span>
          <strong class="${remaining > 0 ? "text-rose-600" : "text-mint-700"
      }">${formatMoney(remaining)}</strong>
        </div>
      </div>

      ${o.note
        ? `<div class="rounded-2xl bg-warm/80 px-3.5 py-2.5"><div class="text-[11px] text-ink-muted">หมายเหตุ</div><div class="mt-0.5 text-sm text-ink break-words">${escapeHtml(
          o.note
        )}</div></div>`
        : ""
      }
      ${
        o.updatedAt
          ? `<div class="rounded-2xl bg-blush-50/50 px-3.5 py-2 text-xs text-ink-muted">🕒 อัปเดตช่อล่าสุด: <strong class="text-ink">${escapeHtml(
              o.updatedAt
            )}</strong></div>`
          : ""
      }
    `;

    const isToggling = state.togglingRow === o.rowIndex;
    el.btnDetailToggle.disabled = isToggling;
    el.btnDetailToggle.className = `touch-target sm:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-medium transition active:scale-[0.98] disabled:opacity-60 ${
      done
        ? "bg-peach-100 text-peach-700 hover:bg-amber-200/70"
        : "bg-mint-100 text-mint-700 hover:bg-emerald-200/70"
    }`;
    el.btnDetailToggle.textContent = isToggling
      ? "กำลังอัปเดต..."
      : done
      ? "↺ ยังไม่ทำ"
      : "✓ จัดเสร็จ";

    const isTogglingDel = state.togglingDeliveryRow === o.rowIndex;
    el.btnDetailDelivery.disabled = isTogglingDel;
    el.btnDetailDelivery.className = `touch-target sm:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-medium transition active:scale-[0.98] disabled:opacity-60 ${
      delivered
        ? "bg-warm text-ink-muted border border-blush-200"
        : "badge-delivery-pending hover:bg-blue-200/70"
    }`;
    el.btnDetailDelivery.textContent = isTogglingDel
      ? "กำลังอัปเดต..."
      : delivered
      ? "↺ เปลี่ยนเป็นรอส่ง"
      : "🚚 ส่งแล้ว";
  }

  function closeDetailSheet() {
    el.detailSheet.classList.remove("open");
    state.activeDetailRow = null;
    if (
      !el.formSheet.classList.contains("open") &&
      !el.paymentSheet.classList.contains("open")
    ) {
      document.body.style.overflow = "";
    }
  }

  // =========================================================================
  // Quick Payment Update Sheet
  // =========================================================================

  function openPaymentSheet(rowIndex) {
    const order = state.orders.find((o) => o.rowIndex === Number(rowIndex));
    if (!order) return;

    state.activePaymentOrder = order;
    state.paymentSelectedStatus = order.paymentStatus || PAY_UNPAID;

    el.paymentSheetCustomer.textContent = `${order.customerName} (${order.orderId})`;
    el.payTotalInput.value = order.totalAmount || "";
    el.payPaidInput.value = order.paidAmount || 0;

    updatePaymentSheetUI();
    el.paymentSheet.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function updatePaymentSheetUI() {
    const total = Number(el.payTotalInput.value) || 0;
    const paid = Number(el.payPaidInput.value) || 0;
    const remaining = Math.max(0, total - paid);
    el.payRemainingPreview.textContent = formatMoney(remaining);
    el.payRemainingPreview.className =
      remaining > 0 ? "font-bold text-rose-600" : "font-bold text-mint-700";

    document.querySelectorAll(".quick-pay-btn").forEach((btn) => {
      const val = btn.dataset.quickPay;
      const active = val === state.paymentSelectedStatus;
      if (active) {
        const activeStyle =
          val === PAY_PAID
            ? "bg-mint-100 border-emerald-400 text-mint-700 font-semibold"
            : val === PAY_PARTIAL
              ? "bg-amber-100 border-amber-400 text-amber-800 font-semibold"
              : "bg-rose-100 border-rose-400 text-rose-800 font-semibold";
        btn.className = `quick-pay-btn touch-target rounded-2xl border-2 px-2 py-2.5 text-xs transition ${activeStyle}`;
      } else {
        btn.className =
          "quick-pay-btn touch-target rounded-2xl border border-blush-200 bg-white px-2 py-2.5 text-xs text-ink-muted hover:bg-warm transition";
      }
    });
  }

  function closePaymentSheet() {
    if (state.saving) return;
    el.paymentSheet.classList.remove("open");
    state.activePaymentOrder = null;
    if (
      !el.detailSheet.classList.contains("open") &&
      !el.formSheet.classList.contains("open")
    ) {
      document.body.style.overflow = "";
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    if (!state.activePaymentOrder) return;

    const targetOrder = state.activePaymentOrder;
    const total = Number(el.payTotalInput.value) || 0;
    const paid = Number(el.payPaidInput.value) || 0;
    const payStatus = computePayStatus(total, paid, state.paymentSelectedStatus);

    // Snapshot for rollback if network fails
    const prev = {
      totalAmount: targetOrder.totalAmount,
      paidAmount: targetOrder.paidAmount,
      paymentStatus: targetOrder.paymentStatus,
    };

    // 0ms Instant Optimistic UI Update!
    targetOrder.totalAmount = total;
    targetOrder.paidAmount = paid;
    targetOrder.paymentStatus = payStatus;
    saveOrdersCache();
    closePaymentSheet();
    renderAll();
    if (state.activeDetailRow === targetOrder.rowIndex) {
      renderDetailContent(targetOrder);
    }
    showToast(`อัปเดตการจ่ายเงิน "${payStatus}" แล้ว`, "success");

    // Sync to Google Sheet in background (no waiting!)
    setSyncIndicator(1);
    const payPayload = state.headers.includes("ยอดรวม")
      ? {
          "ยอดรวม": total,
          "จ่ายแล้ว": paid,
          "สถานะการจ่ายเงิน": payStatus,
        }
      : {
          "ชำระเงิน":
            payStatus === PAY_PAID
              ? `ยอด ${total} จ่ายครบแล้ว ${paid}`
              : payStatus === PAY_PARTIAL
                ? `ยอด ${total} จ่ายแล้ว ${paid}`
                : `ยอด ${total} ยังไม่จ่าย`,
        };

    apiPost({
      action: "updateOrder",
      rowIndex: targetOrder.rowIndex,
      data: payPayload,
    })
      .catch((err) => {
        console.error("updatePayment error:", err);
        Object.assign(targetOrder, prev);
        saveOrdersCache();
        renderAll();
        if (state.activeDetailRow === targetOrder.rowIndex) {
          renderDetailContent(targetOrder);
        }
        showToast("บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
      })
      .finally(() => setSyncIndicator(-1));
  }

  // =========================================================================
  // Create / Edit Order Form (Multi-Bouquet + Friendly Date Picker)
  // =========================================================================

  function openFormSheet(orderToEdit = null) {
    state.editingOrder = orderToEdit;
    const isEdit = Boolean(orderToEdit);

    el.formTitle.textContent = isEdit
      ? `แก้ไขออเดอร์ ${orderToEdit.orderId}`
      : "เพิ่มออเดอร์ใหม่";
    el.saveBtnText.textContent = isEdit ? "บันทึกการแก้ไข" : "บันทึกออเดอร์";

    if (isEdit) {
      el.fCustomer.value = orderToEdit.customerName || "";
      // Ensure existing legacy channel option is selectable if not in the 6 standard channels
      const ch = orderToEdit.contactChannel || "Line ร้าน";
      const hasOpt = Array.from(el.fChannel.options).some((o) => o.value === ch);
      if (!hasOpt && ch) {
        const opt = document.createElement("option");
        opt.value = ch;
        opt.textContent = ch;
        el.fChannel.appendChild(opt);
      }
      el.fChannel.value = ch;
      el.fDate.value = orderToEdit.dateISO || "";
      ensureSelectOption(el.fTime, orderToEdit.deliveryTime || "", `⏰ ${orderToEdit.deliveryTime} น.`);
      el.fPrepDate.value = orderToEdit.prepDateISO || orderToEdit.dateISO || "";
      ensureSelectOption(el.fPrepTime, orderToEdit.prepTime || "", `⏰ ${orderToEdit.prepTime} น.`);
      state.formDeliveryType = orderToEdit.deliveryType || "จัดส่งเอง";
      el.fDeliveryPlace.value = orderToEdit.deliveryPlace || "";
      el.fDeliveryStatus.value = orderToEdit.deliveryStatus || "รอส่ง";
      el.fTotal.value = orderToEdit.totalAmount || "";
      el.fPaid.value = orderToEdit.paidAmount || 0;
      el.fStatus.value = isWorkDone(orderToEdit.workStatus)
        ? STATUS_DONE
        : STATUS_PENDING;
      el.fNote.value = orderToEdit.note || "";
      state.formPayStatus = orderToEdit.paymentStatus || PAY_UNPAID;
      state.formBouquets = orderToEdit.bouquets.map((b) => ({ ...b }));
    } else {
      el.fCustomer.value = "";
      el.fChannel.value = "Line ร้าน";
      const initDate = state.selectedDate || getOffsetISO(0);
      el.fDate.value = initDate;
      el.fTime.value = "";
      el.fPrepDate.value = initDate;
      el.fPrepTime.value = "";
      state.formDeliveryType = "จัดส่งเอง";
      el.fDeliveryPlace.value = "";
      el.fDeliveryStatus.value = "รอส่ง";
      el.fTotal.value = "";
      el.fPaid.value = 0;
      el.fStatus.value = STATUS_PENDING;
      el.fNote.value = "";
      state.formPayStatus = PAY_UNPAID;
      state.formBouquets = [{ size: "", detail: "", card: "" }];
    }

    renderFormBouquets();
    updateFormDeliveryUI();
    updateFormPaymentUI();
    el.formSheet.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function updateFormDeliveryUI() {
    const t = state.formDeliveryType;
    document.querySelectorAll(".form-delivery-btn").forEach((btn) => {
      const active = btn.dataset.formDelivery === t;
      btn.className = active
        ? "form-delivery-btn touch-target rounded-xl border-2 border-blush-400 bg-blush-100/80 px-2.5 py-2 text-xs font-semibold text-blush-500 transition"
        : "form-delivery-btn touch-target rounded-xl border border-blush-200 bg-white px-2.5 py-2 text-xs font-medium text-ink-muted hover:bg-warm transition";
    });

    if (t === "มารับเอง") {
      el.fDeliveryPlaceLabel.textContent = "สถานที่รับสินค้า";
      if (!el.fDeliveryPlace.value.trim()) {
        el.fDeliveryPlace.value = "ที่บ้านโนนม่วง";
      }
      el.fDeliveryPlace.placeholder = "ที่บ้านโนนม่วง";
    } else if (t === "ส่ง EMS") {
      el.fDeliveryPlaceLabel.textContent = "ที่อยู่จัดส่ง EMS / เลขพัสดุ";
      if (el.fDeliveryPlace.value.trim() === "ที่บ้านโนนม่วง") {
        el.fDeliveryPlace.value = "";
      }
      el.fDeliveryPlace.placeholder = "ระบุที่อยู่จัดส่งไปรษณีย์ EMS...";
    } else if (t === "ส่งแกร็ป") {
      el.fDeliveryPlaceLabel.textContent = "ส่งแกร็ปที่ไหน";
      if (el.fDeliveryPlace.value.trim() === "ที่บ้านโนนม่วง") {
        el.fDeliveryPlace.value = "";
      }
      el.fDeliveryPlace.placeholder = "ระบุจุดหมายส่ง Grab...";
    } else {
      el.fDeliveryPlaceLabel.textContent = "จัดส่งเองที่ไหน";
      if (el.fDeliveryPlace.value.trim() === "ที่บ้านโนนม่วง") {
        el.fDeliveryPlace.value = "";
      }
      el.fDeliveryPlace.placeholder = "ระบุสถานที่จัดส่ง (เช่น หลังมอ, กังสดาล)...";
    }
  }

  function renderFormBouquets() {
    el.bouquetsContainer.innerHTML = state.formBouquets
      .map(
        (b, idx) => `
        <div class="rounded-2xl bg-warm/80 p-3.5 border border-blush-200/60 space-y-2.5" data-bouquet-idx="${idx}">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-blush-500">💐 ช่อที่ ${idx + 1
          }</span>
            ${state.formBouquets.length > 1
            ? `<button type="button" data-remove-bouquet="${idx}" class="rounded-lg bg-white px-2 py-1 text-[11px] text-rose-500 border border-rose-200 hover:bg-rose-50">ลบช่อนี้</button>`
            : ""
          }
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              data-b-field="size"
              data-b-idx="${idx}"
              value="${escapeHtml(b.size)}"
              placeholder="ขนาด / งบ (เช่น S, M, ML PLUS, งบ 500)"
              class="touch-target w-full rounded-xl border border-blush-200/80 bg-white px-3 py-2 text-sm text-ink focus:border-blush-400 focus:outline-none"
            />
            <input
              type="text"
              data-b-field="card"
              data-b-idx="${idx}"
              value="${escapeHtml(b.card)}"
              placeholder="การ์ด (เช่น ฝากข้อความ, Congrat)"
              class="touch-target w-full rounded-xl border border-blush-200/80 bg-white px-3 py-2 text-sm text-ink focus:border-blush-400 focus:outline-none"
            />
          </div>
          <textarea
            rows="2"
            data-b-field="detail"
            data-b-idx="${idx}"
            placeholder="รายละเอียดดอกไม้ โทนสี กระดาษห่อ โฟม ติดเพชร..."
            class="w-full rounded-xl border border-blush-200/80 bg-white px-3 py-2 text-sm text-ink focus:border-blush-400 focus:outline-none resize-y"
          >${escapeHtml(b.detail)}</textarea>
        </div>
      `
      )
      .join("");
  }

  function updateFormPaymentUI() {
    const total = Number(el.fTotal.value) || 0;
    const paid = Number(el.fPaid.value) || 0;
    const remaining = Math.max(0, total - paid);
    el.fRemaining.textContent = formatMoney(remaining);
    el.fRemaining.className =
      remaining > 0 ? "text-rose-600" : "text-mint-700";

    document.querySelectorAll(".form-pay-btn").forEach((btn) => {
      const val = btn.dataset.formPay;
      const active = val === state.formPayStatus;
      if (active) {
        const style =
          val === PAY_PAID
            ? "bg-mint-100 border-emerald-400 text-mint-700 font-semibold"
            : val === PAY_PARTIAL
              ? "bg-amber-100 border-amber-400 text-amber-800 font-semibold"
              : "bg-rose-100 border-rose-400 text-rose-800 font-semibold";
        btn.className = `form-pay-btn touch-target rounded-xl border-2 px-2 py-2 text-xs transition ${style}`;
      } else {
        btn.className =
          "form-pay-btn touch-target rounded-xl border border-blush-200 bg-white px-2 py-2 text-xs text-ink-muted hover:bg-warm transition";
      }
    });
  }

  function closeFormSheet() {
    if (state.saving) return;
    el.formSheet.classList.remove("open");
    state.editingOrder = null;
    if (
      !el.detailSheet.classList.contains("open") &&
      !el.paymentSheet.classList.contains("open")
    ) {
      document.body.style.overflow = "";
    }
  }

  async function handleOrderFormSubmit(e) {
    e.preventDefault();
    if (state.saving) return;

    const customerName = el.fCustomer.value.trim();
    if (!customerName) {
      showToast("กรุณากรอกชื่อลูกค้า", "error");
      el.fCustomer.focus();
      return;
    }

    const validBouquets = state.formBouquets.filter(
      (b) => b.size.trim() || b.detail.trim() || b.card.trim()
    );
    const bouquetsToSave =
      validBouquets.length > 0
        ? validBouquets
        : [{ size: "", detail: "-", card: "" }];

    const total = Number(el.fTotal.value) || 0;
    const paid = Number(el.fPaid.value) || 0;
    const payStatus = computePayStatus(total, paid, state.formPayStatus);
    const dateISO = el.fDate.value.trim();
    const selectedTime = el.fTime.value.trim();
    const prepDateISO = el.fPrepDate.value.trim();
    const prepTime = el.fPrepTime.value.trim();
    const nowTimestamp = formatNowThaiTimestamp();

    const first = bouquetsToSave[0];
    const combinedDetails =
      bouquetsToSave.length === 1
        ? first.detail
        : serializeBouquets(bouquetsToSave);
    const placeCell = serializeDeliveryPlaceCell({
      place: el.fDeliveryPlace.value.trim(),
      time: selectedTime,
      prepDateISO,
      prepTime,
    });
    const fullDeliveryStr = serializeDeliveryInfo({
      type: state.formDeliveryType,
      place: el.fDeliveryPlace.value.trim(),
      time: selectedTime,
      status: el.fDeliveryStatus.value,
      prepDateISO,
      prepTime,
    });

    // Write directly to whatever exact headers exist in the user's live Google Sheet!
    const payloadData = {
      "ชื่อลูกค้า": customerName,
      "ช่องทางติดต่อ": el.fChannel.value.trim(),
      "วันที่รับ": dateISO,
      "เวลา": selectedTime,
      "วันที่อัพเดท": prepDateISO,
      "เวลาอัพเดท": prepTime,
      "ช่อsize":
        bouquetsToSave.length === 1
          ? first.size
          : `${bouquetsToSave.length} ช่อ`,
      "จำนวนช่อ": bouquetsToSave.length,
      "ออเดอร์ (ลักษณะคำสั่งซื้อ)": combinedDetails,
      "รายการช่อ": serializeBouquets(bouquetsToSave),
      "การ์ด": first.card || "",
      "รูปแบบการจัดส่ง": state.formDeliveryType,
      "สถานที่/เวลาจัดส่ง": placeCell,
      "วิธีจัดส่ง/สถานที่": fullDeliveryStr,
      "เวลา/วิธีจัดส่ง": fullDeliveryStr,
      "จัดส่ง/รับเอง เวลา": fullDeliveryStr,
      "สถานะการจัดส่ง": el.fDeliveryStatus.value,
      "ยอดรวม": total,
      "จ่ายแล้ว": paid,
      "สถานะการจ่ายเงิน": payStatus,
      "ชำระเงิน":
        payStatus === PAY_PAID
          ? `ยอด ${total} จ่ายครบแล้ว ${paid}`
          : payStatus === PAY_PARTIAL
            ? `ยอด ${total} จ่ายแล้ว ${paid}`
            : `ยอด ${total} ยังไม่จ่าย`,
      "สถานะงาน": el.fStatus.value,
      "สถานะ": el.fStatus.value,
      "หมายเหตุ": el.fNote.value.trim(),
      "อัปเดตล่าสุด": nowTimestamp,
    };

    // 0ms Instant Optimistic Update for Edit / Create!
    const editTarget = state.editingOrder;
    const channelVal = el.fChannel.value.trim();
    const deliveryPlaceVal = el.fDeliveryPlace.value.trim();
    const deliveryStatusVal = el.fDeliveryStatus.value;
    const workStatusVal = el.fStatus.value;
    const noteVal = el.fNote.value.trim();

    if (editTarget) {
      const prevSnapshot = { ...editTarget, bouquets: editTarget.bouquets.map((b) => ({ ...b })) };

      editTarget.customerName = customerName;
      editTarget.contactChannel = channelVal;
      editTarget.dateISO = dateISO;
      editTarget.dateRaw = dateISO;
      editTarget.deliveryTime = selectedTime;
      editTarget.prepDateISO = prepDateISO;
      editTarget.prepTime = prepTime;
      editTarget.deliveryType = state.formDeliveryType;
      editTarget.deliveryPlace = deliveryPlaceVal;
      editTarget.deliveryStatus = deliveryStatusVal;
      editTarget.bouquets = bouquetsToSave.map((b) => ({ ...b }));
      editTarget.bouquetCount = bouquetsToSave.length;
      editTarget.totalAmount = total;
      editTarget.paidAmount = paid;
      editTarget.paymentStatus = payStatus;
      editTarget.workStatus = workStatusVal;
      editTarget.note = noteVal;
      editTarget.updatedAt = nowTimestamp;

      saveOrdersCache();
      closeFormSheet();
      renderAll();
      showToast("บันทึกการแก้ไขเรียบร้อยแล้ว", "success");

      setSyncIndicator(1);
      apiPost({
        action: "updateOrder",
        rowIndex: editTarget.rowIndex,
        data: payloadData,
      })
        .catch((err) => {
          console.error("updateOrder error:", err);
          Object.assign(editTarget, prevSnapshot);
          saveOrdersCache();
          renderAll();
          showToast("ซิงก์ข้อมูลไม่สำเร็จ กรุณาลองใหม่", "error");
        })
        .finally(() => setSyncIndicator(-1));
      return;
    }

    // Create new order optimistically!
    const tempRowIndex =
      state.orders.reduce((m, o) => Math.max(m, Number(o.rowIndex) || 1), 1) + 1;
    const newOrderObj = {
      rowIndex: tempRowIndex,
      orderId: `#${state.orders.length + 1}`,
      dateISO,
      dateRaw: dateISO,
      prepDateISO,
      prepTime,
      deliveryMethod: placeCell,
      deliveryType: state.formDeliveryType,
      deliveryPlace: deliveryPlaceVal,
      deliveryTime: selectedTime,
      deliveryStatus: deliveryStatusVal,
      customerName,
      contactChannel: channelVal,
      bouquets: bouquetsToSave.map((b) => ({ ...b })),
      bouquetCount: bouquetsToSave.length,
      totalAmount: total,
      paidAmount: paid,
      paymentStatus: payStatus,
      workStatus: workStatusVal,
      note: noteVal,
      updatedAt: nowTimestamp,
      raw: payloadData,
    };

    state.orders.push(newOrderObj);
    saveOrdersCache();
    closeFormSheet();
    renderAll();
    showToast("เพิ่มออเดอร์ใหม่เรียบร้อยแล้ว", "success");

    setSyncIndicator(1);
    apiPost({ action: "addOrder", data: payloadData })
      .then((res) => {
        if (res && res.rowIndex) {
          newOrderObj.rowIndex = Number(res.rowIndex);
          saveOrdersCache();
        }
      })
      .catch((err) => {
        console.error("addOrder error:", err);
        state.orders = state.orders.filter((o) => o !== newOrderObj);
        saveOrdersCache();
        renderAll();
        showToast("เพิ่มออเดอร์ไม่สำเร็จ กรุณาลองใหม่", "error");
      })
      .finally(() => setSyncIndicator(-1));
  }

  // =========================================================================
  // Instant 0ms Work Status & Delivery Status Toggles (No waiting!)
  // =========================================================================

  function handleToggleStatus(rowIndex) {
    const order = state.orders.find((o) => o.rowIndex === Number(rowIndex));
    if (!order) return;

    const prevStatus = order.workStatus;
    const nextStatus = isWorkDone(order.workStatus) ? STATUS_PENDING : STATUS_DONE;
    const statusColumn = state.headers.includes("สถานะงาน") ? "สถานะงาน" : "สถานะ";

    // Instant 0ms UI update!
    order.workStatus = nextStatus;
    order.updatedAt = formatNowThaiTimestamp();
    saveOrdersCache();
    renderAll();
    if (state.activeDetailRow === order.rowIndex) renderDetailContent(order);
    showToast(`อัปเดตสถานะเป็น "${nextStatus}" แล้ว`, "success");

    setSyncIndicator(1);
    apiPost({
      action: "toggleStatus",
      rowIndex: order.rowIndex,
      status: nextStatus,
      statusColumn,
    })
      .catch((err) => {
        console.error("toggleStatus error:", err);
        order.workStatus = prevStatus;
        saveOrdersCache();
        renderAll();
        if (state.activeDetailRow === order.rowIndex) renderDetailContent(order);
        showToast("เปลี่ยนสถานะไม่สำเร็จ กรุณาลองใหม่", "error");
      })
      .finally(() => setSyncIndicator(-1));
  }

  function handleToggleDelivery(rowIndex) {
    const order = state.orders.find((o) => o.rowIndex === Number(rowIndex));
    if (!order) return;

    const prevDelStatus = order.deliveryStatus;
    const nextDelStatus = order.deliveryStatus === "ส่งแล้ว" ? "รอส่ง" : "ส่งแล้ว";
    const updatedDeliveryStr = serializeDeliveryInfo({
      type: order.deliveryType || "จัดส่งเอง",
      place: order.deliveryPlace || "",
      time: order.deliveryTime || "",
      status: nextDelStatus,
      prepDateISO: order.prepDateISO || "",
      prepTime: order.prepTime || "",
    });
    const nowTimestamp = formatNowThaiTimestamp();

    // Instant 0ms UI update!
    order.deliveryStatus = nextDelStatus;
    order.updatedAt = nowTimestamp;
    saveOrdersCache();
    renderAll();
    if (state.activeDetailRow === order.rowIndex) renderDetailContent(order);
    showToast(`อัปเดตการจัดส่งเป็น "${nextDelStatus}" แล้ว`, "success");

    setSyncIndicator(1);
    const delPayload = state.headers.includes("สถานะการจัดส่ง")
      ? { "สถานะการจัดส่ง": nextDelStatus, "อัปเดตล่าสุด": nowTimestamp }
      : {
          [state.headers.includes("วิธีจัดส่ง/สถานที่")
            ? "วิธีจัดส่ง/สถานที่"
            : state.headers.includes("เวลา/วิธีจัดส่ง")
              ? "เวลา/วิธีจัดส่ง"
              : "จัดส่ง/รับเอง เวลา"]: updatedDeliveryStr,
          "อัปเดตล่าสุด": nowTimestamp,
        };

    apiPost({
      action: "updateOrder",
      rowIndex: order.rowIndex,
      data: delPayload,
    })
      .catch((err) => {
        console.error("toggleDelivery error:", err);
        order.deliveryStatus = prevDelStatus;
        saveOrdersCache();
        renderAll();
        if (state.activeDetailRow === order.rowIndex) renderDetailContent(order);
        showToast("อัปเดตการจัดส่งไม่สำเร็จ กรุณาลองใหม่", "error");
      })
      .finally(() => setSyncIndicator(-1));
  }

  // =========================================================================
  // PIN Lock
  // =========================================================================

  function initPinLock() {
    const requiredPin = String(CONFIG.PIN_CODE || "").trim();
    if (!requiredPin) return false;
    if (sessionStorage.getItem(PIN_SESSION_KEY) === "1") return false;

    el.pinOverlay.classList.remove("hidden");
    el.pinOverlay.classList.add("flex");
    setTimeout(() => el.pinInput.focus(), 100);

    el.pinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (el.pinInput.value.trim() === requiredPin) {
        sessionStorage.setItem(PIN_SESSION_KEY, "1");
        el.pinError.classList.add("hidden");
        el.pinOverlay.classList.add("hidden");
        el.pinOverlay.classList.remove("flex");
        fetchOrders(true);
      } else {
        el.pinError.classList.remove("hidden");
        el.pinInput.value = "";
        el.pinInput.focus();
      }
    });

    return true;
  }

  // =========================================================================
  // Events & Init
  // =========================================================================

  function bindEvents() {
    el.btnRefresh.addEventListener("click", () => fetchOrders(true));
    el.btnRetry.addEventListener("click", () => fetchOrders(true));
    el.btnAddDesktop.addEventListener("click", () => openFormSheet(null));
    el.btnAddMobile.addEventListener("click", () => openFormSheet(null));
    el.btnEmptyAdd.addEventListener("click", () => openFormSheet(null));

    el.btnToggleCalendar.addEventListener("click", () => {
      state.calendarVisible = !state.calendarVisible;
      renderCalendar();
    });

    el.btnResetDemo.addEventListener("click", () => {
      saveDemoRows(createDemoRows());
      fetchOrders(false);
      showToast("รีเซ็ตข้อมูลตัวอย่างแล้ว", "info");
    });

    // Month Navigation
    el.btnPrevMonth.addEventListener("click", () => {
      state.scopeMode = "month";
      state.selectedDate = null;
      if (state.viewMonth === 0) {
        state.viewMonth = 11;
        state.viewYear--;
      } else {
        state.viewMonth--;
      }
      renderAll();
    });

    el.btnNextMonth.addEventListener("click", () => {
      state.scopeMode = "month";
      state.selectedDate = null;
      if (state.viewMonth === 11) {
        state.viewMonth = 0;
        state.viewYear++;
      } else {
        state.viewMonth++;
      }
      renderAll();
    });

    el.btnJumpThisMonth.addEventListener("click", () => {
      const today = new Date();
      state.scopeMode = "month";
      state.viewYear = today.getFullYear();
      state.viewMonth = today.getMonth();
      state.selectedDate = null;
      renderAll();
    });

    el.monthPillsBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-ym]");
      if (!btn) return;
      const [yStr, mStr] = btn.dataset.pickYm.split("-");
      state.scopeMode = "month";
      state.viewYear = parseInt(yStr, 10);
      state.viewMonth = parseInt(mStr, 10) - 1;
      state.selectedDate = null;
      renderAll();
    });

    el.btnViewAllOrders.addEventListener("click", () => {
      state.scopeMode = "all";
      state.selectedDate = null;
      state.filter = "all";
      state.payFilter = "all";
      renderAll();
    });

    el.btnAllPending.addEventListener("click", () => {
      state.scopeMode = "all";
      state.selectedDate = null;
      state.filter = "pending";
      state.payFilter = "all";
      renderAll();
      showToast("แสดงงานที่ยังค้างจัดจากทุกเดือน", "info");
    });

    el.btnAllUnpaid.addEventListener("click", () => {
      state.scopeMode = "all";
      state.selectedDate = null;
      state.filter = "all";
      state.payFilter = "outstanding";
      renderAll();
      showToast("แสดงออเดอร์ที่ยังค้างชำระจากทุกเดือน", "info");
    });

    el.btnToggleScope.addEventListener("click", () => {
      state.scopeMode = state.scopeMode === "all" ? "month" : "all";
      state.selectedDate = null;
      renderAll();
    });

    el.btnCalToday.addEventListener("click", () => {
      const today = new Date();
      state.scopeMode = "month";
      state.viewYear = today.getFullYear();
      state.viewMonth = today.getMonth();
      state.selectedDate = toISODate(today);
      renderAll();
    });

    el.calendarGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cal-date]");
      if (!btn) return;
      const iso = btn.dataset.calDate;
      state.scopeMode = "month";
      state.selectedDate = state.selectedDate === iso ? null : iso;
      renderAll();
    });

    el.btnClearDate.addEventListener("click", () => {
      state.selectedDate = null;
      renderAll();
    });

    // Filters
    document.querySelectorAll(".filter-tab, [data-summary-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filter || btn.dataset.summaryFilter;
        renderAll();
      });
    });

    document.querySelectorAll(".pay-filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.payFilter = btn.dataset.payFilter;
        renderAll();
      });
    });

    document.querySelectorAll(".del-filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.delFilter = btn.dataset.delFilter;
        renderAll();
      });
    });

    // Search
    el.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      el.btnClearSearch.classList.toggle("hidden", !state.search);
      renderOrdersGrid();
    });

    el.btnClearSearch.addEventListener("click", () => {
      state.search = "";
      el.searchInput.value = "";
      el.btnClearSearch.classList.add("hidden");
      renderOrdersGrid();
    });

    // Orders Grid Delegation
    el.ordersGrid.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-status]");
      if (toggleBtn) {
        e.stopPropagation();
        handleToggleStatus(Number(toggleBtn.dataset.toggleStatus));
        return;
      }

      const delBtn = e.target.closest("[data-toggle-delivery]");
      if (delBtn) {
        e.stopPropagation();
        handleToggleDelivery(Number(delBtn.dataset.toggleDelivery));
        return;
      }

      const payBtn = e.target.closest("[data-open-payment]");
      if (payBtn) {
        e.stopPropagation();
        openPaymentSheet(Number(payBtn.dataset.openPayment));
        return;
      }

      const card = e.target.closest("[data-open-detail]");
      if (card) openDetailSheet(Number(card.dataset.openDetail));
    });

    // Detail Sheet
    el.detailSheet.addEventListener("click", (e) => {
      if (e.target === el.detailSheet || e.target.closest("[data-close-detail]")) {
        closeDetailSheet();
      }
    });
    el.btnDetailToggle.addEventListener("click", () => {
      if (state.activeDetailRow !== null) handleToggleStatus(state.activeDetailRow);
    });
    el.btnDetailDelivery.addEventListener("click", () => {
      if (state.activeDetailRow !== null)
        handleToggleDelivery(state.activeDetailRow);
    });
    el.btnDetailPayment.addEventListener("click", () => {
      if (state.activeDetailRow !== null) openPaymentSheet(state.activeDetailRow);
    });
    el.btnDetailEdit.addEventListener("click", () => {
      const order = state.orders.find((o) => o.rowIndex === state.activeDetailRow);
      if (order) {
        closeDetailSheet();
        openFormSheet(order);
      }
    });

    // Payment Sheet
    el.paymentSheet.addEventListener("click", (e) => {
      if (e.target === el.paymentSheet || e.target.closest("[data-close-payment]")) {
        closePaymentSheet();
      }
    });
    document.querySelectorAll(".quick-pay-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.quickPay;
        state.paymentSelectedStatus = val;
        const total = Number(el.payTotalInput.value) || 0;
        if (val === PAY_PAID) el.payPaidInput.value = total;
        else if (val === PAY_UNPAID) el.payPaidInput.value = 0;
        else if (val === PAY_PARTIAL && Number(el.payPaidInput.value) >= total) {
          el.payPaidInput.value = "";
          el.payPaidInput.focus();
        }
        updatePaymentSheetUI();
      });
    });
    el.payTotalInput.addEventListener("input", () => {
      if (state.paymentSelectedStatus === PAY_PAID) {
        el.payPaidInput.value = el.payTotalInput.value;
      }
      updatePaymentSheetUI();
    });
    el.payPaidInput.addEventListener("input", () => {
      const total = Number(el.payTotalInput.value) || 0;
      const paid = Number(el.payPaidInput.value) || 0;
      state.paymentSelectedStatus = computePayStatus(total, paid);
      updatePaymentSheetUI();
    });
    el.paymentForm.addEventListener("submit", handlePaymentSubmit);

    // Order Form Sheet
    el.formSheet.addEventListener("click", (e) => {
      if (e.target === el.formSheet || e.target.closest("[data-close-form]")) {
        closeFormSheet();
      }
    });
    document.querySelectorAll("[data-quick-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        el.fDate.value = getOffsetISO(Number(btn.dataset.quickDate));
      });
    });
    el.btnPrepPrevDay.addEventListener("click", () => {
      const base = el.fDate.value ? new Date(el.fDate.value + "T00:00:00") : new Date();
      base.setDate(base.getDate() - 1);
      el.fPrepDate.value = toISODate(base);
    });
    el.btnPrepSameDay.addEventListener("click", () => {
      el.fPrepDate.value = el.fDate.value || getOffsetISO(0);
    });
    document.querySelectorAll(".form-delivery-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.formDeliveryType = btn.dataset.formDelivery;
        updateFormDeliveryUI();
      });
    });
    el.btnAddBouquet.addEventListener("click", () => {
      state.formBouquets.push({ size: "", detail: "", card: "" });
      renderFormBouquets();
    });
    el.bouquetsContainer.addEventListener("input", (e) => {
      const idx = Number(e.target.dataset.bIdx);
      const field = e.target.dataset.bField;
      if (!isNaN(idx) && field && state.formBouquets[idx]) {
        state.formBouquets[idx][field] = e.target.value;
      }
    });
    el.bouquetsContainer.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-remove-bouquet]");
      if (!rm) return;
      const idx = Number(rm.dataset.removeBouquet);
      if (state.formBouquets.length > 1) {
        state.formBouquets.splice(idx, 1);
        renderFormBouquets();
      }
    });
    document.querySelectorAll(".form-pay-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.formPay;
        state.formPayStatus = val;
        const total = Number(el.fTotal.value) || 0;
        if (val === PAY_PAID) el.fPaid.value = total;
        else if (val === PAY_UNPAID) el.fPaid.value = 0;
        else if (val === PAY_PARTIAL && Number(el.fPaid.value) >= total) {
          el.fPaid.value = "";
          el.fPaid.focus();
        }
        updateFormPaymentUI();
      });
    });
    el.fTotal.addEventListener("input", () => {
      if (state.formPayStatus === PAY_PAID) el.fPaid.value = el.fTotal.value;
      updateFormPaymentUI();
    });
    el.fPaid.addEventListener("input", () => {
      const total = Number(el.fTotal.value) || 0;
      const paid = Number(el.fPaid.value) || 0;
      state.formPayStatus = computePayStatus(total, paid);
      updateFormPaymentUI();
    });
    el.orderForm.addEventListener("submit", handleOrderFormSubmit);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (el.paymentSheet.classList.contains("open")) closePaymentSheet();
        else if (el.formSheet.classList.contains("open")) closeFormSheet();
        else if (el.detailSheet.classList.contains("open")) closeDetailSheet();
      }
    });
  }

  function init() {
    if (CONFIG.SHOP_NAME) {
      el.shopName.textContent = CONFIG.SHOP_NAME;
      document.title = `${CONFIG.SHOP_NAME} — ระบบจัดการออเดอร์ร้านดอกไม้`;
    }
    if (CONFIG.SHOP_SUBTITLE) el.shopSubtitle.textContent = CONFIG.SHOP_SUBTITLE;
    if (isDemoMode) el.demoBanner.classList.remove("hidden");

    bindEvents();
    const locked = initPinLock();
    if (!locked) fetchOrders(true);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
