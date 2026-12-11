// 年末調整アプリ 計算の部品（令和8年分）
// 数字の出典：手元の申告書（令和8年12月年末調整用）と国税庁「令和8年分 年末調整のしかた」
// ブラウザでは window.Nencho、Node では module.exports で使う
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Nencho = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MAN = 10000;
  var NENBUN = 2026; // 令和8年

  // ---- 給与の収入 → 給与所得 ----
  function kyuyoShotoku(a) {
    a = Math.floor(Number(a) || 0);
    if (a <= 740999) return 0;
    if (a <= 2190999) return a - 740000;
    if (a <= 2192999) return 1451000;
    if (a <= 2195999) return 1453000;
    if (a <= 2199999) return 1456000;
    var b = Math.floor(a / 4 / 1000) * 1000;
    if (a <= 3599999) return Math.floor(b * 2.8 - 80000);
    if (a <= 6599999) return Math.floor(b * 3.2 - 440000);
    if (a <= 8499999) return Math.floor(a * 0.9 - 1100000);
    return a - 1950000;
  }

  // ---- 給与以外の所得（かんたん計算。公的年金はデモ未対応で、所得額を直接入れてもらう） ----
  // items: [{type:'jigyo'|'fudosan'|'zatsu'|'haito'|'joto', shunyu, keihi} | {type:'ichiji', shunyu, keihi} | {type:'chokusetsu', shotoku}]
  function sonotaShotoku(items) {
    var total = 0;
    (items || []).forEach(function (it) {
      var s = Number(it.shunyu) || 0, k = Number(it.keihi) || 0;
      if (it.type === 'ichiji') total += Math.max(0, Math.floor((s - k - 500000) / 2));
      else if (it.type === 'chokusetsu') total += Number(it.shotoku) || 0;
      else total += s - k;
    });
    return Math.max(0, Math.floor(total));
  }

  // ---- 基礎控除 ----
  // 戻り値 { gaku, kubun1:'A'|'B'|'C'|null, hantei:0..8（様式のチェック欄の上からの番号）|-1 }
  function kisoKojo(gokei) {
    var t = [
      [489 * MAN, 104 * MAN, 'A'], [655 * MAN, 67 * MAN, 'A'], [900 * MAN, 62 * MAN, 'A'],
      [950 * MAN, 62 * MAN, 'B'], [1000 * MAN, 62 * MAN, 'C'], [2350 * MAN, 62 * MAN, null],
      [2400 * MAN, 48 * MAN, null], [2450 * MAN, 32 * MAN, null], [2500 * MAN, 16 * MAN, null]
    ];
    for (var i = 0; i < t.length; i++) if (gokei <= t[i][0]) return { gaku: t[i][1], kubun1: t[i][2], hantei: i };
    return { gaku: 0, kubun1: null, hantei: -1 };
  }

  // ---- 年齢（その年の12月31日時点。1月1日生まれは前日に年を取るので1つ上に数える） ----
  function nenrei(birth, nen) {
    nen = nen || NENBUN;
    var p = String(birth).split('-').map(Number);
    if (p.length < 3 || !p[0]) return null;
    var afterJan1 = (p[1] > 1) || (p[1] === 1 && p[2] > 1);
    return nen + 1 - p[0] - (afterJan1 ? 1 : 0);
  }

  // ---- 配偶者控除・配偶者特別控除 ----
  var HAI_TABLE = {
    A: { 1: 48, 2: 38, 3: 38, dan: [36, 31, 26, 21, 16, 11, 6, 3] },
    B: { 1: 32, 2: 26, 3: 26, dan: [24, 21, 18, 14, 11, 8, 4, 2] },
    C: { 1: 16, 2: 13, 3: 13, dan: [12, 11, 9, 7, 6, 4, 2, 1] }
  };
  var HAI_DAN = [100, 105, 110, 115, 120, 125, 130, 133]; // 万円以下
  // 戻り値 { kubun2:1..4|null, shurui:'配偶者控除'|'配偶者特別控除'|null, gaku, danIndex, doitsuSeikei, riyu }
  function haigushaKojo(honninShotoku, haiShotoku, haiNenrei) {
    var k1 = kisoKojo(honninShotoku).kubun1;
    var doitsu = haiShotoku <= 62 * MAN; // 同一生計配偶者（障害者控除・所得金額調整控除の判定に使う）
    var kubun2 = null, dan = -1;
    if (haiShotoku <= 62 * MAN) kubun2 = haiNenrei >= 70 ? 1 : 2;
    else if (haiShotoku <= 95 * MAN) kubun2 = 3;
    else if (haiShotoku <= 133 * MAN) {
      kubun2 = 4;
      for (var i = 0; i < HAI_DAN.length; i++) if (haiShotoku <= HAI_DAN[i] * MAN) { dan = i; break; }
    }
    if (!k1) return { kubun2: null, shurui: null, gaku: 0, danIndex: -1, doitsuSeikei: doitsu, riyu: '本人の所得が1,000万円を超えるため' };
    if (!kubun2) return { kubun2: null, shurui: null, gaku: 0, danIndex: -1, doitsuSeikei: false, riyu: '配偶者の所得が133万円を超えるため' };
    var man = kubun2 === 4 ? HAI_TABLE[k1].dan[dan] : HAI_TABLE[k1][kubun2];
    return { kubun2: kubun2, shurui: kubun2 <= 2 ? '配偶者控除' : '配偶者特別控除', gaku: man * MAN, danIndex: dan, doitsuSeikei: doitsu, riyu: '' };
  }

  // ---- 特定親族特別控除 ----
  var TOKU = [[85, 63], [90, 61], [95, 51], [100, 41], [105, 31], [110, 21], [115, 11], [120, 6], [123, 3]];
  function tokuteiShinzokuKojo(shotoku) {
    if (shotoku <= 62 * MAN) return 0;
    for (var i = 0; i < TOKU.length; i++) if (shotoku <= TOKU[i][0] * MAN) return TOKU[i][1] * MAN;
    return 0;
  }

  // ---- 親族の区分 ----
  // p: { birth, shotoku, seikei(生計を一に), senjusha(専従者), hokaNoHito(他の人が扶養に入れている),
  //      dokyoSonzoku(本人か配偶者の父母・祖父母で同居), kaigai, kaigaiJiyu:'ryugaku'|'shogai'|'sokin38'|'nashi' }
  // ---- 年の途中で亡くなった人の年齢（亡くなった日の時点。誕生日の前日に年を取る数え方は同じ） ----
  function nenreiAt(birth, hi) {
    var b = String(birth).split('-').map(Number), d = String(hi).split('-').map(Number);
    if (b.length < 3 || !b[0] || d.length < 3 || !d[0]) return null;
    var t = new Date(Date.UTC(d[0], d[1] - 1, d[2] + 1));
    var y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, dd = t.getUTCDate();
    return y - b[0] - ((m < b[1] || (m === b[1] && dd < b[2])) ? 1 : 0);
  }
  // 亡くなった日として使えるか（その年の日付だけ）
  function shiboOk(shibo, nen) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(shibo || '')) && Number(String(shibo).slice(0, 4)) === (nen || NENBUN);
  }

  // 戻り値 { kubun, label, ran, riyu, nenrei }
  //   kubun: 'taishogai'|'d_ran'|'under16'|'ippan'|'tokuteiFuyo'|'tokuteiShinzoku'|'rojinDokyo'|'rojinSonota'
  function shinzokuHantei(p, nen) {
    var age = shiboOk(p.shibo, nen) ? nenreiAt(p.birth, p.shibo) : nenrei(p.birth, nen), s = Number(p.shotoku) || 0;
    function out(kubun, label, ran, riyu) { return { kubun: kubun, label: label, ran: ran, riyu: riyu || '', nenrei: age }; }
    if (!p.seikei) return out('taishogai', '対象外', null, '生計を一にしていないため');
    if (p.senjusha) return out('taishogai', '対象外', null, '事業の専従者として給与を受けているため');
    if (p.hokaNoHito) return out('d_ran', '他の人が控除を受ける', '扶養控除等申告書のD欄', '同じ人についての控除（扶養控除・特定親族特別控除）は、1人しか受けられないため');
    if (age === null) return out('taishogai', '対象外', null, '生年月日が未入力');
    if (p.kaigai && age >= 30 && age < 70 && (!p.kaigaiJiyu || p.kaigaiJiyu === 'nashi'))
      return out('taishogai', '対象外', null, '海外に住む30〜69歳は、留学・障害者・年38万円以上の送金のどれかが必要なため');
    if (age < 16) {
      if (s <= 62 * MAN) return out('under16', '16歳未満の扶養親族', '扶養控除等申告書の住民税の欄', '所得税の扶養控除はないが、住民税のために書く');
      return out('taishogai', '対象外', null, '所得が62万円を超えるため');
    }
    if (age >= 19 && age < 23) {
      if (s <= 62 * MAN) return out('tokuteiFuyo', '特定扶養親族', '扶養控除等申告書のB欄', '');
      if (s <= 123 * MAN) return out('tokuteiShinzoku', '特定親族', '特定親族特別控除申告書', '所得が62万円超123万円以下の19〜22歳');
      return out('taishogai', '対象外', null, '所得が123万円を超えるため');
    }
    if (s > 62 * MAN) return out('taishogai', '対象外', null, '所得が62万円を超えるため');
    if (age >= 70) return p.dokyoSonzoku
      ? out('rojinDokyo', '老人扶養親族（同居老親等）', '扶養控除等申告書のB欄', '')
      : out('rojinSonota', '老人扶養親族（その他）', '扶養控除等申告書のB欄', '');
    return out('ippan', '一般の扶養親族', '扶養控除等申告書のB欄', '');
  }
  // 23歳未満の扶養親族か（所得金額調整控除・生命保険の特例の判定）
  function is23MimanFuyo(p, nen) {
    var h = shinzokuHantei(p, nen);
    return h.nenrei !== null && h.nenrei < 23 && ['under16', 'ippan', 'tokuteiFuyo'].indexOf(h.kubun) >= 0;
  }

  // ---- 障害者の区分 ----
  // techo: 'shintai'|'seishin'|'ryoiku'|'sensho'|'genbaku'|'netakiri'|'nintei'|'jiriben'
  // tokyu: 身体=1..6、精神=1..3、療育='judo'|'sonota'、戦傷='tokubetsu'|'sonota'、認定='tokubetsu'|'ippan'
  function shogaiKubun(techo, tokyu) {
    switch (techo) {
      case 'shintai': return Number(tokyu) <= 2 ? 'tokubetsu' : 'ippan';
      case 'seishin': return Number(tokyu) === 1 ? 'tokubetsu' : 'ippan';
      case 'ryoiku': return tokyu === 'judo' ? 'tokubetsu' : 'ippan';
      case 'sensho': return tokyu === 'tokubetsu' ? 'tokubetsu' : 'ippan';
      case 'nintei': return tokyu === 'tokubetsu' ? 'tokubetsu' : 'ippan';
      case 'genbaku': case 'netakiri': case 'jiriben': return 'tokubetsu';
      default: return null;
    }
  }

  // ---- 寡婦・ひとり親 ----
  // p: { kekkon:'ari'|'mikon'|'rikon'|'shibetsu'|'fumei', gokeiShotoku, jijitsukon, koAri(条件に合う子), seibetsu:'f'|'m', fuyoShinzokuAri(子以外) }
  function kafuHitorioya(p) {
    if (p.kekkon === 'ari') return { kubun: null, riyu: '配偶者がいるため' };
    if (p.gokeiShotoku > 500 * MAN) return { kubun: null, riyu: '合計所得が500万円を超えるため' };
    if (p.jijitsukon) return { kubun: null, riyu: '事実婚の相手がいるため' };
    if (p.koAri) return { kubun: 'hitorioya', riyu: '' };
    if (p.seibetsu !== 'f') return { kubun: null, riyu: '子がいない男性は対象外' };
    if (p.kekkon === 'shibetsu' || p.kekkon === 'fumei') return { kubun: 'kafu', riyu: '' };
    if (p.kekkon === 'rikon' && p.fuyoShinzokuAri) return { kubun: 'kafu', riyu: '' };
    return { kubun: null, riyu: p.kekkon === 'rikon' ? '離婚で扶養親族がいないため' : '未婚で子がいないため' };
  }

  // ---- 勤労学生 ----
  function kinroGakusei(gokeiShotoku, kinroIgaiShotoku) {
    return gokeiShotoku <= 89 * MAN && (kinroIgaiShotoku || 0) <= 10 * MAN;
  }

  // ---- 所得金額調整控除（めやす。実際の計算は会社） ----
  function choseiKojo(kyuyoShunyu) {
    if (kyuyoShunyu <= 850 * MAN) return 0;
    return Math.ceil((Math.min(kyuyoShunyu, 1000 * MAN) - 850 * MAN) * 0.1);
  }

  // ---- 生命保険料控除 ----
  function shiki1(x) { return x <= 20000 ? x : x <= 40000 ? Math.ceil(x / 2 + 10000) : x <= 80000 ? Math.ceil(x / 4 + 20000) : 40000; }
  function shiki2(x) { return x <= 30000 ? x : x <= 60000 ? Math.ceil(x / 2 + 15000) : x <= 120000 ? Math.ceil(x / 4 + 30000) : 60000; }
  function shiki3(x) { return x <= 25000 ? x : x <= 50000 ? Math.ceil(x / 2 + 12500) : x <= 100000 ? Math.ceil(x / 4 + 25000) : 50000; }
  // in: { A(新・一般), B(旧・一般), C(介護医療), D(新・年金), E(旧・年金), tokurei(23歳未満の扶養親族あり) }
  // out: 様式の欄の記号どおり { A,B,C,D,E, m1,m2,m3,m4,m5, i(㋑), ro(㋺), m6,m7,m8, ha(㋩), kei, tokurei }
  function seimeiKojo(v) {
    var A = v.A || 0, B = v.B || 0, C = v.C || 0, D = v.D || 0, E = v.E || 0;
    var tokurei = !!v.tokurei && A > 0;
    var o = { A: A, B: B, C: C, D: D, E: E, tokurei: tokurei, m1: null, m2: null, m4: null, m5: null };
    o.m3 = shiki3(B);
    if (tokurei) { o.m2 = shiki2(A); o.m5 = Math.min(o.m2 + o.m3, 60000); o.i = o.m5; }
    else { o.m1 = shiki1(A); o.m4 = Math.min(o.m1 + o.m3, 40000); o.i = Math.max(o.m3, o.m4); }
    o.ro = shiki1(C);
    o.m6 = shiki1(D); o.m7 = shiki3(E); o.m8 = Math.min(o.m6 + o.m7, 40000); o.ha = Math.max(o.m7, o.m8);
    o.kei = Math.min(o.i + o.ro + o.ha, 120000);
    return o;
  }

  // ---- 地震保険料控除 ----
  function jishinKojo(jishin, kyuChoki) {
    var b = Math.min(jishin || 0, 50000);
    var c0 = kyuChoki || 0;
    var c = c0 <= 10000 ? c0 : Math.min(Math.ceil(c0 / 2 + 5000), 15000);
    return { B: jishin || 0, C: c0, bGaku: b, cGaku: c, kei: Math.min(b + c, 50000) };
  }

  // ---- 住所 → 市区町村（住民税の届け先）----
  // 戻り値 { shiku:'千代田区', madoguchi:'千代田区役所', ate:'千代田区長' }。読み取れないときは null
  var SEIREI = ['札幌市','仙台市','さいたま市','千葉市','横浜市','川崎市','相模原市','新潟市','静岡市','浜松市','名古屋市','京都市','大阪市','堺市','神戸市','岡山市','広島市','北九州市','福岡市','熊本市'];
  // 名前の中に「市」「郡」が入っている市（区切りを間違えやすい）
  var SHI_REIGAI = ['市川市','市原市','四日市市','廿日市市','野々市市','郡山市','郡上市','小郡市','蒲郡市','大和郡山市'];
  function shikuchoson(addr) {
    var a = String(addr || '').replace(/[\s　]/g, '');
    a = a.replace(/^〒?\d{3}-?\d{4}/, '');
    a = a.replace(/^(東京都|北海道|京都府|大阪府|.{2,3}県)/, '');
    if (!a) return null;
    var shi = null, i, m;
    for (i = 0; i < SHI_REIGAI.length; i++) if (a.indexOf(SHI_REIGAI[i]) === 0) shi = SHI_REIGAI[i];
    if (!shi) {
      var pos = { shi: a.indexOf('市'), ku: a.indexOf('区'), gun: a.indexOf('郡') };
      var first = null;
      ['shi', 'ku', 'gun'].forEach(function (k) { if (pos[k] > 0 && (first === null || pos[k] < pos[first])) first = k; });
      if (first === 'gun') {
        m = a.match(/^.+?郡(.+?[町村])/);
        if (!m) return null;
        return { shiku: m[1], madoguchi: m[1] + '役場', ate: m[1] + '長' };
      }
      if (first === 'ku') {
        m = a.match(/^(.+?区)/);
        return { shiku: m[1], madoguchi: m[1] + '役所', ate: m[1] + '長' };
      }
      if (first === 'shi') shi = a.slice(0, pos.shi + 1);
      else {
        m = a.match(/^(.+?[町村])/);
        if (!m) return null;
        return { shiku: m[1], madoguchi: m[1] + '役場', ate: m[1] + '長' };
      }
    }
    if (SEIREI.indexOf(shi) >= 0) {
      m = a.slice(shi.length).match(/^(.+?区)/);
      if (m) return { shiku: shi + m[1], madoguchi: m[1] + '役所（' + shi + '）', ate: shi + '長' };
    }
    return { shiku: shi, madoguchi: shi + '役所', ate: shi + '長' };
  }

  // ---- 番号の検算（けた数と検査用の数字）----
  // 個人番号（マイナンバー）12けた。最後の1けたが検査用
  function kojinBangoOk(s) {
    s = String(s || '');
    if (!/^\d{12}$/.test(s)) return false;
    var sum = 0;
    for (var n = 1; n <= 11; n++) { var d = Number(s.charAt(11 - n)); sum += d * (n <= 6 ? n + 1 : n - 5); }
    var r = sum % 11;
    return Number(s.charAt(11)) === (r <= 1 ? 0 : 11 - r);
  }
  // 法人番号 13けた。最初の1けたが検査用
  function hojinBangoOk(s) {
    s = String(s || '');
    if (!/^\d{13}$/.test(s)) return false;
    var sum = 0;
    for (var n = 1; n <= 12; n++) { var d = Number(s.charAt(13 - n)); sum += d * (n % 2 === 1 ? 1 : 2); }
    return Number(s.charAt(0)) === 9 - (sum % 9);
  }


  return {
    shikuchoson: shikuchoson, kojinBangoOk: kojinBangoOk, hojinBangoOk: hojinBangoOk,
    NENBUN: NENBUN, MAN: MAN,
    kyuyoShotoku: kyuyoShotoku, sonotaShotoku: sonotaShotoku, kisoKojo: kisoKojo, nenrei: nenrei, nenreiAt: nenreiAt, shiboOk: shiboOk,
    haigushaKojo: haigushaKojo, tokuteiShinzokuKojo: tokuteiShinzokuKojo,
    shinzokuHantei: shinzokuHantei, is23MimanFuyo: is23MimanFuyo, shogaiKubun: shogaiKubun,
    kafuHitorioya: kafuHitorioya, kinroGakusei: kinroGakusei, choseiKojo: choseiKojo,
    shiki1: shiki1, shiki2: shiki2, shiki3: shiki3, seimeiKojo: seimeiKojo, jishinKojo: jishinKojo
  };
});
