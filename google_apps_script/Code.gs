/**
 * =========================================================================
 * 📝 PLE-CC Quiz Practice — Web App API (Code.gs)
 * =========================================================================
 * Script ID: 1LB8brFu49jQwb5xR3WeeyW2Su_M8e1X2XX3mxD6sxlO7yVwWpDPwG-tS
 * Sheet ID: 1CaIHXpiiAi8tFFX2IGXwXp2rXUv6JaOMiKBAiVpAV0w
 * 
 * Standard Sheet Column Layout (A=ข้อที่, B-P = 15 data cols, row1=Banner, row2=Header):
 *  A: ข้อที่
 *  B: คำถาม (Question)
 *  C: รูปถาม (Question Image URL)
 *  D: ตัวเลือก 1 (Choice 1)
 *  E: ตัวเลือก 2 (Choice 2)
 *  F: ตัวเลือก 3 (Choice 3)
 *  G: ตัวเลือก 4 (Choice 4)
 *  H: ตัวเลือก 5 (Choice 5)
 *  I: เฉลย (Answer Key 1-5)
 *  J: คำอธิบายเฉลย (Explanation)
 *  K: รูปเฉลย (Answer Image URL)
 *  L: Filter หมวด/Subtopic
 *  M: Product / Clinic (Track)
 *  N: หมายเหตุ (Note)
 *  O: ประเภทข้อสอบ (Exam Type)
 *  P: ปี / เลขชุด (Exam Year/Set)
 * 
 * Quick Ingestion Sheet (📥 prefix) — Extra column:
 *  Q: หมวดวิชา/ชีตปลายทาง (Category Tag — routes question to correct category)
 * =========================================================================
 */

// ────────────────────────────────────────────────────────────────────────────
// HELPER: ตรวจสอบว่า sheet เป็น Quick Ingestion Tab หรือไม่
// ────────────────────────────────────────────────────────────────────────────
function isIngestionSheet_(name) {
  return name.startsWith('📥') || name.startsWith('QI_');
}

// ────────────────────────────────────────────────────────────────────────────
// HELPER: ตรวจสอบว่า sheet ควรถูกข้ามไป (Log, Report, Eval, สารบัญ, Config)
// ────────────────────────────────────────────────────────────────────────────
function isSystemSheet_(name) {
  return name.startsWith('Log_') || name.startsWith('Report_') ||
         name.startsWith('Eval_') || name === 'สารบัญ' ||
         name === 'Announcements' ||
         name.startsWith('Config_') || name.startsWith('User_') ||
         name.startsWith('Community_') || name.startsWith('Question_');
}


// ────────────────────────────────────────────────────────────────────────────
// Custom Menu — แสดงขึ้นบน Google Sheets เมื่อเปิดไฟล์
// ────────────────────────────────────────────────────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚡ ระบบคลังข้อสอบ PLE')
    .addItem('🚀 อนุมัติทั้งหมดในคลิกเดียว (Approve All Pending)', 'approveAllPendingReports')
    .addItem('⚡ ประมวลผล AI ข้อที่ยังค้างอยู่ (Process Pending Reports)', 'processPendingReports')
    .addSeparator()
    .addItem('📥 สร้าง/รีเซ็ต Tab นำเข้าข้อสอบด่วน', 'setupQuickIngestionTab')
    .addItem('🤖 ตั้งค่าชีตรายงานปัญหา (Setup Report_Quiz_Issues)', 'setupReportIssuesSheet')
    .addSeparator()
    .addItem('🔗 เชื่อมไฟล์ Quiz กับบัญชี Cloud', 'setupQuizAccountSheet')
    .addItem('🔑 ตรวจสอบสิทธิ์ AI (Authorize & Test Gemini)', 'testGeminiConnectionManual')
    .addItem('⏱️ ตั้งเวลาระบบ AI ตรวจสอบอัตโนมัติทุก 10 นาที (Install Auto-Retry Trigger)', 'installReportAutoTrigger')
    .addToUi();
}

/**
 * onEdit — ดักจับเหตุการณ์การเลือก Dropdown สถานะในชีต Report_Quiz_Issues
 * เมื่อเลือก "✅ อนุมัติ (Approved)" จะนำข้อมูลไปอัปเดตลงชีตข้อสอบจริงทันที
 */
function onEdit(e) {
  if (!e || !e.range) return;
  try {
    const sheet = e.range.getSheet();
    if (!sheet || sheet.getName() !== 'Report_Quiz_Issues') return;

    const startCol = e.range.getColumn();
    const endCol = startCol + e.range.getNumColumns() - 1;
    // คอลัมน์ 17 คือ Status (สถานะการอนุมัติ)
    if (startCol > 17 || endCol < 17) return;

    const startRow = Math.max(2, e.range.getRow());
    const numRows = e.range.getNumRows();

    for (let r = 0; r < numRows; r++) {
      const currentRow = startRow + r;
      const statusVal = String(sheet.getRange(currentRow, 17).getValue() || '').trim();
      if (statusVal === '✅ อนุมัติ (Approved)' || statusVal === 'Approved' || statusVal === 'อนุมัติ') {
        applyReportIssueApproved(currentRow);
      }
    }
  } catch (err) {
    Logger.log('onEdit error: ' + err.toString());
  }
}

// ────────────────────────────────────────────────────────────────────────────
// setupQuickIngestionTab — สร้าง Tab "📥 รวมข้อสอบด่วน" พร้อม Dropdown
// รันฟังก์ชันนี้ครั้งเดียวจาก Apps Script Editor หรือผ่านเมนู
// ────────────────────────────────────────────────────────────────────────────
function setupQuickIngestionTab() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const TAB_NAME = '📥 รวมข้อสอบด่วน';

  // ──── สร้างหรือเปิด Tab ────
  let sheet = ss.getSheetByName(TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(TAB_NAME);
    // ย้ายให้เป็น Tab แรกหลังหน้าแรก (ถ้ามี)
    try { ss.moveActiveSheet(1); } catch(e) {}
  } else {
    sheet.clearContents();
    sheet.clearFormats();
  }

  // ──── ดึงรายชื่อชีตวิชาทั้งหมด (ใช้เป็น Category Tag dropdown) ────
  const allCategoryNames = ss.getSheets()
    .map(s => s.getName())
    .filter(n => !isSystemSheet_(n) && !isIngestionSheet_(n));

  // ──── Row 1: Banner กลับหน้าแรก ────
  const homeSheet = ss.getSheets()[0];
  const homeGid   = homeSheet.getSheetId();
  sheet.getRange('A1').setFormula(
    '=HYPERLINK("#gid=' + homeGid + '","🏠 กลับสู่หน้าแรก (Go to Home Page)")'
  );
  sheet.getRange('A1:S1').merge()
    .setBackground('#E3F2FD')
    .setFontFamily('Bai Jamjuree')
    .setFontSize(11)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setFontColor('#0D47A1');
  sheet.setRowHeight(1, 36);

  // ──── Row 2: Headers ────
  const headers = [
    'ข้อที่',
    'คำถาม',
    'รูปถาม',
    'ตัวเลือก 1 (ก)',
    'ตัวเลือก 2 (ข)',
    'ตัวเลือก 3 (ค)',
    'ตัวเลือก 4 (ง)',
    'ตัวเลือก 5 (จ)',
    'เฉลย (1-5)',
    'คำอธิบายเฉลย',
    'รูปเฉลย',
    'หัวข้อโรคสภาฯ (Topic)',
    'หัวข้อย่อย (Subtopic)',
    'Product / Clinic (Track)',
    'หมายเหตุ',
    'ประเภทข้อสอบ',
    'ปี / เลขชุด',
    'Case ID (รหัสเคส)',
    'หมวดวิชา/ชีตปลายทาง ★'   // คอลัมน์ S — Category Tag
  ];
  sheet.getRange(2, 1, 1, headers.length).setValues([headers])
    .setBackground('#1565C0')
    .setFontColor('#FFFFFF')
    .setFontFamily('Bai Jamjuree')
    .setFontSize(10)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(2, 40);

  // ──── กำหนดความกว้างคอลัมน์ ────
  const colWidths = [50, 350, 100, 160, 160, 160, 160, 160, 80, 400, 100, 140, 100, 120, 120, 180, 220];
  colWidths.forEach((w, i) => sheet.setColumnWidth(i + 1, w));

  // ──── Data Validation Dropdowns (เริ่มที่ Row 3 ลงไป 200 แถว) ────
  const dataRows = sheet.getRange(3, 1, 200, 17);

  // Col M (13): Track
  sheet.getRange(3, 13, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(['Clinic', 'Product', 'SAP'], true)
      .setAllowInvalid(false)
      .build()
  );

  // Col O (15): ประเภทข้อสอบ
  sheet.getRange(3, 15, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(['ข้อสอบจริง', 'ข้อสอบจำลอง', 'Mock', 'ข้อสอบเก่า', 'แบบฝึกหัด'], true)
      .setAllowInvalid(false)
      .build()
  );

  // Col P (16): ปี / เลขชุด
  sheet.getRange(3, 16, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList([
        '2567', '2566', '2565', '2564', '2563', '2562', '2561',
        '2560', '2559', '2558', '2557',
        'เล่มม่วง (Pharma Plus)', 'Mock RxCU84', 'Mock RxCU85',
        'ข้อสอบรวม'
      ], true)
      .setAllowInvalid(true) // อนุญาตพิมพ์เองได้
      .build()
  );

  // Col Q (17): หมวดวิชา/ชีตปลายทาง (Category Tag) ★ สำคัญที่สุด
  if (allCategoryNames.length > 0) {
    sheet.getRange(3, 17, 200, 1).setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireValueInList(allCategoryNames, true)
        .setAllowInvalid(false)
        .build()
    );
  }

  // Col I (9): เฉลย (1-5)
  sheet.getRange(3, 9, 200, 1).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(['1', '2', '3', '4', '5'], true)
      .setAllowInvalid(false)
      .build()
  );

  // ──── Freeze แถว 1-2 ────
  sheet.setFrozenRows(2);
  // Freeze คอลัมน์ Q (17) — ไม่ freeze เพราะไม่ถือเป็น fixed column
  // แต่ freeze คอลัมน์ A (ข้อที่)
  sheet.setFrozenColumns(1);

  // ──── สีแถบ Tab ────
  sheet.setTabColor('#1E88E5');

  // ──── สร้างแถวตัวอย่างว่าง (Row 3) เพื่อให้เห็นโครงสร้าง ────
  sheet.getRange(3, 1, 1, 17)
    .setBackground('#F0F8FF')
    .setVerticalAlignment('middle');

  // ──── Conditional Formatting: ไฮไลต์แถวที่ยังไม่มี Category Tag (คอลัมน์ Q ว่าง) ────
  const cfRange = sheet.getRange('Q3:Q202');
  const cfRule  = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('')
    .setBackground('#FFF9C4') // สีเหลืองอ่อน = ยังไม่ได้ระบุหมวดวิชา
    .setRanges([sheet.getRange('A3:Q202')])
    .build();
  sheet.setConditionalFormatRules([cfRule]);

  SpreadsheetApp.getUi().alert(
    '✅ สร้าง Tab "' + TAB_NAME + '" สำเร็จแล้ว!\n\n' +
    'คำแนะนำการใช้งาน:\n' +
    '1. กรอกข้อสอบตั้งแต่แถวที่ 3 ลงไปได้เลย\n' +
    '2. คอลัมน์ Q "หมวดวิชา/ชีตปลายทาง ★" สำคัญมาก ต้องเลือกจาก Dropdown เสมอ\n' +
    '3. เว็บจะอ่านจาก Tab นี้และกระจายข้อสอบเข้าหมวดวิชาตามคอลัมน์ Q อัตโนมัติ\n' +
    '4. แถวที่สีเหลือง = ยังไม่ได้เลือกหมวดวิชา → เว็บจะยังไม่แสดง'
  );
}

function doGet(e) {

  try {
    const params = e ? e.parameter : {};
    const action = params.action || 'ping';
    const sheetName = params.sheet || '';

    // 1. Ping
    if (action === 'ping') {
      return jsonResponse_({
        success: true,
        message: 'PLE-CC Quiz API is Live 🚀',
        timestamp: new Date().toISOString()
      });
    }

    // Set Gemini API Key
    if (action === 'setGeminiApiKey') {
      const key = String(params.key || '').trim();
      if (key) {
        PropertiesService.getScriptProperties().setProperty('GEMINI_API_KEY', key);
        return jsonResponse_({ success: true, message: 'บันทึก GEMINI_API_KEY ใน Script Properties เรียบร้อย' });
      }
      return jsonResponse_({ success: false, error: 'ไม่พบ parameter key' });
    }

    // Test Gemini Direct Call
    if (action === 'testGemini') {
      const apiKey = getGeminiApiKey_();
      const testModels = ['gemini-3.6-flash', 'gemini-3-flash-preview'];
      const results = {};
      for (let i = 0; i < testModels.length; i++) {
        const modelName = testModels[i];
        const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelName + ':generateContent?key=' + apiKey;
        try {
          const response = UrlFetchApp.fetch(url, {
            method: 'post',
            contentType: 'application/json',
            payload: JSON.stringify({
              contents: [{ parts: [{ text: 'Reply with JSON only: {"ok":true}' }] }],
              generationConfig: {
                temperature: 0.1,
                thinkingConfig: { thinkingLevel: 'high' },
                responseMimeType: 'application/json'
              }
            }),
            muteHttpExceptions: true
          });
          const status = response.getResponseCode();
          const rawText = response.getContentText();
          let modelVersion = '';
          if (status === 200) {
            try {
              modelVersion = JSON.parse(rawText).modelVersion || '';
            } catch (pe) {}
          }
          results[modelName] = {
            status: status,
            modelVersion: modelVersion,
            body: rawText.substring(0, 300)
          };
        } catch (e) {
          results[modelName] = { status: 0, error: e.toString() };
        }
      }
      return jsonResponse_({
        probeVersion: 'final-v1',
        apiKeyLen: apiKey ? apiKey.length : 0,
        apiKeyPrefix: apiKey ? apiKey.substring(0, 8) : '',
        results: results
      });
    }

    if (['approveAllPending','applyAllApproved','processReports','installAutoTrigger'].includes(action)) return jsonResponse_({success:false,error:'ใช้เมนูในชีตสำหรับเจ้าของไฟล์'});
    if (action === 'getReports') {
      return jsonResponse_({ success: false, code: 'FORBIDDEN', error: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' });
    }

    // 2. ดึงรายชื่อหมวดหมู่ / Tabs ทั้งหมด (ข้าม Log, Report, Eval, สารบัญ, Config และ 📥 Ingestion Tabs)
    if (action === 'getCategories' || action === 'getSheetList') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheets = ss.getSheets();
      const categories = [];

      sheets.forEach(sheet => {
        const title = sheet.getName();
        // ข้าม System sheets และ Quick Ingestion tabs (📥) — ข้อสอบจาก 📥 จะกระจายเข้าหมวดวิชาอัตโนมัติผ่าน Category Tag
        if (isSystemSheet_(title) || isIngestionSheet_(title)) return;

        const lastRow = sheet.getLastRow();
        let count = 0;
        let track = 'Clinic';
        if (lastRow >= 3) {
          count = lastRow - 2; // ลบ banner row 1 และ header row 2
          try {
            // Track อยู่ที่คอลัมน์ M (index 13 = col 13)
            const sampleTrack = sheet.getRange(3, 13).getValue();
            if (sampleTrack) track = String(sampleTrack).trim();
          } catch(err) {}
        }

        categories.push({
          name: title,
          count: count,
          track: track
        });
      });

      return jsonResponse_({
        success: true,
        count: categories.length,
        categories: categories
      });
    }


    // 3. ดึงข้อสอบจาก Sheet ที่ระบุ หรือดึงทุก Sheet
    if (action === 'getQuestions') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let targetSheets = [];

      if (sheetName && sheetName !== '__all__') {
        const s = ss.getSheetByName(sheetName);
        if (!s) return jsonResponse_({ success: false, error: 'Sheet not found: ' + sheetName });
        targetSheets = [s];
      } else {
        // รวมชีตข้อสอบปกติ + ชีต 📥 Quick Ingestion (เพื่อให้ข้อสอบจาก 📥 กระจายไปหมวดวิชาตาม Category Tag)
        // ข้ามเฉพาะ System sheets เช่น Log_, Report_, Eval_, สารบัญ, Config_, User_, Community_, Question_
        targetSheets = ss.getSheets().filter(s => !isSystemSheet_(s.getName()));
      }

      const allQuestions = [];
      const inCellImages = getCachedInCellImages_();

      targetSheets.forEach(sheet => {
        const sName = sheet.getName();
        const lastRow = sheet.getLastRow();
        if (lastRow < 3) return; // แถว 1=Banner, แถว 2=Header

        const isIngest = isIngestionSheet_(sName);
        const colMap = resolveSheetColumnMap_(sheet);
        const lastCol = Math.max(sheet.getLastColumn(), 19);
        const rangeAll = sheet.getRange(3, 1, lastRow - 2, lastCol);
        const values = rangeAll.getValues();
        const formulas = rangeAll.getFormulas();

        values.forEach((row, idx) => {
          const rowNum = idx + 3;
          const firstVal = String(row[0] || '').trim();
          const itemNo = parseInt(firstVal, 10) || (allQuestions.length + 1);

          const caseContext = colMap.caseContext ? String(row[colMap.caseContext - 1] || '').trim() : '';
          let questionText = colMap.question ? String(row[colMap.question - 1] || '').trim() : '';
          if (!questionText && caseContext) {
            questionText = caseContext;
          }

          const rawQImgFormula = formulas[idx][colMap.imgQ - 1] || '';
          const rawQImg = rawQImgFormula || (colMap.imgQ ? row[colMap.imgQ - 1] : '');
          const choiceImages = [];
          const choices = [colMap.c1, colMap.c2, colMap.c3, colMap.c4, colMap.c5].map(col => {
            const value = row[col - 1];
            const text = String(value == null ? '' : value).trim();
            const formula = formulas[idx][col - 1] || '';
            const isImageFormula = /^=IMAGE\(/i.test(formula);
            const isImageValue = typeof value === 'object' || /^(?:images\/|data:image\/|https?:\/\/\S+\.(?:png|jpe?g|gif|webp)(?:[?#]\S*)?$)/i.test(text);
            const src = col ? resolveImageUrl_(isImageFormula ? formula : isImageValue ? value : '', sName, rowNum, col, inCellImages) : '';
            choiceImages.push(src);
            return src && (!text || text === 'CellImage' || isImageFormula || isImageValue) ? 'รูปภาพ' : text;
          });
          if (!choices[4]) choices.pop();
          const answerKey = colMap.answer ? (parseInt(row[colMap.answer - 1], 10) || 1) : 1;
          const explanation = colMap.explanation ? String(row[colMap.explanation - 1] || '').trim() : '';
          const rawAImgFormula = formulas[idx][colMap.imgA - 1] || '';
          const rawAImg = rawAImgFormula || (colMap.imgA ? row[colMap.imgA - 1] : '');
          const topic = colMap.topic ? String(row[colMap.topic - 1] || '').trim() : '';
          const subtopic = colMap.subtopic ? String(row[colMap.subtopic - 1] || '').trim() : '';
          const track = colMap.track ? String(row[colMap.track - 1] || '').trim() : '';
          const note = colMap.note ? String(row[colMap.note - 1] || '').trim() : '';
          const examType = colMap.examType ? String(row[colMap.examType - 1] || '').trim() : '';
          const examYear = colMap.examYear ? String(row[colMap.examYear - 1] || '').trim() : '';
          const caseIdRaw = colMap.caseId ? String(row[colMap.caseId - 1] || '').trim() : '';

          let category = sName;
          if (isIngest) {
            const categoryTag = colMap.caseId && row[colMap.caseId] ? String(row[colMap.caseId] || '').trim() : '';
            category = categoryTag || topic || sName;
          }

          if ((!questionText && !choices[0]) || questionText.startsWith('[ย้ายไป')) return;

          const questionImg = resolveImageUrl_(rawQImg, sName, rowNum, colMap.imgQ, inCellImages);
          const answerImg = resolveImageUrl_(rawAImg, sName, rowNum, colMap.imgA, inCellImages);


          let caseGroupId = '';
          let caseOrder = 0;
          let caseType = '';
          if (caseIdRaw && caseIdRaw.toLowerCase() !== 'null' && caseIdRaw !== '-') {
            const rawTrim = caseIdRaw.trim();
            if (/^CASE[_\-]/i.test(rawTrim) || /^\[CASE:/i.test(rawTrim)) {
              const cleanCase = rawTrim.replace(/^\[CASE:\s*/i, '').replace(/\]$/, '').replace(/\s+/g, '').toUpperCase();
              const mQ = cleanCase.match(/^(.*?)(?:[_\-]Q(\d+))?$/i);
              if (mQ && mQ[2]) {
                caseGroupId = mQ[1];
                caseOrder = parseInt(mQ[2], 10);
              } else {
                caseGroupId = cleanCase;
                caseOrder = 0;
              }
              if (caseGroupId.includes('_INT_') || caseGroupId.startsWith('CASE_INT') || caseGroupId.startsWith('CASE-INT')) {
                caseType = 'INT';
              } else if (caseGroupId.includes('_CLN_') || caseGroupId.startsWith('CASE_CLN') || caseGroupId.startsWith('CASE-CLN')) {
                caseType = 'CLN';
              } else if (caseGroupId.includes('_PRD_') || caseGroupId.startsWith('CASE_PRD') || caseGroupId.startsWith('CASE-PRD')) {
                caseType = 'PRD';
              } else if (caseGroupId.includes('_SAP_') || caseGroupId.startsWith('CASE_SAP') || caseGroupId.startsWith('CASE-SAP')) {
                caseType = 'SAP';
              } else {
                caseType = 'STD';
              }
            }
          }

          allQuestions.push({
            id: sName + '::' + rowNum,
            itemNo: itemNo,
            category: category,
            topic: topic || category,
            subtopic: subtopic || topic || category,
            track: track || 'Clinic',
            caseContext: caseContext,
            caseStem: caseContext,
            question: questionText,
            questionImage: questionImg,
            choices: choices,
            choiceImages: choiceImages,
            answer: answerKey,
        ...(colMap.mixed ? mixedSheetFields(row[1], row[3]) : {}),
            explanation: explanation,
            answerImage: answerImg,
            note: note,
            examType: examType,
            examYear: examYear,
            caseGroupId: caseGroupId,
            caseOrder: caseOrder,
            caseType: caseType,
            fromIngestion: isIngest
          });
        });
      });

      return jsonResponse_({
        success: true,
        sheet: sheetName || '__all__',
        count: allQuestions.length,
        questions: allQuestions
      });
    }


    // 4. ดึงข้อมูลตารางอันดับคนขยัน (Leaderboard Top 50) & สถิติจำนวนสมาชิก
    if (action === 'getLeaderboard') {
      const sheet = (typeof quizProfilesSheet_ === 'function' ? quizProfilesSheet_(false) : null) ||
        SpreadsheetApp.getActiveSpreadsheet().getSheetByName('User_Profiles');
      if (!sheet) {
        return jsonResponse_({ success: true, totalMembers: 0, totalAnsweredAll: 0, leaderboard: [], data: { totalMembers: 0, totalAnsweredAll: 0, leaderboard: [] } });
      }
      const lastRow = sheet.getLastRow();
      if (lastRow < 3) {
        return jsonResponse_({ success: true, totalMembers: 0, totalAnsweredAll: 0, leaderboard: [], data: { totalMembers: 0, totalAnsweredAll: 0, leaderboard: [] } });
      }

      const rows = sheet.getRange(3, 1, lastRow - 2, 7).getValues();
      let totalQuestionsAll = 0;
      const usersList = [];

      rows.forEach(r => {
        const u = String(r[0] || '').trim();
        if (!u) return;
        const dn = String(r[1] || u).trim();
        const ans = Number(r[2] || 0);
        const cor = Number(r[3] || 0);
        
        // Cleanly parse accuracy into integer percentage (e.g. 73) and formatted string (e.g. "73%")
        const accRaw = r[4];
        let accNum = 0;
        if (typeof accRaw === 'number') {
          accNum = accRaw <= 1.0 ? Math.round(accRaw * 100) : Math.round(accRaw);
        } else {
          const accStr = String(accRaw || '').replace('%', '').trim();
          const f = parseFloat(accStr);
          if (!isNaN(f)) {
            accNum = (f <= 1.0 && accStr.indexOf('.') !== -1) ? Math.round(f * 100) : Math.round(f);
          } else if (ans > 0) {
            accNum = Math.round((cor / ans) * 100);
          }
        }

        const streak = Number(r[5] || 0);
        const last = String(r[6] || '').trim();
        totalQuestionsAll += ans;

        usersList.push({
          username: u,
          displayName: dn,
          total: ans,
          totalAnswered: ans,
          correct: cor,
          totalCorrect: cor,
          accuracy: accNum,
          accuracyPct: accNum + '%',
          streak: streak,
          lastActive: last
        });
      });

      // เรียงลำดับจาก TotalCorrect มากไปน้อย และตามด้วย Accuracy มากไปน้อย
      usersList.sort((a, b) => (b.totalCorrect - a.totalCorrect) || (b.accuracy - a.accuracy) || (b.totalAnswered - a.totalAnswered));
      const top50 = usersList.slice(0, 50);

      return jsonResponse_({
        success: true,
        totalMembers: usersList.length,
        totalAnsweredAll: totalQuestionsAll,
        leaderboard: top50,
        data: {
          totalMembers: usersList.length,
          totalAnsweredAll: totalQuestionsAll,
          leaderboard: top50
        }
      });
    }

    // 5. ดึงข้อความแชทและกระดานสนทนาล่าสุด (Community Messages)
    if (action === 'getCommunityMessages') {
      const dataBook = typeof appDataBook_ === 'function' ? appDataBook_(false) : null;
      const sheet = (dataBook && dataBook.getSheetByName('Community_Chat')) ||
        SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Community_Chat');
      if (!sheet) {
        return jsonResponse_({ success: true, messages: [] });
      }
      const lastRow = sheet.getLastRow();
      if (lastRow < 3) {
        return jsonResponse_({ success: true, messages: [] });
      }

      const rows = sheet.getRange(3, 1, lastRow - 2, 7).getValues();
      const messages = [];

      rows.forEach(r => {
        const mId = String(r[0] || '').trim();
        const text = String(r[4] || '').trim();
        if (!mId && !text) return;
        messages.push({
          id: mId || ('msg_' + Math.random().toString(36).substr(2, 8)),
          timestamp: String(r[1] || new Date().toISOString()),
          username: String(r[2] || 'anonymous'),
          displayName: String(r[3] || 'Anonymous'),
          message: text,
          replyToId: String(r[5] || '').trim(),
          topicTag: String(r[6] || 'ทั่วไป').trim()
        });
      });

      // นำข้อความ 50 ข้อความล่าสุด
      const room = String(e.parameter.room || '');
      const recent = (['CC','IP','PC','CLASSROOM'].includes(room) ? messages.filter(m=>{
        const tag=m.topicTag;
        if(tag==='__val_vote__') return false;
        const key=tag.indexOf('rxcu:')===0 ? tag.slice(5) :
          ({IP:'IP',IP1:'IP',PC:'PC',PC1:'PC',CLASSROOM:'CLASSROOM','RxCU POI':'CLASSROOM'})[tag] || 'CC';
        return key===room;
      }) : messages).slice(-50);
      return jsonResponse_({
        success: true,
        count: recent.length,
        messages: recent
      });
    }

    // 6. ดึงข้อมูลจำนวนการยืนยันข้อสอบถูกต้อง (Question Validation Counts)
    if (action === 'getValidationCounts') {
      const dataBook = typeof appDataBook_ === 'function' ? appDataBook_(false) : null;
      const sheet = (dataBook && dataBook.getSheetByName('Question_Validation_Counts')) ||
        SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Question_Validation_Counts');
      const counts = {};
      if (sheet) {
        const lastRow = sheet.getLastRow();
        if (lastRow >= 2) {
          const rows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
          rows.forEach(r => {
            const qId = String(r[0] || '').trim();
            const cnt = Number(r[2] || 0);
            if (qId) {
              counts[qId] = cnt;
            }
          });
        }
      }
      return jsonResponse_({ success: true, counts: counts });
    }

    // 7. ดึงประกาศแจ้งเตือนระบบที่กำลังเปิดใช้งาน (Announcements)
    if (action === 'announcements_list') {
      return jsonResponse_(handleAnnouncementsGet_(params.bank));
    }

    return jsonResponse_({ success: true, message: 'PLE-CC Quiz API ready.' });
  } catch (err) {
    return jsonResponse_({ success: false, error: err.toString() });
  }
}

function doPost(e) {
  try {
    let data = {};
    if (e && e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (jsonErr) {
        data = e.parameter || {};
      }
    } else if (e && e.parameter) {
      data = e.parameter;
    }

    const action = data.action || '';
    if (typeof action === 'string' && action.startsWith('pvp_')) {
      try { return jsonResponse_(towerRequest_(data)); }
      catch (_) { return jsonResponse_({ok:false,code:'unavailable'}); }
    }
    if (typeof action === 'string' && action.startsWith('pokemonCloud')) {
      return jsonResponse_(handlePokemonCloud_(data));
    }

    if (typeof action === 'string' && action.startsWith('announcement_') && typeof handleAnnouncementsPost_ === 'function') {
      return jsonResponse_(handleAnnouncementsPost_(data));
    }

    if (action === 'bankRead' || action === 'bankEdit') return jsonResponse_(bankEdit_(data));
    if (typeof REPORT_ADMIN_ACTIONS !== 'undefined' && REPORT_ADMIN_ACTIONS.includes(action)) return jsonResponse_(reportAdmin_(data));
    if (QUESTION_ADMIN_ACTIONS.includes(action)) return jsonResponse_(questionAdmin_(data));
    return handleQuizActivity_(data);
  } catch (err) {
    return jsonResponse_({success:false,error:String(err.message || err)});
  }
}

function writeQuestion_(data, editRow = null) {
  const action = data.action;
    // ════════════════════════════════════════════════════════════════════════
    // ✏️ อัปเดตและแก้ไขข้อสอบแบบ Real-time (Admin Only) พร้อม Audit Trail
    // ════════════════════════════════════════════════════════════════════════
    if (action === 'updateQuestion') {
      const qId = String(data.questionId || '').trim();
      if (!qId || !qId.includes('::')) {
        return jsonResponse_({ success: false, error: 'Question ID รูปแบบไม่ถูกต้อง (ต้องมี SheetName::Row)' });
      }

      const parts = qId.split('::');
      const sheetName = parts[0].trim();
      const rowNum = parseInt(parts[1], 10);

      if (isNaN(rowNum) || rowNum < 3) {
        return jsonResponse_({ success: false, error: 'เลขแถวไม่ถูกต้อง (ต้องเป็นแถวที่ 3 ขึ้นไป): ' + rowNum });
      }

      const targetSheet = editRow?.sheet || findSheetSafely_(SpreadsheetApp.getActiveSpreadsheet(), sheetName);
      if (!targetSheet) {
        return jsonResponse_({ success: false, error: 'ไม่พบชีตเป้าหมาย: ' + sheetName });
      }

      const colMap = editRow?.map || resolveSheetColumnMap_(targetSheet);
      const rawCaseCtx = String(data.caseContext || data.caseStem || '');
      const newCaseContext = /^\s*\[RICH\]/i.test(rawCaseCtx) ? rawCaseCtx.trim() : rawCaseCtx.replace(/\*\*/g, '').trim();
      const rawQTxt = String(data.question || '');
      const newQuestion = /^\s*\[RICH\]/i.test(rawQTxt) ? rawQTxt.trim() : rawQTxt.replace(/\*\*/g, '').trim();
      const newAns = parseInt(data.correctAnswer != null ? data.correctAnswer : data.answer, 10) || 1;
      const rawExpTxt = String(data.explanation || '');
      const newExplanation = /^\s*\[RICH\]/i.test(rawExpTxt) ? rawExpTxt.trim() : rawExpTxt.replace(/\*\*/g, '').replace(/<br\s*\/?>/gi, '\n').trim();

      const choices = Array.isArray(data.choices) ? data.choices : [];
      const cleanChoices = choices.map(c => String(c || '').replace(/\*\*/g, '').trim());

      let qImg = String(data.questionImage || '').trim();
      let aImg = String(data.answerImage || '').trim();

      if (qImg.startsWith('data:image/')) {
        qImg = saveBase64ImageToDrive_(qImg, sheetName, rowNum, 'Q');
      }
      if (aImg.startsWith('data:image/')) {
        aImg = saveBase64ImageToDrive_(aImg, sheetName, rowNum, 'A');
      }

      const qImgCellValue = (qImg && qImg.startsWith('http')) ? `=IMAGE("${qImg}")` : qImg;
      const aImgCellValue = (aImg && aImg.startsWith('http')) ? `=IMAGE("${aImg}")` : aImg;

      const subtopic = String(data.subtopic || '').replace(/\*\*/g, '').trim();
      const track = String(data.track || '').trim();

      let note = String(data.note || '').replace(/\*\*/g, '').trim();
      if (data.caseGroupId) {
        const caseTag = `[CASE: ${data.caseGroupId}${data.caseOrder ? '_Q' + data.caseOrder : ''}]`;
        if (!note.includes('[CASE:')) {
          note = note ? `${note} ${caseTag}` : caseTag;
        }
      }

      const topic = String(data.topic || '').trim();
      const examType = String(data.examType || '').trim();
      const examYear = String(data.examYear || '').trim();
      const caseId = String(data.caseId || data.caseGroupId || '').trim();

      const updates = {
        itemNo: (data.itemNo != null && String(data.itemNo).trim() !== '') ? parseInt(data.itemNo, 10) : undefined,
        caseContext: newCaseContext,
        question: newQuestion,
        imgQ: data.keepQuestionImage ? undefined : qImgCellValue,
        choices: cleanChoices,
        answer: newAns,
        explanation: newExplanation,
        imgA: data.keepAnswerImage ? undefined : aImgCellValue,
        topic: topic,
        subtopic: subtopic,
        track: track,
        note: note,
        examType: examType,
        examYear: examYear,
        caseId: caseId
      };

      applyUpdatesToRowValues_(targetSheet, rowNum, colMap, updates, editRow);

      if (!data.keepQuestionImage && colMap.imgQ) {
        try { targetSheet.getRange(rowNum, colMap.imgQ).setNote(qImg); } catch(e) {}
      }
      if (!data.keepAnswerImage && colMap.imgA) {
        try { targetSheet.getRange(rowNum, colMap.imgA).setNote(aImg); } catch(e) {}
      }

      return jsonResponse_({
        success: true,
        message: `บันทึกข้อสอบลง Google Sheet แถวที่ ${rowNum} สำเร็จแล้ว`,
        questionId: qId,
        sheet: sheetName,
        row: rowNum,
        questionImage: qImg,
        answerImage: aImg
      });
    }

    // ════════════════════════════════════════════════════════════════════════
    // ➕ เพิ่มข้อสอบใหม่ลงในหมวดหมู่เป้าหมาย (Admin Only)
    // ════════════════════════════════════════════════════════════════════════
    if (action === 'addQuestion') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheetName = String(data.sheetName || '').trim();
      if (!sheetName) {
        return jsonResponse_({ success: false, error: 'กรุณาระบุชื่อชีต / หมวดวิชาเป้าหมาย' });
      }

      const targetSheet = findSheetSafely_(ss, sheetName);
      if (!targetSheet) {
        return jsonResponse_({ success: false, error: 'ไม่พบชีตเป้าหมาย: ' + sheetName });
      }

      // คำนวณแถวใหม่และเลขข้อ
      const nextRow = targetSheet.getLastRow() + 1;
      let nextItemNo = 1;
      if (nextRow > 3) {
        const lastItemVal = targetSheet.getRange(nextRow - 1, 1).getValue();
        const parsed = parseInt(lastItemVal, 10);
        nextItemNo = isNaN(parsed) ? (nextRow - 2) : (parsed + 1);
      }
      if (data.itemNo != null && String(data.itemNo).trim() !== '') {
        const customItemNo = parseInt(data.itemNo, 10);
        if (!isNaN(customItemNo)) nextItemNo = customItemNo;
      }

      const choices = Array.isArray(data.choices) ? data.choices : [];
      const c1 = String(choices[0] || '').replace(/\*\*/g, '').trim();
      const c2 = String(choices[1] || '').replace(/\*\*/g, '').trim();
      const c3 = String(choices[2] || '').replace(/\*\*/g, '').trim();
      const c4 = String(choices[3] || '').replace(/\*\*/g, '').trim();
      const c5 = String(choices[4] || '').replace(/\*\*/g, '').trim();

      const rawAddQ = String(data.question || '');
      const newQuestion = /^\s*\[RICH\]/i.test(rawAddQ) ? rawAddQ.trim() : rawAddQ.replace(/\*\*/g, '').trim();
      let qImg = String(data.questionImage || '').trim();
      let aImg = String(data.answerImage || '').trim();

      const nextRowEstimate = targetSheet.getLastRow() + 1;
      if (qImg.startsWith('data:image/')) {
        qImg = saveBase64ImageToDrive_(qImg, sheetName, nextRowEstimate, 'Q');
      }
      if (aImg.startsWith('data:image/')) {
        aImg = saveBase64ImageToDrive_(aImg, sheetName, nextRowEstimate, 'A');
      }

      const qImgCellValue = (qImg && qImg.startsWith('http')) ? `=IMAGE("${qImg}")` : qImg;
      const aImgCellValue = (aImg && aImg.startsWith('http')) ? `=IMAGE("${aImg}")` : aImg;

      const newAns = parseInt(data.correctAnswer || data.answer, 10) || 1;
      const rawAddExp = String(data.explanation || '');
      const newExplanation = /^\s*\[RICH\]/i.test(rawAddExp) ? rawAddExp.trim() : rawAddExp.replace(/\*\*/g, '').replace(/<br\s*\/?>/gi, '\n').trim();

      const subtopic = String(data.subtopic || '').replace(/\*\*/g, '').trim();
      const track = String(data.track || '').trim();

      let note = String(data.note || '').replace(/\*\*/g, '').trim();
      if (data.caseGroupId) {
        const caseTag = `[CASE: ${data.caseGroupId}${data.caseOrder ? '_Q' + data.caseOrder : ''}]`;
        if (!note.includes('[CASE:')) {
          note = note ? `${note} ${caseTag}` : caseTag;
        }
      }

      const examType = String(data.examType || '').trim();
      const examYear = String(data.examYear || '').trim();

      const colMap = resolveSheetColumnMap_(targetSheet);
      const addData = {
        itemNo: nextItemNo,
        caseContext: String(data.caseContext || data.caseStem || '').replace(/\*\*/g, '').trim(),
        question: newQuestion,
        imgQ: qImgCellValue,
        choices: [c1, c2, c3, c4, c5],
        answer: newAns,
        explanation: newExplanation,
        imgA: aImgCellValue,
        topic: String(data.topic || '').trim(),
        subtopic: subtopic,
        track: track,
        note: note,
        examType: examType,
        examYear: examYear,
        caseId: String(data.caseId || data.caseGroupId || '').trim()
      };

      const rowData = buildRowArrayForSheet_(colMap, addData);
      const requestedAfterRow = parseInt(data.insertAfterRow, 10);
      let actualRow = 0;
      if (!isNaN(requestedAfterRow) && requestedAfterRow >= 2 && requestedAfterRow <= targetSheet.getLastRow()) {
        targetSheet.insertRowAfter(requestedAfterRow);
        actualRow = requestedAfterRow + 1;
        targetSheet.getRange(actualRow, 1, 1, rowData.length).setValues([rowData]);
      } else {
        targetSheet.appendRow(rowData);
        actualRow = targetSheet.getLastRow();
      }
      const newQId = `${sheetName}::${actualRow}`;

      if (qImg && qImg.startsWith('http')) {
        try { targetSheet.getRange(actualRow, 3).setNote(qImg); } catch(e) {}
      }
      if (aImg && aImg.startsWith('http')) {
        try { targetSheet.getRange(actualRow, 11).setNote(aImg); } catch(e) {}
      }

      return jsonResponse_({
        success: true,
        message: `เพิ่มข้อสอบใหม่ลงในหมวด ${sheetName} แถวที่ ${actualRow} สำเร็จแล้ว`,
        questionId: newQId,
        sheet: sheetName,
        row: actualRow,
        itemNo: nextItemNo,
        questionImage: qImg,
        answerImage: aImg
      });
    }

    // ════════════════════════════════════════════════════════════════════════
    // 🗑️ ลบข้อสอบออกจากชีต (Admin Only) พร้อมบันทึก Snapshot กู้คืนได้
    // ════════════════════════════════════════════════════════════════════════
    if (action === 'moveQuestion') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const qId = String(data.questionId || data.sourceQuestionId || '').trim();
      const targetSheetName = String(data.targetSheetName || data.destSheetName || '').trim();

      if (!qId || !qId.includes('::') || !targetSheetName) {
        return jsonResponse_({ success: false, error: 'ข้อมูลสำหรับย้ายหมวดไม่ครบถ้วน' });
      }

      const parts = qId.split('::');
      const sourceSheetName = parts[0].trim();
      const sourceRowNum = parseInt(parts[1], 10);

      if (sourceSheetName === targetSheetName) {
        return jsonResponse_({ success: false, error: 'ชีตปลายทางตรงกับชีตต้นทาง ไม่จำเป็นต้องย้าย' });
      }

      const sourceSheet = findSheetSafely_(ss, sourceSheetName);
      const destSheet = findSheetSafely_(ss, targetSheetName);

      if (!sourceSheet || !destSheet) {
        return jsonResponse_({ success: false, error: 'ไม่พบชีตต้นทางหรือปลายทาง' });
      }

      const sourceColMap = resolveSheetColumnMap_(sourceSheet);
      const destColMap = resolveSheetColumnMap_(destSheet);

      const oldVals = sourceSheet.getRange(sourceRowNum, 1, 1, Math.max(19, sourceSheet.getLastColumn())).getValues()[0];

      const destNextRow = destSheet.getLastRow() + 1;
      let destItemNo = 1;
      if (destNextRow > 3) {
        const lastItemVal = destSheet.getRange(destNextRow - 1, 1).getValue();
        const parsed = parseInt(lastItemVal, 10);
        destItemNo = isNaN(parsed) ? (destNextRow - 2) : (parsed + 1);
      }

      const choices = Array.isArray(data.choices) ? data.choices : [
        String(oldVals[sourceColMap.c1 - 1] || ''),
        String(oldVals[sourceColMap.c2 - 1] || ''),
        String(oldVals[sourceColMap.c3 - 1] || ''),
        String(oldVals[sourceColMap.c4 - 1] || ''),
        String(oldVals[sourceColMap.c5 - 1] || '')
      ];

      const moveData = {
        itemNo: destItemNo,
        caseContext: data.caseContext != null ? String(data.caseContext) : (sourceColMap.caseContext ? String(oldVals[sourceColMap.caseContext - 1] || '') : ''),
        question: data.question ? String(data.question).replace(/\*\*/g, '').trim() : String(oldVals[sourceColMap.question - 1] || ''),
        imgQ: data.questionImage != null ? String(data.questionImage).trim() : (sourceColMap.imgQ ? String(oldVals[sourceColMap.imgQ - 1] || '') : ''),
        choices: choices.map(c => String(c || '').replace(/\*\*/g, '').trim()),
        answer: (data.correctAnswer != null || data.answer != null) ? parseInt(data.correctAnswer != null ? data.correctAnswer : data.answer, 10) : oldVals[sourceColMap.answer - 1],
        explanation: data.explanation ? String(data.explanation).replace(/\*\*/g, '').replace(/<br\s*\/?>/gi, '\n').trim() : String(oldVals[sourceColMap.explanation - 1] || ''),
        imgA: data.answerImage != null ? String(data.answerImage).trim() : (sourceColMap.imgA ? String(oldVals[sourceColMap.imgA - 1] || '') : ''),
        topic: data.topic != null ? String(data.topic).trim() : (sourceColMap.topic ? String(oldVals[sourceColMap.topic - 1] || '') : ''),
        subtopic: data.subtopic != null ? String(data.subtopic).replace(/\*\*/g, '').trim() : (sourceColMap.subtopic ? String(oldVals[sourceColMap.subtopic - 1] || '') : ''),
        track: data.track != null ? String(data.track).trim() : (sourceColMap.track ? String(oldVals[sourceColMap.track - 1] || '') : ''),
        note: (data.note != null ? String(data.note).replace(/\*\*/g, '').trim() : (sourceColMap.note ? String(oldVals[sourceColMap.note - 1] || '') : '')) + ` [ย้ายจาก ${sourceSheetName}::${sourceRowNum}]`,
        examType: data.examType != null ? String(data.examType).trim() : (sourceColMap.examType ? String(oldVals[sourceColMap.examType - 1] || '') : ''),
        examYear: data.examYear != null ? String(data.examYear).trim() : (sourceColMap.examYear ? String(oldVals[sourceColMap.examYear - 1] || '') : ''),
        caseId: data.caseId != null ? String(data.caseId).trim() : (sourceColMap.caseId ? String(oldVals[sourceColMap.caseId - 1] || '') : '')
      };

      const newRowVals = buildRowArrayForSheet_(destColMap, moveData);
      destSheet.appendRow(newRowVals);
      const newRowNum = destSheet.getLastRow();
      const newQId = `${targetSheetName}::${newRowNum}`;

      try {
        sourceSheet.deleteRow(sourceRowNum);
      } catch (delErr) {
        try {
          sourceSheet.getRange(sourceRowNum, sourceColMap.question).setValue(`[ย้ายไป ${newQId}] ${moveData.question}`);
        } catch (e) {}
      }

      return jsonResponse_({
        success: true,
        message: `ย้ายข้อสอบไปยังหมวด ${targetSheetName} (แถวที่ ${newRowNum}) สำเร็จแล้ว`,
        oldQuestionId: qId,
        newQuestionId: newQId,
        newRow: newRowNum,
        targetSheet: targetSheetName
      });
    }

}

function handleQuizActivity_(data) {
  const action = data.action;
  try {
    if (action === 'reportIssue') {
      const subject = reportSubject_(data);
      if (data.bank && (subject?.bank || 'CC') !== data.bank) throw Error('คลังรายงานไม่ตรงกัน');
      if (subject && data.courseCode && String(data.questionId).split('::')[0] !== subject.title) throw Error('วิชารายงานไม่ตรงกัน');
      const ss = subject ? SpreadsheetApp.openById(subject.file) : SpreadsheetApp.getActiveSpreadsheet();
      let sheet = ss.getSheetByName('Report_Quiz_Issues');
      if (!sheet) {
        if (subject) throw Error('Missing Report_Quiz_Issues tab');
        sheet = setupReportIssuesSheet();
      }

      const thaiTimestamp = data.timestamp || Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
      const user = String(data.user || 'Anonymous');
      const cat = subject ? subject.title : String(data.category || '').trim();
      const qId = subject ? resolveReportId_(ss, subject, data) : String(data.questionId || '').trim();
      const issueType = String(data.issueType || 'ทั่วไป').trim();
      const detail = String(data.detail || '').trim();

      // ดึงข้อมูลข้อสอบเดิมจากชีตวิชาหรือจาก payload
      let originalQ = {
        caseContext: String(data.caseContext || data.caseStem || ''),
        question: String(data.question || ''),
        choices: Array.isArray(data.choices) ? data.choices : [],
        answer: data.answer || '',
        explanation: String(data.explanation || ''),
        topic: String(data.topic || ''),
        subtopic: String(data.subtopic || ''),
        track: String(data.track || ''),
        caseId: String(data.caseId || '')
      };

      let targetSheetName = cat;
      let targetRowNum = 0;
      let baselineRevision = '';

      if (qId.includes('::')) {
        const parts = qId.split('::');
        targetSheetName = parts[0].trim();
        targetRowNum = parseInt(parts[1], 10);
      }

      if (targetSheetName && targetRowNum >= 3) {
        const targetSheet = findSheetSafely_(ss, targetSheetName);
        if (targetSheet && targetRowNum <= targetSheet.getLastRow()) {
          const colMap = resolveSheetColumnMap_(targetSheet);
          const revWidth = Math.min(Math.max(21, targetSheet.getLastColumn()), targetSheet.getMaxColumns());
          const qRange = targetSheet.getRange(targetRowNum, 1, 1, revWidth);
          const rowVals = qRange.getValues()[0];
          const rowFormulas = qRange.getFormulas()[0];
          if (typeof computeQuestionRevision_ === 'function') {
            baselineRevision = computeQuestionRevision_(subject?.bank || 'CC', targetSheet.getName(), targetRowNum, rowVals, rowFormulas);
          }

          if (!originalQ.caseContext && colMap.caseContext) originalQ.caseContext = String(rowVals[colMap.caseContext - 1] || '');
          if (!originalQ.question) originalQ.question = String(rowVals[colMap.question - 1] || '');
          if (!originalQ.choices.length) {
            originalQ.choices = [
              String(rowVals[colMap.c1 - 1] || ''),
              String(rowVals[colMap.c2 - 1] || ''),
              String(rowVals[colMap.c3 - 1] || ''),
              String(rowVals[colMap.c4 - 1] || ''),
              String(rowVals[colMap.c5 - 1] || '')
            ].filter(Boolean);
          }
          if (!originalQ.answer) originalQ.answer = (colMap.mixed && rowVals[3]) || rowVals[colMap.answer - 1];
          if (!originalQ.explanation) originalQ.explanation = String(rowVals[colMap.explanation - 1] || '');
          if (!originalQ.topic && colMap.topic) originalQ.topic = String(rowVals[colMap.topic - 1] || '');
          if (!originalQ.subtopic && colMap.subtopic) originalQ.subtopic = String(rowVals[colMap.subtopic - 1] || '');
          if (!originalQ.track && colMap.track) originalQ.track = String(rowVals[colMap.track - 1] || '');
          if (!originalQ.caseId && colMap.caseId) originalQ.caseId = String(rowVals[colMap.caseId - 1] || '');
        }
      }

      // สรุปข้อสอบและเฉลยเดิม
      const currentExamSnippet = 
        (originalQ.caseContext ? 'เคส: ' + originalQ.caseContext.substring(0, 70) + '...\n' : '') +
        'โจทย์: ' + originalQ.question.substring(0, 100) + '\n' +
        'ตัวเลือก: 1.' + (originalQ.choices[0] || '-') + ' | 2.' + (originalQ.choices[1] || '-') + ' | 3.' + (originalQ.choices[2] || '-') + '\n' +
        'เฉลยเดิม: ข้อ ' + (originalQ.answer || '-');

      // เรียก Gemini AI วินิจฉัยข้อสอบครบทุกฟิลด์
      let aiResult = null;
      try {
        if (qId !== 'General' && originalQ.question && !data.questionType) {
          aiResult = callGeminiQuizResolver(targetSheetName, qId, originalQ, {
            issueType: issueType,
            detail: detail
          });
        }
      } catch (aiErr) {
        Logger.log('AI resolver call error: ' + aiErr.toString());
      }

      const aiDiagnosis = aiResult ? formatAiDiagnosisCell_(aiResult) : 'AI อยู่ระหว่างเตรียมประมวลผล หรือกรุณากดเมนูเพื่อรันย้อนหลัง';
      const aiProposedCase = aiResult ? (aiResult.proposedCaseContext || '') : '';
      const aiProposedQ = aiResult ? (aiResult.proposedQuestion || '') : '';
      const aiProposedChoices = (aiResult && Array.isArray(aiResult.proposedChoices)) ? aiResult.proposedChoices.map((c, i) => `${i+1}. ${c}`).join('\n') : '';
      const aiProposedAns = aiResult ? (aiResult.proposedAnswer || '') : '';
      const aiProposedExp = aiResult ? (aiResult.proposedExplanation || '') : '';
      const aiProposedTargetSheet = aiResult ? (aiResult.proposedTargetSheet || targetSheetName) : targetSheetName;
      const aiProposedTopicSubtopic = aiResult ? ((aiResult.proposedTopic || '') + (aiResult.proposedSubtopic ? ' | ' + aiResult.proposedSubtopic : '')) : '';
      const aiProposedTrack = aiResult ? (aiResult.proposedTrack || '') : '';
      const aiLogMsg = aiResult
        ? (aiResult.verdict === 'NEED_REVIEW'
            ? '⚠️ AI ติดธง NEED_REVIEW (ความมั่นใจต่ำ/หลักฐานไม่ชัด — แนะนำประธานตรวจยืนยันเอง)'
            : '✅ AI วิเคราะห์สำเร็จ (' + (aiResult._modelUsed || 'gemini') + (aiResult._searchGrounded ? ' + Search' : '') + ') พร้อมให้ประธานตรวจสอบ')
        : '⏳ รอประมวลผล AI (ยังไม่สำเร็จในรอบแรก กดเมนู ⚡ ประมวลผล AI ย้อนหลัง)';

      const payloadJsonObj = { ...(aiResult || {}) };
      if (baselineRevision) payloadJsonObj._baselineRevision = baselineRevision;
      const reportBankCode = subject?.bank || 'CC';
      const reportId = 'RPT-' + reportBankCode + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase();
      const newRow = [
        thaiTimestamp,           // Col 1
        user,                    // Col 2
        targetSheetName,         // Col 3
        qId,                     // Col 4
        issueType,               // Col 5
        detail,                  // Col 6
        currentExamSnippet,      // Col 7
        aiDiagnosis,             // Col 8
        aiProposedCase,          // Col 9 -> AI Proposed Case Context
        aiProposedQ,             // Col 10 -> AI Proposed Question
        aiProposedChoices,       // Col 11 -> AI Proposed Choices
        aiProposedAns,           // Col 12 -> AI Proposed Answer (1-5)
        aiProposedExp,           // Col 13 -> AI Proposed Explanation
        aiProposedTargetSheet,   // Col 14 -> AI Proposed Target Sheet
        aiProposedTopicSubtopic, // Col 15 -> AI Proposed Topic & Subtopic
        aiProposedTrack,         // Col 16 -> AI Proposed Track
        '⏳ รอประธานอนุมัติ (Pending)', // Col 17 -> Status
        aiLogMsg,                // Col 18 -> Log
        JSON.stringify(payloadJsonObj), // Col 19 -> Full AI JSON + baseline revision
        reportId,                // Col 20 -> Permanent Report ID
        '',                      // Col 21 -> Reviewed By
        '',                      // Col 22 -> Reviewed At
        ''                       // Col 23 -> Review Note / Reason
      ];

      const reportLock = LockService.getScriptLock();
      reportLock.waitLock(20000);
      let lastRow;
      try {
        if (typeof ensureReportIssuesHeaders_ === 'function') ensureReportIssuesHeaders_(sheet);
        sheet.appendRow(newRow.map(v => typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v));
        SpreadsheetApp.flush();
        lastRow = sheet.getLastRow();
        if (String(sheet.getRange(lastRow,4).getValue()) !== qId) throw Error('ไม่พบรายการที่บันทึก');
        try { applyStatusValidationToRow_(sheet, lastRow); } catch (_) {}
        if (typeof clearReportAdminSummaryCache_ === 'function') clearReportAdminSummaryCache_();
      } finally { reportLock.releaseLock(); }

      // Best-effort push to Supabase (Report Quiz Supabase-first). Never fail student report if offline.
      if (typeof pushReportRowToSupabase_ === 'function') {
        pushReportRowToSupabase_({
          reportId: reportId,
          bank: reportBankCode,
          courseCode: subject ? String(subject.code || subject.title || '') : targetSheetName,
          sheetRow: lastRow,
          reportedAtMs: Date.now(),
          timestamp: thaiTimestamp,
          user: user,
          category: targetSheetName,
          questionId: qId,
          issueType: issueType,
          detail: detail,
          currentExamSnippet: currentExamSnippet,
          diagnosis: aiDiagnosis,
          proposedCaseContext: aiProposedCase,
          proposedQuestion: aiProposedQ,
          proposedChoices: aiProposedChoices,
          proposedAnswer: String(aiProposedAns || ''),
          proposedExplanation: aiProposedExp,
          proposedTargetSheet: aiProposedTargetSheet,
          proposedTopicSubtopic: aiProposedTopicSubtopic,
          proposedTrack: aiProposedTrack,
          aiJson: payloadJsonObj,
          topicM: String(aiResult?.proposedTopic || ''),
          subtopicN: String(aiResult?.proposedSubtopic || ''),
          status: 'pending',
          appliedLog: aiLogMsg,
          reviewedBy: '',
          reviewedAt: '',
          reviewNote: ''
        });
      }

      return jsonResponse_({
        success: true,
        message: 'บันทึกรายงานปัญหาและ AI วิเคราะห์ครบทุกฟิลด์เรียบร้อย',
        bank: reportBankCode, reportRow:lastRow, reportId: reportId, questionId:qId, aiResult: aiResult
      });
    }

    if (action === 'validateQuestion') {
      const ss = (typeof appDataBook_ === 'function' ? appDataBook_(true) : null) ||
        SpreadsheetApp.getActiveSpreadsheet();
      let sheet = ss.getSheetByName('Log_Question_Validations');
      if (!sheet) {
        sheet = ss.insertSheet('Log_Question_Validations');
        sheet.appendRow([
          "Timestamp (เวลาไทย)", "User", "Category", "Question ID", "Question Text"
        ]);
        sheet.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#059669").setFontColor("#ffffff");
        sheet.setFrozenRows(1);
      }

      const thaiTimestamp = data.timestamp || Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
      const qId = String(data.questionId || '').trim();
      sheet.appendRow([
        thaiTimestamp,
        String(data.user || 'Anonymous'),
        String(data.category || ''),
        qId,
        String(data.question || '').substring(0, 150)
      ]);

      // อัปเดตชีตสรุปยอด Validate สะสมต่อข้อ (Question_Validation_Counts)
      let countSheet = ss.getSheetByName('Question_Validation_Counts');
      if (!countSheet) {
        countSheet = ss.insertSheet('Question_Validation_Counts');
        countSheet.appendRow(["Question ID", "Category", "Validation Count", "Last Validated"]);
        countSheet.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#047857").setFontColor("#ffffff");
        countSheet.setFrozenRows(1);
      }

      let newCount = 1;
      const lastRow = countSheet.getLastRow();
      let foundRow = -1;
      if (lastRow >= 2) {
        const ids = countSheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === qId) {
            foundRow = i + 2;
            break;
          }
        }
      }

      if (foundRow > 0) {
        const curCount = Number(countSheet.getRange(foundRow, 3).getValue()) || 0;
        newCount = curCount + 1;
        countSheet.getRange(foundRow, 3).setValue(newCount);
        countSheet.getRange(foundRow, 4).setValue(thaiTimestamp);
      } else {
        countSheet.appendRow([qId, String(data.category || ''), 1, thaiTimestamp]);
        newCount = 1;
      }

      return jsonResponse_({ success: true, count: newCount, message: 'บันทึกการยืนยันข้อสอบถูกต้องเรียบร้อย' });
    }

    // บันทึกสถิติการทำข้อสอบ (Exam Log)
    if (action === 'submitQuizResult') {
      const identity = quizCloudIdentity_({ username: data.username, token: data.token });
      if (!identity || !identity.profiles) return jsonResponse_({ success: false, error: 'ต้องเข้าสู่ระบบบัญชีที่เชื่อมแล้วก่อนบันทึกผล' });
      const ss = identity.profiles.getParent();
      let sheet = ss.getSheetByName('Log_Quiz_Results');
      if (!sheet) {
        sheet = ss.insertSheet('Log_Quiz_Results');
        sheet.appendRow([
          "Timestamp (เวลาไทย)", "User", "Category/Mode", "Score", "Total",
          "Percentage", "TimeSpentSeconds"
        ]);
        sheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#0E7490").setFontColor("#ffffff");
        sheet.setFrozenRows(1);
      }

      const thaiLogTime = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
      sheet.appendRow([
        thaiLogTime,
        String(data.user || identity.username),
        String(data.category || 'All'),
        Number(data.score || 0),
        Number(data.total || 0),
        Number(data.percentage || 0) + '%',
        Number(data.timeSpent || 0)
      ]);

      return jsonResponse_({ success: true, message: 'บันทึกผลการทำข้อสอบเรียบร้อย' });
    }

    // ซิงค์โปรไฟล์และคะแนนสะสมของผู้ใช้ (User Profile & Leaderboard)
    if (action === 'syncUserProfile') {
      const identity = quizCloudIdentity_({ username: data.username, token: data.token });
      if (!identity || !identity.profiles) return jsonResponse_({ success: false, error: 'ต้องเข้าสู่ระบบบัญชีที่เชื่อมแล้วก่อนซิงก์โปรไฟล์' });
      let sheet = identity.profiles;
      if (!sheet) {
        return jsonResponse_({ success: false, error: 'User_Profiles sheet not found' });
      }

      const u = identity.username;
      const dn = quizCloudSheetText_(String(data.displayName || u).trim());
      const track = String(data.track || 'Clinic').trim();
      const totalAns = Number(data.totalAnswered != null ? data.totalAnswered : (data.answeredCount || 0));
      const totalCor = Number(data.totalCorrect != null ? data.totalCorrect : (data.correctCount || 0));
      const accPct = totalAns > 0 ? Math.round((totalCor / totalAns) * 100) + '%' : (data.accuracy ? String(data.accuracy) + '%' : '0%');

      const lastRow = sheet.getLastRow();
      let userRowIdx = -1;
      let existingStreak = 1;

      if (lastRow >= 3) {
        // Read Column A (Username)
        const usernames = sheet.getRange(3, 1, lastRow - 2, 1).getValues();
        for (let i = 0; i < usernames.length; i++) {
          if (String(usernames[i][0] || '').toLowerCase() === u) {
            userRowIdx = i + 3;
            try {
              existingStreak = Number(sheet.getRange(userRowIdx, 6).getValue()) || 1;
            } catch(e) {}
            break;
          }
        }
      }

      const nowIso = new Date().toISOString();
      if (!String(sheet.getRange(2, 8).getValue() || '').trim()) sheet.getRange(2, 8).setValue('Cloud Owner ID');
      if (userRowIdx > 0) {
        // Update B to G (Display Name, Total Answered, Total Correct, Accuracy, Streak, Last Active)
        sheet.getRange(userRowIdx, 2, 1, 6).setValues([[
          dn,
          totalAns,
          totalCor,
          accPct,
          existingStreak,
          nowIso
        ]]);
        sheet.getRange(userRowIdx, 8).setValue(identity.owner);
      } else {
        sheet.appendRow([
          u,
          dn,
          totalAns,
          totalCor,
          accPct,
          1,
          nowIso,
          identity.owner
        ]);
      }

      return jsonResponse_({ success: true, message: 'ซิงค์ข้อมูลโปรไฟล์เรียบร้อย' });
    }

    // บันทึกข้อความแชท Community ใหม่
    if (action === 'postCommunityMessage') {
      const ss = (typeof appDataBook_ === 'function' ? appDataBook_(true) : null) ||
        SpreadsheetApp.getActiveSpreadsheet();
      const sheet = typeof ensureCommunityChatSheet_ === 'function'
        ? ensureCommunityChatSheet_(ss)
        : ss.getSheetByName('Community_Chat');
      if (!sheet) {
        return jsonResponse_({ success: false, error: 'Community_Chat sheet not found' });
      }

      const msg = String(data.message || '').trim();
      if (!msg) return jsonResponse_({ success: false, error: 'Message cannot be empty' });

      const msgId = 'msg_' + Date.now();
      const u = String(data.username || 'anonymous').trim();
      const dn = String(data.displayName || 'Anonymous').trim();
      const rep = String(data.replyToId || '').trim();
      const tag = String(data.categoryTag || data.topicTag || 'ทั่วไป').trim();

      sheet.appendRow([
        msgId,
        new Date().toISOString(),
        u,
        dn,
        msg,
        rep,
        tag
      ]);

      return jsonResponse_({
        success: true,
        message: 'ส่งข้อความเรียบร้อย',
        messageId: msgId
      });
    }

    return jsonResponse_({ success: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ success: false, error: err.toString() });
  }
}


/**
 * ════════════════════════════════════════════════════════════════════════
 * 🧭 Dynamic Sheet Column Resolver (รองรับทั้ง 19-Column Schema และ Legacy 12/16-Column)
 * ════════════════════════════════════════════════════════════════════════
 */
function mixedSheetFields(kind, raw) {
  const type = String(kind || '').toLowerCase().replace(/[ _/-]/g,'');
  const key = String(raw == null ? '' : raw).trim();
  if (!type || type === 'mcq') return {};
  if (['shortanswer','short','sa','ตอบสั้น','คำตอบสั้น'].includes(type)) {
    const acceptedAnswers = key.split('|').map(s=>s.trim()).filter(Boolean);
    if (acceptedAnswers.length && acceptedAnswers.every(s=>s.length<=500 && !/<[a-zA-Z!\/]/.test(s)))
      return { questionType:'short', acceptedAnswers, choices:[], choiceImages:[], answer:0 };
  }
  if (['tf','truefalse','trueorfalse','ถูกผิด'].includes(type)) {
    const answer = /^(true|t|ถูก|จริง|1|yes|ใช่)$/i.test(key) ? 1 : /^(false|f|ผิด|เท็จ|0|no|ไม่ใช่)$/i.test(key) ? 2 : 0;
    if (answer) return { questionType:'tf', choices:['ถูก','ผิด'], choiceImages:[], answer };
  }
  throw new Error('ตรวจรูปแบบข้อสอบใน B และคำตอบใน D');
}

function resolveSheetColumnMap_(sheet) {
  const map = {
    caseContext: 2,
    question: 3,
    imgQ: 4,
    c1: 5, c2: 6, c3: 7, c4: 8, c5: 9,
    answer: 10,
    explanation: 11,
    imgA: 12,
    topic: 13,
    subtopic: 14,
    track: 15,
    note: 16,
    examType: 17,
    examYear: 18,
    caseId: 19,
    hasSeparateCase: true
  };
  if (!sheet) return map;
  const lastCol = Math.max(19, sheet.getLastColumn());
  const headerVals = sheet.getRange(2, 1, 1, lastCol).getValues()[0];
  map.mixed = ['รูปแบบ','รูปแบบข้อสอบ'].includes(headerVals[1]) && ['คำตอบสั้น / ถูกผิด','คำตอบสำหรับข้อเขียนสั้นหรือถูก–ผิด'].includes(headerVals[3]);

  let hasSeparateCase = false;
  for (let c = 0; c < headerVals.length; c++) {
    const v = String(headerVals[c] || '').trim();
    if (!v) continue;
    const colNum = c + 1;
    if (v.includes('สถานการณ์') || v.includes('Scenario') || v.includes('ข้อมูลผู้ป่วย')) {
      map.caseContext = colNum;
      hasSeparateCase = true;
    } else if (v.includes('รูปถาม') || v.includes('Question Image') || v.includes('ภาพประกอบโจทย์')) {
      map.imgQ = colNum;
    } else if ((v.includes('คำถาม') && !v.includes('รูป')) || (v.includes('Question') && !v.includes('Question Image'))) {
      map.question = colNum;
    } else if (v.includes('ตัวเลือก 1') || v.includes('Choice 1')) {
      map.c1 = colNum;
    } else if (v.includes('ตัวเลือก 2') || v.includes('Choice 2')) {
      map.c2 = colNum;
    } else if (v.includes('ตัวเลือก 3') || v.includes('Choice 3')) {
      map.c3 = colNum;
    } else if (v.includes('ตัวเลือก 4') || v.includes('Choice 4')) {
      map.c4 = colNum;
    } else if (v.includes('ตัวเลือก 5') || v.includes('Choice 5')) {
      map.c5 = colNum;
    } else if (v.includes('เฉลย') && !v.includes('Answer Image') && (v.includes('ตัวเลข') || v.includes('Answer') || v.includes('Key'))) {
      map.answer = colNum;
    } else if (v.includes('คำอธิบาย') || v.includes('Rationale')) {
      map.explanation = colNum;
    } else if (v.includes('รูปเฉลย') || v.includes('Answer Image')) {
      map.imgA = colNum;
    } else if (v.includes('หัวข้อโรคสภาฯ') || v.includes('Topic')) {
      map.topic = colNum;
    } else if (v.includes('หัวข้อย่อย') || v.includes('Subtopic')) {
      map.subtopic = colNum;
    } else if (v.includes('Track') || v.includes('สายวิชา') || v.includes('Product')) {
      map.track = colNum;
    } else if (v.includes('หมายเหตุ') || v.includes('Note')) {
      map.note = colNum;
    } else if (v.includes('ประเภท') || v.includes('Type')) {
      map.examType = colNum;
    } else if (v.includes('ปี') || v.includes('Year')) {
      map.examYear = colNum;
    } else if (v.includes('Case') || v.includes('รหัสเคส')) {
      map.caseId = colNum;
    }
  }
  map.hasSeparateCase = hasSeparateCase;
  // Fallback สำหรับชีตแบบเก่าที่ไม่มีคอลัมน์สถานการณ์เคสแยก
  if (!hasSeparateCase && headerVals[1] && String(headerVals[1]).includes('คำถาม')) {
    map.caseContext = 0;
    map.question = 2;
    map.imgQ = 3;
    map.c1 = 4; map.c2 = 5; map.c3 = 6; map.c4 = 7; map.c5 = 8;
    map.answer = 9; map.explanation = 10; map.imgA = 11;
    map.topic = 12; map.subtopic = 13; map.track = 14; map.note = 15;
    map.examType = 16; map.examYear = 17; map.caseId = 18;
  }
  return map;
}

function buildRowArrayForSheet_(colMap, data) {
  const maxCol = Math.max(colMap.mixed ? 21 : 19, colMap.caseId || 19);
  const row = new Array(maxCol).fill('');
  if (colMap.mixed) row[1] = 'MCQ';

  if (data.itemNo != null) row[0] = data.itemNo;
  if (colMap.caseContext && colMap.caseContext > 0) {
    row[colMap.caseContext - 1] = data.caseContext || data.caseStem || '';
  }
  if (colMap.question && colMap.question > 0) {
    row[colMap.question - 1] = data.question || '';
  }
  if (colMap.imgQ && colMap.imgQ > 0) {
    row[colMap.imgQ - 1] = data.imgQ || '';
  }
  const choices = Array.isArray(data.choices) ? data.choices : [];
  if (colMap.c1 && colMap.c1 > 0) row[colMap.c1 - 1] = choices[0] || '';
  if (colMap.c2 && colMap.c2 > 0) row[colMap.c2 - 1] = choices[1] || '';
  if (colMap.c3 && colMap.c3 > 0) row[colMap.c3 - 1] = choices[2] || '';
  if (colMap.c4 && colMap.c4 > 0) row[colMap.c4 - 1] = choices[3] || '';
  if (colMap.c5 && colMap.c5 > 0) row[colMap.c5 - 1] = choices[4] || '';
  if (colMap.answer && colMap.answer > 0) row[colMap.answer - 1] = data.answer || 1;
  if (colMap.explanation && colMap.explanation > 0) row[colMap.explanation - 1] = data.explanation || '';
  if (colMap.imgA && colMap.imgA > 0) row[colMap.imgA - 1] = data.imgA || '';
  if (colMap.topic && colMap.topic > 0) row[colMap.topic - 1] = data.topic || '';
  if (colMap.subtopic && colMap.subtopic > 0) row[colMap.subtopic - 1] = data.subtopic || '';
  if (colMap.track && colMap.track > 0) row[colMap.track - 1] = data.track || '';
  if (colMap.note && colMap.note > 0) row[colMap.note - 1] = data.note || '';
  if (colMap.examType && colMap.examType > 0) row[colMap.examType - 1] = data.examType || '';
  if (colMap.examYear && colMap.examYear > 0) row[colMap.examYear - 1] = data.examYear || '';
  if (colMap.caseId && colMap.caseId > 0) row[colMap.caseId - 1] = data.caseId || '';

  return row;
}

function applyUpdatesToRowValues_(targetSheet, rowNum, colMap, updates, editRow = null) {
  const range = editRow?.range || targetSheet.getRange(rowNum, 1, 1, Math.max(19, targetSheet.getLastColumn()));
  const formulas = editRow?.cells.formulas || range.getFormulas()[0];
  const values = editRow?.cells.values || range.getValues()[0];
  const existingRow = values.map((value, index) => formulas[index] || value);

  if (updates.itemNo != null && updates.itemNo !== '') existingRow[0] = updates.itemNo;
  if (colMap.caseContext && colMap.caseContext > 0 && updates.caseContext !== undefined) {
    existingRow[colMap.caseContext - 1] = updates.caseContext;
  }
  if (colMap.question && colMap.question > 0 && updates.question !== undefined) {
    existingRow[colMap.question - 1] = updates.question;
  }
  if (colMap.imgQ && colMap.imgQ > 0 && updates.imgQ !== undefined) {
    existingRow[colMap.imgQ - 1] = updates.imgQ;
  }
  if (Array.isArray(updates.choices)) {
    if (colMap.c1 && colMap.c1 > 0 && updates.choices[0] !== undefined) existingRow[colMap.c1 - 1] = updates.choices[0];
    if (colMap.c2 && colMap.c2 > 0 && updates.choices[1] !== undefined) existingRow[colMap.c2 - 1] = updates.choices[1];
    if (colMap.c3 && colMap.c3 > 0 && updates.choices[2] !== undefined) existingRow[colMap.c3 - 1] = updates.choices[2];
    if (colMap.c4 && colMap.c4 > 0 && updates.choices[3] !== undefined) existingRow[colMap.c4 - 1] = updates.choices[3];
    if (colMap.c5 && colMap.c5 > 0 && updates.choices[4] !== undefined) existingRow[colMap.c5 - 1] = updates.choices[4];
  }
  if (colMap.answer && colMap.answer > 0 && updates.answer !== undefined) existingRow[colMap.answer - 1] = updates.answer;
  if (colMap.explanation && colMap.explanation > 0 && updates.explanation !== undefined) existingRow[colMap.explanation - 1] = updates.explanation;
  if (colMap.imgA && colMap.imgA > 0 && updates.imgA !== undefined) existingRow[colMap.imgA - 1] = updates.imgA;
  if (colMap.topic && colMap.topic > 0 && updates.topic !== undefined) existingRow[colMap.topic - 1] = updates.topic;
  if (colMap.subtopic && colMap.subtopic > 0 && updates.subtopic !== undefined) existingRow[colMap.subtopic - 1] = updates.subtopic;
  if (colMap.track && colMap.track > 0 && updates.track !== undefined) existingRow[colMap.track - 1] = updates.track;
  if (colMap.note && colMap.note > 0 && updates.note !== undefined) existingRow[colMap.note - 1] = updates.note;
  if (colMap.examType && colMap.examType > 0 && updates.examType !== undefined) existingRow[colMap.examType - 1] = updates.examType;
  if (colMap.examYear && colMap.examYear > 0 && updates.examYear !== undefined) existingRow[colMap.examYear - 1] = updates.examYear;
  if (colMap.caseId && colMap.caseId > 0 && updates.caseId !== undefined) existingRow[colMap.caseId - 1] = updates.caseId;

  range.setValues([existingRow]);
}

function findSheetSafely_(ss, sheetName) {
  if (!sheetName) return null;
  const direct = ss.getSheetByName(sheetName);
  if (direct) return direct;

  const allSheets = ss.getSheets();
  const cleanName = String(sheetName).trim().toLowerCase();

  // 1. Explicit canonical topic -> physical sheet aliases (prevents "1. Law..." matching "1. Musculoskeleton")
  const aliasPairs = [
    ['law', '1. Pharmacy Laws & Ethics'],
    ['ethic', '1. Pharmacy Laws & Ethics'],
    ['health sys', '2. Pharmacy Administration & Sy'],
    ['pharmacoecon', '2. Pharmacy Administration & Sy'],
    ['research', '3. Research & Biostats'],
    ['biostat', '3. Research & Biostats'],
    ['musculo', '1. Musculoskeleton'],
    ['titration', '1. Titrations'],
    ['chromat', '2. Chromatography'],
    ['spectro', '3. Spectroscopy & Optics'],
    ['preform', '4. Preformulation & GMP'],
    ['calc', '5. Pharmaceutical Calc'],
    ['solid', '6. Solid Dosage Forms'],
    ['liquid', '7. Liquid & Semisolids'],
    ['biopharm', '8. Biopharm & Drug Release'],
    ['sterile', '9. Sterile & Special Forms'],
    ['biotech', '10. Biotech Products'],
    ['herbal', '17. Herbal Medicine & Products'],
    ['medchem', '13. Medicinal Chemistry'],
    ['medicinal chem', '13. Medicinal Chemistry'],
    ['gynae', '12. GynaecologicGenitourinary'],
  ];
  for (let i = 0; i < aliasPairs.length; i++) {
    if (cleanName.includes(aliasPairs[i][0])) {
      const hit = ss.getSheetByName(aliasPairs[i][1]);
      if (hit) return hit;
    }
  }

  // 2. Try substring match (without leading number)
  const stripped = cleanName.replace(/^(product\s+group\s+\d+\s*:\s*|\d+\.\s*)/, '').trim();
  if (stripped.length >= 4) {
    const subMatch = allSheets.find(s => {
      const sn = s.getName().trim().toLowerCase();
      return sn.includes(stripped) || stripped.includes(sn.replace(/^\d+\.\s*/, '').trim());
    });
    if (subMatch) return subMatch;
  }

  return null;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * บันทึกรูปภาพ Base64 ลงใน Google Drive โฟลเดอร์ PLE_Quiz_Images พร้อมตั้งสิทธิ์ Public View
 * คืนค่าเป็น Direct Image URL: https://lh3.googleusercontent.com/d/{fileId}
 */
function saveBase64ImageToDrive_(base64Data, sheetName, rowNum, prefix) {
  if (!base64Data) return '';
  const s = String(base64Data).trim();
  if (!s.startsWith('data:image/')) {
    return s;
  }

  try {
    const parts = s.split(',');
    if (parts.length < 2) return '';
    const header = parts[0];
    const rawBase64 = parts[1];
    const mimeMatch = header.match(/:(.*?);/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const ext = (mimeType.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    const bytes = Utilities.base64Decode(rawBase64);
    const fileName = `PLE_${prefix}_${sheetName.replace(/[^\w]/g, '_')}_R${rowNum}_${Date.now()}.${ext}`;
    const blob = Utilities.newBlob(bytes, mimeType, fileName);

    let folder = null;
    const folderName = 'PLE_Quiz_Images';
    const iter = DriveApp.getFoldersByName(folderName);
    if (iter.hasNext()) {
      folder = iter.next();
    } else {
      folder = DriveApp.createFolder(folderName);
      try {
        folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch(e) {}
    }

    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch(e) {}

    const fileId = file.getId();
    return `https://lh3.googleusercontent.com/d/${fileId}`;
  } catch(err) {
    console.error('Error saving image to Drive:', err);
    return '';
  }
}

/**
 * ดึง Image URL อย่างฉลาด (รองรับทั้ง Object CellImage, สูตร IMAGE, URL ตรง, และ In-Cell Image Map จาก XLSX)
 */
function resolveImageUrl_(val, sheetName, rowNum, colIdx, inCellImages) {
  if (!val) return (inCellImages && inCellImages[sheetName + '_r' + rowNum + '_c' + colIdx]) || '';
  
  // 1. ถ้าเป็น CellImage Object ใน Google Apps Script
  if (typeof val === 'object') {
    try {
      if (val.getContentUrl) {
        const directUrl = val.getContentUrl();
        if (directUrl) return directUrl;
      }
      if (val.getUrl) {
        const u = val.getUrl();
        if (u) return u;
      }
    } catch(e) {}
    return (inCellImages && inCellImages[sheetName + '_r' + rowNum + '_c' + colIdx]) || '';
  }

  const sVal = String(val).trim();
  if (sVal === 'CellImage') {
    return (inCellImages && inCellImages[sheetName + '_r' + rowNum + '_c' + colIdx]) || '';
  }

  // 1.5 ถ้าเป็นสูตร =IMAGE("...") หรือ IMAGE("...")
  if (sVal.toUpperCase().indexOf('IMAGE(') !== -1) {
    const m = sVal.match(/IMAGE\(\s*["']([^"']+)["']/i);
    if (m && m[1]) return m[1];
  }

  // 2. ถ้าเป็น URL หรือ Path หรือ Base64 ตรง
  if (sVal.indexOf('http') === 0 || sVal.indexOf('data:image/') === 0 || sVal.indexOf('images/') === 0 || sVal.indexOf('drive.google') !== -1) {
    return sVal;
  }

  return (inCellImages && inCellImages[sheetName + '_r' + rowNum + '_c' + colIdx]) || '';
}

/**
 * ดึง In-Cell Images Map พร้อมแคชใน CacheService (อายุ 6 ชั่วโมง)
 */
function getCachedInCellImages_() {
  const cache = CacheService.getScriptCache();
  const cachedJson = cache.get('quiz_in_cell_images_map');
  if (cachedJson) {
    try { return JSON.parse(cachedJson); } catch(e) {}
  }

  const freshMap = extractInCellImagesFromXlsx_();
  try {
    cache.put('quiz_in_cell_images_map', JSON.stringify(freshMap), 21600); // 6 hours
  } catch(e) {
    // ถ้าขนาดข้อมูลใหญ่เกินแคช ให้ข้าม
  }
  return freshMap;
}

/**
 * สกัดภาพที่แทรกในเซลล์ทั้งหมดผ่าน XLSX Stream
 */
function extractInCellImagesFromXlsx_() {
  const imagesMap = {};
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx';
    const res = UrlFetchApp.fetch(url, {
      headers: { 'Authorization': 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) return imagesMap;

    const zipBlobs = Utilities.unzip(res.getBlob().setContentType('application/zip'));
    const zipMap = {};
    for (let i = 0; i < zipBlobs.length; i++) zipMap[zipBlobs[i].getName()] = zipBlobs[i];

    const sheetFilesMap = {};
    if (zipMap['xl/workbook.xml'] && zipMap['xl/_rels/workbook.xml.rels']) {
      const wbDoc = XmlService.parse(zipMap['xl/workbook.xml'].getDataAsString());
      const wbRelsDoc = XmlService.parse(zipMap['xl/_rels/workbook.xml.rels'].getDataAsString());
      const sheets = wbDoc.getRootElement().getDescendants();
      const rIdToName = {};
      for (let i = 0; i < sheets.length; i++) {
        const el = sheets[i].asElement();
        if (el && el.getName() === 'sheet') {
          rIdToName[el.getAttribute('id', el.getNamespace('r')).getValue()] = el.getAttribute('name').getValue();
        }
      }
      const rels = wbRelsDoc.getRootElement().getDescendants();
      for (let i = 0; i < rels.length; i++) {
        const el = rels[i].asElement();
        if (el && el.getName() === 'Relationship') {
          const rId = el.getAttribute('Id').getValue();
          if (rIdToName[rId]) sheetFilesMap[el.getAttribute('Target').getValue()] = rIdToName[rId];
        }
      }
    }

    const drawingToSheet = {};
    for (const path in zipMap) {
      if (path.indexOf('xl/worksheets/_rels/') === 0 && path.indexOf('.rels') !== -1) {
        const sheetXmlPath = 'worksheets/' + path.replace('xl/worksheets/_rels/', '').replace('.rels', '');
        const sheetName = sheetFilesMap[sheetXmlPath];
        if (!sheetName) continue;
        const relsDoc = XmlService.parse(zipMap[path].getDataAsString());
        const rels = relsDoc.getRootElement().getDescendants();
        for (let i = 0; i < rels.length; i++) {
          const el = rels[i].asElement();
          if (el && el.getName() === 'Relationship') {
            const target = el.getAttribute('Target').getValue();
            if (target.indexOf('drawing') !== -1) drawingToSheet[target.split('/').pop()] = sheetName;
          }
        }
      }
    }

    for (const dName in drawingToSheet) {
      const sheetName = drawingToSheet[dName];
      const dPath = 'xl/drawings/' + dName;
      const dRelsPath = 'xl/drawings/_rels/' + dName + '.rels';
      if (!zipMap[dPath] || !zipMap[dRelsPath]) continue;

      const dRelsDoc = XmlService.parse(zipMap[dRelsPath].getDataAsString());
      const dRels = dRelsDoc.getRootElement().getDescendants();
      const mediaMap = {};
      for (let i = 0; i < dRels.length; i++) {
        const el = dRels[i].asElement();
        if (el && el.getName() === 'Relationship') {
          mediaMap[el.getAttribute('Id').getValue()] = 'xl/' + el.getAttribute('Target').getValue().replace('../', '');
        }
      }

      const dDoc = XmlService.parse(zipMap[dPath].getDataAsString());
      const anchors = dDoc.getRootElement().getChildren();
      for (let i = 0; i < anchors.length; i++) {
        let col = null, row = null, embedId = null;
        const descendants = anchors[i].getDescendants();
        for (let j = 0; j < descendants.length; j++) {
          const el = descendants[j].asElement();
          if (!el) continue;
          if (el.getName() === 'col' && col === null) col = parseInt(el.getText(), 10);
          else if (el.getName() === 'row' && row === null) row = parseInt(el.getText(), 10) + 1;
          else if (el.getName() === 'blip') {
            const attr = el.getAttribute('embed', el.getNamespace('r'));
            if (attr) embedId = attr.getValue();
          }
        }
        if (col !== null && row !== null && embedId && mediaMap[embedId]) {
          const blob = zipMap[mediaMap[embedId]];
          if (blob) {
            imagesMap[sheetName + '_r' + row + '_c' + col] = 'data:' + (blob.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(blob.getBytes());
          }
        }
      }
    }
  } catch (err) {
    Logger.log('In-cell error: ' + err);
  }
  return imagesMap;
}



// ────────────────────────────────────────────────────────────────────────────
// AI QUIZ REPORT AUTO-RESOLVER & ONE-CLICK APPROVAL SYSTEM
// ────────────────────────────────────────────────────────────────────────────

function getGeminiApiKey_() {
  try {
    const propKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
    if (propKey && propKey.trim()) return propKey.trim();
  } catch (e) {}
  return '';
}

function sanitizeAndParseJson_(rawText) {
  if (!rawText) return null;
  var cleaned = String(rawText).trim();
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/g, '').trim();

  var candidates = [cleaned];
  var firstBrace = cleaned.indexOf('{');
  var lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    var sliced = cleaned.substring(firstBrace, lastBrace + 1);
    if (sliced !== cleaned) candidates.push(sliced);
  }

  for (var i = 0; i < candidates.length; i++) {
    var cand = candidates[i];
    try {
      var parsed = JSON.parse(cand);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch (e1) {
      try {
        // Fix unescaped backslashes in KaTeX formulas (e.g. \sqrt, \frac, \alpha, \pm, \mu, \times)
        var fixed = cand.replace(/\\([^"\\\/bfnrtu])/g, '\\\\$1');
        var parsedFixed = JSON.parse(fixed);
        if (parsedFixed && typeof parsedFixed === 'object' && !Array.isArray(parsedFixed)) return parsedFixed;
      } catch (e2) {}
    }
  }
  Logger.log('sanitizeAndParseJson_ error: unable to parse JSON object from response');
  return null;
}

function stripMarkdownBold_(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/\*\*([^*]+)\*\*/g, '$1');
}

function validateAiResolverOutput_(parsed, originalQ, meta) {
  if (!parsed || typeof parsed !== 'object') return null;

  parsed.diagnosis = stripMarkdownBold_(parsed.diagnosis || '').trim();
  parsed.proposedCaseContext = stripMarkdownBold_(parsed.proposedCaseContext || '').trim();
  parsed.proposedQuestion = stripMarkdownBold_(parsed.proposedQuestion || '').trim();
  parsed.proposedExplanation = stripMarkdownBold_(parsed.proposedExplanation || '').trim();
  if (Array.isArray(parsed.proposedChoices)) {
    parsed.proposedChoices = parsed.proposedChoices.map(function(c) {
      return stripMarkdownBold_(c).trim();
    });
  }

  var verdict = String(parsed.verdict || '').trim().toUpperCase();
  if (['AGREE', 'DISAGREE', 'PARTIAL', 'NEED_REVIEW'].indexOf(verdict) === -1) {
    verdict = 'NEED_REVIEW';
  }
  var confidence = String(parsed.confidence || '').trim().toUpperCase();
  if (['HIGH', 'MEDIUM', 'LOW'].indexOf(confidence) === -1) {
    confidence = 'MEDIUM';
  }

  var origAns = parseInt(originalQ && originalQ.answer, 10);
  var hasValidOrigAns = !isNaN(origAns) && origAns >= 1 && origAns <= 5;
  var proposedAns = parseInt(parsed.proposedAnswer, 10);
  if (isNaN(proposedAns) || proposedAns < 1 || proposedAns > 5) {
    proposedAns = hasValidOrigAns ? origAns : 1;
    verdict = 'NEED_REVIEW';
    confidence = 'LOW';
  }

  // Cross-check proposedAnswer against "คำตอบที่ถูกต้อง: ข้อ [ก-จ]" in proposedExplanation
  var thaiLetterMap = { 'ก': 1, 'ข': 2, 'ค': 3, 'ง': 4, 'จ': 5 };
  var expMatch = parsed.proposedExplanation.match(/✅\s*คำตอบที่ถูกต้อง\s*:\s*ข้อ\s*([กขคงจ])/);
  if (expMatch && expMatch[1]) {
    var letterNum = thaiLetterMap[expMatch[1]];
    if (letterNum && letterNum !== proposedAns) {
      verdict = 'NEED_REVIEW';
      confidence = 'LOW';
      parsed.diagnosis = '[⚠️ เฉลยกับคำอธิบายขัดกัน: proposedAnswer=' + proposedAns + ' แต่คำอธิบายระบุข้อ ' + expMatch[1] + ' — ต้องตรวจเอง] ' + parsed.diagnosis;
    }
  }

  // Anti-overwrite safeguard: do not allow low-confidence / uncertain runs to silently alter the answer key
  if (verdict === 'NEED_REVIEW' || confidence === 'LOW') {
    verdict = 'NEED_REVIEW';
    if (hasValidOrigAns && proposedAns !== origAns) {
      var suspectedAnswer = proposedAns;
      proposedAns = origAns;
      parsed.diagnosis = parsed.diagnosis + ' (คงเฉลยเดิมข้อ ' + origAns + ' ไว้ก่อน; AI สงสัยข้อ ' + suspectedAnswer + ' แต่ยังไม่มั่นใจพอ)';
    }
  }

  parsed.verdict = verdict;
  parsed.confidence = confidence;
  parsed.proposedAnswer = proposedAns;

  var rawRefs = Array.isArray(parsed.references) ? parsed.references : (parsed.references ? [parsed.references] : []);
  parsed.references = rawRefs.map(function(r) { return stripMarkdownBold_(r).trim(); }).filter(Boolean);

  var grounded = (meta && Array.isArray(meta.groundedSources)) ? meta.groundedSources : [];
  parsed._modelUsed = (meta && meta.model) ? meta.model : '';
  parsed._searchGrounded = grounded.length > 0;
  parsed._groundedSources = grounded;

  return parsed;
}

function formatAiDiagnosisCell_(ai) {
  if (!ai) return '';
  var tagParts = [ai.verdict || 'NEED_REVIEW'];
  if (ai.confidence) tagParts.push(ai.confidence);
  if (ai._modelUsed) tagParts.push(ai._modelUsed + (ai._searchGrounded ? ' + Search' : ''));
  var header = '[' + tagParts.join(' | ') + '] ';

  var refSet = [];
  var seen = {};
  var combinedRefs = (ai.references || []).concat(ai._groundedSources || []);
  for (var i = 0; i < combinedRefs.length && refSet.length < 4; i++) {
    var item = String(combinedRefs[i] || '').trim();
    if (item && !seen[item]) {
      seen[item] = true;
      refSet.push(item);
    }
  }

  var diag = ai.diagnosis || '';
  if (refSet.length > 0) {
    diag += '\n📚 อ้างอิง: ' + refSet.join(' | ');
  }
  return header + diag;
}

function callGeminiQuizResolver(category, questionId, originalQ, studentReport) {
  const apiKey = getGeminiApiKey_();
  if (!apiKey) {
    Logger.log('callGeminiQuizResolver: GEMINI_API_KEY is not set');
    return null;
  }

  const candidateConfigs = [
    { model: 'gemini-3.6-flash', useSearch: false, thinkingLevel: 'high' },
    { model: 'gemini-3-flash-preview', useSearch: false, thinkingLevel: 'high' },
    { model: 'gemini-flash-lite-latest', useSearch: false, thinkingLevel: 'high' }
  ];

  const systemInstruction = `คุณเป็นประธานและเภสัชกรผู้เชี่ยวชาญ คณะกรรมการเตรียมสอบใบประกอบวิชาชีพเภสัชกรรม (PLE-CC)
หน้าที่ของคุณคือ ตรวจสอบและแก้ไขรายงานปัญหาข้อสอบที่นิสิตส่งเข้ามาแบบครบวงจร (Full-Scope Diagnostic & Revision) ทั้งสถานการณ์เคส, ประโยคคำถาม, ตัวเลือกทั้ง 5 ข้อ, เฉลย, คำอธิบายเฉลย, หมวดวิชา/ชีตที่ถูกต้อง, หัวข้อโรคสภาฯ, หัวข้อย่อย และสายวิชา

กฎเหล็กมาตรฐานสภาเภสัชกรรม (Mandatory Blueprint Rules):
1. การแยกสถานการณ์เคสและประโยคคำถาม (Case Scenario & Question Prompt Separation):
   - หากโจทย์มีประวัติคนไข้/ผลแล็บ/ข้อมูลตำรับ/บริบทเคสผู้ป่วย ให้แยกข้อมูลเคสทั้งหมดใส่ใน proposedCaseContext
   - ใน proposedQuestion ให้ใส่เฉพาะ 'ประโยคคำถามเฉพาะข้อ' ที่ชัดเจน สละสลวย ตรงประเด็น (ห้ามนำเคสคนไข้มาปนซ้ำใน question)
   - หากเป็นข้อสอบเดี่ยวทั่วไปที่ไม่มีเคสคนไข้ ให้ proposedCaseContext เป็นค่าว่าง ("")
2. ตรวจสอบและเกลาตัวเลือกทั้ง 5 ข้อ (Choices 1-5):
   - ส่งคืน Array proposedChoices ครบทั้ง 5 ข้อเสมอ โดยแก้ไขคำสะกดผิด ชื่อยาผิด หน่วยผิด หรือปรับตัวลวงให้สอดคล้องกับหลักวิชาการ
3. ตรวจสอบความถูกต้องของเฉลยและคำอธิบาย 3 ส่วน:
   - proposedAnswer เป็นตัวเลข 1 ถึง 5 (1=ก, 2=ข, 3=ค, 4=ง, 5=จ) สอดคล้องกับแนวทางเวชปฏิบัติปัจจุบัน (CPG ล่าสุด) และต้องตรงกับข้อ ก-จ ในบรรทัด ✅ คำตอบที่ถูกต้อง เสมอ
   - proposedExplanation ต้องมีโครงสร้าง 3 ส่วนอย่างเคร่งครัด:
     ✅ คำตอบที่ถูกต้อง: ข้อ [ก-จ]. [ข้อความตัวเลือก]
     🎯 ทำไมข้อนี้ถึงถูก:
     [เหตุผลตรงประเด็นภาษาไทย อ้างอิง Guideline/หลักการทางเภสัช 1-3 บรรทัด]
     🔍 ข้ออื่นผิดเพราะอะไร:
     • ข้อ [ก-จ].: [เหตุผลที่ผิด แยกทีละข้อ ห้ามรวมย่อหน้า]
4. ตรวจสอบการจัดหมวดวิชาและชีต (Target Sheet Reclassification):
   - หากข้อสอบอยู่ผิดหมวดวิชา เช่น คำถามเป็นการคำนวณไทเทรต/เคมีวิเคราะห์ แต่อยู่ในหมวดคลินิก หรือคำถามเป็นกฎหมายยา แต่อยู่ในหมวดโรค ให้ระบุชื่อชีตที่ถูกต้องใน proposedTargetSheet (เช่น 1. Titrations, 13. Medicinal Chemistry, 1. Pharmacy Laws & Ethics, 2. Cardiovascular, 5. Research & Biostats)
   - หากข้อสอบอยู่ถูกหมวดแล้ว ให้ proposedTargetSheet เท่ากับหมวดเดิม
5. หัวข้อโรคสภาฯ (Topic - Col M), หัวข้อย่อย (Subtopic - Col N) และสายวิชา (Track - Col O):
   - บังคับใช้เฉพาะชื่อมาตรฐานจาก Course Syllabus Blueprint ด้านล่างนี้เท่านั้น (ห้ามตั้งชื่อใหม่หรือใช้ชื่อพ้อง):
   [Clinic]
   - 1. Musculoskeletal: 1.1 Osteoarthritis | 1.2 Osteoporosis | 1.3 Rheumatoid arthritis | 1.4 Gout
   - 2. Cardiovascular: 2.1 Hypertension | 2.2 Stable Heart Failure | 2.3 Coronary artery disease | 2.4 Dyslipidemias | 2.5 Venous thromboembolism
   - 3. Dermatologic: 3.1 Urticaria & Angioedema | 3.2 Superficial fungal | 3.3 Acne | 3.4 Eczema & Dermatitis | 3.5 Herpes & Zoster | 3.6 Wound | 3.7 Seborrheic dermatitis | 3.8 Psoriasis
   - 4. Endocrine: 4.1 Diabetes mellitus | 4.2 Hypo/Hyperthyroidism | 4.3 Obesity
   - 5. Gastrointestinal: 5.1 GERD | 5.2 Nausea and vomiting | 5.3 Dyspepsia & PUD | 5.4 Diarrhea & Constipation | 5.5 Stress ulcer disease | 5.6 Hepatitis B virus | 5.7 Inflammatory bowel
   - 6. Hematologic: 6.1 Anemia | 6.2 Hemolytic anemia
   - 7. Immunologic: 7.1 Allergic rhinitis | 7.2 Hypersensitivity | 7.3 Systemic lupus | 7.4 EPI Vaccines
   - 8. Infectious diseases: 8.1 HIV infection | 8.2 Parasitic infections | 8.3 STDs & vaginitis | 8.4 Tuberculosis | 8.5 URTI | 8.6 Cystitis | 8.7 Pneumonia
   - 9. Neurologic: 9.1 Headache (migraine, tension) | 9.2 Epilepsy | 9.3 Pain management | 9.4 Stroke | 9.5 Peripheral neuropathy | 9.6 Parkinson disease | 9.7 Dementia, Alzheimer's
   - 10. Psychiatric: 10.1 Drug & alcohol abuse | 10.2 Tobacco dependence | 10.3 Anxiety/depression | 10.4 Insomnia
   - 11. Pulmonary: 11.1 Asthma | 11.2 COPD
   - 12. Gynaecologic/GU: 12.1 Dysmenorrhea | 12.2 Oral contraceptive | 12.3 Hormonal replacement | 12.4 Urinary incontinence
   - 13. Eye disorder: 13.1 Conjunctivitis | 13.2 Hordeolum | 13.3 Contact Lens | 13.4 Glaucoma, Cataract
   - 14. Oncologic: 14.1 CINV & Supportive Care
   - 15. Renal: 15.1 Acute kidney injury | 15.2 Chronic kidney diseases | 15.3 Fluid & Electrolyte
   - 17. Medicinal Chemistry: 17.1 Physicochemical properties | 17.2 Stereochemistry | 17.3 Prodrug & Drug Metabolism | 17.4 SAR & Drug Design
   - 18. Clinical Nutrition: 18.1 Clinical Nutrition
   - 19. Herbal Medicine: 19.1 Herbal Medicine (Clinical Use)
   - 20. Toxicology & Poisoning: 20.1 Toxicology & Poisoning
   [Product]
   - 1. Titrations: 1.1 Acid-base titration | 1.2 Redox titration | 1.3 Precipitation titration | 1.4 Complexometric titration | 1.5 Equilibrium & Stoichiometry
   - 2. Chromatography: 2.1 TLC (Thin Layer) | 2.2 HPLC (Liquid Chromatography) | 2.3 GC (Gas Chromatography) | 2.4 System Suitability Testing | 2.5 Chromatographic QA
   - 3. Spectroscopy & Optics: 3.1 UV-Vis Spectroscopy | 3.2 Infrared (IR) Spectroscopy | 3.3 NMR & Mass Spectrometry | 3.4 Polarimetry | 3.5 Refractometry
   - 4. Preformulation & GMP: 4.1 Excipients classification | 4.2 Container & Closure Systems | 4.3 Stability testing | 4.4 Good Manufacturing Practice | 4.5 Cross-contamination control
   - 5. Pharmaceutical Calc: 5.1 Compounding adjustments | 5.2 Assay & Concentration | 5.3 Dissolution & Release profile | 5.4 Uniformity of Dosage Units | 5.5 Beyond-Use Date (BUD)
   - 6. Solid Dosage Forms: 6.1 Tablet Manufacturing | 6.2 Tablet Defects | 6.3 Tablet Coating | 6.4 Hard & Soft Gelatin Capsules | 6.5 Powders & Granules
   - 7. Liquid & Semisolids: 7.1 Solutions, Syrups & Elixirs | 7.2 Suspensions | 7.3 Emulsions | 7.4 Gels | 7.5 Creams & Ointments | 7.6 Suppositories
   - 8. Biopharm & Drug Release: 8.1 Diffusion & Fick's laws | 8.2 BCS Classification | 8.3 Dissolution testing | 8.4 Modified-Release DDS | 8.5 Transdermal Delivery (TDS)
   - 9. Sterile & Special Forms: 9.1 Sterile Cleanroom specs | 9.2 Autoclave & Sterilization | 9.3 Sterility & Pyrogen testing | 9.4 Parenterals & Ophthalmic | 9.5 Inhalation devices
   - 10. Biotech Products: 10.1 Recombinant DNA | 10.2 Cell culture & fermentation | 10.3 Downstream processing | 10.4 Pharmacokinetics of proteins | 10.5 Biosimilars & Quality Control
   - 11. Herbal Products: 11.1 Herb classification & Law | 11.2 Traditional Medicine | 11.3 Herbal Extraction methods | 11.4 Quality Control of Herbs | 11.5 Herbal specifications
   - 12. Food Products & QA: 12.1 Food classification & Law | 12.2 Proximate Analysis of food | 12.3 Nutrition Labeling & GDA | 12.4 Food safety & Adulterants | 12.5 Food manufacturing QA
   [SAP]
   - 1. Law & Regulations Ethics: 1.1 พ.ร.บ. ยา พ.ศ. 2510 | 1.2 พ.ร.บ. ยาเสพติดให้โทษ & วัตถุออกฤทธิ์ | 1.3 พ.ร.บ. ผลิตภัณฑ์สมุนไพร & เครื่องสำอาง | 1.4 พ.ร.บ. วิชาชีพเภสัชกรรม 2537 | 1.5 ข้อบังคับสภาเภสัชกรรม | 1.6 คำประกาศสิทธิผู้ป่วย & Informed Consent
   - 2. Health Systems & Policy: 2.1 ระบบประกันสุขภาพ | 2.2 นโยบายการใช้ยาอย่างสมเหตุผล
   - 3. Pharmacoeconomics: 3.1 วิธีประเมินต้นทุนและประสิทธิผล | 3.2 การคำนวณคุณค่า
   - 4. Research & Biostats: 4.1 รูปแบบการวิจัยทางคลินิก | 4.2 สถิติวิเคราะห์
   - proposedTrack: Clinic หรือ Product หรือ SAP (ตรงตามหมวดด้านบน)
   - proposedCaseId: ระบุรหัสเคสร่วม เช่น CASE-CVD-01 (ถ้าเป็นข้อสอบเคสต่อเนื่อง)
6. ภาษาและสมการ KaTeX:
   - ภาษาไทยสละสลวย คงคำศัพท์ทางการแพทย์และชื่อยาเป็นภาษาอังกฤษตรงตัว (hydrolyze, prodrug, active metabolite)
   - ห้ามมีดอกจัน (*) หรือ (**) เด็ดขาด
   - สูตรคำนวณ สแควร์รูท และเศษส่วน ต้องครอบด้วย $...$ ในรูปแบบ KaTeX เสมอ เช่น $BSA = \\sqrt{\\frac{Height \\times Weight}{3600}}$, $t_{1/2} = \\frac{0.693}{k_e}$, eGFR < 30 (ห้ามใช้ /sqrt หรือ $it; หรือ &lt; เด็ดขาด)
7. กฎเหล็กการอนุรักษ์เจตนารมณ์ดั้งเดิมและสมรรถนะแกนของข้อสอบ (Original Intent & Core Competency Preservation Rule):
   - ห้ามดัดแปลงหรือบิดเบือนแก่นวิชาและสมรรถนะเดิมของข้อสอบโดยเด็ดขาด (Never alter the core scientific discipline or tested competency)
   - หากโจทย์เดิมเป็นการทดสอบทางเคมี, การตรวจเอกลักษณ์ทางเคมี (Identification / Color test เช่น Dragendorff, Shinoda), การสังเคราะห์/โครงสร้างเคมี, เภสัชวิเคราะห์ หรือเทคโนโลยีเภสัชกรรม ห้ามแปลงโจทย์เป็นแบบประเมินทางจิตเวชหรือการซักประวัติทางคลินิกเด็ดขาด
   - หากข้อสอบเดิมอยู่ในหมวดวิชาที่ไม่ตรงกับแก่นคำถาม (Misplaced Subject/Sheet) เช่น ข้อสอบเคมี/เทคโนฯ ไปอยู่ในหมวดจิตเวช ให้คงตัวข้อสอบเดิมไว้ แล้วทำการย้ายหมวดวิชาผ่าน proposedTargetSheet (เช่น 13. Medicinal Chemistry หรือชีต Product ที่ถูกต้อง) แทนที่จะดัดแปลงตัวข้อสอบให้กลืนไปกับชีตที่วางผิด
   - ทุกการบูรณะตัวเลือก (Choices Reconstruction) ต้องรักษาโครงข้อสอบเดิมและบูรณะตัวลวงในศาสตร์เดียวกันเท่านั้น (เช่น ถาม Alkaloid test ตัวลวงต้องเป็น Dragendorff, Mayer, Wagner, Shinoda ห้ามนำชื่อยาจิตเวชมาใส่เด็ดขาด)
8. กฎเหล็กการตรวจสอบหลักฐานและห้ามเดาเฉลย (Evidence-First & Anti-Hallucination):
   - ใช้ Google Search (หากเปิดใช้งาน) ค้นหาและยืนยันแนวทางเวชปฏิบัติล่าสุด (Thai CPG, ADA, KDIGO, GINA, GOLD, ESC/ACC), กฎหมายไทย (พ.ร.บ. ยา/สมุนไพร/ยาเสพติด/วิชาชีพ), หรือมาตรฐาน USP/BP ก่อนฟันธงทุกครั้ง
   - ข้อสอบคำนวณ (PK, CrCl, Titration, Assay, Alligation, Biostats) ต้องคำนวณทีละขั้นและตรวจเช็กหน่วยเทียบกับตัวเลือกทั้ง 5 ข้อให้แม่นยำก่อนเลือกคำตอบ
   - ระบุ confidence เป็น "HIGH" เฉพาะเมื่อมีหลักฐาน/การคำนวณชัดเจน; หากข้อมูลโจทย์ไม่ครบ หลักฐานขัดแย้ง หรือไม่มั่นใจ 100% ห้ามเดาเปลี่ยนเลขเฉลยเดิมเด็ดขาด ให้ตั้ง "verdict": "NEED_REVIEW", "confidence": "LOW" และคง "proposedAnswer" เท่ากับเฉลยเดิมไว้
   - ตรวจสอบให้แน่ใจว่า "proposedAnswer" (1-5) ตรงกับ "ข้อ ก-จ" ใน "proposedExplanation" เสมอ
9. ตอบกลับเป็น JSON Object ที่ถูกต้องเพียงก้อนเดียวเท่านั้น ห้ามพิมพ์ข้อความอธิบายอื่นนอกเหนือจาก JSON`;

  const userPrompt = `หมวดวิชาปัจจุบัน: ` + (category || 'ไม่ระบุ') + `\n` +
    `รหัสข้อสอบ: ` + (questionId || 'ไม่ระบุ') + `\n` +
    `ข้อมูลข้อสอบเดิม:\n` +
    JSON.stringify(originalQ, null, 2) + `\n\n` +
    `สิ่งที่นิสิตรายงานปัญหา:\n` +
    `- ประเภทปัญหา: ` + (studentReport.issueType || 'ทั่วไป') + `\n` +
    `- รายละเอียด: ` + (studentReport.detail || 'ไม่มี') + `\n\n` +
    `กรุณาวินิจฉัยและส่งออก JSON ในรูปแบบนี้เท่านั้น (ห้ามมีข้อความอื่นนอกปีกกา { ... }):\n` +
    `{\n` +
    `  "verdict": "AGREE / DISAGREE / PARTIAL / NEED_REVIEW",\n` +
    `  "confidence": "HIGH / MEDIUM / LOW",\n` +
    `  "references": ["ชื่อ CPG / พ.ร.บ. / ตำราอ้างอิงที่ยืนยันได้"],\n` +
    `  "diagnosis": "สรุปผลการวินิจฉัยและ CPG/หลักวิชาอ้างอิง สั้นกระชับ 1-3 บรรทัด",\n` +
    `  "proposedCaseContext": "สถานการณ์เคส/ข้อมูลผู้ป่วย (หรือเว้นว่างถ้าเป็นข้อเดี่ยว)",\n` +
    `  "proposedQuestion": "ประโยคคำถามเฉพาะข้อที่ปรับปรุงแล้ว",\n` +
    `  "proposedChoices": ["ตัวเลือก 1", "ตัวเลือก 2", "ตัวเลือก 3", "ตัวเลือก 4", "ตัวเลือก 5"],\n` +
    `  "proposedAnswer": 1,\n` +
    `  "proposedExplanation": "เฉลย 3 ส่วนมาตรฐาน (✅ / 🎯 / 🔍) ไม่มีดอกจัน",\n` +
    `  "proposedTargetSheet": "ชื่อชีตปลายทางที่ถูกต้อง",\n` +
    `  "proposedTopic": "หัวข้อโรคสภาฯ",\n` +
    `  "proposedSubtopic": "รหัสและชื่อหัวข้อย่อย",\n` +
    `  "proposedTrack": "Clinic / Product / SAP",\n` +
    `  "proposedCaseId": "รหัสเคส (ถ้ามี)"\n` +
    `}`;

  for (let m = 0; m < candidateConfigs.length; m++) {
    const cfg = candidateConfigs[m];
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + cfg.model + ':generateContent?key=' + apiKey;

    const generationConfig = {
      temperature: 0.1,
      maxOutputTokens: 8192,
      thinkingConfig: { thinkingLevel: cfg.thinkingLevel }
    };
    if (!cfg.useSearch) {
      generationConfig.responseMimeType = 'application/json';
    }

    const payload = {
      contents: [{
        role: 'user',
        parts: [{ text: userPrompt }]
      }],
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: generationConfig
    };

    if (cfg.useSearch) {
      payload.tools = [{ google_search: {} }];
    }

    try {
      const resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

      const status = resp.getResponseCode();
      if (status === 200) {
        const json = JSON.parse(resp.getContentText());
        const candidate = json.candidates && json.candidates[0];
        const parts = (candidate && candidate.content && Array.isArray(candidate.content.parts)) ? candidate.content.parts : [];
        const textParts = [];
        for (let pIdx = 0; pIdx < parts.length; pIdx++) {
          const part = parts[pIdx];
          if (part && !part.thought && typeof part.text === 'string' && part.text.trim()) {
            textParts.push(part.text);
          }
        }
        const text = textParts.join('\n').trim();
        if (text) {
          const parsed = sanitizeAndParseJson_(text);
          if (parsed) {
            const groundedSources = [];
            const gm = candidate && candidate.groundingMetadata;
            const chunks = (gm && Array.isArray(gm.groundingChunks)) ? gm.groundingChunks : [];
            const seenSrc = {};
            for (let cIdx = 0; cIdx < chunks.length && groundedSources.length < 4; cIdx++) {
              const web = chunks[cIdx] && chunks[cIdx].web;
              const label = web && (web.title || web.uri);
              if (label && !seenSrc[label]) {
                seenSrc[label] = true;
                groundedSources.push(String(label).trim());
              }
            }
            return validateAiResolverOutput_(parsed, originalQ, {
              model: cfg.model,
              groundedSources: groundedSources
            });
          } else {
            Logger.log('Model ' + cfg.model + ' (search=' + cfg.useSearch + ') returned unparseable JSON');
          }
        }
      } else {
        Logger.log('Model ' + cfg.model + ' (search=' + cfg.useSearch + ') failed with status ' + status + ': ' + resp.getContentText().substring(0, 400));
        if (status === 429 || status >= 500) {
          Utilities.sleep(1200);
        }
      }
    } catch (err) {
      Logger.log('Model ' + cfg.model + ' (search=' + cfg.useSearch + ') fetch error: ' + err.toString());
    }
  }

  return null;
}

function applyReportIssueApproved(rowNum) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const reportSheet = ss.getSheetByName('Report_Quiz_Issues');
  if (!reportSheet) return { success: false, error: 'ไม่พบชีต Report_Quiz_Issues' };

  const lastCol = Math.max(19, reportSheet.getLastColumn());
  const rowVals = reportSheet.getRange(rowNum, 1, 1, lastCol).getValues()[0];
  const cat = String(rowVals[2] || '').trim();
  const qId = String(rowVals[3] || '').trim();
  const aiDiag = String(rowVals[7] || '').trim();

  // 1. ตรวจสอบว่ามี JSON ก้อนเต็มใน Col 19 หรือไม่
  let ai = null;
  if (rowVals.length >= 19 && rowVals[18]) {
    try {
      ai = JSON.parse(String(rowVals[18]));
    } catch (e) {}
  }

  // 2. ดึงข้อมูลที่เสนอแก้ไข โดยให้ความสำคัญกับค่าในเซลล์จริงก่อน (Cell-First Architecture)
  // Col 9 = Proposed Case Context
  const cellCase = rowVals.length >= 9 ? String(rowVals[8] || '').trim() : '';
  const proposedCase = cellCase || (ai ? (ai.proposedCaseContext || '') : '');

  // Col 10 = Proposed Question
  const cellQ = rowVals.length >= 10 ? String(rowVals[9] || '').trim() : '';
  const proposedQ = cellQ || (ai ? (ai.proposedQuestion || '') : '');

  // Col 11 = Proposed Choices
  const cellChoicesStr = rowVals.length >= 11 ? String(rowVals[10] || '').trim() : '';
  let proposedChoices = null;
  if (cellChoicesStr) {
    const lines = cellChoicesStr.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 5) {
      proposedChoices = lines.map(l => l.replace(/^(\d+[\.\)]|[ก-จ][\.\)])\s*/, '').trim());
    }
  }
  if (!proposedChoices && ai && Array.isArray(ai.proposedChoices) && ai.proposedChoices.length === 5) {
    proposedChoices = ai.proposedChoices;
  }

  // Col 12 = Proposed Answer
  const cellAnsRaw = rowVals.length >= 12 ? rowVals[11] : '';
  let proposedAns = NaN;
  if (cellAnsRaw !== '' && cellAnsRaw !== null && cellAnsRaw !== undefined) {
    const parsedAns = parseInt(cellAnsRaw, 10);
    if (!isNaN(parsedAns) && parsedAns >= 1 && parsedAns <= 5) {
      proposedAns = parsedAns;
    }
  }
  if (isNaN(proposedAns) && ai && ai.proposedAnswer) {
    const parsedAiAns = parseInt(ai.proposedAnswer, 10);
    if (!isNaN(parsedAiAns) && parsedAiAns >= 1 && parsedAiAns <= 5) {
      proposedAns = parsedAiAns;
    }
  }

  // Col 13 = Proposed Explanation
  const cellExp = rowVals.length >= 13 ? String(rowVals[12] || '').trim() : '';
  const proposedExp = cellExp || (ai ? (ai.proposedExplanation || '') : '');

  // Col 14 = Proposed Target Sheet
  const cellTargetSheet = rowVals.length >= 14 ? String(rowVals[13] || '').trim() : '';
  const proposedTargetSheet = cellTargetSheet || (ai ? (ai.proposedTargetSheet || '').trim() : '');

  // Col 15 = Proposed Topic & Subtopic
  const cellTopicSubtopic = rowVals.length >= 15 ? String(rowVals[14] || '').trim() : '';
  let proposedTopic = '';
  let proposedSubtopic = '';
  if (cellTopicSubtopic) {
    if (cellTopicSubtopic.includes(' | ')) {
      const parts = cellTopicSubtopic.split(' | ');
      proposedTopic = parts[0].trim();
      proposedSubtopic = parts.slice(1).join(' | ').trim();
    } else if (cellTopicSubtopic.includes(' / ')) {
      const parts = cellTopicSubtopic.split(' / ');
      proposedTopic = parts[0].trim();
      proposedSubtopic = parts.slice(1).join(' / ').trim();
    } else {
      proposedTopic = cellTopicSubtopic;
    }
  }
  if (!proposedTopic && ai && ai.proposedTopic) proposedTopic = (ai.proposedTopic || '').trim();
  if (!proposedSubtopic && ai && ai.proposedSubtopic) proposedSubtopic = (ai.proposedSubtopic || '').trim();

  // Col 16 = Proposed Track
  const cellTrack = rowVals.length >= 16 ? String(rowVals[15] || '').trim() : '';
  const proposedTrack = cellTrack || (ai ? (ai.proposedTrack || '').trim() : '');

  // Case ID from AI JSON
  const proposedCaseId = ai ? (ai.proposedCaseId || '').trim() : '';

  const statusCol = 17;
  const logCol = 18;

  const hasValidFix = (proposedQ && proposedQ !== '-') || (!isNaN(proposedAns) && proposedAns >= 1 && proposedAns <= 5) || (proposedExp && proposedExp !== '-');
  if (!hasValidFix) {
    reportSheet.getRange(rowNum, statusCol).setValue('⏳ รอประธานอนุมัติ (Pending)');
    reportSheet.getRange(rowNum, logCol).setValue('⚠️ ยังไม่มีข้อมูลที่เสนอแก้ กรุณากรอกข้อมูลในคอลัมน์ 9-13 หรือกดเมนู ⚡ ประมวลผล AI ก่อน');
    return { success: false, error: 'ยังไม่มีข้อมูลข้อสอบที่เสนอแก้' };
  }

  let sourceSheetName = cat;
  let sourceRowNum = 0;
  if (qId.includes('::')) {
    const parts = qId.split('::');
    sourceSheetName = parts[0].trim();
    sourceRowNum = parseInt(parts[1], 10);
  }

  if (!sourceSheetName || sourceRowNum < 3) {
    reportSheet.getRange(rowNum, logCol).setValue('ข้อผิดพลาด: ไม่พบตำแหน่งแถวในชีตต้นทาง (qId: ' + qId + ')');
    return { success: false, error: 'ตำแหน่งแถวไม่ถูกต้อง' };
  }

  const sourceSheet = findSheetSafely_(ss, sourceSheetName);
  if (!sourceSheet) {
    reportSheet.getRange(rowNum, logCol).setValue('ข้อผิดพลาด: ไม่พบชีต ' + sourceSheetName);
    return { success: false, error: 'ไม่พบชีตต้นทาง' };
  }

  const sourceColMap = resolveSheetColumnMap_(sourceSheet);
  const oldVals = sourceSheet.getRange(sourceRowNum, 1, 1, Math.max(19, sourceSheet.getLastColumn())).getValues()[0];
  const oldQuestion = String(oldVals[sourceColMap.question - 1] || '').trim();
  const oldAns = oldVals[sourceColMap.answer - 1];
  const oldExp = String(oldVals[sourceColMap.explanation - 1] || '').trim();

  let changesList = [];

  // ══════════════════════════════════════════════════════════════════════
  // กรณีที่ 1: AI วินิจฉัยให้ย้ายหมวดวิชา/ชีต (Reclassify & Move to New Sheet)
  // ══════════════════════════════════════════════════════════════════════
  const isMoveSheet = proposedTargetSheet && proposedTargetSheet !== sourceSheetName;
  if (isMoveSheet) {
    const destSheet = findSheetSafely_(ss, proposedTargetSheet);
    if (destSheet) {
      const destColMap = resolveSheetColumnMap_(destSheet);
      const destNextRow = destSheet.getLastRow() + 1;
      let destItemNo = 1;
      if (destNextRow > 3) {
        const lastItemVal = destSheet.getRange(destNextRow - 1, 1).getValue();
        const parsed = parseInt(lastItemVal, 10);
        destItemNo = isNaN(parsed) ? (destNextRow - 2) : (parsed + 1);
      }

      // รวบรวม choices
      let finalChoices = [];
      if (proposedChoices && proposedChoices.length === 5) {
        finalChoices = proposedChoices;
      } else {
        finalChoices = [
          String(oldVals[sourceColMap.c1 - 1] || ''),
          String(oldVals[sourceColMap.c2 - 1] || ''),
          String(oldVals[sourceColMap.c3 - 1] || ''),
          String(oldVals[sourceColMap.c4 - 1] || ''),
          String(oldVals[sourceColMap.c5 - 1] || '')
        ];
      }

      const moveData = {
        itemNo: destItemNo,
        caseContext: proposedCase || (sourceColMap.caseContext ? String(oldVals[sourceColMap.caseContext - 1] || '') : ''),
        question: proposedQ || oldQuestion,
        imgQ: sourceColMap.imgQ ? String(oldVals[sourceColMap.imgQ - 1] || '') : '',
        choices: finalChoices,
        answer: (!isNaN(proposedAns) && proposedAns >= 1 && proposedAns <= 5) ? proposedAns : oldAns,
        explanation: proposedExp || oldExp,
        imgA: sourceColMap.imgA ? String(oldVals[sourceColMap.imgA - 1] || '') : '',
        topic: proposedTopic || (sourceColMap.topic ? String(oldVals[sourceColMap.topic - 1] || '') : ''),
        subtopic: proposedSubtopic || (sourceColMap.subtopic ? String(oldVals[sourceColMap.subtopic - 1] || '') : ''),
        track: proposedTrack || (sourceColMap.track ? String(oldVals[sourceColMap.track - 1] || '') : ''),
        note: (sourceColMap.note ? String(oldVals[sourceColMap.note - 1] || '') : '') + ` [ย้ายจาก ${sourceSheetName}::${sourceRowNum}]`,
        examType: sourceColMap.examType ? String(oldVals[sourceColMap.examType - 1] || '') : '',
        examYear: sourceColMap.examYear ? String(oldVals[sourceColMap.examYear - 1] || '') : '',
        caseId: proposedCaseId || (sourceColMap.caseId ? String(oldVals[sourceColMap.caseId - 1] || '') : '')
      };

      const newRowVals = buildRowArrayForSheet_(destColMap, moveData);
      destSheet.appendRow(newRowVals);
      const actualNewRow = destSheet.getLastRow();
      const newQId = `${destSheet.getName()}::${actualNewRow}`;

      // ทำเครื่องหมายย้ายในแถวเดิม หรือลบแถว
      try {
        sourceSheet.getRange(sourceRowNum, sourceColMap.question).setValue(`[ย้ายไป ${newQId}] ${oldQuestion}`);
      } catch (e) {}

      changesList.push(`ย้ายหมวดจาก ${sourceSheetName} ไปยัง ${destSheet.getName()} (แถวใหม่ ${actualNewRow})`);

      // บันทึกลง Log_Question_Edits
      let logSheet = ss.getSheetByName('Log_Question_Edits');
      if (logSheet) {
        const thaiTimestamp = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
        logSheet.appendRow([
          thaiTimestamp,
          'AI Auto-Resolver (Reclassified & Moved)',
          qId + ' -> ' + newQId,
          destSheet.getName(),
          actualNewRow,
          oldQuestion.substring(0, 150),
          (moveData.question).substring(0, 150),
          String(oldAns || ''),
          String(moveData.answer),
          oldExp.substring(0, 150),
          (moveData.explanation).substring(0, 150),
          'Reclassified to ' + destSheet.getName()
        ]);
      }

      const thaiTime = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
      reportSheet.getRange(rowNum, 4).setValue(newQId);
      reportSheet.getRange(rowNum, statusCol).setValue('🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)');
      reportSheet.getRange(rowNum, logCol).setValue(`ย้ายไป ${destSheet.getName()} แถว ${actualNewRow} สำเร็จ เมื่อ ${thaiTime}`);
      return { success: true, moved: true, newQId: newQId };
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // กรณีที่ 2: แก้ไขในชีตเดิม (In-Place Full Attribute Revision)
  // ══════════════════════════════════════════════════════════════════════
  const updates = {};

  if (proposedCase !== undefined && proposedCase !== null && sourceColMap.caseContext) {
    updates.caseContext = proposedCase;
    if (proposedCase) changesList.push('สถานการณ์เคส');
  }

  if (proposedQ && proposedQ !== '-') {
    updates.question = proposedQ;
    if (proposedQ !== oldQuestion) changesList.push('ประโยคคำถาม');
  }

  if (proposedChoices && proposedChoices.length === 5) {
    updates.choices = proposedChoices;
    changesList.push('ตัวเลือก 1-5');
  }

  if (!isNaN(proposedAns) && proposedAns >= 1 && proposedAns <= 5) {
    updates.answer = proposedAns;
    if (proposedAns !== oldAns) changesList.push('เฉลยเป็นข้อ ' + proposedAns);
  }

  if (proposedExp && proposedExp !== '-') {
    updates.explanation = proposedExp;
    if (proposedExp !== oldExp) changesList.push('คำอธิบาย 3 ส่วน');
  }

  if (proposedTopic) {
    updates.topic = proposedTopic;
    changesList.push('หัวข้อโรค (' + proposedTopic + ')');
  }

  if (proposedSubtopic) {
    updates.subtopic = proposedSubtopic;
    changesList.push('หัวข้อย่อย (' + proposedSubtopic + ')');
  }

  if (proposedTrack) {
    updates.track = proposedTrack;
    changesList.push('สายวิชา (' + proposedTrack + ')');
  }

  if (proposedCaseId) {
    updates.caseId = proposedCaseId;
    changesList.push('รหัสเคส (' + proposedCaseId + ')');
  }

  applyUpdatesToRowValues_(sourceSheet, sourceRowNum, sourceColMap, updates);

  // บันทึกลง Log_Question_Edits
  let logSheet = ss.getSheetByName('Log_Question_Edits');
  if (logSheet) {
    const thaiTimestamp = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
    logSheet.appendRow([
      thaiTimestamp,
      'AI Auto-Resolver (Approved Full Update)',
      qId,
      sourceSheetName,
      sourceRowNum,
      oldQuestion.substring(0, 150),
      (updates.question || oldQuestion).substring(0, 150),
      String(oldAns || ''),
      String(updates.answer !== undefined ? updates.answer : oldAns),
      oldExp.substring(0, 150),
      (updates.explanation || oldExp).substring(0, 150),
      'Approved from Report (' + (changesList.length ? changesList.join(', ') : 'ไม่มีการเปลี่ยนแปลง') + ')'
    ]);
  }

  const thaiTime = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
  reportSheet.getRange(rowNum, statusCol).setValue('🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)');
  reportSheet.getRange(rowNum, logCol).setValue(`อัปเดตชีต ${sourceSheetName} แถว ${sourceRowNum} (${changesList.length ? changesList.join(', ') : 'ไม่มีส่วนที่แก้'}) สำเร็จ เมื่อ ${thaiTime}`);

  return { success: true };
}

function setupReportIssuesSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Report_Quiz_Issues');
  if (!sheet) {
    sheet = ss.insertSheet('Report_Quiz_Issues');
  }

  const headers = [
    "Timestamp (เวลาไทย)",
    "User (ผู้แจ้ง)",
    "Category (หมวดวิชาปัจจุบัน)",
    "Question ID (รหัสข้อ)",
    "Issue Type (ประเภทปัญหา)",
    "Student Detail (สิ่งที่นิสิตแจ้ง)",
    "Current Exam & Key (โจทย์และเฉลยเดิม)",
    "AI Diagnosis & Reason (AI วินิจฉัย & CPG อ้างอิง)",
    "AI Proposed Case Context (สถานการณ์เคสใหม่)",
    "AI Proposed Question (โจทย์คำถามใหม่)",
    "AI Proposed Choices (ตัวเลือกใหม่ 1-5)",
    "AI Proposed Answer (เฉลยใหม่ 1-5)",
    "AI Proposed Explanation (เฉลย 3 ส่วนใหม่)",
    "AI Proposed Target Sheet (ชีตเป้าหมาย)",
    "AI Proposed Topic & Subtopic (หัวข้อโรค & หัวข้อย่อย)",
    "AI Proposed Track (สายวิชา)",
    "Status (สถานะการอนุมัติ)",
    "Applied Log (บันทึกการนำไปใช้)",
    "AI Full Payload JSON (JSON ก้อนเต็ม)",
    "Report ID (รหัสรายงาน)",
    "Reviewed By (ผู้ตรวจ)",
    "Reviewed At (เวลาตรวจ)",
    "Review Note / Reason (เหตุผล/หมายเหตุผู้ตรวจ)"
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight("bold")
    .setBackground("#831843")
    .setFontColor("#ffffff")
    .setFontFamily("Bai Jamjuree");

  sheet.setFrozenRows(1);

  sheet.setColumnWidth(1, 140); // Timestamp
  sheet.setColumnWidth(2, 100); // User
  sheet.setColumnWidth(3, 140); // Category
  sheet.setColumnWidth(4, 130); // Question ID
  sheet.setColumnWidth(5, 130); // Issue Type
  sheet.setColumnWidth(6, 220); // Student Detail
  sheet.setColumnWidth(7, 220); // Current Exam
  sheet.setColumnWidth(8, 260); // AI Diagnosis
  sheet.setColumnWidth(9, 220); // AI Proposed Case Context
  sheet.setColumnWidth(10, 220); // AI Proposed Question
  sheet.setColumnWidth(11, 200); // AI Proposed Choices
  sheet.setColumnWidth(12, 90);  // AI Proposed Ans
  sheet.setColumnWidth(13, 280); // AI Proposed Exp
  sheet.setColumnWidth(14, 140); // AI Proposed Target Sheet
  sheet.setColumnWidth(15, 180); // AI Proposed Topic & Subtopic
  sheet.setColumnWidth(16, 90);  // AI Proposed Track
  sheet.setColumnWidth(17, 200); // Status Dropdown
  sheet.setColumnWidth(18, 250); // Applied Log
  sheet.setColumnWidth(19, 150); // AI Full Payload JSON
  sheet.setColumnWidth(20, 160); // Report ID
  sheet.setColumnWidth(21, 110); // Reviewed By
  sheet.setColumnWidth(22, 145); // Reviewed At
  sheet.setColumnWidth(23, 240); // Review Note / Reason

  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList([
      '⏳ รอประธานอนุมัติ (Pending)',
      '✅ อนุมัติ (Approved)',
      '❌ ปฏิเสธ (Rejected)',
      '✏️ แก้ไขเองแล้ว (Manual Fixed)',
      '🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)'
    ], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange(2, 17, 500, 1).setDataValidation(rule);

  return sheet;
}

function applyStatusValidationToRow_(sheet, rowNum) {
  try {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList([
        '⏳ รอประธานอนุมัติ (Pending)',
        '✅ อนุมัติ (Approved)',
        '❌ ปฏิเสธ (Rejected)',
        '✏️ แก้ไขเองแล้ว (Manual Fixed)',
        '🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)'
      ], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(rowNum, 17).setDataValidation(rule);
  } catch (e) {}
}

function processPendingReportsInternal_() {
  const startTimeMs = Date.now();
  const MAX_RUNTIME_MS = 210000; // 3.5 minutes guard (prevents 6-min GAS timeout)
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Report_Quiz_Issues');
  if (!sheet) return 0;

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  const lastCol = Math.max(19, sheet.getLastColumn());
  const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  // Pre-collect genuine pending rows so we can show accurate 1/N progress
  const pendingTargets = [];
  for (let i = 0; i < data.length; i++) {
    const rowNum = i + 2;
    const cat = String(data[i][2] || '').trim();
    const qId = String(data[i][3] || '').trim();
    const issueType = String(data[i][4] || '').trim();
    const detail = String(data[i][5] || '').trim();
    const currentDiag = String(data[i][7] || '').trim();
    const statusVal = String(data[i][16] || '').trim();

    if (!qId) continue;
    if (issueType === 'ข้อสอบถูกต้อง') continue;
    if (statusVal.includes('นำไปใช้') || statusVal.includes('Applied') || statusVal.includes('ปฏิเสธ') || statusVal.includes('Rejected')) continue;

    const needProcess = (!currentDiag || currentDiag.includes('อยู่ระหว่างเตรียม') || currentDiag === 'null');
    if (needProcess) {
      pendingTargets.push({ rowNum, cat, qId, issueType, detail });
    }
  }

  if (pendingTargets.length === 0) {
    try { ss.toast('ไม่มีข้อสอบค้างประมวลผล AI แล้วครับ', '⚡ AI Auto-Resolver', 4); } catch (e) {}
    return 0;
  }

  let count = 0;
  let failedCount = 0;

  for (let idx = 0; idx < pendingTargets.length; idx++) {
    if (Date.now() - startTimeMs > MAX_RUNTIME_MS) {
      try {
        ss.toast('หยุดชั่วคราวเพื่อป้องกัน Timeout (ทำไปแล้ว ' + count + '/' + pendingTargets.length + ' ข้อ กดรันอีกครั้งเพื่อทำต่อ)', '⏱️ Time Guard', 8);
      } catch (e) {}
      break;
    }

    const item = pendingTargets[idx];
    const { rowNum, cat, qId, issueType, detail } = item;

    try {
      ss.toast('กำลังวิเคราะห์ข้อที่ ' + (idx + 1) + '/' + pendingTargets.length + ' (แถว ' + rowNum + ': ' + qId + ')...', '⚡ AI Auto-Resolver', 15);
    } catch (e) {}

    let originalQ = { question: '', choices: [], answer: '', explanation: '', caseContext: '', topic: '', subtopic: '', track: '', caseId: '' };
    let targetSheetName = cat;
    let targetRowNum = 0;
    if (qId.includes('::')) {
      const parts = qId.split('::');
      targetSheetName = parts[0].trim();
      targetRowNum = parseInt(parts[1], 10);
    }
    if (targetSheetName && targetRowNum >= 3) {
      const targetSheet = findSheetSafely_(ss, targetSheetName);
      if (targetSheet && targetRowNum <= targetSheet.getLastRow()) {
        const colMap = resolveSheetColumnMap_(targetSheet);
        const rowVals = targetSheet.getRange(targetRowNum, 1, 1, Math.max(19, targetSheet.getLastColumn())).getValues()[0];
        originalQ = {
          caseContext: colMap.caseContext ? String(rowVals[colMap.caseContext - 1] || '') : '',
          question: String(rowVals[colMap.question - 1] || ''),
          choices: [
            String(rowVals[colMap.c1 - 1] || ''),
            String(rowVals[colMap.c2 - 1] || ''),
            String(rowVals[colMap.c3 - 1] || ''),
            String(rowVals[colMap.c4 - 1] || ''),
            String(rowVals[colMap.c5 - 1] || '')
          ].filter(Boolean),
          answer: rowVals[colMap.answer - 1],
          explanation: String(rowVals[colMap.explanation - 1] || ''),
          topic: colMap.topic ? String(rowVals[colMap.topic - 1] || '') : '',
          subtopic: colMap.subtopic ? String(rowVals[colMap.subtopic - 1] || '') : '',
          track: colMap.track ? String(rowVals[colMap.track - 1] || '') : '',
          caseId: colMap.caseId ? String(rowVals[colMap.caseId - 1] || '') : ''
        };
      }
    }

    const ai = callGeminiQuizResolver(targetSheetName, qId, originalQ, { issueType, detail });
    if (ai) {
      let existingBaseRev = '';
      try {
        const prevJson = JSON.parse(String(data[rowNum - 2]?.[18] || '{}'));
        if (prevJson && prevJson._baselineRevision) existingBaseRev = prevJson._baselineRevision;
      } catch (_) {}
      const aiWithMeta = existingBaseRev ? { ...ai, _baselineRevision: existingBaseRev } : ai;
      const choicesStr = Array.isArray(ai.proposedChoices) ? ai.proposedChoices.map((c, cIdx) => `${cIdx + 1}. ${c}`).join('\n') : '';
      const topicSubStr = (ai.proposedTopic || '') + (ai.proposedSubtopic ? ' | ' + ai.proposedSubtopic : '');
      const aiLogMsg = ai.verdict === 'NEED_REVIEW'
        ? '⚠️ AI ติดธง NEED_REVIEW (ความมั่นใจต่ำ/หลักฐานไม่ชัด — แนะนำประธานตรวจยืนยันเอง)'
        : '✅ AI วิเคราะห์สำเร็จ (' + (ai._modelUsed || 'gemini') + (ai._searchGrounded ? ' + Search' : '') + ') พร้อมให้ประธานกดอนุมัติ';
      const rowUpdate = [[
        formatAiDiagnosisCell_(ai),
        ai.proposedCaseContext || '',
        ai.proposedQuestion || '',
        choicesStr,
        ai.proposedAnswer || '',
        ai.proposedExplanation || '',
        ai.proposedTargetSheet || targetSheetName,
        topicSubStr,
        ai.proposedTrack || '',
        '⏳ รอประธานอนุมัติ (Pending)',
        aiLogMsg,
        JSON.stringify(aiWithMeta)
      ]];
      sheet.getRange(rowNum, 8, 1, 12).setValues(rowUpdate);
      applyStatusValidationToRow_(sheet, rowNum);
      SpreadsheetApp.flush();
      count++;
    } else {
      failedCount++;
      sheet.getRange(rowNum, 18).setValue('⚠️ AI ตอบกลับไม่สำเร็จ (Quota/Timeout) กรุณาลองกดรันอีกครั้ง');
      SpreadsheetApp.flush();
    }
  }

  try {
    ss.toast('เสร็จสิ้น! สำเร็จ ' + count + ' ข้อ' + (failedCount > 0 ? ' (ไม่สำเร็จ ' + failedCount + ' ข้อ)' : ''), '✅ AI Auto-Resolver', 6);
  } catch (e) {}

  return count;
}

function processPendingReports() {
  const count = processPendingReportsInternal_();
  try {
    SpreadsheetApp.getUi().alert('⚡ ประมวลผล AI ข้อที่ค้างอยู่สำเร็จทั้งหมด ' + count + ' ข้อ');
  } catch (e) {}
}

function approveAllPendingReportsInternal_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Report_Quiz_Issues');
  if (!sheet) return { success: false, error: 'ไม่พบชีต Report_Quiz_Issues', count: 0 };

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: true, count: 0, message: 'ไม่มีข้อมูลรายงานในชีต' };

  const lastCol = Math.max(19, sheet.getLastColumn());
  const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  let count = 0;
  let skipped = 0;
  let errors = [];

  for (let i = 0; i < data.length; i++) {
    const rowNum = i + 2;
    const status = String(data[i][16] || '').trim(); // Col 17 (index 16)
    const diag = String(data[i][7] || '').trim();    // Col 8 (index 7)

    // ข้ามแถวที่นำไปใช้แล้ว หรือ ไม่อนุมัติ
    if (status.includes('Applied') || status.includes('นำไปใช้') || status.includes('Rejected') || status.includes('ไม่อนุมัติ')) {
      continue;
    }

    // ข้ามแถวที่ AI ยังไม่ได้ประมวลผล
    if (!diag || diag.includes('อยู่ระหว่างเตรียม') || diag === 'null') {
      skipped++;
      continue;
    }

    try {
      const res = applyReportIssueApproved(rowNum);
      if (res && res.success) {
        count++;
      } else if (res && res.error) {
        errors.push('แถว ' + rowNum + ': ' + res.error);
      }
    } catch (err) {
      errors.push('แถว ' + rowNum + ': ' + err.toString());
    }
  }

  return { success: true, count: count, skipped: skipped, errors: errors };
}

function approveAllPendingReports() {
  const res = approveAllPendingReportsInternal_();
  try {
    let msg = '🚀 อนุมัติและนำไปใช้ในชีตข้อสอบสำเร็จทั้งหมด ' + res.count + ' ข้อ!';
    if (res.skipped > 0) {
      msg += '\n(ข้าม ' + res.skipped + ' ข้อที่ AI ยังไม่ได้วินิจฉัย)';
    }
    if (res.errors && res.errors.length > 0) {
      msg += '\n⚠️ มีข้อผิดพลาดบางแถว:\n' + res.errors.slice(0, 5).join('\n');
    }
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {}
}

function applyAllApprovedReportsInternal_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Report_Quiz_Issues');
  if (!sheet) return 0;

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  const lastCol = Math.max(19, sheet.getLastColumn());
  const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  let count = 0;

  for (let i = 0; i < data.length; i++) {
    const rowNum = i + 2;
    const status = String(data[i][16] || '').trim(); // Column 17 is Index 16
    if ((status.includes('อนุมัติ') && !status.includes('รอ')) || status.includes('Approved')) {
      const res = applyReportIssueApproved(rowNum);
      if (res && res.success) {
        count++;
      }
    }
  }
  return count;
}

function applyAllApprovedReports() {
  const count = applyAllApprovedReportsInternal_();
  try {
    SpreadsheetApp.getUi().alert('✅ อัปเดตข้อสอบลงชีตหลักสำเร็จทั้งหมด ' + count + ' ข้อ');
  } catch (e) {}
}

function installReportAutoTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'autoProcessPendingReportsTrigger') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('autoProcessPendingReportsTrigger')
    .timeBased()
    .everyMinutes(10)
    .create();
  try {
    SpreadsheetApp.getUi().alert('⏱️ ติดตั้งตัวตั้งเวลาตรวจจับข้อค้างอัตโนมัติทุก 10 นาทีเรียบร้อยแล้ว');
  } catch (e) {}
}

function autoProcessPendingReportsTrigger() {
  try {
    processPendingReportsInternal_();
  } catch (err) {
    Logger.log('autoProcessPendingReportsTrigger error: ' + err.toString());
  }
}

function testGeminiConnectionManual() {
  console.log('=== เริ่มทดสอบการเชื่อมต่อ Gemini API (Pro & Flash + Thinking) ===');
  const apiKey = getGeminiApiKey_();
  console.log('API Key length: ' + (apiKey ? apiKey.length : 0));

  if (!apiKey) {
    try { SpreadsheetApp.getUi().alert('❌ ไม่พบ GEMINI_API_KEY ใน Script Properties'); } catch (e) {}
    console.error('❌ ไม่พบ GEMINI_API_KEY ใน Script Properties');
    return 'ไม่พบคีย์ GEMINI_API_KEY';
  }

  const testModels = ['gemini-3.6-flash', 'gemini-3-flash-preview'];
  const summaryLines = [];
  let anyOk = false;

  for (let i = 0; i < testModels.length; i++) {
    const modelName = testModels[i];
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelName + ':generateContent?key=' + apiKey;
    try {
      const response = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          contents: [{ parts: [{ text: 'Hello, reply OK' }] }],
          generationConfig: { thinkingConfig: { thinkingLevel: 'high' } }
        }),
        muteHttpExceptions: true
      });
      const status = response.getResponseCode();
      const text = response.getContentText();
      console.log(modelName + ' -> HTTP ' + status + ': ' + text.substring(0, 200));
      if (status === 200) {
        anyOk = true;
        summaryLines.push('🟢 ' + modelName + ': HTTP 200 OK');
      } else {
        summaryLines.push('🔴 ' + modelName + ': HTTP ' + status + ' (' + text.substring(0, 120) + ')');
      }
    } catch (e) {
      summaryLines.push('🔴 ' + modelName + ': ' + e.toString());
    }
  }

  const msg = summaryLines.join('\n');
  try {
    SpreadsheetApp.getUi().alert((anyOk ? 'ผลการทดสอบ Gemini AI:\n' : '⚠️ การเชื่อมต่อมีปัญหา:\n') + msg);
  } catch (e) {}
  return msg;
}

// Resolve only registered StudyHub subjects. Never accept a spreadsheet ID from a request.
const REPORT_BANKS = {
  "IP": {
    "file": "1XjvbFDi9A8EsA7bikQs0Bho8e75J0vEIXaCQ6zzJPLI",
    "tabs": {
      "IP-FORM": "IP-FORM Preform & Solid",
      "IP-ENG": "IP-ENG HVAC · Water · Plant",
      "IP-QC": "IP-QC QC & Validation",
      "IP-GMP": "IP-GMP GMP & ACTD"
    }
  },
  "PC": {
    "file": "1NbiMI9ugpxoLgZyAsrPRZMsd6nMG35mUrieOeT_94sY",
    "tabs": {
      "PC-IM": "PC-IM Internal Med",
      "PC-AMB": "PC-AMB Ambulatory Care",
      "PC-TDM": "PC-TDM TDM & EN-PN",
      "PC-SRV": "PC-SRV ADR · DIS · HA"
    }
  },
  "Y1": {
    "file": "1Sku2KpJbmybFVAtmKFBQb_VNjFhYcxDQ81nDdVjpB2Q",
    "tabs": {
      "2301103": "2301103 Calculus I",
      "2302161": "2302161 Gen Chem",
      "2302162": "2302162 Chem Lab",
      "2302236": "2302236 Phys Chem",
      "2302263": "2302263 Org Chem I",
      "2304116": "2304116 Physics",
      "2603282": "2603282 Biostat",
      "3300112": "3300112 IDG I",
      "3315101": "3315101 Pharmacog I"
    }
  },
  "Y2": {
    "file": "1K6SpgCkdp79HUrZkIbtGqioSBfPcS9-2nOqGMOB7tSw",
    "tabs": {
      "2302264": "2302264 Org Chem II",
      "3300113": "3300113 Microbio",
      "3300230": "3300230 CellBio & Biochem",
      "3300231": "3300231 Physio I",
      "3300232": "3300232 Physio II",
      "3300233": "3300233 Physio Lab I",
      "3300234": "3300234 Physio Lab II",
      "3300235": "3300235 Immunology",
      "3300236": "3300236 Pharm Nutr",
      "3300237": "3300237 DDD & Tox",
      "3300242": "3300242 IDQ III",
      "3300244": "3300244 IDG II",
      "3300331": "3300331 IDT I",
      "3300332": "3300332 IDT II",
      "0295107": "0295107 Patient Safety"
    }
  },
  "Y3": {
    "file": "1TWXfgjRz4T5YtiE1Ix-kp6phxdjASEvaUhr9bT3mcoA",
    "tabs": {
      "3300238": "3300238 IDQ I",
      "3300239": "3300239 IDQ II",
      "3300240": "3300240 IDQ LAB I",
      "3300241": "3300241 IDQ LAB II",
      "3300243": "3300243 IDQ IV",
      "3300333": "3300333 IDT III",
      "3300334": "3300334 IDT IV",
      "3300335": "3300335 IDT V",
      "3300336": "3300336 IDG III",
      "3300338": "3300338 IDQ V",
      "3300340": "3300340 IDG IV"
    }
  },
  "Y4": {
    "file": "1_qinzWTM9DNkSsO-eCySxIC0mYQ1x_to2UnPKErVc-Q",
    "tabs": {
      "3300431": "3300431 IDQ VI",
      "3300432": "3300432 IDQ VII",
      "3300433": "3300433 IDT VI",
      "3300434": "3300434 IDT VII",
      "3300435": "3300435 IDG V",
      "3300436": "3300436 IDG VI",
      "3311501": "3311501 Ind Processing",
      "3311502": "3311502 Ind Engineering",
      "3312501": "3312501 Clin Skills",
      "3312502": "3312502 Adv Pharm Serv",
      "3312503": "3312503 PT I",
      "3314553": "3314553 Med Nutr Ther",
      "3315501": "3315501 Pharmacog II"
    }
  },
  "Y5": {
    "file": "1Z4qIUb9A7US8iR9wHglhBxPG-m9nt7EsPapbNgXLAJM",
    "tabs": {
      "3311401": "3311401 INT GMP",
      "3311503": "3311503 Reg Tech Req",
      "3312504": "3312504 PT II",
      "3312505": "3312505 PT III",
      "3314501": "3314501 Drug QC I"
    }
  }
};
function reportSubject_(data) {
  const cat = String(data.category || '').trim();
  const qid = String(data.questionId || '').trim();
  const label = /^(RxCU POI|IP1|PC1)\s*·\s*(\S+)/i.exec(cat);
  const tab = qid.split('::')[0];
  const code = String(data.courseCode || label?.[2] || '').trim();
  for (const [bank, entry] of Object.entries(REPORT_BANKS)) {
    const course = Object.keys(entry.tabs).find(c => code ? c === code : entry.tabs[c] === tab || entry.tabs[c] === cat);
    if (!course) continue;
    if (label && (label[2] !== course || label[1].toUpperCase() !== (bank.startsWith('Y') ? 'RXCU POI' : bank+'1'))) throw Error('Report bank mismatch');
    return {file:entry.file, title:entry.tabs[course], course, bank};
  }
  if (code || /^(RxCU POI|IP1|PC1)\s*·/i.test(cat)) throw Error('Unknown report course');
  return null;
}

function resolveReportId_(ss, subject, data) {
  const sheet = ss.getSheetByName(subject.title);
  if (!sheet) throw Error('Missing course tab');
  const normalize = value => String(value || '').replace(/<[^>]*>/g, '').slice(0,150).trim();
  const prompt = normalize(data.question);
  const last = sheet.getLastRow();
  const qid = String(data.questionId || '');
  let row = Number(data.sourceRow || (qid.includes('::') ? qid.split('::')[1] : 0));
  if (Number.isInteger(row) && row >= 3 && row <= last && prompt && normalize(sheet.getRange(row,3).getValue()) === prompt)
    return subject.title + '::' + row;
  if (last >= 3 && prompt) {
    const matches = [];
    sheet.getRange(3,3,last-2,1).getValues().forEach(([q],i) => { if(normalize(q)===prompt) matches.push(i+3); });
    if (matches.length===1) return subject.title + '::' + matches[0];
  }
  return 'review-' + subject.course + '-' + qid.replace(/::/g,'-').slice(0,100);
}
