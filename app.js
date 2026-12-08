(() => {
  "use strict";

  const CONFIG = window.APP_CONFIG || {};
  const COLS = CONFIG.COLUMNS || {
    orderId: "ลำดับ",
    customerName: "ชื่อลูกค้า",
    contactChannel: "ช่องทางติดต่อ",
    bouquetSize: "ช่อsize",
    flowerDetails: "ออเดอร์ (ลักษณะคำสั่งซื้อ)",
    cardMessage: "การ์ด",
    deliveryDate: "วันที่รับ",
    deliveryMethod: "จัดส่ง/รับเอง เวลา",
    paymentStatus: "ชำระเงิน",
    status: "สถานะ",
  };

  const STATUS_PENDING = CONFIG.STATUS_VALUES?.PENDING || "ยังไม่ทำ";
  const STATUS_DONE = CONFIG.STATUS_VALUES?.DONE || "ทำแล้ว";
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

  const DEMO_STORAGE_KEY = "pastel_ifloral_demo_orders_v2";
  const PIN_SESSION_KEY = "pastel_ifloral_pin_unlocked";

  const isDemoMode = !CONFIG.API_URL || CONFIG.API_URL.trim() === "";

  // Application State
  const state = {
    headers: Object.values(COLS),
    orders: [],
    filter: "all", // 'all' | 'pending' | 'done'
    search: "",
    loading: false,
    saving: false,
    togglingRow: null,
    activeDetailRow: null,
    editingOrder: null, // null = create mode, object = edit mode
  };

  // DOM Elements
  const el = {
    pinOverlay: document.getElementById("pin-overlay"),
    pinForm: document.getElementById("pin-form"),
    pinInput: document.getElementById("pin-input"),
    pinError: document.getElementById("pin-error"),

    shopName: document.getElementById("shop-name"),
    shopSubtitle: document.getElementById("shop-subtitle"),
    syncBadge: document.getElementById("sync-badge"),
    syncBadgeText: document.getElementById("sync-badge-text"),
    demoBanner: document.getElementById("demo-banner"),
    btnResetDemo: document.getElementById("btn-reset-demo"),

    btnRefresh: document.getElementById("btn-refresh"),
    refreshIcon: document.getElementById("refresh-icon"),
    btnAddDesktop: document.getElementById("btn-add-desktop"),
    btnAddMobile: document.getElementById("btn-add-mobile"),
    btnEmptyAdd: document.getElementById("btn-empty-add"),
    btnRetry: document.getElementById("btn-retry"),

    statTotal: document.getElementById("stat-total"),
    statPending: document.getElementById("stat-pending"),
    statDone: document.getElementById("stat-done"),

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
    detailOrderId: document.getElementById("detail-order-id"),
    detailTitle: document.getElementById("detail-title"),
    detailBody: document.getElementById("detail-body"),
    btnDetailToggle: document.getElementById("btn-detail-toggle"),
    btnDetailEdit: document.getElementById("btn-detail-edit"),

    formSheet: document.getElementById("form-sheet"),
    formTitle: document.getElementById("form-title"),
    orderForm: document.getElementById("order-form"),
    formFields: document.getElementById("form-fields"),
    btnSaveOrder: document.getElementById("btn-save-order"),
    saveSpinner: document.getElementById("save-spinner"),
    saveBtnText: document.getElementById("save-btn-text"),

    toastContainer: document.getElementById("toast-container"),
  };

  // =========================================================================
  // Utility Helpers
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

  function isOrderDone(order) {
    const statusKey = resolveColumnKey("status");
    const raw = String(order[statusKey] || "").trim().toLowerCase();
    if (!raw) return false;
    return DONE_KEYWORDS.some((kw) => raw === kw || raw.includes(kw));
  }

  function resolveColumnKey(semanticName) {
    const configured = COLS[semanticName];
    if (configured && state.headers.includes(configured)) {
      return configured;
    }
    if (configured) {
      const lower = configured.toLowerCase();
      const found = state.headers.find((h) => h.toLowerCase() === lower);
      if (found) return found;
    }
    return configured || semanticName;
  }

  function getField(order, semanticName) {
    const key = resolveColumnKey(semanticName);
    const val = order[key];
    return val === null || val === undefined ? "" : String(val).trim();
  }

  function formatDisplayDate(raw) {
    if (!raw) return "";
    const str = String(raw).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const year = parseInt(isoMatch[1], 10);
      const month = parseInt(isoMatch[2], 10) - 1;
      const day = parseInt(isoMatch[3], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("th-TH", {
          day: "numeric",
          month: "short",
          year: "2-digit",
        });
      }
    }
    return str;
  }

  function showToast(message, type = "success") {
    const colors = {
      success: "bg-mint-100 text-mint-700 border-emerald-200",
      error: "bg-rose-100 text-rose-800 border-rose-200",
      info: "bg-lavender-100 text-lavender-700 border-purple-200",
    };
    const icons = {
      success: "✓",
      error: "!",
      info: "✦",
    };

    const toast = document.createElement("div");
    toast.className = `toast-enter pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${
      colors[type] || colors.info
    }`;
    toast.innerHTML = `
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-xs font-bold">${
        icons[type] || icons.info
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

  // Enrich continuation rows (blank ชื่อลูกค้า) with previous customer name for display & search
  function enrichContinuationRows(orders) {
    let lastCustomer = "";
    let lastOrderId = "";
    let lastChannel = "";

    const sortedByRow = [...orders].sort(
      (a, b) => (Number(a.rowIndex) || 0) - (Number(b.rowIndex) || 0)
    );

    sortedByRow.forEach((order) => {
      const name = getField(order, "customerName");
      const oid = getField(order, "orderId");
      const ch = getField(order, "contactChannel");

      if (name) {
        lastCustomer = name;
        lastOrderId = oid;
        lastChannel = ch;
        order._isContinuation = false;
        order._parentCustomer = "";
        order._parentOrderId = "";
        order._parentChannel = "";
      } else {
        order._isContinuation = Boolean(lastCustomer);
        order._parentCustomer = lastCustomer;
        order._parentOrderId = lastOrderId;
        order._parentChannel = lastChannel;
      }
    });

    return sortedByRow;
  }

  // =========================================================================
  // Demo Mode Data Layer (ตรงกับโครงสร้างชีตจริงของ Pastel.ifloral)
  // =========================================================================

  function createSampleOrders() {
    return [
      {
        rowIndex: 2,
        [COLS.orderId]: "1",
        [COLS.customerName]: "K.Yam",
        [COLS.contactChannel]: "line @",
        [COLS.bouquetSize]: "ช่อฝากจัด 200",
        [COLS.flowerDetails]:
          "จัดช่อดอกกำมะหยี่ กุหลาบสีแดง โฟมขาว ไม่ต้องเติมอยากได้ดอกที่ทำเอง เติมแค่โฟมให้ใหญ่ขึ้น",
        [COLS.cardMessage]: "",
        [COLS.deliveryDate]: "10 ธค.69",
        [COLS.deliveryMethod]: "จัดส่งค่ะ",
        [COLS.paymentStatus]: "ยอดรวม 550 จ่ายแล้ว 250",
        [COLS.status]: STATUS_PENDING,
      },
      {
        rowIndex: 3,
        [COLS.orderId]: "",
        [COLS.customerName]: "",
        [COLS.contactChannel]: "",
        [COLS.bouquetSize]: "ช่อเงินช่อเปล่า 350",
        [COLS.flowerDetails]: "ช่อเงินเปล่า สีเทา ซอง3x6 50 ใบ ช่อสีเทา",
        [COLS.cardMessage]: "",
        [COLS.deliveryDate]: "",
        [COLS.deliveryMethod]: "",
        [COLS.paymentStatus]: "",
        [COLS.status]: STATUS_PENDING,
      },
      {
        rowIndex: 4,
        [COLS.orderId]: "2",
        [COLS.customerName]: "K. Gamui",
        [COLS.contactChannel]: "line @",
        [COLS.bouquetSize]: "L",
        [COLS.flowerDetails]: "ช่อสีดำ ดอกไม้สีม่วงเข้ม พ่นสีเงิน",
        [COLS.cardMessage]: "ฝากข้อความ",
        [COLS.deliveryDate]: "16 ธค.69",
        [COLS.deliveryMethod]: "จัดส่งค่ะ",
        [COLS.paymentStatus]: "ยอด 699",
        [COLS.status]: STATUS_PENDING,
      },
      {
        rowIndex: 5,
        [COLS.orderId]: "3",
        [COLS.customerName]: "K.U",
        [COLS.contactChannel]: "line @",
        [COLS.bouquetSize]: "ช่อโฟม ml",
        [COLS.flowerDetails]: "ช่อเจ้าหญิง สีชมพู ขาว ฟ้า ติดเพชร ใส่ลูกปัด",
        [COLS.cardMessage]: "Congrat",
        [COLS.deliveryDate]: "23 ธค.69",
        [COLS.deliveryMethod]: "จัดส่งในระแวกมข",
        [COLS.paymentStatus]: "ยอด589+199=788 จ่ายแล้ว250",
        [COLS.status]: STATUS_DONE,
      },
    ];
  }

  function loadDemoOrders() {
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {
      // ignore storage errors
    }
    const sample = createSampleOrders();
    saveDemoOrders(sample);
    return sample;
  }

  function saveDemoOrders(orders) {
    try {
      // Strip internal _ helper properties before saving
      const clean = orders.map((o) => {
        const copy = {};
        Object.keys(o).forEach((k) => {
          if (!k.startsWith("_")) copy[k] = o[k];
        });
        return copy;
      });
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {
      // ignore
    }
  }

  // =========================================================================
  // API Layer (Google Apps Script Two-Way Sync + CORS-safe POST)
  // =========================================================================

  async function apiGetOrders() {
    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 250));
      return {
        ok: true,
        headers: Object.values(COLS),
        orders: loadDemoOrders(),
      };
    }

    const url = new URL(CONFIG.API_URL);
    url.searchParams.set("action", "getOrders");
    url.searchParams.set("t", String(Date.now()));

    const res = await fetch(url.toString(), {
      method: "GET",
      redirect: "follow",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} — ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้`);
    }
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || "ไม่สามารถดึงข้อมูลจาก Google Sheet ได้");
    }
    return data;
  }

  async function apiPost(payload) {
    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 240));
      const orders = loadDemoOrders();

      if (payload.action === "addOrder") {
        const maxRow = orders.reduce(
          (max, item) => Math.max(max, Number(item.rowIndex) || 1),
          1
        );
        const newOrder = { ...payload.data, rowIndex: maxRow + 1 };
        const idKey = resolveColumnKey("orderId");
        if (!newOrder[idKey]) {
          const maxNum = orders.reduce((m, item) => {
            const n = parseInt(item[idKey], 10);
            return !isNaN(n) && n > m ? n : m;
          }, 0);
          newOrder[idKey] = String(maxNum + 1);
        }
        orders.push(newOrder);
        saveDemoOrders(orders);
        return { ok: true, rowIndex: newOrder.rowIndex, message: "เพิ่มออเดอร์เรียบร้อย" };
      }

      if (payload.action === "updateOrder") {
        const idx = orders.findIndex(
          (o) => Number(o.rowIndex) === Number(payload.rowIndex)
        );
        if (idx === -1) throw new Error("ไม่พบออเดอร์ที่ต้องการแก้ไข");
        orders[idx] = { ...orders[idx], ...payload.data, rowIndex: payload.rowIndex };
        saveDemoOrders(orders);
        return { ok: true, message: "อัปเดตออเดอร์เรียบร้อย" };
      }

      if (payload.action === "toggleStatus") {
        const idx = orders.findIndex(
          (o) => Number(o.rowIndex) === Number(payload.rowIndex)
        );
        if (idx === -1) throw new Error("ไม่พบออเดอร์ที่ต้องการเปลี่ยนสถานะ");
        const statusKey = payload.statusColumn || resolveColumnKey("status");
        orders[idx][statusKey] = payload.status;
        saveDemoOrders(orders);
        return { ok: true, status: payload.status };
      }

      throw new Error("คำสั่งไม่ถูกต้อง");
    }

    // IMPORTANT: Use text/plain;charset=utf-8 to avoid CORS preflight with Google Apps Script
    const res = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
      redirect: "follow",
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} — ส่งข้อมูลไม่สำเร็จ`);
    }

    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    }
    return data;
  }

  // =========================================================================
  // Data Fetching & Filtering
  // =========================================================================

  async function fetchOrders(showLoadingSkeleton = true) {
    state.loading = true;
    el.errorState.classList.add("hidden");
    el.refreshIcon.classList.add("animate-spin");

    if (showLoadingSkeleton) {
      el.ordersGrid.classList.add("hidden");
      el.emptyState.classList.add("hidden");
      el.skeletonGrid.classList.remove("hidden");
      el.skeletonGrid.classList.add("grid");
    }

    try {
      const result = await apiGetOrders();
      if (Array.isArray(result.headers) && result.headers.length > 0) {
        const headers = [...result.headers];
        // Ensure status column is always available in UI even if sheet hasn't added it yet
        const statusColName = COLS.status || "สถานะ";
        const hasStatus = headers.some(
          (h) =>
            h.toLowerCase() === statusColName.toLowerCase() ||
            h.indexOf("สถานะ") !== -1 ||
            h.toLowerCase().indexOf("status") !== -1
        );
        if (!hasStatus) {
          headers.push(statusColName);
        }
        state.headers = headers;
      }

      const rawOrders = Array.isArray(result.orders) ? result.orders : [];
      state.orders = enrichContinuationRows(rawOrders);

      const nowStr = new Date().toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
      });
      el.lastUpdated.textContent = `อัปเดตล่าสุด ${nowStr} น.`;
      el.syncBadgeText.textContent = isDemoMode
        ? "โหมดทดลอง"
        : "เชื่อมต่อ Google Sheet แล้ว";

      renderAll();

      if (state.activeDetailRow !== null) {
        const updatedOrder = state.orders.find(
          (o) => Number(o.rowIndex) === Number(state.activeDetailRow)
        );
        if (updatedOrder) {
          renderDetailContent(updatedOrder);
        } else {
          closeDetailSheet();
        }
      }
    } catch (err) {
      console.error("fetchOrders error:", err);
      el.skeletonGrid.classList.add("hidden");
      el.ordersGrid.classList.add("hidden");
      el.emptyState.classList.add("hidden");
      el.errorMessage.textContent =
        err.message || "โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต";
      el.errorState.classList.remove("hidden");
      showToast("โหลดข้อมูลไม่สำเร็จ", "error");
    } finally {
      state.loading = false;
      el.refreshIcon.classList.remove("animate-spin");
      el.skeletonGrid.classList.add("hidden");
      el.skeletonGrid.classList.remove("grid");
    }
  }

  function getFilteredOrders() {
    const q = state.search.trim().toLowerCase();

    return state.orders
      .filter((order) => {
        const done = isOrderDone(order);
        if (state.filter === "pending" && done) return false;
        if (state.filter === "done" && !done) return false;

        if (!q) return true;
        if (
          order._parentCustomer &&
          order._parentCustomer.toLowerCase().includes(q)
        ) {
          return true;
        }
        return state.headers.some((header) => {
          const val = String(order[header] || "").toLowerCase();
          return val.includes(q);
        });
      })
      .sort((a, b) => {
        // Pending first in 'all' view, then keep sheet order (newest or natural order)
        const doneA = isOrderDone(a) ? 1 : 0;
        const doneB = isOrderDone(b) ? 1 : 0;
        if (state.filter === "all" && doneA !== doneB) {
          return doneA - doneB;
        }
        return (Number(a.rowIndex) || 0) - (Number(b.rowIndex) || 0);
      });
  }

  // =========================================================================
  // Rendering
  // =========================================================================

  function renderAll() {
    renderSummary();
    renderFilterTabs();
    renderOrdersGrid();
  }

  function renderSummary() {
    const total = state.orders.length;
    let done = 0;
    for (const o of state.orders) {
      if (isOrderDone(o)) done++;
    }
    const pending = total - done;

    el.statTotal.textContent = total.toLocaleString("th-TH");
    el.statPending.textContent = pending.toLocaleString("th-TH");
    el.statDone.textContent = done.toLocaleString("th-TH");
  }

  function renderFilterTabs() {
    document.querySelectorAll(".filter-tab").forEach((btn) => {
      const isActive = btn.dataset.filter === state.filter;
      if (isActive) {
        btn.className =
          "filter-tab touch-target rounded-xl px-4 py-2 text-sm font-medium bg-blush-300 text-white shadow-sm transition";
        btn.setAttribute("aria-selected", "true");
      } else {
        btn.className =
          "filter-tab touch-target rounded-xl px-4 py-2 text-sm font-medium text-ink-muted hover:bg-blush-50 hover:text-ink transition";
        btn.setAttribute("aria-selected", "false");
      }
    });
  }

  function renderOrdersGrid() {
    const filtered = getFilteredOrders();
    el.resultInfo.textContent = `แสดง ${filtered.length} จากทั้งหมด ${state.orders.length} รายการ`;

    if (filtered.length === 0) {
      el.ordersGrid.classList.add("hidden");
      el.emptyState.classList.remove("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");
    el.ordersGrid.classList.remove("hidden");

    const html = filtered.map((order) => buildOrderCardHtml(order)).join("");
    el.ordersGrid.innerHTML = html;
  }

  function buildOrderCardHtml(order) {
    const done = isOrderDone(order);
    const rowIdx = Number(order.rowIndex);
    const isToggling = state.togglingRow === rowIdx;

    const orderId = getField(order, "orderId");
    const rawCustomer = getField(order, "customerName");
    const customerName =
      rawCustomer ||
      (order._isContinuation ? `ช่อเพิ่ม (${order._parentCustomer})` : "") ||
      findFallbackTitle(order) ||
      "ไม่ระบุชื่อลูกค้า";

    const contactChannel = getField(order, "contactChannel") || order._parentChannel;
    const bouquetSize = getField(order, "bouquetSize");
    const flowerDetails = getField(order, "flowerDetails");
    const cardMessage = getField(order, "cardMessage");
    const deliveryDate = formatDisplayDate(getField(order, "deliveryDate"));
    const deliveryMethod = getField(order, "deliveryMethod");
    const paymentStatus = getField(order, "paymentStatus");
    const rawStatus =
      getField(order, "status") || (done ? STATUS_DONE : STATUS_PENDING);

    const statusBadgeClass = done ? "badge-done" : "badge-pending";
    const statusDotClass = done ? "bg-mint-700" : "bg-peach-700";

    const displayId = orderId
      ? `#${orderId}`
      : order._parentOrderId
      ? `#${order._parentOrderId}+`
      : `แถว ${rowIdx}`;

    const toggleBtnClass = done
      ? "bg-warm text-ink-muted hover:bg-peach-100/70 hover:text-peach-700 border border-blush-200/50"
      : "bg-mint-100 text-mint-700 hover:bg-emerald-200/70 border border-emerald-200/70";

    const toggleLabel = done ? "เปลี่ยนเป็นยังไม่ทำ" : "ทำเสร็จแล้ว";

    return `
      <article
        class="order-card flex flex-col justify-between rounded-2xl p-4 sm:p-5 cursor-pointer"
        data-open-detail="${rowIdx}"
      >
        <div>
          <!-- Top Row: Status & Channel / Order No. -->
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${statusBadgeClass}">
              <span class="h-1.5 w-1.5 rounded-full ${statusDotClass}"></span>
              ${escapeHtml(rawStatus)}
            </span>
            <div class="flex items-center gap-1.5 text-xs">
              ${
                contactChannel
                  ? `<span class="rounded-full bg-lavender-100/80 px-2.5 py-0.5 font-medium text-lavender-700">${escapeHtml(
                      contactChannel
                    )}</span>`
                  : ""
              }
              <span class="font-medium text-ink-muted">${escapeHtml(
                displayId
              )}</span>
            </div>
          </div>

          <!-- Customer Name & Bouquet Size Badge -->
          <div class="mt-3 flex items-start justify-between gap-2">
            <h3 class="text-base font-semibold text-ink leading-snug">
              ${escapeHtml(customerName)}
            </h3>
            ${
              bouquetSize
                ? `<span class="shrink-0 rounded-xl bg-blush-100 px-2.5 py-1 text-xs font-semibold text-blush-500">${escapeHtml(
                    bouquetSize
                  )}</span>`
                : ""
            }
          </div>

          <!-- Delivery Date & Method -->
          ${
            deliveryDate || deliveryMethod
              ? `
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                ${
                  deliveryDate
                    ? `<span class="inline-flex items-center gap-1 font-medium text-ink">📅 ${escapeHtml(
                        deliveryDate
                      )}</span>`
                    : ""
                }
                ${
                  deliveryMethod
                    ? `<span class="inline-flex items-center gap-1">📍 ${escapeHtml(
                        deliveryMethod
                      )}</span>`
                    : ""
                }
              </div>
            `
              : ""
          }

          <!-- Flower Details Box -->
          ${
            flowerDetails
              ? `
              <div class="mt-3 rounded-xl bg-warm/90 px-3.5 py-2.5 text-sm text-ink/90 leading-relaxed line-clamp-3">
                💐 ${escapeHtml(flowerDetails)}
              </div>
            `
              : ""
          }

          <!-- Card & Payment Info -->
          <div class="mt-2.5 space-y-1 text-xs">
            ${
              cardMessage
                ? `<p class="text-ink-muted line-clamp-1">💌 การ์ด: <span class="text-ink">${escapeHtml(
                    cardMessage
                  )}</span></p>`
                : ""
            }
            ${
              paymentStatus
                ? `<p class="font-medium text-blush-500 line-clamp-1">💳 ${escapeHtml(
                    paymentStatus
                  )}</p>`
                : ""
            }
          </div>
        </div>

        <!-- Card Footer Actions -->
        <div class="mt-4 flex items-center gap-2 pt-3 border-t border-blush-100/80">
          <button
            type="button"
            data-toggle-status="${rowIdx}"
            ${isToggling ? "disabled" : ""}
            class="touch-target flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition active:scale-[0.98] disabled:opacity-60 ${toggleBtnClass}"
          >
            ${
              isToggling
                ? `<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg><span>กำลังอัปเดต...</span>`
                : `<span>${done ? "↺" : "✓"}</span><span>${toggleLabel}</span>`
            }
          </button>

          <button
            type="button"
            data-open-detail="${rowIdx}"
            class="touch-target inline-flex items-center justify-center rounded-xl border border-blush-200/70 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-ink-muted hover:bg-blush-50 hover:text-blush-500 transition"
          >
            รายละเอียด
          </button>
        </div>
      </article>
    `;
  }

  function findFallbackTitle(order) {
    const statusKey = resolveColumnKey("status");
    for (const h of state.headers) {
      if (h !== statusKey && order[h]) {
        return String(order[h]);
      }
    }
    return "";
  }

  // =========================================================================
  // Detail Bottom Sheet / Modal
  // =========================================================================

  function openDetailSheet(rowIndex) {
    const order = state.orders.find(
      (o) => Number(o.rowIndex) === Number(rowIndex)
    );
    if (!order) return;

    state.activeDetailRow = Number(rowIndex);
    renderDetailContent(order);

    el.detailSheet.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function renderDetailContent(order) {
    const done = isOrderDone(order);
    const rawStatus =
      getField(order, "status") || (done ? STATUS_DONE : STATUS_PENDING);
    const orderId = getField(order, "orderId");
    const displayId = orderId ? `ลำดับที่ ${orderId}` : `แถวที่ ${order.rowIndex}`;
    const customerName =
      getField(order, "customerName") ||
      (order._isContinuation ? `ช่อเพิ่ม (${order._parentCustomer})` : "") ||
      findFallbackTitle(order) ||
      "รายละเอียดออเดอร์";

    el.detailStatusBadge.className = `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
      done ? "badge-done" : "badge-pending"
    }`;
    el.detailStatusBadge.innerHTML = `<span class="h-1.5 w-1.5 rounded-full ${
      done ? "bg-mint-700" : "bg-peach-700"
    }"></span>${escapeHtml(rawStatus)}`;

    el.detailOrderId.textContent = displayId;
    el.detailTitle.textContent = customerName;

    const paymentKey = resolveColumnKey("paymentStatus");

    const rowsHtml = state.headers
      .map((header) => {
        let val = order[header];
        val = val === null || val === undefined ? "" : String(val).trim();
        let displayHtml = `<span class="text-ink-muted/60">-</span>`;

        if (val !== "") {
          if (header === paymentKey) {
            displayHtml = `<span class="font-semibold text-blush-500">${escapeHtml(
              val
            )}</span>`;
          } else {
            displayHtml = escapeHtml(val).replace(/\n/g, "<br>");
          }
        }

        return `
          <div class="rounded-2xl bg-warm/80 px-4 py-3 border border-blush-100/70">
            <div class="text-xs font-medium text-ink-muted">${escapeHtml(
              header
            )}</div>
            <div class="mt-1 text-sm text-ink leading-relaxed break-words">${displayHtml}</div>
          </div>
        `;
      })
      .join("");

    el.detailBody.innerHTML = rowsHtml;

    const isToggling = state.togglingRow === Number(order.rowIndex);
    el.btnDetailToggle.disabled = isToggling;
    el.btnDetailToggle.className = `touch-target flex-1 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium transition active:scale-[0.98] disabled:opacity-60 ${
      done
        ? "bg-peach-100 text-peach-700 hover:bg-amber-200/70"
        : "bg-mint-100 text-mint-700 hover:bg-emerald-200/70"
    }`;
    el.btnDetailToggle.innerHTML = isToggling
      ? `<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg><span>กำลังอัปเดต...</span>`
      : `<span>${done ? "↺ เปลี่ยนเป็นยังไม่ทำ" : "✓ ทำเสร็จแล้ว"}</span>`;
  }

  function closeDetailSheet() {
    el.detailSheet.classList.remove("open");
    state.activeDetailRow = null;
    if (!el.formSheet.classList.contains("open")) {
      document.body.style.overflow = "";
    }
  }

  // =========================================================================
  // Create / Edit Form Sheet / Modal
  // =========================================================================

  function openFormSheet(orderToEdit = null) {
    state.editingOrder = orderToEdit;
    const isEdit = Boolean(orderToEdit);

    el.formTitle.textContent = isEdit ? "แก้ไขออเดอร์" : "เพิ่มออเดอร์ใหม่";
    el.saveBtnText.textContent = isEdit ? "บันทึกการแก้ไข" : "บันทึกออเดอร์";

    buildDynamicFormFields(orderToEdit);

    el.formSheet.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeFormSheet() {
    if (state.saving) return;
    el.formSheet.classList.remove("open");
    state.editingOrder = null;
    if (!el.detailSheet.classList.contains("open")) {
      document.body.style.overflow = "";
    }
  }

  function buildDynamicFormFields(order) {
    const isEdit = Boolean(order);
    const keyMap = {
      orderId: resolveColumnKey("orderId"),
      customerName: resolveColumnKey("customerName"),
      contactChannel: resolveColumnKey("contactChannel"),
      bouquetSize: resolveColumnKey("bouquetSize"),
      flowerDetails: resolveColumnKey("flowerDetails"),
      cardMessage: resolveColumnKey("cardMessage"),
      deliveryDate: resolveColumnKey("deliveryDate"),
      deliveryMethod: resolveColumnKey("deliveryMethod"),
      paymentStatus: resolveColumnKey("paymentStatus"),
      status: resolveColumnKey("status"),
    };

    const inputBaseClass =
      "w-full rounded-2xl border border-blush-200/80 bg-warm/70 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-blush-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blush-200/70 transition";

    const placeholders = {
      [keyMap.orderId]: "เว้นว่างไว้เพื่อรันลำดับอัตโนมัติ (เช่น 11)",
      [keyMap.customerName]: "เช่น K.แพรวา",
      [keyMap.contactChannel]: "เช่น line @, FB, IG",
      [keyMap.bouquetSize]: "เช่น S, M, L, ML PLUS, งบ 500",
      [keyMap.flowerDetails]: "ระบุโทนสี ชนิดดอกไม้ โฟม การติดเพชร/ลูกปัด...",
      [keyMap.cardMessage]: "เช่น ฝากข้อความ, Congrat, การ์ดเปล่า",
      [keyMap.deliveryDate]: "เช่น 10 ธค.69",
      [keyMap.deliveryMethod]: "เช่น จัดส่งหลัง 16.00, รับเองหน้าร้าน, จัดส่ง ปณ.",
      [keyMap.paymentStatus]: "เช่น ยอด 550 จ่ายแล้ว 250",
    };

    const fieldsHtml = state.headers
      .map((header, idx) => {
        const fieldId = `field-${idx}`;
        const rawVal = isEdit ? order[header] ?? "" : "";
        let controlHtml = "";

        if (header === keyMap.status) {
          const currentVal = String(rawVal || STATUS_PENDING).trim();
          const options = [STATUS_PENDING, STATUS_DONE];
          if (currentVal && !options.includes(currentVal)) {
            options.push(currentVal);
          }
          controlHtml = `
            <select id="${fieldId}" name="${escapeHtml(
              header
            )}" class="${inputBaseClass} touch-target">
              ${options
                .map(
                  (opt) =>
                    `<option value="${escapeHtml(opt)}" ${
                      opt === currentVal ? "selected" : ""
                    }>${escapeHtml(opt)}</option>`
                )
                .join("")}
            </select>
          `;
        } else if (header === keyMap.flowerDetails) {
          controlHtml = `
            <textarea
              id="${fieldId}"
              name="${escapeHtml(header)}"
              rows="3"
              placeholder="${escapeHtml(
                placeholders[header] || "กรอก" + header
              )}"
              class="${inputBaseClass} resize-y"
            >${escapeHtml(rawVal)}</textarea>
          `;
        } else {
          controlHtml = `
            <input
              id="${fieldId}"
              name="${escapeHtml(header)}"
              type="text"
              placeholder="${escapeHtml(
                placeholders[header] || "กรอก" + header
              )}"
              value="${escapeHtml(rawVal)}"
              class="${inputBaseClass} touch-target"
            />
          `;
        }

        return `
          <div>
            <label for="${fieldId}" class="mb-1.5 block text-xs font-medium text-ink">
              ${escapeHtml(header)}
            </label>
            ${controlHtml}
          </div>
        `;
      })
      .join("");

    el.formFields.innerHTML = fieldsHtml;
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (state.saving) return;

    const formData = new FormData(el.orderForm);
    const data = {};
    let hasAnyValue = false;
    const statusKey = resolveColumnKey("status");

    for (const header of state.headers) {
      const val = String(formData.get(header) || "").trim();
      data[header] = val;
      if (header !== statusKey && val !== "") {
        hasAnyValue = true;
      }
    }

    if (!hasAnyValue) {
      showToast("กรุณากรอกข้อมูลอย่างน้อย 1 ช่อง", "error");
      return;
    }

    state.saving = true;
    el.btnSaveOrder.disabled = true;
    el.saveSpinner.classList.remove("hidden");
    el.saveBtnText.textContent = "กำลังบันทึก...";

    try {
      const isEdit = Boolean(state.editingOrder);
      if (isEdit) {
        await apiPost({
          action: "updateOrder",
          rowIndex: state.editingOrder.rowIndex,
          data,
        });
        showToast("แก้ไขข้อมูลออเดอร์เรียบร้อยแล้ว", "success");
      } else {
        await apiPost({
          action: "addOrder",
          data,
        });
        showToast("เพิ่มออเดอร์ใหม่เรียบร้อยแล้ว", "success");
      }

      state.saving = false;
      closeFormSheet();
      await fetchOrders(false);
    } catch (err) {
      console.error("save order error:", err);
      showToast(err.message || "บันทึกข้อมูลไม่สำเร็จ", "error");
    } finally {
      state.saving = false;
      el.btnSaveOrder.disabled = false;
      el.saveSpinner.classList.add("hidden");
      el.saveBtnText.textContent = state.editingOrder
        ? "บันทึกการแก้ไข"
        : "บันทึกออเดอร์";
    }
  }

  // =========================================================================
  // Quick Status Toggle
  // =========================================================================

  async function handleToggleStatus(rowIndex) {
    if (state.togglingRow !== null) return;
    const order = state.orders.find(
      (o) => Number(o.rowIndex) === Number(rowIndex)
    );
    if (!order) return;

    const currentlyDone = isOrderDone(order);
    const nextStatus = currentlyDone ? STATUS_PENDING : STATUS_DONE;
    const statusColumn = resolveColumnKey("status");

    state.togglingRow = Number(rowIndex);
    renderOrdersGrid();
    if (state.activeDetailRow === Number(rowIndex)) {
      renderDetailContent(order);
    }

    try {
      await apiPost({
        action: "toggleStatus",
        rowIndex: Number(rowIndex),
        status: nextStatus,
        statusColumn,
      });

      order[statusColumn] = nextStatus;
      showToast(`อัปเดตสถานะเป็น "${nextStatus}" แล้ว`, "success");
      await fetchOrders(false);
    } catch (err) {
      console.error("toggleStatus error:", err);
      showToast(err.message || "เปลี่ยนสถานะไม่สำเร็จ", "error");
    } finally {
      state.togglingRow = null;
      renderAll();
      if (state.activeDetailRow === Number(rowIndex)) {
        const refreshed = state.orders.find(
          (o) => Number(o.rowIndex) === Number(rowIndex)
        );
        if (refreshed) renderDetailContent(refreshed);
      }
    }
  }

  // =========================================================================
  // Optional PIN Lock
  // =========================================================================

  function initPinLock() {
    const requiredPin = String(CONFIG.PIN_CODE || "").trim();
    if (!requiredPin) return false;

    const unlocked = sessionStorage.getItem(PIN_SESSION_KEY) === "1";
    if (unlocked) return false;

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
  // Event Listeners & Initialization
  // =========================================================================

  function bindEvents() {
    el.btnRefresh.addEventListener("click", () => fetchOrders(true));
    el.btnRetry.addEventListener("click", () => fetchOrders(true));

    el.btnAddDesktop.addEventListener("click", () => openFormSheet(null));
    el.btnAddMobile.addEventListener("click", () => openFormSheet(null));
    el.btnEmptyAdd.addEventListener("click", () => openFormSheet(null));

    el.btnResetDemo.addEventListener("click", () => {
      const fresh = createSampleOrders();
      saveDemoOrders(fresh);
      fetchOrders(false);
      showToast("รีเซ็ตข้อมูลตัวอย่างเรียบร้อย", "info");
    });

    document.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filter;
        renderAll();
      });
    });

    document.querySelectorAll("[data-summary-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.summaryFilter;
        renderAll();
      });
    });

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
      el.searchInput.focus();
    });

    el.ordersGrid.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-status]");
      if (toggleBtn) {
        e.stopPropagation();
        handleToggleStatus(Number(toggleBtn.dataset.toggleStatus));
        return;
      }

      const detailTrigger = e.target.closest("[data-open-detail]");
      if (detailTrigger) {
        openDetailSheet(Number(detailTrigger.dataset.openDetail));
      }
    });

    el.detailSheet.addEventListener("click", (e) => {
      if (
        e.target === el.detailSheet ||
        e.target.closest("[data-close-detail]")
      ) {
        closeDetailSheet();
      }
    });

    el.btnDetailToggle.addEventListener("click", () => {
      if (state.activeDetailRow !== null) {
        handleToggleStatus(state.activeDetailRow);
      }
    });

    el.btnDetailEdit.addEventListener("click", () => {
      const order = state.orders.find(
        (o) => Number(o.rowIndex) === Number(state.activeDetailRow)
      );
      if (order) {
        closeDetailSheet();
        openFormSheet(order);
      }
    });

    el.formSheet.addEventListener("click", (e) => {
      if (e.target === el.formSheet || e.target.closest("[data-close-form]")) {
        closeFormSheet();
      }
    });
    el.orderForm.addEventListener("submit", handleFormSubmit);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (el.formSheet.classList.contains("open")) {
          closeFormSheet();
        } else if (el.detailSheet.classList.contains("open")) {
          closeDetailSheet();
        }
      }
    });
  }

  function init() {
    if (CONFIG.SHOP_NAME) {
      el.shopName.textContent = CONFIG.SHOP_NAME;
      document.title = `${CONFIG.SHOP_NAME} — ระบบจัดการออเดอร์ร้านดอกไม้`;
    }
    if (CONFIG.SHOP_SUBTITLE) {
      el.shopSubtitle.textContent = CONFIG.SHOP_SUBTITLE;
    }

    if (isDemoMode) {
      el.demoBanner.classList.remove("hidden");
      el.syncBadgeText.textContent = "โหมดทดลอง";
    }

    bindEvents();

    const locked = initPinLock();
    if (!locked) {
      fetchOrders(true);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
