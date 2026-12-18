/**
 * ============================================================================
 * CHAIYO WORKSPACE — การตั้งค่าร่วมกันทุกสาขา (Shared Branch Config)
 * ============================================================================
 * วิธีตั้งค่าให้ทุกสาขาเห็นโน้ตและร่าง Email ชุดเดียวกันอัตโนมัติ:
 * 1. นำไฟล์ tools/notes-sync/google_apps_script_notes.js ไป Deploy บน script.google.com
 * 2. คัดลอก "URL ของเว็บแอป" (ลงท้ายด้วย /exec) มาวางระหว่างเครื่องหมาย "" ด้านล่างนี้
 * 3. บันทึกไฟล์ (Ctrl+S) — หลังจากนี้ทุกสาขาที่เปิดเว็บนี้จะเห็นโน้ตชุดเดียวกันทันทีโดยไม่ต้องตั้งค่าเอง
 */
window.CHAIYO_SHARED_CONFIG = {
  // URL ของ Google Apps Script Web App สำหรับซิงค์โน้ตและรูปภาพร่วมกันทุกสาขา
  notesCloudUrl: "https://script.google.com/macros/s/AKfycbyVifejlVl-21NFd203rPcbxT9ozdscTuj8MhoJRPJDQVDegso6MsdwUxpUKTOVrzu6Zw/exec",

  // ความถี่ในการดึงข้อมูลอัปเดตจากสาขาอื่นอัตโนมัติ (หน่วย: วินาที)
  autoSyncIntervalSec: 60,

  // URL ของ Google Apps Script Web App สำหรับระบบ Login สาขา (คัดลอก URL /exec มาวางที่นี่)
  branchAuthUrl: "https://script.google.com/macros/s/AKfycbwWaS0gYeInkkY5WnQFpu8EB6MRGrXOxn2TfGATyyBC7BABimQnB44yiMyVLQ_h6mwxLg/exec",

  // ล็อกหน้าจออัตโนมัติเมื่อไม่ได้ใช้งาน (หน่วย: นาที)
  authIdleMinutes: 60
};
