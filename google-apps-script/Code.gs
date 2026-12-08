/**
 * Pastel.ifloral — Google Apps Script Backend API (v2)
 * รองรับ Two-Way Sync + ระบบการชำระเงิน + ปฏิทิน + สั่งหลายช่อต่อ 1 ออเดอร์
 *
 * คำสั่งที่รองรับ:
 * 1. getOrders     (GET/POST) — ดึงออเดอร์ทั้งหมด + หัวคอลัมน์ + rowIndex
 * 2. addOrder      (POST)     — เพิ่มออเดอร์ใหม่ต่อท้ายตาราง
 * 3. updateOrder   (POST)     — แก้ไขข้อมูลออเดอร์ตาม rowIndex
 * 4. toggleStatus  (POST)     — อัปเดตสถานะงานอย่างรวดเร็ว (ยังไม่ทำ / ทำแล้ว)
 * 5. updatePayment (POST)     — อัปเดตยอดจ่ายแล้ว + สถานะการจ่ายเงินอย่างรวดเร็ว
 *
 * ฟังก์ชันจัดระเบียบชีต (รันครั้งเดียวจากหน้า Apps Script):
 * - migrateToCleanSheet()     — สำรองชีตเดิมเป็น "Backup_เดิม" แล้วจัดระเบียบข้อมูลเดิมทั้งหมดให้เป็นระบบ
 */

var SHEET_NAME = "";

var CLEAN_HEADERS = [
  "รหัสออเดอร์",
  "วันที่รับ",
  "เวลา/วิธีจัดส่ง",
  "ชื่อลูกค้า",
  "ช่องทางติดต่อ",
  "จำนวนช่อ",
  "รายการช่อ",
  "ยอดรวม",
  "จ่ายแล้ว",
  "สถานะการจ่ายเงิน",
  "สถานะงาน",
  "หมายเหตุ",
];

function getTargetSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (SHEET_NAME && SHEET_NAME.trim() !== "") {
    var named = ss.getSheetByName(SHEET_NAME.trim());
    if (named) return named;
  }
  return ss.getSheets()[0];
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function normalizeCellValue_(val, headerName, timeZone) {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, timeZone, "yyyy-MM-dd");
  }
  return String(val);
}

function getHeaders_(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return [];
  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var headers = [];
  for (var i = 0; i < rawHeaders.length; i++) {
    var h = String(rawHeaders[i] || "").trim();
    headers.push(h !== "" ? h : "Column_" + (i + 1));
  }
  return headers;
}

function ensureColumn_(sheet, colName, fallbackKeywords) {
  var headers = getHeaders_(sheet);
  var target = String(colName || "").trim();

  for (var i = 0; i < headers.length; i++) {
    if (headers[i].toLowerCase() === target.toLowerCase()) {
      return i + 1;
    }
  }
  if (fallbackKeywords && fallbackKeywords.length > 0) {
    for (var j = 0; j < headers.length; j++) {
      var hLower = headers[j].toLowerCase();
      for (var k = 0; k < fallbackKeywords.length; k++) {
        if (hLower.indexOf(fallbackKeywords[k]) !== -1) {
          return j + 1;
        }
      }
    }
  }

  var newCol = sheet.getLastColumn() + 1;
  sheet
    .getRange(1, newCol)
    .setValue(target)
    .setBackground("#F8C8DC")
    .setFontColor("#3D2C2E")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  return newCol;
}

function getNextOrderId_(sheet, colIndex, headerName) {
  var lastRow = sheet.getLastRow();
  var maxNum = 0;
  if (lastRow >= 2) {
    var vals = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var s = String(vals[i][0] || "");
      var m = s.match(/(\d+)/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }
  }
  var next = maxNum + 1;
  if (headerName === "รหัสออเดอร์") {
    var pad = next < 10 ? "00" + next : next < 100 ? "0" + next : String(next);
    return "ORD-" + pad;
  }
  return String(next);
}

/**
 * 1. getOrders
 */
function handleGetOrders_() {
  var sheet = getTargetSheet_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var timeZone = ss.getSpreadsheetTimeZone() || "Asia/Bangkok";

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow === 0 || lastCol === 0) {
    return { ok: true, headers: [], orders: [] };
  }

  var headers = getHeaders_(sheet);
  if (lastRow < 2) {
    return { ok: true, headers: headers, orders: [] };
  }

  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var orders = [];

  for (var r = 0; r < values.length; r++) {
    var row = values[r];
    var isEmptyRow = true;
    var item = { rowIndex: r + 2 };

    for (var c = 0; c < headers.length; c++) {
      var cellVal = normalizeCellValue_(row[c], headers[c], timeZone);
      if (cellVal.trim() !== "") {
        isEmptyRow = false;
      }
      item[headers[c]] = cellVal;
    }

    if (!isEmptyRow) {
      orders.push(item);
    }
  }

  return {
    ok: true,
    headers: headers,
    orders: orders,
    count: orders.length,
  };
}

/**
 * 2. addOrder
 */
function handleAddOrder_(payload) {
  var data = payload.data || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = getTargetSheet_();
    var headers = getHeaders_(sheet);
    if (headers.length === 0) {
      return { ok: false, error: "ไม่พบหัวคอลัมน์ในแถวที่ 1 ของ Google Sheet" };
    }

    var nextRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    var newRow = [];

    for (var c = 0; c < headers.length; c++) {
      var header = headers[c];
      var val = data[header] !== undefined ? data[header] : "";

      if (
        (header === "รหัสออเดอร์" || header === "ลำดับ") &&
        String(val).trim() === ""
      ) {
        val = getNextOrderId_(sheet, c + 1, header);
      }

      if (
        (header === "ยอดรวม" || header === "จ่ายแล้ว" || header === "จำนวนช่อ") &&
        String(val).trim() !== ""
      ) {
        var num = Number(String(val).replace(/[,฿\s]/g, ""));
        if (!isNaN(num)) val = num;
      }

      newRow.push(val);
    }

    sheet.getRange(nextRowIndex, 1, 1, headers.length).setValues([newRow]);
    SpreadsheetApp.flush();

    return {
      ok: true,
      rowIndex: nextRowIndex,
      message: "เพิ่มออเดอร์ใหม่เรียบร้อยแล้ว",
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 3. updateOrder
 */
function handleUpdateOrder_(payload) {
  var rowIndex = Number(payload.rowIndex);
  var data = payload.data || {};

  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: "rowIndex ไม่ถูกต้อง" };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = getTargetSheet_();
    var headers = getHeaders_(sheet);
    var lastRow = sheet.getLastRow();

    if (rowIndex > lastRow) {
      return { ok: false, error: "ไม่พบแถวที่ระบุใน Google Sheet" };
    }

    var currentValues = sheet
      .getRange(rowIndex, 1, 1, headers.length)
      .getValues()[0];
    var updatedRow = [];

    for (var c = 0; c < headers.length; c++) {
      var header = headers[c];
      if (Object.prototype.hasOwnProperty.call(data, header)) {
        var val = data[header];
        if (
          (header === "ยอดรวม" || header === "จ่ายแล้ว" || header === "จำนวนช่อ") &&
          String(val).trim() !== ""
        ) {
          var num = Number(String(val).replace(/[,฿\s]/g, ""));
          if (!isNaN(num)) val = num;
        }
        updatedRow.push(val);
      } else {
        updatedRow.push(currentValues[c]);
      }
    }

    sheet.getRange(rowIndex, 1, 1, headers.length).setValues([updatedRow]);
    SpreadsheetApp.flush();

    return {
      ok: true,
      rowIndex: rowIndex,
      message: "อัปเดตออเดอร์เรียบร้อยแล้ว",
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 4. toggleStatus (สถานะงาน: ยังไม่ทำ / ทำแล้ว)
 */
function handleToggleStatus_(payload) {
  var rowIndex = Number(payload.rowIndex);
  var newStatus = String(payload.status || "").trim();
  var statusColName = String(payload.statusColumn || "สถานะงาน").trim();

  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: "rowIndex ไม่ถูกต้อง" };
  }
  if (!newStatus) {
    return { ok: false, error: "ไม่ได้ระบุค่าสถานะใหม่" };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = getTargetSheet_();
    var colIndex = ensureColumn_(sheet, statusColName, ["สถานะงาน", "สถานะ", "status"]);
    sheet.getRange(rowIndex, colIndex).setValue(newStatus);
    SpreadsheetApp.flush();

    return {
      ok: true,
      rowIndex: rowIndex,
      status: newStatus,
      message: "เปลี่ยนสถานะงานเรียบร้อยแล้ว",
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 5. updatePayment (อัปเดตยอดรวม, ยอดจ่ายแล้ว และสถานะการจ่ายเงิน)
 */
function handleUpdatePayment_(payload) {
  var rowIndex = Number(payload.rowIndex);
  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: "rowIndex ไม่ถูกต้อง" };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = getTargetSheet_();
    var headers = getHeaders_(sheet);

    var totalVal = payload.totalAmount !== undefined ? Number(payload.totalAmount) : null;
    var paidVal = payload.paidAmount !== undefined ? Number(payload.paidAmount) : null;
    var payStatus = String(payload.paymentStatus || "").trim();

    // เช็กว่าชีตเป็นโครงสร้างใหม่ (มีคอลัมน์ ยอดรวม / จ่ายแล้ว / สถานะการจ่ายเงิน) หรือโครงสร้างเก่า (มีแค่ ชำระเงิน)
    var hasCleanPaymentCols =
      headers.indexOf("สถานะการจ่ายเงิน") !== -1 ||
      headers.indexOf("จ่ายแล้ว") !== -1;

    if (hasCleanPaymentCols) {
      if (totalVal !== null && !isNaN(totalVal)) {
        var totalCol = ensureColumn_(sheet, "ยอดรวม", []);
        sheet.getRange(rowIndex, totalCol).setValue(totalVal);
      }
      if (paidVal !== null && !isNaN(paidVal)) {
        var paidCol = ensureColumn_(sheet, "จ่ายแล้ว", []);
        sheet.getRange(rowIndex, paidCol).setValue(paidVal);
      }
      if (payStatus) {
        var payStatusCol = ensureColumn_(sheet, "สถานะการจ่ายเงิน", []);
        sheet.getRange(rowIndex, payStatusCol).setValue(payStatus);
      }
    } else {
      // โครงสร้างชีตเก่า: อัปเดตคอลัมน์ "ชำระเงิน" เป็นข้อความที่อ่านง่ายและระบบแปลงกลับได้แม่นยำ
      var legacyCol = ensureColumn_(sheet, "ชำระเงิน", ["ชำระเงิน"]);
      var parts = [];
      if (totalVal !== null && !isNaN(totalVal) && totalVal > 0) {
        parts.push("ยอด " + totalVal);
      }
      if (payStatus === "จ่ายครบแล้ว") {
        parts.push("จ่ายครบแล้ว" + (paidVal ? " " + paidVal : ""));
      } else if (payStatus === "จ่ายบางส่วน") {
        parts.push("จ่ายแล้ว " + (paidVal || 0));
      } else {
        parts.push("ยังไม่จ่าย");
      }
      sheet.getRange(rowIndex, legacyCol).setValue(parts.join(" "));
    }

    SpreadsheetApp.flush();

    return {
      ok: true,
      rowIndex: rowIndex,
      paymentStatus: payStatus,
      message: "อัปเดตการชำระเงินเรียบร้อยแล้ว",
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * HTTP GET Handler
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || "getOrders";
    if (action === "getOrders") {
      return jsonResponse_(handleGetOrders_());
    }
    return jsonResponse_({ ok: false, error: "ไม่รองรับ action: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/**
 * HTTP POST Handler (text/plain;charset=utf-8 JSON string เพื่อเลี่ยง CORS Preflight)
 */
function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) || "{}";
    var payload = JSON.parse(rawBody);
    var action = payload.action;

    if (action === "getOrders") {
      return jsonResponse_(handleGetOrders_());
    }
    if (action === "addOrder") {
      return jsonResponse_(handleAddOrder_(payload));
    }
    if (action === "updateOrder") {
      return jsonResponse_(handleUpdateOrder_(payload));
    }
    if (action === "toggleStatus") {
      return jsonResponse_(handleToggleStatus_(payload));
    }
    if (action === "updatePayment") {
      return jsonResponse_(handleUpdatePayment_(payload));
    }

    return jsonResponse_({
      ok: false,
      error: "ไม่รู้จักคำสั่ง action: " + String(action),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/* ============================================================================
 * ฟังก์ชันจัดระเบียบ Google Sheet ให้เป็นระบบ (กด Run ครั้งเดียวใน Apps Script)
 * - สำรองชีตเดิมไว้ที่แท็บ "Backup_เดิม" อัตโนมัติ (ข้อมูลเก่าไม่หาย)
 * - รวมแถวช่อเพิ่มเติมของลูกค้าคนเดียวกันให้อยู่ในออเดอร์เดียวกัน
 * - แปลงวันที่ภาษาไทย (เช่น "10 ธค.69") เป็น YYYY-MM-DD (เช่น "2026-12-10")
 * - แยกช่อง ยอดรวม / จ่ายแล้ว / สถานะการจ่ายเงิน / สถานะงาน อย่างชัดเจน
 * ============================================================================ */

function parseThaiDateToISO_(raw) {
  var s = String(raw || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  var months = {
    "มค": 1, "ม.ค": 1, "มกราคม": 1,
    "กพ": 2, "ก.พ": 2, "กุมภาพันธ์": 2,
    "มีค": 3, "มี.ค": 3, "มีนาคม": 3,
    "เมย": 4, "เม.ย": 4, "เมษายน": 4,
    "พค": 5, "พ.ค": 5, "พฤษภาคม": 5,
    "มิย": 6, "มิ.ย": 6, "มิถุนายน": 6,
    "กค": 7, "ก.ค": 7, "กรกฎาคม": 7,
    "สค": 8, "ส.ค": 8, "สิงหาคม": 8,
    "กย": 9, "ก.ย": 9, "กันยายน": 9,
    "ตค": 10, "ต.ค": 10, "ตุลาคม": 10,
    "พย": 11, "พ.ย": 11, "พฤศจิกายน": 11,
    "ธค": 12, "ธ.ค": 12, "ธันวาคม": 12,
  };

  var m = s.match(/(\d{1,2})\s*([ก-ฮ\.]+)\s*(\d{2,4})?/);
  if (!m) return s;

  var day = parseInt(m[1], 10);
  var mKey = m[2].replace(/\.+$/, "");
  var month = months[mKey] || months[m[2]];
  if (!month) return s;

  var year = new Date().getFullYear();
  if (m[3]) {
    var yNum = parseInt(m[3], 10);
    if (yNum < 100) {
      // พ.ศ. 2 หลัก เช่น 69 -> 2569 -> ค.ศ. 2026
      year = 2500 + yNum - 543;
    } else if (yNum > 2400) {
      year = yNum - 543;
    } else {
      year = yNum;
    }
  }

  var mm = month < 10 ? "0" + month : String(month);
  var dd = day < 10 ? "0" + day : String(day);
  return year + "-" + mm + "-" + dd;
}

function parseLegacyPayment_(raw) {
  var s = String(raw || "").trim();
  var total = 0;
  var paid = 0;
  var status = "ยังไม่จ่าย";

  if (!s) return { total: 0, paid: 0, status: status };

  // หาผลรวมหลังเครื่องหมาย = ก่อน (เช่น ยอด589+199=788)
  var eqMatch = s.match(/=\s*(\d+(?:\.\d+)?)/);
  if (eqMatch) {
    total = Number(eqMatch[1]);
  } else {
    var totalMatch = s.match(/(?:ยอดรวม|ยอด)\s*(\d+(?:\.\d+)?)/);
    if (totalMatch) {
      total = Number(totalMatch[1]);
    } else {
      var firstNum = s.match(/(\d+(?:\.\d+)?)/);
      if (firstNum) total = Number(firstNum[1]);
    }
  }

  var paidMatch = s.match(/(?:จ่ายแล้ว|มัดจำ|โอนแล้ว)\s*(\d+(?:\.\d+)?)/);
  if (paidMatch) {
    paid = Number(paidMatch[1]);
  } else if (s.indexOf("จ่ายครบ") !== -1 || s.indexOf("โอนครบ") !== -1) {
    paid = total;
  }

  if (total > 0 && paid >= total) {
    status = "จ่ายครบแล้ว";
    paid = total;
  } else if (paid > 0) {
    status = "จ่ายบางส่วน";
  } else {
    status = "ยังไม่จ่าย";
  }

  return { total: total, paid: paid, status: status };
}

function migrateToCleanSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = getTargetSheet_();
  var headers = getHeaders_(sheet);

  // ถ้าเป็นโครงสร้างใหม่อยู่แล้ว ไม่ต้องรันซ้ำ
  if (headers.indexOf("รหัสออเดอร์") !== -1 && headers.indexOf("รายการช่อ") !== -1) {
    SpreadsheetApp.getUi().alert("ชีตนี้ถูกจัดระเบียบเป็นโครงสร้างใหม่เรียบร้อยแล้วครับ!");
    return;
  }

  // 1. สำรองชีตเดิมไว้ก่อน (กันข้อมูลหาย 100%)
  var backupName = "Backup_เดิม";
  if (ss.getSheetByName(backupName)) {
    backupName = "Backup_เดิม_" + Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyyMMdd_HHmm");
  }
  sheet.copyTo(ss).setName(backupName);

  // 2. อ่านข้อมูลเดิมทั้งหมด
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var values = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];

  function colIdx(name) {
    return headers.indexOf(name);
  }

  var iId = colIdx("ลำดับ");
  var iName = colIdx("ชื่อลูกค้า");
  var iChannel = colIdx("ช่องทางติดต่อ");
  var iSize = colIdx("ช่อsize");
  var iDetail = colIdx("ออเดอร์ (ลักษณะคำสั่งซื้อ)");
  var iCard = colIdx("การ์ด");
  var iDate = colIdx("วันที่รับ");
  var iDelivery = colIdx("จัดส่ง/รับเอง เวลา");
  var iPay = colIdx("ชำระเงิน");
  var iStatus = colIdx("สถานะ");

  var grouped = [];
  var current = null;

  for (var r = 0; r < values.length; r++) {
    var row = values[r];
    var name = iName !== -1 ? String(row[iName] || "").trim() : "";
    var size = iSize !== -1 ? String(row[iSize] || "").trim() : "";
    var detail = iDetail !== -1 ? String(row[iDetail] || "").trim() : "";
    var card = iCard !== -1 ? String(row[iCard] || "").trim() : "";

    // ข้ามแถวว่างสนิท
    if (!name && !size && !detail && !card) continue;

    var bouquetLine =
      "• " +
      (size ? "[" + size + "] " : "") +
      (detail || "-") +
      (card ? " | การ์ด: " + card : "");

    if (name !== "" || !current) {
      var rawId = iId !== -1 ? String(row[iId] || "").trim() : "";
      var num = parseInt(rawId, 10);
      var orderNum = !isNaN(num) ? num : grouped.length + 1;
      var pad = orderNum < 10 ? "00" + orderNum : orderNum < 100 ? "0" + orderNum : String(orderNum);

      var payParsed = parseLegacyPayment_(iPay !== -1 ? row[iPay] : "");
      var rawStatus = iStatus !== -1 ? String(row[iStatus] || "").trim() : "";

      current = {
        orderId: "ORD-" + pad,
        date: parseThaiDateToISO_(iDate !== -1 ? row[iDate] : ""),
        delivery: iDelivery !== -1 ? String(row[iDelivery] || "").trim() : "",
        customer: name || "ไม่ระบุชื่อ",
        channel: iChannel !== -1 ? String(row[iChannel] || "").trim() : "",
        bouquets: [bouquetLine],
        total: payParsed.total,
        paid: payParsed.paid,
        payStatus: payParsed.status,
        workStatus: rawStatus || "ยังไม่ทำ",
        note: "",
      };
      grouped.push(current);
    } else {
      // แถวช่อเพิ่มเติมของลูกค้าคนก่อนหน้า -> รวมเข้าออเดอร์เดียวกัน!
      current.bouquets.push(bouquetLine);
    }
  }

  // 3. ล้างชีตหลักแล้วเขียนหัวตารางใหม่ + ข้อมูลที่จัดระเบียบแล้ว
  sheet.clear();
  sheet.getRange(1, 1, 1, CLEAN_HEADERS.length).setValues([CLEAN_HEADERS]);
  sheet
    .getRange(1, 1, 1, CLEAN_HEADERS.length)
    .setBackground("#F8C8DC")
    .setFontColor("#3D2C2E")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  sheet.setFrozenRows(1);

  if (grouped.length > 0) {
    var outRows = grouped.map(function (o) {
      return [
        o.orderId,
        o.date,
        o.delivery,
        o.customer,
        o.channel,
        o.bouquets.length,
        o.bouquets.join("\n"),
        o.total,
        o.paid,
        o.payStatus,
        o.workStatus,
        o.note,
      ];
    });
    sheet.getRange(2, 1, outRows.length, CLEAN_HEADERS.length).setValues(outRows);
    // ตั้งค่า Wrap text คอลัมน์รายการช่อ และจัดรูปแบบตัวเลขยอดเงิน
    sheet.getRange(2, 7, outRows.length, 1).setWrap(true);
    sheet.getRange(2, 8, outRows.length, 2).setNumberFormat("#,##0");
  }

  sheet.autoResizeColumns(1, CLEAN_HEADERS.length);
  sheet.setColumnWidth(7, 360);
  SpreadsheetApp.flush();
}
