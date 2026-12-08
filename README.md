# 💐 Flower Shop Order Manager

เว็บแอปพลิเคชันจัดการออเดอร์ร้านดอกไม้โทนสีพาสเทล ออกแบบแบบ **Mobile-First Responsive UI** ใช้งานลื่นไหลทั้งบนมือถือและคอมพิวเตอร์ เชื่อมต่อกับ **Google Sheets แบบ Two-Way Sync** (อ่าน เพิ่ม แก้ไข และเปลี่ยนสถานะได้จริง) และโฮสต์ฟรีบน **GitHub Pages**

## โครงสร้างไฟล์

```text
Orderfloral/
├── index.html                  # หน้าหลักของเว็บแอป (HTML5 + Tailwind CSS CDN)
├── styles.css                  # ธีมพาสเทล, แอนิเมชัน Bottom Sheet / Modal และ Skeleton
├── config.js                   # ไฟล์ตั้งค่า URL ของ Apps Script, PIN และชื่อคอลัมน์
├── app.js                      # ลอจิกหลัก Two-Way Sync (CORS-safe) + โหมดทดลองใช้งาน
├── google-apps-script/
│   └── Code.gs                 # โค้ด Backend สำหรับนำไปวางใน Google Apps Script
└── README.md                   # คู่มือการติดตั้งและ Deploy
```

---

## ส่วนที่ 1: การนำ `Code.gs` ไปวางใน Google Sheet และ Deploy เป็น Web App

1. **เปิดไฟล์ Google Sheet** ที่ใช้เก็บออเดอร์ร้านดอกไม้ของคุณ
   - ตรวจสอบให้แน่ใจว่า **แถวที่ 1 (Row 1)** เป็นชื่อหัวคอลัมน์ (เช่น `รหัสออเดอร์`, `วันที่รับ/ส่ง`, `เวลา`, `ชื่อลูกค้า`, `เบอร์โทร`, `รายละเอียดดอกไม้`, `ข้อความในการ์ด`, `วิธีรับ/ที่อยู่จัดส่ง`, `ราคา`, `การชำระเงิน`, `สถานะ`, `หมายเหตุ`)
   - *หมายเหตุ:* หากคุณเริ่มจากชีตเปล่า สามารถรันฟังก์ชัน `setupSampleSheet` ในขั้นตอนที่ 3 เพื่อสร้างหัวคอลัมน์มาตรฐานให้อัตโนมัติได้
2. ไปที่เมนูด้านบน **ส่วนขยาย (Extensions) → Apps Script**
3. ลบโค้ดเดิมทั้งหมดในไฟล์ `Code.gs` แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `google-apps-script/Code.gs` ไปวางแทน จากนั้นกด **บันทึก (Ctrl+S)**
   - *(เลือกทำได้ถ้าเริ่มจากชีตเปล่า)* เลือกฟังก์ชัน `setupSampleSheet` ที่แถบด้านบนแล้วกด **เรียกใช้ (Run)** 1 ครั้ง เพื่อสร้างหัวตาราง
4. กดปุ่มสีน้ำเงินมุมขวาบน **ทำให้ใช้งานได้ (Deploy) → การทำให้ใช้งานได้รายการใหม่ (New deployment)**
5. คลิกไอคอนฟันเฟืองข้างคำว่า "เลือกประเภท" แล้วเลือก **เว็บแอป (Web app)**
6. ตั้งค่าดังนี้:
   - **คำอธิบาย (Description):** `Flower Shop Order API v1`
   - **ดำเนินการในฐานะ (Execute as):** `ฉัน (Me)`
   - **ผู้ที่มีสิทธิ์เข้าถึง (Who has access):** `ทุกคน (Anyone)` *(จำเป็นเพื่อให้หน้าเว็บ GitHub Pages เรียกใช้งานได้)*
7. กด **ทำให้ใช้งานได้ (Deploy)** → กด **ให้สิทธิ์เข้าถึง (Authorize access)** → เลือกบัญชี Google ของคุณ → หากขึ้นหน้าเตือน "Google ยังไม่ได้ยืนยันแอปนี้" ให้กด **ขั้นสูง (Advanced) → ไปที่ ... (ไม่ปลอดภัย) → อนุญาต (Allow)**
8. คัดลอก **URL ของเว็บแอป (Web app URL)** ที่ลงท้ายด้วย `/exec` เก็บไว้

> **หมายเหตุสำคัญเมื่อแก้ไข `Code.gs` ในอนาคต:** ทุกครั้งที่แก้โค้ดใน Apps Script ต้องกด **Deploy → Manage deployments → กดรูปดินสอ → เลือก New version → กด Deploy** เพื่อให้โค้ดใหม่มีผลกับ URL เดิม

---

## ส่วนที่ 2: การเชื่อมต่อ Frontend และการ Deploy ขึ้น GitHub Pages

### 1. ตั้งค่าไฟล์ `config.js`
เปิดไฟล์ `config.js` แล้วนำ URL ที่ได้จากส่วนที่ 1 มาวางในช่อง `API_URL`:

```javascript
window.APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
  PIN_CODE: "", // ใส่เลข PIN เช่น "1234" หากต้องการล็อกก่อนเข้าใช้งาน
  SHOP_NAME: "ชื่อร้านดอกไม้ของคุณ",
  ...
};
```

- หาก Google Sheet ของคุณใช้ชื่อหัวคอลัมน์ในแถวที่ 1 ต่างจากค่าเริ่มต้น ให้แก้ข้อความฝั่งขวาในส่วน `COLUMNS` ของ `config.js` ให้ตรงกับหัวคอลัมน์ในชีตได้เลย
- หากชีตมีคอลัมน์เพิ่มเติมจากนี้ ระบบจะอ่านจากแถวที่ 1 แบบ Dynamic และนำมาแสดงในหน้ารายละเอียดและฟอร์มเพิ่ม/แก้ไขให้อัตโนมัติ

### 2. นำขึ้น GitHub Pages (ฟรี 100%)
1. สร้าง Repository ใหม่บน GitHub (เช่น `flower-order-manager`)
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ (`index.html`, `styles.css`, `config.js`, `app.js`, `README.md`) ขึ้นไปยัง branch `main` (ผ่าน Git CLI หรือกด **Add file → Upload files** บนหน้าเว็บ GitHub)
3. ไปที่แท็บ **Settings** ของ Repository → เลือกเมนู **Pages** ด้านซ้าย
4. ในหัวข้อ **Build and deployment**:
   - **Source:** เลือก `Deploy from a branch`
   - **Branch:** เลือก `main` และโฟลเดอร์ `/ (root)` แล้วกด **Save**
5. รอประมาณ 1–2 นาที GitHub จะแสดงลิงก์เว็บไซต์ของคุณ เช่น `https://<username>.github.io/flower-order-manager/`
6. เปิดลิงก์บนมือถือ แล้วกด **"เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)"** เพื่อใช้งานเหมือนแอปมือถือได้ทันที!
