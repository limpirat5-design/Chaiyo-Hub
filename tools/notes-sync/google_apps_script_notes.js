/**
 * ============================================================================
 * CHAIYO WORKSPACE — NOTES & EMAIL CLOUD SYNC (GOOGLE DRIVE / APPS SCRIPT)
 * เก็บโน้ตและรูปภาพไว้ใน Google Drive ของคุณเอง 100% (ฟรีและปลอดภัย)
 * ============================================================================
 *
 * วิธีติดตั้ง (5 ขั้นตอนง่ายๆ):
 * 1. เปิด https://script.google.com -> กด "โปรเจกต์ใหม่" (New project)
 * 2. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดไฟล์นี้ลงไป -> กด Ctrl+S ตั้งชื่อเช่น "Chaiyo Notes Sync"
 * 3. (แนะนำเพื่อความปลอดภัย) แก้ค่า SYNC_SECRET ด้านล่างเป็นรหัสลับที่คุณตั้งเอง (หรือเว้นว่างไว้ก็ได้)
 * 4. กดปุ่มสีน้ำเงิน "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
 *    -> กด "ทำให้ใช้งานได้" แล้วกดอนุญาตสิทธิ์ Google Drive
 * 5. คัดลอก "URL ของเว็บแอป" (ลงท้ายด้วย /exec) ไปวางในหน้าตั้งค่า "☁️ ซิงค์คลาวด์" ของ Chaiyo Workspace
 */

// ตั้งรหัสลับสำหรับซิงค์ (ต้องกรอกให้ตรงกันในเว็บทุกเครื่อง — เว้นว่าง "" ได้หากไม่ต้องการใช้รหัสลับ)
const SYNC_SECRET = "";

const FOLDER_NAME = "Chaiyo_Notes_Cloud_Sync";
const FILE_NAME = "chaiyo_notes_data.json";

function getOrCreateDataFile_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  const files = folder.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    return files.next();
  }
  const initial = JSON.stringify({ version: 1, updatedAt: Date.now(), notes: [], deletedIds: [] }, null, 2);
  return folder.createFile(FILE_NAME, initial, MimeType.PLAIN_TEXT);
}

function readCloudData_() {
  const file = getOrCreateDataFile_();
  try {
    const raw = file.getBlob().getDataAsString("UTF-8");
    const parsed = JSON.parse(raw || "{}");
    return {
      version: 1,
      updatedAt: Number(parsed.updatedAt) || 0,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : []
    };
  } catch (e) {
    return { version: 1, updatedAt: 0, notes: [], deletedIds: [] };
  }
}

function writeCloudData_(payload) {
  const file = getOrCreateDataFile_();
  file.setContent(JSON.stringify(payload));
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized_(token) {
  if (!SYNC_SECRET) return true;
  return String(token || "").trim() === String(SYNC_SECRET).trim();
}

function mergeNotes_(cloudData, clientNotes, clientDeletedIds) {
  const deletedSet = {};
  (cloudData.deletedIds || []).forEach(function (d) {
    if (d && d.id) deletedSet[d.id] = Math.max(deletedSet[d.id] || 0, Number(d.at) || 0);
  });
  (clientDeletedIds || []).forEach(function (d) {
    if (d && d.id) deletedSet[d.id] = Math.max(deletedSet[d.id] || 0, Number(d.at) || 0);
  });

  const noteMap = {};
  (cloudData.notes || []).forEach(function (n) {
    if (!n || !n.id) return;
    noteMap[n.id] = n;
  });
  (clientNotes || []).forEach(function (n) {
    if (!n || !n.id) return;
    const prev = noteMap[n.id];
    if (!prev || (Number(n.updatedAt) || 0) >= (Number(prev.updatedAt) || 0)) {
      noteMap[n.id] = n;
    }
  });

  const mergedNotes = [];
  Object.keys(noteMap).forEach(function (id) {
    const n = noteMap[id];
    const delAt = deletedSet[id] || 0;
    if (delAt > (Number(n.updatedAt) || 0)) return;
    mergedNotes.push(n);
  });

  // Keep deleted tombstones for 90 days only
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const deletedIds = Object.keys(deletedSet)
    .filter(function (id) { return deletedSet[id] >= cutoff; })
    .map(function (id) { return { id: id, at: deletedSet[id] }; });

  return {
    version: 1,
    updatedAt: Date.now(),
    notes: mergedNotes,
    deletedIds: deletedIds
  };
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!isAuthorized_(params.token)) {
      return jsonOut_({ ok: false, error: "รหัสลับซิงค์ (Sync Token) ไม่ถูกต้อง" });
    }
    if (params.action === "ping") {
      return jsonOut_({ ok: true, message: "เชื่อมต่อ Google Drive Notes Sync สำเร็จ!", serverTime: Date.now() });
    }
    const cloud = readCloudData_();
    return jsonOut_({ ok: true, data: cloud });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const req = JSON.parse(bodyText);
    if (!isAuthorized_(req.token)) {
      return jsonOut_({ ok: false, error: "รหัสลับซิงค์ (Sync Token) ไม่ถูกต้อง" });
    }
    const cloud = readCloudData_();
    const merged = mergeNotes_(cloud, req.notes || [], req.deletedIds || []);
    writeCloudData_(merged);
    return jsonOut_({ ok: true, data: merged });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}
