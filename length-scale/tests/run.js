/* 계산 부분 검사. 실행: node tests/run.js  (없어도 앱은 동작한다) */
const L = require('../core.js');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('실패: ' + name)); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// 1) Wilson 구간이 논문의 값과 같은가 (주 지표와 5개 구간)
const m = L.wilson(L.PAPER.main.longWins, L.PAPER.main.n);
ok('주 지표 승률', near(m.rate, L.PAPER.main.rate));
ok('주 지표 신뢰구간', near(m.low, L.PAPER.main.ciLow) && near(m.high, L.PAPER.main.ciHigh));
L.PAPER.bins.forEach((b) => {
  const w = L.wilson(b.longWins, b.n);
  ok(b.q + ' 승률·신뢰구간', near(w.rate, b.rate) && near(w.low, b.ciLow) && near(w.high, b.ciHigh));
});
ok('구간 건수 합 = 분석 대상', L.PAPER.bins.reduce((s, b) => s + b.n, 0) === L.PAPER.main.n);
ok('구간 승리 합 = 긴 쪽 승리', L.PAPER.bins.reduce((s, b) => s + b.longWins, 0) === L.PAPER.main.longWins);

// 2) 구간 나누기: (lo, hi]
ok('1.184 는 Q1', L.binFor(1.184).q === 'Q1');
ok('1.185 는 Q2', L.binFor(1.185).q === 'Q2');
ok('3.288 은 Q4', L.binFor(3.288).q === 'Q4');
ok('3.289 는 Q5', L.binFor(3.289).q === 'Q5');
ok('9999 도 Q5', L.binFor(9999).q === 'Q5');
ok('1 은 구간 없음', L.binFor(1) === null);

// 3) 글자 수: Python len 과 같게
ok('한글', L.countChars('가나다') === 3);
ok('공백·줄바꿈 포함', L.countChars('a b\nc') === 5);
ok('이모지는 1자', L.countChars('😀a') === 2);
ok('문자열이 아니면 0', L.countChars(null) === 0);

// 4) 잘못된 입력에도 멈추지 않는다
ok('둘 다 빔', L.measure('', '').code === 'empty-both');
ok('A 빔', L.measure('  \n ', '답').code === 'empty-a');
ok('B 빔', L.measure('답', '').code === 'empty-b');
ok('길이 같음', L.measure('가나', '다라').code === 'equal');
ok('문자열 아님', L.measure(undefined, 12).code === 'empty-both');
ok('너무 긺', L.measureLengths(L.MAX_CHARS + 1, 5).code === 'too-long');
ok('음수', L.measureLengths(-1, 5).code === 'invalid');
ok('NaN', L.measureLengths(NaN, 5).code === 'invalid');
const r = L.measure('가'.repeat(100), '나'.repeat(250));
ok('B가 2.5배', r.ok && r.longer === 'B' && near(r.ratio, 2.5) && r.bin.q === 'Q4');

// 5) 기록 요약
ok('빈 기록', L.summarize([]).verdict === 'none');
ok('깨진 기록은 버린다', L.summarize([null, 3, { lenA: 5 }, { lenA: 5, lenB: 5, verdict: 'A' }, { lenA: 1, lenB: 2, verdict: 'x' }]).total === 0);
ok('배열이 아니어도 된다', L.summarize('엉뚱한 값').total === 0);
const s = L.summarize(L.sampleRecords());
ok('예시 12건', s.total === 12 && s.samples === 12 && s.ties === 2 && s.decided === 10);
ok('예시에서 긴 쪽 7건', s.longPicks === 7 && s.verdict === 'unclear');
const many = Array.from({ length: 40 }, () => ({ lenA: 100, lenB: 300, verdict: 'B' }));
ok('모두 긴 쪽이면 long', L.summarize(many).verdict === 'long');
ok('모두 짧은 쪽이면 short', L.summarize(many.map((x) => ({ ...x, verdict: 'A' }))).verdict === 'short');

// 6) CSV
const csv = L.toCSV([{ lenA: 10, lenB: 30, verdict: 'B', memo: '=SUM(A1), "따옴표"' }]);
ok('CSV 수식 막기·따옴표', csv.includes("\"'=SUM(A1), \"\"따옴표\"\"\""));
ok('CSV 머리글', csv.startsWith('번호,'));

console.log(`통과 ${pass}건, 실패 ${fail}건`);
process.exit(fail ? 1 : 0);
