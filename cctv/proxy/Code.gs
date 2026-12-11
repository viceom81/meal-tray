/**
 * 우리 학교 주변 CCTV — 국가교통정보센터(ITS) 중계 (Google Apps Script 웹 앱)
 * 중계하는 것: cctvInfo(CCTV), eventInfo(사고·공사), trafficInfo(도로 빠르기). 그 밖의 주소는 막아요.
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
  var endpoint = /^(cctvInfo|eventInfo|trafficInfo)$/.test(p.endpoint || '') ? p.endpoint : 'cctvInfo';
  var type = /^(all|ex|its|loc|sgg|etc)$/.test(p.type || '') ? p.type : 'all';
  var cctvType = /^[1-5]$/.test(p.cctvType || '') ? p.cctvType : '1';
  var eventType = /^(all|cor|acc|wea|ete|dis|etc)$/.test(p.eventType || '') ? p.eventType : 'all';
  if (!minX || !maxX || !minY || !maxY) return out_({ error: 'bad-bbox' });
  if (maxX - minX > 0.6 || maxY - minY > 0.6) return out_({ error: 'too-wide' }); // 한 번에 약 25km 상자까지만(긴 길은 페이지가 나눠 물어봐요)

  var key = PropertiesService.getScriptProperties().getProperty('ITS_KEY');
  if (!key) return out_({ error: 'no-key' });

  var extra = endpoint === 'cctvInfo' ? '&cctvType=' + cctvType : endpoint === 'eventInfo' ? '&eventType=' + eventType : '&drcType=all';
  var ck = ['c', endpoint, type, extra, minX, maxX, minY, maxY].join('|');
  var cache = CacheService.getScriptCache(), hit = cache.get(ck);
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var url = 'https://openapi.its.go.kr:9443/' + endpoint + '?apiKey=' + encodeURIComponent(key) +
    '&type=' + type + extra + '&minX=' + minX + '&maxX=' + maxX + '&minY=' + minY + '&maxY=' + maxY + '&getType=json';
  try {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var txt = r.getContentText();
    var j; try { j = JSON.parse(txt); } catch (err) { return out_({ error: 'its-format' }); }
    var b = (j && (j.body || j.response)) || {};
    var data = b.items || b.data || [];
    if (data && !Array.isArray(data) && data.item) data = data.item;
    if (!Array.isArray(data)) data = data ? [data] : [];
    var KEEP = {
      cctvInfo: ['cctvname', 'cctvurl', 'cctvformat', 'coordx', 'coordy'],
      eventInfo: ['eventType', 'eventDetailType', 'roadName', 'message', 'lanesBlocked', 'startDate', 'coordX', 'coordY'],
      trafficInfo: ['roadName', 'speed', 'linkId']
    }[endpoint];
    var slim = data.map(function (d) { var o = {}; KEEP.forEach(function (k) { o[k] = d[k]; }); return o; });
    var body = JSON.stringify({ response: { data: slim } });
    if (body.length < 95000) cache.put(ck, body, 600);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return out_({ error: 'its-fetch' });
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
