// 年末調整アプリ 紙の欄の座標と、答え・計算結果 → 欄の値の対応
// 座標は画像（2600×1837px）に対する％。x,y＝枠の左上、w,h＝枠の大きさ。チェック・○は x,y が中心
// fs＝文字の大きさ（紙の幅に対する％。CSSの cqw で描くので、画面でも印刷でも紙と同じ比率になる）
// 座標の元の画素の値は scratchpad の gen_coords.js で測ったもの（README の「座標の直し方」を参照）
(function () {
  'use strict';

  /*COORDS*/
  var COORDS = {
    kihai: {
      "zeimusho": {t:"text",x:6.62,y:10.6,w:6.0,h:2.7,a:"c",fs:1},
      "kmei": {t:"text",x:22.3,y:6.26,w:19.8,h:3.0,a:"l",fs:1.31},
      "khojin": {t:"digits",n:13,x:22.12,y:10.6,w:20.08,h:2.0,fs:1.15},
      "kaddr": {t:"text",x:22.3,y:12.7,w:19.8,h:2.9,a:"l",fs:1},
      "hkojin": {t:"digits",n:12,x:54.92,y:22.86,w:17.46,h:2.45,fs:1.15},
      "t0kojin": {t:"digits",n:12,x:22.12,y:69.6,w:17.5,h:2.5,fs:1.15},
      "t1kojin": {t:"digits",n:12,x:22.12,y:74.2,w:17.5,h:2.5,fs:1.15},
      "kana": {t:"text",x:49.62,y:6.48,w:27.69,h:1.85,a:"l",fs:0.92},
      "name": {t:"text",x:49.62,y:8.55,w:27.69,h:3.92,a:"l",fs:1.62},
      "addr": {t:"text",x:49.62,y:12.74,w:27.69,h:2.94,a:"l",fs:1.08},
      "k1shunyu": {t:"text",x:16.62,y:23.52,w:8.12,h:3.81,a:"r",fs:1.31},
      "k1shotoku": {t:"text",x:26.54,y:24.06,w:9.31,h:3.27,a:"r",fs:1.31},
      "k2shotoku": {t:"text",x:26.54,y:28.03,w:9.31,h:3.97,a:"r",fs:1.31},
      "kgokei": {t:"text",x:26.54,y:32.72,w:8.92,h:2.67,a:"r",fs:1.38},
      "kh0": {t:"check",x:10.15,y:39.22,fs:1.23},
      "kh1": {t:"check",x:10.15,y:41.45,fs:1.23},
      "kh2": {t:"check",x:10.15,y:43.71,fs:1.23},
      "kh3": {t:"check",x:10.15,y:45.97,fs:1.23},
      "kh4": {t:"check",x:10.15,y:48.23,fs:1.23},
      "kh5": {t:"check",x:10.15,y:50.52,fs:1.23},
      "kh6": {t:"check",x:10.15,y:52.78,fs:1.23},
      "kh7": {t:"check",x:10.15,y:55.04,fs:1.23},
      "kh8": {t:"check",x:10.15,y:57.29,fs:1.23},
      "kubun1": {t:"text",x:28.88,y:40.66,w:8.46,h:2.5,a:"c",fs:1.54},
      "kisogaku": {t:"text",x:29.12,y:48.61,w:7.04,h:3.27,a:"r",fs:1.46},
      "hkana": {t:"text",x:40,y:25.37,w:14.62,h:1.25,a:"l",fs:0.77},
      "hname": {t:"text",x:40,y:26.84,w:14.62,h:3.76,a:"l",fs:1.46},
      "hera_mei": {t:"circle",x:74.92,y:23.24,w:1.23,h:1.31},
      "hera_tai": {t:"circle",x:76.31,y:23.24,w:1.23,h:1.31},
      "hera_sho": {t:"circle",x:74.92,y:24.33,w:1.23,h:1.31},
      "hera_hei": {t:"circle",x:76.31,y:24.33,w:1.23,h:1.31},
      "hby": {t:"text",x:79.31,y:22.54,w:2.85,h:2.4,a:"r",fs:1.15},
      "hbm": {t:"text",x:83.15,y:22.54,w:3.38,h:2.4,a:"r",fs:1.15},
      "hbd": {t:"text",x:87.69,y:22.54,w:3.54,h:2.4,a:"r",fs:1.15},
      "hhikyoju": {t:"text",x:72.54,y:27.65,w:6.31,h:2.94,a:"c",fs:1.08},
      "hseikei": {t:"text",x:79.23,y:27.65,w:13.15,h:2.94,a:"l",fs:1},
      "h1shunyu": {t:"text",x:48.69,y:35.22,w:8,h:2.89,a:"r",fs:1.23},
      "h1shotoku": {t:"text",x:58.15,y:35.93,w:8.85,h:2.18,a:"r",fs:1.23},
      "h2shotoku": {t:"text",x:58.15,y:38.6,w:8.85,h:2.67,a:"r",fs:1.23},
      "hgokei": {t:"text",x:58.15,y:41.92,w:8.58,h:3.1,a:"r",fs:1.31},
      "hh1": {t:"check",x:72.44,y:34.68,fs:1.23},
      "hh2": {t:"check",x:72.44,y:38.89,fs:1.23},
      "hh3": {t:"check",x:72.44,y:42.03,fs:1.23},
      "hh4": {t:"check",x:72.44,y:44.75,fs:1.23},
      "kubun2": {t:"text",x:90.88,y:38.65,w:1.5,h:7.08,a:"c",fs:1.31},
      "haigukojo": {t:"text",x:81.54,y:49.7,w:9.69,h:2.29,a:"r",fs:1.38},
      "haigutoku": {t:"text",x:81.54,y:54.65,w:9.69,h:2.61,a:"r",fs:1.38},
      "t0kana": {t:"text",x:8.85,y:67.88,w:13.08,h:1.31,a:"l",fs:0.77},
      "t0name": {t:"text",x:8.85,y:69.41,w:13.08,h:2.83,a:"l",fs:1.31},
      "t0zoku": {t:"text",x:39.69,y:67.99,w:2.08,h:4.14,a:"c",fs:0.92},
      "t0by": {t:"text",x:42.77,y:68.86,w:1.85,h:2.4,a:"c",fs:1.08},
      "t0bm": {t:"text",x:45.38,y:68.86,w:1.5,h:2.4,a:"c",fs:1.08},
      "t0bd": {t:"text",x:47.5,y:68.86,w:1.62,h:2.4,a:"c",fs:1.08},
      "t0shotoku": {t:"text",x:74.04,y:69.95,w:7.42,h:2.18,a:"r",fs:1.15},
      "t0gaku": {t:"text",x:82.92,y:69.95,w:8.23,h:2.18,a:"r",fs:1.15},
      "t1kana": {t:"text",x:8.85,y:72.51,w:13.08,h:1.31,a:"l",fs:0.77},
      "t1name": {t:"text",x:8.85,y:74.03,w:13.08,h:2.67,a:"l",fs:1.31},
      "t1zoku": {t:"text",x:39.69,y:72.62,w:2.08,h:3.97,a:"c",fs:0.92},
      "t1by": {t:"text",x:42.77,y:73.49,w:1.85,h:2.4,a:"c",fs:1.08},
      "t1bm": {t:"text",x:45.38,y:73.49,w:1.5,h:2.4,a:"c",fs:1.08},
      "t1bd": {t:"text",x:47.5,y:73.49,w:1.62,h:2.4,a:"c",fs:1.08},
      "t1shotoku": {t:"text",x:74.04,y:74.41,w:7.42,h:2.18,a:"r",fs:1.15},
      "t1gaku": {t:"text",x:82.92,y:74.41,w:8.23,h:2.18,a:"r",fs:1.15},
      "cr0": {t:"check",x:9.42,y:87.4,fs:1.23},
      "cr1": {t:"check",x:9.42,y:89.6,fs:1.23},
      "cr2": {t:"check",x:9.42,y:91.81,fs:1.23},
      "cr3": {t:"check",x:9.42,y:94.04,fs:1.23},
      "ckana": {t:"text",x:34.81,y:90.75,w:11.92,h:1.25,a:"l",fs:0.77},
      "cname": {t:"text",x:34.81,y:92.27,w:11.92,h:2.72,a:"l",fs:1.23},
      "cera_mei": {t:"circle",x:64.96,y:88.62,w:1.08,h:1.2},
      "cera_tai": {t:"circle",x:66.08,y:88.62,w:1.08,h:1.2},
      "cera_sho": {t:"circle",x:67.13,y:88.62,w:1.08,h:1.2},
      "cera_hei": {t:"circle",x:64.85,y:89.49,w:1.08,h:1.2},
      "cera_rei": {t:"circle",x:66,y:89.49,w:1.08,h:1.2},
      "cby": {t:"text",x:67.62,y:87.97,w:2.23,h:2.29,a:"r",fs:1.08},
      "cbm": {t:"text",x:70.77,y:87.97,w:2.77,h:2.29,a:"r",fs:1.08},
      "cbd": {t:"text",x:74.31,y:87.97,w:2.92,h:2.29,a:"r",fs:1.08},
      "czoku": {t:"text",x:64.46,y:93.03,w:4.23,h:2.01,a:"c",fs:0.92},
      "cshotoku": {t:"text",x:68.92,y:93.03,w:8.15,h:2.01,a:"r",fs:1.08},
      "cjijitsu": {t:"text",x:80.77,y:87.75,w:12,h:5.44,a:"l",fs:0.92,wrap:1},
      "cjcheck": {t:"check",x:81.19,y:94.18,fs:1.15}
    },
    hoken: {
      "zeimusho": {t:"text",x:4.62,y:13.9,w:6.0,h:3.0,a:"c",fs:1},
      "kmei": {t:"text",x:18.4,y:6.6,w:27.8,h:3.8,a:"l",fs:1.38},
      "khojin": {t:"digits",n:13,x:18.27,y:12.1,w:28.2,h:2.5,fs:1.23},
      "kaddr": {t:"text",x:18.4,y:14.9,w:27.8,h:3.3,a:"l",fs:1.08},
      "kana": {t:"text",x:54.23,y:6.04,w:29.23,h:2.23,a:"l",fs:0.92},
      "name": {t:"text",x:54.23,y:8.55,w:29.23,h:4.35,a:"l",fs:1.62},
      "addr": {t:"text",x:54.23,y:13.39,w:29.23,h:4.9,a:"l",fs:1.08},
      "i0kaisha": {t:"text",x:7.5,y:24.12,w:8.35,h:2.83,a:"l",fs:0.92,wrap:1},
      "i0shurui": {t:"text",x:16.19,y:24.12,w:4.77,h:2.83,a:"l",fs:0.85,wrap:1},
      "i0kikan": {t:"text",x:21.19,y:24.12,w:2.73,h:2.83,a:"c",fs:0.77,wrap:1},
      "i0keiyaku": {t:"text",x:24.15,y:24.12,w:7,h:2.83,a:"l",fs:0.92,wrap:1},
      "i0uke": {t:"text",x:31.42,y:24.12,w:9.88,h:2.83,a:"l",fs:0.85,wrap:1},
      "i0shin": {t:"circle",x:42.31,y:25.59,w:1.15,h:1.74},
      "i0kyu": {t:"circle",x:43.46,y:25.59,w:1.15,h:1.74},
      "i0gaku": {t:"text",x:44.62,y:25.1,w:6.73,h:1.91,a:"r",fs:1.08},
      "i1kaisha": {t:"text",x:7.5,y:27.38,w:8.35,h:2.94,a:"l",fs:0.92,wrap:1},
      "i1shurui": {t:"text",x:16.19,y:27.38,w:4.77,h:2.94,a:"l",fs:0.85,wrap:1},
      "i1kikan": {t:"text",x:21.19,y:27.38,w:2.73,h:2.94,a:"c",fs:0.77,wrap:1},
      "i1keiyaku": {t:"text",x:24.15,y:27.38,w:7,h:2.94,a:"l",fs:0.92,wrap:1},
      "i1uke": {t:"text",x:31.42,y:27.38,w:9.88,h:2.94,a:"l",fs:0.85,wrap:1},
      "i1shin": {t:"circle",x:42.31,y:28.91,w:1.15,h:1.74},
      "i1kyu": {t:"circle",x:43.46,y:28.91,w:1.15,h:1.74},
      "i1gaku": {t:"text",x:44.62,y:28.36,w:6.73,h:2.01,a:"r",fs:1.08},
      "i2kaisha": {t:"text",x:7.5,y:30.76,w:8.35,h:2.89,a:"l",fs:0.92,wrap:1},
      "i2shurui": {t:"text",x:16.19,y:30.76,w:4.77,h:2.89,a:"l",fs:0.85,wrap:1},
      "i2kikan": {t:"text",x:21.19,y:30.76,w:2.73,h:2.89,a:"c",fs:0.77,wrap:1},
      "i2keiyaku": {t:"text",x:24.15,y:30.76,w:7,h:2.89,a:"l",fs:0.92,wrap:1},
      "i2uke": {t:"text",x:31.42,y:30.76,w:9.88,h:2.89,a:"l",fs:0.85,wrap:1},
      "i2shin": {t:"circle",x:42.31,y:32.25,w:1.15,h:1.74},
      "i2kyu": {t:"circle",x:43.46,y:32.25,w:1.15,h:1.74},
      "i2gaku": {t:"text",x:44.62,y:31.74,w:6.73,h:1.96,a:"r",fs:1.08},
      "i3kaisha": {t:"text",x:7.5,y:34.08,w:8.35,h:2.83,a:"l",fs:0.92,wrap:1},
      "i3shurui": {t:"text",x:16.19,y:34.08,w:4.77,h:2.83,a:"l",fs:0.85,wrap:1},
      "i3kikan": {t:"text",x:21.19,y:34.08,w:2.73,h:2.83,a:"c",fs:0.77,wrap:1},
      "i3keiyaku": {t:"text",x:24.15,y:34.08,w:7,h:2.83,a:"l",fs:0.92,wrap:1},
      "i3uke": {t:"text",x:31.42,y:34.08,w:9.88,h:2.83,a:"l",fs:0.85,wrap:1},
      "i3shin": {t:"circle",x:42.31,y:35.55,w:1.15,h:1.74},
      "i3kyu": {t:"circle",x:43.46,y:35.55,w:1.15,h:1.74},
      "i3gaku": {t:"text",x:44.62,y:35.06,w:6.73,h:1.91,a:"r",fs:1.08},
      "A": {t:"text",x:14.46,y:37.56,w:4.08,h:2.5,a:"r",fs:1.15},
      "mu": {t:"circle",x:20.42,y:38.43,w:1.38,h:1.96},
      "yu": {t:"circle",x:20.38,y:41.7,w:1.38,h:1.96},
      "B": {t:"text",x:14.62,y:43.6,w:5.54,h:2.72,a:"r",fs:1.15},
      "m1": {t:"text",x:32.69,y:38.43,w:7.88,h:1.8,a:"r",fs:1.08},
      "m2": {t:"text",x:32.69,y:41.48,w:7.88,h:1.74,a:"r",fs:1.08},
      "m3": {t:"text",x:32.69,y:44.53,w:7.88,h:1.91,a:"r",fs:1.08},
      "m4": {t:"text",x:48.54,y:38.43,w:5.85,h:1.8,a:"r",fs:1.08},
      "m5": {t:"text",x:48.54,y:41.48,w:5.85,h:1.74,a:"r",fs:1.08},
      "i": {t:"text",x:48.54,y:43.77,w:5.85,h:2.56,a:"r",fs:1.15},
      "k0kaisha": {t:"text",x:7.5,y:46.92,w:8.35,h:2.94,a:"l",fs:0.92,wrap:1},
      "k0shurui": {t:"text",x:16.19,y:46.92,w:4.77,h:2.94,a:"l",fs:0.85,wrap:1},
      "k0kikan": {t:"text",x:21.19,y:46.92,w:2.73,h:2.94,a:"c",fs:0.77,wrap:1},
      "k0keiyaku": {t:"text",x:24.15,y:46.92,w:7,h:2.94,a:"l",fs:0.92,wrap:1},
      "k0uke": {t:"text",x:31.42,y:46.92,w:9.88,h:2.94,a:"l",fs:0.85,wrap:1},
      "k0gaku": {t:"text",x:44.62,y:47.9,w:6.73,h:2.01,a:"r",fs:1.08},
      "k1kaisha": {t:"text",x:7.5,y:50.3,w:8.35,h:3.16,a:"l",fs:0.92,wrap:1},
      "k1shurui": {t:"text",x:16.19,y:50.3,w:4.77,h:3.16,a:"l",fs:0.85,wrap:1},
      "k1kikan": {t:"text",x:21.19,y:50.3,w:2.73,h:3.16,a:"c",fs:0.77,wrap:1},
      "k1keiyaku": {t:"text",x:24.15,y:50.3,w:7,h:3.16,a:"l",fs:0.92,wrap:1},
      "k1uke": {t:"text",x:31.42,y:50.3,w:9.88,h:3.16,a:"l",fs:0.85,wrap:1},
      "k1gaku": {t:"text",x:44.62,y:51.28,w:6.73,h:2.23,a:"r",fs:1.08},
      "k2kaisha": {t:"text",x:7.5,y:53.95,w:8.35,h:2.99,a:"l",fs:0.92,wrap:1},
      "k2shurui": {t:"text",x:16.19,y:53.95,w:4.77,h:2.99,a:"l",fs:0.85,wrap:1},
      "k2kikan": {t:"text",x:21.19,y:53.95,w:2.73,h:2.99,a:"c",fs:0.77,wrap:1},
      "k2keiyaku": {t:"text",x:24.15,y:53.95,w:7,h:2.99,a:"l",fs:0.92,wrap:1},
      "k2uke": {t:"text",x:31.42,y:53.95,w:9.88,h:2.99,a:"l",fs:0.85,wrap:1},
      "k2gaku": {t:"text",x:44.62,y:54.93,w:6.73,h:2.07,a:"r",fs:1.08},
      "C": {t:"text",x:15.31,y:57.59,w:4.85,h:2.94,a:"r",fs:1.15},
      "ro": {t:"text",x:48.54,y:58.46,w:5.85,h:2.18,a:"r",fs:1.08},
      "n0kaisha": {t:"text",x:7.5,y:61.19,w:8.35,h:3.16,a:"l",fs:0.92,wrap:1},
      "n0shurui": {t:"text",x:16.19,y:61.19,w:4.77,h:3.16,a:"l",fs:0.85,wrap:1},
      "n0kikan": {t:"text",x:21.19,y:61.19,w:2.73,h:3.16,a:"c",fs:0.77,wrap:1},
      "n0keiyaku": {t:"text",x:24.15,y:61.19,w:7,h:3.16,a:"l",fs:0.92,wrap:1},
      "n0uke": {t:"text",x:31.42,y:61.13,w:9.88,h:1.91,a:"l",fs:0.85},
      "n0ky": {t:"text",x:33.77,y:63.15,w:1.81,h:1.25,a:"r",fs:0.69},
      "n0km": {t:"text",x:35.81,y:63.15,w:1.19,h:1.25,a:"c",fs:0.69},
      "n0kd": {t:"text",x:37.27,y:63.15,w:1.19,h:1.25,a:"c",fs:0.69},
      "n0shin": {t:"circle",x:42.31,y:62.82,w:1.15,h:1.74},
      "n0kyu": {t:"circle",x:43.46,y:62.82,w:1.15,h:1.74},
      "n0gaku": {t:"text",x:44.62,y:62.17,w:6.73,h:2.23,a:"r",fs:1.08},
      "n1kaisha": {t:"text",x:7.5,y:64.78,w:8.35,h:3.27,a:"l",fs:0.92,wrap:1},
      "n1shurui": {t:"text",x:16.19,y:64.78,w:4.77,h:3.27,a:"l",fs:0.85,wrap:1},
      "n1kikan": {t:"text",x:21.19,y:64.78,w:2.73,h:3.27,a:"c",fs:0.77,wrap:1},
      "n1keiyaku": {t:"text",x:24.15,y:64.78,w:7,h:3.27,a:"l",fs:0.92,wrap:1},
      "n1uke": {t:"text",x:31.42,y:64.73,w:9.88,h:2.01,a:"l",fs:0.85},
      "n1ky": {t:"text",x:33.77,y:66.85,w:1.81,h:1.25,a:"r",fs:0.69},
      "n1km": {t:"text",x:35.81,y:66.85,w:1.19,h:1.25,a:"c",fs:0.69},
      "n1kd": {t:"text",x:37.27,y:66.85,w:1.19,h:1.25,a:"c",fs:0.69},
      "n1shin": {t:"circle",x:42.31,y:66.47,w:1.15,h:1.74},
      "n1kyu": {t:"circle",x:43.46,y:66.47,w:1.15,h:1.74},
      "n1gaku": {t:"text",x:44.62,y:65.76,w:6.73,h:2.34,a:"r",fs:1.08},
      "n2kaisha": {t:"text",x:7.5,y:68.48,w:8.35,h:3.27,a:"l",fs:0.92,wrap:1},
      "n2shurui": {t:"text",x:16.19,y:68.48,w:4.77,h:3.27,a:"l",fs:0.85,wrap:1},
      "n2kikan": {t:"text",x:21.19,y:68.48,w:2.73,h:3.27,a:"c",fs:0.77,wrap:1},
      "n2keiyaku": {t:"text",x:24.15,y:68.48,w:7,h:3.27,a:"l",fs:0.92,wrap:1},
      "n2uke": {t:"text",x:31.42,y:68.43,w:9.88,h:2.01,a:"l",fs:0.85},
      "n2ky": {t:"text",x:33.77,y:70.55,w:1.81,h:1.25,a:"r",fs:0.69},
      "n2km": {t:"text",x:35.81,y:70.55,w:1.19,h:1.25,a:"c",fs:0.69},
      "n2kd": {t:"text",x:37.27,y:70.55,w:1.19,h:1.25,a:"c",fs:0.69},
      "n2shin": {t:"circle",x:42.31,y:70.17,w:1.15,h:1.74},
      "n2kyu": {t:"circle",x:43.46,y:70.17,w:1.15,h:1.74},
      "n2gaku": {t:"text",x:44.62,y:69.46,w:6.73,h:2.34,a:"r",fs:1.08},
      "D": {t:"text",x:15.31,y:72.35,w:4.85,h:2.89,a:"r",fs:1.15},
      "E": {t:"text",x:15.31,y:75.83,w:4.85,h:2.89,a:"r",fs:1.15},
      "m6": {t:"text",x:32.69,y:73.22,w:7.88,h:2.07,a:"r",fs:1.08},
      "m7": {t:"text",x:32.69,y:76.7,w:7.88,h:2.07,a:"r",fs:1.08},
      "m8": {t:"text",x:48.54,y:73.22,w:5.85,h:2.07,a:"r",fs:1.08},
      "ha": {t:"text",x:48.54,y:75.94,w:5.85,h:2.78,a:"r",fs:1.15},
      "skana": {t:"text",x:7.5,y:81.11,w:13.46,h:1.69,a:"l",fs:0.77},
      "sname": {t:"text",x:7.5,y:83.02,w:13.46,h:2.67,a:"l",fs:1.15},
      "sera_hei": {t:"circle",x:38.54,y:81.16,w:1,h:1.2},
      "sera_rei": {t:"circle",x:39.69,y:81.16,w:1,h:1.2},
      "sby": {t:"text",x:40.19,y:80.35,w:2.19,h:1.69,a:"r",fs:0.92},
      "sbm": {t:"text",x:43.08,y:80.35,w:1.42,h:1.69,a:"c",fs:0.92},
      "sbd": {t:"text",x:45,y:80.35,w:1.54,h:1.69,a:"c",fs:0.92},
      "szoku": {t:"text",x:37.27,y:84.21,w:3.65,h:1.52,a:"c",fs:0.85},
      "sshotoku": {t:"text",x:41.15,y:84.21,w:5.12,h:1.52,a:"r",fs:0.85},
      "kei": {t:"text",x:47.54,y:82.85,w:6.77,h:2.72,a:"r",fs:1.23},
      "j0kaisha": {t:"text",x:57.62,y:26.46,w:6.23,h:6.15,a:"l",fs:0.92,wrap:1},
      "j0shurui": {t:"text",x:64.15,y:26.46,w:4.77,h:6.15,a:"l",fs:0.85,wrap:1},
      "j0kikan": {t:"text",x:69.15,y:26.46,w:2,h:6.15,a:"c",fs:0.77,wrap:1},
      "j0keiyaku": {t:"text",x:71.46,y:26.35,w:8.38,h:2.99,a:"l",fs:0.92},
      "j0kyoju": {t:"text",x:71.46,y:29.72,w:8.38,h:2.99,a:"l",fs:0.92},
      "j0jishin": {t:"circle",x:81.81,y:27.98,w:2.92,h:1.85},
      "j0kyu": {t:"circle",x:81.81,y:30.87,w:2.92,h:1.85},
      "j0gaku": {t:"text",x:83.85,y:27.76,w:5.96,h:4.52,a:"r",fs:1.15},
      "j1kaisha": {t:"text",x:57.62,y:33.26,w:6.23,h:6.21,a:"l",fs:0.92,wrap:1},
      "j1shurui": {t:"text",x:64.15,y:33.26,w:4.77,h:6.21,a:"l",fs:0.85,wrap:1},
      "j1kikan": {t:"text",x:69.15,y:33.26,w:2,h:6.21,a:"c",fs:0.77,wrap:1},
      "j1keiyaku": {t:"text",x:71.46,y:33.15,w:8.38,h:2.99,a:"l",fs:0.92},
      "j1kyoju": {t:"text",x:71.46,y:36.53,w:8.38,h:3.05,a:"l",fs:0.92},
      "j1jishin": {t:"circle",x:81.81,y:34.76,w:2.92,h:1.85},
      "j1kyu": {t:"circle",x:81.81,y:37.53,w:2.92,h:1.85},
      "j1gaku": {t:"text",x:83.85,y:34.57,w:5.96,h:4.57,a:"r",fs:1.15},
      "jB": {t:"text",x:85.38,y:40.17,w:7.23,h:2.83,a:"r",fs:1.15},
      "jC": {t:"text",x:85.38,y:43.77,w:7.23,h:2.89,a:"r",fs:1.15},
      "jbgaku": {t:"text",x:65.46,y:48.78,w:6.46,h:1.85,a:"r",fs:1},
      "jcgaku": {t:"text",x:85.62,y:48.78,w:6.23,h:1.85,a:"r",fs:1},
      "jkei": {t:"text",x:83.92,y:52.59,w:8.54,h:3.05,a:"r",fs:1.23},
      "s0shurui": {t:"text",x:57.62,y:61.13,w:6.23,h:3.16,a:"l",fs:0.92,wrap:1},
      "s0saki": {t:"text",x:64.15,y:61.13,w:8.38,h:3.16,a:"l",fs:0.85,wrap:1},
      "s0dare": {t:"text",x:72.88,y:61.13,w:12,h:3.16,a:"l",fs:0.92,wrap:1},
      "s0gaku": {t:"text",x:85.23,y:62,w:7.77,h:2.29,a:"r",fs:1.08},
      "s1shurui": {t:"text",x:57.62,y:64.73,w:6.23,h:3.21,a:"l",fs:0.92,wrap:1},
      "s1saki": {t:"text",x:64.15,y:64.73,w:8.38,h:3.21,a:"l",fs:0.85,wrap:1},
      "s1dare": {t:"text",x:72.88,y:64.73,w:12,h:3.21,a:"l",fs:0.92,wrap:1},
      "s1gaku": {t:"text",x:85.23,y:65.6,w:7.77,h:2.34,a:"r",fs:1.08},
      "stotal": {t:"text",x:85.23,y:68.54,w:7.38,h:2.99,a:"r",fs:1.23},
      "q0": {t:"text",x:85.23,y:77.68,w:7.77,h:2.67,a:"r",fs:1.15},
      "q1": {t:"text",x:85.23,y:81.76,w:7.77,h:2.5,a:"r",fs:1.15},
      "q2": {t:"text",x:85.23,y:85.68,w:7.77,h:2.5,a:"r",fs:1.15},
      "q3": {t:"text",x:85.23,y:89.6,w:7.77,h:2.5,a:"r",fs:1.15},
      "qtotal": {t:"text",x:85.23,y:92.87,w:7.38,h:3.16,a:"r",fs:1.23}
    }
  };
  /*END*/

  // ---- ② 令和9年分 扶養控除等申告書：画素（2600×1837）で測った値から ％ を作る ----
  (function () {
    var W = 2600, H = 1837, f = {};
    function r2(v) { return Math.round(v * 100) / 100; }
    function T(id, x0, y0, x1, y1, a, fs, wrap) { f[id] = { t: 'text', x: r2(x0 / W * 100), y: r2(y0 / H * 100), w: r2((x1 - x0) / W * 100), h: r2((y1 - y0) / H * 100), a: a, fs: r2(fs / W * 100) }; if (wrap) f[id].wrap = 1; }
    function C(id, cx, cy, size) { f[id] = { t: 'check', x: r2(cx / W * 100), y: r2(cy / H * 100), fs: r2((size || 28) / W * 100) }; }
    function O(id, cx, cy, w, h) { f[id] = { t: 'circle', x: r2(cx / W * 100), y: r2(cy / H * 100), w: r2(w / W * 100), h: r2(h / H * 100) }; }
    function G(id, n, x0, y0, x1, y1, fs) { f[id] = { t: 'digits', n: n, x: r2(x0 / W * 100), y: r2(y0 / H * 100), w: r2((x1 - x0) / W * 100), h: r2((y1 - y0) / H * 100), fs: r2(fs / W * 100) }; }
    // 上の欄
    T('zeimusho', 95, 152, 300, 212, 'c', 26); T('shiku', 95, 256, 300, 306, 'c', 26);
    T('kmei', 530, 102, 1015, 198, 'l', 34); G('khojin', 13, 524, 222, 1021, 268, 30); T('kaddr', 530, 275, 1015, 352, 'l', 26, 1);
    T('kana', 1200, 101, 1648, 131, 'l', 22); T('name', 1200, 135, 1648, 199, 'l', 40);
    G('mykojin', 12, 1193, 225, 1652, 268, 28);
    T('zip1', 1300, 276, 1370, 304, 'r', 22); T('zip2', 1388, 276, 1480, 304, 'l', 22); T('addr', 1200, 306, 1935, 352, 'l', 26);
    O('era_mei', 1800, 114, 24, 20); O('era_tai', 1826, 114, 24, 20); O('era_sho', 1854, 114, 24, 20); O('era_hei', 1800, 133, 24, 20); O('era_rei', 1830, 133, 24, 20);
    T('by', 1870, 102, 1938, 146, 'r', 26); T('bm', 1965, 102, 2030, 146, 'r', 26); T('bd', 2055, 102, 2120, 146, 'r', 26);
    T('setai', 1795, 152, 2148, 199, 'l', 28); T('setaizoku', 1795, 205, 2148, 268, 'l', 26);
    O('haiu', 2068, 314, 36, 36); O('haimu', 2115, 314, 36, 36);
    // A 源泉控除対象配偶者
    T('akana', 312, 505, 620, 537, 'l', 20); T('aname', 312, 540, 620, 611, 'l', 34);
    G('akojin', 12, 624, 512, 1098, 556, 26);
    O('aera_mei', 803, 574, 26, 22); O('aera_tai', 836, 574, 26, 22); O('aera_sho', 803, 596, 26, 22); O('aera_hei', 836, 596, 26, 22);
    T('aby', 852, 566, 922, 608, 'r', 24); T('abm', 937, 566, 1005, 608, 'r', 24); T('abd', 1019, 566, 1088, 608, 'r', 24);
    T('ashotoku', 1290, 570, 1425, 610, 'r', 26);
    // B 源泉控除対象親族（4人）
    for (var r = 0; r < 4; r++) {
      var t = 614 + 123 * r, b = 'b' + r;
      T(b + 'kana', 338, t + 2, 620, t + 33, 'l', 20); T(b + 'name', 338, t + 36, 620, t + 121, 'l', 32);
      G(b + 'kojin', 12, 624, t + 18, 1098, t + 62, 26);
      T(b + 'zoku', 626, t + 68, 780, t + 121, 'c', 24);
      O(b + 'era_mei', 803, t + 80, 26, 22); O(b + 'era_tai', 836, t + 80, 26, 22); O(b + 'era_sho', 803, t + 104, 26, 22); O(b + 'era_hei', 836, t + 104, 26, 22);
      T(b + 'by', 852, t + 72, 922, t + 120, 'r', 24); T(b + 'bm', 937, t + 72, 1005, t + 120, 'r', 24); T(b + 'bd', 1019, t + 72, 1088, t + 120, 'r', 24);
      C(b + 'dokyo', 1120, t + 20); C(b + 'sonota', 1120, t + 44); C(b + 'tokufuyo', 1120, t + 81); C(b + 'tokushin', 1120, t + 105);
      T(b + 'shotoku', 1290, t + 82, 1425, t + 120, 'r', 26);
    }
    // C 障害者・寡婦・ひとり親・勤労学生
    C('cshogai', 331, 1133);
    C('c_ip_hon', 645, 1175); C('c_ip_hai', 759, 1175); T('c_ip_fu', 866, 1158, 910, 1193, 'c', 22);
    C('c_tk_hon', 645, 1216); C('c_tk_hai', 759, 1216); T('c_tk_fu', 866, 1199, 910, 1234, 'c', 22);
    C('c_dk_hai', 759, 1258); T('c_dk_fu', 866, 1241, 910, 1276, 'c', 22);
    C('ckafu', 949, 1133); C('chitori', 949, 1184); C('cgakusei', 949, 1234);
    T('cnaiyo', 1108, 1146, 2098, 1226, 'l', 24, 1);
    // 住民税：16歳未満の扶養親族（2人）
    for (var u = 0; u < 2; u++) {
      var d = 62 * u, k = 'u' + u;
      T(k + 'kana', 338, 1565 + d, 592, 1590 + d, 'l', 18); T(k + 'name', 338, 1592 + d, 592, 1624 + d, 'l', 26);
      G(k + 'kojin', 12, 596, 1588 + d, 1055, 1623 + d, 24);
      T(k + 'zoku', 1057, 1566 + d, 1115, 1623 + d, 'c', 20);
      O(k + 'era_hei', 1130, 1580 + d, 22, 22); O(k + 'era_rei', 1130, 1608 + d, 22, 22);
      T(k + 'by', 1143, 1575 + d, 1180, 1615 + d, 'r', 20); T(k + 'bm', 1190, 1575 + d, 1228, 1615 + d, 'r', 20); T(k + 'bd', 1238, 1575 + d, 1275, 1615 + d, 'r', 20);
      T(k + 'shotoku', 1960, 1590 + d, 2085, 1623 + d, 'r', 24);
    }
    COORDS.fuyo = f;
  })();

  var FORMS = {
    fuyo: { img: 'forms/R9_fuyo.png', title: '② 令和9年分 扶養控除等（異動）申告書' },
    kihai: { img: 'forms/R8_kihai.png', title: '③ 基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書' },
    hoken: { img: 'forms/R8_hoken.png', title: '④ 保険料控除申告書' }
  };

  // ---- 書き方の部品 ----
  function yen(n) {
    if (n === null || n === undefined || n === '') return '';
    return Math.round(Number(n)).toLocaleString('ja-JP');
  }
  // 0 のときは空欄にする金額
  function yen0(n) { return n ? yen(n) : ''; }

  // 西暦の生年月日 → 和暦
  function wareki(ymd) {
    var p = String(ymd || '').split('-').map(Number);
    if (p.length < 3 || !p[0]) return null;
    var v = p[0] * 10000 + p[1] * 100 + p[2], era, y;
    if (v >= 20190501) { era = 'rei'; y = p[0] - 2018; }
    else if (v >= 19890108) { era = 'hei'; y = p[0] - 1988; }
    else if (v >= 19261225) { era = 'sho'; y = p[0] - 1925; }
    else if (v >= 19120730) { era = 'tai'; y = p[0] - 1911; }
    else { era = 'mei'; y = p[0] - 1867; }
    return { era: era, y: y, m: p[1], d: p[2] };
  }
  var MARU = ['', '①', '②', '③', '④'];

  // ---- 答え → 欄の値 ----
  // D は app.js の derive() の結果。戻り値 { kihai:{欄:値}, hoken:{欄:値}, notes:{kihai:[], hoken:[]} }
  // 値：文字＝その文字を書く、true＝チェック（✓）または○で囲む
  // X＝{ kaisha:{mei,hojin,addr,zeimusho}, mn:{honnin,haigu,s0,s1…} }（会社の設定と、保存しない個人番号）
  function fill(D, X) {
    var k = {}, h = {}, nk = [], nh = [];
    var hon = D.honnin;
    var ks = (X && X.kaisha) || {}, mn = (X && X.mn) || {};
    function okMn(v) { return /^\d{12}$/.test(v || '') ? v : ''; }

    // 会社（給与の支払者）
    k.kmei = h.kmei = ks.mei || '';
    k.khojin = h.khojin = /^\d{13}$/.test(ks.hojin || '') ? ks.hojin : '';
    k.kaddr = h.kaddr = ks.addr || '';
    k.zeimusho = h.zeimusho = (ks.zeimusho || '').replace(/税務署長?$/, '');

    // 本人
    k.kana = h.kana = hon.kana;
    k.name = h.name = hon.shimei;
    var addr = (hon.zip ? '〒' + hon.zip + '　' : '') + (hon.addr || '');
    k.addr = h.addr = addr;

    // ③ 基礎控除
    k.k1shunyu = yen(hon.kyuyoTotal);
    k.k1shotoku = yen(hon.kyuyoShotoku);
    k.k2shotoku = yen(hon.sonota);
    k.kgokei = yen(hon.gokei);
    if (D.kiso.hantei >= 0) k['kh' + D.kiso.hantei] = true;
    k.kubun1 = D.kiso.kubun1 || '';
    k.kisogaku = yen(D.kiso.gaku);

    // ③ 配偶者（控除が受けられるときだけ書く）
    var hg = D.haigu;
    if (hg && hg.eligible && hg.res && hg.res.gaku > 0) {
      k.hkana = hg.kana; k.hname = hg.shimei;
      k.hkojin = okMn(mn.haigu);
      var w = wareki(hg.birth);
      if (w) {
        if (w.era !== 'rei') k['hera_' + w.era] = true;
        k.hby = String(w.y); k.hbm = String(w.m); k.hbd = String(w.d);
      }
      if (hg.kaigai) {
        k.hhikyoju = '○';
        k.hseikei = hg.sokin ? '送金 ' + yen(hg.sokin) + '円' : '';
      }
      k.h1shunyu = yen(hg.kyuyo);
      k.h1shotoku = yen(hg.kyuyoShotoku);
      k.h2shotoku = yen(hg.sonota);
      k.hgokei = yen(hg.shotoku);
      k['hh' + hg.res.kubun2] = true;
      k.kubun2 = MARU[hg.res.kubun2];
      if (hg.res.shurui === '配偶者控除') k.haigukojo = yen(hg.res.gaku);
      else k.haigutoku = yen(hg.res.gaku);
    }

    // ③ 特定親族（2人まで）
    var toku = D.shinzoku.filter(function (s) { return s.h.kubun === 'tokuteiShinzoku'; });
    toku.slice(0, 2).forEach(function (s, r) {
      k['t' + r + 'kana'] = s.kana; k['t' + r + 'name'] = s.shimei;
      k['t' + r + 'kojin'] = okMn(mn['s' + s.i]);
      k['t' + r + 'zoku'] = s.zokuLabel;
      var w = wareki(s.birth);
      if (w) { k['t' + r + 'by'] = String(w.y); k['t' + r + 'bm'] = String(w.m); k['t' + r + 'bd'] = String(w.d); }
      k['t' + r + 'shotoku'] = yen(s.shotoku);
      k['t' + r + 'gaku'] = yen(s.tokuGaku);
    });
    if (toku.length > 2) nk.push('特定親族が' + toku.length + '人います。3人目からの' + (toku.length - 2) + '人分は2枚目が必要です。');

    // ③ 所得金額調整控除
    var cs = D.chosei.sel;
    if (D.chosei.taisho && cs) {
      k['cr' + cs.req] = true;
      if (cs.person) {
        var p = cs.person;
        k.ckana = p.kana; k.cname = p.shimei;
        var w2 = wareki(p.birth);
        if (w2) { k['cera_' + w2.era] = true; k.cby = String(w2.y); k.cbm = String(w2.m); k.cbd = String(w2.d); }
        k.czoku = p.zokuLabel;
        k.cshotoku = yen(p.shotoku);
      }
      if (cs.jijitsu) k.cjijitsu = cs.jijitsu;
    }

    // ④ 生命保険料
    var sm = D.seimei, r = sm.r;
    function lifeRows(list, pre, max, label) {
      list.slice(0, max).forEach(function (c, i) {
        h[pre + i + 'kaisha'] = c.kaisha;
        h[pre + i + 'shurui'] = c.shurui;
        h[pre + i + 'kikan'] = c.kikan;
        h[pre + i + 'keiyaku'] = c.keiyakusha;
        h[pre + i + 'uke'] = c.uketorinin + (c.zokuLabel ? '（' + c.zokuLabel + '）' : '');
        if (pre !== 'k') h[pre + i + (c.shinkyu === 'kyu' ? 'kyu' : 'shin')] = true;
        h[pre + i + 'gaku'] = yen(c.gaku);
        if (pre === 'n' && c.kaishi) {
          var q = String(c.kaishi).split('-');
          if (q.length === 3) { h[pre + i + 'ky'] = q[0]; h[pre + i + 'km'] = String(Number(q[1])); h[pre + i + 'kd'] = String(Number(q[2])); }
        }
      });
      if (list.length > max) nh.push(label + 'が' + list.length + '契約あります。' + (max + 1) + '契約目からの' + (list.length - max) + '件は2枚目が必要です（合計の欄は全部の契約で計算済み）。');
    }
    lifeRows(sm.rows.ippan, 'i', 4, '一般の生命保険料');
    lifeRows(sm.rows.kaigo, 'k', 3, '介護医療保険料');
    lifeRows(sm.rows.nenkin, 'n', 3, '個人年金保険料');
    if (sm.rows.ippan.length) {
      h.A = yen0(r.A); h.B = yen0(r.B);
      if (r.tokurei) { h.yu = true; h.m2 = yen(r.m2); h.m5 = yen(r.m5); }
      else { h.mu = true; if (r.A) h.m1 = yen(r.m1); h.m4 = yen(r.m4); }
      if (r.B) h.m3 = yen(r.m3);
      h.i = yen(r.i);
    }
    if (sm.rows.kaigo.length) { h.C = yen(r.C); h.ro = yen(r.ro); }
    if (sm.rows.nenkin.length) {
      h.D = yen0(r.D); h.E = yen0(r.E);
      if (r.D) h.m6 = yen(r.m6);
      if (r.E) h.m7 = yen(r.m7);
      h.m8 = yen(r.m8); h.ha = yen(r.ha);
    }
    if (r.tokurei && sm.tokureiPerson) {
      var t = sm.tokureiPerson;
      h.skana = t.kana; h.sname = t.shimei;
      var w3 = wareki(t.birth);
      if (w3) { if (w3.era === 'hei' || w3.era === 'rei') h['sera_' + w3.era] = true; h.sby = String(w3.y); h.sbm = String(w3.m); h.sbd = String(w3.d); }
      h.szoku = t.zokuLabel; h.sshotoku = yen(t.shotoku);
    }
    if (sm.any) h.kei = yen(r.kei);

    // ④ 地震保険料
    var js = D.jishin;
    js.rows.slice(0, 2).forEach(function (c, i) {
      h['j' + i + 'kaisha'] = c.kaisha;
      h['j' + i + 'shurui'] = c.shurui;
      h['j' + i + 'kikan'] = c.kikan;
      h['j' + i + 'keiyaku'] = c.keiyakusha;
      h['j' + i + 'kyoju'] = c.kyojusha;
      h['j' + i + (c.kubun === 'kyuchoki' ? 'kyu' : 'jishin')] = true;
      h['j' + i + 'gaku'] = yen(c.gaku);
    });
    if (js.rows.length > 2) nh.push('地震保険料が' + js.rows.length + '契約あります。3契約目からの' + (js.rows.length - 2) + '件は2枚目が必要です（合計の欄は全部の契約で計算済み）。');
    if (js.any) {
      h.jB = yen0(js.r.B); h.jC = yen0(js.r.C);
      h.jbgaku = yen0(js.r.bGaku); h.jcgaku = yen0(js.r.cGaku);
      h.jkei = yen(js.r.kei);
    }

    // ④ 社会保険料
    var sh = D.shakai;
    sh.rows.slice(0, 2).forEach(function (c, i) {
      h['s' + i + 'shurui'] = c.shuruiLabel;
      h['s' + i + 'saki'] = c.shiharaisaki;
      h['s' + i + 'dare'] = c.dareName;
      h['s' + i + 'gaku'] = yen(c.gaku);
    });
    if (sh.rows.length > 2) nh.push('社会保険料が' + sh.rows.length + '件あります。3件目からの' + (sh.rows.length - 2) + '件は2枚目が必要です（合計の欄は全部で計算済み）。');
    if (sh.any) h.stotal = yen(sh.total);

    // ④ 小規模企業共済等掛金
    var qk = D.shokibo;
    if (qk.any) {
      qk.v.forEach(function (v, i) { h['q' + i] = yen0(v); });
      h.qtotal = yen(qk.total);
    }

    // ---- ② 令和9年分 扶養控除等申告書 ----
    var u = {}, nu = ['所得の見積額には、今年（令和8年）の見込みをそのまま入れています。来年の見込みが変わる人は直してください。'];
    function okMn2(v) { return /^\d{12}$/.test(v || '') ? v : ''; }
    function ymd(pre, birth, eras) {
      var w = wareki(birth); if (!w) return;
      if (eras.indexOf(w.era) >= 0) u[pre + 'era_' + w.era] = true;
      u[pre + 'by'] = (eras.indexOf(w.era) >= 0 ? '' : { mei: '明', tai: '大', sho: '昭', hei: '平', rei: '令' }[w.era]) + w.y;
      u[pre + 'bm'] = String(w.m); u[pre + 'bd'] = String(w.d);
    }
    u.kmei = k.kmei; u.khojin = k.khojin; u.kaddr = k.kaddr; u.zeimusho = k.zeimusho;
    if (hon.yakusho) u.shiku = hon.yakusho.ate.replace(/長$/, '');
    u.kana = hon.kana; u.name = hon.shimei; u.mykojin = okMn2(mn.honnin);
    var zp = String(hon.zip || '').replace(/[^\d]/g, '');
    if (zp.length === 7) { u.zip1 = zp.slice(0, 3); u.zip2 = zp.slice(3); }
    u.addr = hon.addr || '';
    ymd('', hon.birth, ['mei', 'tai', 'sho', 'hei', 'rei']);
    if (hon.setainushi === 'yes') { u.setai = hon.shimei; u.setaizoku = '本人'; }
    else if (hon.setainushi === 'no') { u.setai = hon.setaiName; u.setaizoku = hon.setaiZoku; }
    u[hon.haiguAri ? 'haiu' : 'haimu'] = true;
    var R = D.r9 || { B: [], U16: [], other: [] };
    if (R.haiguA && hg) {
      u.akana = hg.kana; u.aname = hg.shimei; u.akojin = okMn2(mn.haigu);
      ymd('a', hg.birth, ['mei', 'tai', 'sho', 'hei']);
      u.ashotoku = yen(hg.shotoku);
      if (hg.kaigai) nu.push('配偶者が海外に住んでいます。「非居住者である親族」「生計を一にする事実」の欄は手で書いてください。');
    }
    R.B.slice(0, 4).forEach(function (p, i) {
      var b = 'b' + i, kb = p.h9.kubun;
      u[b + 'kana'] = p.kana; u[b + 'name'] = p.shimei; u[b + 'kojin'] = okMn2(mn['s' + p.i]);
      u[b + 'zoku'] = p.zokuLabel;
      ymd(b, p.birth, ['mei', 'tai', 'sho', 'hei']);
      if (kb === 'rojinDokyo') u[b + 'dokyo'] = true;
      if (kb === 'rojinSonota') u[b + 'sonota'] = true;
      if (kb === 'tokuteiFuyo') u[b + 'tokufuyo'] = true;
      if (kb === 'tokuteiShinzoku') u[b + 'tokushin'] = true;
      u[b + 'shotoku'] = yen(p.shotoku);
      if (p.kaigai) nu.push(p.shimei + 'さんが海外に住んでいます。「非居住者である親族」「生計を一にする事実」の欄は手で書いてください。');
    });
    if (R.B.length > 4) nu.push('B欄に書く親族が' + R.B.length + '人います。5人目からは2枚目が必要です。');
    R.U16.slice(0, 2).forEach(function (p, i) {
      var q = 'u' + i;
      u[q + 'kana'] = p.kana; u[q + 'name'] = p.shimei; u[q + 'kojin'] = okMn2(mn['s' + p.i]);
      u[q + 'zoku'] = p.zokuLabel;
      ymd(q, p.birth, ['hei', 'rei']);
      u[q + 'shotoku'] = yen(p.shotoku);
    });
    if (R.U16.length > 2) nu.push('16歳未満の扶養親族が' + R.U16.length + '人います。3人目からは2枚目が必要です。');
    if (R.U16.length) nu.push('16歳未満の扶養親族の「住所又は居所」の欄は空欄です。手で書いてください。');
    if (R.other.length) nu.push('ほかの人が控除を受ける親族（' + R.other.map(function (p) { return p.shimei; }).join('、') + '）のD欄は、手で書いてください。');
    // C欄
    var naiyo = [], cnt = { ip: 0, tk: 0, dk: 0 }, any = false;
    if (hon.shogai) { any = true; u[hon.shogai === 'tokubetsu' ? 'c_tk_hon' : 'c_ip_hon'] = true; naiyo.push('本人：' + hon.shogaiText); }
    if (hg && hg.shogai) {
      any = true;
      u[hg.dokyoShogai ? 'c_dk_hai' : hg.shogai === 'tokubetsu' ? 'c_tk_hai' : 'c_ip_hai'] = true;
      naiyo.push(hg.shimei + '：' + hg.shogaiText);
    }
    R.B.concat(R.U16).forEach(function (p) {
      if (!p.shogai9 || p.h9.kubun === 'tokuteiShinzoku') return;
      any = true;
      cnt[p.dokyo9 ? 'dk' : p.shogai9 === 'tokubetsu' ? 'tk' : 'ip']++;
      naiyo.push(p.shimei + '：' + p.shogaiText);
    });
    if (cnt.ip) u.c_ip_fu = String(cnt.ip);
    if (cnt.tk) u.c_tk_fu = String(cnt.tk);
    if (cnt.dk) u.c_dk_fu = String(cnt.dk);
    if (any) u.cshogai = true;
    if (hon.kafu && hon.kafu.kubun === 'kafu') u.ckafu = true;
    if (hon.kafu && hon.kafu.kubun === 'hitorioya') u.chitori = true;
    if (hon.gakuseiOk) { u.cgakusei = true; naiyo.push('勤労学生（学校名・入学年月日は手で書いてください）'); }
    if (naiyo.length) u.cnaiyo = naiyo.join('／');

    return { fuyo: u, kihai: k, hoken: h, notes: { fuyo: nu, kihai: nk, hoken: nh } };
  }

  // ---- 紙に重ねて描く ----
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function render(el, key, vals) {
    var co = COORDS[key], html = [];
    Object.keys(co).forEach(function (id) {
      var f = co[id], v = vals[id];
      if (v === undefined || v === null || v === '' || v === false) return;
      if (f.t === 'text') {
        html.push('<div class="fv fv-' + f.a + (f.wrap ? ' fv-wrap' : '') + '" data-id="' + id + '" style="left:' + f.x + '%;top:' + f.y + '%;width:' + f.w + '%;height:' + f.h + '%;--fs:' + f.fs + '"><span>' + esc(v) + '</span></div>');
      } else if (f.t === 'digits') {
        var ds = String(v).split('');
        html.push('<div class="fd" data-id="' + id + '" style="left:' + f.x + '%;top:' + f.y + '%;width:' + f.w + '%;height:' + f.h + '%;--fs:' + f.fs + '">' + ds.map(function (ch) { return '<span>' + esc(ch) + '</span>'; }).join('') + '</div>');
      } else if (f.t === 'check') {
        html.push('<div class="fc" data-id="' + id + '" style="left:' + f.x + '%;top:' + f.y + '%;--fs:' + f.fs + '">✓</div>');
      } else if (f.t === 'circle') {
        html.push('<div class="fo" data-id="' + id + '" style="left:' + f.x + '%;top:' + f.y + '%;width:' + f.w + '%;height:' + f.h + '%"></div>');
      }
    });
    el.innerHTML = '<img src="' + FORMS[key].img + '" alt="' + esc(FORMS[key].title) + '"><div class="ov">' + html.join('') + '</div>';
    fit(el);
  }
  // 枠に入りきらない文字は小さくする（最小で元の45%）
  function fit(el) {
    var list = el.querySelectorAll('.fv');
    for (var i = 0; i < list.length; i++) {
      var box = list[i], sp = box.firstChild, s = 1;
      box.style.setProperty('--k', 1);
      if (!box.clientWidth) continue;
      var guard = 0;
      while ((sp.offsetWidth > box.clientWidth + 1 || sp.offsetHeight > box.clientHeight + 1) && s > 0.45 && guard++ < 30) {
        s -= 0.05;
        box.style.setProperty('--k', s.toFixed(2));
      }
    }
  }

  window.NenchoForms = { FORMS: FORMS, COORDS: COORDS, fill: fill, render: render, fit: fit, wareki: wareki, yen: yen };
})();
