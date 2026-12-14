// 年末調整アプリ 管理画面のデモ（事務所の管理者・職員／会社の経理）
// 見本のデータだけで動く、クリックして回れる静的な画面。サーバーへは何も送らない
// 状態はメモリと localStorage（KEY）にだけ置く。「デモを最初の状態に戻す」で見本を作り直す
// 画面の切り替えは URL の #（#/kaisha、#/kaisha/1023、#/shinkoku/1023/0007、#/kiroku、#/keiri …）
// 控除額のめやすは calc.js（window.Nencho）で計算する。calc.js は読むだけで書き換えない
(function () {
  'use strict';
  var N = window.Nencho;
  var KEY = 'nencho-kanri-demo-v1';
  var TODAY = '2026-12-10';   // 見本のデータの「今日」。締切・遅れの判定はこの日で行う
  var PAGE = 50;              // 会社の一覧の1ページの社数
  var KEIRI_CID = '1023';     // 会社の経理の立場で見る会社
  var KANRI_ID = 's1';        // 事務所の管理者の立場で使う人
  var SHOKUIN_ID = 's2';      // 事務所の職員の立場で使う人
  var app = document.getElementById('app');

  // ---- 状態・注意の印 ----
  var ST_ORDER = ['mihaifu', 'haifu', 'nyuryoku', 'teishutsu', 'shainmodoshi', 'keirizumi', 'keirimodoshi', 'kakutei', 'shutsuryoku', 'taishogai'];
  var ST = {
    mihaifu: '未配布', haifu: '配布済み', nyuryoku: '入力中', teishutsu: '提出済み', shainmodoshi: '社員へ差し戻し',
    keirizumi: '経理確認済み', keirimodoshi: '経理へ差し戻し', kakutei: '確定', shutsuryoku: '出力済み', taishogai: '対象外'
  };
  var SUBMITTED = ['teishutsu', 'keirizumi', 'keirimodoshi', 'kakutei', 'shutsuryoku'];        // 提出済みの割合に数える状態
  var HAS_DATA = ['teishutsu', 'shainmodoshi', 'keirizumi', 'keirimodoshi', 'kakutei', 'shutsuryoku']; // 申告の中身がある状態
  var FLAG = { chokusetsu: '所得をじかに入力', sakai: '控除の境目に近い', kazoku: '去年と家族が変わった', jimusho: '事務所が直した' };
  var FLAG_HELP = {
    chokusetsu: '給与以外の所得を、計算せずに金額でじかに入れています。根拠を確かめてください。',
    sakai: '控除の金額が変わる境目の近くです。見積もりが少しずれると、控除が変わります。',
    kazoku: '去年の申告と家族の顔ぶれが違います。下の「去年との違い」を見てください。',
    jimusho: '事務所が代わりに直した版があります。下の「版の履歴」を見てください。'
  };
  // 差し戻しで選ぶ項目
  var ITEMS = ['本人の情報', '住所', '配偶者', '配偶者の所得', '家族', '給与の収入', '給与以外の所得', '生命保険料', '地震保険料', '社会保険料', '小規模企業共済等掛金', 'その他'];
  // 「代わりに直す」で選べる項目
  var NAOSU = [
    { k: 'kyuyo', l: '給与の収入の見積もり', money: true },
    { k: 'sonota', l: '給与以外の所得', money: true },
    { k: 'haiShotoku', l: '配偶者の所得の見積もり', money: true, needHai: true },
    { k: 'A', l: '一般の生命保険料（新）', money: true },
    { k: 'C', l: '介護医療保険料', money: true },
    { k: 'D', l: '個人年金保険料（新）', money: true },
    { k: 'jishin', l: '地震保険料', money: true },
    { k: 'addr', l: '住所', money: false }
  ];
  // 状態に合わない操作の「なぜ押せないか」
  var WHY_OFFICE = {
    mihaifu: 'まだ提出されていません（招待もまだです）', haifu: 'まだ提出されていません', nyuryoku: '社員が入力している途中です',
    teishutsu: '経理の確認がまだです', shainmodoshi: '社員へ差し戻し中です。社員が直して出し直すのを待っています',
    keirimodoshi: '経理へ差し戻し中です。経理から戻るのを待っています',
    kakutei: 'もう確定しています。直すときは、管理者が確定を取り消します', shutsuryoku: 'もう確定してPDFにしています。直すときは、管理者が確定を取り消します',
    taishogai: '年末調整の対象外の人です'
  };
  var WHY_KEIRI = {
    mihaifu: 'まだ招待していません（「招待」の画面から出します）', haifu: 'まだ提出されていません', nyuryoku: '社員が入力している途中です',
    shainmodoshi: '社員へ差し戻し中です。社員が直して出し直すのを待っています', keirizumi: '事務所へ送ってあります。事務所の確認を待っています',
    kakutei: '事務所が確定しました', shutsuryoku: '事務所が確定して、PDFにしました', taishogai: '年末調整の対象外の人です'
  };

  // ---- 小さな道具 ----
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function yen(n) { return (Number(n) || 0).toLocaleString('ja-JP') + '円'; }
  function pad(n, k) { n = String(n); while (n.length < k) n = '0' + n; return n; }
  function ymd(y, m, d) { return y + '-' + pad(m, 2) + '-' + pad(d, 2); }
  function dayNum(s) { var p = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000; }
  function addDays(s, n) { var t = new Date((dayNum(s) + n) * 86400000); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
  function fDay(s) { return s ? String(s).slice(0, 10).replace(/-/g, '/') : '－'; }
  function fAt(s) { return s ? String(s).replace(/-/g, '/') : '－'; }
  function nowAt() { var d = new Date(); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()) + ' ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function half(s) { return String(s || '').replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }); }
  function toNum(v) { var s = half(v).replace(/[,，円\s　]/g, ''); return /^\d+$/.test(s) ? Number(s) : null; }
  function box(h, warn) { return '<div class="res' + (warn ? ' res-warn' : '') + '">' + h + '</div>'; }
  function chip(st) { return '<span class="st st-' + st + '">' + esc(ST[st]) + '</span>'; }
  function flags(e) { return e.flags.length ? e.flags.map(function (f) { return '<span class="fl">' + esc(FLAG[f]) + '</span>'; }).join('') : ''; }
  function mnText(e) { return e.d && e.mn4 ? '＊＊＊＊ ＊＊＊＊ ' + e.mn4 : 'まだ入っていません'; }

  // 見本のデータを毎回同じに作るための、種から決まる乱数
  function rngOf(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function between(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function wpick(r, w) { var t = 0, i; for (i = 0; i < w.length; i++) t += w[i][1]; var x = r() * t; for (i = 0; i < w.length; i++) { x -= w[i][1]; if (x < 0) return w[i][0]; } return w[w.length - 1][0]; }
  function randAt(r, from, to) {
    var span = Math.max(0, dayNum(to) - dayNum(from));
    return addDays(from, between(r, 0, span)) + ' ' + pad(between(r, 8, 21), 2) + ':' + pad(between(r, 0, 59), 2);
  }
  function laterAt(r, t0) {
    var lim = addDays(TODAY, -1), d = addDays(t0.slice(0, 10), between(r, 0, 4));
    if (d > lim) d = lim;
    var t = d + ' ' + pad(between(r, 8, 21), 2) + ':' + pad(between(r, 0, 59), 2);
    return t > t0 ? t : t0;
  }

  // ======================================================================
  // 見本のデータ（全部架空。会社名・人名は見本と分かる名前にする）
  // ======================================================================
  var FAM = ['見本', '仮名', '試験', '例示'];
  var MEN = ['一郎', '二郎', '三郎', '四郎', '五郎', '六郎', '七郎', '八郎', '九郎', '十郎'];
  var WOMEN = ['一子', '二子', '三子', '四子', '五子', '六子', '七子', '八子', '九子', '十子'];
  var KIDS = ['ひかり', 'そら', 'みらい', 'あおい', 'はると', 'ゆい', 'れん', 'めい'];
  var TOWNS = ['東町', '西町', '南町', '北町', '中町', '本町'];
  var MODOSHI_SHAIN = [
    ['地震保険料', '地震保険料の証明書の写真が付いていません。付けて出し直してください。'],
    ['家族', '子の生年月日が、会社の台帳と違います。確かめてください。'],
    ['生命保険料', '新と旧の区分が、証明書と逆になっています。']
  ];
  var MODOSHI_KEIRI = [
    ['生命保険料', '一般の生命保険料が、証明書の金額と合っていません。証明書を確かめてください。'],
    ['配偶者の所得', '配偶者の所得の見積もりの根拠が分かりません。本人に確かめてください。'],
    ['住所', '番地が去年と違います。引っ越したのか確かめてください。']
  ];
  var DETAIL = ['1023', '1007', '1045', '1088', '1102', '1156', '1189', '1230', '1264', '1311'];   // 中身まで作る会社
  var DETAIL_STAFF = { '1023': 's2', '1007': 's3', '1045': 's2', '1088': 's2', '1102': 's4', '1156': 's2', '1189': 's5', '1230': 's6', '1264': 's1', '1311': 's3' };
  function baseStaff() {
    return [
      { id: 's1', name: '事務 一郎', role: '管理者', mn: true, mfa: '設定済み' },
      { id: 's2', name: '事務 二郎', role: '職員', mn: false, mfa: '設定済み' },
      { id: 's3', name: '事務 三子', role: '職員', mn: true, mfa: '設定済み' },
      { id: 's4', name: '事務 四郎', role: '職員', mn: false, mfa: 'まだ' },
      { id: 's5', name: '事務 五子', role: '職員', mn: true, mfa: '設定済み' },
      { id: 's6', name: '事務 六郎', role: '職員', mn: false, mfa: '設定済み' }
    ];
  }
  // 会社の経理の担当者が使う、作り込む会社1023の社員（どの状態も1人以上いるように並べる）
  var SPEC1023 = [
    ['0001', '見本 一郎', 'kakutei', [], '2026-11-20 21:14'],
    ['0002', '見本 二子', 'kakutei', []],
    ['0003', '仮名 三郎', 'shutsuryoku', [], '2026-11-21 08:40'],
    ['0004', '仮名 四子', 'shutsuryoku', [], '2026-11-22 19:05'],
    ['0005', '試験 五郎', 'kakutei', ['jimusho'], '2026-11-25 12:30'],
    ['0006', '試験 六子', 'keirizumi', ['sakai']],
    ['0007', '例示 七郎', 'keirizumi', ['chokusetsu']],
    ['0008', '例示 八子', 'keirizumi', ['kazoku']],
    ['0009', '見本 九郎', 'keirizumi', []],
    ['0010', '見本 十子', 'keirimodoshi', []],
    ['0011', '仮名 一郎', 'teishutsu', []],
    ['0012', '仮名 二子', 'teishutsu', ['kazoku'], '2026-11-28 20:10'],
    ['0013', '試験 三郎', 'shainmodoshi', []],
    ['0014', '試験 四子', 'nyuryoku', []],
    ['0015', '例示 五郎', 'nyuryoku', []],
    ['0016', '例示 六子', 'haifu', []],
    ['0017', '見本 七郎', 'haifu', []],
    ['0018', '見本 八子', 'mihaifu', []],
    ['0019', '仮名 九郎', 'mihaifu', []],
    ['0020', '仮名 十子', 'taishogai', []],
    ['0021', '試験 一郎', 'kakutei', ['sakai']],
    ['0022', '試験 二子', 'keirizumi', []],
    ['0023', '例示 三郎', 'teishutsu', ['chokusetsu'], '2026-12-09 17:45'],
    ['0024', '例示 四子', 'kakutei', []]
  ];
  var BIRTH1023 = { '0006': '1987-05-21', '0008': '1990-08-03', '0012': '1993-02-11', '0021': '1979-10-02' };

  function isWoman(name) { return /子$/.test(name); }

  // 申告の中身（本人・配偶者・家族・所得・保険料）
  function makeData(r, birth, fam, fem) {
    var by = Number(birth.slice(0, 4)), age = N.nenrei(birth);
    var d = {
      addr: '見本県見本市' + pick(r, TOWNS) + between(r, 1, 9) + '-' + between(r, 1, 30) + '-' + between(r, 1, 20),
      kyuyo: between(r, 26, 96) * 100000, sonota: 0, sonotaMemo: '', shogai: 'なし', hai: null, kazoku: [],
      ho: {
        A: pick(r, [0, 36000, 60000, 84000, 120000]), B: pick(r, [0, 0, 0, 48000]), C: pick(r, [0, 24000, 36000, 60000]),
        D: pick(r, [0, 0, 72000, 120000]), E: 0, jishin: pick(r, [0, 0, 15000, 28000, 42000]), kyuChoki: 0,
        shakai: pick(r, [0, 0, 0, 0, 180000]), kyosai: pick(r, [0, 0, 0, 144000, 276000])
      }
    };
    if (age >= 27 && r() < 0.6) {
      r();  // 乱数の並びを変えないための空読み
      d.hai = { name: fam + ' ' + pick(r, fem ? MEN : WOMEN), birth: ymd(by + between(r, -3, 3), between(r, 1, 12), between(r, 1, 28)), shotoku: pick(r, [0, 0, 0, 250000, 480000, 620000, 880000, 1150000, 1500000]) };
    }
    if (age >= 28 && (d.hai || r() < 0.15)) {
      var n = between(r, 0, age >= 35 ? 3 : 1), names = KIDS.slice();
      for (var i = 0; i < n; i++) {
        var ky = between(r, Math.max(by + 24, 2004), 2025), ka = N.nenrei(ymd(ky, 6, 1));
        var nm = names.splice(Math.floor(r() * names.length), 1)[0];
        d.kazoku.push({ name: fam + ' ' + nm, zoku: '子', birth: ymd(ky, between(r, 1, 12), between(r, 1, 28)), shotoku: ka >= 19 && ka <= 22 && r() < 0.3 ? 750000 : 0, dokyo: true });
      }
    }
    if (age >= 45 && r() < 0.15) d.kazoku.push({ name: fam + ' ' + pick(r, WOMEN), zoku: '母', birth: ymd(between(r, 1940, 1956), between(r, 1, 12), between(r, 1, 28)), shotoku: pick(r, [0, 300000, 450000]), dokyo: r() < 0.7 });
    return d;
  }
  // 去年（令和7年分）の申告。今年の中身から少しずらして作る
  function makePrev(r, d) {
    var p = clone(d);
    p.kyuyo = Math.round(d.kyuyo * (0.93 + r() * 0.08) / 10000) * 10000;
    if (r() < 0.25) p.ho.A = pick(r, [0, 36000, 60000, 84000]);
    if (r() < 0.15) p.ho.jishin = pick(r, [0, 15000, 28000]);
    if (p.hai && r() < 0.2) p.hai.shotoku = pick(r, [0, 250000, 480000]);
    p.kazoku = p.kazoku.filter(function (k) { return k.birth < '2026'; });
    return p;
  }
  function makeEmp(r, c, staffName, no, st, o) {
    o = o || {};
    var fem = r() < 0.45, fam = o.fam || pick(r, FAM);
    var name = o.name || fam + ' ' + pick(r, fem ? WOMEN : MEN);
    var birth = o.birth || ymd(between(r, 1962, 2003), between(r, 1, 12), between(r, 1, 28));
    var e = { no: no, name: name, birth: birth, zai: true, st: st, flags: [], last: '', ver: [], mn4: pad(between(r, 0, 9999), 4), d: null, prev: null, modoshi: null, link: '', note: o.note || '' };
    var from = addDays(c.inv, 1), to = addDays(TODAY, -1);
    if (from > to) from = to;
    if (st === 'haifu') e.last = c.inv + ' 10:02';
    if (st === 'nyuryoku') e.last = randAt(r, from, to);
    if (HAS_DATA.indexOf(st) >= 0) {
      e.d = makeData(r, birth, name.split(' ')[0], isWoman(name));
      e.prev = o.newcomer ? null : makePrev(r, e.d);
      var t0 = o.at || randAt(r, from, to);
      e.ver.push({ v: 1, by: name + '（本人）', role: '社員', reason: '最初の提出', at: t0 });
      e.last = st === 'teishutsu' ? t0 : laterAt(r, t0);
      if (st === 'shainmodoshi') { var m = pick(r, MODOSHI_SHAIN); e.modoshi = { to: 'shain', by: c.keiri, role: '会社の経理', item: m[0], reason: m[1], at: e.last }; }
      if (st === 'keirimodoshi') { var m2 = pick(r, MODOSHI_KEIRI); e.modoshi = { to: 'keiri', by: staffName, role: '事務所', item: m2[0], reason: m2[1], at: e.last }; }
    }
    if (st === 'taishogai') e.note = o.note || 'ほかの会社に扶養控除等申告書を出しているため、この会社では年末調整をしません。';
    return e;
  }
  // 会社の進み具合（締切が近い・過ぎた会社ほど進んでいる）から、1人の状態を決める
  function stateFor(r, p) {
    var x = r();
    if (x < 0.03) return 'taishogai';
    if (x < 0.07 && p > 0.3) return 'shainmodoshi';
    if (x < 0.09 && p > 0.4) return 'keirimodoshi';
    var s = p + (r() - 0.5) * 0.7;
    if (s < 0.08) return 'mihaifu';
    if (s < 0.18) return 'haifu';
    if (s < 0.32) return 'nyuryoku';
    if (s < 0.48) return 'teishutsu';
    if (s < 0.62) return 'keirizumi';
    if (s < 0.85) return 'kakutei';
    return 'shutsuryoku';
  }
  function blankCounts() { var o = {}; ST_ORDER.forEach(function (s) { o[s] = 0; }); return o; }

  function build() {
    var r = rngOf(20261210), staff = baseStaff();
    function sName(id) { return staff.filter(function (s) { return s.id === id; })[0].name; }
    var set = {};
    DETAIL.forEach(function (n) { set[n] = 1; });
    while (Object.keys(set).length < 200) set[String(between(r, 1001, 1399))] = 1;
    var ids = Object.keys(set).sort();
    var W = [['s1', 14], ['s2', 31], ['s3', 38], ['s4', 34], ['s5', 38], ['s6', 34]];
    var companies = ids.map(function (id, i) {
      var c = {
        id: id, name: '見本会社 第' + (i + 1) + '号', staff: DETAIL_STAFF[id] || wpick(r, W),
        deadline: id === KEIRI_CID ? '2026-12-18' : addDays('2026-11-27', between(r, 0, 53)),
        keiri: id === KEIRI_CID ? '経理 一子' : '経理 ' + pick(r, r() < 0.6 ? WOMEN : MEN),
        inv: '', detail: DETAIL.indexOf(id) >= 0, counts: null, emps: null
      };
      c.inv = id === KEIRI_CID ? '2026-11-18' : addDays(c.deadline, -between(r, 21, 35));
      if (c.inv > addDays(TODAY, -2)) c.inv = addDays(TODAY, -2);
      var left = dayNum(c.deadline) - dayNum(TODAY);
      var p = Math.min(1.05, Math.max(0.05, 0.9 - left / 40)) + (r() - 0.5) * 0.25;
      var j;
      if (id === KEIRI_CID) {
        c.emps = SPEC1023.map(function (s) {
          return makeEmp(r, c, sName(c.staff), s[0], s[2], { name: s[1], fam: s[1].split(' ')[0], at: s[4], birth: BIRTH1023[s[0]], newcomer: s[0] === '0019' });
        });
        c.emps.forEach(function (e, k) { e.flags = SPEC1023[k][3].slice(); });
        fix1023(r, c);
      } else if (c.detail) {
        c.emps = [];
        var n = between(r, 8, 18);
        for (j = 0; j < n; j++) {
          var e = makeEmp(r, c, sName(c.staff), pad(j + 1, 4), stateFor(r, p));
          if (e.d && e.d.hai && r() < 0.15) { e.d.hai.shotoku = 940000; e.flags.push('sakai'); }
          if (e.d && r() < 0.1) { e.d.sonota = pick(r, [120000, 240000, 360000]); e.d.sonotaMemo = '副業の所得（本人が金額をじかに入力）'; e.flags.push('chokusetsu'); }
          c.emps.push(e);
        }
      } else {
        c.counts = blankCounts();
        var x = r(), size = x < 0.45 ? between(r, 3, 15) : x < 0.8 ? between(r, 16, 40) : x < 0.95 ? between(r, 41, 90) : between(r, 91, 180);
        for (j = 0; j < size; j++) c.counts[stateFor(r, p)]++;
      }
      return c;
    });
    return { staff: staff, companies: companies, logs: seedLogs(r, companies, staff) };
  }

  // 1023 の見せ場をそろえる（境目・じかに入力・家族の変化・事務所が直した版・差し戻し）
  function fix1023(r, c) {
    var E = {};
    c.emps.forEach(function (e) { E[e.no] = e; });
    function needHai(e) {
      if (!e.d.hai) e.d.hai = { name: e.name.split(' ')[0] + ' ' + (isWoman(e.name) ? '十郎' : '十子'), birth: ymd(Number(e.birth.slice(0, 4)) - 1, 9, 14), shotoku: 0 };
    }
    // 0005：事務所が代わりに直してから確定
    E['0005'].d.ho.C = 48000;
    E['0005'].prev.ho.C = 60000;
    E['0005'].ver.push({ v: 2, by: '事務 二郎（事務所）', role: '事務所', reason: '代わりに直す：介護医療保険料 60,000円 → 48,000円（証明書の金額に合わせた）', at: '2026-12-03 11:20' });
    // 0006：配偶者の所得が95万円の境目のすぐ下
    needHai(E['0006']);
    E['0006'].d.hai.shotoku = 940000;
    E['0006'].prev = makePrev(r, E['0006'].d);
    E['0006'].prev.hai.shotoku = 880000;
    // 0007・0023：給与以外の所得をじかに入力
    E['0007'].d.sonota = 180000;
    E['0007'].d.sonotaMemo = '副業の所得（本人が金額をじかに入力）';
    E['0007'].prev.sonota = 0;
    E['0007'].prev.sonotaMemo = '';
    E['0023'].d.sonota = 420000;
    E['0023'].d.sonotaMemo = '不動産の所得（本人が金額をじかに入力）';
    E['0023'].prev.sonota = 380000;
    E['0023'].prev.sonotaMemo = '不動産の所得（本人が金額をじかに入力）';
    // 0008：今年、子が生まれた
    needHai(E['0008']);
    E['0008'].d.kazoku = E['0008'].d.kazoku.filter(function (k) { return k.zoku !== '子' || k.name.indexOf('はると') < 0; });
    E['0008'].d.kazoku.push({ name: '例示 はると', zoku: '子', birth: '2026-03-14', shotoku: 0, dokyo: true });
    E['0008'].prev = makePrev(r, E['0008'].d);
    // 0012：今年、結婚した（差し戻しを受けて出し直した2つ目の版）
    needHai(E['0012']);
    E['0012'].d.hai.shotoku = 0;
    E['0012'].d.kazoku = [];
    E['0012'].prev = makePrev(r, E['0012'].d);
    E['0012'].prev.hai = null;
    E['0012'].ver.push({ v: 2, by: '仮名 二子（本人）', role: '社員', reason: '差し戻しを受けて出し直し', at: '2026-12-04 18:30' });
    // 0021：本人の所得が489万円の境目のすぐ下
    E['0021'].d.kyuyo = 6640000;
    E['0021'].prev.kyuyo = 6400000;
    // 0010：事務所から経理へ差し戻し中
    E['0010'].d.ho.A = 84000;
    E['0010'].modoshi = { to: 'keiri', by: '事務 二郎', role: '事務所', item: '生命保険料', reason: '一般の生命保険料が、証明書の金額（60,000円）と合っていません。証明書を確かめてください。', at: '2026-12-08 16:10' };
    // 0013：経理から社員へ差し戻し中
    E['0013'].modoshi = { to: 'shain', by: '経理 一子', role: '会社の経理', item: '地震保険料', reason: '地震保険料の証明書の写真が付いていません。付けて出し直してください。', at: '2026-12-07 11:05' };
    // 0019：12月に入った人（去年の申告がない）
    E['0019'].note = '2026年12月に入社した人です。去年の申告はありません。';
    E['0019'].mn4 = '';
    // 最後に動いた日を、操作の記録とそろえる
    var last = {
      '0001': '2026-12-01 14:02', '0003': '2026-11-28 09:10', '0004': '2026-11-28 09:10', '0005': '2026-12-03 11:25',
      '0006': '2026-12-08 09:30', '0007': '2026-12-08 09:31', '0008': '2026-12-09 10:20', '0010': '2026-12-08 16:10',
      '0012': '2026-12-04 18:30', '0013': '2026-12-07 11:05', '0023': '2026-12-09 17:45'
    };
    Object.keys(last).forEach(function (k) { E[k].last = last[k]; });
    // 最初の版の日時が、最後に動いた日より後にならないようにする
    c.emps.forEach(function (e) { if (e.ver.length && e.ver[0].at > e.last) e.ver[0].at = addDays(e.last.slice(0, 10), -2) + ' 20:15'; });
  }

  // 最初から入れておく操作の記録（30行ほど）
  function seedLogs(r, cs, staff) {
    var C = {}, L = [];
    cs.forEach(function (c) { C[c.id] = c; });
    function st(id) { return staff.filter(function (s) { return s.id === id; })[0]; }
    function empOfC(c, no) { return (c.emps || []).filter(function (x) { return x.no === no; })[0] || null; }
    function add(at, who, cid, no, kind, memo) {
      var c = cid ? C[cid] : null, e = c && no ? empOfC(c, no) : null, a;
      if (who === 'keiri') a = { name: c.keiri, role: '会社の経理' };
      else if (who === 'self') a = { name: e.name, role: '社員' };
      else { var s = st(who); a = { name: s.name, role: s.role === '管理者' ? '事務所の管理者' : '事務所の職員' }; }
      L.push({ at: at, who: a.name, role: a.role, cid: cid || '', eno: e ? e.no : '', ename: e ? e.name : '', kind: kind, memo: memo || '' });
    }
    // ほかの会社の社員を、記録に合う状態にしてから使う
    function useEmp(cid, sts, setTo, at) {
      var c = C[cid], e = (c.emps || []).filter(function (x) { return sts.indexOf(x.st) >= 0; })[0];
      if (!e && setTo) { e = (c.emps || []).filter(function (x) { return x.d; })[0]; if (e) { e.st = setTo; e.modoshi = null; } }
      if (!e) return '';
      if (at) {
        if (e.ver.length && e.ver[0].at >= at) e.ver[0].at = addDays(at.slice(0, 10), -2) + ' 20:15';
        if (!e.last || e.last < at) e.last = at;
      }
      return e.no;
    }
    // ---- 1023（作り込んだ会社） ----
    add('2026-11-18 10:02', 'keiri', '1023', '', '招待リンクを出した', '22人分');
    add('2026-11-20 21:14', 'self', '1023', '0001', '提出した', '');
    add('2026-11-21 08:40', 'self', '1023', '0003', '提出した', '');
    add('2026-11-22 19:05', 'self', '1023', '0004', '提出した', '');
    add('2026-11-25 12:30', 'self', '1023', '0005', '提出した', '');
    add('2026-11-26 10:15', 'keiri', '1023', '0001', '事務所へ送った', '');
    add('2026-11-26 10:16', 'keiri', '1023', '0003', '事務所へ送った', '');
    add('2026-11-27 15:42', 's2', '1023', '0003', '確定した', '');
    add('2026-11-27 15:44', 's2', '1023', '0004', '確定した', '');
    add('2026-11-28 09:10', 's2', '1023', '', 'PDFを作った', '2人分');
    add('2026-12-01 14:02', 's2', '1023', '0001', '確定した', '');
    add('2026-12-03 11:20', 's2', '1023', '0005', '代わりに直した', '介護医療保険料 60,000円 → 48,000円');
    add('2026-12-03 11:25', 's2', '1023', '0005', '確定した', '');
    add('2026-12-04 18:30', 'self', '1023', '0012', '出し直した', '2つ目の版');
    add('2026-12-05 10:05', 's1', '1023', '0007', '番号を見た', '');
    add('2026-12-07 11:05', 'keiri', '1023', '0013', '社員へ差し戻した', '地震保険料：証明書の写真が付いていない');
    add('2026-12-08 09:30', 'keiri', '1023', '0006', '事務所へ送った', '');
    add('2026-12-08 09:31', 'keiri', '1023', '0007', '事務所へ送った', '');
    add('2026-12-08 16:10', 's2', '1023', '0010', '経理へ差し戻した', '生命保険料：証明書の金額と合わない');
    add('2026-12-09 10:20', 'keiri', '1023', '0008', '事務所へ送った', '');
    add('2026-12-09 17:45', 'self', '1023', '0023', '提出した', '');
    // ---- ほかの会社 ----
    var n1007 = C['1007'].emps.filter(function (e) { return e.st === 'shutsuryoku'; }).length;
    if (n1007) add('2026-11-30 13:00', 's3', '1007', '', 'PDFを作った', n1007 + '人分');
    add('2026-12-02 09:12', 's3', '1007', useEmp('1007', HAS_DATA, null, '2026-12-02 09:12'), '番号を見た', '');
    add('2026-12-04 15:20', 's2', '1045', useEmp('1045', ['kakutei'], 'kakutei', '2026-12-04 15:20'), '確定した', '');
    var e1102 = useEmp('1102', ['keirimodoshi'], 'keirimodoshi', '2026-12-05 11:11');
    if (e1102) {
      empOfC(C['1102'], e1102).modoshi = { to: 'keiri', by: '事務 四郎', role: '事務所', item: '配偶者の所得', reason: '配偶者の所得の見積もりの根拠が分かりません。本人に確かめてください。', at: '2026-12-05 11:11' };
      add('2026-12-05 11:11', 's4', '1102', e1102, '経理へ差し戻した', '配偶者の所得：見積もりの根拠が分からない');
    }
    var e1189 = useEmp('1189', ['keirizumi', 'kakutei'], 'keirizumi', '2026-12-06 16:40');
    if (e1189) {
      var x = empOfC(C['1189'], e1189);
      x.ver.push({ v: x.ver.length + 1, by: '事務 五子（事務所）', role: '事務所', reason: '代わりに直す：住所 番地の書き間違い（本人に電話で確かめた）', at: '2026-12-06 16:40' });
      if (x.flags.indexOf('jimusho') < 0) x.flags.push('jimusho');
      add('2026-12-06 16:40', 's5', '1189', e1189, '代わりに直した', '住所：番地の書き間違い');
    }
    add('2026-12-08 10:00', 's1', '', '', '番号を見てよいを変えた', '事務 三子：見てよいにした');
    add('2026-12-08 10:01', 's1', '', '', '番号を見てよいを変えた', '事務 二郎：見てはいけないにした');
    add('2026-12-09 09:05', 's6', '1230', useEmp('1230', ['kakutei'], 'kakutei', '2026-12-09 09:05'), '確定した', '');
    var n1264 = C['1264'].emps.filter(function (e) { return e.st === 'shutsuryoku'; }).length;
    if (n1264) add('2026-12-09 11:30', 's1', '1264', '', 'PDFを作った', n1264 + '人分');
    add('2026-12-09 14:50', 's2', '1088', useEmp('1088', ['kakutei'], 'kakutei', '2026-12-09 14:50'), '確定した', '');
    add('2026-12-09 16:02', 'keiri', '1156', '', '招待リンクを出した', '');
    return L;
  }

  // ======================================================================
  // 状態の保存（メモリ＋localStorage）
  // ======================================================================
  function fresh(role) { var db = build(); return { v: 1, role: role || 'kanri', staff: db.staff, companies: db.companies, logs: db.logs }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1 && s.companies && s.companies.length) return s;
    } catch (e) { /* 読めないときは作り直す */ }
    return fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できなくても画面は動く */ } }
  var S = load(), CIX = {};
  function reindex() { CIX = {}; S.companies.forEach(function (c) { CIX[c.id] = c; }); }
  reindex();
  save();

  // 画面の中だけの状態（保存しない）
  var UI = {
    armed: null,      // 2段階のボタンで、1回目を押した操作
    form: null,       // 開いている入力の枠（'modoshi'・'naosu'・'kmodoshi'）
    msg: '',          // 操作のあとに出すお知らせ
    imp: null, eimp: null, csv: null, move: { from: '', to: '' },
    mnShown: {},      // 「番号を全部見る」を押した社員
    nendo: false,     // 年度の画面で、引き継ぎの説明を出しているか
    list: { q: '', staff: '', late: false, sort: 'no', page: 1 },
    emp: { st: '', fl: false },
    log: { cid: '', who: '', kind: '' },
    kst: ''
  };

  function co(id) { return CIX[id] || null; }
  function empOf(c, no) { return (c && c.emps || []).filter(function (e) { return e.no === no; })[0] || null; }
  function staffOf(id) { return S.staff.filter(function (s) { return s.id === id; })[0] || null; }
  function staffName(id) { var s = staffOf(id); return s ? s.name : '－'; }
  function me() {
    if (S.role === 'keiri') return { name: co(KEIRI_CID).keiri, role: '会社の経理', mn: false };
    var s = staffOf(S.role === 'kanri' ? KANRI_ID : SHOKUIN_ID);
    return { name: s.name, role: S.role === 'kanri' ? '事務所の管理者' : '事務所の職員', mn: s.mn };
  }
  function addLog(kind, c, e, memo, who) {
    var a = who || me();
    S.logs.push({ at: nowAt(), who: a.name, role: a.role, cid: c ? c.id : '', eno: e ? e.no : '', ename: e ? e.name : '', kind: kind, memo: memo || '' });
  }
  function myCompanies() { return S.role === 'shokuin' ? S.companies.filter(function (c) { return c.staff === SHOKUIN_ID || c.sub === SHOKUIN_ID; }) : S.companies; }
  function canSee(c) { return S.role === 'kanri' || (S.role === 'shokuin' && (c.staff === SHOKUIN_ID || c.sub === SHOKUIN_ID)); }
  // ---- 提出したか・まだか、催促、CSV ----
  var MIDASHI = ['mihaifu', 'haifu', 'nyuryoku', 'shainmodoshi'];   // まだ出していない（出し直し待ちを含む）状態
  function isMi(e) { return MIDASHI.indexOf(e.st) >= 0; }
  function canToku(e) { return e.zai && isMi(e) && e.st !== 'mihaifu'; }
  function teishutsuText(e) { return e.st === 'taishogai' ? '対象外' : isMi(e) ? '未' : '済'; }
  function csvCell(v) { v = String(v === undefined || v === null ? '' : v); return '"' + v.replace(/"/g, '""') + '"'; }
  function csvOf(c, only) {
    var head = ['会社番号', '会社名', '社員番号', '氏名', '在籍', '状態', '提出', '最初に提出した日', '最後に動いた日', '催促した回数', '最後に催促した日'];
    var rows = c.emps.filter(function (e) { return only !== 'mi' || isMi(e); }).map(function (e) {
      return [c.id, c.name, e.no, e.name, e.zai ? '在籍' : '退職', ST[e.st], teishutsuText(e), e.ver.length ? fAt(e.ver[0].at) : '', e.last ? fAt(e.last) : '', e.toku || 0, e.tokuAt ? fAt(e.tokuAt) : ''];
    });
    return { n: rows.length, text: [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n' };
  }
  function download(name, text) {
    try {
      var b = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    } catch (e) { /* 落とせない環境でも、下に中身を出す */ }
  }
  function csvButtons() {
    return '<div class="op"><button type="button" class="btn btn-sub" data-act="csv" data-arg="all">全員の一覧をCSVで出す</button><p class="why">社員番号・氏名・状態・提出したか・催促の回数が、1人1行で入ります</p></div>' +
      '<div class="op"><button type="button" class="btn btn-sub" data-act="csv" data-arg="mi">まだの人だけCSVで出す</button></div>';
  }
  function csvArea() {
    if (!UI.csv) return '';
    var lines = UI.csv.text.split('\r\n').filter(Boolean);
    return '<div class="form" style="max-width:none"><h3>書き出したCSV：' + esc(UI.csv.name) + '（' + UI.csv.n + '人）</h3><p class="small">ファイルはダウンロードの場所に入ります。下は中身の先頭' + Math.min(lines.length, 9) + '行です。マイナンバーや申告の中身は入りません。</p>' +
      '<pre class="csv">' + esc(lines.slice(0, 9).join('\n')) + '</pre><div class="form-btns"><button type="button" class="btn btn-sub xs" data-act="csv-close">閉じる</button></div></div>';
  }
  function keiriText(c) { return c.keiri + (c.keiri2 ? '、' + c.keiri2 : '') + (c.keiriSt ? '（' + c.keiriSt + '）' : ''); }
  function tantoText(c) { return staffName(c.staff) + (c.sub ? '（副：' + staffName(c.sub) + '）' : ''); }
  function staffSel(id, cur, none) {
    return '<select class="inp" id="' + id + '">' + (none ? '<option value="">' + none + '</option>' : '') + S.staff.map(function (x) { return '<option value="' + x.id + '"' + (cur === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>';
  }
  function staffByName(n) { n = String(n || '').replace(/[\s　]+/g, ' ').trim(); return S.staff.filter(function (x) { return x.name === n; })[0] || null; }
  function isMail(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v); }
  function addCompany(o) {
    var c = { id: o.id, name: o.name, staff: o.staff, sub: o.sub || '', deadline: o.deadline, keiri: o.keiri, keiri2: o.keiri2 || '', keiriSt: '招待を送った・まだ入っていない', inv: '', detail: true, counts: null, emps: [], isNew: true };
    S.companies.push(c);
    S.companies.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    reindex();
    return c;
  }
  var EIMP_SAMPLE = ['社員番号,氏名,生年月日',
    '0025,見本 十郎,1988-04-12',
    '0026,仮名 一子,1995/11/03',
    '27,試験 六郎,',
    '0001,見本 一郎,1975-07-22',
    '0028,,1990-01-15',
    '0029,例示 九子,1979-09-30'].join('\n');
  var IMP_SAMPLE = ['会社番号,会社名,締切,主担当,副担当,経理の氏名,経理のメール',
    '2001,見本商店,2026-12-25,事務 二郎,事務 三子,経理 花子,keiri@mihon-shoten.example',
    '2002,見本工業,2026-12-25,事務 三子,,経理 太郎,keiri@mihon-kogyo.example',
    '2003,見本サービス,2026-12-28,事務 四郎,事務 二郎,経理 次郎,keiri@mihon-service.example',
    '1023,見本会社 第18号,2026-12-18,事務 二郎,,経理 一子,keiri@mihon18.example',
    '2004,見本運輸,2026-12-28,事務 七郎,,経理 三郎,keiri@mihon-unyu.example'].join('\n');
  function checkCompany(o, seen) {
    var er = [];
    if (!/^\d{3,8}$/.test(o.id)) er.push('会社番号は数字3〜8けた');
    else if (co(o.id)) er.push('会社番号 ' + o.id + ' はもう登録されています');
    else if (seen && seen[o.id]) er.push('同じ会社番号がこの表に2回あります');
    if (!o.name || o.name.length > 40) er.push('会社名がない（40文字まで）');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.deadline)) er.push('締切は 2026-12-25 の形で');
    if (!o.staff) er.push('主担当の職員が見つからない');
    if (o.subBad) er.push('副担当の職員が見つからない');
    if (o.staff && o.sub && o.staff === o.sub) er.push('主担当と副担当が同じ人');
    if (!o.keiri) er.push('経理の氏名がない');
    if (!isMail(o.mail || '')) er.push('経理のメールの形が読めない');
    return er;
  }
  function home() { return S.role === 'keiri' ? '#/keiri' : '#/kaisha'; }

  // 会社の数字
  function counts(c) {
    if (!c.detail) return c.counts;
    var o = blankCounts();
    c.emps.forEach(function (e) { o[e.st]++; });
    return o;
  }
  function stat(c) {
    var k = counts(c), total = 0, sub = 0;
    ST_ORDER.forEach(function (s) { total += k[s]; });
    SUBMITTED.forEach(function (s) { sub += k[s]; });
    var elig = total - k.taishogai, fin = k.kakutei + k.shutsuryoku;
    var left = dayNum(c.deadline) - dayNum(TODAY), rate = elig ? sub / elig : (total ? 1 : 0), done = elig ? fin >= elig : total > 0, over = left < 0 && !done;
    return { k: k, total: total, elig: elig, sub: sub, rate: rate, done: done, over: over, left: left, late: over || (!done && left <= 7 && rate < 0.5), modoshi: k.shainmodoshi + k.keirimodoshi };
  }

  // 申告の中身から、所得と控除のめやすを出す（calc.js を使う）
  function calcOf(d) {
    var kyuS = N.kyuyoShotoku(d.kyuyo), gokei = kyuS + (d.sonota || 0);
    var kiso = N.kisoKojo(gokei);
    var hai = d.hai ? N.haigushaKojo(gokei, d.hai.shotoku, N.nenrei(d.hai.birth)) : null;
    var fam = d.kazoku.map(function (k) {
      var p = { birth: k.birth, shotoku: k.shotoku, seikei: true, dokyoSonzoku: !!k.dokyo && (k.zoku === '母' || k.zoku === '父') };
      return { k: k, h: N.shinzokuHantei(p), u23: N.is23MimanFuyo(p) };
    });
    var toku = 0, tokurei = false;
    fam.forEach(function (f) { if (f.h.kubun === 'tokuteiShinzoku') toku += N.tokuteiShinzokuKojo(f.k.shotoku); if (f.u23) tokurei = true; });
    var sei = N.seimeiKojo({ A: d.ho.A, B: d.ho.B, C: d.ho.C, D: d.ho.D, E: d.ho.E, tokurei: tokurei });
    var ji = N.jishinKojo(d.ho.jishin, d.ho.kyuChoki);
    return { kyuS: kyuS, gokei: gokei, kiso: kiso, hai: hai, fam: fam, toku: toku, tokurei: tokurei, sei: sei, ji: ji, chosei: tokurei ? N.choseiKojo(d.kyuyo) : 0 };
  }
  // 控除の境目に近いか（calc.js の境目と同じ値）。境目の下 5万円以内なら知らせる
  function nearBorder(d, k) {
    var out = [], i;
    if (d.hai) {
      var hb = [620000, 950000, 1000000, 1050000, 1100000, 1150000, 1200000, 1250000, 1300000, 1330000];
      for (i = 0; i < hb.length; i++) { var g = hb[i] - d.hai.shotoku; if (g >= 0 && g <= 50000) { out.push('配偶者の所得 ' + yen(d.hai.shotoku) + '（境目の ' + yen(hb[i]) + ' まで ' + yen(g) + '）'); break; } }
    }
    var kb = [4890000, 6550000, 9000000, 9500000, 10000000];
    for (i = 0; i < kb.length; i++) { var g2 = kb[i] - k.gokei; if (g2 >= 0 && g2 <= 50000) { out.push('本人の合計所得 ' + yen(k.gokei) + '（境目の ' + yen(kb[i]) + ' まで ' + yen(g2) + '）'); break; } }
    return out;
  }

  // ======================================================================
  // 画面の部品
  // ======================================================================
  function route() { return String(location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }); }
  function crumb(parts) { return '<p class="crumb">' + parts.map(function (p) { return p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : esc(p[0]); }).join('　＞　') + '</p>'; }
  function deny(text, back) { return '<h1>この画面は見られません</h1>' + box(esc(text), true) + '<p><a class="btn btn-sub" href="' + back + '">戻る</a></p>'; }
  function notFound(text) { return '<h1>見つかりません</h1>' + box(esc(text), true) + '<p><a class="btn btn-sub" href="' + home() + '">最初の画面へ</a></p>'; }
  function cname(c) { return c.id + '　' + c.name; }

  // 操作のボタン。押せないときは理由を小さく書く。two のときは2段階で押す
  function opBtn(act, arg, label, ok, why, o) {
    o = o || {};
    var key = act + (arg ? ':' + arg : ''), da = ' data-act="' + act + '"' + (arg ? ' data-arg="' + esc(arg) + '"' : '');
    var cls = 'btn ' + (o.cls || (o.main ? 'btn-main' : 'btn-sub')) + (o.xs ? ' xs' : '');
    if (!ok) return '<div class="op"><button type="button" class="' + cls + '" disabled>' + esc(label) + '</button>' + (why ? '<p class="why">' + esc(why) + '</p>' : '') + '</div>';
    if (o.two && UI.armed === key) {
      return '<div class="op op-armed"><button type="button" class="btn btn-warn' + (o.xs ? ' xs' : '') + '"' + da + ' data-two="go">' + esc(o.armed || label + '（もう一度押すと決まります）') + '</button>' +
        '<button type="button" class="btn btn-sub' + (o.xs ? ' xs' : '') + '" data-act="disarm">やめる</button>' + (o.armedNote ? '<p class="why">' + esc(o.armedNote) + '</p>' : '') + '</div>';
    }
    return '<div class="op"><button type="button" class="' + cls + '"' + da + (o.two ? ' data-two="arm"' : '') + '>' + esc(label) + '</button>' + (why ? '<p class="why">' + esc(why) + '</p>' : '') + '</div>';
  }
  function countsTable(k, link) {
    return '<div class="tw"><table class="t"><thead><tr>' + ST_ORDER.map(function (s) { return '<th>' + chip(s) + '</th>'; }).join('') + '</tr></thead><tbody><tr>' +
      ST_ORDER.map(function (s) {
        var v = k[s];
        var inner = v && link ? '<a href="#" data-act="' + link + '" data-arg="' + s + '">' + v + '人</a>' : v + '人';
        return '<td class="n' + (v ? (s === 'keirizumi' ? ' hl' : '') : ' z') + '">' + inner + '</td>';
      }).join('') + '</tr></tbody></table></div>';
  }
  function deadlineCell(c, s) {
    var tag = '';
    if (s.done) tag = '<span class="tag tag-ok">全員確定</span>';
    else if (s.over) tag = '<span class="tag tag-red">過ぎています</span>';
    else if (s.left === 0) tag = '<span class="tag tag-warn">今日まで</span>';
    else if (s.left <= 7) tag = '<span class="tag tag-warn">あと' + s.left + '日</span>';
    return fDay(c.deadline) + tag;
  }

  // ---- 枠：上の1行・帯・切り替え ----
  function chrome(p) {
    var kc = co(KEIRI_CID), m = me();
    var opts = [
      ['kanri', '事務所の管理者（' + staffName(KANRI_ID) + '）'],
      ['shokuin', '事務所の職員（' + staffName(SHOKUIN_ID) + '）'],
      ['keiri', '会社の経理（' + kc.keiri + '・' + cname(kc) + '）']
    ];
    var reset = UI.armed === 'reset'
      ? '<span class="reset"><button type="button" class="btn-band armed" data-act="reset" data-two="go">本当に最初の状態に戻す（もう一度押す）</button><button type="button" class="btn-band" data-act="disarm">やめる</button></span>'
      : '<span class="reset"><button type="button" class="btn-band" data-act="reset" data-two="arm">デモを最初の状態に戻す</button></span>';
    var tabs, now;
    if (S.role === 'keiri') {
      var nm = kc.emps.filter(function (e) { return e.st === 'keirimodoshi'; }).length;
      now = p[1] === 'shinkoku' ? '' : (p[1] || '');
      tabs = [['#/keiri', '提出の状況', ''], ['#/keiri/daicho', '社員台帳', 'daicho'], ['#/keiri/shotai', '招待', 'shotai'], ['#/keiri/modoshi', '事務所からの差し戻し（' + nm + '件）', 'modoshi']];
    } else {
      now = !p[0] || p[0] === 'shinkoku' ? 'kaisha' : p[0];
      tabs = [['#/kaisha', '会社の一覧', 'kaisha'], ['#/kiroku', '操作の記録', 'kiroku']];
      if (S.role === 'kanri') tabs.push(['#/toroku', '会社の登録', 'toroku'], ['#/shokuin', '職員の管理', 'shokuin'], ['#/nendo', '年度', 'nendo']);
    }
    return '<div class="demo" role="note">これはデモです。見本のデータで、保存も送信もされません。</div>' +
      '<header class="band"><div class="band-in"><div class="app-t">年末調整 管理画面<span>令和8年分・デモ</span></div>' +
      '<label class="role">いまの立場 <select id="role">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (S.role === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<span class="me">使っている人：<b>' + esc(m.name) + '</b></span>' + reset + '</div></header>' +
      '<nav class="tabs" aria-label="画面の切り替え"><div class="tabs-in">' + tabs.map(function (t) { return '<a href="' + t[0] + '"' + (t[2] === now ? ' class="now" aria-current="page"' : '') + '>' + esc(t[1]) + '</a>'; }).join('') + '</div></nav>';
  }

  // ======================================================================
  // 事務所：会社の一覧
  // ======================================================================
  function filteredCompanies() {
    var L = UI.list, q = half(L.q).trim();
    var arr = myCompanies().filter(function (c) {
      if (q && c.id.indexOf(q) < 0 && c.name.indexOf(q) < 0) return false;
      if (L.staff && c.staff !== L.staff) return false;
      if (L.late && !stat(c).late) return false;
      return true;
    });
    if (L.sort === 'rate') arr.sort(function (a, b) { return stat(a).rate - stat(b).rate || (a.id < b.id ? -1 : 1); });
    else if (L.sort === 'deadline') arr.sort(function (a, b) { return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : (a.id < b.id ? -1 : 1); });
    else arr.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    return arr;
  }
  function listArea() {
    var arr = filteredCompanies(), pages = Math.max(1, Math.ceil(arr.length / PAGE));
    if (UI.list.page > pages) UI.list.page = pages;
    var pg = UI.list.page, from = (pg - 1) * PAGE, rows = arr.slice(from, from + PAGE);
    var pager = '';
    if (arr.length) {
      pager = '<div class="pager">' + opBtnPlain('page', String(pg - 1), '前の50社', pg > 1);
      for (var i = 1; i <= pages; i++) pager += '<button type="button" class="btn btn-sub xs pg' + (i === pg ? ' now' : '') + '" data-act="page" data-arg="' + i + '"' + (i === pg ? ' aria-current="page"' : '') + '>' + i + '</button>';
      pager += opBtnPlain('page', String(pg + 1), '次の50社', pg < pages) + '<span class="info">' + (from + 1) + '〜' + (from + rows.length) + '社目／' + arr.length + '社</span></div>';
    }
    if (!rows.length) return box('当てはまる会社がありません。絞り込みを変えてください。', true);
    var head = '<thead><tr><th rowspan="2">会社番号</th><th rowspan="2">会社名</th><th rowspan="2">社員数</th><th rowspan="2">担当</th><th rowspan="2">締切</th><th rowspan="2">提出率</th><th colspan="10">状態別の人数</th></tr><tr>' +
      ST_ORDER.map(function (s) { return '<th class="wrap-h">' + esc(ST[s]) + '</th>'; }).join('') + '</tr></thead>';
    var body = rows.map(function (c) {
      var s = stat(c);
      return '<tr class="go" data-go="#/kaisha/' + c.id + '"><td class="n">' + c.id + '</td><td class="nw"><a href="#/kaisha/' + c.id + '">' + esc(c.name) + '</a>' + (c.isNew ? '<span class="tag tag-ok">新しく登録</span>' : c.detail ? '<span class="tag">中身あり</span>' : '') + '</td>' +
        '<td class="n">' + s.total + '人</td><td class="nw">' + esc(tantoText(c)) + '</td><td class="nw">' + deadlineCell(c, s) + '</td><td class="n">' + pct(s.rate) + '</td>' +
        ST_ORDER.map(function (k) { var v = s.k[k]; return '<td class="n' + (v ? (k === 'keirizumi' ? ' hl' : '') : ' z') + '">' + v + '</td>'; }).join('') + '</tr>';
    }).join('');
    return pager + '<div class="tw"><table class="t">' + head + '<tbody>' + body + '</tbody></table></div>' + pager;
  }
  function opBtnPlain(act, arg, label, ok) { return '<button type="button" class="btn btn-sub xs" data-act="' + act + '" data-arg="' + esc(arg) + '"' + (ok ? '' : ' disabled') + '>' + esc(label) + '</button>'; }

  function pgList() {
    var list = myCompanies(), L = UI.list, sum = { emp: 0, elig: 0, sub: 0, modoshi: 0, over: 0 };
    list.forEach(function (c) { var s = stat(c); sum.emp += s.total; sum.elig += s.elig; sum.sub += s.sub; sum.modoshi += s.modoshi; if (s.over) sum.over++; });
    var h = '<h1>会社の一覧</h1>';
    if (S.role === 'kanri') h += '<p><a class="btn btn-sub" href="#/toroku">会社を登録する</a></p>';
    if (S.role === 'shokuin') h += '<p class="small">事務所の職員の立場では、担当の会社だけが出ます（' + esc(staffName(SHOKUIN_ID)) + 'が主担当か副担当の会社：' + list.length + '社）。</p>';
    h += '<div class="tw"><table class="t sumrow"><thead><tr><th>会社数</th><th>社員の合計</th><th>提出済みの割合</th><th>差し戻し中の件数</th><th>締切を過ぎた会社数</th></tr></thead><tbody><tr>' +
      '<td>' + list.length + '<small>社</small></td><td>' + sum.emp.toLocaleString('ja-JP') + '<small>人</small></td><td>' + pct(sum.elig ? sum.sub / sum.elig : 1) + '<small>（' + sum.sub.toLocaleString('ja-JP') + '／' + sum.elig.toLocaleString('ja-JP') + '人）</small></td>' +
      '<td>' + sum.modoshi + '<small>件</small></td><td>' + sum.over + '<small>社</small></td></tr></tbody></table></div>';
    h += '<p class="small">提出済みの割合＝「提出済み・経理確認済み・経理へ差し戻し・確定・出力済み」の人数 ÷ 対象外をのぞいた社員の数。差し戻し中＝社員へ差し戻し＋経理へ差し戻し。締切を過ぎた会社＝締切（デモの今日は ' + fDay(TODAY) + '）を過ぎて、まだ全員が確定していない会社。</p>';
    var staffOpts = '';
    if (S.role === 'kanri') {
      staffOpts = '<label>担当<select class="inp" id="f-staff"><option value="">すべての職員</option>' + S.staff.map(function (s) {
        var n = S.companies.filter(function (c) { return c.staff === s.id; }).length;
        return '<option value="' + s.id + '"' + (L.staff === s.id ? ' selected' : '') + '>' + esc(s.name) + '（' + n + '社）</option>';
      }).join('') + '</select></label>';
    }
    h += '<div class="filters"><label>会社名・会社番号<input class="inp" id="q" type="search" value="' + esc(L.q) + '" placeholder="例：1023、第5号" autocomplete="off"></label>' + staffOpts +
      '<label class="chk"><input type="checkbox" id="f-late"' + (L.late ? ' checked' : '') + '>遅れている会社だけ</label>' +
      '<label>並べ替え<select class="inp" id="f-sort">' + [['no', '会社番号の順'], ['rate', '提出率の低い順'], ['deadline', '締切の近い順']].map(function (o) { return '<option value="' + o[0] + '"' + (L.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>';
    h += '<p class="small">遅れている会社＝締切を過ぎてまだ終わっていない会社と、締切まで7日以内なのに提出が半分に届いていない会社。表の中の濃い数字は、事務所が確認する番の人（経理確認済み）です。</p>';
    var shown = DETAIL.filter(function (id) { return canSee(co(id)); });
    if (shown.length) h += '<p class="small">中身まで作ってある会社：' + shown.map(function (id) { return '<a href="#/kaisha/' + id + '">' + id + '</a>'; }).join('・') + '（ほかの会社は人数だけの見本です）</p>';
    h += '<div id="clist">' + listArea() + '</div>';
    return h;
  }

  // ======================================================================
  // 事務所：会社の詳細（社員の一覧）
  // ======================================================================
  function pgKaisha(id) {
    var c = co(id);
    if (!c) return notFound('会社番号 ' + id + ' の会社はありません。');
    if (!canSee(c)) return deny('担当ではない会社です。事務所の職員は、担当の会社だけを見られます。', '#/kaisha');
    var s = stat(c), kfin = s.k.kakutei;
    var h = crumb([['会社の一覧', '#/kaisha'], [cname(c)]]) + '<h1>' + esc(cname(c)) + '</h1>';
    h += '<div class="tw"><table class="t kv4"><tbody>' +
      '<tr><th>会社番号</th><td>' + c.id + '</td><th>会社名</th><td>' + esc(c.name) + '</td><th>締切</th><td>' + deadlineCell(c, s) + '</td></tr>' +
      '<tr><th>経理の担当者</th><td>' + esc(keiriText(c)) + '</td><th>担当の職員</th><td>' + esc(tantoText(c)) + '</td><th>社員数</th><td>' + s.total + '人（提出率 ' + pct(s.rate) + '）</td></tr>' +
      '</tbody></table></div>';
    if (S.role === 'kanri') {
      h += '<h2>担当を替える</h2><div class="filters"><label>主担当' + staffSel('t-staff', c.staff) + '</label><label>副担当（1人まで）' + staffSel('t-sub', c.sub || '', '置かない') + '</label>' +
        '<button type="button" class="btn btn-sub" data-act="tanto-save">この担当にする</button></div><p class="err" id="t-err" role="alert"></p>' +
        '<p class="small">主担当と副担当の職員が、この会社を見られます。替えたことは操作の記録に残ります。担当を替えられるのは事務所の管理者だけです。</p>';
    }
    h += keiriInviteBlock(c);
    h += '<h2>状態別の人数</h2>' + countsTable(s.k, c.detail && c.emps.length ? 'filter-st' : '');
    if (c.detail && !c.emps.length) return h + box('まだ社員が入っていません。経理の担当者が招待を受けて入り、社員台帳に社員を入れると、ここに出ます。', true);
    h += '<p class="small">状態の流れ：未配布 → 配布済み → 入力中 → 提出済み →（経理）経理確認済み か 社員へ差し戻し →（事務所）確定 か 経理へ差し戻し → 確定 → 出力済み。事務所から社員へ直接は戻せません。</p>';
    h += '<div class="ops">' + opBtn('pdf', '', '確定した分をまとめてPDFにする（' + kfin + '人）', kfin > 0, kfin > 0 ? '確定の人が「出力済み」になります' : '確定した人がいません', { main: true }) + (c.detail && c.emps.length ? csvButtons() : '') + '</div>' + csvArea();
    if (!c.detail) {
      h += box('この会社は人数だけの見本です。社員一人ひとりの中身は作っていません。中身まで作ってある会社は、1023 などです（会社の一覧に「中身あり」と出ます）。', true);
      return h;
    }
    var E = UI.emp;
    var rows = c.emps.filter(function (e) { return (!E.st || e.st === E.st) && (!E.fl || e.flags.length); });
    h += '<h2>社員の一覧</h2><div class="filters"><label>状態<select class="inp" id="e-st"><option value="">すべて</option>' +
      ST_ORDER.map(function (k) { return '<option value="' + k + '"' + (E.st === k ? ' selected' : '') + '>' + ST[k] + '（' + s.k[k] + '人）</option>'; }).join('') + '</select></label>' +
      '<label class="chk"><input type="checkbox" id="e-fl"' + (E.fl ? ' checked' : '') + '>注意の印がある人だけ</label><span class="cnt">' + rows.length + '人を表示</span></div>';
    if (!rows.length) return h + box('当てはまる社員がいません。', true);
    h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>状態</th><th>注意の印</th><th>最後に動いた日</th><th>版の数</th></tr></thead><tbody>' +
      rows.map(function (e) {
        var go = '#/shinkoku/' + c.id + '/' + e.no;
        return '<tr class="go" data-go="' + go + '"><td class="n">' + e.no + '</td><td class="nw"><a href="' + go + '">' + esc(e.name) + '</a>' + (e.zai ? '' : '<span class="tag">退職</span>') + '</td><td>' + chip(e.st) + '</td><td>' + flags(e) + '</td><td class="nw">' + fDay(e.last) + '</td><td class="n">' + e.ver.length + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }

  // ======================================================================
  // 申告の確認（事務所と経理で共通。操作だけが違う）
  // ======================================================================
  function pgShinkoku(cid, no, mode) {
    var c = co(cid), keiri = mode === 'keiri';
    if (!c) return notFound('会社が見つかりません。');
    if (!keiri && !canSee(c)) return deny('担当ではない会社です。事務所の職員は、担当の会社だけを見られます。', '#/kaisha');
    if (!c.detail) return deny('この会社は人数だけの見本で、社員の中身は作っていません。', '#/kaisha/' + c.id);
    var e = empOf(c, no);
    if (!e) return notFound('社員番号 ' + no + ' の社員はいません。');
    var h = keiri ? crumb([['提出の状況', '#/keiri'], [e.no + '　' + e.name]]) : crumb([['会社の一覧', '#/kaisha'], [cname(c), '#/kaisha/' + c.id], [e.no + '　' + e.name]]);
    h += '<h1>申告の確認　' + esc(e.no) + '　' + esc(e.name) + '</h1>';
    h += '<div class="tw"><table class="t kv4"><tbody><tr><th>状態</th><td>' + chip(e.st) + '</td><th>注意の印</th><td>' + (flags(e) || 'なし') + '</td><th>版の数・最後に動いた日</th><td>' + e.ver.length + '／' + fDay(e.last) + '</td></tr></tbody></table></div>';
    if (e.modoshi) {
      var to = e.modoshi.to === 'keiri' ? '事務所から経理へ差し戻し' : '経理から社員へ差し戻し';
      h += box('<p><b>' + to + '</b>（' + esc(e.modoshi.by) + '・' + fAt(e.modoshi.at) + '）</p><p>項目：' + esc(e.modoshi.item) + '</p><p>理由：' + esc(e.modoshi.reason) + '</p>', true);
    }
    if (e.note) h += box(esc(e.note));
    if (e.flags.length) {
      h += box(e.flags.map(function (f) {
        var extra = '';
        if (f === 'sakai' && e.d) { var nb = nearBorder(e.d, calcOf(e.d)); if (nb.length) extra = '（' + nb.join('／') + '）'; }
        return '<p><span class="fl">' + esc(FLAG[f]) + '</span>' + esc(FLAG_HELP[f] + extra) + '</p>';
      }).join(''), true);
    }
    h += '<h2>操作</h2>' + (keiri ? opsKeiri(e) : opsOffice(e)) + formArea(e, keiri);
    h += '<div class="cols"><div class="col-l">' + summary(c, e, keiri) + '</div><div class="col-r">' + papers(e) + '</div></div>';
    return h;
  }
  function opsOffice(e) {
    var st = e.st, isK = st === 'keirizumi', why = isK ? '' : WHY_OFFICE[st], kanri = S.role === 'kanri';
    var canT = st === 'kakutei' || st === 'shutsuryoku';
    return '<div class="ops">' +
      opBtn('kakutei', '', '確定する', isK, why, { main: true, two: true, armed: '確定する（もう一度押すと確定）' }) +
      opBtn('open-modoshi', '', '経理へ差し戻す', isK, why) +
      opBtn('open-naosu', '', '代わりに直す', isK, why) +
      opBtn('torikeshi', '', '確定を取り消す', kanri && canT, !kanri ? '事務所の管理者だけができます' : (canT ? '経理確認済みに戻します' : 'まだ確定していません'),
        { two: true, armed: '確定を取り消す（もう一度押すと取り消し）', armedNote: st === 'shutsuryoku' ? '作ったPDFは古いものになります。' : '' }) +
      '</div>';
  }
  function opsKeiri(e) {
    var ok = e.st === 'teishutsu' || e.st === 'keirimodoshi', why = ok ? '' : WHY_KEIRI[e.st];
    var h = '<div class="ops">' +
      opBtn('k-send', '', '事務所へ送る', ok, why, { main: true, two: true, armed: '事務所へ送る（もう一度押すと送ります）' }) +
      opBtn('k-open-modoshi', '', '社員へ差し戻す', ok, why);
    if (e.st === 'shainmodoshi') h += opBtn('k-resubmit', e.no, '社員が直して出し直した（デモ）', true, '本来は社員が自分で出し直します。デモではこのボタンで代わりに進めます');
    return h + '<p class="why">経理の画面では、代わりに直すことと確定はできません（事務所が行います）。</p></div>';
  }
  function itemSelect() { return '<select class="inp" id="f-item"><option value="">選んでください</option>' + ITEMS.map(function (i) { return '<option>' + esc(i) + '</option>'; }).join('') + '</select>'; }
  function formArea(e, keiri) {
    if (UI.form === 'modoshi' && !keiri) {
      return '<div class="form" id="form"><h3>経理へ差し戻す</h3><p class="small">事務所から社員へ直接は戻せません。経理へ戻し、経理から社員へ回してもらいます。</p>' +
        '<label class="fld"><span>どの項目か<small>必ず選ぶ</small></span>' + itemSelect() + '</label>' +
        '<label class="fld"><span>理由<small>必ず書く。経理が読みます</small></span><textarea class="inp" id="f-reason"></textarea></label>' +
        '<p class="err" id="f-err" role="alert"></p><div class="form-btns"><button type="button" class="btn btn-main" data-act="do-modoshi">経理へ差し戻す</button><button type="button" class="btn btn-sub" data-act="close-form">やめる</button></div></div>';
    }
    if (UI.form === 'kmodoshi' && keiri) {
      return '<div class="form" id="form"><h3>社員へ差し戻す</h3><p class="small">社員が直して出し直すと、また「提出済み」に戻ります。</p>' +
        '<label class="fld"><span>どの項目か<small>必ず選ぶ</small></span>' + itemSelect() + '</label>' +
        '<label class="fld"><span>理由<small>必ず書く。社員が読みます</small></span><textarea class="inp" id="f-reason">' + (e.st === 'keirimodoshi' && e.modoshi ? esc('事務所から：' + e.modoshi.reason) : '') + '</textarea></label>' +
        '<p class="err" id="f-err" role="alert"></p><div class="form-btns"><button type="button" class="btn btn-main" data-act="k-do-modoshi">社員へ差し戻す</button><button type="button" class="btn btn-sub" data-act="close-form">やめる</button></div></div>';
    }
    if (UI.form === 'naosu' && !keiri) {
      var fs = NAOSU.filter(function (f) { return !f.needHai || (e.d && e.d.hai); });
      return '<div class="form" id="form"><h3>代わりに直す</h3><p class="small">直すと新しい版ができ、「事務所が直した」の印が付きます。社員・経理にも残ります。</p>' +
        '<label class="fld"><span>直す項目<small>1つ選ぶ</small></span><select class="inp" id="f-field"><option value="">選んでください</option>' + fs.map(function (f) { return '<option value="' + f.k + '">' + esc(f.l) + '</option>'; }).join('') + '</select></label>' +
        '<p class="small" id="f-cur"></p>' +
        '<label class="fld"><span>新しい値<small>金額は円で（例：48000）</small></span><input class="inp w-full" id="f-value" autocomplete="off"></label>' +
        '<label class="fld"><span>理由<small>必ず書く</small></span><textarea class="inp" id="f-reason"></textarea></label>' +
        '<p class="err" id="f-err" role="alert"></p><div class="form-btns"><button type="button" class="btn btn-main" data-act="do-naosu">直して新しい版にする</button><button type="button" class="btn btn-sub" data-act="close-form">やめる</button></div></div>';
    }
    return '';
  }
  function fieldVal(e, k) {
    if (!e.d) return '';
    if (k === 'kyuyo' || k === 'sonota' || k === 'addr') return e.d[k];
    if (k === 'haiShotoku') return e.d.hai ? e.d.hai.shotoku : '';
    return e.d.ho[k];
  }
  function fieldText(e, k) { var f = NAOSU.filter(function (x) { return x.k === k; })[0], v = fieldVal(e, k); return f && f.money ? yen(v) : String(v); }

  // 左：内容のまとめ
  function summary(c, e, keiri) {
    var age = N.nenrei(e.birth), key = c.id + ':' + e.no, h = '<h2>本人</h2>';
    var mnCell = '<span class="mn">' + esc(mnText(e)) + '</span>';
    if (!keiri && me().mn && UI.mnShown[key] && e.d) mnCell = '<span class="mn">' + esc(mnText(e)) + '</span><div class="small">本番ではここに12けた全部が出ます。デモでは出しません。</div>';
    if (!keiri) {
      var ok = me().mn && !!e.d;
      var why = !e.d ? 'まだ番号が入っていません' : (me().mn ? '押すと、操作の記録に「番号を見た」が残ります' : '番号を見てよい職員に入っていません（管理者が「職員の管理」で切り替えます）');
      mnCell += '<div style="margin-top:6px">' + opBtn('mn-full', '', '番号を全部見る', ok, why, { xs: true }) + '</div>';
    }
    h += '<table class="t kv"><tbody>' +
      '<tr><th>氏名</th><td>' + esc(e.name) + '</td></tr><tr><th>社員番号</th><td>' + esc(e.no) + '</td></tr>' +
      '<tr><th>生年月日</th><td>' + fDay(e.birth) + (age !== null ? '（' + age + '歳）' : '') + '</td></tr>' +
      '<tr><th>住所</th><td>' + (e.d ? esc(e.d.addr) : '－') + '</td></tr>' +
      '<tr><th>障害の区分</th><td>' + (e.d ? esc(e.d.shogai) : '－') + '</td></tr>' +
      '<tr><th>マイナンバー</th><td>' + mnCell + '</td></tr></tbody></table>';
    if (!e.d) return h + box('まだ提出されていません。社員が出すと、ここに内容が出ます。');
    var d = e.d, k = calcOf(d);
    h += '<h2>配偶者</h2>';
    if (!d.hai) h += '<p>配偶者はいません（申告なし）。</p>';
    else {
      h += '<table class="t kv"><tbody><tr><th>氏名</th><td>' + esc(d.hai.name) + '</td></tr><tr><th>生年月日</th><td>' + fDay(d.hai.birth) + '（' + N.nenrei(d.hai.birth) + '歳）</td></tr>' +
        '<tr><th>所得の見積もり</th><td>' + yen(d.hai.shotoku) + '</td></tr><tr><th>区分</th><td>' + (k.hai.shurui ? esc(k.hai.shurui) : '対象外（' + esc(k.hai.riyu) + '）') + '</td></tr></tbody></table>';
    }
    h += '<h2>家族</h2>';
    if (!k.fam.length) h += '<p>申告した家族はいません。</p>';
    else {
      h += '<div class="tw"><table class="t"><thead><tr><th>氏名</th><th>続柄</th><th>生年月日</th><th>所得の見積もり</th><th>区分</th></tr></thead><tbody>' +
        k.fam.map(function (f) { return '<tr><td class="nw">' + esc(f.k.name) + '</td><td>' + esc(f.k.zoku) + '</td><td class="nw">' + fDay(f.k.birth) + '（' + f.h.nenrei + '歳）</td><td class="n">' + yen(f.k.shotoku) + '</td><td>' + esc(f.h.label) + '</td></tr>'; }).join('') +
        '</tbody></table></div>';
    }
    h += '<h2>所得の見積もり</h2><table class="t kv"><tbody>' +
      '<tr><th>給与の収入</th><td class="n">' + yen(d.kyuyo) + '</td></tr><tr><th>給与所得</th><td class="n">' + yen(k.kyuS) + '</td></tr>' +
      '<tr><th>給与以外の所得</th><td class="n">' + yen(d.sonota) + (d.sonotaMemo ? '<div class="memo">' + esc(d.sonotaMemo) + '</div>' : '') + '</td></tr>' +
      '<tr><th>合計所得</th><td class="n"><b>' + yen(k.gokei) + '</b></td></tr></tbody></table>';
    h += '<h2>保険料</h2><table class="t kv"><tbody>' +
      [['一般の生命保険料（新）', d.ho.A], ['一般の生命保険料（旧）', d.ho.B], ['介護医療保険料', d.ho.C], ['個人年金保険料（新）', d.ho.D], ['個人年金保険料（旧）', d.ho.E],
        ['地震保険料', d.ho.jishin], ['社会保険料（本人が別に払った分）', d.ho.shakai], ['小規模企業共済等掛金', d.ho.kyosai]]
        .map(function (x) { return '<tr><th>' + x[0] + '</th><td class="n' + (x[1] ? '' : ' z') + '">' + yen(x[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
    var fuyo = {};
    k.fam.forEach(function (f) { if (['ippan', 'tokuteiFuyo', 'rojinDokyo', 'rojinSonota', 'under16'].indexOf(f.h.kubun) >= 0) fuyo[f.h.label] = (fuyo[f.h.label] || 0) + 1; });
    var fuyoText = Object.keys(fuyo).map(function (l) { return l + ' ' + fuyo[l] + '人'; }).join('、') || 'なし';
    h += '<h2>出てくる控除額（めやす）</h2><table class="t kv"><tbody>' +
      '<tr><th>基礎控除</th><td class="n">' + yen(k.kiso.gaku) + '</td></tr>' +
      '<tr><th>配偶者控除・配偶者特別控除</th><td class="n">' + (k.hai && k.hai.shurui ? esc(k.hai.shurui) + ' ' + yen(k.hai.gaku) : yen(0)) + '</td></tr>' +
      '<tr><th>特定親族特別控除</th><td class="n">' + yen(k.toku) + '</td></tr>' +
      '<tr><th>扶養する家族の区分</th><td>' + esc(fuyoText) + '<div class="memo">扶養控除の金額は、扶養控除等申告書の側で出します（このデモでは出していません）</div></td></tr>' +
      '<tr><th>生命保険料控除</th><td class="n">' + yen(k.sei.kei) + '</td></tr>' +
      '<tr><th>地震保険料控除</th><td class="n">' + yen(k.ji.kei) + '</td></tr>' +
      '<tr><th>社会保険料控除（本人が別に払った分）</th><td class="n">' + yen(d.ho.shakai) + '</td></tr>' +
      '<tr><th>小規模企業共済等掛金控除</th><td class="n">' + yen(d.ho.kyosai) + '</td></tr>' +
      '<tr><th>所得金額調整控除</th><td class="n">' + (k.tokurei ? yen(k.chosei) : '対象外') + '</td></tr>' +
      '</tbody></table><p class="small">見本のデータから、社員用の画面と同じ計算の部品（calc.js）で出しためやすです。</p>';
    h += diffTable(e);
    h += '<h2>版の履歴</h2><div class="tw"><table class="t"><thead><tr><th>版</th><th>作った人</th><th>理由</th><th>日時</th></tr></thead><tbody>' +
      e.ver.map(function (v) { return '<tr><td class="n">' + v.v + '</td><td class="nw">' + esc(v.by) + '</td><td>' + esc(v.reason) + '</td><td class="nw">' + fAt(v.at) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
    return h;
  }
  function diffTable(e) {
    var h = '<h2>去年との違い</h2>';
    if (!e.prev) return h + '<p>去年の申告はありません（今年からの人）。</p>';
    var d = e.d, p = e.prev;
    function haiS(x) { return x.hai ? x.hai.name : 'なし'; }
    function famS(x) { return x.kazoku.length ? x.kazoku.map(function (k) { return k.name + '（' + k.zoku + '）'; }).join('、') : 'なし'; }
    var rows = [
      ['住所', p.addr, d.addr],
      ['配偶者', haiS(p), haiS(d)],
      ['配偶者の所得の見積もり', p.hai ? yen(p.hai.shotoku) : '－', d.hai ? yen(d.hai.shotoku) : '－'],
      ['家族の人数（配偶者をのぞく）', p.kazoku.length + '人', d.kazoku.length + '人'],
      ['家族', famS(p), famS(d)],
      ['給与の収入の見積もり', yen(p.kyuyo), yen(d.kyuyo)],
      ['給与以外の所得', yen(p.sonota), yen(d.sonota)],
      ['障害の区分', p.shogai, d.shogai],
      ['一般の生命保険料（新）', yen(p.ho.A), yen(d.ho.A)],
      ['一般の生命保険料（旧）', yen(p.ho.B), yen(d.ho.B)],
      ['介護医療保険料', yen(p.ho.C), yen(d.ho.C)],
      ['個人年金保険料（新）', yen(p.ho.D), yen(d.ho.D)],
      ['地震保険料', yen(p.ho.jishin), yen(d.ho.jishin)],
      ['社会保険料（本人が別に払った分）', yen(p.ho.shakai), yen(d.ho.shakai)],
      ['小規模企業共済等掛金', yen(p.ho.kyosai), yen(d.ho.kyosai)]
    ];
    var n = rows.filter(function (r) { return r[1] !== r[2]; }).length;
    return h + '<p class="small">去年＝令和7年分の申告。違う行に色を付けています（' + n + '行）。</p><div class="tw"><table class="t"><thead><tr><th>項目</th><th>去年</th><th>今年</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr' + (r[1] !== r[2] ? ' class="diff"' : '') + '><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  // 右：紙のプレビュー（全員同じ見本の絵）
  function papers(e) {
    if (!e.d) return '';
    return '<h2>紙のプレビュー</h2><p class="small">見本の絵です。この人の内容ではなく、全員に同じ絵を出しています。</p>' +
      [1, 2, 3].map(function (i) { return '<figure class="paper"><img src="デモ出力/見本_紙' + i + '.png" alt="申告書の見本の絵（' + i + '枚目）" loading="lazy"><figcaption>' + i + '枚目（見本の絵）</figcaption></figure>'; }).join('');
  }

  // ======================================================================
  // 事務所：操作の記録
  // ======================================================================
  function visibleLogs() {
    var mine = {};
    if (S.role === 'shokuin') myCompanies().forEach(function (c) { mine[c.id] = 1; });
    return S.logs.map(function (l, i) { return { l: l, i: i }; }).filter(function (x) { return S.role === 'kanri' || (x.l.cid && mine[x.l.cid]); })
      .sort(function (a, b) { return a.l.at < b.l.at ? 1 : a.l.at > b.l.at ? -1 : b.i - a.i; }).map(function (x) { return x.l; });
  }
  function pgLog() {
    var all = visibleLogs(), F = UI.log;
    function uniq(f) { var o = {}; all.forEach(function (l) { var v = f(l); if (v) o[v] = 1; }); return Object.keys(o).sort(); }
    var cids = uniq(function (l) { return l.cid; }), whos = uniq(function (l) { return l.who; }), kinds = uniq(function (l) { return l.kind; });
    var rows = all.filter(function (l) { return (!F.cid || l.cid === F.cid) && (!F.who || l.who === F.who) && (!F.kind || l.kind === F.kind); });
    function sel(id, cur, list, label, show) { return '<label>' + label + '<select class="inp" id="' + id + '"><option value="">すべて</option>' + list.map(function (v) { return '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(show ? show(v) : v) + '</option>'; }).join('') + '</select></label>'; }
    var h = '<h1>操作の記録</h1>';
    if (S.role === 'shokuin') h += '<p class="small">事務所の職員の立場では、担当の会社の記録だけが出ます。</p>';
    h += '<p class="small">デモの中で行った操作も、ここに足されていきます（いちばん新しいものが上）。</p>';
    h += '<div class="filters">' + sel('l-cid', F.cid, cids, '会社', function (v) { return co(v) ? cname(co(v)) : v; }) + sel('l-who', F.who, whos, '人') + sel('l-kind', F.kind, kinds, '種類') + '<span class="cnt">' + rows.length + '行</span></div>';
    if (!rows.length) return h + box('当てはまる記録がありません。', true);
    h += '<div class="tw"><table class="t"><thead><tr><th>日時</th><th>だれが</th><th>立場</th><th>会社</th><th>社員</th><th>何をしたか</th></tr></thead><tbody>' +
      rows.map(function (l) {
        var c = l.cid ? co(l.cid) : null;
        var cc = c ? (canSee(c) ? '<a href="#/kaisha/' + c.id + '">' + esc(cname(c)) + '</a>' : esc(cname(c))) : '－';
        var ec = l.eno ? (c && c.detail && canSee(c) ? '<a href="#/shinkoku/' + c.id + '/' + l.eno + '">' + esc(l.eno + '　' + l.ename) + '</a>' : esc(l.eno + '　' + l.ename)) : '－';
        return '<tr><td class="nw">' + fAt(l.at) + '</td><td class="nw">' + esc(l.who) + '</td><td class="nw">' + esc(l.role) + '</td><td class="nw">' + cc + '</td><td class="nw">' + ec + '</td><td>' + esc(l.kind) + (l.memo ? '<span class="memo">（' + esc(l.memo) + '）</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }

  // ======================================================================
  // 事務所：職員の管理（管理者だけ）
  // ======================================================================
  function pgStaff() {
    var h = '<h1>職員の管理</h1><p class="small">「番号を見てよい」にした職員だけが、申告の確認の画面で「番号を全部見る」を押せます。上の「いまの立場」を事務所の職員（' + esc(staffName(SHOKUIN_ID)) + '）にすると確かめられます。</p>';
    h += '<div class="tw"><table class="t"><thead><tr><th>氏名</th><th>役割</th><th>担当の会社数</th><th>番号を見てよいか</th><th>二段階認証の設定</th><th>切り替え</th></tr></thead><tbody>' +
      S.staff.map(function (s) {
        var n = S.companies.filter(function (c) { return c.staff === s.id; }).length, n2 = S.companies.filter(function (c) { return c.sub === s.id; }).length;
        return '<tr><td class="nw">' + esc(s.name) + (s.id === KANRI_ID ? '<span class="tag">いま使っている人</span>' : '') + '</td><td>' + esc(s.role) + '</td><td class="n">主 ' + n + '社・副 ' + n2 + '社</td>' +
          '<td>' + (s.mn ? '<span class="tag tag-ok">見てよい</span>' : '<span class="tag">見てはいけない</span>') + '</td>' +
          '<td>' + (s.mfa === '設定済み' ? '設定済み' : '<span class="tag tag-warn">まだ</span>') + '</td>' +
          '<td><button type="button" class="btn btn-sub xs" data-act="mn-toggle" data-arg="' + s.id + '">' + (s.mn ? '見てはいけないにする' : '見てよいにする') + '</button></td></tr>';
      }).join('') + '</tbody></table></div><p class="small">二段階認証の設定は、このデモでは見せるだけです（切り替えはできません）。</p>';
    var M = UI.move, nm = M.from ? S.companies.filter(function (c) { return c.staff === M.from; }).length : 0;
    var okM = !!M.from && !!M.to && M.from !== M.to && nm > 0;
    var whyM = !M.from || !M.to ? '移す元と移す先を選びます' : M.from === M.to ? '元と先が同じ人です' : !nm ? '主担当の会社がありません' : '主担当だけを移します。副担当はそのままです';
    h += '<h2>担当をまとめて移す</h2><p class="small">退職や異動のときに、ある職員が主担当の会社を、別の職員へまとめて移します。1社ずつ替えるときは、会社の詳細の「担当を替える」を使います。</p>' +
      '<div class="filters"><label>移す元（いまの主担当）' + staffSel('m-from', M.from, '選んでください') + '</label><label>移す先' + staffSel('m-to', M.to, '選んでください') + '</label></div>' +
      '<div class="ops">' + opBtn('tanto-move', '', nm ? nm + '社の主担当を移す' : '主担当を移す', okM, whyM, { two: true, armed: nm + '社を移す（もう一度押すと移します）' }) + '</div>';
    return h;
  }

  // ======================================================================
  // 事務所：会社の登録（管理者だけ）
  // ======================================================================
  function pgToroku() {
    var h = '<h1>会社の登録</h1><p class="small">会社を登録できるのは、事務所の管理者だけです。会社番号は、事務所の顧問先の番号（OMSの会社番号）をそのまま使います。同じ番号は2回登録できません。登録すると、経理の担当者に招待が届く形です（デモでは送りません）。</p>';
    h += '<h2>1社ずつ登録する</h2><div class="filters">' +
      '<label>会社番号（OMS）<input class="inp" id="c-id" autocomplete="off" inputmode="numeric" placeholder="例：2010" style="width:8em"></label>' +
      '<label>会社名<input class="inp" id="c-name" autocomplete="off" placeholder="例：見本商事" style="width:16em"></label>' +
      '<label>締切<input class="inp" id="c-dead" type="date" value="2026-12-25"></label>' +
      '<label>主担当' + staffSel('c-staff', '', '選んでください') + '</label>' +
      '<label>副担当（1人まで）' + staffSel('c-sub', '', '置かない') + '</label></div>' +
      '<div class="filters" style="margin-top:0;border-top:0">' +
      '<label>経理の担当者（氏名）<input class="inp" id="c-k1" autocomplete="off" placeholder="例：経理 花子" style="width:12em"></label>' +
      '<label>経理のメール<input class="inp" id="c-m1" type="email" autocomplete="off" placeholder="例：keiri@mihon.example" style="width:18em"></label>' +
      '<label>経理の担当者 2人目（いれば）<input class="inp" id="c-k2" autocomplete="off" style="width:12em"></label>' +
      '<label>2人目のメール<input class="inp" id="c-m2" type="email" autocomplete="off" style="width:18em"></label>' +
      '<button type="button" class="btn btn-main" data-act="co-add">登録する</button></div><p class="err" id="c-err" role="alert"></p>';
    var I = UI.imp;
    h += '<h2>表でまとめて登録する</h2><p class="small">最初に100社、200社を入れるとき用です。1行に1社、カンマ区切りで「会社番号,会社名,締切,主担当,副担当,経理の氏名,経理のメール」の順に並べます。下には見本が入っています（わざと、登録できない行を2つ混ぜてあります）。</p>' +
      '<textarea class="inp" id="imp-text" rows="8" spellcheck="false" style="min-height:170px;font-size:14px">' + esc(I ? I.text : IMP_SAMPLE) + '</textarea>' +
      '<div class="ops"><div class="op"><button type="button" class="btn btn-sub" data-act="imp-check">中身を確かめる</button><p class="why">まだ登録はしません。先に、1行ずつ登録できるかを見ます</p></div></div>';
    if (I) {
      var okN = I.rows.filter(function (r) { return !r.er.length; }).length;
      h += '<div class="tw"><table class="t"><thead><tr><th>行</th><th>会社番号</th><th>会社名</th><th>締切</th><th>主担当</th><th>副担当</th><th>経理</th><th>結果</th></tr></thead><tbody>' +
        I.rows.map(function (r) {
          return '<tr><td class="n">' + r.line + '</td><td class="n">' + esc(r.o.id) + '</td><td class="nw">' + esc(r.o.name) + '</td><td class="nw">' + esc(r.o.deadline) + '</td><td class="nw">' + esc(r.raw[3] || '') + '</td><td class="nw">' + esc(r.raw[4] || '－') + '</td><td class="nw">' + esc(r.o.keiri) + '</td>' +
            '<td>' + (r.er.length ? '<span class="tag tag-red">登録できない</span> ' + esc(r.er.join('、')) : '<span class="tag tag-ok">登録できる</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="ops">' + opBtn('imp-go', '', '登録できる' + okN + '社を登録する', okN > 0, okN > 0 ? '登録できない行は入りません。直してから、もう一度確かめます' : '登録できる行がありません', { main: true, two: true, armed: okN + '社を登録する（もう一度押すと登録します）' }) + '</div>';
    }
    return h;
  }

  // ======================================================================
  // 事務所：年度（管理者だけ）
  // ======================================================================
  function pgNendo() {
    var total = 0;
    S.companies.forEach(function (c) { total += stat(c).total; });
    var h = '<h1>年度</h1><div class="tw"><table class="t auto"><thead><tr><th>年度</th><th>状態</th><th>会社数</th><th>社員数</th></tr></thead><tbody>' +
      '<tr><td>令和8年分</td><td><span class="tag tag-ok">受付中</span></td><td class="n">' + S.companies.length + '社</td><td class="n">' + total.toLocaleString('ja-JP') + '人</td></tr>' +
      '<tr><td>令和9年分</td><td><span class="tag">まだ開いていない</span></td><td class="n">－</td><td class="n">－</td></tr></tbody></table></div>';
    h += '<div class="ops"><div class="op" style="max-width:none"><button type="button" class="btn btn-main" data-act="nendo-info">新しい年度を開いて去年の内容を引き継ぐ</button><p class="why">デモでは、何を引き継ぐかの説明を出すだけです。年度は開きません。</p></div></div>';
    if (UI.nendo) {
      h += '<div class="res"><p><b>令和9年分を開くと、令和8年分の申告から次のものを引き継ぎます（デモのため、実際には開いていません）。</b></p></div>' +
        '<div class="two"><div><h3>引き継ぐもの</h3><table class="t"><tbody>' +
        ['氏名', '住所', '家族', '生年月日', '障害の区分', '保険の契約名', 'マイナンバー'].map(function (x) { return '<tr><td>' + x + '</td></tr>'; }).join('') +
        '</tbody></table></div><div><h3>引き継がないもの（毎年入れ直す）</h3><table class="t"><tbody>' +
        ['収入の金額（給与・給与以外の所得の見積もり）', '保険料の金額'].map(function (x) { return '<tr><td>' + x + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
    }
    return h;
  }

  // ======================================================================
  // 会社の経理の画面
  // ======================================================================
  function pgKStatus() {
    var c = co(KEIRI_CID), s = stat(c), F = UI.kst;
    var rows = c.emps.filter(function (e) { return !F || e.st === F; });
    var h = '<h1>提出の状況　' + esc(cname(c)) + '</h1><p class="small">締切：' + deadlineCell(c, s) + '　事務所の担当：' + esc(staffName(c.staff)) + '</p>';
    h += countsTable(s.k, 'k-filter-st');
    var mi = c.emps.filter(isMi), tk = mi.filter(canToku);
    h += '<h2>だれが出していないか</h2><div class="tw"><table class="t sumrow"><thead><tr><th>対象の社員</th><th>提出した人</th><th>まだの人</th><th>提出の割合</th></tr></thead><tbody><tr>' +
      '<td>' + s.elig + '<small>人</small></td><td>' + s.sub + '<small>人</small></td><td>' + mi.length + '<small>人</small></td><td>' + pct(s.rate) + '</td></tr></tbody></table></div>' +
      '<p class="small">まだの人＝未配布・配布済み・入力中・社員へ差し戻し（出し直し待ち）の人。対象外の人は数えません。</p>';
    h += '<div class="ops">' + opBtn('k-toku-all', '', 'まだの人' + tk.length + '人に催促を送る', tk.length > 0, tk.length > 0 ? '招待した人のうち、まだ出していない人に送ります（デモでは送りません）。未配布の人には、先に招待を出します' : '催促を送れる人がいません', { main: true, two: true, armed: tk.length + '人に催促を送る（もう一度押すと送ります）' }) + csvButtons() + '</div>' + csvArea();
    if (mi.length) {
      h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>状態</th><th>最後に動いた日</th><th>催促した回数</th><th>最後に催促した日</th><th>操作</th></tr></thead><tbody>' +
        mi.map(function (e) {
          var op = !e.zai ? '<span class="small">退職の印があります</span>' : e.st === 'mihaifu' ? '<span class="small">先に「招待」の画面でリンクを出します</span>' : '<button type="button" class="btn btn-sub xs" data-act="k-toku" data-arg="' + e.no + '">この人に催促を送る</button>';
          return '<tr><td class="n">' + e.no + '</td><td class="nw">' + esc(e.name) + (e.zai ? '' : '<span class="tag">退職</span>') + '</td><td>' + chip(e.st) + '</td><td class="nw">' + fDay(e.last) + '</td><td class="n">' + (e.toku || 0) + '回</td><td class="nw">' + (e.tokuAt ? fAt(e.tokuAt) : '－') + '</td><td>' + op + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } else h += box('まだの人はいません。全員が提出しています。');
    h += '<h2>全員の一覧</h2>';
    h += '<div class="filters"><label>状態<select class="inp" id="k-st"><option value="">すべて</option>' + ST_ORDER.map(function (k) { return '<option value="' + k + '"' + (F === k ? ' selected' : '') + '>' + ST[k] + '（' + s.k[k] + '人）</option>'; }).join('') + '</select></label><span class="cnt">' + rows.length + '人を表示</span></div>';
    if (!rows.length) return h + box('当てはまる社員がいません。', true);
    h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>状態</th><th>最後に動いた日</th><th>操作</th></tr></thead><tbody>' +
      rows.map(function (e) {
        var go = '#/keiri/shinkoku/' + e.no;
        var op = e.st === 'shainmodoshi' ? '<button type="button" class="btn btn-sub xs" data-act="k-resubmit" data-arg="' + e.no + '">社員が直して出し直した（デモ）</button>' : '';
        if (e.st === 'haifu' || e.st === 'nyuryoku') op = '<button type="button" class="btn btn-sub xs" data-act="k-submit" data-arg="' + e.no + '">社員が提出した（デモ）</button>';
        if (e.st === 'mihaifu') op = '<span class="small">先に「招待」の画面でリンクを出します</span>';
        return '<tr><td class="n">' + e.no + '</td><td class="nw"><a href="' + go + '">' + esc(e.name) + '</a>' + (e.zai ? '' : '<span class="tag">退職</span>') + '</td><td>' + chip(e.st) + '</td><td class="nw">' + fDay(e.last) + '</td><td>' + op + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }
  function pgKDaicho() {
    var c = co(KEIRI_CID);
    var h = '<h1>社員台帳　' + esc(cname(c)) + '</h1><p class="small">ここに入っている人に、招待リンクを出します。退職した人には退職の印を付けます。</p>';
    h += '<div class="form"><h3>1人追加する</h3><div class="filters" style="margin:6px 0 0;background:#fff">' +
      '<label>社員番号<input class="inp" id="a-no" autocomplete="off" placeholder="例：0025" style="width:8em"></label>' +
      '<label>氏名<input class="inp" id="a-name" autocomplete="off" placeholder="例：見本 十郎" style="width:12em"></label>' +
      '<label>生年月日<input class="inp" id="a-birth" type="date"></label>' +
      '<button type="button" class="btn btn-main" data-act="k-add">追加する</button></div><p class="err" id="a-err" role="alert"></p></div>';
    var I = UI.eimp;
    h += '<h2>表でまとめて入れる</h2><p class="small">社員が多い会社用です。給与ソフトや名簿から出した表を貼ります。1行に1人、カンマ区切りで「社員番号,氏名,生年月日」の順に並べます。生年月日は空でもかまいません。下には見本が入っています（わざと、入れられない行を2つ混ぜてあります）。</p>' +
      '<textarea class="inp" id="eimp-text" rows="8" spellcheck="false" style="min-height:170px;font-size:14px">' + esc(I ? I.text : EIMP_SAMPLE) + '</textarea>' +
      '<div class="ops"><div class="op"><button type="button" class="btn btn-sub" data-act="eimp-check">中身を確かめる</button><p class="why">まだ入れません。先に、1行ずつ入れられるかを見ます</p></div></div>';
    if (I) {
      var okN = I.rows.filter(function (r) { return !r.er.length; }).length;
      h += '<div class="tw"><table class="t"><thead><tr><th>行</th><th>社員番号</th><th>氏名</th><th>生年月日</th><th>結果</th></tr></thead><tbody>' +
        I.rows.map(function (r) {
          return '<tr><td class="n">' + r.line + '</td><td class="n">' + esc(r.no) + '</td><td class="nw">' + esc(r.name) + '</td><td class="nw">' + esc(r.birth || '－') + '</td>' +
            '<td>' + (r.er.length ? '<span class="tag tag-red">入れられない</span> ' + esc(r.er.join('、')) : '<span class="tag tag-ok">入れられる</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="ops">' + opBtn('eimp-go', '', '入れられる' + okN + '人を台帳に入れる', okN > 0, okN > 0 ? '入れられない行は入りません。直してから、もう一度確かめます。入れた人は「未配布」になります' : '入れられる行がありません', { main: true, two: true, armed: okN + '人を台帳に入れる（もう一度押すと入れます）' }) + '</div>';
    }
    h += '<h2>いまの台帳</h2>';
    h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>生年月日</th><th>在籍</th><th>状態</th><th>操作</th></tr></thead><tbody>' +
      c.emps.map(function (e) {
        return '<tr><td class="n">' + e.no + '</td><td class="nw">' + esc(e.name) + '</td><td class="nw">' + fDay(e.birth) + '</td><td>' + (e.zai ? '在籍' : '<span class="tag">退職</span>') + '</td><td>' + chip(e.st) + '</td>' +
          '<td><button type="button" class="btn btn-sub xs" data-act="k-retire" data-arg="' + e.no + '">' + (e.zai ? '退職の印を付ける' : '退職の印を外す') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }
  function pgKShotai() {
    var c = co(KEIRI_CID);
    var h = '<h1>招待　' + esc(cname(c)) + '</h1><p class="small">社員ごとに招待リンクを出します。リンクは見本の文字列で、このデモでは使えません。出すと、未配布の人は「配布済み」になります。メールアドレスのない人には、下の「配布用の紙」を刷って渡せます。</p>';
    h += shotaiOps(c);
    h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>状態</th><th>招待リンク</th><th>操作</th></tr></thead><tbody>' +
      c.emps.map(function (e) {
        var btn;
        if (!e.zai) btn = '<button type="button" class="btn btn-sub xs" disabled>招待リンクを出す</button><p class="why">退職の印が付いています</p>';
        else if (e.st === 'taishogai') btn = '<button type="button" class="btn btn-sub xs" disabled>招待リンクを出す</button><p class="why">対象外の人です</p>';
        else if (e.st === 'mihaifu') btn = '<button type="button" class="btn btn-main xs" data-act="k-invite" data-arg="' + e.no + '">招待リンクを出す</button>';
        else if (['haifu', 'nyuryoku', 'shainmodoshi'].indexOf(e.st) >= 0) btn = '<button type="button" class="btn btn-sub xs" data-act="k-invite" data-arg="' + e.no + '">出し直す</button>';
        else btn = '<button type="button" class="btn btn-sub xs" disabled>出し直す</button><p class="why">提出済みのため要りません</p>';
        var lk = linkOf(c, e);
        var link = lk ? '<input class="inp link" readonly value="' + esc(lk) + '" aria-label="' + esc(e.name) + 'の招待リンク（見本）">' : (e.st === 'mihaifu' ? 'まだ出していません' : '<span class="small">提出済みのため、リンクは閉じています</span>');
        return '<tr><td class="n">' + e.no + '</td><td class="nw">' + esc(e.name) + '</td><td>' + chip(e.st) + '</td><td>' + link + '</td><td>' + btn + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }
  // ---- 招待：リンクの見本・配布用の紙 ----
  var KAMI_ST = ['haifu', 'nyuryoku', 'shainmodoshi'];
  function seedToken(key) {
    var h = 2166136261, t = '', chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    for (var i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    for (i = 0; i < 10; i++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; t += chars.charAt((h >>> 8) % chars.length); }
    return t;
  }
  // その人の招待リンク（見本）。この画面で出した物があればそれ、最初から配布済みの人は決まった見本の文字
  function linkOf(c, e) {
    if (e.link) return e.link;
    if (e.zai && KAMI_ST.indexOf(e.st) >= 0) return 'https://nencho.example/s/' + c.id + '-' + e.no + '-' + seedToken(c.id + '/' + e.no);
    return '';
  }
  function kamiEmps(c) { return c.emps.filter(function (e) { return e.zai && KAMI_ST.indexOf(e.st) >= 0; }); }
  function jpDate(d) { var a = String(d || '').split('-'); return a.length === 3 ? a[0] + '年' + Number(a[1]) + '月' + Number(a[2]) + '日' : String(d || ''); }
  function shotaiOps(c) {
    var mi = c.emps.filter(function (e) { return e.zai && e.st === 'mihaifu'; }).length, km = kamiEmps(c).length;
    return '<div class="ops">' +
      '<div class="op"><button type="button" class="btn btn-main" data-act="k-invite-all"' + (mi ? '' : ' disabled') + '>まだ出していない' + mi + '人にまとめて出す</button>' + (mi ? '' : '<p class="why">全員に出してあります</p>') + '</div>' +
      '<div class="op">' + (km ? '<a class="btn btn-sub" href="#/keiri/shotai/kami">配布用の紙を出す（' + km + '人分）</a>' : '<button type="button" class="btn btn-sub" disabled>配布用の紙を出す</button><p class="why">リンクを出した人のうち、まだ提出していない人がいません</p>') + '</div>' +
      '</div>';
  }
  function pgKKami() {
    var c = co(KEIRI_CID), list = kamiEmps(c);
    var h = '<div class="noprint">' + crumb([['招待', '#/keiri/shotai'], ['配布用の紙']]) + '<h1>配布用の紙　' + esc(cname(c)) + '</h1>' +
      '<p class="small">リンクを出した人のうち、まだ提出していない' + list.length + '人分です。刷って切り分け、本人に渡します。QRコードをスマホで読むと、その人だけの入力の画面が開く想定です（見本のリンクなので、このデモでは開けません）。提出した人は、この紙から外れます。</p>' +
      '<div class="ops"><div class="op"><button type="button" class="btn btn-main" data-act="k-print"' + (list.length ? '' : ' disabled') + '>印刷する</button></div><div class="op"><a class="btn btn-sub" href="#/keiri/shotai">招待へ戻る</a></div></div></div>';
    if (!list.length) return h + box('紙に載せる人がいません。「招待」の画面でリンクを出すと、ここに出ます。', true);
    var qr = window.NenchoQR;
    h += '<div class="kami">' + list.map(function (e) {
      var lk = linkOf(c, e);
      return '<section class="kami-1"><div>' +
        '<p class="kami-co">' + esc(c.name) + '</p>' +
        '<p class="kami-t">年末調整の入力のお願い<span>令和8年分</span></p>' +
        '<p class="kami-n">' + esc(e.no) + '　' + esc(e.name) + ' 様</p>' +
        '<ol class="kami-ol"><li>スマホのカメラで、右のQRコードを読み取る</li><li>生年月日を入れて、本人の確認をする</li><li>質問に答えて「提出」を押す</li></ol>' +
        '<p class="kami-d">締切　' + esc(jpDate(c.deadline)) + '</p></div>' +
        '<div class="kami-qr">' + (qr ? qr.svg(lk, 4) : '') + '</div>' +
        '<p class="kami-l">パソコンで開くとき　' + esc(lk) + '<br>このQRコードとリンクは、あなた専用です。ほかの人に渡さないでください。（見本のため、このリンクは開けません）</p>' +
        '</section>';
    }).join('') + '</div>';
    return h;
  }
  // ---- 事務所：経理の担当者への招待 ----
  function keiriLinkOf(c, i) { return (c.klink && c.klink[i]) || 'https://nencho.example/k/' + c.id + '-' + i + '-' + seedToken('k/' + c.id + '/' + i); }
  function keiriInviteBlock(c) {
    var names = [c.keiri].concat(c.keiri2 ? [c.keiri2] : []), wait = !!c.keiriSt;
    var h = '<h2>経理の担当者への招待</h2><div class="tw"><table class="t"><thead><tr><th>氏名</th><th>状態</th><th>招待リンク</th><th>操作</th></tr></thead><tbody>' +
      names.map(function (nm, i) {
        var k = String(i + 1);
        var link = wait ? '<input class="inp link" readonly value="' + esc(keiriLinkOf(c, k)) + '" aria-label="' + esc(nm) + 'の招待リンク（見本）">' : '<span class="small">使用済みのため、リンクは閉じています</span>';
        var btn = wait ? '<button type="button" class="btn btn-sub xs" data-act="keiri-invite" data-arg="' + k + '">出し直す</button>' : '<button type="button" class="btn btn-sub xs" disabled>出し直す</button><p class="why">すでに入っています</p>';
        return '<tr><td class="nw">' + esc(nm) + '</td><td>' + (wait ? '招待を送った・まだ入っていない' : '入っている') + '</td><td>' + link + '</td><td>' + btn + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="small">会社を登録すると、経理の担当者にこのリンクがメールで届く想定です（デモでは送りません）。届いていないときは、このリンクを事務所から伝えるか、出し直します。経理の担当者はここから入り、社員台帳に社員を入れて、社員ごとの招待を出します。リンクは見本の文字列で、このデモでは使えません。</p>';
    return h;
  }
  function pgKModoshi() {
    var c = co(KEIRI_CID), rows = c.emps.filter(function (e) { return e.st === 'keirimodoshi'; });
    var h = '<h1>事務所からの差し戻し　' + esc(cname(c)) + '</h1><p class="small">事務所は社員へ直接は戻せません。理由を読んで「社員へ回す」と、社員へ差し戻しになります。経理で直せるものは、申告の確認の画面から「事務所へ送る」で戻せます。</p>';
    if (!rows.length) return h + box('いま、事務所からの差し戻しはありません。');
    h += '<div class="tw"><table class="t"><thead><tr><th>社員番号</th><th>氏名</th><th>どの項目か</th><th>理由</th><th>差し戻した人・日時</th><th>操作</th></tr></thead><tbody>' +
      rows.map(function (e) {
        var m = e.modoshi || { item: '－', reason: '－', by: '－', at: '' };
        return '<tr><td class="n">' + e.no + '</td><td class="nw"><a href="#/keiri/shinkoku/' + e.no + '">' + esc(e.name) + '</a></td><td class="nw">' + esc(m.item) + '</td><td>' + esc(m.reason) + '</td><td class="nw">' + esc(m.by) + '<br>' + fAt(m.at) + '</td>' +
          '<td>' + opBtn('k-mawasu', e.no, '社員へ回す', true, '', { main: true, xs: true, two: true, armed: '社員へ回す（もう一度押す）' }) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }

  // ======================================================================
  // 画面を描く
  // ======================================================================
  function render() {
    var p = route(), body;
    if (S.role === 'keiri') {
      if (p[0] !== 'keiri') body = deny('この画面は、会社の経理の立場では見られません。事務所の画面を見るときは、上の「いまの立場」を事務所に切り替えてください。', '#/keiri');
      else if (!p[1]) body = pgKStatus();
      else if (p[1] === 'daicho') body = pgKDaicho();
      else if (p[1] === 'shotai') body = p[2] === 'kami' ? pgKKami() : pgKShotai();
      else if (p[1] === 'modoshi') body = pgKModoshi();
      else if (p[1] === 'shinkoku' && p[2]) body = pgShinkoku(KEIRI_CID, p[2], 'keiri');
      else body = notFound('この画面はありません。');
    } else {
      if (!p[0] || p[0] === 'kaisha') body = p[1] ? pgKaisha(p[1]) : pgList();
      else if (p[0] === 'shinkoku' && p[1] && p[2]) body = pgShinkoku(p[1], p[2], 'office');
      else if (p[0] === 'kiroku') body = pgLog();
      else if (p[0] === 'toroku') body = S.role === 'kanri' ? pgToroku() : deny('会社の登録は、事務所の管理者だけが見られる画面です。', '#/kaisha');
      else if (p[0] === 'shokuin') body = S.role === 'kanri' ? pgStaff() : deny('職員の管理は、事務所の管理者だけが見られる画面です。', '#/kaisha');
      else if (p[0] === 'nendo') body = S.role === 'kanri' ? pgNendo() : deny('年度の画面は、事務所の管理者だけが見られる画面です。', '#/kaisha');
      else if (p[0] === 'keiri') body = deny('会社の経理の画面です。上の「いまの立場」を会社の経理に切り替えると見られます。', '#/kaisha');
      else body = notFound('この画面はありません。');
    }
    app.innerHTML = chrome(p) + '<main class="wrap">' + (UI.msg ? '<div class="res" role="status">' + esc(UI.msg) + '</div>' : '') + body + '</main>';
  }
  function redraw() { save(); render(); }

  // いま開いている申告の会社と社員
  function ctx() {
    var p = route();
    if (S.role === 'keiri') { var kc = co(KEIRI_CID); return { c: kc, e: p[1] === 'shinkoku' ? empOf(kc, p[2]) : null }; }
    var c = p[0] === 'shinkoku' ? co(p[1]) : (p[0] === 'kaisha' ? co(p[1]) : null);
    return { c: c, e: c && p[0] === 'shinkoku' ? empOf(c, p[2]) : null };
  }
  function formErr(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function val(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  function newVer(e, by, role, reason) { e.ver.push({ v: e.ver.length + 1, by: by, role: role, reason: reason, at: nowAt() }); }
  function linkFor(c, e) {
    var t = '', chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    for (var i = 0; i < 10; i++) t += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'https://nencho.example/s/' + c.id + '-' + e.no + '-' + t;
  }

  // ---- 操作 ----
  function run(act, arg) {
    var x = ctx(), c = x.c, e = x.e, m = me(), k;
    UI.msg = '';
    switch (act) {
      case 'disarm': UI.armed = null; render(); return;
      case 'reset':
        S = fresh(S.role); reindex();
        UI.mnShown = {}; UI.imp = null; UI.eimp = null; UI.csv = null; UI.move = { from: '', to: '' }; UI.form = null; UI.nendo = false; UI.list = { q: '', staff: '', late: false, sort: 'no', page: 1 }; UI.emp = { st: '', fl: false }; UI.log = { cid: '', who: '', kind: '' }; UI.kst = '';
        UI.msg = 'デモを最初の状態に戻しました。';
        redraw(); return;
      case 'page': UI.list.page = Math.max(1, Number(arg) || 1); updateList(true); return;
      case 'filter-st': UI.emp.st = arg; render(); return;
      case 'k-filter-st': UI.kst = arg; render(); return;
      case 'close-form': UI.form = null; render(); return;
      case 'nendo-info': UI.nendo = true; render(); return;

      // 事務所：会社の詳細
      case 'pdf':
        if (!c || !canSee(c)) return;
        k = 0;
        if (c.detail) c.emps.forEach(function (y) { if (y.st === 'kakutei') { y.st = 'shutsuryoku'; y.last = nowAt(); k++; } });
        else { k = c.counts.kakutei; c.counts.shutsuryoku += k; c.counts.kakutei = 0; }
        if (!k) return;
        addLog('PDFを作った', c, null, k + '人分');
        UI.msg = k + '人分を「出力済み」にしました（デモなので、PDFのファイルは出ません）。';
        redraw(); return;

      // 事務所：申告の確認
      case 'open-modoshi': case 'open-naosu':
        if (!e || e.st !== 'keirizumi') return;
        UI.form = act === 'open-modoshi' ? 'modoshi' : 'naosu'; render();
        var f = document.getElementById('form'); if (f) f.scrollIntoView({ block: 'nearest' });
        return;
      case 'kakutei':
        if (!e || e.st !== 'keirizumi') return;
        e.st = 'kakutei'; e.modoshi = null; e.last = nowAt(); UI.form = null;
        addLog('確定した', c, e);
        UI.msg = e.no + '　' + e.name + ' を確定しました。'; redraw(); return;
      case 'torikeshi':
        if (!e || S.role !== 'kanri' || (e.st !== 'kakutei' && e.st !== 'shutsuryoku')) return;
        e.st = 'keirizumi'; e.last = nowAt();
        addLog('確定を取り消した', c, e);
        UI.msg = '確定を取り消しました。「経理確認済み」に戻りました。'; redraw(); return;
      case 'do-modoshi':
        if (!e || e.st !== 'keirizumi') return;
        var item = val('f-item'), reason = val('f-reason');
        if (!item) return formErr('f-err', 'どの項目かを選んでください。');
        if (!reason) return formErr('f-err', '理由を書いてください。経理が読みます。');
        e.st = 'keirimodoshi'; e.last = nowAt();
        e.modoshi = { to: 'keiri', by: m.name, role: '事務所', item: item, reason: reason, at: e.last };
        addLog('経理へ差し戻した', c, e, item + '：' + reason);
        UI.form = null; UI.msg = '経理へ差し戻しました。経理の画面の「事務所からの差し戻し」に出ます。'; redraw(); return;
      case 'do-naosu':
        if (!e || e.st !== 'keirizumi') return;
        var key = val('f-field'), raw = val('f-value'), why = val('f-reason');
        var fd = NAOSU.filter(function (y) { return y.k === key; })[0];
        if (!fd) return formErr('f-err', '直す項目を選んでください。');
        var nv = fd.money ? toNum(raw) : raw;
        if (fd.money && (nv === null || nv > 100000000)) return formErr('f-err', '新しい値は、円の金額を数字で入れてください（例：48000）。');
        if (!fd.money && (!nv || nv.length > 100)) return formErr('f-err', '新しい値を入れてください（100文字まで）。');
        if (!why) return formErr('f-err', '理由を書いてください。');
        var before = fieldText(e, key);
        if (key === 'kyuyo' || key === 'sonota' || key === 'addr') e.d[key] = nv;
        else if (key === 'haiShotoku') e.d.hai.shotoku = nv;
        else e.d.ho[key] = nv;
        var after = fieldText(e, key);
        if (before === after) return formErr('f-err', 'いまと同じ値です。');
        newVer(e, m.name + '（事務所）', '事務所', '代わりに直す：' + fd.l + ' ' + before + ' → ' + after + '（' + why + '）');
        if (e.flags.indexOf('jimusho') < 0) e.flags.push('jimusho');
        e.last = nowAt();
        addLog('代わりに直した', c, e, fd.l + ' ' + before + ' → ' + after);
        UI.form = null; UI.msg = '版' + e.ver.length + 'を作りました。「事務所が直した」の印を付けました。'; redraw(); return;
      case 'mn-full':
        if (!e || !e.d || !m.mn || S.role === 'keiri') return;
        UI.mnShown[c.id + ':' + e.no] = true;
        addLog('番号を見た', c, e);
        UI.msg = '番号を見た記録を残しました（デモのため番号は表示しません）。'; redraw(); return;

      // 事務所：職員の管理
      case 'co-add':
        if (S.role !== 'kanri') return;
        var o1 = { id: half(val('c-id')), name: val('c-name'), deadline: val('c-dead'), staff: val('c-staff'), sub: val('c-sub'), keiri: val('c-k1'), mail: val('c-m1') };
        var k2 = val('c-k2'), m2 = val('c-m2'), e1 = checkCompany(o1);
        if ((k2 || m2) && (!k2 || !isMail(m2))) e1.push('2人目は、氏名とメールの両方を入れる');
        if (e1.length) return formErr('c-err', '登録できません：' + e1.join('、') + '。');
        o1.keiri2 = k2;
        var nc = addCompany(o1);
        addLog('会社を登録した', nc, null, '主担当：' + staffName(nc.staff) + (nc.sub ? '、副担当：' + staffName(nc.sub) : '') + '、経理：' + nc.keiri + (k2 ? '、' + k2 : ''));
        UI.msg = cname(nc) + ' を登録しました。経理の担当者に招待を送った形です（デモでは送りません）。';
        save(); UI.keep = true; location.hash = '#/kaisha/' + nc.id; return;
      case 'imp-check':
        if (S.role !== 'kanri') return;
        var txt = (document.getElementById('imp-text') || {}).value || '', seen = {}, rowsI = [];
        txt.split(/\r?\n/).forEach(function (ln, i) {
          if (!ln.trim()) return;
          var f = ln.split(/[,，\t]/).map(function (v) { return v.trim(); });
          if (i === 0 && !/^[\d０-９]+$/.test(f[0])) return;
          var st1 = staffByName(f[3]), st2 = f[4] ? staffByName(f[4]) : null;
          var o = { id: half(f[0] || ''), name: f[1] || '', deadline: (f[2] || '').replace(/\//g, '-'), staff: st1 ? st1.id : '', sub: st2 ? st2.id : '', subBad: !!f[4] && !st2, keiri: f[5] || '', mail: f[6] || '' };
          var er = checkCompany(o, seen); seen[o.id] = 1;
          rowsI.push({ line: i + 1, raw: f, o: o, er: er });
        });
        if (!rowsI.length) { UI.imp = null; UI.msg = '読める行がありませんでした。1行に1社、カンマ区切りで入れてください。'; render(); return; }
        UI.imp = { text: txt, rows: rowsI }; render(); return;
      case 'imp-go':
        if (S.role !== 'kanri' || !UI.imp) return;
        k = 0;
        UI.imp.rows.forEach(function (r) { if (!r.er.length && !co(r.o.id)) { addCompany(r.o); k++; } });
        if (!k) return;
        addLog('会社をまとめて登録した', null, null, k + '社');
        UI.imp = null; UI.list.sort = 'no';
        UI.msg = k + '社を登録しました。会社の一覧に「新しく登録」の印で出ます。それぞれの経理の担当者に招待を送った形です（デモでは送りません）。'; redraw(); return;
      case 'tanto-save':
        if (S.role !== 'kanri' || !c) return;
        var ns = val('t-staff'), nb = val('t-sub');
        if (!staffOf(ns)) return formErr('t-err', '主担当を選んでください。');
        if (ns === nb) return formErr('t-err', '主担当と副担当が同じ人です。');
        if (ns === c.staff && nb === (c.sub || '')) return formErr('t-err', 'いまの担当と同じです。');
        var before = tantoText(c);
        c.staff = ns; c.sub = nb;
        addLog('担当を替えた', c, null, before + ' → ' + tantoText(c));
        UI.msg = cname(c) + ' の担当を替えました（' + before + ' → ' + tantoText(c) + '）。'; redraw(); return;
      case 'tanto-move':
        if (S.role !== 'kanri') return;
        var mf = UI.move.from, mt = UI.move.to;
        if (!staffOf(mf) || !staffOf(mt) || mf === mt) return;
        k = 0;
        S.companies.forEach(function (y) { if (y.staff === mf) { y.staff = mt; if (y.sub === mt) y.sub = ''; k++; } });
        if (!k) return;
        addLog('担当をまとめて移した', null, null, staffName(mf) + ' → ' + staffName(mt) + '（' + k + '社）');
        UI.move = { from: '', to: '' };
        UI.msg = staffName(mf) + ' が主担当だった' + k + '社を、' + staffName(mt) + ' へ移しました。'; redraw(); return;
      case 'mn-toggle':
        if (S.role !== 'kanri') return;
        var s = staffOf(arg); if (!s) return;
        s.mn = !s.mn;
        addLog('番号を見てよいを変えた', null, null, s.name + '：' + (s.mn ? '見てよいにした' : '見てはいけないにした'));
        UI.msg = s.name + ' を「' + (s.mn ? '番号を見てよい' : '番号を見てはいけない') + '」にしました。'; redraw(); return;

      // 会社の経理
      case 'k-send':
        if (S.role !== 'keiri' || !e || (e.st !== 'teishutsu' && e.st !== 'keirimodoshi')) return;
        e.st = 'keirizumi'; e.modoshi = null; e.last = nowAt(); UI.form = null;
        addLog('事務所へ送った', c, e);
        UI.msg = '事務所へ送りました。状態が「経理確認済み」になりました。'; redraw(); return;
      case 'k-open-modoshi':
        if (S.role !== 'keiri' || !e || (e.st !== 'teishutsu' && e.st !== 'keirimodoshi')) return;
        UI.form = 'kmodoshi'; render();
        var f2 = document.getElementById('form'); if (f2) f2.scrollIntoView({ block: 'nearest' });
        return;
      case 'k-do-modoshi':
        if (S.role !== 'keiri' || !e || (e.st !== 'teishutsu' && e.st !== 'keirimodoshi')) return;
        var it2 = val('f-item'), rs2 = val('f-reason');
        if (!it2) return formErr('f-err', 'どの項目かを選んでください。');
        if (!rs2) return formErr('f-err', '理由を書いてください。社員が読みます。');
        e.st = 'shainmodoshi'; e.last = nowAt();
        e.modoshi = { to: 'shain', by: m.name, role: '会社の経理', item: it2, reason: rs2, at: e.last };
        addLog('社員へ差し戻した', c, e, it2 + '：' + rs2);
        UI.form = null; UI.msg = '社員へ差し戻しました。'; redraw(); return;
      case 'k-mawasu':
        if (S.role !== 'keiri') return;
        var em = empOf(c, arg); if (!em || em.st !== 'keirimodoshi') return;
        var old = em.modoshi || { item: 'その他', reason: '' };
        em.st = 'shainmodoshi'; em.last = nowAt();
        em.modoshi = { to: 'shain', by: m.name, role: '会社の経理', item: old.item, reason: '事務所から：' + old.reason, at: em.last };
        addLog('社員へ回した', c, em, old.item);
        UI.msg = em.no + '　' + em.name + ' を社員へ回しました（社員へ差し戻し）。'; redraw(); return;
      case 'k-submit':
        if (S.role !== 'keiri') return;
        var es = empOf(c, arg); if (!es || (es.st !== 'haifu' && es.st !== 'nyuryoku')) return;
        var rs = rngOf(Number(String(c.id) + String(es.no)) || 1);
        es.d = makeData(rs, es.birth, es.name.split(' ')[0], isWoman(es.name));
        es.prev = makePrev(rs, es.d);
        es.st = 'teishutsu'; es.modoshi = null;
        newVer(es, es.name + '（本人）', '社員', '最初の提出（デモ）');
        es.last = nowAt();
        addLog('提出した', c, es, 'デモ', { name: es.name, role: '社員' });
        UI.msg = es.no + '　' + es.name + ' が提出した形にしました。「提出済み」になりました。名前を押すと申告の中身を確かめられます。'; redraw(); return;
      case 'k-resubmit':
        if (S.role !== 'keiri') return;
        var er = empOf(c, arg); if (!er || er.st !== 'shainmodoshi') return;
        er.st = 'teishutsu'; er.modoshi = null;
        newVer(er, er.name + '（本人）', '社員', '差し戻しを受けて出し直し（デモ）');
        er.last = nowAt();
        addLog('出し直した', c, er, er.ver.length + 'つ目の版（デモ）', { name: er.name, role: '社員' });
        UI.msg = er.no + '　' + er.name + ' が出し直した形にしました。「提出済み」（版' + er.ver.length + '）になりました。'; redraw(); return;
      case 'csv':
        if (!c || !c.detail || (S.role !== 'keiri' && !canSee(c))) return;
        var cv = csvOf(c, arg), fn = 'nencho_' + c.id + (arg === 'mi' ? '_まだの人_' : '_提出の状況_') + TODAY + '.csv';
        if (!cv.n) { UI.csv = null; UI.msg = 'まだの人がいないので、書き出す行がありません。'; render(); return; }
        download(fn, cv.text);
        UI.csv = { name: fn, text: cv.text, n: cv.n };
        addLog('CSVを出した', c, null, (arg === 'mi' ? 'まだの人だけ ' : '全員 ') + cv.n + '人');
        redraw(); return;
      case 'csv-close': UI.csv = null; render(); return;
      case 'k-toku':
        if (S.role !== 'keiri') return;
        var et = empOf(c, arg); if (!et || !canToku(et)) return;
        et.toku = (et.toku || 0) + 1; et.tokuAt = nowAt();
        addLog('催促を送った', c, et, et.toku + '回目');
        UI.msg = et.no + '　' + et.name + ' に催促を送った形にしました（' + et.toku + '回目。デモでは送りません）。'; redraw(); return;
      case 'k-toku-all':
        if (S.role !== 'keiri') return;
        k = 0;
        c.emps.forEach(function (y) { if (canToku(y)) { y.toku = (y.toku || 0) + 1; y.tokuAt = nowAt(); k++; } });
        if (!k) return;
        addLog('催促をまとめて送った', c, null, k + '人');
        UI.msg = 'まだの人' + k + '人に催促を送った形にしました（デモでは送りません）。回数と日時は下の表に残ります。'; redraw(); return;
      case 'k-invite':
        if (S.role !== 'keiri') return;
        var ei = empOf(c, arg); if (!ei || !ei.zai || ['mihaifu', 'haifu', 'nyuryoku', 'shainmodoshi'].indexOf(ei.st) < 0) return;
        var first = ei.st === 'mihaifu';
        ei.link = linkFor(c, ei);
        if (first) ei.st = 'haifu';
        ei.last = nowAt();
        addLog(first ? '招待リンクを出した' : '招待リンクを出し直した', c, ei);
        UI.msg = ei.no + '　' + ei.name + ' の招待リンクを' + (first ? '出しました。「配布済み」になりました。' : '出し直しました（前のリンクは使えなくなる想定です）。'); redraw(); return;
      case 'k-invite-all':
        if (S.role !== 'keiri') return;
        k = 0;
        c.emps.forEach(function (y) { if (y.zai && y.st === 'mihaifu') { y.link = linkFor(c, y); y.st = 'haifu'; y.last = nowAt(); k++; } });
        if (!k) return;
        addLog('招待リンクを出した', c, null, k + '人分');
        UI.msg = k + '人に招待リンクを出しました。「配布済み」になりました。メールアドレスのない人には「配布用の紙」を刷って渡せます。'; redraw(); return;
      case 'k-print':
        if (S.role !== 'keiri') return;
        k = kamiEmps(c).length;
        if (!k) return;
        addLog('配布用の紙を出した', c, null, k + '人分'); save();
        window.print(); return;
      case 'keiri-invite':
        if ((S.role !== 'kanri' && S.role !== 'shokuin') || !c || !canSee(c) || !c.keiriSt) return;
        var kn = arg === '2' ? c.keiri2 : c.keiri; if (!kn || (arg !== '1' && arg !== '2')) return;
        if (!c.klink) c.klink = {};
        c.klink[arg] = 'https://nencho.example/k/' + c.id + '-' + arg + '-' + linkFor(c, { no: '' }).slice(-10);
        addLog('経理への招待リンクを出し直した', c, null, kn);
        UI.msg = kn + ' さんへの招待リンクを出し直しました（前のリンクは使えなくなる想定です。デモでは送りません）。'; redraw(); return;
      case 'k-retire':
        if (S.role !== 'keiri') return;
        var et = empOf(c, arg); if (!et) return;
        et.zai = !et.zai;
        addLog(et.zai ? '退職の印を外した' : '退職の印を付けた', c, et);
        UI.msg = et.no + '　' + et.name + ' の退職の印を' + (et.zai ? '外しました。' : '付けました。'); redraw(); return;
      case 'eimp-check':
        if (S.role !== 'keiri') return;
        var et2 = (document.getElementById('eimp-text') || {}).value || '', seenE = {}, rowsE = [];
        et2.split(/\r?\n/).forEach(function (ln, i) {
          if (!ln.trim()) return;
          var f = ln.split(/[,，\t]/).map(function (v) { return v.trim().replace(/^"|"$/g, ''); });
          if (i === 0 && !/^[\d０-９]+$/.test(f[0])) return;
          var no2 = half(f[0] || ''), er2 = [], bd2 = half(f[2] || '').replace(/\//g, '-');
          if (!/^\d{1,6}$/.test(no2)) er2.push('社員番号は数字6けたまで');
          else {
            if (no2.length < 4) no2 = pad(no2, 4);
            if (empOf(c, no2)) er2.push('社員番号 ' + no2 + ' はもう台帳にあります');
            else if (seenE[no2]) er2.push('同じ社員番号がこの表に2回あります');
            seenE[no2] = 1;
          }
          if (!f[1] || f[1].length > 40) er2.push('氏名がない（40文字まで）');
          if (bd2 && !/^\d{4}-\d{2}-\d{2}$/.test(bd2)) er2.push('生年月日は 1988-04-12 の形で');
          rowsE.push({ line: i + 1, no: no2, name: f[1] || '', birth: bd2, er: er2 });
        });
        if (!rowsE.length) { UI.eimp = null; UI.msg = '読める行がありませんでした。1行に1人、カンマ区切りで入れてください。'; render(); return; }
        UI.eimp = { text: et2, rows: rowsE }; render(); return;
      case 'eimp-go':
        if (S.role !== 'keiri' || !UI.eimp) return;
        k = 0;
        UI.eimp.rows.forEach(function (r) {
          if (r.er.length || empOf(c, r.no)) return;
          c.emps.push({ no: r.no, name: r.name, birth: r.birth, zai: true, st: 'mihaifu', flags: [], last: nowAt(), ver: [], mn4: '', d: null, prev: null, modoshi: null, link: '', note: 'デモの中で、表から入れた人です。' });
          k++;
        });
        if (!k) return;
        c.emps.sort(function (a, b) { return a.no < b.no ? -1 : 1; });
        addLog('社員をまとめて追加した', c, null, k + '人');
        UI.eimp = null;
        UI.msg = k + '人を台帳に入れました（未配布）。「招待」の画面でリンクを出すと、配布済みになります。'; redraw(); return;
      case 'k-add':
        if (S.role !== 'keiri') return;
        var no = half(val('a-no')), nm = val('a-name'), bd = val('a-birth');
        if (!/^\d{1,6}$/.test(no)) return formErr('a-err', '社員番号は数字で入れてください（6けたまで）。');
        if (no.length < 4) no = pad(no, 4);
        if (empOf(c, no)) return formErr('a-err', '社員番号 ' + no + ' はもう使われています。');
        if (!nm || nm.length > 40) return formErr('a-err', '氏名を入れてください（40文字まで）。');
        if (bd && !/^\d{4}-\d{2}-\d{2}$/.test(bd)) return formErr('a-err', '生年月日の形が読めません。');
        var ne = { no: no, name: nm, birth: bd, zai: true, st: 'mihaifu', flags: [], last: nowAt(), ver: [], mn4: '', d: null, prev: null, modoshi: null, link: '', note: 'デモの中で追加した人です。' };
        c.emps.push(ne);
        c.emps.sort(function (a, b) { return a.no < b.no ? -1 : 1; });
        addLog('社員を追加した', c, ne);
        UI.msg = no + '　' + nm + ' を台帳に追加しました（未配布）。'; redraw(); return;
    }
  }

  // 会社の一覧の表だけを描き直す（絞り込みの入力中に、入力欄の文字が消えないように）
  function updateList(scroll) {
    var el = document.getElementById('clist');
    if (!el) { render(); return; }
    el.innerHTML = listArea();
    if (scroll) el.scrollIntoView({ block: 'start' });
  }

  // ---- できごと ----
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) {
      var tr = ev.target.closest ? ev.target.closest('tr[data-go]') : null;
      if (tr && !ev.target.closest('a,button,input,select,textarea')) location.hash = tr.getAttribute('data-go');
      return;
    }
    if (t.disabled) return;
    if (t.tagName === 'A') ev.preventDefault();
    var act = t.getAttribute('data-act'), arg = t.getAttribute('data-arg') || '', two = t.getAttribute('data-two');
    if (two === 'arm') { UI.armed = act + (arg ? ':' + arg : ''); UI.msg = ''; render(); return; }
    UI.armed = null;
    run(act, arg);
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target, id = t.id;
    if (id === 'role') {
      S.role = t.value; save();
      UI.armed = null; UI.form = null; UI.msg = ''; UI.list.page = 1; UI.list.staff = ''; UI.emp = { st: '', fl: false }; UI.log = { cid: '', who: '', kind: '' };
      if (location.hash === home()) render(); else location.hash = home();
      return;
    }
    if (id === 'f-staff') { UI.list.staff = t.value; UI.list.page = 1; updateList(); return; }
    if (id === 'f-late') { UI.list.late = t.checked; UI.list.page = 1; updateList(); return; }
    if (id === 'f-sort') { UI.list.sort = t.value; UI.list.page = 1; updateList(); return; }
    if (id === 'e-st') { UI.emp.st = t.value; render(); return; }
    if (id === 'e-fl') { UI.emp.fl = t.checked; render(); return; }
    if (id === 'k-st') { UI.kst = t.value; render(); return; }
    if (id === 'm-from') { UI.move.from = t.value; UI.armed = null; render(); return; }
    if (id === 'm-to') { UI.move.to = t.value; UI.armed = null; render(); return; }
    if (id === 'l-cid') { UI.log.cid = t.value; render(); return; }
    if (id === 'l-who') { UI.log.who = t.value; render(); return; }
    if (id === 'l-kind') { UI.log.kind = t.value; render(); return; }
    if (id === 'f-field') {
      var x = ctx(), cur = document.getElementById('f-cur');
      if (cur) cur.textContent = t.value && x.e ? 'いまの値：' + fieldText(x.e, t.value) : '';
    }
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'q') { UI.list.q = ev.target.value; UI.list.page = 1; updateList(); }
  });
  window.addEventListener('hashchange', function () {
    var p = route();
    UI.armed = null; UI.form = null; UI.csv = null;
    if (UI.keep) UI.keep = false; else UI.msg = '';
    if (p[0] !== 'kaisha' || !p[1]) UI.emp = { st: '', fl: false };
    render();
    window.scrollTo(0, 0);
  });

  if (!location.hash) {
    try { history.replaceState(null, '', location.pathname + location.search + home()); } catch (e) { location.hash = home(); }
  }
  render();
})();
