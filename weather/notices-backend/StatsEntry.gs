/**
 * StatsEntry.gs — 반별 사용 통계 '전용' 웹 앱의 문(doGet/doPost). Stats.gs 와 함께 새 프로젝트에 붙여요.
 * ※ Code.gs 가 있는 프로젝트에는 넣지 마세요(doGet/doPost 가 겹쳐요). 그 경우는 Stats.gs 맨 위 설명을 보세요.
 */
function statOut_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$.]{0,60}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    var r = statDoGet_(p);
    return statOut_(r || { ok: false, error: 'action', message: '반별 통계 웹 앱이에요. statPing 만 주소로 열 수 있어요.' }, p.callback);
  } catch (err) { return statOut_(statFail_(err), p.callback); }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > STAT_BODY_MAX) return statOut_({ ok: false, error: 'size', message: '보낸 내용이 너무 커요.' });
    var body = JSON.parse(raw || '{}');
    var r = statDoPost_(body);
    return statOut_(r || { ok: false, error: 'action', message: '알 수 없는 요청이에요.' });
  } catch (err) { return statOut_(statFail_(err)); }
}
