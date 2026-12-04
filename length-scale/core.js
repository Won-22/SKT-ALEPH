/* 길이 저울 — 계산 부분. 화면과 분리해 두어 브라우저와 Node(검사)에서 같이 쓴다.
   수치와 규칙은 모두 10번 논문 「사람은 긴 AI 답변에 표를 주는가」의 results/ 파일에서 옮겼다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LengthScale = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* 논문 결과 (공개 데이터 arena-human-preference-55k 집계값. 개인정보 없음) */
  var PAPER = {
    title: '사람은 긴 AI 답변에 표를 주는가: 공개 Chatbot Arena 투표 39,507건으로 본 답변 길이와 승패의 관계',
    main: { n: 39507, longWins: 24351, rate: 0.6163717822158099, ciLow: 0.611565697613785, ciHigh: 0.6211552382231117 },
    inclTies: { n: 56919, rate: 0.42781847889105573 },
    /* 길이 비율 5분위. 구간은 (lo, hi] — 논문 results/bins.csv 그대로 */
    bins: [
      { q: 'Q1', lo: 0.999, hi: 1.184, n: 7902, longWins: 4107, rate: 0.5197418375094913, ciLow: 0.5087192504452333, ciHigh: 0.5307452394038384, tieRate: 0.3536037874459228 },
      { q: 'Q2', lo: 1.184, hi: 1.457, n: 7901, longWins: 4604, rate: 0.5827110492342742, ciLow: 0.5718003540724935, ciHigh: 0.5935413554113281, tieRate: 0.3371692566148677 },
      { q: 'Q3', lo: 1.457, hi: 1.937, n: 7901, longWins: 4990, rate: 0.6315656246044804, ciLow: 0.6208676392308358, ciHigh: 0.6421357379817619, tieRate: 0.29607493309545047 },
      { q: 'Q4', lo: 1.937, hi: 3.288, n: 7901, longWins: 5234, rate: 0.6624477914188077, ciLow: 0.6519442270108089, ciHigh: 0.6727934686624659, tieRate: 0.2738379570090024 },
      { q: 'Q5', lo: 3.288, hi: 3818.0, n: 7902, longWins: 5416, rate: 0.6853961022525943, ciLow: 0.6750697011179135, ciHigh: 0.6955423349647155, tieRate: 0.25930439673760197 }
    ]
  };
  var MAX_CHARS = 2000000;

  /* 논문의 길이 측정 규칙: Python len 과 같게 글자(코드 포인트) 수를 센다. 공백·기호 포함. */
  function countChars(text) {
    if (typeof text !== 'string') return 0;
    var n = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < text.length) {
        var d = text.charCodeAt(i + 1);
        if (d >= 0xDC00 && d <= 0xDFFF) i++;
      }
      n++;
    }
    return n;
  }

  function binFor(ratio) {
    if (!(ratio > 1) || !isFinite(ratio)) return null;
    for (var i = 0; i < PAPER.bins.length; i++) if (ratio <= PAPER.bins[i].hi) return PAPER.bins[i];
    return PAPER.bins[PAPER.bins.length - 1]; /* 논문 자료의 최댓값(3,818배)보다 큰 경우도 마지막 구간으로 본다 */
  }

  /* 두 길이로 비교 결과를 만든다. 잘못된 입력은 오류 대신 code 로 알려 준다. */
  function measureLengths(lenA, lenB) {
    var bad = function (v) { return typeof v !== 'number' || !isFinite(v) || v < 0 || Math.floor(v) !== v; };
    if (bad(lenA) || bad(lenB)) return { ok: false, code: 'invalid' };
    if (lenA === 0 && lenB === 0) return { ok: false, code: 'empty-both', lenA: lenA, lenB: lenB };
    if (lenA === 0) return { ok: false, code: 'empty-a', lenA: lenA, lenB: lenB };
    if (lenB === 0) return { ok: false, code: 'empty-b', lenA: lenA, lenB: lenB };
    if (lenA > MAX_CHARS || lenB > MAX_CHARS) return { ok: false, code: 'too-long', lenA: lenA, lenB: lenB };
    if (lenA === lenB) return { ok: false, code: 'equal', lenA: lenA, lenB: lenB };
    var longer = lenA > lenB ? 'A' : 'B';
    var ratio = Math.max(lenA, lenB) / Math.min(lenA, lenB);
    return { ok: true, lenA: lenA, lenB: lenB, longer: longer, ratio: ratio, bin: binFor(ratio), beyondPaper: ratio > 3818 };
  }

  function measure(textA, textB) {
    var a = typeof textA === 'string' ? textA : '', b = typeof textB === 'string' ? textB : '';
    /* 공백만 있는 답변은 빈 답변으로 본다 */
    var la = a.trim() ? countChars(a) : 0, lb = b.trim() ? countChars(b) : 0;
    return measureLengths(la, lb);
  }

  /* 95% Wilson 신뢰구간 (논문 2.3의 주 지표와 같은 방법) */
  function wilson(k, n) {
    if (!(n > 0) || k < 0 || k > n) return null;
    var z = 1.959963984540054, p = k / n, z2 = z * z;
    var den = 1 + z2 / n, mid = p + z2 / (2 * n);
    var half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n));
    return { rate: p, low: Math.max(0, (mid - half) / den), high: Math.min(1, (mid + half) / den) };
  }

  /* 기록 하나가 쓸 수 있는 모양인지 확인하고 정리한다. 아니면 null. */
  function cleanRecord(r) {
    if (!r || typeof r !== 'object') return null;
    var m = measureLengths(r.lenA, r.lenB);
    if (!m.ok) return null;
    if (r.verdict !== 'A' && r.verdict !== 'B' && r.verdict !== 'tie') return null;
    var memo = typeof r.memo === 'string' ? r.memo.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 100) : '';
    return { lenA: m.lenA, lenB: m.lenB, verdict: r.verdict, memo: memo, sample: r.sample === true };
  }

  function cleanRecords(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    for (var i = 0; i < list.length && out.length < 500; i++) { var c = cleanRecord(list[i]); if (c) out.push(c); }
    return out;
  }

  /* 논문과 같은 방식으로 내 기록을 센다: 무승부를 뺀 기록에서 긴 쪽을 고른 비율 */
  function summarize(list) {
    var recs = cleanRecords(list), ties = 0, longPicks = 0, decided = 0, samples = 0;
    recs.forEach(function (r) {
      if (r.sample) samples++;
      if (r.verdict === 'tie') { ties++; return; }
      decided++;
      if (r.verdict === (r.lenA > r.lenB ? 'A' : 'B')) longPicks++;
    });
    var ci = wilson(longPicks, decided), verdict = 'none';
    if (ci) verdict = ci.low > 0.5 ? 'long' : ci.high < 0.5 ? 'short' : 'unclear';
    return {
      total: recs.length, ties: ties, decided: decided, longPicks: longPicks, samples: samples, ci: ci, verdict: verdict,
      inclTiesRate: recs.length ? longPicks / recs.length : null,
      paperInside: ci ? (PAPER.main.rate >= ci.low && PAPER.main.rate <= ci.high) : null
    };
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* 표 프로그램이 수식으로 읽지 않게 */
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(list) {
    var rows = [['번호', 'A 글자 수', 'B 글자 수', '길이 비율', '논문 구간', '내 판정', '긴 쪽을 골랐나', '메모', '예시 여부']];
    cleanRecords(list).forEach(function (r, i) {
      var m = measureLengths(r.lenA, r.lenB);
      rows.push([i + 1, r.lenA, r.lenB, m.ratio.toFixed(3), m.bin.q,
        r.verdict === 'tie' ? '무승부' : r.verdict, r.verdict === 'tie' ? '' : (r.verdict === m.longer ? '예' : '아니오'), r.memo, r.sample ? '예시' : '']);
    });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  /* 화면을 처음 보는 사람이 눌러 볼 수 있는 예시 기록 (지어낸 값) */
  function sampleRecords() {
    var raw = [[420, 980, 'B'], [1500, 610, 'A'], [300, 330, 'A'], [760, 2900, 'B'], [1200, 1010, 'tie'], [540, 1310, 'B'],
      [2100, 480, 'A'], [900, 1400, 'A'], [350, 1900, 'B'], [1750, 1600, 'B'], [640, 1500, 'tie'], [820, 2300, 'B']];
    return raw.map(function (r) { return { lenA: r[0], lenB: r[1], verdict: r[2], memo: '', sample: true }; });
  }

  return { PAPER: PAPER, MAX_CHARS: MAX_CHARS, countChars: countChars, binFor: binFor, measure: measure, measureLengths: measureLengths,
    wilson: wilson, cleanRecords: cleanRecords, summarize: summarize, toCSV: toCSV, sampleRecords: sampleRecords };
});
