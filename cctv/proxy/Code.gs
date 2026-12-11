/**
 * 우리 학교 주변 CCTV — 국가교통정보센터(ITS) cctvInfo 중계 (Google Apps Script 웹 앱)
 *
 * 왜 필요해요? 브라우저가 ITS 주소에 바로 연결하지 못할 때(보안 규칙), 이 중계가 대신 받아 줘요.
 * 인증키는 코드에 적지 않아요. Apps Script 편집기 → 프로젝트 설정 → 스크립트 속성에
 *   이름: ITS_KEY   값: (발급받은 인증키)
 * 를 넣어요. 배포: 배포 → 새 배포 → 웹 앱 → 실행: 나 / 액세스: 모든 사용자 → 나온 /exec 주소를 CCTV 페이지 설정에 붙여 넣어요.
 * 비용 0원: Apps Script 무료 한도 안에서 돌아요. 같은 질문은 10분 동안 캐시해서 ITS 호출 수를 줄여요.
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var num = function (v, lo, hi) { var n = parseFloat(v); return isFinite(n) && n >= lo && n <= hi ? n.toFixed(6) : null; };
  var minX = num(p.minX, 124, 132), maxX = num(p.maxX, 124, 132), minY = num(p.minY, 33, 39), maxY = num(p.maxY, 33, 39);
  var type = /^(all|ex|its)$/.test(p.type || '') ? p.type : 'all';
  var cctvType = /^[1-4]$/.test(p.cctvType || '') ? p.cctvType : '1';
  if (!minX || !maxX || !minY || !maxY) return out_({ error: 'bad-bbox' });
  if (maxX - minX > 0.6 || maxY - minY > 0.6) return out_({ error: 'too-wide' }); // 학교 주변(약 25km)까지만

  var key = PropertiesService.getScriptProperties().getProperty('ITS_KEY');
  if (!key) return out_({ error: 'no-key' });

  var ck = ['c', type, cctvType, minX, maxX, minY, maxY].join('|');
  var cache = CacheService.getScriptCache(), hit = cache.get(ck);
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var url = 'https://openapi.its.go.kr:9443/cctvInfo?apiKey=' + encodeURIComponent(key) +
    '&type=' + type + '&cctvType=' + cctvType + '&minX=' + minX + '&maxX=' + maxX + '&minY=' + minY + '&maxY=' + maxY + '&getType=json';
  try {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var txt = r.getContentText();
    var j; try { j = JSON.parse(txt); } catch (err) { return out_({ error: 'its-format' }); }
    var data = (j && j.response && j.response.data) || [];
    if (!Array.isArray(data)) data = [data];
    var slim = data.map(function (d) { return { cctvname: d.cctvname, cctvurl: d.cctvurl, cctvformat: d.cctvformat, coordx: d.coordx, coordy: d.coordy }; });
    var body = JSON.stringify({ response: { data: slim } });
    if (body.length < 90000) cache.put(ck, body, 600);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return out_({ error: 'its-fetch' });
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
