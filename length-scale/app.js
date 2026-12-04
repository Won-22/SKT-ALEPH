/* 길이 저울 — 화면 부분. 계산은 core.js 가 한다. */
(function () {
  'use strict';
  var L = window.LengthScale, KEY = 'length-scale-records-v1';
  var $ = function (id) { return document.getElementById(id); };
  var ta = $('ta'), tb = $('tb'), result = $('result'), verdict = $('verdict'), vmsg = $('vmsg'), smsg = $('smsg');
  var current = null, records = [], canStore = true;

  var pct = function (x, d) { return (x * 100).toFixed(d == null ? 1 : d) + '%'; };
  var num = function (n) { return Number(n).toLocaleString('ko-KR'); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* 저장: 글자 수와 판정만. 저장소를 못 쓰면 화면이 열려 있는 동안만 기억한다. */
  function load() {
    try { var raw = localStorage.getItem(KEY); records = raw ? L.cleanRecords(JSON.parse(raw)) : []; }
    catch (e) { records = []; try { localStorage.removeItem(KEY); } catch (e2) { canStore = false; } }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(records)); canStore = true; } catch (e) { canStore = false; }
  }

  var EX_A = '리스트는 만든 뒤에도 값을 바꿀 수 있고, 튜플은 바꿀 수 없습니다. 값이 바뀌면 안 되는 묶음에는 튜플을, 넣고 빼는 일이 잦으면 리스트를 쓰면 됩니다.';
  var EX_B = '좋은 질문입니다! 파이썬의 리스트와 튜플은 둘 다 여러 값을 순서대로 담는 자료형이지만 몇 가지 중요한 차이가 있습니다.\n\n1. 변경 가능 여부\n리스트는 만든 뒤에도 값을 추가하거나 지우거나 바꿀 수 있습니다. 튜플은 한 번 만들면 내용을 바꿀 수 없습니다.\n\n2. 문법\n리스트는 대괄호 [1, 2, 3], 튜플은 소괄호 (1, 2, 3)로 씁니다.\n\n3. 쓰임새\n값이 바뀌면 안 되는 좌표나 설정 값 같은 묶음에는 튜플이 어울리고, 항목을 넣고 빼는 일이 잦으면 리스트가 어울립니다. 튜플은 딕셔너리의 키로도 쓸 수 있습니다.\n\n4. 성능\n튜플이 조금 더 가볍고 빠르지만 대부분의 경우 체감하기 어렵습니다.\n\n정리하면, 바꿀 일이 있으면 리스트, 바꾸면 안 되면 튜플을 쓰시면 됩니다. 더 궁금한 점이 있으면 언제든지 물어보세요!';

  var MSG = {
    'empty-both': null,
    'empty-a': '답변 A가 비어 있습니다. 공백만 있는 답변은 잴 수 없습니다.',
    'empty-b': '답변 B가 비어 있습니다. 공백만 있는 답변은 잴 수 없습니다.',
    'equal': '두 답변의 글자 수가 같습니다. 논문도 길이가 같은 대결 98건은 분석에서 뺐으므로, 이 경우는 길이로 기울 여지가 없다고 봅니다.',
    'too-long': '답변이 너무 깁니다. 한 칸에 ' + num(L.MAX_CHARS) + '자까지만 잴 수 있습니다.',
    'invalid': '입력을 읽지 못했습니다. 글자로 된 답변을 다시 넣어 주세요.'
  };

  function chart(active) {
    var W = 640, H = 250, x0 = 46, x1 = 630, y0 = 30, y1 = 196, lo = 0.40, hi = 0.75;
    var y = function (v) { return y1 - (v - lo) / (hi - lo) * (y1 - y0); };
    var step = (x1 - x0) / 5, bw = step * 0.62;
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="길이 비율 구간별 긴 답변 승률. 구간이 올라갈수록 52.0%에서 68.5%까지 높아진다.">';
    [0.4, 0.5, 0.6, 0.7].forEach(function (t) {
      s += '<line class="' + (t === 0.5 ? 'half' : 'ax') + '" x1="' + x0 + '" x2="' + x1 + '" y1="' + y(t) + '" y2="' + y(t) + '"/>';
      s += '<text x="' + (x0 - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + Math.round(t * 100) + '%</text>';
    });
    L.PAPER.bins.forEach(function (b, i) {
      var cx = x0 + step * i + step / 2, on = active && active.q === b.q;
      s += '<rect class="b' + (on ? ' on' : '') + '" x="' + (cx - bw / 2) + '" y="' + y(b.rate) + '" width="' + bw + '" height="' + (y1 - y(b.rate)) + '" rx="4"/>';
      s += '<line class="ci" x1="' + cx + '" x2="' + cx + '" y1="' + y(b.ciHigh) + '" y2="' + y(b.ciLow) + '"/>';
      s += '<text class="v" x="' + cx + '" y="' + (y(b.ciHigh) - 8) + '" text-anchor="middle">' + pct(b.rate) + '</text>';
      var range = i === 0 ? '1.184배 이하' : i === 4 ? '3.288배 초과' : b.lo + '~' + b.hi + '배';
      s += '<text x="' + cx + '" y="' + (y1 + 18) + '" text-anchor="middle">' + range + '</text>';
      s += '<text x="' + cx + '" y="' + (y1 + 36) + '" text-anchor="middle">' + (on ? '▲ 지금 여기' : b.q) + '</text>';
    });
    return s + '</svg>';
  }

  function kpi(label, value, sub) {
    var d = el('div', 'kpi'); d.appendChild(el('span', '', label)); d.appendChild(el('strong', '', value)); if (sub) d.appendChild(el('small', '', sub)); return d;
  }

  function renderResult() {
    var la = L.countChars(ta.value), lb = L.countChars(tb.value);
    $('ca').textContent = num(la) + '자'; $('cb').textContent = num(lb) + '자';
    var m = L.measure(ta.value, tb.value);
    current = m.ok ? m : null;
    verdict.disabled = !m.ok;
    result.textContent = '';
    if (!m.ok) {
      vmsg.className = 'msg';
      vmsg.textContent = '1번에서 길이가 서로 다른 두 답변을 넣으면 판정 단추가 켜집니다.';
      if (MSG[m.code]) result.appendChild(el('p', 'warnbox', MSG[m.code]));
      else { var h = el('p', 'hint'); h.textContent = '두 칸에 답변을 넣으면 여기에 결과가 나옵니다. 처음이라면 위의 “예시 답변 넣기”를 눌러 보세요.'; result.appendChild(h); }
      return;
    }
    var b = m.bin, big = el('div', 'big');
    big.appendChild(kpi('길이 비율 (긴 쪽 ÷ 짧은 쪽)', m.ratio.toFixed(2) + '배', '답변 ' + m.longer + '가 더 깁니다 (' + num(Math.max(m.lenA, m.lenB)) + '자 대 ' + num(Math.min(m.lenA, m.lenB)) + '자)'));
    big.appendChild(kpi('이 구간에서 긴 답변이 이긴 비율', pct(b.rate), '95% 신뢰구간 ' + pct(b.ciLow) + '~' + pct(b.ciHigh) + ' · ' + num(b.n) + '건'));
    big.appendChild(kpi('이 구간의 무승부 비율', pct(b.tieRate), '길이 차이가 클수록 무승부가 줄었습니다'));
    result.appendChild(big);
    var lean = b.rate - 0.5, read = el('p', 'read');
    read.textContent = b.q === 'Q1'
      ? '길이 차이가 작습니다. 논문 자료에서 이 구간은 긴 쪽 승률이 ' + pct(b.rate) + '로 반반에 가까워, 길이 때문에 판정이 기울 여지는 약 ' + (lean * 100).toFixed(0) + '%p입니다.'
      : '이 정도 길이 차이에서 사람들은 긴 답변 ' + m.longer + ' 쪽에 반반보다 약 ' + (lean * 100).toFixed(0) + '%p 더 표를 줬습니다. ' + m.longer + '를 고르려 한다면 길이가 아니라 내용 때문인지 한 번 더 확인하세요.';
    var sm = el('small'); sm.textContent = '관찰 자료의 수치이며, 긴 답변이 실제로 더 좋았을 가능성을 빼지 못합니다.' + (m.beyondPaper ? ' 이 비율은 논문 자료의 최댓값(3,818배)보다 커서 마지막 구간의 수치를 대신 보여 줍니다.' : '');
    read.appendChild(sm); result.appendChild(read);
    var fig = el('figure'); fig.innerHTML = chart(b); /* 숫자와 고정 문구만 들어간다 */
    fig.appendChild(el('figcaption', '', '길이 비율 5개 구간별 긴 답변 승률과 95% 신뢰구간. 점선은 50%. 출처: 10번 논문 표(분석 대상 39,507건).'));
    result.appendChild(fig);
    vmsg.className = 'msg'; vmsg.textContent = '두 답변을 읽고 아래에서 판정을 고르세요.';
  }

  function meter(s) {
    var m = el('div', 'meter'), pos = function (v) { return (v * 100).toFixed(2) + '%'; };
    m.setAttribute('role', 'img');
    m.setAttribute('aria-label', '내가 긴 쪽을 고른 비율 ' + pct(s.ci.rate) + ', 95% 신뢰구간 ' + pct(s.ci.low) + '에서 ' + pct(s.ci.high) + '. 논문은 61.6%.');
    var band = el('i'); band.style.left = pos(s.ci.low); band.style.width = pos(s.ci.high - s.ci.low); m.appendChild(band);
    var half = el('s'); half.style.left = '50%'; m.appendChild(half);
    var paper = el('s'); paper.style.left = pos(L.PAPER.main.rate); m.appendChild(paper);
    var me = el('u'); me.style.left = pos(s.ci.rate); m.appendChild(me);
    var t1 = el('em', 't', '나 ' + pct(s.ci.rate)); t1.style.left = 'clamp(40px,' + pos(s.ci.rate) + ',calc(100% - 40px))'; m.appendChild(t1);
    var t2 = el('em', 'd', '50%'); t2.style.left = '50%'; m.appendChild(t2);
    var t3 = el('em', 'd', '논문 61.6%'); t3.style.left = 'calc(' + pos(L.PAPER.main.rate) + ' + 34px)'; m.appendChild(t3);
    return m;
  }

  function renderRecords() {
    var s = L.summarize(records), box = $('summary');
    box.textContent = '';
    if (!s.total) box.appendChild(el('p', 'hint', '아직 기록이 없습니다. 2번에서 판정을 기록하거나, 아래 “예시 기록 12건 넣어 보기”로 화면을 먼저 살펴보세요.'));
    else {
      var big = el('div', 'big');
      big.appendChild(kpi('기록', num(s.total) + '건', '무승부 ' + s.ties + '건 제외 → ' + s.decided + '건으로 계산'));
      big.appendChild(kpi('내가 긴 쪽을 고른 비율', s.ci ? pct(s.ci.rate) : '–', s.ci ? s.decided + '건 중 ' + s.longPicks + '건 · 95% 신뢰구간 ' + pct(s.ci.low) + '~' + pct(s.ci.high) : '무승부만 있어 계산할 수 없습니다'));
      big.appendChild(kpi('논문의 사람들', pct(L.PAPER.main.rate), '39,507건 중 24,351건 · 61.2~62.1%'));
      box.appendChild(big);
      if (s.ci) {
        box.appendChild(meter(s));
        var read = el('p', 'read');
        read.textContent = s.verdict === 'long' ? '신뢰구간의 아래쪽 끝(' + pct(s.ci.low) + ')이 50%를 넘습니다. 논문의 판정 기준으로 보면 내 판정은 긴 답변 쪽으로 기울어 있습니다.'
          : s.verdict === 'short' ? '신뢰구간의 위쪽 끝(' + pct(s.ci.high) + ')이 50%보다 낮습니다. 내 판정은 오히려 짧은 답변 쪽으로 기울어 있습니다.'
          : '신뢰구간(' + pct(s.ci.low) + '~' + pct(s.ci.high) + ')이 50%를 걸치고 있습니다. 지금 기록으로는 길이 쪽으로 기울었다고 말할 수 없습니다.';
        var sm = el('small');
        sm.textContent = (s.decided < 30 ? '기록이 ' + s.decided + '건이라 구간이 넓습니다. 30건 이상 모으면 더 또렷해집니다. ' : '') +
          (s.paperInside ? '논문의 61.6%는 내 신뢰구간 안에 있습니다.' : '논문의 61.6%는 내 신뢰구간 밖에 있습니다.') +
          (s.samples ? ' 지어낸 예시 기록 ' + s.samples + '건이 섞여 있습니다.' : '');
        read.appendChild(sm); box.appendChild(read);
      }
    }
    var body = document.querySelector('#recs tbody'); body.textContent = '';
    records.forEach(function (r, i) {
      var m = L.measureLengths(r.lenA, r.lenB), tr = el('tr');
      [i + 1, num(r.lenA), num(r.lenB), m.ratio.toFixed(2) + '배', m.bin.q, r.verdict === 'tie' ? '무승부' : r.verdict,
        r.verdict === 'tie' ? '–' : (r.verdict === m.longer ? '예' : '아니오')].forEach(function (v) { tr.appendChild(el('td', '', String(v))); });
      var memo = el('td', 'm', r.memo); if (r.sample) memo.appendChild(el('span', 'tag', '예시')); tr.appendChild(memo);
      var td = el('td'), del = el('button', 'ghost', '지우기'); del.type = 'button';
      del.setAttribute('aria-label', (i + 1) + '번 기록 지우기');
      del.addEventListener('click', function () { records.splice(i, 1); save(); renderRecords(); note(smsg, (i + 1) + '번 기록을 지웠습니다.'); });
      td.appendChild(del); tr.appendChild(td); body.appendChild(tr);
    });
    if (!records.length) { var tr = el('tr'), td = el('td', '', '기록이 없습니다.'); td.colSpan = 9; tr.appendChild(td); body.appendChild(tr); }
  }

  function note(node, text, ok) { node.className = 'msg' + (ok ? ' ok' : ''); node.textContent = text + (canStore ? '' : ' (이 브라우저는 저장을 막아 두어, 창을 닫으면 기록이 사라집니다.)'); }

  var timer;
  function onInput() { clearTimeout(timer); timer = setTimeout(renderResult, 120); }
  ta.addEventListener('input', onInput); tb.addEventListener('input', onInput);

  $('ex').addEventListener('click', function () { ta.value = EX_A; tb.value = EX_B; renderResult(); });
  $('clear').addEventListener('click', function () { ta.value = ''; tb.value = ''; renderResult(); ta.focus(); });

  verdict.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.pick') : null;
    if (!btn) return;
    renderResult(); /* 방금 고친 글까지 반영 */
    if (!current) return;
    if (records.length >= 500) { note(vmsg, '기록은 500건까지 담을 수 있습니다. 3번에서 내려받은 뒤 지워 주세요.'); return; }
    var v = btn.getAttribute('data-v');
    records.push(L.cleanRecords([{ lenA: current.lenA, lenB: current.lenB, verdict: v, memo: $('memo').value }])[0]);
    save(); $('memo').value = ''; renderRecords();
    note(vmsg, records.length + '번째 기록으로 남겼습니다 (' + (v === 'tie' ? '무승부' : v + '가 더 낫다') + '). 아래 3번에서 결과를 확인하세요.', true);
  });

  $('sample').addEventListener('click', function () {
    records = L.cleanRecords(records.filter(function (r) { return !r.sample; }).concat(L.sampleRecords()));
    save(); renderRecords(); note(smsg, '지어낸 예시 기록 12건을 넣었습니다. “기록 모두 지우기”로 없앨 수 있습니다.', true);
  });
  $('wipe').addEventListener('click', function () {
    if (!records.length) { note(smsg, '지울 기록이 없습니다.'); return; }
    if (!window.confirm('기록 ' + records.length + '건을 모두 지울까요? 되돌릴 수 없습니다.')) return;
    records = []; save(); renderRecords(); note(smsg, '기록을 모두 지웠습니다.', true);
  });
  $('csv').addEventListener('click', function () {
    if (!records.length) { note(smsg, '내려받을 기록이 없습니다. 먼저 판정을 기록하세요.'); return; }
    try {
      var url = URL.createObjectURL(new Blob(['﻿' + L.toCSV(records)], { type: 'text/csv;charset=utf-8' }));
      var a = el('a'); a.href = url; a.download = '길이저울_기록.csv'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      note(smsg, '기록 ' + records.length + '건을 길이저울_기록.csv 로 내려받았습니다.', true);
    } catch (e) { note(smsg, '이 브라우저에서는 내려받기를 할 수 없습니다. 표를 직접 복사해 주세요.'); }
  });
  $('theme').addEventListener('click', function () {
    var root = document.documentElement, cur = root.getAttribute('data-theme') || (window.matchMedia && matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark'; root.setAttribute('data-theme', next);
    try { localStorage.setItem('length-scale-theme', next); } catch (e) {}
  });
  /* 다른 탭에서 기록이 바뀌면 따라간다 */
  window.addEventListener('storage', function (e) { if (e.key === KEY) { load(); renderRecords(); } });

  load(); renderResult(); renderRecords();
})();
