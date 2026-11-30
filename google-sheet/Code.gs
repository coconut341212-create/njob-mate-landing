/**
 * N잡메이트 신청 접수 → 구글 시트에 한 줄씩 쌓는 Apps Script
 * 설정 방법: google-sheet/README.md
 *
 * 받는 항목: 신청 시각, 지역, 직업, 연령대, 상담 가능 시간, 이름, 휴대폰, 개인정보 동의, 안내 문자 동의
 */
var SHEET_NAME = '신청';
var HEADERS = ['신청 시각', '지역', '직업', '연령대', '상담 가능 시간', '이름', '휴대폰', '개인정보 동의', '안내 문자 동의'];

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (!d || !d.name || !d.phone || !d.consent || d.consent.privacy !== true) {
      return out({ ok: false, error: 'invalid' });          // 필수 동의가 없는 신청은 저장하지 않는다
    }
    var sheet = getSheet();
    sheet.appendRow([
      new Date(), clean(d.region), clean(d.job), clean(d.age), clean(d.time),
      clean(d.name), "'" + clean(d.phone),                  // 앞의 ' 로 0으로 시작하는 번호가 깨지지 않게 한다
      d.consent.privacy ? '동의' : '미동의', d.consent.marketing ? '동의' : '미동의'
    ]);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  return sh;
}

// 시트 수식 주입 방지: = + - @ 로 시작하는 값은 앞에 ' 를 붙여 글자로 저장한다
function clean(v) {
  var s = String(v == null ? '' : v).slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
