// 年末調整アプリ 進行・保存・判定の呼び出し
// 答えは S.d に入れ、localStorage にだけ保存する（外へは送らない）
// 判定はいつも答えから作り直す（derive）。前の答えを直すと、後ろの判定も自動で変わる
(function () {
  'use strict';
  var N = window.Nencho, Q = window.NenchoQ, F = window.NenchoForms;
  var T = Q.T, g = Q.g, base = Q.base, yen = Q.yen, esc = Q.esc, box = Q.box;
  var MAN = 10000;
  var PARAM = new URLSearchParams(location.search);
  var SV = PARAM.get('e') || '';        // 社員用URLの合言葉（あるときは、会社の情報と提出先がサーバーになる）
  var PRINT = PARAM.get('print') || ''; // サーバーが PDF を作るときだけ使う
  var KEY = 'nencho-r8-demo-v1' + (SV ? ':' + SV.slice(0, 12) : '');
  var KEY_K = 'nencho-kaisha-v1';   // 会社の情報（担当の人が最初に1回入れる。答えを消しても残す）
  var S = load();
  var K = SV || PRINT ? {} : loadK();
  var MN = {};                      // 個人番号。画面を開いている間だけ持つ（端末に保存しない）
  function X() { return { kaisha: K, mn: MN }; }
  function loadK() {
    var k = {};
    try { k = JSON.parse(localStorage.getItem(KEY_K)) || {}; } catch (e) { k = {}; }
    // 配られたリンク（#k=…）に会社の情報が入っていれば取り込む
    try {
      var m = String(location.hash || '').match(/[#&]k=([^&]+)/);
      if (m) {
        var o = JSON.parse(decodeURIComponent(m[1])), n = {};
        ['mei', 'hojin', 'addr', 'zeimusho'].forEach(function (f) { if (typeof o[f] === 'string') n[f] = o[f].slice(0, 200); });
        k = n;
        localStorage.setItem(KEY_K, JSON.stringify(k));
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (e2) { /* 読めないリンクは無視する */ }
    return k;
  }
  function saveK() { try { localStorage.setItem(KEY_K, JSON.stringify(K)); } catch (e) { /* なし */ } }
  function kaishaSet() { return !!(K && K.mei); }
  var app = document.getElementById('app');

  // ---- 保存 ----
  function blank() { return { v: 1, cur: 'start', ret: false, d: {} }; }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && s.d) return s; } catch (e) { /* 壊れていたら最初から */ }
    return blank();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できない環境でも動かす */ } }
  function setP(path, val) {
    var p = path.split('.'), o = S.d;
    for (var i = 0; i < p.length - 1; i++) {
      if (o[p[i]] === undefined || o[p[i]] === null) o[p[i]] = /^\d+$/.test(p[i + 1]) && p[0] === 'shinzoku' && i === 0 ? [] : {};
      o = o[p[i]];
    }
    o[p[p.length - 1]] = val;
  }
  function num(x) { return Math.max(0, Math.floor(Number(x) || 0)); }

  // ---- 答え → 判定のまとめ ----
  function incCalc(o) {
    var inc = (o && o.inc) || {}, items = [];
    if (inc.sonotaAri === 'yes') {
      Q.SONOTA.forEach(function (t) {
        var x = (inc.sonota || {})[t.k];
        if (!x || !x.on) return;
        if (t.direct) items.push({ type: 'chokusetsu', shotoku: num(x.shotoku) });
        else items.push({ type: t.k, shunyu: num(x.shunyu), keihi: num(x.keihi) });
      });
    }
    var kyuyo = num(inc.kyuyo);
    return { kyuyo: kyuyo, kyuyoShotoku: N.kyuyoShotoku(kyuyo), sonota: N.sonotaShotoku(items) };
  }
  function shogaiOf(o) {
    var s = (o && o.shogai) || {};
    if (!s.techo || s.techo === 'none') return null;
    if (Q.TOKYU[s.techo] && !s.tokyu) return null;
    return N.shogaiKubun(s.techo, s.tokyu);
  }
  function shogaiText(o) {
    var s = (o && o.shogai) || {};
    return Q.techoLabel(s.techo) + (s.tokyu ? ' ' + Q.tokyuLabel(s.techo, s.tokyu) : '');
  }
  var FUYO_KUBUN = ['under16', 'ippan', 'tokuteiFuyo', 'rojinDokyo', 'rojinSonota'];

  function derive(S) {
    var d = S.d, D = {};
    var nyu = d.nyu || {}, ho = d.honnin || {};

    // 本人
    var hi = incCalc(ho);
    var kake = nyu.kakemochi === 'yes' ? num(nyu.kakemochiGaku) : 0;
    var kyuyoTotal = hi.kyuyo + kake;
    var hon = {
      shimei: ho.shimei || '', kana: ho.kana || '', zip: ho.zip || '', addr: ho.addr || '', birth: ho.birth,
      age: ho.birth ? N.nenrei(ho.birth) : null,
      kyuyo: hi.kyuyo, kakemochi: kake, kyuyoTotal: kyuyoTotal, kyuyoShotoku: N.kyuyoShotoku(kyuyoTotal), sonota: hi.sonota
    };
    hon.gokei = hon.kyuyoShotoku + hon.sonota;
    hon.yakusho = N.shikuchoson(ho.addr);
    hon.shogai = shogaiOf(ho);
    hon.shogaiText = shogaiText(ho);
    if (ho.haigu === 'ari') hon.kafu = { kubun: null, riyu: '配偶者がいるため' };
    else if (ho.kekkon) hon.kafu = N.kafuHitorioya({ kekkon: ho.kekkon, gokeiShotoku: hon.gokei, jijitsukon: ho.jijitsukon === 'yes', koAri: ho.koAri === 'yes', seibetsu: ho.seibetsu, fuyoShinzokuAri: ho.fuyoAri === 'yes' });
    else hon.kafu = null;
    hon.gakusei = ho.gakusei;
    hon.gakuseiOk = !!(ho.gakusei && ho.gakusei !== 'no' && N.kinroGakusei(hon.gokei, hon.sonota));
    D.honnin = hon;
    D.kiso = N.kisoKojo(hon.gokei);

    // 配偶者
    D.haigu = null;
    if (ho.haigu === 'ari') {
      var hg = d.haigu || {}, gi = incCalc(hg);
      var H = {
        shimei: hg.shimei || '', kana: hg.kana || '', birth: hg.birth, zokuLabel: '配偶者',
        shibo: N.shiboOk(hg.shibo) ? hg.shibo : '',
        age: hg.birth ? (N.shiboOk(hg.shibo) ? N.nenreiAt(hg.birth, hg.shibo) : N.nenrei(hg.birth)) : null,
        kyuyo: gi.kyuyo, kyuyoShotoku: gi.kyuyoShotoku, sonota: gi.sonota, shotoku: gi.kyuyoShotoku + gi.sonota,
        eligible: hg.seikei !== 'no' && hg.senjusha !== 'yes' && hg.hoka !== 'yes',
        riyuNg: hg.seikei === 'no' ? '同じ家計で暮らしていないため' : hg.senjusha === 'yes' ? '事業専従者として給与をもらっているため' : hg.hoka === 'yes' ? 'ほかの人の扶養に入っているため' : '',
        kaigai: hg.kaigai === 'yes', sokin: num(hg.sokin)
      };
      H.res = H.eligible ? N.haigushaKojo(hon.gokei, H.shotoku, H.age || 0) : null;
      H.shogai = H.res && H.res.doitsuSeikei ? shogaiOf(hg) : null;
      H.shogaiText = shogaiText(hg);
      H.dokyoShogai = H.shogai === 'tokubetsu' && (hg.shogai || {}).dokyo === 'yes';
      D.haigu = H;
    }

    // 親族
    D.shinzoku = [];
    var list = (d.fuyo || {}).ari === 'yes' ? (d.shinzoku || []) : [];
    list.forEach(function (x, i) {
      x = x || {};
      var si = incCalc(x);
      var P = {
        i: i, shimei: x.shimei || '', kana: x.kana || '', birth: x.birth, zoku: x.zoku,
        zokuLabel: Q.zokuLabel(x.zoku), zokuFull: Q.zokuLabel(x.zoku, true),
        shibo: N.shiboOk(x.shibo) ? x.shibo : '',
        age: x.birth ? (N.shiboOk(x.shibo) ? N.nenreiAt(x.birth, x.shibo) : N.nenrei(x.birth)) : null,
        kyuyo: si.kyuyo, kyuyoShotoku: si.kyuyoShotoku, sonota: si.sonota, shotoku: si.kyuyoShotoku + si.sonota,
        kaigai: x.kaigai === 'yes', kaigaiJiyu: x.kaigaiJiyu
      };
      var p = {
        birth: x.birth, shibo: P.shibo, shotoku: P.shotoku, seikei: x.seikei !== 'no', senjusha: x.senjusha === 'yes', hokaNoHito: x.hoka === 'yes',
        dokyoSonzoku: Q.OYA.indexOf(x.zoku) >= 0 && x.dokyo === 'yes', kaigai: x.kaigai === 'yes', kaigaiJiyu: x.kaigaiJiyu
      };
      if (x.zoku === 'gai') {
        P.h0 = P.h = { kubun: 'taishogai', label: '対象外', ran: null, riyu: '親族の範囲外のため', nenrei: P.age };
        P.u23 = false;
      } else {
        P.h0 = N.shinzokuHantei(Object.assign({}, p, { kaigai: false }));
        P.h = N.shinzokuHantei(p);
        P.u23 = N.is23MimanFuyo(p);
      }
      P.tokuGaku = P.h.kubun === 'tokuteiShinzoku' ? N.tokuteiShinzokuKojo(P.shotoku) : 0;
      P.shogai = FUYO_KUBUN.indexOf(P.h.kubun) >= 0 ? shogaiOf(x) : null;
      P.shogaiText = shogaiText(x);
      P.dokyoShogai = P.shogai === 'tokubetsu' && (x.shogai || {}).dokyo === 'yes';
      // ②（令和9年分 扶養控除等申告書）用：年齢は令和9年12月31日で数え直す。所得は今年の見込みをそのまま使う
      // 今年亡くなった人は、来年分の申告書には書かない
      P.h9 = x.zoku === 'gai' ? P.h : P.shibo ? { kubun: 'taishogai', label: '対象外', ran: null, riyu: '今年亡くなったため、来年分の申告書には書きません', nenrei: P.age } : N.shinzokuHantei(p, 2027);
      P.shogai9 = P.shibo ? null : shogaiOf(x);
      P.dokyo9 = P.shogai9 === 'tokubetsu' && (x.shogai || {}).dokyo === 'yes';
      D.shinzoku.push(P);
    });

    // ② に書く人の仕分け
    var R9 = { haiguA: false, B: [], U16: [], other: [] };
    if (D.haigu && !D.haigu.shibo && D.haigu.eligible && hon.gokei <= 900 * MAN && D.haigu.shotoku <= 95 * MAN) R9.haiguA = true;
    D.shinzoku.forEach(function (P) {
      var k = P.h9.kubun;
      if (['ippan', 'tokuteiFuyo', 'rojinDokyo', 'rojinSonota'].indexOf(k) >= 0) R9.B.push(P);
      else if (k === 'tokuteiShinzoku' && P.shotoku <= 100 * MAN) R9.B.push(P);
      else if (k === 'under16') R9.U16.push(P);
      else if (k === 'd_ran') R9.other.push(P);
    });
    D.r9 = R9;
    hon.setainushi = ho.setainushi; hon.setaiName = ho.setaiName || ''; hon.setaiZoku = ho.setaiZoku || '';
    hon.haiguAri = ho.haigu === 'ari';

    // 所得金額調整控除
    var C = { taisho: hon.kyuyo > 850 * MAN, cands: [], sel: null, gaku: 0 };
    if (C.taisho) {
      if (hon.shogai === 'tokubetsu') C.cands.push({ key: 'r0', req: 0, label: 'あなた自身が特別障害者', person: null, jijitsu: 'あなた：' + hon.shogaiText });
      if (D.haigu && D.haigu.res && D.haigu.res.doitsuSeikei && D.haigu.shogai === 'tokubetsu')
        C.cands.push({ key: 'r1', req: 1, label: '同じ家計の配偶者（' + D.haigu.shimei + 'さん）が特別障害者', person: D.haigu, jijitsu: D.haigu.shimei + '：' + D.haigu.shogaiText });
      D.shinzoku.forEach(function (P) {
        if (P.shogai === 'tokubetsu') C.cands.push({ key: 'r2:' + P.i, req: 2, label: '扶養親族（' + P.shimei + 'さん）が特別障害者', person: P, jijitsu: P.shimei + '：' + P.shogaiText });
      });
      D.shinzoku.forEach(function (P) {
        if (P.u23) C.cands.push({ key: 'r3:' + P.i, req: 3, label: '23歳未満の扶養親族がいる（' + P.shimei + 'さん・' + P.age + '歳）', person: P });
      });
      var sel = (d.chosei || {}).sel;
      C.cands.forEach(function (x) { if (x.key === sel) C.sel = x; });
      C.gaku = C.sel ? N.choseiKojo(hon.kyuyo) : 0;
    }
    D.chosei = C;

    // 保険
    var hk = d.hoken || {}, types = hk.types || [];
    var has = function (t) { return types.indexOf(t) >= 0 && types.indexOf('nashi') < 0; };
    var SM = { rows: { ippan: [], kaigo: [], nenkin: [] }, ng: [] };
    ['ippan', 'kaigo', 'nenkin'].forEach(function (t) {
      if (!has(t)) return;
      (hk[t] || []).forEach(function (c, i) {
        c = c || {};
        var ok = t === 'nenkin' ? (c.ukeZoku === 'honnin' || c.ukeZoku === 'haigu') : (c.ukeZoku && c.ukeZoku !== 'tanin');
        var nm = (c.kaisha || Q.LIFE_NAME[t] + (i + 1));
        if (c.ukeZoku && !ok) { SM.ng.push(nm + '（受取人が条件外）'); return; }
        if (!ok || !num(c.gaku)) return;
        SM.rows[t].push({
          t: t, i: i, kaisha: c.kaisha || '', shurui: c.shurui || '', kikan: c.kikan || '', keiyakusha: c.keiyakusha || '',
          uketorinin: c.uketorinin || '', zokuLabel: Q.ukeLabel(c.ukeZoku), shinkyu: t === 'kaigo' ? null : (c.shinkyu || 'shin'), gaku: num(c.gaku), kaishi: c.kaishi
        });
      });
    });
    function sum(l, f) { return l.reduce(function (a, c) { return a + (f(c) ? c.gaku : 0); }, 0); }
    var u23 = D.shinzoku.filter(function (P) { return P.u23; });
    SM.u23 = u23.length > 0;
    SM.r = N.seimeiKojo({
      A: sum(SM.rows.ippan, function (c) { return c.shinkyu === 'shin'; }), B: sum(SM.rows.ippan, function (c) { return c.shinkyu === 'kyu'; }),
      C: sum(SM.rows.kaigo, function () { return true; }),
      D: sum(SM.rows.nenkin, function (c) { return c.shinkyu === 'shin'; }), E: sum(SM.rows.nenkin, function (c) { return c.shinkyu === 'kyu'; }),
      tokurei: SM.u23
    });
    SM.tokureiPerson = u23[0] || null;
    SM.any = SM.rows.ippan.length + SM.rows.kaigo.length + SM.rows.nenkin.length > 0;
    D.seimei = SM;

    var JS = { rows: [], ng: [] };
    if (has('jishin')) (hk.jishin || []).forEach(function (c, i) {
      c = c || {};
      if (c.taisho === 'no') { JS.ng.push((c.kaisha || '地震保険' + (i + 1)) + '（対象の建物・家財でない）'); return; }
      if (!num(c.gaku)) return;
      JS.rows.push({ kaisha: c.kaisha || '', shurui: c.shurui || '', kikan: c.kikan || '', keiyakusha: c.keiyakusha || '', kyojusha: c.kyojusha || '', kubun: c.kubun || 'jishin', gaku: num(c.gaku) });
    });
    JS.r = N.jishinKojo(sum(JS.rows, function (c) { return c.kubun !== 'kyuchoki'; }), sum(JS.rows, function (c) { return c.kubun === 'kyuchoki'; }));
    JS.any = JS.rows.length > 0;
    D.jishin = JS;

    var SH = { rows: [], ng: [] };
    if (has('shakai')) (hk.shakai || []).forEach(function (c, i) {
      c = c || {};
      if (c.dare === 'tenbiki') { SH.ng.push(Q.shakaiLabel(c.shurui) + '（家族の年金から天引き）'); return; }
      if (!num(c.gaku)) return;
      SH.rows.push({ shurui: c.shurui, shuruiLabel: Q.shakaiLabel(c.shurui), shiharaisaki: c.shiharaisaki || '', dareName: c.dare === 'kazoku' ? (c.dareName || '') : hon.shimei, dare: c.dare, gaku: num(c.gaku) });
    });
    SH.total = sum(SH.rows, function () { return true; });
    SH.any = SH.rows.length > 0;
    D.shakai = SH;

    var QK = { v: [0, 1, 2, 3].map(function (i) { return has('shokibo') ? num((hk.shokibo || {})[i]) : 0; }) };
    QK.total = QK.v.reduce(function (a, b) { return a + b; }, 0);
    QK.any = QK.total > 0;
    D.shokibo = QK;

    D.checklist = checklist(d, D);
    D.kakutei = kakutei(d, D);
    return D;
  }

  // ---- 出す物の一覧 ----
  function checklist(d, D) {
    var L = [], nyu = d.nyu || {};
    L.push({ t: '③ 基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書', n: 'このアプリで印刷。全員が出します' });
    if (D.seimei.any || D.jishin.any || D.shakai.any || D.shokibo.any) L.push({ t: '④ 保険料控除申告書', n: 'このアプリで印刷' });
    L.push({ t: '② 令和9年分 扶養控除等（異動）申告書', n: 'このアプリで印刷。全員が出します' });
    if (nyu.tochu === 'zenshoku') L.push({ t: '前の勤め先の令和8年分 給与所得の源泉徴収票' + (nyu.zen && nyu.zen.kaisha ? '（' + nyu.zen.kaisha + '）' : ''), n: '' });
    ['ippan', 'kaigo', 'nenkin'].forEach(function (t) {
      D.seimei.rows[t].forEach(function (c) {
        if (c.shinkyu === 'kyu' && c.gaku <= 9000) L.push({ t: c.kaisha + '（' + Q.LIFE_NAME[t] + '）の控除証明書', n: '旧の契約で年9,000円以下なので不要', skip: true });
        else L.push({ t: c.kaisha + '（' + Q.LIFE_NAME[t] + '）の控除証明書', n: '' });
      });
    });
    D.jishin.rows.forEach(function (c) { L.push({ t: c.kaisha + '（地震保険）の控除証明書', n: '' }); });
    D.shakai.rows.forEach(function (c) {
      if (c.shurui === 'kokunen' || c.shurui === 'kikin') L.push({ t: c.shuruiLabel + 'の控除証明書（' + c.dareName + 'さんの分）', n: '' });
      else L.push({ t: c.shuruiLabel + '（' + c.dareName + 'さんの分）', n: '証明書は不要。金額が分かる物を手元に', skip: true });
    });
    D.shokibo.v.forEach(function (v, i) { if (v) L.push({ t: Q.SHOKIBO[i] + 'の払込証明書', n: '' }); });
    var j = d.jutaku || {};
    if (j.ari === 'yes' && j.ichinenme === 'no') {
      L.push({ t: '税務署から届いた「給与所得者の住宅借入金等特別控除申告書」（令和8年分）', n: '書き方は申告書の裏面で。このデモでは計算しません' });
      L.push({ t: '金融機関の「住宅取得資金に係る借入金の年末残高等証明書」', n: '' });
    }
    if (D.haigu && D.haigu.eligible && D.haigu.kaigai) L.push({ t: '配偶者（' + D.haigu.shimei + 'さん）の親族関係書類・送金関係書類', n: '海外に住んでいるため' });
    D.shinzoku.forEach(function (P) {
      if (!P.kaigai || P.h.kubun === 'taishogai' || P.h.kubun === 'd_ran') return;
      var t = P.shimei + 'さんの親族関係書類・送金関係書類';
      if (P.age >= 30 && P.age < 70) {
        if (P.kaigaiJiyu === 'ryugaku') t += '・留学ビザ等書類';
        if (P.kaigaiJiyu === 'sokin38') t += '・38万円送金書類';
      }
      L.push({ t: t, n: '海外に住んでいるため' });
    });
    if (D.honnin.gakusei === 'senshu' && D.honnin.gakuseiOk) L.push({ t: '学校の証明書（勤労学生控除）', n: '専修学校・各種学校・職業訓練のため' });
    return L;
  }
  // ---- 確定申告の案内 ----
  function kakutei(d, D) {
    var K = [], nyu = d.nyu || {};
    if (nyu.kakemochi === 'yes') K.push('掛け持ち先の給与は、この会社の年末調整に入りません。確定申告が必要かどうか確かめてください（一般には、年末調整されない給与と給与以外の所得の合計が20万円を超えると必要。この基準は要確認）。');
    if (D.honnin.sonota > 0) K.push('給与以外の所得（' + yen(D.honnin.sonota) + '）があります。確定申告が必要かどうか確かめてください（一般には20万円を超えると必要。この基準は要確認）。');
    var j = d.jutaku || {};
    if (j.ari === 'yes' && j.ichinenme === 'yes') K.push('住宅ローン控除の1年目は、年末調整ではできません。確定申告をしてください。');
    var dk = d.dekinai || [];
    var M = { iryo: '医療費控除・セルフメディケーション税制は、確定申告で受けます。', furusato: 'ふるさと納税（6自治体以上、またはワンストップ特例を出していない）・その他の寄附は、確定申告で寄附金控除を受けます。', zasson: '災害・盗難の損失（雑損控除）は、確定申告で受けます。', kabu: '株の損失の繰越しは、確定申告で行います。' };
    dk.forEach(function (v) { if (M[v]) K.push(M[v]); });
    return K;
  }

  // ---- 画面の並び ----
  function parse(key) { var p = String(key).split('@'); return { tpl: p[0], c: p[1] === undefined ? '' : p[1] }; }
  function val(x, c, D) { return typeof x === 'function' ? x(c, S, D) : x; }
  function curFlow() { var D = derive(S); return { D: D, F: Q.flow(S, D) }; }

  function go(key) {
    S.cur = key;
    if (key !== 'start') S.last = key;
    if (key === 'kakunin') S.ret = false;
    save(); render(); window.scrollTo(0, 0);
  }
  function next() {
    var x = curFlow(), i = x.F.indexOf(S.cur);
    if (i >= 0 && i < x.F.length - 1) go(x.F[i + 1]);
  }
  function back() {
    var x = curFlow(), i = x.F.indexOf(S.cur);
    if (i > 0) go(x.F[i - 1]); else go('start');
  }
  function firstOfContract(t, i) {
    return (t === 'jishin' ? 'j-cert@' : t === 'shakai' ? 'sh-shurui@' : 'c-cert@') + t + ':' + i;
  }

  // ---- 表示 ----
  function yomi(n) {
    n = num(n); if (!n) return '';
    var man = Math.floor(n / MAN), r = n % MAN;
    return '＝ ' + (man ? man.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') : r.toLocaleString('ja-JP')) + '円';
  }
  function moneyInput(path, label, req) {
    var v = g(S, path);
    return '<label class="fld"><span class="fl">' + esc(label) + (req ? '' : '<small>（任意）</small>') + '</span>' +
      '<span class="money-wrap"><input class="inp money" type="text" inputmode="numeric" autocomplete="off" data-path="' + path + '" data-type="money" value="' + (v === undefined || v === null || v === '' ? '' : num(v)) + '"' + (req ? ' data-req="1"' : '') + '><span class="unit">円</span></span>' +
      '<span class="yomi">' + yomi(v) + '</span></label>';
  }
  function fieldHtml(f) {
    if (f.type === 'mynum') {
      return '<label class="fld"><span class="fl">' + esc(f.label) + '<small>（任意・保存しません）</small></span>' +
        '<input class="inp" type="text" inputmode="numeric" autocomplete="off" maxlength="12" data-mn="' + esc(f.mn) + '" value="' + esc(MN[f.mn] || '') + '" placeholder="数字12けた"></label>';
    }
    var v = g(S, f.k);
    if (f.type === 'money') return moneyInput(f.k, f.label, f.req);
    var lab = '<span class="fl">' + esc(f.label) + (f.req ? '' : '<small>（任意）</small>') + '</span>';
    var rq = f.req ? ' data-req="1"' : '';
    if (f.type === 'select') {
      return '<label class="fld">' + lab + '<select class="inp" data-path="' + f.k + '"' + rq + '><option value="">選んでください</option>' +
        f.opts.map(function (o) { return '<option value="' + o.v + '"' + (v === o.v ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></label>';
    }
    var type = f.type === 'date' ? 'date' : 'text';
    var im = f.type === 'zip' ? ' inputmode="numeric"' : '';
    return '<label class="fld">' + lab + '<input class="inp" type="' + type + '"' + im + ' data-path="' + f.k + '"' + rq + ' value="' + esc(v || '') + '" placeholder="' + esc(f.ph || '') + '"' + (type === 'date' ? ' min="1900-01-01" max="2026-12-31"' : '') + '></label>';
  }

  function header(D, F, t) {
    var bi = t ? val(t.block, parse(S.cur).c, D) : 0;
    var i = F.indexOf(S.cur), n = F.length;
    var pct = i < 0 ? 0 : Math.round((i + 1) / n * 100);
    return '<header class="top"><div class="top-in">' +
      '<div class="appname">年末調整かんたん入力（デモ）<button type="button" class="tohome" data-act="home">はじめの画面</button></div>' +
      '<div class="where"><span class="blk">' + (bi === 10 ? '' : bi + ' ') + (S.cur === 'kekka' ? '結果' : Q.BLOCKS[bi]) + '</span><span class="cnt">' + (i + 1) + ' / ' + n + '</span></div>' +
      '</div><div class="barwrap"><div class="bar" role="progressbar" aria-label="全体の進み具合" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div></div></header>';
  }

  // パソコンの幅のときだけ左に出す、ブロックの一覧（スマホの幅では出さない）
  function side(D, F, t) {
    var cur = t ? val(t.block, parse(S.cur).c, D) : 0, seen = [], pos = F.indexOf(S.cur);
    F.forEach(function (key, i) {
      var k = parse(key), b = val(T[k.tpl].block, k.c, D);
      if (k.tpl === 'kekka') return;
      if (seen.length && seen[seen.length - 1].b === b) { seen[seen.length - 1].n++; return; }
      seen.push({ b: b, n: 1, first: i });
    });
    return '<aside class="side" aria-label="質問の並び"><p class="side-h">質問の並び</p><ol class="side-l">' + seen.map(function (x) {
      var st = x.b === cur ? 'now' : (x.first < pos ? 'done' : 'yet');
      return '<li class="' + st + '"' + (st === 'now' ? ' aria-current="step"' : '') + '><span>' + (x.b === 10 ? '' : x.b + ' ') + esc(Q.BLOCKS[x.b]) + '</span><small>' + (st === 'done' ? '済み' : x.n + '問') + '</small></li>';
    }).join('') + '</ol><p class="side-n">答えに合わせて、質問の数は増えたり減ったりします。</p></aside>';
  }

  function render() {
    if (S.cur === 'start') return renderStart();
    if (S.cur === 'kaisha') return renderKaisha();
    var x = curFlow(), D = x.D, Fl = x.F;
    if (Fl.indexOf(S.cur) < 0) { S.cur = Fl[0]; save(); }
    var k = parse(S.cur), t = T[k.tpl], c = k.c;
    var wide = t.kind !== 'kekka';
    var h = [header(D, Fl, t), wide ? '<div class="shell">' + side(D, Fl, t) : '', '<main class="screen screen-' + t.kind + '">'];
    var who = t.who ? t.who(c, S, D) : '';
    h.push('<p class="qnum">質問 ' + esc(val(t.num, c, D)) + (who ? '<span class="who">' + esc(who) + '</span>' : '') + '</p>');
    h.push('<h1 class="q">' + esc(val(t.q, c, D)) + '</h1>');
    var lead = val(t.lead, c, D); if (lead) h.push('<p class="lead">' + esc(lead) + '</p>');
    var help = val(t.help, c, D);
    if (help && (help.what || help.where)) {
      h.push('<button type="button" class="help-btn" data-act="help" aria-expanded="false">これは何？</button><div class="help" hidden>' +
        (help.what ? '<p>' + esc(help.what) + '</p>' : '') + (help.where ? '<p class="where-look"><b>証明書・書類のどこを見るか</b><br>' + esc(help.where) + '</p>' : '') + '</div>');
    }
    h.push('<div class="body">' + body(t, c, D) + '</div>');
    h.push('<div class="live" aria-live="polite">' + (t.live ? t.live(c, S, D, X()) : '') + '</div>');
    h.push('<p class="err" role="alert"></p>');
    h.push(nav(t));
    if (S.ret && t.kind !== 'kakunin' && t.kind !== 'kekka') h.push('<button type="button" class="btn btn-sub wide" data-act="toKakunin">確認画面へ戻る</button>');
    h.push('</main>');
    if (wide) h.push('</div>');
    app.innerHTML = h.join('');
    if (t.kind === 'kekka') drawSheets(D);
  }

  function nav(t) {
    if (t.kind === 'end') {
      return '<nav class="nav"><button type="button" class="btn btn-sub" data-act="back">戻る</button><button type="button" class="btn btn-sub" data-act="reset">最初からやり直す</button></nav>';
    }
    if (t.kind === 'kekka') {
      return '<nav class="nav"><button type="button" class="btn btn-sub" data-act="back">戻る</button><button type="button" class="btn btn-sub" data-act="reset">最初からやり直す</button></nav>';
    }
    var label = t.kind === 'kakunin' ? 'この内容で結果を見る' : '次へ';
    return '<nav class="nav"><button type="button" class="btn btn-sub" data-act="back">戻る</button><button type="button" class="btn btn-main" data-act="next">' + label + '</button></nav>';
  }

  function body(t, c, D) {
    switch (t.kind) {
      case 'choice': {
        var path = val(t.k, c, D), cur = g(S, path);
        return '<div class="opts">' + val(t.opts, c, D).map(function (o) {
          return '<button type="button" class="opt' + (cur === o.v ? ' on' : '') + '" data-act="pick" data-v="' + esc(o.v) + '" aria-pressed="' + (cur === o.v) + '">' + esc(o.label) + '</button>';
        }).join('') + '</div>';
      }
      case 'multi': {
        var p2 = val(t.k, c, D), cur2 = g(S, p2) || [];
        return '<div class="opts">' + val(t.opts, c, D).map(function (o) {
          var on = cur2.indexOf(o.v) >= 0;
          return '<label class="opt chk' + (on ? ' on' : '') + '"><input type="checkbox" data-act="multi" data-v="' + o.v + '"' + (o.excl ? ' data-excl="1"' : '') + (on ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>';
        }).join('') + '</div>';
      }
      case 'money':
        return moneyInput(val(t.k, c, D), '金額', !!t.req);
      case 'form':
        return val(t.fields, c, D).map(fieldHtml).join('');
      case 'sonota': {
        var b = base(c) + '.inc.sonota.';
        return Q.SONOTA.map(function (s) {
          var on = !!g(S, b + s.k + '.on');
          var inner = '';
          if (on) {
            inner = s.direct ? moneyInput(b + s.k + '.shotoku', '所得の額', true)
              : moneyInput(b + s.k + '.shunyu', s.s, true) + moneyInput(b + s.k + '.keihi', s.e, false);
          }
          return '<div class="sonota' + (on ? ' on' : '') + '"><label class="opt chk' + (on ? ' on' : '') + '"><input type="checkbox" data-act="sonota" data-path="' + b + s.k + '.on"' + (on ? ' checked' : '') + '><span>' + esc(s.label) + '</span></label>' + (inner ? '<div class="sub">' + inner + '</div>' : '') + '</div>';
        }).join('');
      }
      case 'info':
        return t.body(c, S, D);
      case 'end':
        return t.body(c, S, D);
      case 'list':
        return listBody(t, c, D);
      case 'kakunin':
        return kakuninBody(D);
      case 'kekka':
        return kekkaBody(D);
    }
    return '';
  }

  // ---- 一覧（親族・契約） ----
  function listBody(t, c, D) {
    var rows = [], h = '';
    if (S.cur === '5-L') {
      (S.d.shinzoku || []).forEach(function (x, i) {
        var P = D.shinzoku[i];
        rows.push('<li><div class="li-main"><b>' + esc((x.shimei || '（名前未入力）')) + '</b>（' + esc(P ? P.zokuFull || '続柄未入力' : '') + (P && P.age !== null ? '・' + P.age + '歳' : '') + '）<br>' +
          (P ? esc(P.h.label) + (P.h.ran ? '：' + esc(P.h.ran) : '') : '') + '</div>' +
          '<div class="li-act"><button type="button" class="btn btn-sub sm" data-act="edit" data-i="' + i + '">直す</button><button type="button" class="btn btn-sub sm" data-act="del" data-i="' + i + '">消す</button></div></li>');
      });
      h = '<ul class="list">' + (rows.join('') || '<li>まだ入れていません。</li>') + '</ul>' +
        '<button type="button" class="btn btn-sub wide" data-act="add">もう1人追加</button>';
      return h;
    }
    var tp = c, items = g(S, 'hoken.' + tp) || [];
    items.forEach(function (x, i) {
      x = x || {};
      var line = '';
      if (tp === 'shakai') line = esc(Q.shakaiLabel(x.shurui) || '種類未入力') + (x.dare === 'tenbiki' ? '（対象外：家族の年金から天引き）' : '：' + yen(x.gaku));
      else if (tp === 'jishin') line = esc(x.kaisha || '会社名未入力') + '（' + (x.kubun === 'kyuchoki' ? '旧長期' : '地震') + '）' + (x.taisho === 'no' ? '：対象外' : '：' + yen(x.gaku));
      else {
        var ok = tp === 'nenkin' ? (x.ukeZoku === 'honnin' || x.ukeZoku === 'haigu') : (x.ukeZoku && x.ukeZoku !== 'tanin');
        line = esc(x.kaisha || '会社名未入力') + (tp !== 'kaigo' && x.shinkyu ? '（' + (x.shinkyu === 'kyu' ? '旧' : '新') + '）' : '') + (x.ukeZoku && !ok ? '：対象外（受取人が条件外）' : '：' + yen(x.gaku));
      }
      rows.push('<li><div class="li-main">' + (i + 1) + '. ' + line + '</div><div class="li-act"><button type="button" class="btn btn-sub sm" data-act="edit" data-i="' + i + '">直す</button><button type="button" class="btn btn-sub sm" data-act="del" data-i="' + i + '">消す</button></div></li>');
    });
    h = '<ul class="list">' + (rows.join('') || '<li>まだ入れていません。</li>') + '</ul>' +
      '<button type="button" class="btn btn-sub wide" data-act="add">' + (tp === 'shakai' ? 'もう1件追加' : 'もう1契約追加') + '</button>';
    if (tp === 'ippan' || tp === 'kaigo' || tp === 'nenkin') h += box(Q.TXT.seimeiLive(D));
    if (tp === 'ippan') h += box(Q.TXT.tokurei(D));
    if (tp === 'jishin') h += box('地震保険料控除：<b>' + yen(D.jishin.r.kei) + '</b>');
    if (tp === 'shakai') h += box('社会保険料の合計：<b>' + yen(D.shakai.total) + '</b>');
    return h;
  }

  // ---- 確認画面 ----
  function answerText(key, D) {
    var k = parse(key), t = T[k.tpl], c = k.c;
    switch (t.kind) {
      case 'choice': {
        var v = g(S, val(t.k, c, D)), o = val(t.opts, c, D);
        for (var i = 0; i < o.length; i++) if (o[i].v === v) return o[i].label;
        return v === undefined ? '（未回答）' : String(v);
      }
      case 'multi': {
        var a = g(S, val(t.k, c, D)) || [], os = val(t.opts, c, D);
        return os.filter(function (o) { return a.indexOf(o.v) >= 0; }).map(function (o) { return o.label; }).join('、') || '（未回答）';
      }
      case 'money': return yen(g(S, val(t.k, c, D)));
      case 'form':
        return val(t.fields, c, D).map(function (f) {
          if (f.type === 'mynum') return MN[f.mn] ? '個人番号：入力済み（＊＊＊＊＊＊＊＊' + String(MN[f.mn]).slice(-4) + '）' : '';
          var v = g(S, f.k);
          if (f.type === 'money') v = v ? yen(v) : '';
          if (f.type === 'select') { f.opts.forEach(function (o) { if (o.v === v) v = o.label; }); }
          return v ? f.label + '：' + v : '';
        }).filter(Boolean).join('／') || '（未入力）';
      case 'sonota': {
        var b = base(c) + '.inc.sonota.';
        return Q.SONOTA.filter(function (s) { return g(S, b + s.k + '.on'); }).map(function (s) {
          return s.direct ? s.label + ' 所得' + yen(g(S, b + s.k + '.shotoku')) : s.label + ' ' + s.s + yen(g(S, b + s.k + '.shunyu')) + '・' + s.e + yen(g(S, b + s.k + '.keihi'));
        }).join('／') || '（なし）';
      }
    }
    return null;
  }
  function kakuninBody(D) {
    var x = curFlow(), Fl = x.F, by = {};
    Fl.forEach(function (key) {
      var k = parse(key), t = T[k.tpl];
      if (['info', 'list', 'end', 'kakunin', 'kekka'].indexOf(t.kind) >= 0) return;
      var b = val(t.block, k.c, D);
      (by[b] = by[b] || []).push(key);
    });
    var h = [], miss = Fl.filter(function (key) { var t = T[parse(key).tpl]; return (t.kind === 'choice' || t.kind === 'multi') && /未回答/.test(answerText(key, D) || ''); });
    if (miss.length) h.push(box('まだ答えていない質問が ' + miss.length + ' つあります。<button type="button" class="btn btn-sub sm" data-act="fix" data-k="' + miss[0] + '">答える</button>', true));
    Object.keys(by).sort(function (a, b) { return a - b; }).forEach(function (b) {
      h.push('<section class="kk"><div class="kk-h"><h2>' + b + ' ' + Q.BLOCKS[b] + '</h2><button type="button" class="btn btn-sub sm" data-act="fix" data-k="' + by[b][0] + '">直す</button></div><dl>');
      by[b].forEach(function (key) {
        var k = parse(key), t = T[k.tpl], who = t.who ? t.who(k.c, S, D) : '';
        h.push('<dt>' + esc((who ? who + '　' : '') + val(t.q, k.c, D)) + '</dt><dd>' + esc(answerText(key, D)) + '</dd>');
      });
      h.push('</dl></section>');
    });
    return h.join('');
  }

  // 紙に入る個人番号の状態（結果画面に出す）
  function mnStatus(D) {
    var L = [];
    function ok(v) { return /^\d{12}$/.test(v || ''); }
    var hg = D.haigu;
    if (hg && hg.eligible && hg.res && hg.res.gaku > 0) L.push(['配偶者（' + hg.shimei + 'さん）', ok(MN.haigu), '4-1@']);
    D.shinzoku.filter(function (p) { return p.h.kubun === 'tokuteiShinzoku'; }).slice(0, 2).forEach(function (p) { L.push(['特定親族（' + p.shimei + 'さん）', ok(MN['s' + p.i]), '5-2@' + p.i]); });
    var L2 = [['あなた', ok(MN.honnin)]];
    if (D.r9.haiguA) L2.push(['配偶者', ok(MN.haigu)]);
    D.r9.B.slice(0, 4).concat(D.r9.U16.slice(0, 2)).forEach(function (p) { L2.push([p.shimei + 'さん', ok(MN['s' + p.i])]); });
    var s2 = '<p class="small">②の紙の個人番号の欄：' + L2.map(function (x) { return esc(x[0]) + '＝' + (x[1] ? '入っています' : '空欄'); }).join('、') + '。</p>';
    if (!L.length) return s2;
    return s2 + '<p class="small">③の紙の個人番号の欄：' + L.map(function (x) { return esc(x[0]) + '＝' + (x[1] ? '入っています' : '空欄'); }).join('、') +
      '。会社にすでに番号を出していて「書かなくてよい」と言われていれば、空欄のままで出せます。</p>';
  }

  // ---- 結果画面 ----
  function kekkaBody(D) {
    var h = [], hon = D.honnin;
    h.push('<div class="kcol kcol-a"><section class="kx k-sum"><h2>1. 判定のまとめ</h2><table class="tbl sum">');
    function row(name, value, why, warn) { h.push('<tr><th>' + esc(name) + '</th><td><b>' + value + '</b><p class="why' + (warn ? ' why-warn' : '') + '">' + why + '</p></td></tr>'); }
    if (hon.yakusho) row('住所の役所', esc(hon.yakusho.madoguchi), '書類のあて先は ' + esc(hon.yakusho.ate) + '。住民税は、翌年1月1日に住んでいる市区町村に納めます（住所の文字から出しためやす）');
    row('基礎控除', yen(D.kiso.gaku), esc(Q.TXT.kiso(D)));
    if (D.haigu) row('配偶者', D.haigu.res && D.haigu.res.gaku ? D.haigu.res.shurui + ' ' + yen(D.haigu.res.gaku) : '控除なし', esc(Q.TXT.haigu(D)), !(D.haigu.res && D.haigu.res.gaku));
    D.shinzoku.forEach(function (P) {
      row(P.shimei + '（' + (P.zokuFull || '') + (P.age !== null ? '・' + P.age + '歳' : '') + '）', esc(P.h.label) + (P.tokuGaku ? ' ' + yen(P.tokuGaku) : ''), esc(Q.TXT.shinzoku(P)), P.h.kubun === 'taishogai');
    });
    if (hon.shogai) row('あなたの障害者控除', Q.SHOGAI_LABEL[hon.shogai], esc(hon.shogaiText) + '。扶養控除等申告書に書きます（このデモでは紙を作りません）');
    if (hon.kafu && hon.kafu.kubun) row(hon.kafu.kubun === 'hitorioya' ? 'ひとり親控除' : '寡婦控除', '対象', '扶養控除等申告書に書きます（このデモでは紙を作りません）');
    if (hon.gakusei && hon.gakusei !== 'no') row('勤労学生控除', hon.gakuseiOk ? '対象' : '対象外', hon.gakuseiOk ? '合計所得89万円以下で、勤労以外の所得が10万円以下のため。扶養控除等申告書に書きます' : '所得の条件に合わないため', !hon.gakuseiOk);
    if (D.chosei.taisho) row('所得金額調整控除', D.chosei.sel ? 'めやす ' + yen(D.chosei.gaku) : '書かない', D.chosei.sel ? esc(D.chosei.sel.label) + '。計算は会社がします' : '当てはまる要件を選んでいないため');
    if (D.seimei.any) row('生命保険料控除', yen(D.seimei.r.kei), '一般 ㋑' + yen(D.seimei.r.i) + '＋介護医療 ㋺' + yen(D.seimei.r.ro) + '＋個人年金 ㋩' + yen(D.seimei.r.ha) + '（最高12万円）。' + Q.TXT.tokurei(D));
    if (D.jishin.any) row('地震保険料控除', yen(D.jishin.r.kei), '地震 ' + yen(D.jishin.r.bGaku) + '＋旧長期 ' + yen(D.jishin.r.cGaku) + '（最高5万円）');
    if (D.shakai.any) row('社会保険料控除', yen(D.shakai.total), '払った額の合計がそのまま控除になります');
    if (D.shokibo.any) row('小規模企業共済等掛金控除', yen(D.shokibo.total), '払った額の合計がそのまま控除になります');
    var ng = D.seimei.ng.concat(D.jishin.ng, D.shakai.ng);
    if (ng.length) row('対象外にした契約', ng.length + '件', esc(ng.join('、')), true);
    var j = S.d.jutaku || {};
    if (j.ari === 'yes') row('住宅ローン控除', j.ichinenme === 'yes' ? '確定申告で' : '会社に書類を出す', j.ichinenme === 'yes' ? '1年目は年末調整ではできないため' : '2年目以降は、税務署から届いた申告書と残高証明書を会社に出します（計算はこのデモではしません）');
    h.push('</table></section>');
    var hb = [];
    hb.push('<section class="kx sheets-sec"><h2>2. 紙のプレビュー</h2><p class="small">会社の欄は、はじめの画面の「会社の情報」から入ります。個人番号は、この画面を開いている間に入れた分だけ入ります。紙を押すと拡大／縮小します。</p>' + mnStatus(D) +
      '<div class="sheet-block"><h3>' + esc(F.FORMS.fuyo.title) + '</h3><div class="sheet-notes" id="notes-fuyo"></div><div class="sheet-scroll"><div class="sheet" id="sheet-fuyo" data-act="zoom"></div></div></div>' +
      '<div class="sheet-block"><h3>' + esc(F.FORMS.kihai.title) + '</h3><div class="sheet-notes" id="notes-kihai"></div><div class="sheet-scroll"><div class="sheet" id="sheet-kihai" data-act="zoom"></div></div></div>' +
      '<div class="sheet-block"><h3>' + esc(F.FORMS.hoken.title) + '</h3><div class="sheet-notes" id="notes-hoken"></div><div class="sheet-scroll"><div class="sheet" id="sheet-hoken" data-act="zoom"></div></div></div>' +
      '<button type="button" class="btn btn-main wide" data-act="print">印刷・PDFにする</button></section>');
    hb.push('<section class="kx sub-sec"><h2>会社に提出する</h2>' + (SV
      ? '<p class="small">提出すると、②③④の紙が1つのPDFになって、会社（' + esc(K.mei || '') + '）の箱に入ります。直したあとにもう一度押すと、新しい内容に入れ替わります。個人番号を入れた人は、番号が入ったPDFが会社に届きます。</p>' +
        '<div id="sub-msg">' + (S.sent ? box('提出済みです（' + esc(String(S.sent).replace('T', ' ')) + '）。') : '') + '</div>' +
        '<button type="button" class="btn btn-main wide" data-act="teishutsu">' + (S.sent ? 'もう一度提出する（入れ替え）' : '会社に提出する') + '</button>'
      : '<p class="small">会社への提出は、会社から配られた社員用のURLで開いたときに使えます。この画面では、印刷かPDFの保存だけができます。</p>') + '</section>');

    h.push('<section class="kx"><h2>3. 会社に出す物</h2><ul class="check">' + D.checklist.map(function (x) {
      return '<li class="' + (x.skip ? 'skip' : '') + '"><span class="cb" aria-hidden="true"></span><div>' + esc(x.t) + (x.n ? '<br><small>' + esc(x.n) + '</small>' : '') + '</div></li>';
    }).join('') + '</ul></section>');

    if (D.kakutei.length) {
      h.push('<section class="kx"><h2>4. 確定申告が必要なこと</h2><div class="res res-warn"><ul>' + D.kakutei.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div></section>');
    }
    h.push('</div><div class="kcol kcol-b">' + hb.join('') + '</div>');
    return h.join('');
  }
  function drawSheets(D, x) {
    var v = F.fill(D, x || X());
    ['fuyo', 'kihai', 'hoken'].forEach(function (key) {
      var el = document.getElementById('sheet-' + key);
      if (!el) return;
      F.render(el, key, v[key]);
      var n = document.getElementById('notes-' + key);
      n.innerHTML = v.notes[key].length ? box(v.notes[key].map(esc).join('<br>'), true) : '';
    });
  }
  function refit() { document.querySelectorAll('.sheet').forEach(function (el) { F.fit(el); }); }

  // ---- はじめの画面 ----
  function renderStart() {
    var has = Object.keys(S.d).length > 0;
    app.innerHTML = '<header class="top"><div class="top-in"><div class="appname">年末調整かんたん入力（デモ）</div><div class="where"><span class="blk">はじめに</span></div></div></header>' +
      '<main class="screen screen-start"><h1 class="q">質問に答えるだけで、年末調整の申告書ができます</h1>' +
      '<p>令和8年分（2026年12月の年末調整）用です。質問は答えに合わせて変わり、関係のない質問は出ません。</p>' +
      '<ul class="plain"><li>できる紙：② 令和9年分 扶養控除等（異動）申告書、③ 基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書、④ 保険料控除申告書</li>' +
      '<li>手元に用意する物：給与明細、保険の控除証明書、家族の収入が分かる物</li>' +
      '<li>入れた内容は、この端末のブラウザの中に保存します。「会社に提出する」を押すまで、外へは送りません。</li>' +
      '<li>個人番号（マイナンバー）は、会社から書くように言われたときだけ入れます。番号は端末に保存しません。</li></ul>' +
      '<div class="kaisha-now">' + (SV ? '<p><b>会社：' + esc(K.mei || '') + '</b></p><p class="small">できた申告書は、最後の画面からこの会社に提出できます。</p>' : kaishaSet()
        ? '<p><b>会社：' + esc(K.mei) + '</b></p><p class="small">' + esc(K.addr || '') + (K.zeimusho ? '／' + esc(K.zeimusho.replace(/税務署長?$/, '')) + '税務署' : '') + (K.hojin ? '／法人番号 入力済み' : '') + '</p><button type="button" class="btn btn-sub sm" data-act="kaisha">会社の情報を直す（担当の人）</button>'
        : '<p><b>会社の情報がまだ入っていません</b></p><p class="small">会社の担当の人が、社員に配る前に1回だけ入れます。入れておくと、全員の紙の会社の欄に自動で入ります。</p><button type="button" class="btn btn-sub sm" data-act="kaisha">会社の情報を入れる（担当の人）</button>') + '</div>' +
      '<div class="stack"><button type="button" class="btn btn-main wide" data-act="startGo">' + (has ? '続きから' : 'はじめる') + '</button>' +
      '<button type="button" class="btn btn-sub wide" data-act="sample">見本を入れる</button>' +
      (has ? '<button type="button" class="btn btn-sub wide" data-act="reset">最初からやり直す</button>' : '') + '</div>' +
      '<p class="small">デモ版です。税額そのものの計算はしません。</p></main>';
  }

  // ---- 会社の情報（担当の人が最初に1回入れる）----
  function renderKaisha() {
    function f(k, label, ph, extra) {
      return '<label class="fld"><span class="fl">' + label + '</span><input class="inp" type="text" data-kk="' + k + '" value="' + esc(K[k] || '') + '" placeholder="' + esc(ph) + '"' + (extra || '') + '></label>';
    }
    app.innerHTML = '<header class="top"><div class="top-in"><div class="appname">年末調整かんたん入力（デモ）<button type="button" class="tohome" data-act="home">はじめの画面</button></div><div class="where"><span class="blk">会社の情報</span></div></div></header>' +
      '<main class="screen screen-form"><p class="qnum">担当の人が、社員に配る前に入れる画面</p><h1 class="q">会社（給与の支払者）の情報を入れてください</h1>' +
      '<p class="lead">ここに入れた内容は、③④の紙の左上の欄（名称・法人番号・所在地・所轄税務署長）に全員分そのまま入ります。社員は入れなくてよくなります。</p>' +
      '<div class="body">' +
      f('mei', '会社の名前（給与の支払者の名称）', '例：株式会社〇〇', ' data-req="1"') +
      f('hojin', '法人番号<small>（任意）</small>', '数字13けた', ' inputmode="numeric" maxlength="13" autocomplete="off"') +
      f('addr', '会社の所在地<small>（任意）</small>', '例：東京都千代田区〇〇1-1') +
      f('zeimusho', '所轄の税務署<small>（任意）</small>', '例：麹町（「税務署」は付けなくてよい）') +
      '</div><div class="live" aria-live="polite">' + kaishaLive() + '</div><p class="err" role="alert"></p>' +
      '<nav class="nav"><button type="button" class="btn btn-sub" data-act="home">戻る</button><button type="button" class="btn btn-main" data-act="kaishaSave">保存する</button></nav>' +
      '<section class="kx"><h2>社員に配るリンク</h2><p class="small">会社の情報を入れたリンクを作ります。社員がこのリンクから開くと、会社の欄が最初から入った状態で始まります。リンクに入るのは上の4つだけです（個人の答えや個人番号は入りません）。</p>' +
      '<button type="button" class="btn btn-sub wide" data-act="kaishaLink">配るリンクを作る</button><textarea class="linkout" id="kaisha-link" rows="3" readonly hidden></textarea></section></main>';
  }
  function kaishaLive() {
    var hj = K.hojin || '';
    if (!hj) return '';
    if (!/^\d{13}$/.test(hj)) return box('法人番号は数字13けたです（いま ' + hj.length + ' けた）。', true);
    if (!N.hojinBangoOk(hj)) return box('法人番号の数字が合っていないようです（検査用の数字が一致しません）。国税庁の法人番号公表サイトで確かめてください。', true);
    return box('法人番号：13けた入りました。');
  }

  // ---- 見本 ----
  function sample() {
    if (!SV && !kaishaSet()) { K = { mei: '株式会社見本商事', hojin: '', addr: '東京都千代田区見本町1-1', zeimusho: '麹町' }; saveK(); }
    var d = {
      nyu: { main: 'yes', over2000: 'no', tochu: 'no', kakemochi: 'no', kyoju: 'yes', zaiseki: 'yes' },
      honnin: {
        shimei: '見本 太郎', kana: 'ミホン タロウ', birth: '1980-04-15', zip: '100-0001', addr: '東京都千代田区千代田1-1（見本）',
        setainushi: 'yes', haigu: 'ari', inc: { kyuyo: 9000000, sonotaAri: 'no' }, shogai: { techo: 'none' }, gakusei: 'no'
      },
      haigu: { seikei: 'yes', senjusha: 'no', hoka: 'no', shimei: '見本 花子', kana: 'ミホン ハナコ', birth: '1985-07-20', inc: { kyuyo: 1500000, sonotaAri: 'no' }, kaigai: 'no' },
      fuyo: { ari: 'yes' },
      shinzoku: [
        { zoku: 'ko', shimei: '見本 さくら', kana: 'ミホン サクラ', birth: '2016-06-01', seikei: 'yes', senjusha: 'no', hoka: 'no', inc: { kyuyo: 0, sonotaAri: 'no' }, shogai: { techo: 'none' }, kaigai: 'no' },
        { zoku: 'ko', shimei: '見本 一郎', kana: 'ミホン イチロウ', birth: '2006-05-10', seikei: 'yes', senjusha: 'no', hoka: 'no', inc: { kyuyo: 1500000, sonotaAri: 'no' }, kaigai: 'no' },
        { zoku: 'ko', shimei: '見本 二郎', kana: 'ミホン ジロウ', birth: '2009-09-01', seikei: 'yes', senjusha: 'no', hoka: 'no', inc: { kyuyo: 0, sonotaAri: 'no' }, shogai: { techo: 'none' }, kaigai: 'no' },
        { zoku: 'haha', shimei: '見本 梅子', kana: 'ミホン ウメコ', birth: '1951-03-03', seikei: 'yes', senjusha: 'no', hoka: 'no', inc: { kyuyo: 0, sonotaAri: 'yes', sonota: { nenkin: { on: true, shotoku: 300000 } } }, dokyo: 'yes', shogai: { techo: 'none' }, kaigai: 'no' }
      ],
      chosei: { sel: 'r3:0' },
      hoken: {
        types: ['ippan', 'kaigo', 'nenkin', 'jishin', 'shakai', 'shokibo'],
        ippan: [
          { kaisha: '見本生命保険', shurui: '終身保険', kikan: '終身', keiyakusha: '見本 太郎', uketorinin: '見本 花子', ukeZoku: 'haigu', shinkyu: 'shin', gaku: 96000 },
          { kaisha: '見本生命保険', shurui: '定期保険', kikan: '20年', keiyakusha: '見本 太郎', uketorinin: '見本 花子', ukeZoku: 'haigu', shinkyu: 'kyu', gaku: 60000 }
        ],
        kaigo: [{ kaisha: '見本生命保険', shurui: '医療保険', kikan: '終身', keiyakusha: '見本 太郎', uketorinin: '見本 太郎', ukeZoku: 'honnin', gaku: 48000 }],
        nenkin: [{ kaisha: '見本生命保険', shurui: '個人年金保険', kikan: '10年', keiyakusha: '見本 太郎', uketorinin: '見本 太郎', ukeZoku: 'honnin', shinkyu: 'shin', kaishi: '2045-05-01', gaku: 84000 }],
        jishin: [
          { kaisha: '見本損害保険', shurui: '地震保険', kikan: '5年', keiyakusha: '見本 太郎', kyojusha: '見本 太郎', kubun: 'jishin', taisho: 'yes', gaku: 32000 },
          { kaisha: '見本損害保険', shurui: '長期総合保険', kikan: '20年', keiyakusha: '見本 太郎', kyojusha: '見本 太郎', kubun: 'kyuchoki', taisho: 'yes', gaku: 12000 }
        ],
        shakai: [
          { shurui: 'kokunen', dare: 'kazoku', shiharaisaki: '日本年金機構', dareName: '見本 一郎', gaku: 210120 },
          { shurui: 'koki', dare: 'kazoku', shiharaisaki: '見本市', dareName: '見本 梅子', gaku: 48000 }
        ],
        shokibo: { 0: 0, 1: 60000, 2: 120000, 3: 0 }
      },
      jutaku: { ari: 'no' },
      dekinai: ['nashi']
    };
    S = { v: 1, cur: 'kakunin', ret: false, d: d };
    save(); render(); window.scrollTo(0, 0);
  }

  // ---- 操作 ----
  function currentT() { var k = parse(S.cur); return { t: T[k.tpl], c: k.c }; }
  function updateLive() {
    var x = currentT(); if (!x.t || !x.t.live) return;
    var D = derive(S), el = app.querySelector('.live');
    if (el) el.innerHTML = x.t.live(x.c, S, D, X());
  }
  function validate() {
    var bad = null, mnBad = null;
    app.querySelectorAll('[data-mn]').forEach(function (el) { if (!mnBad && el.value !== '' && !/^\d{12}$/.test(el.value)) mnBad = el; });
    if (mnBad) { mnBad.focus(); return '個人番号は数字12けたで入れてください（入れないときは空にします）。'; }
    app.querySelectorAll('[data-req]').forEach(function (el) {
      if (!bad && String(el.value).trim() === '') bad = el;
    });
    var x = currentT();
    if (!bad && x.t.kind === 'choice' && g(S, val(x.t.k, x.c)) === undefined) return '選んでください。';
    if (!bad && x.t.kind === 'multi' && !(g(S, val(x.t.k, x.c)) || []).length) return '1つ以上選んでください。';
    if (bad) { bad.focus(); return '入っていない欄があります。'; }
    return '';
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), x;
    if (act === 'help') {
      var hp = b.nextElementSibling; hp.hidden = !hp.hidden; b.setAttribute('aria-expanded', String(!hp.hidden)); return;
    }
    if (act === 'startGo') { var fl = curFlow().F; go(S.last && fl.indexOf(S.last) >= 0 ? S.last : fl[0]); return; }
    if (act === 'sample') { if (Object.keys(S.d).length && !window.confirm('いま入っている答えを、見本で上書きします。よいですか。')) return; sample(); return; }
    if (act === 'reset') {
      if (!window.confirm('入れた答えを全部消して、最初からやり直します。よいですか。')) return;
      try { localStorage.removeItem(KEY); } catch (er) { /* なし */ }
      S = blank(); MN = {}; render(); window.scrollTo(0, 0); return;
    }
    if (act === 'back') { back(); return; }
    if (act === 'home') { go('start'); return; }
    if (act === 'kaisha') { S.cur = 'kaisha'; render(); window.scrollTo(0, 0); return; }
    if (act === 'kaishaSave') {
      if (!String(K.mei || '').trim()) { app.querySelector('.err').textContent = '会社の名前を入れてください。'; return; }
      if (K.hojin && !/^\d{13}$/.test(K.hojin)) { app.querySelector('.err').textContent = '法人番号は数字13けたで入れてください（入れないときは空にします）。'; return; }
      saveK(); go('start'); return;
    }
    if (act === 'teishutsu') {
      if (!SV) return;
      var er = document.getElementById('sub-msg');
      b.disabled = true; b.textContent = '提出しています…（PDFを作っています。10秒ほどかかります）';
      fetch('/api/submit?e=' + encodeURIComponent(SV), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ d: S.d, mn: MN }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || '提出できませんでした'); return j; }); })
        .then(function (j) { S.sent = j.at; save(); render(); var m = document.getElementById('sub-msg'); if (m) m.scrollIntoView({ block: 'center' }); })
        .catch(function (e2) { b.disabled = false; b.textContent = '会社に提出する'; if (er) er.innerHTML = box(esc(e2.message), true); });
      return;
    }
    if (act === 'kaishaLink') {
      if (!String(K.mei || '').trim()) { app.querySelector('.err').textContent = '先に会社の名前を入れてください。'; return; }
      saveK();
      var ta = document.getElementById('kaisha-link');
      ta.value = location.origin + location.pathname + '#k=' + encodeURIComponent(JSON.stringify({ mei: K.mei || '', hojin: K.hojin || '', addr: K.addr || '', zeimusho: K.zeimusho || '' }));
      ta.hidden = false; ta.focus(); ta.select(); return;
    }
    if (act === 'toKakunin') { go('kakunin'); return; }
    if (act === 'print') { refit(); window.print(); return; }
    if (act === 'zoom') { b.parentNode.classList.toggle('zoom'); refit(); return; }
    if (act === 'fix') { S.ret = true; S.cur = b.getAttribute('data-k'); save(); render(); window.scrollTo(0, 0); return; }
    if (act === 'next') {
      var msg = validate();
      if (msg) { app.querySelector('.err').textContent = msg; return; }
      next(); return;
    }
    if (act === 'pick') {
      x = currentT();
      var v = b.getAttribute('data-v');
      setP(val(x.t.k, x.c), v);
      if (x.t.onSet) x.t.onSet(v, x.c, S);
      save();
      // その場で判定を見せる質問は、選んだら結果を出して「次へ」を待つ。それ以外はすぐ次へ
      if (x.t.live && x.t.live(x.c, S, derive(S), X())) { render(); var lv = app.querySelector('.live'); if (lv) lv.scrollIntoView({ block: 'nearest' }); }
      else next();
      return;
    }
    if (act === 'add' || act === 'edit' || act === 'del') {
      var i = Number(b.getAttribute('data-i'));
      var isP = S.cur === '5-L', tp = parse(S.cur).c;
      var arr = isP ? (S.d.shinzoku = S.d.shinzoku || []) : (S.d.hoken[tp] = S.d.hoken[tp] || []);
      if (act === 'add') { arr.push({}); i = arr.length - 1; }
      if (act === 'del') {
        if (!window.confirm('この' + (isP ? '人' : '契約') + 'を一覧から消します。よいですか。')) return;
        arr.splice(i, 1);
        if (isP) { for (var q = i; q <= arr.length; q++) { MN['s' + q] = MN['s' + (q + 1)]; } }
        save(); render(); return;
      }
      go(isP ? '5-1@' + i : firstOfContract(tp, i)); return;
    }
  });
  app.addEventListener('change', function (e) {
    var el = e.target, act = el.getAttribute('data-act'), x;
    if (act === 'multi') {
      x = currentT();
      var path = val(x.t.k, x.c), cur = (g(S, path) || []).slice(), v = el.getAttribute('data-v');
      if (el.checked) {
        if (el.getAttribute('data-excl')) cur = [v];
        else { cur = cur.filter(function (y) { var o = val(x.t.opts, x.c).filter(function (q) { return q.v === y; })[0]; return !(o && o.excl); }); cur.push(v); }
      } else cur = cur.filter(function (y) { return y !== v; });
      setP(path, cur);
      if (x.t.onSet) x.t.onSet(cur, x.c, S);
      save(); render(); return;
    }
    if (act === 'sonota') { setP(el.getAttribute('data-path'), el.checked); save(); render(); return; }
    if (el.tagName === 'SELECT' && el.getAttribute('data-path')) { setP(el.getAttribute('data-path'), el.value); save(); updateLive(); }
  });
  app.addEventListener('input', function (e) {
    var el = e.target, path = el.getAttribute('data-path');
    var mnk = el.getAttribute('data-mn'), kk = el.getAttribute('data-kk');
    if (mnk || kk) {
      var isNum = mnk || kk === 'hojin';
      var tv = isNum ? el.value.replace(/[０-９]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/[^\d]/g, '') : el.value;
      if (tv !== el.value) el.value = tv;
      if (mnk) { MN[mnk] = tv; updateLive(); }
      else { K[kk] = tv; var kl = app.querySelector('.live'); if (kl) kl.innerHTML = kaishaLive(); }
      return;
    }
    if (!path || el.type === 'checkbox') return;
    if (el.getAttribute('data-type') === 'money') {
      var raw = el.value.replace(/[０-９]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/[^\d]/g, '');
      if (raw !== el.value) el.value = raw;
      setP(path, raw === '' ? '' : Number(raw));
      var y = el.closest('.fld').querySelector('.yomi'); if (y) y.textContent = yomi(raw);
    } else {
      setP(path, el.value);
    }
    save(); updateLive();
  });
  window.addEventListener('beforeprint', refit);
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(refit, 150); });

  // デバッグ・確認用（画面からは使わない）
  window.NenchoApp = { derive: function () { return derive(S); }, state: function () { return S; }, go: go, sample: sample };

  // ---- 起動 ----
  function fail(msg) { app.innerHTML = '<main class="screen"><h1 class="q">開けませんでした</h1><p>' + esc(msg) + '</p></main>'; }
  if (PRINT) {
    // サーバーが PDF を作るための画面：紙3枚だけを出す
    fetch('/api/print-data?sid=' + encodeURIComponent(PRINT) + '&c=' + encodeURIComponent(PARAM.get('c') || '') + '&pk=' + encodeURIComponent(PARAM.get('pk') || ''))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        app.innerHTML = '<main class="screen"><section class="kx sheets-sec">' + ['fuyo', 'kihai', 'hoken'].map(function (key) {
          return '<div class="sheet-block"><div class="sheet-notes" id="notes-' + key + '"></div><div class="sheet-scroll"><div class="sheet" id="sheet-' + key + '"></div></div></div>';
        }).join('') + '</section></main>';
        drawSheets(derive({ d: j.d }), { kaisha: j.kaisha, mn: j.mn || {} });
        document.title = 'ready';
      });
  } else if (SV) {
    fetch('/api/company?e=' + encodeURIComponent(SV))
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); return j; }); })
      .then(function (j) { K = j; render(); })
      .catch(function (e) { fail(e.message || 'このURLは使えません。'); });
  } else {
    render();
  }
})();
