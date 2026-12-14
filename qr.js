// QRコードを作る（外の部品は使わない）。8ビットの文字・誤り訂正はM・型番は1〜6（106バイトまで）
// 使い方：NenchoQR.matrix('文字') → 0/1 の2次元の配列（長すぎるときは null）
//         NenchoQR.svg('文字', 1マスの大きさ) → SVG の文字列（長すぎるときは ''）
(function (root) {
  'use strict';
  // 型番ごとの [1ブロックの訂正用の数, ブロックの数, 1ブロックのデータの数]
  var EC = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
  var EXP = [], LOG = [];
  (function () {
    var x = 1, i;
    for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function rs(data, n) {
    var g = [1], i, j;
    for (i = 0; i < n; i++) {
      var ng = [];
      for (j = 0; j <= g.length; j++) ng[j] = 0;
      for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
      g = ng;
    }
    var res = [];
    for (i = 0; i < n; i++) res[i] = 0;
    for (i = 0; i < data.length; i++) {
      var f = data[i] ^ res[0];
      res.shift(); res.push(0);
      for (j = 0; j < n; j++) res[j] ^= mul(g[j + 1], f);
    }
    return res;
  }
  function utf8(s) {
    var e = unescape(encodeURIComponent(String(s))), out = [];
    for (var i = 0; i < e.length; i++) out.push(e.charCodeAt(i));
    return out;
  }
  function codewords(bytes, v) {
    var ecn = EC[v][0], nb = EC[v][1], dn = EC[v][2], total = nb * dn, bits = [], i, j;
    function put(val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >> k) & 1); }
    put(4, 4); put(bytes.length, 8);
    for (i = 0; i < bytes.length; i++) put(bytes[i], 8);
    for (i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var data = [];
    for (i = 0; i < bits.length; i += 8) { var b = 0; for (j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    for (i = 0; data.length < total; i++) data.push(i % 2 ? 0x11 : 0xec);
    var blocks = [], ecs = [];
    for (i = 0; i < nb; i++) { var d = data.slice(i * dn, (i + 1) * dn); blocks.push(d); ecs.push(rs(d, ecn)); }
    var out = [];
    for (j = 0; j < dn; j++) for (i = 0; i < nb; i++) out.push(blocks[i][j]);
    for (j = 0; j < ecn; j++) for (i = 0; i < nb; i++) out.push(ecs[i][j]);
    return out;
  }
  var MASK = [
    function (i, j) { return (i + j) % 2 === 0; },
    function (i, j) { return i % 2 === 0; },
    function (i, j) { return j % 3 === 0; },
    function (i, j) { return (i + j) % 3 === 0; },
    function (i, j) { return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0; },
    function (i, j) { return (i * j) % 2 + (i * j) % 3 === 0; },
    function (i, j) { return ((i * j) % 2 + (i * j) % 3) % 2 === 0; },
    function (i, j) { return ((i + j) % 2 + (i * j) % 3) % 2 === 0; }
  ];
  function penalty(m) {
    var n = m.length, p = 0, i, j, k, dark = 0;
    for (k = 0; k < 2; k++) {
      for (i = 0; i < n; i++) {
        var run = 1, line = [];
        for (j = 0; j < n; j++) line.push(k ? m[j][i] : m[i][j]);
        for (j = 1; j < n; j++) {
          if (line[j] === line[j - 1]) run++;
          else { if (run >= 5) p += run - 2; run = 1; }
        }
        if (run >= 5) p += run - 2;
        var s = line.join('');
        var at = -1;
        while ((at = s.indexOf('10111010000', at + 1)) >= 0) p += 40;
        at = -1;
        while ((at = s.indexOf('00001011101', at + 1)) >= 0) p += 40;
      }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < n - 1; j++) {
      if (m[i][j] === m[i][j + 1] && m[i][j] === m[i + 1][j] && m[i][j] === m[i + 1][j + 1]) p += 3;
    }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) dark += m[i][j];
    p += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
    return p;
  }
  function build(cw, v, mask) {
    var n = 17 + 4 * v, m = [], f = [], i, j;
    for (i = 0; i < n; i++) { m.push([]); f.push([]); for (j = 0; j < n; j++) { m[i].push(0); f[i].push(0); } }
    function set(r, c, val) { if (r >= 0 && r < n && c >= 0 && c < n) { m[r][c] = val ? 1 : 0; f[r][c] = 1; } }
    function finder(r0, c0) {
      for (var r = -1; r <= 7; r++) for (var c = -1; c <= 7; c++) {
        var on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(r0 + r, c0 + c, on);
      }
    }
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    var al = ALIGN[v];
    for (i = 0; i < al.length; i++) for (j = 0; j < al.length; j++) {
      var ar = al[i], ac = al[j];
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === n - 7) || (ar === n - 7 && ac === 6)) continue;
      for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) set(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
    // 形式の情報の場所を先に取っておく
    for (i = 0; i < 9; i++) { if (!f[8][i]) set(8, i, 0); if (!f[i][8]) set(i, 8, 0); }
    for (i = 0; i < 8; i++) { set(8, n - 1 - i, 0); set(n - 1 - i, 8, 0); }
    set(n - 8, 8, 1);
    // データを右下から2列ずつ、上下に折り返して置く
    var bit = 0, up = true, total = cw.length * 8;
    for (var col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var t = 0; t < n; t++) {
        var r = up ? n - 1 - t : t;
        for (var k = 0; k < 2; k++) {
          var c = col - k;
          if (f[r][c]) continue;
          var val = bit < total ? (cw[bit >> 3] >> (7 - (bit & 7))) & 1 : 0;
          bit++;
          if (MASK[mask](r, c)) val ^= 1;
          m[r][c] = val;
        }
      }
      up = !up;
    }
    // 形式の情報（誤り訂正M＝00、マスクの番号）
    var d = mask, rem = d << 10;
    for (i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    var fb = ((d << 10) | rem) ^ 0x5412;
    function g(x) { return (fb >> x) & 1; }
    for (i = 0; i <= 5; i++) m[i][8] = g(i);
    m[7][8] = g(6); m[8][8] = g(7); m[8][7] = g(8);
    for (i = 9; i <= 14; i++) m[8][14 - i] = g(i);
    for (i = 0; i <= 7; i++) m[8][n - 1 - i] = g(i);
    for (i = 8; i <= 14; i++) m[n - 15 + i][8] = g(i);
    m[n - 8][8] = 1;
    return m;
  }
  function matrix(text) {
    var bytes = utf8(text), v = 0, i;
    for (i = 1; i <= 6; i++) if (bytes.length <= EC[i][1] * EC[i][2] - 2) { v = i; break; }
    if (!v) return null;
    var cw = codewords(bytes, v), best = null, bp = Infinity;
    for (i = 0; i < 8; i++) { var m = build(cw, v, i), p = penalty(m); if (p < bp) { bp = p; best = m; } }
    return best;
  }
  function svg(text, cell) {
    var m = matrix(text);
    if (!m) return '';
    var n = m.length, q = 4, s = cell || 4, size = (n + q * 2) * s, d = '', i, j;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (m[i][j]) d += 'M' + (j + q) + ' ' + (i + q) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + (n + q * 2) + ' ' + (n + q * 2) + '" shape-rendering="crispEdges" role="img" aria-label="QRコード">' +
      '<rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  var api = { matrix: matrix, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NenchoQR = api;
})(typeof window !== 'undefined' ? window : this);
