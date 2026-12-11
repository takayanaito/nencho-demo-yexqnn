// 年末調整アプリ 質問と分岐の定義（令和8年分）
// 質問の番号（0-1、2-3 など）は設計書「年末調整かんたん入力アプリ（分岐の全パターン）」と同じ
// 画面のひな形 T と、答えから画面の並びを作る flow() を持つ。計算は calc.js（window.Nencho）、判定のまとめは app.js の derive()
(function () {
  'use strict';
  var MAN = 10000;

  // ---- 共通の部品 ----
  function g(S, path) {
    var o = S.d, p = path.split('.');
    for (var i = 0; i < p.length; i++) { if (o === undefined || o === null) return undefined; o = o[p[i]]; }
    return o;
  }
  function yen(n) { return Math.round(Number(n) || 0).toLocaleString('ja-JP') + '円'; }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  // 画面の文脈 c → 答えの置き場所
  //   'honnin' 'haigu' / 's0','s1'…＝親族の何人目 / 'ippan:0' 'kaigo:1' 'nenkin:0' 'jishin:0' 'shakai:0'＝何契約目
  function base(c) {
    if (c === 'honnin' || c === 'haigu') return c;
    if (/^s\d+$/.test(c)) return 'shinzoku.' + c.slice(1);
    if (/^\d+$/.test(c)) return 'shinzoku.' + c;
    if (/^\w+:\d+$/.test(c)) { var p = c.split(':'); return 'hoken.' + p[0] + '.' + p[1]; }
    return '';
  }
  function pidx(c) { return Number(String(c).replace(/^s/, '')); }
  function cidx(c) { return Number(String(c).split(':')[1]); }
  function ctype(c) { return String(c).split(':')[0]; }

  var YESNO = [{ v: 'yes', label: 'はい' }, { v: 'no', label: 'いいえ' }];

  var BLOCKS = ['入口', '本人', '収入', '本人の状況', '配偶者', '親族', '所得金額調整控除', '保険', '住宅ローン', '年末調整でできないもの', '確認'];

  var ZOKU = [
    ['ko', '子', '子'], ['mago', '孫', '孫'], ['chichi', '父', '父'], ['haha', '母', '母'],
    ['sofu', '祖父', '祖父'], ['sobo', '祖母', '祖母'], ['kyodai', '兄弟姉妹', '兄弟姉妹'],
    ['gifu', '配偶者の父', '義父'], ['gibo', '配偶者の母', '義母'], ['giso', '配偶者の祖父母', '義祖父母'],
    ['sonota', 'その他の親族（おじ・おば・おい・めい など）', '親族'],
    ['satogo', '里子・養護を委託された老人', '里子等'], ['gai', '親族ではない', '']
  ];
  var OYA = ['chichi', 'haha', 'sofu', 'sobo', 'gifu', 'gibo', 'giso']; // 同居老親等になりうる続柄
  function zokuLabel(v, full) { for (var i = 0; i < ZOKU.length; i++) if (ZOKU[i][0] === v) return full ? ZOKU[i][1] : ZOKU[i][2]; return ''; }

  var TECHO = [
    { v: 'none', label: 'いいえ（持っていない・どれにも当たらない）' },
    { v: 'shintai', label: '身体障害者手帳' },
    { v: 'seishin', label: '精神障害者保健福祉手帳' },
    { v: 'ryoiku', label: '療育手帳など（知的障害）' },
    { v: 'sensho', label: '戦傷病者手帳' },
    { v: 'genbaku', label: '原爆被爆者で、厚生労働大臣の認定を受けている' },
    { v: 'netakiri', label: 'いつも寝たきりで、複雑な介護が必要' },
    { v: 'nintei', label: '65歳以上で、市町村長などから障害者の認定を受けている' },
    { v: 'jiriben', label: '精神上の障害で、物事を判断する力を欠く状態が続いている' }
  ];
  var TOKYU = {
    shintai: [1, 2, 3, 4, 5, 6].map(function (n) { return { v: String(n), label: n + '級' }; }),
    seishin: [1, 2, 3].map(function (n) { return { v: String(n), label: n + '級' }; }),
    ryoiku: [{ v: 'judo', label: '重度（A など）' }, { v: 'sonota', label: 'それ以外' }],
    sensho: [{ v: 'tokubetsu', label: '特別項症〜第3項症' }, { v: 'sonota', label: '第4項症以下' }],
    nintei: [{ v: 'tokubetsu', label: '特別障害者に当たるという認定' }, { v: 'ippan', label: '障害者に当たるという認定' }]
  };
  function techoLabel(v) { for (var i = 0; i < TECHO.length; i++) if (TECHO[i].v === v) return TECHO[i].label; return ''; }
  function tokyuLabel(t, v) { var l = TOKYU[t] || []; for (var i = 0; i < l.length; i++) if (l[i].v === v) return l[i].label; return ''; }
  var SHOGAI_LABEL = { tokubetsu: '特別障害者', ippan: '障害者（一般）' };

  var SONOTA = [
    { k: 'jigyo', label: '副業・フリーランス（事業）', s: '収入', e: '経費' },
    { k: 'fudosan', label: '家賃収入（不動産）', s: '収入', e: '経費' },
    { k: 'nenkin', label: '公的年金（所得の額を直接入れる）', direct: true },
    { k: 'zatsu', label: '原稿料・フリマなど（雑）', s: '収入', e: '経費' },
    { k: 'haito', label: '配当（申告する分だけ）', s: '収入', e: '借入金の利子' },
    { k: 'ichiji', label: '保険の満期金・懸賞（一時）', s: '受け取った額', e: 'かかった額（払った保険料など）' },
    { k: 'joto', label: '株・不動産を売った（申告する分だけ）', s: '売った値段', e: '買った値段と費用' }
  ];

  var HOKEN_TYPES = [
    { v: 'ippan', label: '生命保険（一般の生命保険）' },
    { v: 'kaigo', label: '医療・がん・介護の保険（介護医療保険）' },
    { v: 'nenkin', label: '個人年金保険' },
    { v: 'jishin', label: '地震保険（火災保険とセットのものを含む）' },
    { v: 'shakai', label: '国民年金・国民健康保険など（自分で払った社会保険料）' },
    { v: 'shokibo', label: 'iDeCo・小規模企業共済など' },
    { v: 'nashi', label: 'どれもない', excl: true }
  ];
  var LIFE_NAME = { ippan: '一般の生命保険', kaigo: '介護医療保険', nenkin: '個人年金保険', jishin: '地震保険', shakai: '社会保険料' };
  var UKE = [
    { v: 'honnin', label: 'あなた本人', f: '本人' },
    { v: 'haigu', label: '配偶者（夫・妻）', f: '配偶者' },
    { v: 'ko', label: '子', f: '子' },
    { v: 'fubo', label: '父母', f: '父母' },
    { v: 'sonota', label: 'その他の親族', f: '親族' },
    { v: 'tanin', label: '親族ではない人', f: '' }
  ];
  function ukeLabel(v, full) { for (var i = 0; i < UKE.length; i++) if (UKE[i].v === v) return full ? UKE[i].label : UKE[i].f; return ''; }
  var SHAKAI = [
    { v: 'kokunen', label: '国民年金' }, { v: 'kikin', label: '国民年金基金' },
    { v: 'kokuho', label: '国民健康保険' }, { v: 'nini', label: '任意継続の健康保険' },
    { v: 'koki', label: '後期高齢者医療' }, { v: 'kaigo', label: '介護保険' }, { v: 'sonota', label: 'その他' }
  ];
  function shakaiLabel(v) { for (var i = 0; i < SHAKAI.length; i++) if (SHAKAI[i].v === v) return SHAKAI[i].label; return ''; }
  var SHOKIBO = [
    '小規模企業共済の掛金（中小企業基盤整備機構の共済）',
    '企業型DC（企業型確定拠出年金）の本人の掛金',
    'iDeCo（個人型確定拠出年金）の掛金',
    '心身障害者扶養共済の掛金'
  ];
  var KAKUTEI9 = [
    { v: 'iryo', label: '医療費が多かった（医療費控除・セルフメディケーション税制）' },
    { v: 'furusato', label: 'ふるさと納税を6自治体以上にした、またはワンストップ特例の申請を出していない（その他の寄附も）' },
    { v: 'zasson', label: '災害や盗難にあった（雑損控除）' },
    { v: 'kabu', label: '株の損失を翌年以降に繰り越したい' },
    { v: 'nashi', label: 'どれも当てはまらない', excl: true }
  ];
  var KISO_RANGE = ['489万円以下', '489万円超655万円以下', '655万円超900万円以下', '900万円超950万円以下', '950万円超1,000万円以下',
    '1,000万円超2,350万円以下', '2,350万円超2,400万円以下', '2,400万円超2,450万円以下', '2,450万円超2,500万円以下'];
  var HAI_RANGE = ['', '所得62万円以下で70歳以上', '所得62万円以下で70歳未満', '所得62万円超95万円以下', '所得95万円超133万円以下'];

  // 人の呼び方（画面の上に出す）
  function personName(S, c) {
    if (c === 'honnin') return 'あなた';
    if (c === 'haigu') return '配偶者' + (g(S, 'haigu.shimei') ? '（' + g(S, 'haigu.shimei') + 'さん）' : '');
    var i = pidx(c), nm = g(S, 'shinzoku.' + i + '.shimei');
    return '親族' + (i + 1) + '人目' + (nm ? '（' + nm + 'さん）' : '');
  }
  function contractName(c, S) {
    var t = ctype(c), i = cidx(c);
    if (t === 'shakai') return '社会保険料 ' + (i + 1) + '件目';
    var nm = g(S, 'hoken.' + t + '.' + i + '.kaisha');
    return LIFE_NAME[t] + ' ' + (i + 1) + '契約目' + (nm ? '（' + nm + '）' : '');
  }
  // 収入の画面は 2-1 / 4-5 / 5-6 で使い回す
  function incNum(c, sub) { return (c === 'honnin' ? '2-' : c === 'haigu' ? '4-5' : '5-6') + (c === 'honnin' ? sub : ''); }
  function incBlock(c) { return c === 'honnin' ? 2 : c === 'haigu' ? 4 : 5; }
  function shogaiNum(c) { return c === 'honnin' ? '3-1' : c === 'haigu' ? '4-7' : '5-9'; }
  function shogaiBlock(c) { return c === 'honnin' ? 3 : c === 'haigu' ? 4 : 5; }
  function pd(D, c) { return c === 'honnin' ? D.honnin : c === 'haigu' ? D.haigu : D.shinzoku[pidx(c)]; }

  // 個人番号の入力のその場の確認（X.mn＝端末に保存しない番号の置き場）
  function mnLive(X, who) {
    var v = X && X.mn ? X.mn[who] : '';
    if (!v) return '';
    if (!/^\d{12}$/.test(v)) return box('個人番号は数字12けたです（いま ' + String(v).length + ' けた）。', true);
    if (!window.Nencho.kojinBangoOk(v)) return box('個人番号の数字が合っていないようです（検査用の数字が一致しません）。打ちまちがいがないか、カードと見比べてください。', true);
    return box('個人番号：12けた入りました。この端末には保存しません。');
  }
  // 年齢の知らせ（今年亡くなった人は、亡くなった日の時点で判定する）
  function ageBox(p, raw) {
    var s = '';
    if (raw && !window.Nencho.shiboOk(raw)) s += box('<b>亡くなった日は、令和8年（2026年）の日付だけ入れます。</b>それ以外の日付は使いません（12月31日の時点で判定します）。', true);
    if (!p || p.age === null) return s;
    if (p.shibo) return s + box('今年亡くなった方は、亡くなった日（' + p.shibo.replace(/-/g, '/') + '）の時点で判定します。その日の時点で <b>' + p.age + '歳</b> です。来年分の扶養控除等申告書には書きません。');
    return s + box('12月31日の時点で <b>' + p.age + '歳</b> です。');
  }
  function box(html, warn) { return '<div class="res' + (warn ? ' res-warn' : '') + '">' + html + '</div>'; }

  // ---- 画面のひな形 ----
  // kind: choice（選んだら次へ）/ multi（いくつでも）/ form（入力欄）/ money（金額1つ）/ sonota（給与以外の収入）/ info（結果の表示）/ list（一覧）/ end（終了）/ kakunin / kekka
  var T = {};

  // ===== ブロック0 入口 =====
  T['0-1'] = {
    num: '0-1', block: 0, kind: 'choice', k: 'nyu.main', opts: YESNO,
    q: 'この会社が、あなたのメインの勤め先ですか',
    lead: '「扶養控除等申告書」をこの会社に出していれば、メインの勤め先です。',
    help: {
      what: '年末調整は、1年分の給与から引かれた所得税を12月に精算する手続きです。メインの勤め先（扶養控除等申告書を出している会社）1か所だけで行います。',
      where: '年の初めや入社のときに会社へ出した「給与所得者の扶養控除等（異動）申告書」の控え。出したか分からなければ、会社の担当の人に聞いてください。'
    }
  };
  T['end-0-1'] = {
    num: '0-1', block: 0, kind: 'end', q: 'この会社では年末調整をしません',
    body: function () { return '<p>年末調整はメインの勤め先1か所だけで行います。この会社の給与は、メインの勤め先の年末調整には入りません。</p><p>2か所以上から給与をもらっている人は、確定申告が必要になることがあります。メインの勤め先か税務署に確かめてください。</p>'; }
  };
  T['0-2'] = {
    num: '0-2', block: 0, kind: 'choice', k: 'nyu.over2000', opts: YESNO,
    q: '今年の給与の合計は、2,000万円を超えそうですか',
    help: {
      what: '給与の合計が2,000万円を超える人は、会社では精算できません。自分で確定申告をします。',
      where: '毎月の給与明細の「総支給額」と、賞与の明細を足した今年の見込み。'
    }
  };
  T['end-0-2'] = {
    num: '0-2', block: 0, kind: 'end', q: '年末調整の対象外です。確定申告をしてください',
    body: function () { return '<p>給与が2,000万円を超える人は、会社の年末調整では精算しません。翌年の2月16日から3月15日ごろに、自分で確定申告をします。</p><p>来年分の「扶養控除等申告書」（令和9年分）は会社に出します。</p>'; }
  };
  T['0-3'] = {
    num: '0-3', block: 0, kind: 'choice', k: 'nyu.tochu',
    q: '今年の途中で、この会社に入りましたか',
    opts: [
      { v: 'no', label: 'いいえ（1月より前から勤めている）' },
      { v: 'zenshoku', label: 'はい。前の勤め先からも今年の給与をもらった' },
      { v: 'nohyo', label: 'はい。前の勤め先の源泉徴収票が手に入らない' },
      { v: 'nashi', label: 'はい。今年はほかに給与をもらっていない' }
    ],
    help: {
      what: '年の途中で入った人は、前の勤め先の給与も合わせて精算します。そのために前の勤め先の「源泉徴収票」が必要です。手に入らないと、会社では年末調整ができず、確定申告になります。',
      where: '前の勤め先が退職のあとに渡す（送る）「令和8年分 給与所得の源泉徴収票」。'
    }
  };
  T['0-3b'] = {
    num: '0-3', block: 0, kind: 'form', q: '前の勤め先の源泉徴収票を見て、写してください',
    lead: 'ここで入れた支払金額は、次の「給与の額面」にも含めてください。',
    fields: [
      { k: 'nyu.zen.kaisha', label: '前の勤め先の名前', type: 'text' },
      { k: 'nyu.zen.shiharai', label: '支払金額', type: 'money', req: true },
      { k: 'nyu.zen.shaho', label: '社会保険料等の金額', type: 'money' },
      { k: 'nyu.zen.gensen', label: '源泉徴収税額', type: 'money' }
    ],
    help: {
      what: '前の勤め先の給与と、そこで引かれた税金・社会保険料を、この会社の年末調整で合わせて精算します。源泉徴収票そのものも会社に出します。',
      where: '源泉徴収票のいちばん上の段の「支払金額」、その右の「社会保険料等の金額」、「源泉徴収税額」。'
    }
  };
  T['end-0-3'] = {
    num: '0-3', block: 0, kind: 'end', q: '会社では年末調整ができません。確定申告をしてください',
    body: function () { return '<p>前の勤め先の源泉徴収票がないと、前の勤め先の給与を合わせた精算ができません。</p><p>前の勤め先に源泉徴収票を出してもらうよう頼んでください。手に入ったら、このアプリの0-3で「前の勤め先からも今年の給与をもらった」を選び直せば続きができます。手に入らないままなら、翌年に自分で確定申告をします。</p>'; }
  };
  T['0-4'] = {
    num: '0-4', block: 0, kind: 'choice', k: 'nyu.kakemochi', opts: YESNO,
    q: 'ほかにも給与をもらっている勤め先がありますか（掛け持ち）',
    help: {
      what: 'メインでない勤め先の給与は、この会社の年末調整には入りません。ただし合計所得の見込み（基礎控除などの判定）には足します。確定申告が必要になることがあります。',
      where: '掛け持ち先の給与明細。'
    }
  };
  T['0-4b'] = {
    num: '0-4', block: 0, kind: 'money', k: 'nyu.kakemochiGaku', req: true,
    q: '掛け持ち先の給与（額面）は、今年いくらになりそうですか',
    help: {
      what: '税金などが引かれる前の額面です。合計所得の見込みに足します（この会社の年末調整の精算には入りません）。',
      where: '掛け持ち先の給与明細の「総支給額」を、1〜12月の見込みで足した額。'
    },
    live: function (c, S, D) { return box('給与の合計（この会社＋掛け持ち）は <b>' + yen(D.honnin.kyuyoTotal) + '</b> の見込みです。'); }
  };
  T['0-5'] = {
    num: '0-5', block: 0, kind: 'choice', k: 'nyu.kyoju', opts: YESNO,
    q: '日本に住んでいますか',
    lead: '日本に住所がある、または日本に1年以上住んでいる場合は「はい」。',
    help: { what: '日本に住んでいる人（居住者）だけが年末調整の対象です。海外に住んでいる人（非居住者）は対象外です。', where: '' }
  };
  T['end-0-5'] = {
    num: '0-5', block: 0, kind: 'end', q: '年末調整の対象外です',
    body: function () { return '<p>日本に住んでいない人（非居住者）は、年末調整の対象になりません。税金の扱いは会社の担当の人に確かめてください。</p>'; }
  };
  T['0-6'] = {
    num: '0-6', block: 0, kind: 'choice', k: 'nyu.zaiseki',
    q: '12月の給与をもらうまで、この会社に在籍しますか',
    opts: [
      { v: 'yes', label: 'はい' },
      { v: 'reigai', label: 'いいえ。ただし会社から「年末調整をする」と言われている' },
      { v: 'no', label: 'いいえ（12月より前に辞める）' }
    ],
    help: {
      what: '年の途中で辞める人は、原則として年末調整の対象外です。例外（12月の給与をもらった後に辞める、パートで1年の給与が136万円以下、心身の障害で辞めた など）があるので、会社に確かめてください。',
      where: ''
    }
  };
  T['end-0-6'] = {
    num: '0-6', block: 0, kind: 'end', q: '原則として、年末調整の対象外です',
    body: function () { return '<p>年の途中で辞める人は、原則として年末調整の対象外です。辞めるときに会社から源泉徴収票を受け取り、次の勤め先に出すか、翌年に自分で確定申告をします。</p><p>例外（12月の給与をもらった後に辞める、パートで1年の給与が136万円以下、心身の障害で辞めた など）に当たるかは、会社に確かめてください。当たるなら、0-6で2つ目の答えを選び直すと続きができます。</p>'; }
  };

  // ===== ブロック1 本人 =====
  T['1-1'] = {
    num: '1-1', block: 1, kind: 'form', q: 'あなたの名前を入れてください',
    fields: [
      { k: 'honnin.shimei', label: '氏名', type: 'text', req: true, ph: '例：山田 太郎' },
      { k: 'honnin.kana', label: 'フリガナ', type: 'text', req: true, ph: '例：ヤマダ タロウ' },
      { k: 'honnin.shainNo', label: '社員番号', type: 'text', ph: '会社の台帳と突き合わせるのに使います' },
      { mn: 'honnin', label: '個人番号（マイナンバー）12けた', type: 'mynum' }
    ],
    lead: '個人番号（マイナンバー）は、会社から書くように言われたときだけ入れます。この番号は端末に保存しません。ページを閉じる・読み込み直すと消えるので、印刷の直前に入れてください。',
    help: { what: '申告書の「あなたの氏名」の欄に入ります。あなた自身の個人番号を書く欄は「扶養控除等申告書」にあります（③④の紙にはありません）。', where: '住民票や健康保険の資格確認書と同じ漢字で書きます。個人番号は、マイナンバーカードの裏か、個人番号つきの住民票で確かめます。' },
    live: function (c, S, D, X) { return mnLive(X, 'honnin'); }
  };
  T['1-2'] = {
    num: '1-2', block: 1, kind: 'form', q: 'あなたの生年月日を入れてください',
    fields: [{ k: 'honnin.birth', label: '生年月日', type: 'date', req: true }],
    help: { what: '年齢は12月31日の時点で数えます（1月1日生まれの人は1つ上に数えます）。', where: '' },
    live: function (c, S, D) { return D.honnin.age !== null ? box('12月31日の時点で <b>' + D.honnin.age + '歳</b> です。') : ''; }
  };
  T['1-3'] = {
    num: '1-3', block: 1, kind: 'form', q: 'あなたの住所を入れてください',
    fields: [
      { k: 'honnin.zip', label: '郵便番号', type: 'zip', ph: '例：100-0001' },
      { k: 'honnin.addr', label: '住所', type: 'text', req: true, ph: '例：東京都千代田区千代田1-1' }
    ],
    help: { what: '申告書の「あなたの住所又は居所」の欄に入ります。住所から、住民税の届け先になる区役所・市役所・町村役場を出します。', where: '住民票の住所（12月31日の時点の見込み）。住民税は、翌年1月1日に住んでいる市区町村に納めます。' },
    live: function (c, S, D) {
      var y = D.honnin.yakusho;
      if (!g(S, 'honnin.addr')) return '';
      return y ? box('この住所の役所：<b>' + esc(y.madoguchi) + '</b>（書類のあて先は ' + esc(y.ate) + '）<br><small>住所の文字から出しためやすです。都道府県から入れると正確になります。</small>')
        : box('住所から役所を読み取れませんでした。「東京都千代田区…」のように、都道府県・市区町村から入れてください。', true);
    }
  };
  T['1-4'] = {
    num: '1-4', block: 1, kind: 'choice', k: 'honnin.setainushi', opts: YESNO,
    q: '世帯主は、あなたですか',
    help: { what: '世帯主は、住民票でその世帯の代表になっている人です。来年分の扶養控除等申告書に書きます。', where: '住民票の「世帯主」の欄。' }
  };
  T['1-4b'] = {
    num: '1-4', block: 1, kind: 'form', q: '世帯主の名前と、あなたから見た続柄を入れてください',
    fields: [
      { k: 'honnin.setaiName', label: '世帯主の氏名', type: 'text', req: true },
      { k: 'honnin.setaiZoku', label: 'あなたから見た続柄', type: 'text', ph: '例：父' }
    ],
    help: { what: '来年分の扶養控除等申告書の「世帯主の氏名」「あなたとの続柄」に書きます。', where: '住民票の「世帯主」と「続柄」の欄。' }
  };
  T['1-6'] = {
    num: '1-6', block: 1, kind: 'choice', k: 'honnin.haigu',
    opts: [{ v: 'ari', label: 'いる' }, { v: 'nashi', label: 'いない' }],
    q: '婚姻届を出している夫または妻（配偶者）はいますか',
    lead: '12月31日の時点で考えます。今年亡くなった場合は「いる」を選びます。',
    help: { what: '事実婚（内縁）の相手は入りません。配偶者がいると、配偶者控除・配偶者特別控除の質問に進みます。', where: '' }
  };

  // ===== ブロック2 収入（本人・配偶者・親族で使い回す） =====
  T['inc1'] = {
    num: function (c) { return incNum(c, '1'); }, block: incBlock, kind: 'money',
    who: function (c, S) { return c === 'honnin' ? '' : personName(S, c); },
    k: function (c) { return base(c) + '.inc.kyuyo'; }, req: true,
    q: function (c) {
      return c === 'honnin' ? '今年1〜12月の給与の額面（税金などが引かれる前）は、いくらになりそうですか'
        : 'この人の今年1〜12月の給与の額面は、いくらになりそうですか（なければ 0）';
    },
    lead: function (c, S) {
      if (c !== 'honnin') return '給与がなくても 0 を入れてください。';
      var z = g(S, 'nyu.zen.shiharai');
      var s = '賞与（ボーナス）を含めます。通勤手当など税金がかからない分は入れません。';
      if (g(S, 'nyu.tochu') === 'zenshoku') s += '前の勤め先の分（' + yen(z) + '）も含めてください。';
      if (g(S, 'nyu.kakemochi') === 'yes') s += '掛け持ち先の分は含めません（0-4で入れた分を自動で足します）。';
      return s;
    },
    help: function (c) {
      return c === 'honnin'
        ? { what: '入れた額から「給与所得」（給与の収入から、決まった額を引いた残り）を自動で出します。12月までの見込みで構いません。', where: '給与明細の「総支給額」から通勤手当を引いた額を、1〜12月分と賞与の分だけ足します。' }
        : { what: '配偶者や親族の所得で、控除が受けられるか・いくらかが決まります。給与の額面から給与所得を自動で出します。', where: 'その人の給与明細、または勤め先の源泉徴収票の「支払金額」。分からなければ見込みで構いません。' };
    },
    live: function (c, S, D) {
      var p = pd(D, c); if (!p) return '';
      var kyuyo = c === 'honnin' ? p.kyuyoTotal : p.kyuyo;
      var s = '給与所得は <b>' + yen(p.kyuyoShotoku) + '</b> です。';
      if (c === 'honnin' && p.kakemochi) s = '給与の合計（掛け持ち分 ' + yen(p.kakemochi) + ' を含む）' + yen(kyuyo) + ' → ' + s;
      if (c === 'honnin' && p.kyuyo > 850 * MAN) s += '<br>給与が850万円を超えるので、あとで「所得金額調整控除」を確かめます。';
      return box(s);
    }
  };
  T['inc2'] = {
    num: function (c) { return incNum(c, '2'); }, block: incBlock, kind: 'choice',
    who: function (c, S) { return c === 'honnin' ? '' : personName(S, c); },
    k: function (c) { return base(c) + '.inc.sonotaAri'; }, opts: YESNO,
    q: function (c) { return c === 'honnin' ? '給与のほかに収入はありますか' : 'この人に、給与のほかの収入はありますか'; },
    help: {
      what: '副業・家賃・年金・配当などの収入です。次のものは入れません：源泉ありの特定口座で申告しない株、申告しない配当、預金の利子、NISA、遺族年金・障害年金、失業給付、育休の給付、出産手当金、傷病手当金、児童手当、宝くじ。退職金はこのデモでは扱いません。',
      where: '年金の源泉徴収票、支払調書、確定申告の控えなど。'
    }
  };
  T['inc3'] = {
    num: function (c) { return incNum(c, '3'); }, block: incBlock, kind: 'sonota',
    who: function (c, S) { return c === 'honnin' ? '' : personName(S, c); },
    q: '当てはまる収入を選んで、金額を入れてください',
    lead: '種類ごとに「収入」と「経費」を入れると、所得（もうけ）を自動で出します。',
    help: {
      what: '所得＝収入−経費です。一時所得（保険の満期金など）は（収入−かかった額−50万円）÷2 になります。公的年金は、所得の額を直接入れてください（年金の計算表はこのデモに入っていません）。',
      where: '公的年金は「公的年金等の源泉徴収票」。副業は帳簿や支払調書。'
    },
    live: function (c, S, D) { var p = pd(D, c); return p ? box('給与以外の所得の合計は <b>' + yen(p.sonota) + '</b> です。') : ''; }
  };
  T['2-5'] = {
    num: '2-5', block: 2, kind: 'info', q: 'あなたの合計所得と基礎控除',
    body: function (c, S, D) {
      var h = D.honnin, k = D.kiso;
      var s = '<table class="tbl"><tr><th>給与所得</th><td>' + yen(h.kyuyoShotoku) + '</td></tr>' +
        '<tr><th>給与以外の所得</th><td>' + yen(h.sonota) + '</td></tr>' +
        '<tr><th>合計所得の見込み</th><td><b>' + yen(h.gokei) + '</b></td></tr>' +
        '<tr><th>基礎控除の額</th><td><b>' + yen(k.gaku) + '</b></td></tr>' +
        '<tr><th>区分Ⅰ</th><td>' + (k.kubun1 || 'なし（合計所得が1,000万円超）') + '</td></tr></table>';
      s += box(TXT.kiso(D));
      if (h.kyuyo > 850 * MAN) s += '<p>給与が850万円を超えるので、6で所得金額調整控除を確かめます。</p>';
      return s;
    },
    help: { what: '基礎控除は、合計所得で額が決まる、だれでも受けられる控除です。区分Ⅰ（A・B・C）は、配偶者控除の額を決めるのに使います。', where: '' }
  };

  // ===== ブロック3 本人の状況（障害者は配偶者・親族で使い回す） =====
  T['shogai'] = {
    num: shogaiNum, block: shogaiBlock, kind: 'choice',
    who: function (c, S) { return c === 'honnin' ? '' : personName(S, c); },
    k: function (c) { return base(c) + '.shogai.techo'; }, opts: TECHO,
    q: function (c) { return c === 'honnin' ? '障害者手帳などを持っていますか' : 'この人は障害者手帳などを持っていますか'; },
    help: {
      what: '障害者控除の判定に使います。手帳の種類と等級で「特別障害者」か「障害者（一般）」かが決まります。',
      where: '手帳の表紙の内側にある「等級」「程度」の欄。'
    }
  };
  T['tokyu'] = {
    num: shogaiNum, block: shogaiBlock, kind: 'choice',
    who: function (c, S) { return c === 'honnin' ? '' : personName(S, c); },
    k: function (c) { return base(c) + '.shogai.tokyu'; },
    opts: function (c, S) { return TOKYU[g(S, base(c) + '.shogai.techo')] || []; },
    q: function (c, S) { return techoLabel(g(S, base(c) + '.shogai.techo')) + 'の等級・程度は？'; },
    help: { what: '身体1・2級、精神1級、療育の重度などは「特別障害者」、それ以外は「障害者（一般）」です。', where: '手帳の「等級」「程度」の欄。' },
    live: function (c, S, D) { var p = pd(D, c); return p && p.shogai ? box('判定：<b>' + SHOGAI_LABEL[p.shogai] + '</b>') : ''; }
  };
  T['dokyo'] = {
    num: shogaiNum, block: shogaiBlock, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.shogai.dokyo'; }, opts: YESNO,
    q: 'この人は、あなたか、あなたと同じ家計の家族と、いつも同居していますか',
    help: { what: '特別障害者で、いつも同居している場合は「同居特別障害者」になります。老人ホームなどに入っている場合は同居になりません。', where: '' }
  };
  T['3-2'] = {
    num: '3-2', block: 3, kind: 'choice', k: 'honnin.kekkon', q: '結婚の状況を選んでください',
    opts: [{ v: 'mikon', label: '結婚したことがない（未婚）' }, { v: 'rikon', label: '離婚した' }, { v: 'shibetsu', label: '配偶者と死別した' }, { v: 'fumei', label: '配偶者の生死が分からない' }],
    help: { what: '寡婦控除・ひとり親控除の判定に使います。合計所得が500万円を超える人は対象外です。', where: '' }
  };
  T['3-4'] = {
    num: '3-4', block: 3, kind: 'choice', k: 'honnin.jijitsukon', opts: YESNO,
    q: '事実婚の相手はいますか',
    lead: '住民票の続柄が「夫（未届）」「妻（未届）」などになっている相手のことです。',
    help: { what: '事実婚の相手がいると、寡婦控除・ひとり親控除は受けられません。', where: '住民票の「続柄」の欄。' }
  };
  T['3-5'] = {
    num: '3-5', block: 3, kind: 'choice', k: 'honnin.koAri', opts: YESNO,
    q: '同じ家計で暮らしている子はいますか（生計を一にする子）',
    lead: '子の所得が62万円以下で、ほかの人の扶養に入っていない子です。',
    help: { what: '当てはまる子がいれば、男女どちらも「ひとり親控除」の対象です。', where: '' },
    live: function (c, S, D) { return g(S, 'honnin.koAri') ? box(TXT.kafu(D)) : ''; }
  };
  T['3-6'] = {
    num: '3-6', block: 3, kind: 'choice', k: 'honnin.seibetsu',
    opts: [{ v: 'f', label: '女性' }, { v: 'm', label: '男性' }],
    q: 'あなたの性別は？',
    help: { what: '子がいない場合、寡婦控除は女性だけが対象です（死別・生死不明、または離婚して子以外の扶養親族がいる場合）。', where: '' },
    live: function (c, S, D) { return g(S, 'honnin.seibetsu') ? box(TXT.kafu(D)) : ''; }
  };
  T['3-6b'] = {
    num: '3-6', block: 3, kind: 'choice', k: 'honnin.fuyoAri', opts: YESNO,
    q: '子以外に、扶養している親族はいますか（親など）',
    help: { what: '離婚した女性は、子以外の扶養親族がいれば寡婦控除の対象です。', where: '' },
    live: function (c, S, D) { return g(S, 'honnin.fuyoAri') ? box(TXT.kafu(D)) : ''; }
  };
  T['3-7'] = {
    num: '3-7', block: 3, kind: 'choice', k: 'honnin.gakusei',
    opts: [{ v: 'no', label: 'いいえ' }, { v: 'daigaku', label: 'はい。大学・高校など' }, { v: 'senshu', label: 'はい。専修学校・各種学校・職業訓練' }],
    q: 'あなたは学生ですか',
    help: {
      what: '勤労学生控除の判定に使います。合計所得が89万円以下（給与だけなら額面163万円以下）で、給与など勤労以外の所得が10万円以下なら対象です。専修学校・各種学校・職業訓練の人は、学校の証明書が要ります。',
      where: '学生証。専修学校などは学校が出す証明書。'
    },
    live: function (c, S, D) {
      var v = g(S, 'honnin.gakusei'); if (!v || v === 'no') return '';
      return D.honnin.gakuseiOk ? box('<b>勤労学生控除の対象です。</b>（扶養控除等申告書に書きます）') : box('所得の条件に合わないため、勤労学生控除は受けられません。', true);
    }
  };

  // ===== ブロック4 配偶者 =====
  T['4-2'] = {
    num: '4-2', block: 4, kind: 'choice', k: 'haigu.seikei', opts: YESNO,
    q: '配偶者と同じ家計で暮らしていますか（生計を一にする）',
    lead: '同居している、または別居でも生活費を送っていれば「はい」。',
    help: { what: '同じ家計でないと、配偶者控除・配偶者特別控除は受けられません。', where: '' }
  };
  T['4-3'] = {
    num: '4-3', block: 4, kind: 'choice', k: 'haigu.senjusha', opts: YESNO,
    q: '配偶者は、家族の事業を手伝って、そこから給与をもらっていますか（事業専従者）',
    help: { what: '家族が営む事業の専従者として給与をもらっている人は、配偶者控除の対象になりません。', where: '家族の確定申告書の「事業専従者」の欄。' }
  };
  T['4-4'] = {
    num: '4-4', block: 4, kind: 'choice', k: 'haigu.hoka', opts: YESNO,
    q: '配偶者は、ほかの人の扶養に入っていますか',
    help: { what: '同じ人を2人の扶養には入れられません。', where: '' }
  };
  T['4-1'] = {
    num: '4-1', block: 4, kind: 'form', q: '配偶者の名前と生年月日を入れてください',
    fields: [
      { k: 'haigu.shimei', label: '氏名', type: 'text', req: true },
      { k: 'haigu.kana', label: 'フリガナ', type: 'text', req: true },
      { k: 'haigu.birth', label: '生年月日', type: 'date', req: true },
      { k: 'haigu.shibo', label: '今年亡くなった場合だけ：亡くなった日（当てはまらなければ空のまま）', type: 'date' },
      { mn: 'haigu', label: '個人番号（マイナンバー）12けた', type: 'mynum' }
    ],
    lead: '個人番号（マイナンバー）は、会社から書くように言われたときだけ入れます。この番号は端末に保存しません。ページを閉じる・読み込み直すと消えるので、印刷の直前に入れてください。',
    help: { what: '申告書の「配偶者の氏名等」の欄に入ります。70歳以上かどうかで控除の額が変わります。年齢や同じ家計かどうかは、ふつうは12月31日の時点で判定しますが、今年亡くなった方は、亡くなった日の時点で判定します。個人番号は、③の紙の「配偶者の個人番号」の欄に入ります。', where: '' },
    live: function (c, S, D, X) { return ageBox(D.haigu, g(S, 'haigu.shibo')) + mnLive(X, 'haigu'); }
  };
  T['4-6'] = {
    num: '4-6', block: 4, kind: 'info', q: '配偶者の控除の判定',
    body: function (c, S, D) {
      var hg = D.haigu, s = '<table class="tbl"><tr><th>配偶者の合計所得</th><td>' + yen(hg.shotoku) + '</td></tr>';
      if (hg.res && hg.res.gaku) s += '<tr><th>区分Ⅱ</th><td>' + ['', '①', '②', '③', '④'][hg.res.kubun2] + '</td></tr><tr><th>' + hg.res.shurui + '</th><td><b>' + yen(hg.res.gaku) + '</b></td></tr>';
      s += '</table>';
      return s + box(TXT.haigu(D), !(hg.res && hg.res.gaku));
    },
    help: { what: '本人の区分Ⅰ（A・B・C）と、配偶者の所得（区分Ⅱ ①〜④）の組み合わせで額が決まります。本人の合計所得が1,000万円を超えると受けられません。', where: '' }
  };
  T['4-8'] = {
    num: '4-8', block: 4, kind: 'choice', k: 'haigu.kaigai', opts: YESNO,
    q: '配偶者は海外に住んでいますか',
    help: { what: '海外に住む配偶者について控除を受けるには、親族関係書類と送金関係書類が要ります。', where: '' }
  };
  T['4-8b'] = {
    num: '4-8', block: 4, kind: 'money', k: 'haigu.sokin',
    q: '今年、配偶者に送ったお金の合計は？',
    help: { what: '申告書の「生計を一にする事実」の欄に書きます。', where: '銀行の送金の記録。' }
  };

  // ===== ブロック5 親族 =====
  T['5-0'] = {
    num: '5-0', block: 5, kind: 'choice', k: 'fuyo.ari', opts: YESNO,
    q: '生活費を出している家族（配偶者のほか）はいますか',
    lead: '子・親など。16歳未満の子も入れてください（住民税のために書きます）。今年亡くなった家族も入れてください（亡くなった日の時点で判定します）。',
    help: { what: '年齢と所得で、どの紙のどの欄に書くか、控除が受けられるかが決まります。1人ずつ入れます。', where: '' },
    onSet: function (v, c, S) { if (v === 'yes' && !(S.d.shinzoku && S.d.shinzoku.length)) S.d.shinzoku = [{}]; }
  };
  T['5-1'] = {
    num: '5-1', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.zoku'; },
    opts: ZOKU.map(function (z) { return { v: z[0], label: z[1] }; }),
    q: 'この人は、あなたから見て何にあたりますか',
    help: { what: '6親等内の血族と3親等内の姻族（配偶者の親族）が対象です。里子や、養護を委託された老人も入ります。', where: '' }
  };
  T['5-2'] = {
    num: '5-2', block: 5, kind: 'form', who: function (c, S) { return personName(S, c); },
    q: 'この人の名前と生年月日を入れてください',
    fields: function (c) {
      var b = base(c);
      return [
        { k: b + '.shimei', label: '氏名', type: 'text', req: true },
        { k: b + '.kana', label: 'フリガナ', type: 'text', req: true },
        { k: b + '.birth', label: '生年月日', type: 'date', req: true },
        { k: b + '.shibo', label: '今年亡くなった場合だけ：亡くなった日（当てはまらなければ空のまま）', type: 'date' },
        { mn: 's' + pidx(c), label: '個人番号（マイナンバー）12けた', type: 'mynum' }
      ];
    },
    lead: '個人番号（マイナンバー）は、会社から書くように言われたときだけ入れます。この番号は端末に保存しません。ページを閉じる・読み込み直すと消えるので、印刷の直前に入れてください。',
    help: { what: '12月31日の時点の年齢で区分が決まります（16歳未満／16〜18歳／19〜22歳／23〜69歳／70歳以上）。今年亡くなった方は、亡くなった日を入れると、その日の時点の年齢で判定します。個人番号は、特定親族（19〜22歳で所得62万円超123万円以下）のときだけ③の紙に入ります。', where: '' },
    live: function (c, S, D, X) { var p = pd(D, c); return ageBox(p, g(S, base(c) + '.shibo')) + mnLive(X, 's' + pidx(c)); }
  };
  T['5-3'] = {
    num: '5-3', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.seikei'; }, opts: YESNO,
    q: 'この人と同じ家計で暮らしていますか（生計を一にする）',
    lead: '同居している、または別居でも仕送りをしていれば「はい」。',
    help: { what: '同じ家計でないと扶養の対象になりません。', where: '' }
  };
  T['5-4'] = {
    num: '5-4', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.senjusha'; }, opts: YESNO,
    q: 'この人は、家族の事業を手伝って給与をもらっていますか（事業専従者）',
    help: { what: '事業専従者は扶養の対象になりません。', where: '' }
  };
  T['5-5'] = {
    num: '5-5', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.hoka'; }, opts: YESNO,
    q: 'ほかの家族（配偶者など）が、この人について扶養控除や特定親族特別控除を受けますか',
    lead: '同じ人についての控除は、夫婦のどちらか一方だけが受けられます。配偶者の年末調整でこの人を書くなら「はい」を選びます。',
    help: { what: '扶養控除も、特定親族特別控除（19〜22歳で、所得が62万円超123万円以下の子など）も、同じ人について受けられるのは1人だけです。ほかの人が受けるなら、あなたは控除を受けません。扶養控除等申告書の「D 他の所得者が控除を受ける扶養親族等」の欄に書きます。例外として、配偶者が今年の途中で出国した（海外へ住所を移した）、または亡くなった場合は、判定する日が違うため、夫婦の両方で受けられることがあります。当てはまるときは、会社の担当の人か会計事務所に相談してください。', where: '配偶者の勤め先に出す申告書に、この人を書いているかどうか。' }
  };
  T['5-8'] = {
    num: '5-8', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.dokyo'; }, opts: YESNO,
    q: 'この人と、いつも同居していますか',
    help: { what: '70歳以上で、あなたか配偶者の父母・祖父母で、いつも同居している人は「同居老親等」になり、控除が多くなります。老人ホームなどに入っている人は同居になりません。', where: '' }
  };
  T['5-10'] = {
    num: '5-10', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.kaigai'; }, opts: YESNO,
    q: 'この人は海外に住んでいますか',
    help: { what: '海外に住む親族について控除を受けるには、親族関係書類と送金関係書類が要ります。30〜69歳の人は、さらに条件があります。', where: '' }
  };
  T['5-10b'] = {
    num: '5-10', block: 5, kind: 'choice', who: function (c, S) { return personName(S, c); },
    k: function (c) { return base(c) + '.kaigaiJiyu'; },
    opts: [{ v: 'ryugaku', label: '留学している' }, { v: 'shogai', label: '障害者である' }, { v: 'sokin38', label: 'あなたから年38万円以上の送金を受けている' }, { v: 'nashi', label: 'どれにも当たらない' }],
    q: 'この人に当てはまるものは？',
    help: { what: '海外に住む30〜69歳は、留学・障害者・年38万円以上の送金のどれかに当たらないと、扶養の対象になりません。', where: '留学ビザなどの書類、送金の記録。' }
  };
  T['5-7'] = {
    num: '5-7', block: 5, kind: 'info', who: function (c, S) { return personName(S, c); },
    q: 'この人の判定',
    body: function (c, S, D) {
      var p = pd(D, c); if (!p) return '';
      var s = '<table class="tbl"><tr><th>' + (p.shibo ? '亡くなった日（' + p.shibo.replace(/-/g, '/') + '）の年齢' : '12月31日の年齢') + '</th><td>' + (p.age === null ? '—' : p.age + '歳') + '</td></tr>' +
        '<tr><th>合計所得</th><td>' + yen(p.shotoku) + '</td></tr>' +
        '<tr><th>区分</th><td><b>' + esc(p.h.label) + '</b></td></tr>' +
        '<tr><th>書く紙と欄</th><td>' + esc(p.h.ran || '書かない') + '</td></tr>';
      if (p.tokuGaku) s += '<tr><th>特定親族特別控除</th><td><b>' + yen(p.tokuGaku) + '</b></td></tr>';
      if (p.shogai) s += '<tr><th>障害者</th><td>' + SHOGAI_LABEL[p.shogai] + (p.dokyoShogai ? '（同居特別障害者）' : '') + '</td></tr>';
      s += '</table>';
      return s + box(TXT.shinzoku(p), p.h.kubun === 'taishogai');
    },
    help: { what: '区分によって書く紙が変わります。③（このアプリで作る紙）に書くのは「特定親族」（19〜22歳で所得62万円超123万円以下）だけで、ほかは扶養控除等申告書に書きます。', where: '' }
  };
  T['5-L'] = {
    num: '5', block: 5, kind: 'list', q: '入れた親族の一覧',
    help: { what: '「もう1人追加」で続けて入れられます。入れ終わったら「次へ」。', where: '' }
  };

  // ===== ブロック6 所得金額調整控除 =====
  T['6-1'] = {
    num: '6-1', block: 6, kind: 'choice', k: 'chosei.sel',
    q: '次のうち、当てはまるものを1つ選んでください',
    lead: 'これまでの答えから、当てはまりそうなものを出しています。',
    opts: function (c, S, D) {
      var o = D.chosei.cands.map(function (x) { return { v: x.key, label: x.label }; });
      o.push({ v: 'none', label: o.length ? 'どれにも当たらない（書かない）' : '当てはまるものはない（書かない）' });
      return o;
    },
    help: {
      what: '給与の額面が850万円を超える人で、本人・同一生計配偶者・扶養親族が特別障害者のとき、または23歳未満の扶養親族がいるときに受けられます。2つ以上当たるときは、どれか1つを書けば足ります。控除額＝（給与の収入〈1,000万円まで〉−850万円）×10％、最高15万円。計算は会社がします。',
      where: ''
    },
    live: function (c, S, D) { return D.chosei.sel ? box('控除額のめやす：<b>' + yen(D.chosei.gaku) + '</b>（計算は会社がします）') : ''; }
  };

  // ===== ブロック7 保険・年金・掛金 =====
  T['7-0'] = {
    num: '7-0', block: 7, kind: 'multi', k: 'hoken.types', opts: HOKEN_TYPES,
    q: '今年、あなたが自分で払ったものを全部選んでください',
    lead: '給与から天引きされた社会保険料は入れません。',
    help: {
      what: '選んだものだけ、このあと1契約ずつ入れます。生命保険・介護医療保険・個人年金保険は、契約者（名義）が配偶者や子でも、あなたが保険料を払っていれば入れられます。あなたが払っていない契約は入れません。',
      where: '10〜11月ごろに保険会社や日本年金機構などから届く「控除証明書」。'
    },
    onSet: function (v, c, S) {
      (v || []).forEach(function (t) {
        if (['ippan', 'kaigo', 'nenkin', 'jishin', 'shakai'].indexOf(t) >= 0) {
          S.d.hoken = S.d.hoken || {};
          if (!S.d.hoken[t] || !S.d.hoken[t].length) S.d.hoken[t] = [{}];
        }
      });
    }
  };
  T['c-cert'] = {
    num: '7-5', block: 7, kind: 'form', who: contractName,
    q: '控除証明書を見て、契約の内容を写してください',
    fields: function (c) {
      var b = base(c), f = [
        { k: b + '.kaisha', label: '保険会社などの名前', type: 'text', req: true },
        { k: b + '.shurui', label: '保険の種類', type: 'text', ph: '例：終身保険' },
        { k: b + '.kikan', label: '保険期間', type: 'text', ph: '例：終身、10年' },
        { k: b + '.keiyakusha', label: '契約者の氏名', type: 'text' }
      ];
      if (ctype(c) === 'nenkin') f.push({ k: b + '.kaishi', label: '年金の支払開始日', type: 'date' });
      return f;
    },
    help: function (c) {
      return { what: '申告書の保険の行（会社名・種類・期間・契約者）に入ります。1枚の証明書に一般と介護医療の両方が書いてあるときは、それぞれの種類で分けて入れてください。', where: '控除証明書の「保険会社名」「保険種類」「保険期間」「契約者」' + (ctype(c) === 'nenkin' ? '「年金支払開始日」' : '') + 'の欄。' };
    }
  };
  T['c-uke'] = {
    num: '7-4', block: 7, kind: 'form', who: contractName,
    q: '保険金の受取人はだれですか',
    fields: function (c) {
      var b = base(c), o = ctype(c) === 'nenkin' ? UKE.filter(function (u) { return ['honnin', 'haigu', 'tanin'].indexOf(u.v) >= 0; }) : UKE;
      return [
        { k: b + '.uketorinin', label: '受取人の氏名', type: 'text', req: true },
        { k: b + '.ukeZoku', label: 'あなたから見た受取人', type: 'select', req: true, opts: o.map(function (u) { return { v: u.v, label: u.v === 'tanin' && ctype(c) === 'nenkin' ? 'あなたと配偶者以外の人' : u.label }; }) }
      ];
    },
    help: function (c) {
      return { what: ctype(c) === 'nenkin' ? '個人年金保険は、年金の受取人があなたか配偶者のときだけ控除の対象です。受取人が2人以上いるときは、全員が当てはまるときだけ対象です。' : '受取人が、あなた・配偶者・その他の親族のときだけ控除の対象です。受取人が2人以上いるときは、全員が当てはまるときだけ対象です（1人でも親族でない人がいれば「親族ではない人」を選びます）。', where: '控除証明書の「保険金受取人」「年金受取人」の欄。' };
    },
    live: function (c, S, D) {
      var z = g(S, base(c) + '.ukeZoku'); if (!z) return '';
      var ok = ctype(c) === 'nenkin' ? (z === 'honnin' || z === 'haigu') : z !== 'tanin';
      return ok ? box('この契約は控除の対象です。') : box('<b>この契約は対象外です。</b>' + (ctype(c) === 'nenkin' ? '個人年金保険は、受取人があなたか配偶者のときだけ対象です。' : '受取人が親族でないためです。') + '合計には入れません。', true);
    }
  };
  T['c-shinkyu'] = {
    num: '7-3', block: 7, kind: 'choice', who: contractName,
    k: function (c) { return base(c) + '.shinkyu'; },
    opts: [{ v: 'shin', label: '新（平成24年1月1日以後の契約）' }, { v: 'kyu', label: '旧（平成23年12月31日以前の契約）' }],
    q: '新しい契約ですか、古い契約ですか',
    help: { what: '新と旧で計算の式が違います。旧の契約で年9,000円以下なら、証明書を出さなくてよいです。', where: '控除証明書の「新・旧」「新制度」「旧制度」の表示。' }
  };
  T['c-gaku'] = {
    num: '7-5', block: 7, kind: 'money', who: contractName,
    k: function (c) { return base(c) + '.gaku'; }, req: true,
    q: '今年払った額（申告額）を入れてください',
    help: { what: '今年払った保険料から、配当金などを引いた額です。12月まで払う見込みの額が証明書に書いてあります。', where: '控除証明書の「申告額」（「12月末時点の見込額」と書いてあることもあります）。' },
    live: function (c, S, D) { return box(TXT.seimeiLive(D)); }
  };
  T['L-life'] = {
    num: '7-2', block: 7, kind: 'list',
    q: function (c) { return LIFE_NAME[c] + 'の一覧'; },
    help: { what: '「もう1契約追加」で続けて入れられます。入れ終わったら「次へ」。', where: '' }
  };
  T['j-cert'] = {
    num: '7-5', block: 7, kind: 'form', who: contractName,
    q: '控除証明書を見て、契約の内容を写してください',
    fields: function (c) {
      var b = base(c);
      return [
        { k: b + '.kaisha', label: '保険会社などの名前', type: 'text', req: true },
        { k: b + '.shurui', label: '保険の種類（目的）', type: 'text', ph: '例：地震保険' },
        { k: b + '.kikan', label: '保険期間', type: 'text', ph: '例：5年' },
        { k: b + '.keiyakusha', label: '契約者の氏名', type: 'text' },
        { k: b + '.kyojusha', label: '家に住んでいる人（家財を使っている人）の氏名', type: 'text' }
      ];
    },
    help: { what: '申告書の地震保険の行に入ります。', where: '損害保険会社の控除証明書。' }
  };
  T['j-kubun'] = {
    num: '7-7', block: 7, kind: 'choice', who: contractName,
    k: function (c) { return base(c) + '.kubun'; },
    opts: [{ v: 'jishin', label: '地震保険' }, { v: 'kyuchoki', label: '旧長期損害保険' }],
    q: 'どちらの区分ですか',
    help: { what: '旧長期損害保険は、平成18年12月31日以前の契約で、満期返戻金があり、保険期間が10年以上のものです。1つの契約が両方に当たるときは、どちらか一方で入れてください。', where: '控除証明書の「地震」「旧長期」の表示。' }
  };
  T['j-taisho'] = {
    num: '7-8', block: 7, kind: 'choice', who: contractName,
    k: function (c) { return base(c) + '.taisho'; }, opts: YESNO,
    q: 'あなたか、同じ家計の家族が住む家・使う家財の保険ですか',
    help: { what: '貸家や空き家などの保険は対象外です。', where: '' },
    live: function (c, S) { return g(S, base(c) + '.taisho') === 'no' ? box('<b>この契約は対象外です。</b>合計には入れません。', true) : ''; }
  };
  T['j-gaku'] = {
    num: '7-5', block: 7, kind: 'money', who: contractName,
    k: function (c) { return base(c) + '.gaku'; }, req: true,
    q: '今年払った額（申告額）を入れてください',
    help: { what: '地震保険は合計5万円まで、旧長期は1万5千円まで、両方で5万円までが控除になります。', where: '控除証明書の「申告額」。' },
    live: function (c, S, D) { return box('地震保険料控除：<b>' + yen(D.jishin.r.kei) + '</b>'); }
  };
  T['sh-shurui'] = {
    num: '7-9', block: 7, kind: 'choice', who: contractName,
    k: function (c) { return base(c) + '.shurui'; }, opts: SHAKAI,
    q: 'どの保険料ですか',
    help: { what: '国民年金・国民年金基金は控除証明書が必要です。国民健康保険などは証明書は要りませんが、金額が分かる物を手元に置いてください。', where: '日本年金機構などから届く控除証明書、納付の通知書。' }
  };
  T['sh-dare'] = {
    num: '7-10', block: 7, kind: 'choice', who: contractName,
    k: function (c) { return base(c) + '.dare'; },
    opts: [{ v: 'jibun', label: '自分の分' }, { v: 'kazoku', label: '同じ家計の家族の分を、自分が払った（例：子の国民年金）' }, { v: 'tenbiki', label: '家族の年金から天引きされた分' }],
    q: 'だれの分の保険料ですか',
    help: { what: '家族の分でも、あなたが払っていれば対象です。家族の年金から天引きされた分は対象外です。', where: '' },
    live: function (c, S) { return g(S, base(c) + '.dare') === 'tenbiki' ? box('<b>この保険料は対象外です。</b>払ったのがあなたではないためです。', true) : ''; }
  };
  T['sh-detail'] = {
    num: '7-9', block: 7, kind: 'form', who: contractName,
    q: '支払先と金額を入れてください',
    fields: function (c, S) {
      var b = base(c), f = [{ k: b + '.shiharaisaki', label: '支払先の名前', type: 'text', ph: '例：日本年金機構' }];
      if (g(S, b + '.dare') === 'kazoku') f.push({ k: b + '.dareName', label: 'だれの分か（氏名）', type: 'text', req: true });
      f.push({ k: b + '.gaku', label: '今年払った額', type: 'money', req: true });
      return f;
    },
    help: { what: '申告書の社会保険料の行に入ります。払った額がそのまま控除になります。', where: '控除証明書、または納付の通知書・領収書。' },
    live: function (c, S, D) { return box('社会保険料の合計：<b>' + yen(D.shakai.total) + '</b>'); }
  };
  T['7-11'] = {
    num: '7-11', block: 7, kind: 'form', q: '今年払った掛金を入れてください（ないものは空のまま）',
    lead: 'あなた本人の名義の掛金だけを入れます。家族名義の掛金（配偶者や子のiDeCoなど）は、あなたが払っていても入れないでください。',
    fields: SHOKIBO.map(function (l, i) { return { k: 'hoken.shokibo.' + i, label: l, type: 'money' }; }),
    help: { what: '給与から天引きされている分は入れません。払った額がそのまま控除になります。家族名義の掛金は、あなたが払っていても、あなたの年末調整では控除されません。', where: '各掛金の払込証明書（iDeCoは国民年金基金連合会から届く証明書）。' },
    live: function (c, S, D) { return box('小規模企業共済等掛金の合計：<b>' + yen(D.shokibo.total) + '</b>'); }
  };
  T['7-6'] = {
    num: '7-6', block: 7, kind: 'info', q: '保険料の控除のまとめ',
    body: function (c, S, D) {
      var r = D.seimei.r, s = '';
      if (D.seimei.any) {
        s += '<h3>生命保険料控除</h3><table class="tbl">' +
          '<tr><th>一般 ㋑</th><td>' + yen(r.i) + '</td></tr><tr><th>介護医療 ㋺</th><td>' + yen(r.ro) + '</td></tr>' +
          '<tr><th>個人年金 ㋩</th><td>' + yen(r.ha) + '</td></tr><tr><th>計（最高12万円）</th><td><b>' + yen(r.kei) + '</b></td></tr></table>';
        s += box(TXT.tokurei(D));
      }
      if (D.jishin.any) s += '<h3>地震保険料控除</h3>' + box('地震 ' + yen(D.jishin.r.bGaku) + '＋旧長期 ' + yen(D.jishin.r.cGaku) + ' → <b>' + yen(D.jishin.r.kei) + '</b>（最高5万円）');
      if (D.shakai.any) s += '<h3>社会保険料控除</h3>' + box('<b>' + yen(D.shakai.total) + '</b>');
      if (D.shokibo.any) s += '<h3>小規模企業共済等掛金控除</h3>' + box('<b>' + yen(D.shokibo.total) + '</b>');
      if (D.seimei.ng.length + D.jishin.ng.length + D.shakai.ng.length) s += box('対象外にした契約：' + D.seimei.ng.concat(D.jishin.ng, D.shakai.ng).map(esc).join('、'), true);
      return s || '<p>入力した保険・掛金はありません。</p>';
    },
    help: { what: '生命保険料は、一般・介護医療・個人年金それぞれ最高4万円（23歳未満の扶養親族がいて新の一般があれば、一般は最高6万円）、合計で最高12万円です。', where: '' }
  };

  // ===== ブロック8 住宅ローン =====
  T['8-1'] = {
    num: '8-1', block: 8, kind: 'choice', k: 'jutaku.ari', opts: YESNO,
    q: '住宅ローン控除（住宅借入金等特別控除）を受けていますか',
    help: { what: '家を買うために借りたローンの残高に応じて、税金が安くなる制度です。', where: '' }
  };
  T['8-2'] = {
    num: '8-2', block: 8, kind: 'choice', k: 'jutaku.ichinenme',
    opts: [{ v: 'yes', label: 'はい。今年が1年目' }, { v: 'no', label: 'いいえ。2年目以降' }],
    q: '住宅ローン控除は、今年が1年目ですか',
    help: { what: '1年目は年末調整ではできず、確定申告が必要です。2年目以降は、税務署から届いた申告書と、金融機関の残高証明書を会社に出せば年末調整でできます（このデモでは額の計算はしません）。', where: '税務署から届く「給与所得者の住宅借入金等特別控除申告書」、金融機関から届く「住宅取得資金に係る借入金の年末残高等証明書」。' }
  };

  // ===== ブロック9 年末調整でできないもの =====
  T['9-1'] = {
    num: '9-1', block: 9, kind: 'multi', k: 'dekinai', opts: KAKUTEI9,
    q: '次のうち、当てはまるものはありますか',
    help: { what: 'これらは年末調整ではできない控除です。当てはまる人は、翌年に自分で確定申告をします。', where: '' }
  };

  T['kakunin'] = { num: '確認', block: 10, kind: 'kakunin', q: '答えの確認', help: { what: '直したいブロックの「直す」を押すと、その質問に戻ります。直すと後ろの判定は自動でやり直します。', where: '' } };
  T['kekka'] = { num: '結果', block: 10, kind: 'kekka', q: '結果', help: { what: '判定のまとめ、紙のプレビュー、出す物の一覧です。', where: '' } };

  // ---- 答えから画面の並びを作る ----
  // 「まだ答えていない」ときは、先へ続く道を通る（進み具合の分母のため）
  function flow(S, D) {
    var f = [];
    function v(p) { return g(S, p); }
    function add() { for (var i = 0; i < arguments.length; i++) f.push(arguments[i]); }
    function income(c) { add('inc1@' + c, 'inc2@' + c); if (v(base(c) + '.inc.sonotaAri') === 'yes') add('inc3@' + c); }
    function shogai(c, p) {
      add('shogai@' + c);
      var t = v(base(c) + '.shogai.techo');
      if (TOKYU[t]) add('tokyu@' + c);
      if (c !== 'honnin' && p && p.shogai === 'tokubetsu') add('dokyo@' + c);
    }

    add('0-1'); if (v('nyu.main') === 'no') { add('end-0-1'); return f; }
    add('0-2'); if (v('nyu.over2000') === 'yes') { add('end-0-2'); return f; }
    add('0-3');
    if (v('nyu.tochu') === 'zenshoku') add('0-3b');
    if (v('nyu.tochu') === 'nohyo') { add('end-0-3'); return f; }
    add('0-4'); if (v('nyu.kakemochi') === 'yes') add('0-4b');
    add('0-5'); if (v('nyu.kyoju') === 'no') { add('end-0-5'); return f; }
    add('0-6'); if (v('nyu.zaiseki') === 'no') { add('end-0-6'); return f; }

    add('1-1', '1-2', '1-3', '1-4'); if (v('honnin.setainushi') === 'no') add('1-4b'); add('1-6');

    income('honnin'); add('2-5');

    shogai('honnin', D.honnin);
    if (v('honnin.haigu') !== 'ari') {
      add('3-2');
      if (D.honnin.gokei <= 500 * MAN) {
        add('3-4');
        if (v('honnin.jijitsukon') !== 'yes') {
          add('3-5');
          if (v('honnin.koAri') === 'no') {
            add('3-6');
            if (v('honnin.seibetsu') === 'f' && v('honnin.kekkon') === 'rikon') add('3-6b');
          }
        }
      }
    }
    add('3-7');

    if (v('honnin.haigu') === 'ari') {
      add('4-2');
      if (v('haigu.seikei') !== 'no') {
        add('4-3');
        if (v('haigu.senjusha') !== 'yes') {
          add('4-4');
          if (v('haigu.hoka') !== 'yes') {
            add('4-1'); income('haigu'); add('4-6');
            if (D.haigu && D.haigu.res && D.haigu.res.doitsuSeikei) shogai('haigu', D.haigu);
            add('4-8'); if (v('haigu.kaigai') === 'yes') add('4-8b');
          }
        }
      }
    }

    add('5-0');
    if (v('fuyo.ari') === 'yes') {
      (S.d.shinzoku || []).forEach(function (x, i) {
        var c = String(i), sc = 's' + i, p = D.shinzoku[i];
        add('5-1@' + c);
        if (x.zoku === 'gai') { add('5-7@' + c); return; }
        add('5-2@' + c, '5-3@' + c);
        if (x.seikei === 'no') { add('5-7@' + c); return; }
        add('5-4@' + c); if (x.senjusha === 'yes') { add('5-7@' + c); return; }
        add('5-5@' + c); if (x.hoka === 'yes') { add('5-7@' + c); return; }
        income(sc);
        if (p && p.h0.kubun !== 'taishogai') {
          if (p.age !== null && p.age >= 70 && OYA.indexOf(x.zoku) >= 0) add('5-8@' + c);
          if (['under16', 'ippan', 'tokuteiFuyo', 'rojinDokyo', 'rojinSonota'].indexOf(p.h0.kubun) >= 0) shogai(sc, p);
          add('5-10@' + c);
          if (x.kaigai === 'yes' && p.age !== null && p.age >= 30 && p.age < 70) add('5-10b@' + c);
        }
        add('5-7@' + c);
      });
      add('5-L');
    }

    if (D.honnin.kyuyo > 850 * MAN) add('6-1');

    add('7-0');
    var types = v('hoken.types') || [];
    ['ippan', 'kaigo', 'nenkin'].forEach(function (t) {
      if (types.indexOf(t) < 0) return;
      (g(S, 'hoken.' + t) || []).forEach(function (x, i) {
        var c = t + ':' + i;
        add('c-cert@' + c, 'c-uke@' + c);
        var ok = !x.ukeZoku || (t === 'nenkin' ? (x.ukeZoku === 'honnin' || x.ukeZoku === 'haigu') : x.ukeZoku !== 'tanin');
        if (ok) { if (t !== 'kaigo') add('c-shinkyu@' + c); add('c-gaku@' + c); }
      });
      add('L-life@' + t);
    });
    if (types.indexOf('jishin') >= 0) {
      (g(S, 'hoken.jishin') || []).forEach(function (x, i) {
        var c = 'jishin:' + i;
        add('j-cert@' + c, 'j-kubun@' + c, 'j-taisho@' + c);
        if (x.taisho !== 'no') add('j-gaku@' + c);
      });
      add('L-life@jishin');
    }
    if (types.indexOf('shakai') >= 0) {
      (g(S, 'hoken.shakai') || []).forEach(function (x, i) {
        var c = 'shakai:' + i;
        add('sh-shurui@' + c, 'sh-dare@' + c);
        if (x.dare !== 'tenbiki') add('sh-detail@' + c);
      });
      add('L-life@shakai');
    }
    if (types.indexOf('shokibo') >= 0) add('7-11');
    if (types.length && types.indexOf('nashi') < 0) add('7-6');

    add('8-1'); if (v('jutaku.ari') === 'yes') add('8-2');
    add('9-1');
    add('kakunin', 'kekka');
    return f;
  }

  // ---- 理由の文（画面と結果で共通） ----
  var TXT = {
    kiso: function (D) {
      var k = D.kiso;
      if (k.hantei < 0) return '合計所得が2,500万円を超えるため、基礎控除はありません。';
      return '合計所得 ' + yen(D.honnin.gokei) + ' が「' + KISO_RANGE[k.hantei] + '」に当たるため、基礎控除は ' + yen(k.gaku) + (k.kubun1 ? '、区分Ⅰは ' + k.kubun1 : '、区分Ⅰはなし') + ' です。';
    },
    haigu: function (D) {
      var hg = D.haigu;
      if (!hg) return '配偶者はいません。';
      if (!hg.eligible) return '配偶者の控除はありません（' + hg.riyuNg + '）。';
      var r = hg.res;
      if (!r.gaku) return '配偶者の控除はありません（' + (r.riyu || '') + '）。' + (r.doitsuSeikei ? '配偶者の所得が62万円以下なので、障害者控除と所得金額調整控除の判定には入ります。' : '');
      return '配偶者の所得 ' + yen(hg.shotoku) + '（' + HAI_RANGE[r.kubun2] + '）と区分Ⅰ ' + D.kiso.kubun1 + ' から、' + r.shurui + ' ' + yen(r.gaku) + ' です。';
    },
    shinzoku: function (p) {
      var h = p.h;
      if (h.kubun === 'taishogai') return '対象外です（' + (h.riyu || '') + '）。';
      if (h.kubun === 'd_ran') return 'ほかの人が控除を受けます。' + h.ran + 'に書きます。';
      var s = h.label + 'です。' + h.ran + 'に書きます。';
      if (h.riyu) s += '（' + h.riyu + '）';
      if (h.kubun === 'tokuteiShinzoku') s += 'このアプリで作る③の「特定親族特別控除申告書」の欄に入ります。';
      return s;
    },
    kafu: function (D) {
      var r = D.honnin.kafu;
      if (!r) return '';
      if (r.kubun === 'hitorioya') return '<b>ひとり親控除の対象です。</b>（扶養控除等申告書に書きます）';
      if (r.kubun === 'kafu') return '<b>寡婦控除の対象です。</b>（扶養控除等申告書に書きます）';
      return '寡婦控除・ひとり親控除は受けられません（' + r.riyu + '）。';
    },
    tokurei: function (D) {
      var sm = D.seimei;
      if (sm.r.tokurei) return '23歳未満の扶養親族（' + esc(sm.tokureiPerson ? sm.tokureiPerson.shimei : '') + 'さん）がいるので、新の一般の生命保険料に「計算式Ⅱ」（最高6万円）を自動で使いました。④の☆欄にこの人を書きます。';
      if (sm.u23 && !sm.r.A) return '23歳未満の扶養親族はいますが、新の一般の生命保険料がないので、ふつうの計算（最高4万円）です。';
      return '23歳未満の扶養親族はいないので、ふつうの計算（一般は最高4万円）です。';
    },
    seimeiLive: function (D) {
      var r = D.seimei.r;
      return '一般 ㋑ ' + yen(r.i) + '／介護医療 ㋺ ' + yen(r.ro) + '／個人年金 ㋩ ' + yen(r.ha) + '<br>生命保険料控除の計：<b>' + yen(r.kei) + '</b>' + (r.tokurei ? '（23歳未満の扶養親族の特例を使用）' : '');
    }
  };

  window.NenchoQ = {
    T: T, BLOCKS: BLOCKS, flow: flow, g: g, base: base, pidx: pidx, cidx: cidx, ctype: ctype, yen: yen, esc: esc, box: box,
    ZOKU: ZOKU, OYA: OYA, zokuLabel: zokuLabel, TECHO: TECHO, TOKYU: TOKYU, techoLabel: techoLabel, tokyuLabel: tokyuLabel, SHOGAI_LABEL: SHOGAI_LABEL,
    SONOTA: SONOTA, HOKEN_TYPES: HOKEN_TYPES, LIFE_NAME: LIFE_NAME, UKE: UKE, ukeLabel: ukeLabel, SHAKAI: SHAKAI, shakaiLabel: shakaiLabel,
    SHOKIBO: SHOKIBO, KAKUTEI9: KAKUTEI9, KISO_RANGE: KISO_RANGE, HAI_RANGE: HAI_RANGE, TXT: TXT, personName: personName, contractName: contractName
  };
})();
