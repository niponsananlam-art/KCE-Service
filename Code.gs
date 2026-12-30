/**
 * KCE Service — ระบบติดตามงานโครงการ (Apps Script backend)
 * เก็บข้อมูลทุกโครงการใน Google Sheet แท็บ PT_Data / PT_Projects / PT_Tasks
 * (แท็บเหล่านี้แยกจากแท็บของ Planning Dashboard เดิม จึงไม่ปนกัน)
 */
const SHEET_ID = '16KSo99utcjinCp_0HxjXnL2M_-B4a6e46rXDRC8fyVE'; // ว่างไว้ ('') = ใช้ Spreadsheet ที่ผูกกับสคริปต์นี้
const CHUNK = 40000; // ขีดจำกัดเซลล์ละ 50,000 ตัวอักษร

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('KCE Service — ระบบติดตามงานโครงการ')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function ss_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) { const ss = ss_(); return ss.getSheetByName(name) || ss.insertSheet(name); }

/** คืนค่า JSON ทั้งหมดของ Portfolio (ข้อความ) หรือ '' ถ้ายังไม่เคยบันทึก */
function loadPortfolio() {
  const sh = sheet_('PT_Data');
  const last = sh.getLastRow();
  if (last < 1) return '';
  return sh.getRange(1, 1, last, 1).getValues().map(function (r) { return r[0]; }).join('');
}

/** บันทึก Portfolio ทั้งชุด (last write wins) + เขียนตารางอ่านง่ายลง PT_Projects / PT_Tasks */
function savePortfolio(json) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const pf = JSON.parse(json);

    const data = sheet_('PT_Data');
    data.clearContents();
    const rows = [];
    for (let i = 0; i < json.length; i += CHUNK) rows.push([json.substr(i, CHUNK)]);
    data.getRange(1, 1, rows.length, 1).setValues(rows);
    data.getRange(1, 3).setValue('ห้ามแก้คอลัมน์ A: เก็บข้อมูลทั้งระบบ | อัปเดตล่าสุด ' + new Date());

    const P = [['Project_ID', 'ชื่อโครงการ', 'ลูกค้า', 'ผู้รับผิดชอบ', 'มอบหมายโดย', 'วันที่มอบหมาย', 'สถานะ', 'ความสำคัญ', 'สถานที่', 'วันเริ่ม', 'Cut-off', 'งบ BOQ', '% Actual']];
    const T = [['Project_ID', 'โครงการ', 'WBS', 'ชื่อกิจกรรม', 'ผู้รับผิดชอบ', 'Predecessors', 'Duration', 'Package', 'งบประมาณ', '% Complete']];
    (pf.projects || []).forEach(function (p) {
      const m = p.meta || {};
      let boq = 0, ev = 0;
      (p.tasks || []).forEach(function (t) {
        boq += +t.budget || 0; ev += (+t.budget || 0) * (+t.pct || 0) / 100;
        T.push([p.id, p.name, t.id, t.name, t.owner || '', t.pred, t.dur, t.pkg, +t.budget || 0, +t.pct || 0]);
      });
      P.push([p.id, p.name, m.client || '', m.owner || '', m.assignedBy || '', m.assignedDate || '', m.status || '', m.priority || '',
        m.location || '', p.startDate, p.cutoff, boq, boq > 0 ? Math.round(ev / boq * 10000) / 100 : 0]);
    });
    writeTable_('PT_Projects', P);
    writeTable_('PT_Tasks', T);
    if (pf.sm && pf.sm.people && pf.sm.skills) writeSkills_(pf.sm);
    if (pf.db && pf.db.customers) writeDb_(pf.db);
    return 'ok';
  } finally {
    lock.releaseLock();
  }
}

function writeTable_(name, table) {
  const sh = sheet_(name);
  sh.clearContents();
  sh.getRange(1, 1, table.length, table[0].length).setValues(table);
  sh.getRange(1, 1, 1, table[0].length).setFontWeight('bold').setBackground('#1E3A5F').setFontColor('#ffffff');
  sh.setFrozenRows(1);
}

/** ตารางอ่านง่ายของ Skill Matrix (แท็บ PT_Skills): แถว = พนักงาน, คอลัมน์ = ทักษะ (ระดับ 0-4) */
function writeSkills_(sm) {
  const pos = {};
  (sm.positions || []).forEach(function (p) { pos[p.id] = p.name; });
  const H = ['รหัส', 'ชื่อ-สกุล', 'ตำแหน่ง', 'สถานะ', 'ความพร้อม %'].concat(sm.skills.map(function (s) { return s.name; }));
  const rows = [H];
  (sm.people || []).forEach(function (p) {
    let sum = 0, got = 0;
    sm.skills.forEach(function (s) {
      const r = +((s.req || {})[p.pos]) || 0, l = +((p.lv || {})[s.id]) || 0;
      sum += r; got += Math.min(l, r);
    });
    rows.push([p.code || '', p.name, pos[p.pos] || p.pos, p.status || '', sum ? Math.round(got / sum * 1000) / 10 : 0]
      .concat(sm.skills.map(function (s) { const v = (p.lv || {})[s.id]; return v == null ? '' : v; })));
  });
  writeTable_('PT_Skills', rows);
}

/** ตารางอ่านง่ายของฐานข้อมูลลูกค้า (PT_Customers / PT_Stations / PT_Dispensers) */
function writeDb_(db) {
  const cn = {}, sn = {};
  (db.customers || []).forEach(function (c) { cn[c.id] = c.name; });
  (db.stations || []).forEach(function (s) { sn[s.id] = s; });
  writeTable_('PT_Customers', [['รหัส', 'ชื่อลูกค้า', 'ผู้ติดต่อ', 'โทรศัพท์', 'อีเมล', 'ที่อยู่', 'หมายเหตุ']]
    .concat((db.customers || []).map(function (c) { return [c.code, c.name, c.contact, c.phone, c.email, c.addr, c.note]; })));
  writeTable_('PT_Stations', [['รหัส', 'ลูกค้า', 'ชื่อสถานี', 'ที่อยู่', 'จังหวัด', 'Lat', 'Lng', 'โทรศัพท์']]
    .concat((db.stations || []).map(function (s) { return [s.code, cn[s.cid] || '', s.name, s.addr, s.prov, s.lat, s.lng, s.phone]; })));
  writeTable_('PT_Dispensers', [['ทะเบียนตู้', 'ลูกค้า', 'สถานี', 'Serial', 'ยี่ห้อ', 'รุ่น', 'ขนาด', 'จำนวนหัวจ่าย', 'ชนิดน้ำมัน', 'วันติดตั้ง', 'วันหมดอายุคำร้องมือจ่าย', 'สถานะ', 'หมายเหตุ']]
    .concat((db.dispensers || []).map(function (d) {
      const s = sn[d.sid] || {};
      return [d.reg, cn[s.cid] || '', s.name || '', d.serial, d.brand, d.model, d.size, d.nozzles, d.fuel, d.installed, d.expire, d.status, d.note];
    })));
}
