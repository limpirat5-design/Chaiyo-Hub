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
const USAGE_LOG_SHEET_NAME = "UsageLogs";
const AT_TRACKER_SHEET_NAME = "AT_Tracker_Data";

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
  getOrCreateUsageLogSheet_();
  getOrCreateAtTrackerSheet_();
}

function getOrCreateAtTrackerSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(AT_TRACKER_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(AT_TRACKER_SHEET_NAME);
    sheet.appendRow(["Key", "UpdatedAt", "DataJSON"]);
    const hr = sheet.getRange(1, 1, 1, 3);
    hr.setBackground("#0284C7");
    hr.setFontColor("#FFFFFF");
    hr.setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readAtTrackerState_() {
  const sheet = getOrCreateAtTrackerSheet_();
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || "") === "at_state") {
      try {
        return {
          updatedAt: Number(rows[i][1]) || 0,
          state: JSON.parse(String(rows[i][2] || "null"))
        };
      } catch (e) {
        return { updatedAt: 0, state: null };
      }
    }
  }
  return { updatedAt: 0, state: null };
}

function writeAtTrackerState_(updatedAt, stateObj) {
  const sheet = getOrCreateAtTrackerSheet_();
  const rows = sheet.getDataRange().getValues();
  const jsonStr = JSON.stringify(stateObj);
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || "") === "at_state") {
      sheet.getRange(i + 1, 2, 1, 2).setValues([[updatedAt, jsonStr]]);
      return;
    }
  }
  sheet.appendRow(["at_state", updatedAt, jsonStr]);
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

function getOrCreateUsageLogSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(USAGE_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(USAGE_LOG_SHEET_NAME);
    const headers = [
      "วันเวลา (Timestamp)",
      "EpochMs",
      "รหัส OC",
      "ชื่อสาขา",
      "ชื่อพนักงาน",
      "รหัสเครื่องมือ",
      "ชื่อเครื่องมือ",
      "ประเภทกิจกรรม",
      "รายละเอียด",
      "อุปกรณ์"
    ];
    sheet.appendRow(headers);
    const hr = sheet.getRange(1, 1, 1, headers.length);
    hr.setBackground("#6366F1");
    hr.setFontColor("#FFFFFF");
    hr.setFontWeight("bold");
    sheet.setFrozenRows(1);
    try {
      sheet.setColumnWidth(1, 170);
      sheet.setColumnWidth(2, 115);
      sheet.setColumnWidth(3, 90);
      sheet.setColumnWidth(4, 180);
      sheet.setColumnWidth(5, 130);
      sheet.setColumnWidth(6, 110);
      sheet.setColumnWidth(7, 200);
      sheet.setColumnWidth(8, 110);
      sheet.setColumnWidth(9, 220);
      sheet.setColumnWidth(10, 95);
    } catch (e) {}
  }
  return sheet;
}

function appendUsageLog_(req) {
  try {
    const sheet = getOrCreateUsageLogSheet_();
    const now = Date.now();
    const ts = new Date(now).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
    sheet.appendRow([
      ts,
      now,
      String(req.oc || "").trim(),
      String(req.branchName || "").trim(),
      String(req.staffName || "-").trim().slice(0, 60),
      String(req.toolId || "").trim().slice(0, 40),
      String(req.toolName || req.toolId || "").trim().slice(0, 80),
      String(req.actionType || "open").trim().slice(0, 30),
      String(req.detail || "").trim().slice(0, 120),
      String(req.device || "PC").trim().slice(0, 30)
    ]);
  } catch (e) {}
}

function buildUsageStats_(daysParam) {
  const days = Number(daysParam) || 0;
  const cutoff = days > 0 ? (Date.now() - days * 24 * 60 * 60 * 1000) : 0;
  const branches = readAllBranches_().filter(function (b) {
    return b.role !== "manager" && b.status !== "ปิด" && b.status.toLowerCase() !== "disabled";
  });

  const sheet = getOrCreateUsageLogSheet_();
  const rows = sheet.getDataRange().getValues();
  const toolMap = {};
  const branchMap = {};
  const deviceMap = { PC: 0, iPad: 0, Mobile: 0, Tablet: 0, Other: 0 };
  const hourBuckets = { morning: 0, afternoon: 0, evening: 0 };
  const recent = [];

  branches.forEach(function (b) {
    branchMap[b.oc] = { oc: b.oc, name: b.name, total: 0, lastUsedAt: 0, toolCounts: {} };
  });

  let totalEvents = 0;
  let totalOpens = 0;
  let totalActions = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const tsText = String(r[0] || "");
    const epoch = Number(r[1]) || 0;
    if (cutoff > 0 && epoch > 0 && epoch < cutoff) continue;

    const oc = String(r[2] || "").trim();
    const branchName = String(r[3] || "").trim();
    const staffName = String(r[4] || "-").trim();
    const toolId = String(r[5] || "").trim();
    const toolName = String(r[6] || toolId).trim();
    const actionType = String(r[7] || "open").trim();
    const detail = String(r[8] || "").trim();
    const device = String(r[9] || "PC").trim();

    if (!toolId) continue;
    totalEvents++;
    if (actionType === "action") totalActions++; else totalOpens++;

    if (!toolMap[toolId]) toolMap[toolId] = { toolId: toolId, toolName: toolName, opens: 0, actions: 0, total: 0 };
    toolMap[toolId].total++;
    if (actionType === "action") toolMap[toolId].actions++; else toolMap[toolId].opens++;

    if (oc && oc.toUpperCase() !== "ADMIN") {
      if (!branchMap[oc]) branchMap[oc] = { oc: oc, name: branchName || oc, total: 0, lastUsedAt: 0, toolCounts: {} };
      branchMap[oc].total++;
      if (epoch > branchMap[oc].lastUsedAt) branchMap[oc].lastUsedAt = epoch;
      branchMap[oc].toolCounts[toolName] = (branchMap[oc].toolCounts[toolName] || 0) + 1;
    }

    if (deviceMap.hasOwnProperty(device)) deviceMap[device]++;
    else deviceMap.Other++;

    if (epoch > 0) {
      const bkkHour = Number(Utilities.formatDate(new Date(epoch), "Asia/Bangkok", "H"));
      if (bkkHour < 12) hourBuckets.morning++;
      else if (bkkHour < 17) hourBuckets.afternoon++;
      else hourBuckets.evening++;
    }

    recent.push({
      time: tsText,
      epoch: epoch,
      oc: oc,
      branchName: branchName,
      staffName: staffName,
      toolId: toolId,
      toolName: toolName,
      actionType: actionType,
      detail: detail,
      device: device
    });
  }

  const byTool = Object.keys(toolMap).map(function (k) { return toolMap[k]; })
    .sort(function (a, b) { return b.total - a.total; });

  const byBranch = Object.keys(branchMap).map(function (k) {
    const b = branchMap[k];
    let topTool = "-";
    let maxC = 0;
    Object.keys(b.toolCounts).forEach(function (tk) {
      if (b.toolCounts[tk] > maxC) { maxC = b.toolCounts[tk]; topTool = tk; }
    });
    return { oc: b.oc, name: b.name, total: b.total, lastUsedAt: b.lastUsedAt, topTool: topTool };
  }).sort(function (a, b) { return b.total - a.total; });

  const activeBranchCount = byBranch.filter(function (b) { return b.total > 0; }).length;
  recent.reverse();

  return {
    totalEvents: totalEvents,
    totalOpens: totalOpens,
    totalActions: totalActions,
    totalBranches: branches.length,
    activeBranchCount: activeBranchCount,
    byTool: byTool,
    byBranch: byBranch,
    byDevice: deviceMap,
    hourBuckets: hourBuckets,
    recent: recent.slice(0, 60)
  };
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
    if (params.action === "usageStats") {
      return jsonOut_({
        ok: true,
        stats: buildUsageStats_(params.days || 0)
      });
    }
    if (params.action === "atGet") {
      const cur = readAtTrackerState_();
      return jsonOut_({ ok: true, updatedAt: cur.updatedAt, state: cur.state });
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

    if (req.action === "trackUsage") {
      appendUsageLog_(req);
      return jsonOut_({ ok: true });
    }

    if (req.action === "atSave" && req.state && typeof req.state === "object") {
      const incomingTs = Number(req.updatedAt) || Date.now();
      const cur = readAtTrackerState_();
      if (!cur.state || incomingTs >= cur.updatedAt) {
        writeAtTrackerState_(incomingTs, req.state);
        return jsonOut_({ ok: true, updatedAt: incomingTs, state: req.state });
      }
      return jsonOut_({ ok: true, updatedAt: cur.updatedAt, state: cur.state, keptNewerCloud: true });
    }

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
