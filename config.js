/**
 * การตั้งค่าหลักของเว็บแอปจัดการออเดอร์ร้านดอกไม้ Pastel.ifloral
 * เชื่อมต่อกับ Google Sheet ของร้านโดยตรง
 */
window.APP_CONFIG = {
  // 1. วาง URL ของ Google Apps Script Web App ที่ได้จากการ Deploy (ลงท้ายด้วย /exec)
  // หากเว้นว่างไว้ ("") ระบบจะทำงานใน "โหมดทดลองใช้งาน (Demo Mode)"
  API_URL: "https://script.google.com/macros/s/AKfycbzzMP1Y9I29kjvayInnqQdOJR6joXZTgGz0U5NDeJ8dW35lbHGXilef_GCpoiEjiMB63g/exec",

  // 2. รหัสผ่าน / PIN อย่างง่ายสำหรับเข้าใช้งานหน้าเว็บ (เว้นว่าง "" หากไม่ต้องการล็อกรหัสผ่าน)
  // ตัวอย่าง: "1234"
  PIN_CODE: "254709",

  // 3. ชื่อร้านและข้อความหัวเว็บ
  SHOP_NAME: "Pastel.ifloral",
  SHOP_SUBTITLE: "ระบบจัดการออเดอร์ร้านดอกไม้",

  // 4. ค่าสถานะหลักที่จะบันทึกกลับลงใน Google Sheet เมื่อกดสลับสถานะ
  STATUS_VALUES: {
    PENDING: "ยังไม่ทำ",
    DONE: "ทำแล้ว",
  },

  // คำที่ระบบจะถือว่าเป็นสถานะ "ทำเสร็จแล้ว / ส่งแล้ว"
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

  // 5. ชื่อคอลัมน์ในแถวที่ 1 ของ Google Sheet ร้าน Pastel.ifloral
  // (ตรงตามชีตจริง + คอลัมน์ "สถานะ" ซึ่ง Code.gs จะสร้างเพิ่มให้ท้ายตารางอัตโนมัติ)
  COLUMNS: {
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
  },
};
