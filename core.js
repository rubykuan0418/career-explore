/* 生涯探索 — 共用：編碼、計算、結果呈現 */
(function () {
  const CG = window.CG;

  CG.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* JSON <-> 網址安全字串（支援中文） */
  CG.encode = obj => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  CG.decode = str => {
    try {
      const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  };
  /* 結果連結用：壓縮後再編碼（開頭 ~），長文字工具的連結會短很多 */
  const b64u = bytes => { let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const b = str.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(b + '==='.slice((b.length + 3) % 4)), c => c.charCodeAt(0)); };
  const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
  CG.pack = async obj => {
    if (!window.CompressionStream) return CG.encode(obj);
    try { return '~' + b64u(await pipe(new TextEncoder().encode(JSON.stringify(obj)), CompressionStream)); } catch (x) { return CG.encode(obj); }
  };
  CG.unpack = async str => {
    if (!str) return null;
    if (str[0] !== '~') return CG.decode(str);
    try { return JSON.parse(new TextDecoder().decode(await pipe(unb64u(str.slice(1)), DecompressionStream))); } catch (x) { return null; }
  };
  CG.LINK_RE = /[?&#]r=([A-Za-z0-9_~-]+)/g;
  CG.rid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

  // 個資遮蔽：諮詢師頁預設打 *，按「顯示個資」才看得到完整內容
  CG.maskPII = false;
  CG.maskName = v => { v = String(v || '').trim(); if (!v) return ''; const a = [...v]; return a.length < 2 ? '*' : a[0] + '*'.repeat(Math.min(a.length - 1, 3)); };
  CG.maskContact = v => { v = String(v || '').trim(); if (!v) return ''; const dg = v.replace(/\D/g, '');
    if (dg.length >= 8 && dg.length >= v.replace(/[\s()+-]/g, '').length - 1) return dg.slice(0, 2) + '*'.repeat(Math.max(dg.length - 5, 3)) + dg.slice(-3);
    const a = [...v.split('@')[0]]; return a.slice(0, 2).join('') + '***'; };
  CG.pn = v => CG.maskPII ? CG.maskName(v) : (v || '');
  CG.pc = v => CG.maskPII ? CG.maskContact(v) : (v || '');
  // 多個工具的版權註記合併成一行（報告用）
  CG.creditFor = ts => {
    const names = [...new Set(ts.filter(t => CG.CREDIT[t]).map(t => t === 'jobs' ? '職游旅人卡' : (CG.CREDIT[t].match(/「([^」]+)」/) || [])[1]).filter(Boolean))];
    if (!names.length) return '';
    return `此頁內容參照 © 2026 職游創新職涯發展與諮詢：職涯助人者的成長導航！所發行之${names.map(n => n === '職游旅人卡' ? n : '「' + n + '」').join('、')}，如需商業使用，請洽光徑股份有限公司．統一編號: 91077870${ts.includes('growth') ? '（「外語能力」為另外新增）' : ''}`;
  };
  CG.fmtDate = ts => { const d = new Date(ts); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };

  /* ---------- 計算 ---------- */
  CG.jobCode = liked => {
    const cnt = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    liked.forEach(id => { const j = CG.JOB[id]; if (j) [3, 2, 1].forEach((w, i) => { if (j.code[i]) cnt[j.code[i]] += w; }); });
    const order = CG.RIASEC_ORDER.slice().sort((a, b) => cnt[b] - cnt[a]);
    return { cnt, code: order.slice(0, 3).join(''), order };
  };

  CG.summary = (tool, d) => {
    if (!d) return '';
    if (tool === 'holland') return `何倫碼 ${d.order.slice(0, 3).join('')}`;
    if (tool === 'jobs') { const r = CG.jobCode(d.liked), nm = id => { const j = CG.JOB[id] || {}; return `${j.name}(${j.code})`; }; return `傾向 ${r.code}｜最喜歡：` + d.liked.map(nm).join('、') + (d.disliked && d.disliked.length ? '｜最不喜歡：' + d.disliked.map(nm).join('、') : ''); }
    if (tool === 'values') return (d.unmet && d.unmet.length ? '最沒被滿足：' + d.unmet.map(id => CG.VALUES[id].name).join('、') + '｜在乎的：' : '') + CG.VALUE_GROUPS.map(g => { const v = d.sel.filter(id => CG.VALUES[id].group === g.key); return v.length ? `${g.name}：` + v.map(id => CG.VALUES[id].name).join('、') : ''; }).filter(Boolean).join('｜');
    if (tool === 'inventory') return '擅長：' + d.str.map(id => CG.INV_BY[id].title).join('、') + '｜不擅長：' + d.weak.map(id => CG.INV_BY[id].title).join('、');
    if (tool === 'growth') return d.items.map(it => `${CG.INV_BY[it.id].title}（${CG.GROW_LV[it.lv]}）` + (it.id === CG.INV_LANG.id && d.lang ? `[${d.lang.name || '外語'} ${d.lang.skills.join('')}]` : '') + (it.note ? `：${it.note}` : '')).join('｜');
    if (tool === 'future') return (d.words.length ? '關鍵字：' + d.words.join('、') + '｜' : '') + (d.alloc ? '比重：' + CG.FUTURE_ALLOC.map((l, i) => `${l}${d.alloc[i]}`).join('、') + '｜' : '') + CG.FUTURE_QS.filter(q => d.a[q[0]]).map(q => `${q[1]}：${d.a[q[0]]}`).join('｜');
    if (tool === 'odyssey') return d.plans.map((p, i) => `${CG.ODYSSEY[i].short}「${p.name || ''}」` + CG.ODY_GAUGES.map(([k, l]) => `${l}${p.g[k]}`).join('/')).join('｜');
    if (tool === 'fb') return `理解 ${d.rel}・想談的 ${d.goal}・方式 ${d.way}・整體 ${d.all}` + (d.take ? `｜收穫：${d.take}` : '') + (d.wish ? `｜下次：${d.wish}` : '');
    if (tool === 'close') return `方向清楚 ${d.clar0}→${d.clar1}・信心 ${d.conf0}→${d.conf1}・整體 ${d.all}｜帶來：${d.came}｜帶走：${d.took}` + (d.act ? `｜行動：${d.act}` : '') + `｜寫作：${d.write}`;
    if (tool === 'cii') return `${d.name}${d.code ? '｜代碼 ' + d.code : ''}｜` + CG.RIASEC_ORDER.filter(k => d.scores[k] != null).map(k => `${k}${d.scores[k]}`).join(' ') + (d.note ? '｜' + d.note : '');
    if (tool === 'intake') return [`稱呼：${CG.pn(d.nick)}`, `聯絡：${CG.pc(d.contact)}`, d.age, d.status, d.job, d.level ? `困擾程度 ${d.level}/10` : '', d.issue ? `主要議題：${d.issue}` : '', d.hope ? `期待：${d.hope}` : '', `錄音：${(d.rec || '').startsWith('同意') ? '同意' : '不同意'}`, `簽名：${CG.pn(d.sign)}（${d.date}）`].filter(Boolean).join('｜');
    if (tool === 'family') return d.people.filter(p => p.grp !== 'me').map(p => `${p.rel}${p.name ? '(' + CG.pn(p.name) + ')' : ''}${p.job ? '：' + p.job : ''}${p.infl ? '，' + p.infl : ''}`).join('｜') + (d.q.some(Boolean) ? '｜' + d.q.filter(Boolean).join('｜') : '');
    if (tool === 'rainbow') return (d.age ? `現在 ${d.age} 歲｜` : '') + CG.RAINBOW_ROLES.map(([k, n]) => `${n} ` + d.lv[k].join('-')).join('，') + (d.focus && d.focus.length ? '｜想調整：' + d.focus.map(k => CG.RAINBOW_ROLES.find(r => r[0] === k)[1]).join('、') : '');
    if (tool === 'balance') return CG.BALANCE.map((n, i) => `${n} ${d.now[i]}${Array.isArray(d.ideal) ? '→' + d.ideal[i] : ''}`).join('，') + (d.focus && d.focus.length ? '｜想先調整：' + d.focus.map(i => CG.BALANCE[i]).join('、') : '');
    return '';
  };

  /* ---------- 圖表 ---------- */
  CG.radar = (series, labels, size = 300) => {
    const n = labels.length, c = size / 2, R = size / 2 - 66;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; const r = R * v / 10; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
    let g = '';
    [2, 4, 6, 8, 10].forEach(v => { g += `<polygon points="${labels.map((_, i) => pt(i, v).join(',')).join(' ')}" fill="none" stroke="#EDE3D0" stroke-width="1"/>`; });
    labels.forEach((l, i) => {
      const [x, y] = pt(i, 10); g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="#EDE3D0"/>`;
      const [lx, ly] = pt(i, 12.6);
      g += `<text x="${lx}" y="${ly}" font-size="12" fill="#6B5D55" text-anchor="middle" dominant-baseline="middle">${CG.esc(l)}</text>`;
    });
    series.forEach(s => {
      g += `<polygon points="${s.vals.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="${s.fill}" fill-opacity="${s.op || .45}" stroke="${s.stroke}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
      s.vals.forEach((v, i) => { const [x, y] = pt(i, v); g += `<circle cx="${x}" cy="${y}" r="3" fill="${s.stroke}"/>`; });
    });
    return `<svg viewBox="0 0 ${size} ${size}" class="radar" role="img" aria-label="生命平衡輪">${g}</svg>`;
  };

  /* 人生彩虹輪：外圈到內圈依序為各角色，左到右是年齡 0–80 */
  CG.rainbow = (lv, age, hl) => {
    const W = 380, cx = 190, cy = 196, R0 = 150, bw = 16, gap = 3, A = a => Math.PI * (1 - Math.min(80, Math.max(0, a)) / 80);
    const P = (r, a) => [(cx + r * Math.cos(A(a))).toFixed(1), (cy - r * Math.sin(A(a))).toFixed(1)];
    const band = (r1, r2, a1, a2) => { const [x1, y1] = P(r2, a1), [x2, y2] = P(r2, a2), [x3, y3] = P(r1, a2), [x4, y4] = P(r1, a1);
      return `M${x1} ${y1}A${r2} ${r2} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 0 ${x4} ${y4}Z`; };
    const OP = [0, .32, .62, 1];
    let g = '';
    CG.RAINBOW_ROLES.forEach(([k, n, col], i) => {
      const r2 = R0 - i * (bw + gap), r1 = r2 - bw;
      const dim = hl && hl !== k;
      g += `<path d="${band(r1, r2, 0, 80)}" fill="#F4EDE2" ${hl === k ? 'stroke="#3A2F2A" stroke-width="1.5"' : ''}/>`;
      CG.RAINBOW_STAGES.forEach(([sn, a1, a2], j) => {
        const v = (lv[k] || [])[j] || 0; if (v) g += `<path d="${band(r1, r2, a1, j === 4 ? 80 : a2 + 1)}" fill="${col}" fill-opacity="${OP[v] * (dim ? .35 : 1)}"><title>${n}・${sn}・${CG.RAINBOW_LV[v]}</title></path>`;
      });
    });
    [15, 25, 45, 65].forEach(a => { const [x1, y1] = P(R0 + 2, a), [x2, y2] = P(R0 - 6 * (bw + gap) + gap - 2, a); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#FFFDF8" stroke-width="2"/>`; });
    [0, 15, 25, 45, 65, 80].forEach(a => { const [x, y] = P(R0 + 12, a); g += `<text x="${x}" y="${y}" font-size="11" fill="#6B5D55" text-anchor="middle" dominant-baseline="middle">${a === 80 ? '80+' : a}</text>`; });
    if (age) { const [x1, y1] = P(R0 + 4, age), [x2, y2] = P(R0 - 6 * (bw + gap), age); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#3A2F2A" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${x1}" cy="${y1}" r="4" fill="#3A2F2A"/>`; }
    const legend = `<div class="rlegend">${CG.RAINBOW_ROLES.map(([k, n, col]) => `<span><i style="background:${col}"></i>${n}</span>`).join('')}</div>`;
    return `<svg viewBox="0 0 ${W} 206" class="rainbow" role="img" aria-label="人生彩虹輪">${g}</svg>${legend}`;
  };
  /* 家庭圖：依世代排列的文字卡片，連線自動畫 */
  CG.famTree = (people, sel, fit) => {
    const e = CG.esc, W0 = 118, H0 = 64, GX = 14, GY = 46, rows = { '-2': [], '-1': [], '0': [], '1': [] };
    const by = g => people.filter(p => p.grp === g);
    rows['-2'] = by('pgp').concat(by('mgp'), people.filter(p => p.gen === -2 && !['pgp', 'mgp'].includes(p.grp)));
    rows['-1'] = by('paunt').concat(by('dad'), by('mom'), by('maunt'), people.filter(p => p.gen === -1 && !['paunt', 'dad', 'mom', 'maunt'].includes(p.grp)));
    const order = ['哥哥', '姊姊', '弟弟', '妹妹'];
    rows['0'] = by('sib').sort((a, b) => order.indexOf(a.rel) - order.indexOf(b.rel)).concat(by('me'), by('partner'), people.filter(p => p.gen === 0 && p.grp === 'other'));
    rows['1'] = people.filter(p => p.gen === 1);
    const used = ['-2', '-1', '0', '1'].filter(k => rows[k].length);
    const maxN = Math.max(...used.map(k => rows[k].length)), W = Math.max(360, maxN * (W0 + GX) + 40), pos = {};
    used.forEach((k, ri) => { const r = rows[k], tw = r.length * W0 + (r.length - 1) * GX; r.forEach((p, i) => { pos[p.id] = { x: (W - tw) / 2 + i * (W0 + GX), y: 20 + ri * (H0 + GY) }; }); });
    const H = 20 + used.length * (H0 + GY) - GY + 20;
    let g = '';
    const ln = (x1, y1, x2, y2) => { g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#BFAF97" stroke-width="1.5"/>`; };
    const group = (par, kids) => {
      par = par.filter(p => pos[p.id]); kids = kids.filter(p => pos[p.id]); if (!par.length || !kids.length) return;
      const pc = par.map(p => pos[p.id].x + W0 / 2), px = pc.reduce((a, b) => a + b, 0) / pc.length, py = pos[par[0].id].y + H0;
      if (par.length > 1) ln(Math.min(...pc), pos[par[0].id].y + H0 / 2, Math.max(...pc), pos[par[0].id].y + H0 / 2);
      const kx = kids.map(k => pos[k.id].x + W0 / 2), ky = pos[kids[0].id].y, my = py + GY / 2;
      ln(px, par.length > 1 ? pos[par[0].id].y + H0 / 2 : py, px, my); ln(Math.min(px, ...kx), my, Math.max(px, ...kx), my); kx.forEach(x => ln(x, my, x, ky));
    };
    group(by('pgp'), by('dad').concat(by('paunt')));
    group(by('mgp'), by('mom').concat(by('maunt')));
    group(by('dad').concat(by('mom')), by('sib').concat(by('me')));
    group(by('me').concat(by('partner')), rows['1']);
    people.forEach(p => {
      const q = pos[p.id]; if (!q) return;
      const me = p.grp === 'me', fill = p.passed ? '#EFEAE3' : me ? '#E3EADD' : '#FFFDF8';
      const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
      g += `<g class="fnode" data-p="${p.id}" tabindex="0" role="button" aria-label="${e(p.rel)}">
        <rect x="${q.x}" y="${q.y}" width="${W0}" height="${H0}" rx="14" fill="${fill}" stroke="${sel === p.id ? '#4F6652' : me ? '#4F6652' : '#D9CCB6'}" stroke-width="${sel === p.id || me ? 2 : 1.2}" ${p.feel === 2 ? 'stroke-dasharray="5 4"' : ''}/>
        <text x="${q.x + W0 / 2}" y="${q.y + 22}" font-size="14" font-weight="700" fill="#3A2F2A" text-anchor="middle">${e(clip(p.rel + (p.name ? ' ' + CG.pn(p.name) : ''), 8))}</text>
        <text x="${q.x + W0 / 2}" y="${q.y + 40}" font-size="12" fill="#6B5D55" text-anchor="middle">${e(clip(p.job || (me ? '我的工作' : '工作？'), 9))}</text>
        ${p.passed ? `<text x="${q.x + W0 / 2}" y="${q.y + 56}" font-size="10.5" fill="#8A7D73" text-anchor="middle">已過世</text>` : (p.feel != null && !me ? `<text x="${q.x + W0 / 2}" y="${q.y + 56}" font-size="10.5" fill="#8A7D73" text-anchor="middle">${CG.FAM_FEEL[p.feel]}</text>` : '')}</g>`;
    });
    return `<div class="famwrap"><svg viewBox="0 0 ${W} ${H}" style="width:100%;${fit ? '' : `min-width:${Math.round(W * 0.72)}px;`}max-width:${Math.round(W * 1.5)}px" class="famsvg" role="img" aria-label="家庭圖">${g}</svg></div>`;
  };

  /* 正式家系圖：男方女圓、已過世打叉、個案本人雙框、標準關係線，附圖例 */
  CG.genogram = people => {
    const e = CG.esc, S = 40, SW = 124, GY = 62, LH = 42;
    const sexOf = p => p.sex || CG.FAM_SEX[p.rel] || '';
    const by = g => people.filter(p => p.grp === g), rows = {};
    rows['-2'] = by('pgp').concat(by('mgp'), people.filter(p => p.gen === -2 && !['pgp', 'mgp'].includes(p.grp)));
    rows['-1'] = by('paunt').concat(by('dad'), by('mom'), by('maunt'), people.filter(p => p.gen === -1 && !['paunt', 'dad', 'mom', 'maunt'].includes(p.grp)));
    const order = ['哥哥', '姊姊', '弟弟', '妹妹'];
    rows['0'] = by('sib').sort((a, b) => order.indexOf(a.rel) - order.indexOf(b.rel)).concat(by('me'), by('partner'), people.filter(p => p.gen === 0 && p.grp === 'other'));
    rows['1'] = people.filter(p => p.gen === 1);
    const used = ['-2', '-1', '0', '1'].filter(k => rows[k].length), maxN = Math.max(...used.map(k => rows[k].length));
    let W = Math.max(380, maxN * SW + 40); const pos = {};
    used.forEach((k, ri) => { const r = rows[k], tw = r.length * SW; r.forEach((p, i) => { pos[p.id] = { cx: (W - tw) / 2 + i * SW + SW / 2, cy: 40 + ri * (S + LH + GY) + S / 2 }; }); });
    // 祖父母放在各自孩子的外側上方，三組親子線才不會疊在同一條直線上
    const dad = by('dad')[0], mom = by('mom')[0], pg = by('pgp'), mg = by('mgp');
    if (dad && pg.length) pg.forEach((p, i) => { pos[p.id].cx = pg.length > 1 ? dad && pos[dad.id].cx - SW + i * SW : pos[dad.id].cx - SW / 2; });
    if (mom && mg.length) mg.forEach((p, i) => { pos[p.id].cx = mg.length > 1 ? pos[mom.id].cx + i * SW : pos[mom.id].cx + SW / 2; });
    const others2 = rows['-2'].filter(p => !pg.includes(p) && !mg.includes(p));
    if (others2.length) { const mx = Math.max(...rows['-2'].filter(p => !others2.includes(p)).map(p => pos[p.id].cx), 0); others2.forEach((p, i) => { pos[p.id].cx = mx + SW * (i + 1); }); }
    const xsAll = Object.values(pos).map(q => q.cx), minX = Math.min(...xsAll) - SW / 2 - 20, maxX = Math.max(...xsAll) + SW / 2 + 20;
    Object.values(pos).forEach(q => { q.cx -= minX; });
    W = Math.max(380, maxX - minX);
    if (W > maxX - minX) { const sh = (W - (maxX - minX)) / 2; Object.values(pos).forEach(q => { q.cx += sh; }); }
    const bodyH = 40 + used.length * (S + LH + GY) - GY;
    let g = '', rel = '';
    const ln = (x1, y1, x2, y2, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#3A2F2A" stroke-width="1.5" ${extra}/>`;
    // 婚姻／伴侶線與親子線
    const group = (par, kids) => {
      par = par.filter(p => pos[p.id]); kids = kids.filter(p => pos[p.id]); if (!par.length || !kids.length) return;
      const py = pos[par[0].id].cy, xs = par.map(p => pos[p.id].cx).sort((a, b) => a - b), mid = (xs[0] + xs[xs.length - 1]) / 2;
      const cy = pos[kids[0].id].cy - S / 2 - 12;
      // 夫妻：兩人之間的橫線，親子線從中間往下；單親：從名字下方往下，避免壓到字
      if (par.length > 1) g += ln(xs[0] + S / 2, py, xs[xs.length - 1] - S / 2, py);
      const kx = kids.map(k => pos[k.id].cx);
      g += ln(mid, par.length > 1 ? py : py + S / 2 + 40, mid, cy) + ln(Math.min(mid, ...kx), cy, Math.max(mid, ...kx), cy);
      kx.forEach(x => { g += ln(x, cy, x, pos[kids[0].id].cy - S / 2); });
    };
    const couple = (a, b) => { a = a.filter(p => pos[p.id]); b = b.filter(p => pos[p.id]); if (!a.length || !b.length) return; const y = pos[a[0].id].cy, x1 = Math.min(pos[a[0].id].cx, pos[b[0].id].cx), x2 = Math.max(pos[a[0].id].cx, pos[b[0].id].cx); g += ln(x1 + S / 2, y, x2 - S / 2, y); };
    group(by('pgp'), by('dad').concat(by('paunt')));
    group(by('mgp'), by('mom').concat(by('maunt')));
    group(by('dad').concat(by('mom')), by('sib').concat(by('me')));
    if (rows['1'].length) group(by('me').concat(by('partner')), rows['1']); else couple(by('me'), by('partner'));
    // 我與每個人的關係線（曲線，依關係類型畫）
    const me = people.find(p => p.grp === 'me'), M = me && pos[me.id];
    const usedLines = new Set();
    const curve = (a, b) => { const dx = b.cx - a.cx, dy = b.cy - a.cy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const s = { x: a.cx + ux * (S / 2 + 4), y: a.cy + uy * (S / 2 + 4) }, t = { x: b.cx - ux * (S / 2 + 4), y: b.cy - uy * (S / 2 + 4) };
      const bend = Math.min(36, len * .16), c = { x: (s.x + t.x) / 2 - uy * bend, y: (s.y + t.y) / 2 + ux * bend };
      return k => { const u = 1 - k; return { x: u * u * s.x + 2 * u * k * c.x + k * k * t.x, y: u * u * s.y + 2 * u * k * c.y + k * k * t.y }; }; };
    const polyl = (pts, extra = '') => `<polyline points="${pts.map(q => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}" fill="none" stroke="#7A5C4F" stroke-width="1.6" stroke-linejoin="round" ${extra}/>`;
    const sample = (f, n = 40) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    const offset = (f, d, n = 40) => sample(f, n).map((q, i, arr) => { const a = arr[Math.max(0, i - 1)], b = arr[Math.min(n, i + 1)], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; return { x: q.x - dy / L * d, y: q.y + dx / L * d }; });
    const zig = (f, amp = 4, n = 28) => sample(f, n).map((q, i, arr) => { const a = arr[Math.max(0, i - 1)], b = arr[Math.min(n, i + 1)], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, d = (i % 2 ? amp : -amp) * (i && i < n ? 1 : 0); return { x: q.x - dy / L * d, y: q.y + dx / L * d }; });
    const relLine = (type, f) => {
      if (type === 0) return polyl(offset(f, 2.2)) + polyl(offset(f, -2.2));
      if (type === 1) return polyl(sample(f));
      if (type === 2) return polyl(sample(f), 'stroke-dasharray="2 4"');
      if (type === 3) return polyl(zig(f));
      if (type === 4) return polyl(offset(f, 3)) + polyl(offset(f, -3)) + polyl(zig(f, 5));
      if (type === 5) { const a = sample(k => f(k * .42), 16), b = sample(k => f(.58 + k * .42), 16), m1 = f(.42), m2 = f(.58);
        const tick = (q, r) => { const dx = r.x - q.x, dy = r.y - q.y, L = Math.hypot(dx, dy) || 1; return `<line x1="${(q.x - dy / L * 6).toFixed(1)}" y1="${(q.y + dx / L * 6).toFixed(1)}" x2="${(q.x + dy / L * 6).toFixed(1)}" y2="${(q.y - dx / L * 6).toFixed(1)}" stroke="#7A5C4F" stroke-width="1.6"/>`; };
        return polyl(a) + polyl(b) + tick(m1, f(.4)) + tick(m2, f(.6)); }
      return '';
    };
    if (M) people.forEach(p => { if (p === me || p.feel == null || !pos[p.id] || p.passed) return; usedLines.add(p.feel); rel += relLine(p.feel, curve(M, pos[p.id])); });
    // 人物符號
    const sym = (p, x, y) => {
      const sx = sexOf(p), h = S / 2, fill = '#FFFDF8';
      let shape = sx === 'm' ? `<rect x="${x - h}" y="${y - h}" width="${S}" height="${S}" fill="${fill}" stroke="#3A2F2A" stroke-width="1.8"/>`
        : sx === 'f' ? `<circle cx="${x}" cy="${y}" r="${h}" fill="${fill}" stroke="#3A2F2A" stroke-width="1.8"/>`
        : `<path d="M${x} ${y - h - 2}L${x + h + 2} ${y}L${x} ${y + h + 2}L${x - h - 2} ${y}Z" fill="${fill}" stroke="#3A2F2A" stroke-width="1.8"/>`;
      if (p.grp === 'me') shape += sx === 'm' ? `<rect x="${x - h - 5}" y="${y - h - 5}" width="${S + 10}" height="${S + 10}" fill="none" stroke="#3A2F2A" stroke-width="1.5"/>` : sx === 'f' ? `<circle cx="${x}" cy="${y}" r="${h + 5}" fill="none" stroke="#3A2F2A" stroke-width="1.5"/>` : `<path d="M${x} ${y - h - 9}L${x + h + 9} ${y}L${x} ${y + h + 9}L${x - h - 9} ${y}Z" fill="none" stroke="#3A2F2A" stroke-width="1.5"/>`;
      if (p.passed) shape += ln(x - h + 4, y - h + 4, x + h - 4, y + h - 4, 'stroke-width="2"') + ln(x + h - 4, y - h + 4, x - h + 4, y + h - 4, 'stroke-width="2"');
      if (p.age) shape += `<text x="${x}" y="${y + 5}" font-size="14" fill="#3A2F2A" text-anchor="middle" font-weight="700">${e(p.age)}</text>`;
      return shape;
    };
    const clip = (s, n) => s && s.length > n ? s.slice(0, n - 1) + '…' : (s || '');
    people.forEach(p => { const q = pos[p.id]; if (!q) return;
      g += sym(p, q.cx, q.cy) + `<text x="${q.cx}" y="${q.cy + S / 2 + 18}" font-size="12.5" fill="#3A2F2A" text-anchor="middle" stroke="#FFFDF8" stroke-width="5" paint-order="stroke">${e(clip(p.grp === 'me' ? '個案本人' : p.rel + (p.name ? ' ' + CG.pn(p.name) : ''), 8))}</text>
        <text x="${q.cx}" y="${q.cy + S / 2 + 33}" font-size="11" fill="#6B5D55" text-anchor="middle" stroke="#FFFDF8" stroke-width="5" paint-order="stroke">${e(clip(p.job, 9))}</text>`; });
    // 圖例
    const items = [['m', '男性'], ['f', '女性']];
    if (people.some(p => !sexOf(p))) items.push(['u', '性別未填']);
    let lg = '', lx = 20, ly = bodyH + 34;
    const legendItem = (svg, label, w = 92) => { if (lx + w > W - 10) { lx = 20; ly += 30; } lg += `<g transform="translate(${lx},${ly})">${svg}<text x="${svg.includes('polyline') || svg.includes('<line') ? 34 : 22}" y="5" font-size="11.5" fill="#3A2F2A">${label}</text></g>`; lx += w; };
    items.forEach(([k, l]) => legendItem(k === 'm' ? '<rect x="0" y="-7" width="14" height="14" fill="#FFFDF8" stroke="#3A2F2A" stroke-width="1.4"/>' : k === 'f' ? '<circle cx="7" cy="0" r="7" fill="#FFFDF8" stroke="#3A2F2A" stroke-width="1.4"/>' : '<path d="M7 -8L15 0L7 8L-1 0Z" fill="#FFFDF8" stroke="#3A2F2A" stroke-width="1.4"/>', l, 70));
    legendItem('<rect x="0" y="-7" width="14" height="14" fill="#FFFDF8" stroke="#3A2F2A" stroke-width="1.4"/><rect x="-3" y="-10" width="20" height="20" fill="none" stroke="#3A2F2A"/>', '個案本人', 90);
    if (people.some(p => p.passed)) legendItem('<rect x="0" y="-7" width="14" height="14" fill="#FFFDF8" stroke="#3A2F2A" stroke-width="1.4"/><line x1="2" y1="-5" x2="12" y2="5" stroke="#3A2F2A" stroke-width="1.4"/><line x1="12" y1="-5" x2="2" y2="5" stroke="#3A2F2A" stroke-width="1.4"/>', '已過世', 80);
    [...usedLines].sort().forEach(k => legendItem(relLine(k, q => ({ x: q * 28, y: 0 })), CG.FAM_LINE[k], 112));
    const H = ly + 26;
    return `<div class="famwrap geno"><svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-width:${Math.round(W * 1.4)}px" class="famsvg" role="img" aria-label="正式家系圖" font-family="'Noto Sans TC',sans-serif">
      <rect width="${W}" height="${H}" fill="#FFFDF8"/>${rel}${g}<line x1="16" y1="${bodyH + 12}" x2="${W - 16}" y2="${bodyH + 12}" stroke="#E3D6C2"/>${lg}</svg></div>`;
  };

  CG.ctxHTML = ctx => [['values', '在乎的價值'], ['unmet', '目前最沒被滿足'], ['strengths', '擅長'], ['dislikes', '不想做的工作']]
    .filter(([k]) => ctx[k] && ctx[k].length).map(([k, l]) => `<div class="ctxrow"><span class="tiny muted">${l}</span><div class="row wrap">${ctx[k].map(x => `<span class="chip white">${CG.esc(x)}</span>`).join('')}</div></div>`).join('');
  CG.meter = (label, v) => `<div class="meter"><span>${CG.esc(label)}</span><i><b style="width:${v * 10}%"></b></i><em>${v}</em></div>`;

  CG.bars = cnt => {
    const max = Math.max(1, ...Object.values(cnt));
    return '<div class="bars">' + CG.RIASEC_ORDER.map(k => `
      <div class="bar"><span class="bl">${k}<small>${CG.RIASEC[k].name}</small></span>
      <span class="bt"><i class="bg-${CG.RIASEC[k].bg}" style="width:${Math.max(4, cnt[k] / max * 100)}%"></i></span></div>`).join('') + '</div>';
  };

  /* ---------- 結果作品 ---------- */
  CG.renderResult = r => {
    const e = CG.esc, t = CG.TOOLS[r.t], d = r.d;
    let body = '';
    if (r.t === 'holland') {
      const tiers = [[3, '很像我'], [2, '有點像'], [1, '不太像']];
      body = `<div class="codebox"><span class="tiny muted">興趣代碼</span><div class="bigcode serif">${d.order.slice(0, 3).join('')}</div></div>
        ${tiers.map(([v, l]) => { const ks = d.order.filter(k => d.rate[k] === v); if (!ks.length) return '';
          return `<section class="tier t${v}"><div class="tier-hd"><b>${l}</b><i></i></div><div class="tier-bd">${ks.map(k => `
            <div class="trow ${v === 3 ? 'bg-' + CG.RIASEC[k].bg : ''}"><span class="tl serif">${k}</span>
              <div class="grow"><b>${CG.RIASEC[k].name}</b>${v > 1 ? `<div class="small muted">${CG.RIASEC[k].keys.join('・')}</div>` : ''}</div></div>`).join('')}</div></section>`; }).join('')}`;
    } else if (r.t === 'jobs') {
      const c = CG.jobCode(d.liked);
      const chip = (id, cls = '') => { const j = CG.JOB[id]; return j ? `<span class="chip ${cls || 'bg-' + CG.RIASEC[j.code[0]].bg}">${e(j.name)} <small>${j.code}</small></span>` : ''; };
      body = `<div class="codebox"><span class="tiny muted">喜歡的職業傾向</span><div class="bigcode serif">${c.code}</div></div>${CG.bars(c.cnt)}
        <p class="sec mt">最喜歡的 ${d.liked.length} 個</p><div class="row wrap">${d.liked.map(id => chip(id)).join('')}</div>
        ${d.disliked && d.disliked.length ? `<p class="sec mt">最不喜歡的 ${d.disliked.length} 個</p><div class="row wrap">${d.disliked.map(id => chip(id, 'chip-dis')).join('')}</div>` : ''}`;
    } else if (r.t === 'values') {
      body = `${d.unmet && d.unmet.length ? `<section class="unmet"><p class="sec">目前最沒有被滿足的 ${d.unmet.length} 個</p>
          <div class="row wrap">${d.unmet.map(id => `<span class="chip bg-${CG.VALUES[id].bg}">${e(CG.VALUES[id].name)}</span>`).join('')}</div></section>` : ''}
        <p class="sec mt">在乎的 ${d.sel.length} 個價值</p>
        ${CG.VALUE_GROUPS.map(g => { const v = d.sel.filter(id => CG.VALUES[id].group === g.key); return v.length ? `<div class="vgroup"><p class="vg-hd"><i class="bg-${g.bg}"></i>${g.name}<span>${v.length}</span></p>
          <div class="row wrap">${v.map(id => `<span class="chip bg-${g.bg}">${e(CG.VALUES[id].name)}</span>`).join('')}</div></div>` : ''; }).join('')}
`;
    } else if (r.t === 'inventory') {
      const card = (id, weak) => { const c = CG.INV_BY[id], gm = CG.INV_GROUPS.find(x => x[0] === c.g);
        return `<div class="icard ${weak ? 'weak' : 'bg-' + gm[2]}"><div class="row"><b class="grow">${e(c.title)}</b><span class="tiny muted">${gm[1]}</span></div>
          <div class="small muted">${e(c.desc[0])}</div>
          <div class="tiny ihint">${weak ? '可以試試：' + e((c.improve[0] || '').replace(/^\d+\.\s*/, '')) : '過度使用時：' + e(c.shadow[0])}</div></div>`; };
      body = `<section class="tier t3"><div class="tier-hd"><b>擅長的職能</b><i></i></div><div class="tier-bd">${d.str.map(id => card(id)).join('')}</div></section>
        <section class="tier t1"><div class="tier-hd"><b>不擅長的職能</b><i></i></div><div class="tier-bd">${d.weak.map(id => card(id, 1)).join('')}</div></section>`;
    } else if (r.t === 'growth') {
      body = `<p class="sec">最想提升的 ${d.items.length} 個</p><div class="stack">${d.items.map(it => { const c = CG.INV_BY[it.id], gm = CG.INV_GROUPS.find(x => x[0] === c.g);
        return `<div class="gres"><div class="row"><b class="grow serif" style="font-size:19px">${e(c.title)}</b><span class="tiny muted">${gm[1]}</span></div>
          <div class="lvdots" aria-label="${CG.GROW_LV[it.lv]}">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= it.lv ? 'on' : ''}"></i>`).join('')}<span>${CG.GROW_LV[it.lv]}</span></div>
          ${it.id === CG.INV_LANG.id && d.lang ? `<p class="small" style="margin:6px 0 0">${e(d.lang.name || '外語')}${d.lang.skills.length ? '・想加強 ' + d.lang.skills.join('、') : ''}</p>` : ''}
          ${it.note ? `<p class="quote small" style="margin-top:8px">${e(it.note)}</p>` : ''}</div>`; }).join('')}</div>`;
    } else if (r.t === 'future') {
      body = `<div class="codebox"><span class="tiny muted">${d.year} 年${d.age ? `・${d.age + 5} 歲` : ''}的我</span>
        ${d.words.length ? `<div class="fwords">${d.words.map(w => `<span class="serif">${e(w)}</span>`).join('')}</div>` : ''}</div>
        ${CG.FUTURE_QS.filter(q => ['day', 'work', 'people', 'proud'].includes(q[0]) && d.a[q[0]]).map(q => `<section class="fsec"><p class="sec">${q[1]}</p><p>${e(d.a[q[0]])}</p></section>`).join('')}
        ${d.alloc ? `<section class="fsec"><p class="sec">理想的比重</p><div class="allocbar">${d.alloc.map((v, j) => v ? `<i style="flex:${v};background:${CG.FUTURE_ALLOC_COL[j]}"></i>` : '').join('')}</div>
          <div class="alist">${CG.FUTURE_ALLOC.map((l, j) => `<span><i style="background:${CG.FUTURE_ALLOC_COL[j]}"></i>${l}<b>${d.alloc[j]}</b></span>`).join('')}</div></section>` : ''}
        ${d.ctx && CG.ctxHTML ? `<section class="fsec"><p class="sec">當時的盤點</p><div class="ctxbox">${CG.ctxHTML(d.ctx)}</div></section>` : ''}
        ${d.a.letter ? `<section class="fletter"><p class="sec">給現在的自己</p><p class="serif">${e(d.a.letter)}</p></section>` : ''}`;
    } else if (r.t === 'odyssey') {
      body = d.plans.map((p, i) => { const R = CG.ODYSSEY[i]; return `<section class="oplan">
        <div class="op-hd bg-${['sage', 'sky', 'pink'][i]}"><span class="tiny muted">${R.short}｜${R.title}</span><b class="serif">${e(p.name || R.short)}</b></div>
        <ol class="op-years">${p.years.map((y, j) => y ? `<li><span>第 ${j + 1} 年</span><p>${e(y)}</p></li>` : '').join('')}</ol>
        <div class="op-meters">${CG.ODY_GAUGES.map(([k, l]) => CG.meter(l, p.g[k])).join('')}</div>
        ${p.q.some(Boolean) ? `<div class="op-qs">${p.q.map((q, j) => q ? `<p><span class="tiny muted">${CG.ODY_QS[j]}</span><br>${e(q)}</p>` : '').join('')}</div>` : ''}</section>`; }).join('');
    } else if (r.t === 'cii') {
      const ks = CG.RIASEC_ORDER.filter(k => d.scores[k] != null);
      body = `<p class="sec">${e(d.name)}・${e((d.date || '').replace(/-/g, '/'))}</p>
        ${d.code ? `<div class="codebox"><span class="tiny muted">興趣代碼</span><div class="bigcode serif">${e(d.code)}</div></div>` : ''}
        ${ks.length ? CG.bars(Object.fromEntries(CG.RIASEC_ORDER.map(k => [k, d.scores[k] || 0]))) + `<div class="xscores">${ks.map(k => `<span>${k} <b>${d.scores[k]}</b></span>`).join('')}</div>` : ''}
        ${d.note ? `<p class="sec mt">報告重點或觀察</p><p class="quote">${e(d.note)}</p>` : ''}`;
    } else if (r.t === 'fb' || r.t === 'close') {
      const bar = (l, x) => `<div class="irow"><dt>${e(l)}</dt><dd><span class="lvbar"><i style="width:${(+x || 0) * 10}%"></i></span> <b>${e(x)}</b> / 10</dd></div>`;
      const pair = (l, a, b) => `<div class="irow"><dt>${e(l)}</dt><dd><span class="lvbar"><i style="width:${(+b || 0) * 10}%"></i></span> <b>${e(a)} → ${e(b)}</b>${+b > +a ? `<span class="tiny muted">　+${b - a}</span>` : ''}</dd></div>`;
      const txt = (l, x) => x ? `<section class="fsec"><p class="sec">${e(l)}</p><p class="pre">${e(x)}</p></section>` : '';
      body = r.t === 'fb'
        ? `<dl class="idl">${bar('被理解、被尊重', d.rel)}${bar('談到想談的事', d.goal)}${bar('方式適合我', d.way)}${bar('整體有幫助', d.all)}</dl>${txt('最有收穫的一件事', d.take)}${txt('下次想多談或調整', d.wish)}`
        : `<p class="sec">這段時間的改變</p><dl class="idl">${pair('方向的清楚程度', d.clar0, d.clar1)}${pair('對下一步的信心', d.conf0, d.conf1)}${bar('整體有幫助', d.all)}</dl>
          ${txt('當初帶著什麼來', d.came)}${txt('現在帶走了什麼', d.took)}${txt('已經做的行動', d.act)}${txt('最有幫助的部分', d.help)}${txt('可以更好的地方', d.improve)}
          <section class="isec"><p class="sec">教學分享與寫作</p><div class="signbox"><p class="small" style="margin:0">教學分享與寫作（去除可辨識資訊）：<b>${e(d.write || '—')}</b></p></div></section>`;
    } else if (r.t === 'intake') {
      const I = CG.INTAKE, row = ([k, label]) => d[k] !== undefined && d[k] !== '' ? `<div class="irow"><dt>${e(label.replace(/（選填）/, ''))}</dt><dd>${k === 'level' ? `<span class="lvbar"><i style="width:${d[k] * 10}%"></i></span> <b>${d[k]}</b> / 10` : e(k === 'nick' ? CG.pn(d[k]) : k === 'contact' ? CG.pc(d[k]) : d[k])}</dd></div>` : '';
      body = `<section class="isec"><p class="sec">同意書</p><div class="signbox"><p class="small" style="margin:0">✓ ${e(I.agree)}</p>
          <p class="small" style="margin:6px 0 0">錄音：${e((d.rec || '').startsWith('同意') ? '同意' : '不同意')}</p>
          <div class="signline"><span class="serif">${e(CG.pn(d.sign))}</span><span class="tiny muted">${e(d.date)}</span></div></div></section>
        <section class="isec"><p class="sec">關於您</p><dl class="idl">${I.p2.map(row).join('')}</dl></section>
        <section class="isec"><p class="sec">諮詢需求</p><dl class="idl">${I.p3.map(row).join('')}</dl></section>`;
    } else if (r.t === 'family') {
      body = `${CG.famTree(d.people, null, true)}
        <div class="stack mt">${d.people.filter(p => p.grp !== 'me' && (p.job || p.infl)).map(p => `<div class="fperson"><b>${e(p.rel)}${p.name ? ' ' + e(CG.pn(p.name)) : ''}</b>${p.job ? `<span class="small muted">　${e(p.job)}</span>` : ''}${p.infl ? `<p class="small">${e(p.infl)}</p>` : ''}</div>`).join('')}</div>
        ${d.q.map((q, i) => q ? `<section class="fsec"><p class="sec">${CG.FAM_QS[i]}</p><p>${e(q)}</p></section>` : '').join('')}`;
    } else if (r.t === 'rainbow') {
      body = `${CG.rainbow(d.lv, d.age)}
        ${d.age ? `<p class="center tiny muted">虛線是現在（${e(d.age)} 歲）</p>` : ''}
        <div class="tablewrap"><table class="gap rtable"><thead><tr><th>角色</th>${CG.RAINBOW_STAGES.map(st => `<th>${st[0]}</th>`).join('')}</tr></thead><tbody>
        ${CG.RAINBOW_ROLES.map(([k, n]) => `<tr class="${d.focus && d.focus.includes(k) ? 'focus' : ''}"><td>${n}</td>${d.lv[k].map(v => `<td>${'●'.repeat(v) || '·'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${d.focus && d.focus.length ? `<p class="sec mt">最想調整的角色</p><div class="row wrap">${d.focus.map(k => `<span class="chip">${CG.RAINBOW_ROLES.find(x => x[0] === k)[1]}</span>`).join('')}</div>` : ''}
        ${d.fnote ? `<p class="quote mt">${e(d.fnote)}</p>` : ''}`;
    } else if (r.t === 'balance') {
      const hasI = Array.isArray(d.ideal);
      body = `${CG.radar(hasI ? [{ vals: d.ideal, fill: '#F7EDCF', stroke: '#C2A878', dash: 1, op: .5 }, { vals: d.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }] : [{ vals: d.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }], CG.BALANCE)}
        <div class="legend"><span><i style="background:#4F6652"></i>現在</span>${hasI ? '<span><i style="background:#C2A878"></i>理想</span>' : ''}</div>
        <table class="gap"><thead><tr><th>面向</th><th>現在</th>${hasI ? '<th>理想</th><th>差距</th>' : ''}</tr></thead><tbody>
        ${CG.BALANCE.map((n, i) => { const g = hasI ? d.ideal[i] - d.now[i] : 0; return `<tr class="${d.focus && d.focus.includes(i) ? 'focus' : ''}"><td>${n}</td><td>${d.now[i]}</td>${hasI ? `<td>${d.ideal[i]}</td><td><b>${g > 0 ? '+' + g : g}</b></td>` : ''}</tr>`; }).join('')}
        </tbody></table>
        ${d.focus && d.focus.length ? `<p class="sec mt">最想先調整</p><div class="row wrap">${d.focus.map(i => `<span class="chip">${CG.BALANCE[i]}</span>`).join('')}</div>` : ''}
        ${d.fnote ? `<p class="quote">${e(d.fnote)}</p>` : ''}`;
    }
    return `<article class="work">
      <div class="work-hd bg-${t.color}">
        <div class="tiny muted">${e(CG.pn(r.n))}${r.at ? '・' + CG.fmtDate(r.at) : ''}${r.self ? '・諮詢師整理' : ''}</div>
        <h2 class="serif">${t.name}</h2>
      </div>
      <div class="work-bd">${body}${r.photos && r.photos.length ? `<p class="sec mt">原始照片</p><div class="photos">${r.photos.map(src => `<img src="${e(src)}" alt="${t.name}原始照片" loading="lazy">`).join('')}</div>` : ''}${r.note ? `<p class="sec mt">想說的話</p><p class="quote">${e(r.note)}</p>` : ''}</div>
      <div class="work-ft tiny muted serif">${r.by ? e(r.by) + ' ・ ' : ''}生涯探索</div>
    </article>`;
  };

  CG.FLOURISH = '<svg class="flourish" width="120" height="14" viewBox="0 0 120 14" aria-hidden="true"><path d="M2 7c18-8 30 8 48 0s30-8 48 0 14 4 20 0" fill="none" stroke="#C2A878" stroke-width="1.2" stroke-linecap="round"/><circle cx="60" cy="7" r="2.2" fill="#9C5B55"/></svg>';
})();
/* 頁內確認視窗（取代 confirm） */
window.CG.ask = (title, msg, ok) => new Promise(res => {
  const e = window.CG.esc, w = document.createElement('div');
  w.innerHTML = `<button class="scrim" aria-label="取消" style="z-index:60"></button><div class="sheet" role="alertdialog" style="z-index:61">
    <h3>${e(title)}</h3>${msg ? `<p class="muted small">${e(msg)}</p>` : ''}
    <div class="row mt"><button class="btn white grow" data-a="0">取消</button><button class="btn solid grow" data-a="1">${e(ok || '確定')}</button></div></div>`;
  document.body.appendChild(w);
  const done = v => { w.remove(); res(v); };
  w.querySelector('.scrim').onclick = () => done(false);
  w.querySelectorAll('[data-a]').forEach(b => b.onclick = () => done(b.dataset.a === '1'));
});
