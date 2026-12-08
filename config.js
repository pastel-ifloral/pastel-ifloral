/**
 * การตั้งค่าหลักของเว็บแอปจัดการออเดอร์ร้านดอกไม้ Pastel.ifloral (v2)
 * รองรับทั้งโครงสร้าง Google Sheet แบบใหม่ที่เป็นระบบ และแบบเดิมโดยอัตโนมัติ
 */
window.APP_CONFIG = {
  // 1. URL ของ Google Apps Script Web App
  API_URL:
    "https://script.google.com/macros/s/AKfycbzzMP1Y9I29kjvayInnqQdOJR6joXZTgGz0U5NDeJ8dW35lbHGXilef_GCpoiEjiMB63g/exec",

  // 2. รหัสผ่าน / PIN เข้าใช้งานหน้าเว็บ (เว้นว่าง "" เพื่อปิด)
  PIN_CODE: "254709",

  // 3. ชื่อร้านและคำอธิบาย
  SHOP_NAME: "Pastel.ifloral",
  SHOP_SUBTITLE: "ระบบจัดการออเดอร์ร้านดอกไม้",

  // 4. ค่าสถานะงาน
  STATUS_VALUES: {
    PENDING: "ยังไม่ทำ",
    DONE: "ทำแล้ว",
  },

  DONE_STATUS_KEYWORDS: [
    "ทำแล้ว",
    "ทำเสร็จแล้ว",
    "เสร็จแล้ว",
    "ส่งแล้ว",
    "จัดส่งแล้ว",
    "เรียบร้อย",
    "done",
    "completed",
  ],

  // 5. ค่าสถานะการชำระเงิน
  PAYMENT_VALUES: {
    UNPAID: "ยังไม่จ่าย",
    PARTIAL: "จ่ายบางส่วน",
    PAID: "จ่ายครบแล้ว",
  },

  // 6. โครงสร้างคอลัมน์มาตรฐานแบบใหม่ (12 คอลัมน์ เป็นระบบ รองรับ 1 คนสั่งหลายช่อ)
  CLEAN_COLUMNS: {
    orderId: "รหัสออเดอร์",
    deliveryDate: "วันที่รับ",
    deliveryMethod: "เวลา/วิธีจัดส่ง",
    customerName: "ชื่อลูกค้า",
    contactChannel: "ช่องทางติดต่อ",
    bouquetCount: "จำนวนช่อ",
    bouquets: "รายการช่อ",
    totalAmount: "ยอดรวม",
    paidAmount: "จ่ายแล้ว",
    paymentStatus: "สถานะการจ่ายเงิน",
    status: "สถานะงาน",
    note: "หมายเหตุ",
  },

  // 7. โครงสร้างคอลัมน์เดิม (Fallback อัตโนมัติหากยังไม่ได้รัน migrateToCleanSheet)
  LEGACY_COLUMNS: {
    orderId: "ลำดับ",
    customerName: "ชื่อลูกค้า",
    contactChannel: "ช่องทางติดต่อ",
    bouquetSize: "ช่อsize",
    flowerDetails: "ออเดอร์ (ลักษณะคำสั่งซื้อ)",
    cardMessage: "การ์ด",
    deliveryDate: "วันที่รับ",
    deliveryMethod: "จัดส่ง/รับเอง เวลา",
    paymentText: "ชำระเงิน",
    status: "สถานะ",
  },
};
