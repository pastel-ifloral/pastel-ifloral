/**
 * Pastel.ifloral — Google Apps Script Backend API
 * รองรับการทำงานแบบ Two-Way Sync กับหน้าเว็บ GitHub Pages
 *
 * คำสั่งที่รองรับ:
 * 1. getOrders    (GET หรือ POST) — ดึงออเดอร์ทั้งหมด + ชื่อคอลัมน์แถวที่ 1 แบบ Dynamic + rowIndex
 * 2. addOrder     (POST)          — เพิ่มออเดอร์ใหม่ต่อท้ายตาราง (รัน "ลำดับ" อัตโนมัติ)
 * 3. updateOrder  (POST)          — แก้ไขข้อมูลออเดอร์ตาม rowIndex
 * 4. toggleStatus (POST)          — อัปเดตเฉพาะช่อง "สถานะ" อย่างรวดเร็ว (สร้างคอลัมน์ให้อัตโนมัติหากยังไม่มี)
 */

// ชื่อแท็บ (Sheet) ที่ต้องการใช้งาน (เว้นว่าง "" เพื่อใช้แท็บแรกของไฟล์โดยอัตโนมัติ)
var SHEET_NAME = "";

var DEFAULT_STATUS_COLUMN = "สถานะ";
var DEFAULT_ORDER_ID_COLUMN = "ลำดับ";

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
    var lowerHeader = String(headerName || "").toLowerCase();
    if (
      lowerHeader.indexOf("เวลา") !== -1 &&
      lowerHeader.indexOf("จัดส่ง") === -1 &&
      lowerHeader.indexOf("วัน") === -1
    ) {
      return Utilities.formatDate(val, timeZone, "HH:mm");
    }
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

/**
 * ตรวจสอบว่ามีคอลัมน์ "สถานะ" ในแถวที่ 1 หรือยัง หากยังไม่มีให้สร้างเพิ่มที่คอลัมน์ท้ายสุดอัตโนมัติ
 * คืนค่าเป็นหมายเลขคอลัมน์ (1-indexed)
 */
function ensureStatusColumn_(sheet, statusColName) {
  var headers = getHeaders_(sheet);
  var target = String(statusColName || DEFAULT_STATUS_COLUMN).trim();

  for (var i = 0; i < headers.length; i++) {
    if (headers[i].toLowerCase() === target.toLowerCase()) {
      return i + 1;
    }
  }
  for (var j = 0; j < headers.length; j++) {
    var hLower = headers[j].toLowerCase();
    if (hLower.indexOf("สถานะ") !== -1 || hLower.indexOf("status") !== -1) {
      return j + 1;
    }
  }

  // ยังไม่มีคอลัมน์สถานะ -> เพิ่มที่ท้ายตารางแถวที่ 1 อัตโนมัติ
  var newCol = sheet.getLastColumn() + 1;
  var headerCell = sheet.getRange(1, newCol);
  headerCell
    .setValue(target)
    .setBackground("#F8C8DC")
    .setFontColor("#3D2C2E")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  return newCol;
}

/**
 * หาเลขลำดับถัดไปจากคอลัมน์ "ลำดับ"
 */
function getNextOrderNumber_(sheet, colIndex) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return "1";
  var vals = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
  var maxNum = 0;
  for (var i = 0; i < vals.length; i++) {
    var n = parseInt(vals[i][0], 10);
    if (!isNaN(n) && n > maxNum) {
      maxNum = n;
    }
  }
  return String(maxNum + 1);
}

/**
 * 1. getOrders: ดึงข้อมูลออเดอร์ทั้งหมดพร้อมเลขแถว (rowIndex)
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
 * 2. addOrder: เพิ่มออเดอร์ใหม่ต่อท้ายตาราง
 */
function handleAddOrder_(payload) {
  var data = payload.data || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = getTargetSheet_();
    // หากมีการส่งค่าสถานะมาแต่ในชีตยังไม่มีคอลัมน์สถานะ ให้สร้างเพิ่มให้อัตโนมัติ
    if (
      Object.prototype.hasOwnProperty.call(data, DEFAULT_STATUS_COLUMN) &&
      String(data[DEFAULT_STATUS_COLUMN] || "").trim() !== ""
    ) {
      ensureStatusColumn_(sheet, DEFAULT_STATUS_COLUMN);
    }

    var headers = getHeaders_(sheet);
    if (headers.length === 0) {
      return { ok: false, error: "ไม่พบหัวคอลัมน์ในแถวที่ 1 ของ Google Sheet" };
    }

    var nextRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    var newRow = [];

    for (var c = 0; c < headers.length; c++) {
      var header = headers[c];
      var val = data[header] !== undefined ? data[header] : "";

      // รันเลขลำดับอัตโนมัติ (1, 2, 3...) หากเว้นว่างไว้
      if (header === DEFAULT_ORDER_ID_COLUMN && String(val).trim() === "") {
        val = getNextOrderNumber_(sheet, c + 1);
      }

      // เก็บเบอร์โทรเป็นข้อความเพื่อไม่ให้เลข 0 หาย
      if (
        (header.indexOf("เบอร์") !== -1 ||
          header.toLowerCase().indexOf("phone") !== -1) &&
        String(val).trim() !== "" &&
        String(val).charAt(0) !== "'"
      ) {
        val = "'" + String(val).trim();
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
 * 3. updateOrder: แก้ไขข้อมูลออเดอร์ตาม rowIndex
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
    if (
      Object.prototype.hasOwnProperty.call(data, DEFAULT_STATUS_COLUMN) &&
      String(data[DEFAULT_STATUS_COLUMN] || "").trim() !== ""
    ) {
      ensureStatusColumn_(sheet, DEFAULT_STATUS_COLUMN);
    }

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
        updatedRow.push(data[header]);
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
 * 4. toggleStatus: อัปเดตเฉพาะช่องสถานะอย่างรวดเร็ว
 */
function handleToggleStatus_(payload) {
  var rowIndex = Number(payload.rowIndex);
  var newStatus = String(payload.status || "").trim();
  var statusColName = String(
    payload.statusColumn || DEFAULT_STATUS_COLUMN
  ).trim();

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
    var colIndex = ensureStatusColumn_(sheet, statusColName);

    sheet.getRange(rowIndex, colIndex).setValue(newStatus);
    SpreadsheetApp.flush();

    return {
      ok: true,
      rowIndex: rowIndex,
      status: newStatus,
      message: "เปลี่ยนสถานะเรียบร้อยแล้ว",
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
 * HTTP POST Handler (รับ text/plain;charset=utf-8 JSON string เพื่อเลี่ยง CORS Preflight)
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

    return jsonResponse_({
      ok: false,
      error: "ไม่รู้จักคำสั่ง action: " + String(action),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}
