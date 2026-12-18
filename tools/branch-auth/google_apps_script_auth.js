/**
 * ============================================================================
 * CHAIYO WORKSPACE — BRANCH LOGIN & ACCESS CONTROL (GOOGLE SHEETS / APPS SCRIPT)
 * ระบบ Login ประจำสาขา 15 สาขา + ผู้จัดการเขต พร้อมบันทึกประวัติการเข้าใช้งานอัตโนมัติ
 * ============================================================================
 *
 * วิธีติดตั้ง (5 ขั้นตอนง่ายๆ):
 * 1. สร้าง Google Sheets ไฟล์ใหม่ ตั้งชื่อเช่น "Chaiyo Branch Login"
 * 2. ไปที่เมนู "ส่วนขยาย (Extensions)" -> "Apps Script"
 * 3. ลบโค้ดเดิมทั้งหมด แล้วคัดลอกโค้ดไฟล์นี้ไปวางแทน -> กด Ctrl+S เพื่อบันทึก
 * 4. (เลือกฟังก์ชัน setupInitialBranches ด้านบนแล้วกด "เรียกใช้ / Run" 1 ครั้ง เพื่อสร้างตาราง 15 สาขาทันที)
 *    -> กดอนุญาตสิทธิ์ Google Sheets ตามขั้นตอน
 * 5. กดปุ่มสีน้ำเงิน "ทำให้ใช้งานได้ (Deploy)" -> "การทำให้ใช้งานได้รายการใหม่ (New deployment)"
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
 *    -> กด "ทำให้ใช้งานได้" แล้วคัดลอก "URL ของเว็บแอป" (ลงท้ายด้วย /exec)
 *    -> ส่ง URL นั้นกลับมาให้ AI ใส่ลงใน config.js (หรือวางในหน้าตั้งค่า Login ได้ทันที)
 */

const BRANCH_SHEET_NAME = "Branches";
const LOGIN_LOG_SHEET_NAME = "LoginLogs";

// รายชื่อ 15 สาขาตั้งต้น (รหัสผ่านเริ่มต้น = รหัส OC 5 หลัก — แก้ไข/เพิ่ม/ปิดสิทธิ์ได้ใน Google Sheets ทันที)
const INITIAL_BRANCHES = [
  ["20412", "สาขาจอมบึง",       "20412", "branch",  "เปิด", "เปลี่ยนรหัสผ่านในคอลัมน์ C ได้ทันที"],
  ["20422", "สาขาดอนตูม",       "20422", "branch",  "เปิด", ""],
  ["20416", "สาขาสวนผึ้ง",       "20416", "branch",  "เปิด", ""],
  ["20417", "สาขาบ้านคา",        "20417", "branch",  "เปิด", ""],
  ["20419", "สาขานางแก้ว",       "20419", "branch",  "เปิด", ""],
  ["20425", "สาขาด่านทับตะโก",   "20425", "branch",  "เปิด", ""],
  ["20430", "สาขาหุบกระทิง",     "20430", "branch",  "เปิด", ""],
  ["20410", "สาขาชัฏป่าหวาย",    "20410", "branch",  "เปิด", ""],
  ["20433", "สาขาเขาช่องพราน",   "20433", "branch",  "เปิด", ""],
  ["20448", "สาขาหนองเสือ",      "20448", "branch",  "เปิด", ""],
  ["20206", "สาขาท่ามะกา",       "20206", "branch",  "เปิด", ""],
  ["20214", "สาขาลูกแก",         "20214", "branch",  "เปิด", ""],
  ["20209", "สาขาหนองตากยา",     "20209", "branch",  "เปิด", ""],
  ["20213", "สาขาท่าเรือ",       "20213", "branch",  "เปิด", ""],
  ["20232", "สาขาตะคร้ำเอน",     "20232", "branch",  "เปิด", ""],
  ["ADMIN", "สำนักงานเขต (ผู้จัดการเขต)", "20400", "manager", "เปิด", "กรุณาเปลี่ยนรหัสผ่านผู้จัดการเขตในช่องนี้"]
];

function setupInitialBranches() {
  getOrCreateBranchSheet_();
  getOrCreateLoginLogSheet_();
}

function getOrCreateBranchSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(BRANCH_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(BRANCH_SHEET_NAME);
    const headers = ["รหัส OC", "ชื่อสาขา", "รหัสผ่าน", "สิทธิ์ (branch/manager)", "สถานะ (เปิด/ปิด)", "หมายเหตุ"];
    sheet.appendRow(headers);
    const hr = sheet.getRange(1, 1, 1, headers.length);
    hr.setBackground("#0284C7");
    hr.setFontColor("#FFFFFF");
    hr.setFontWeight("bold");
    sheet.setFrozenRows(1);

    // Format OC & Password columns as Plain Text so leading zeros or digits never break
    sheet.getRange(2, 1, INITIAL_BRANCHES.length, 3).setNumberFormat("@");
    sheet.getRange(2, 1, INITIAL_BRANCHES.length, headers.length).setValues(INITIAL_BRANCHES);
    try {
      sheet.setColumnWidth(1, 110);
      sheet.setColumnWidth(2, 230);
      sheet.setColumnWidth(3, 140);
      sheet.setColumnWidth(4, 150);
      sheet.setColumnWidth(5, 110);
      sheet.setColumnWidth(6, 260);
    } catch (e) {}
  }
  return sheet;
}

function getOrCreateLoginLogSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(LOGIN_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(LOGIN_LOG_SHEET_NAME);
    const headers = ["วันเวลา (Timestamp)", "รหัส OC", "ชื่อสาขา", "ชื่อพนักงาน", "สิทธิ์", "อุปกรณ์", "ผลลัพธ์"];
    sheet.appendRow(headers);
    const hr = sheet.getRange(1, 1, 1, headers.length);
    hr.setBackground("#059669");
    hr.setFontColor("#FFFFFF");
    hr.setFontWeight("bold");
    sheet.setFrozenRows(1);
    try {
      sheet.setColumnWidth(1, 180);
      sheet.setColumnWidth(2, 100);
      sheet.setColumnWidth(3, 210);
      sheet.setColumnWidth(4, 150);
      sheet.setColumnWidth(5, 100);
      sheet.setColumnWidth(6, 120);
      sheet.setColumnWidth(7, 160);
    } catch (e) {}
  }
  return sheet;
}

function readAllBranches_() {
  const sheet = getOrCreateBranchSheet_();
  const rows = sheet.getDataRange().getDisplayValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const oc = String(rows[i][0] || "").trim();
    const name = String(rows[i][1] || "").trim();
    const password = String(rows[i][2] || "").trim();
    const role = String(rows[i][3] || "branch").trim().toLowerCase() === "manager" ? "manager" : "branch";
    const status = String(rows[i][4] || "เปิด").trim();
    if (!oc || !name) continue;
    list.push({ oc: oc, name: name, password: password, role: role, status: status });
  }
  return list;
}

function appendLoginLog_(oc, name, staffName, role, device, result) {
  try {
    const sheet = getOrCreateLoginLogSheet_();
    const ts = new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
    sheet.appendRow([
      ts,
      String(oc || ""),
      String(name || ""),
      String(staffName || "-"),
      String(role || "branch"),
      String(device || "Unknown"),
      String(result || "")
    ]);
  } catch (e) {}
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const branches = readAllBranches_();
    const activePublic = branches
      .filter(function (b) { return b.status !== "ปิด" && b.status.toLowerCase() !== "disabled"; })
      .map(function (b) { return { oc: b.oc, name: b.name, role: b.role }; });

    if (params.action === "ping") {
      return jsonOut_({
        ok: true,
        message: "เชื่อมต่อระบบ Login สาขา (Google Sheets) สำเร็จ!",
        branchCount: activePublic.length
      });
    }
    return jsonOut_({
      ok: true,
      branches: activePublic
    });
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

    if (req.action === "login") {
      const ocInput = String(req.oc || "").trim().toUpperCase();
      const pwdInput = String(req.password || "").trim();
      const staffName = String(req.staffName || "").trim().slice(0, 60);
      const device = String(req.device || "Web").trim().slice(0, 40);

      if (!ocInput || !pwdInput) {
        return jsonOut_({ ok: false, error: "กรุณาระบุรหัสสาขา (OC) และรหัสผ่านให้ครบถ้วน" });
      }

      const branches = readAllBranches_();
      const found = branches.find(function (b) { return b.oc.toUpperCase() === ocInput; });

      if (!found) {
        appendLoginLog_(ocInput, "ไม่พบรหัสสาขา", staffName, "-", device, "❌ ไม่พบรหัส OC");
        return jsonOut_({ ok: false, error: "ไม่พบรหัสสาขา (OC) นี้ในระบบ" });
      }

      if (found.status === "ปิด" || found.status.toLowerCase() === "disabled") {
        appendLoginLog_(found.oc, found.name, staffName, found.role, device, "⛔ บัญชีถูกปิดใช้งาน");
        return jsonOut_({ ok: false, error: "สาขานี้ถูกปิดสิทธิ์การใช้งานชั่วคราว กรุณาติดต่อผู้จัดการเขต" });
      }

      if (!found.password || found.password !== pwdInput) {
        appendLoginLog_(found.oc, found.name, staffName, found.role, device, "❌ รหัสผ่านไม่ถูกต้อง");
        return jsonOut_({ ok: false, error: "รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" });
      }

      appendLoginLog_(found.oc, found.name, staffName, found.role, device, "✅ เข้าสู่ระบบสำเร็จ");
      return jsonOut_({
        ok: true,
        session: {
          oc: found.oc,
          name: found.name,
          role: found.role,
          staffName: staffName,
          loginAt: Date.now()
        }
      });
    }

    return jsonOut_({ ok: false, error: "ไม่พบคำสั่งที่ระบุ" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}
