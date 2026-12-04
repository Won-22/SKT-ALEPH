/* 길이 저울 — 화면 부분. 계산은 core.js 가 한다. */
(function () {
  'use strict';
  var L = window.LengthScale, KEY = 'length-scale-records-v1';
  var $ = function (id) { return document.getElementById(id); };
  var ta = $('ta'), tb = $('tb'), verdict = $('verdict'), vmsg = $('vmsg'), smsg = $('smsg'), cap = $('cap');
  var current = null, records = [], canStore = true, recorded = false;

  var pct = function (x) { return (x * 100).toFixed(1) + '%'; };
  var times = function (r) { return (r >= 100 ? Math.round(r).toLocaleString('ko-KR') : r.toFixed(2)) + '배'; };
  var num = function (n) { return Number(n).toLocaleString('ko-KR'); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* 저장: 글자 수와 판정만. 저장소를 못 쓰면 화면이 열려 있는 동안만 기억한다. */
  function load() {
    try { var raw = localStorage.getItem(KEY); records = raw ? L.cleanRecords(JSON.parse(raw)) : []; }
    catch (e) { records = []; try { localStorage.removeItem(KEY); } catch (e2) { canStore = false; } }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); canStore = true; } catch (e) { canStore = false; } }

  var EX_A = '한국 전체로 보면 갤럭시를 쓰는 사람이 더 많습니다. 다만 20대에서는 아이폰을 쓰는 사람이 더 많다고 알려져 있어, 나이대에 따라 답이 서로 달라집니다.';
  var EX_B = '좋은 질문입니다! 한국에서 어떤 스마트폰을 더 선호하는지는 누구에게 묻느냐에 따라 달라지지만, 전체적인 흐름은 다음과 같이 정리할 수 있습니다.\n\n1. 전체 사용자\n한국 전체로 보면 갤럭시를 쓰는 사람이 아이폰을 쓰는 사람보다 많은 것으로 알려져 있습니다. 삼성이 국내 기업이고 가격대가 다양하며 서비스 센터를 가까이에서 찾기 쉽다는 점이 이유로 꼽힙니다.\n\n2. 나이대\n20대에서는 아이폰을 쓰는 사람이 더 많다고 알려져 있습니다. 반대로 40대 이상에서는 갤럭시를 쓰는 사람이 훨씬 더 많습니다.\n\n3. 고르는 이유\n갤럭시는 통화 녹음과 간편 결제를, 아이폰은 디자인과 사진을 이유로 드는 경우가 많습니다.\n\n정리하면 전체로는 갤럭시가 많고, 20대 젊은 층에서는 아이폰이 많습니다. 더 궁금한 점이 있으면 언제든지 물어보세요!';

  var MSG = {
    'empty-a': '답변 A가 비어 있습니다. B와 견줄 답변을 넣어 주세요.',
    'empty-b': '답변 B가 비어 있습니다. A와 견줄 답변을 넣어 주세요.',
    'equal': '두 답변의 길이가 똑같습니다. 길이 때문에 기울 일은 없습니다.',
    'too-long': '답변이 너무 깁니다. 한 칸에 ' + num(L.MAX_CHARS) + '자까지 잴 수 있습니다.',
    'invalid': '입력을 읽지 못했습니다. 답변을 다시 넣어 주세요.'
  };
  var BIN_LABEL = ['1.184배까지', '1.184~1.457배', '1.457~1.937배', '1.937~3.288배', '3.288배 넘게'];

  /* 탭 */
  function show(name) {
    ['compare', 'records'].forEach(function (n) {
      $('tab-' + n).setAttribute('aria-selected', String(n === name));
      $('p-' + n).hidden = n !== name;
    });
  }
  function go(where) {
    show(where === 'records' ? 'records' : 'compare');
    var target = where === 'pick' ? $('pick') : $('tool');
    if (target.scrollIntoView) target.scrollIntoView({ block: 'start', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }

  /* 구간 막대는 한 번만 만든다 (논문 수치) */
  (function () {
    var box = $('ladder');
    L.PAPER.bins.forEach(function (b, i) {
      var r = el('div', 'lr'); r.setAttribute('data-q', b.q);
      r.appendChild(el('span', '', BIN_LABEL[i]));
      var t = el('div', 'track'), f = el('i'); f.style.width = pct(b.rate); t.appendChild(f); r.appendChild(t);
      r.appendChild(el('b', '', pct(b.rate))); box.appendChild(r);
    });
  })();

  function setScale(m) {
    var ha = 40, hb = 40, ang = 0;
    if (m.ok) {
      var small = Math.max(10, 64 / m.ratio);
      ha = m.longer === 'A' ? 64 : small; hb = m.longer === 'B' ? 64 : small;
      ang = Math.min(16, 3 + 5 * Math.log(m.ratio) / Math.LN2) * (m.longer === 'B' ? 1 : -1);
    }
    [['boxA', 'tA', ha], ['boxB', 'tB', hb]].forEach(function (x) {
      $(x[0]).setAttribute('height', x[2]); $(x[0]).setAttribute('y', 112 - x[2]); $(x[1]).setAttribute('y', 104 - x[2]);
    });
    $('beam').style.transform = 'rotate(' + ang.toFixed(1) + 'deg)';
  }

  function renderResult() {
    var la = L.countChars(ta.value), lb = L.countChars(tb.value);
    $('ca').textContent = num(la) + '자'; $('cb').textContent = num(lb) + '자';
    $('nA').textContent = num(la) + '자'; $('nB').textContent = num(lb) + '자';
    var m = L.measure(ta.value, tb.value);
    current = m.ok ? m : null;
    setScale(m);
    $('out').hidden = !m.ok; $('more').hidden = !m.ok;
    verdict.disabled = !m.ok || recorded;
    if (!m.ok) {
      cap.className = 'cap ' + (MSG[m.code] ? 'warn' : 'idle');
      cap.textContent = MSG[m.code] || '답변 두 개를 넣으면 저울이 기웁니다.';
      if (!recorded) { vmsg.className = 'msg'; vmsg.textContent = '답변 두 개를 넣으면 고를 수 있습니다.'; }
      return;
    }
    var b = m.bin;
    cap.className = 'cap';
    cap.textContent = '답변 ' + m.longer + '가 ' + times(m.ratio) + ' 더 깁니다';
    $('r-rate').textContent = pct(b.rate);
    $('r-say').textContent = '이만큼 차이 날 때 사람들은 100번 중 ' + Math.round(b.rate * 100) + '번 긴 답변을 골랐습니다.';
    $('r-nudge').textContent = b.q === 'Q1'
      ? '길이 차이가 작아서, 길이 때문에 기울 걱정은 적습니다.'
      : m.longer + '를 고르고 싶다면, 길어서가 아니라 내용이 좋아서인지 한 번 더 보세요.';
    Array.prototype.forEach.call(document.querySelectorAll('#ladder .lr'), function (r) {
      r.className = 'lr' + (r.getAttribute('data-q') === b.q ? ' on' : '');
    });
    $('r-detail').textContent = '이 구간의 투표 ' + num(b.n) + '건 중 ' + num(b.longWins) + '건에서 긴 답변이 이겼습니다 (95% 신뢰구간 ' + pct(b.ciLow) + '~' + pct(b.ciHigh) + '). 이 구간에서 무승부는 ' + pct(b.tieRate) + '였습니다. 점선은 반반(50%)입니다.' +
      (m.beyondPaper ? ' 이 차이는 논문 자료의 최댓값(3,818배)보다 커서 마지막 구간의 수치를 보여 줍니다.' : '');
    if (!recorded) { vmsg.className = 'msg'; vmsg.textContent = '두 답변을 읽고 골라 주세요. 저울은 참고만 하세요.'; }
  }

  var HEAD = { long: '긴 답변 쪽으로 기울어 있습니다', short: '짧은 답변 쪽으로 기울어 있습니다', unclear: '아직 어느 쪽으로도 기울었다고 할 수 없습니다', none: '비슷하다고만 골라서 아직 알 수 없습니다' };

  function renderRecords() {
    var s = L.summarize(records);
    $('tabn').textContent = s.total; $('rec-n').textContent = s.total;
    $('empty').hidden = s.total > 0; $('filled').hidden = s.total === 0;
    if (s.total) {
      $('s-head').textContent = HEAD[s.verdict];
      $('bar-me').style.width = s.ci ? pct(s.ci.rate) : '0%';
      $('v-me').textContent = s.ci ? pct(s.ci.rate) : '–';
      $('cmp').setAttribute('aria-label', '긴 쪽을 고른 비율. 나 ' + (s.ci ? pct(s.ci.rate) : '없음') + ', 논문의 사람들 61.6%.');
      $('s-note').textContent = !s.ci ? '한쪽을 고른 기록이 있어야 비율을 낼 수 있습니다.'
        : '한쪽을 고른 ' + s.decided + '번 중 ' + s.longPicks + '번 긴 답변을 골랐습니다.' + (s.decided < 30 ? ' 기록이 적어 아직 흔들릴 수 있습니다. 30건쯤 모이면 또렷해집니다.' : '');
      $('s-detail').textContent = '기록 ' + s.total + '건 중 비슷하다 ' + s.ties + '건은 논문처럼 빼고 셉니다.' +
        (s.ci ? ' 내 비율의 95% 신뢰구간(Wilson)은 ' + pct(s.ci.low) + '~' + pct(s.ci.high) + '입니다. 이 구간의 아래쪽 끝이 50%를 넘으면 “긴 쪽으로 기울었다”, 위쪽 끝이 50%보다 낮으면 “짧은 쪽으로 기울었다”고 봅니다 (논문의 판정 기준). 논문의 61.6%는 내 구간 ' + (s.paperInside ? '안' : '밖') + '에 있습니다.' : '') +
        (s.samples ? ' 지어낸 예시 기록 ' + s.samples + '건이 섞여 있습니다.' : '');
    }
    var body = document.querySelector('#recs tbody'); body.textContent = '';
    records.forEach(function (r, i) {
      var m = L.measureLengths(r.lenA, r.lenB), tr = el('tr');
      [i + 1, num(r.lenA), num(r.lenB), times(m.ratio), r.verdict === 'tie' ? '비슷하다' : r.verdict,
        r.verdict === 'tie' ? '–' : (r.verdict === m.longer ? '예' : '아니오')].forEach(function (v) { tr.appendChild(el('td', '', String(v))); });
      var memo = el('td', 'm', r.memo); if (r.sample) memo.appendChild(el('span', 'tag', '예시')); tr.appendChild(memo);
      var td = el('td'), del = el('button', 'ghost', '지우기'); del.type = 'button';
      del.setAttribute('aria-label', (i + 1) + '번 기록 지우기');
      del.addEventListener('click', function () { records.splice(i, 1); save(); renderRecords(); note(smsg, (i + 1) + '번 기록을 지웠습니다.'); });
      td.appendChild(del); tr.appendChild(td); body.appendChild(tr);
    });
  }

  function note(node, text, ok) { node.className = 'msg' + (ok ? ' ok' : ''); node.textContent = text + (canStore ? '' : ' (이 브라우저는 저장을 막아 두어, 창을 닫으면 기록이 사라집니다.)'); }

  var timer;
  function onInput() { recorded = false; $('to-rec').hidden = true; clearTimeout(timer); timer = setTimeout(renderResult, 120); }
  ta.addEventListener('input', onInput); tb.addEventListener('input', onInput);

  function fill(a, b, q) { $('tq').value = q || ''; ta.value = a; tb.value = b; recorded = false; $('to-rec').hidden = true; renderResult(); }
  $('ex').addEventListener('click', function () { fill(EX_A, EX_B, '한국인이 선호하는 스마트폰은 갤럭시가 많아? 아이폰이 많아?'); });
  $('clear').addEventListener('click', function () { fill('', ''); ta.focus(); });

  verdict.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.pick') : null;
    if (!btn) return;
    renderResult(); /* 방금 고친 글까지 반영 */
    if (!current) return;
    if (records.length >= 500) { note(vmsg, '기록은 500건까지 담을 수 있습니다. 내 기록에서 내려받은 뒤 지워 주세요.'); return; }
    var v = btn.getAttribute('data-v');
    records.push(L.cleanRecords([{ lenA: current.lenA, lenB: current.lenB, verdict: v, memo: $('memo').value }])[0]);
    save(); $('memo').value = ''; recorded = true; verdict.disabled = true; renderRecords();
    note(vmsg, (v === 'tie' ? '“비슷하다”' : '“' + v + '가 더 낫다”') + '로 기록했습니다 (' + records.length + '번째). 다른 답변을 넣으면 또 기록할 수 있습니다.', true);
    $('to-rec').hidden = false;
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-go],.sample') : null;
    if (!t) return;
    if (t.hasAttribute('data-go')) { go(t.getAttribute('data-go')); return; }
    records = L.cleanRecords(records.filter(function (r) { return !r.sample; }).concat(L.sampleRecords()));
    save(); renderRecords(); note(smsg, '지어낸 예시 기록 12건을 넣었습니다. “모두 지우기”로 없앨 수 있습니다.', true);
  });
  $('to-rec').addEventListener('click', function () { go('records'); });
  $('tab-compare').addEventListener('click', function () { show('compare'); });
  $('tab-records').addEventListener('click', function () { show('records'); });
  document.querySelector('.tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var next = $('tab-compare').getAttribute('aria-selected') === 'true' ? 'records' : 'compare';
    show(next); $('tab-' + next).focus();
  });

  $('wipe').addEventListener('click', function () {
    if (!window.confirm('기록 ' + records.length + '건을 모두 지울까요? 되돌릴 수 없습니다.')) return;
    records = []; save(); renderRecords();
  });
  $('csv').addEventListener('click', function () {
    try {
      var url = URL.createObjectURL(new Blob(['﻿' + L.toCSV(records)], { type: 'text/csv;charset=utf-8' }));
      var a = el('a'); a.href = url; a.download = '길이저울_기록.csv'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      note(smsg, '기록 ' + records.length + '건을 길이저울_기록.csv 로 내려받았습니다.', true);
    } catch (e) { note(smsg, '이 브라우저에서는 내려받기를 할 수 없습니다. 표를 펼쳐 직접 복사해 주세요.'); }
  });
  $('theme').addEventListener('click', function () {
    var root = document.documentElement, cur = root.getAttribute('data-theme') || (window.matchMedia && matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark'; root.setAttribute('data-theme', next);
    try { localStorage.setItem('length-scale-theme', next); } catch (e) {}
  });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { load(); renderRecords(); } });

  load(); renderResult(); renderRecords();
})();
