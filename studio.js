/* 生涯探索 — 諮詢師個案管理（資料只存在這個瀏覽器） */
(function () {
  const CG = window.CG, e = CG.esc, $app = document.getElementById('app');
  const KEY = 'cg-counselor-v1';
  const IC = {
    back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    sync: '<svg class="ic" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8m0-4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16m0 4v-4h-4"/></svg>',
    eye: '<svg class="ic" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeoff: '<svg class="ic" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4L17 7M7 17l-1.4 1.4m12.8 0L17 17M7 7 5.6 5.6"/></svg>'
  };
  const DEF = { settings: { name: 'Ruby.K', site: 'https://rubykuan0418.github.io/career-explore/', endpoint: CG.SITE.endpoint || '', key: '' }, cases: [] };
  let D;
  try { D = JSON.parse(localStorage.getItem(KEY)) || structuredClone(DEF); } catch (x) { D = structuredClone(DEF); }
  D.settings = Object.assign({}, DEF.settings, D.settings);
  // 修正：C001（Syan）匯入時曾被誤合併到舊代號是 C001 的個案，把那幾筆移出來
  if (!D.fix1) {
    const SY = { items: ['c1hol', 'c1job', 'c1inv'], notes: ['c1n1'] };
    (D.cases || []).forEach(c => { if (c.code === 'C001') return;
      const n0 = c.items.length + (c.notes || []).length;
      c.items = c.items.filter(i => !SY.items.includes(i.id)); if (c.notes) c.notes = c.notes.filter(n => !SY.notes.includes(n.id));
      if (c.items.length + (c.notes || []).length !== n0) c.mod = Date.now(); });
    D.fix1 = 1; try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) {}
  }
  if (!D.settings.endpoint) D.settings.endpoint = DEF.settings.endpoint;
  // 本機儲存；設定了試算表與金鑰時，同時備份到雲端，讓公司和家裡的電腦看到同一份資料
  let pushTimer = null;
  const save = (local) => saveAll(local);
  function saveAll(local) {
    D.updated = Date.now();
    let cur = null; try { cur = sel; } catch (z) {}
    if (!local && cur) { const c = D.cases.find(x => x.code === cur); if (c) c.mod = D.updated; }
    try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) { toast('瀏覽器無法儲存，請先備份資料'); }
    if (!local && cloudOn()) { clearTimeout(pushTimer); pushTimer = setTimeout(pushCloud, 1500); }
  }
  const cloudOn = () => !!(D.settings.endpoint && D.settings.key && D.settings.cloud);
  let cloudState = '';
  async function pushCloud() {
    try {
      const { endpoint, key } = D.settings, data = Object.assign({}, D, { settings: Object.assign({}, D.settings, { key: undefined }) });
      await fetch(endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'save', key, data: JSON.stringify(data) }) });
      cloudState = '已同步到雲端 ' + new Date().toTimeString().slice(0, 5); paintCloud();
    } catch (x) { cloudState = '雲端同步失敗，資料仍存在這台電腦'; paintCloud(); }
  }
  // 同一個案兩邊都有：逐欄位合併，寫進本機那份（畫面上正在編輯的物件不會被換掉）
  const CF = ['nick', 'note', 'alias', 'peer', 'nextAt', 'closed', 'closedAt', 'closeSum', 'dup'];
  function mergeSame(L, R, del) {
    const lf = L.fmod || {}, rf = R.fmod || {}, Rnewer = (R.mod || R.created || 0) > (L.mod || L.created || 0);
    CF.forEach(k => { const a = lf[k] || 0, b = rf[k] || 0; if (b > a || (b === a && Rnewer && R[k] !== undefined)) L[k] = R[k]; });
    L.fmod = Object.assign({}, lf); Object.entries(rf).forEach(([k, t]) => { L.fmod[k] = Math.max(L.fmod[k] || 0, t); });
    L.prev = [...new Set([...(L.prev || []), ...(R.prev || [])])];
    R.items.forEach(ri => { if (del['i:' + ri.id]) return; const li = L.items.find(x => x.id === ri.id);
      if (!li) return L.items.push(ri);
      const rBetter = (ri.mod || 0) > (li.mod || 0) || (!li.result && ri.result) || (li.result && ri.result && ri.result.at > li.result.at);
      const seen = li.seen || ri.seen; if (rBetter) { if (!ri.result) delete li.result; Object.assign(li, ri); } li.seen = seen; });
    (R.notes || []).forEach(rn => { if (del['n:' + rn.id]) return; L.notes = L.notes || []; const ln = L.notes.find(x => x.id === rn.id);
      if (!ln) return L.notes.push(rn);
      if ((rn.mod || 0) > (ln.mod || 0)) { Object.keys(ln).forEach(k => { if (!(k in rn)) delete ln[k]; }); Object.assign(ln, rn); } });
    L.mod = Math.max(L.mod || 0, R.mod || 0);
    return L;
  }
  async function pullCloud(force) {
    if (!cloudOn()) return;
    try {
      const { endpoint, key } = D.settings;
      const j = await (await fetch(endpoint + (endpoint.includes('?') ? '&' : '?') + 'action=load&key=' + encodeURIComponent(key))).json();
      if (j.error) throw new Error(j.error);
      const remote = j.data ? JSON.parse(j.data) : { cases: [] };
      const snap = a => JSON.stringify(a.slice().sort((x, y) => x.code.localeCompare(y.code))), before = snap(D.cases), remoteStr = snap(remote.cases || []);
      // 合併兩邊：不同個案都保留；同一個案取較新修改的版本；刪掉的個案不會被另一台裝置救回來
      const del = Object.assign({}, remote.deleted || {});
      Object.entries(D.deleted || {}).forEach(([k, t]) => { del[k] = Math.max(del[k] || 0, t); });
      const m = new Map(), ts = c => c.mod || c.created || 0;
      const used = k => m.has(k) || del[k] || [...m.values(), ...D.cases, ...(remote.cases || [])].some(x => x.code === k || (x.prev || []).includes(k));
      const free = () => { let n = Math.max(0, ...[...m.keys()].map(k => +((k.match(/^C(\d+)$/) || [])[1] || 0))) + 1; while (used('C' + String(n).padStart(3, '0'))) n++; return 'C' + String(n).padStart(3, '0'); };
      const put = (c, isLocal) => { const t = del[c.code]; if (t && ts(c) <= t) return; const o = m.get(c.code);
        if (o && o.created && c.created && o.created !== c.created) { c.dup = c.code; c.code = free(); m.set(c.code, c); return; } // 兩台裝置各自建了同代號的個案：改號並標記，是同一人的話可以合併
        if (!o) return m.set(c.code, c);
        m.set(c.code, isLocal ? mergeSame(c, o, del) : mergeSame(o, c, del)); };
      (remote.cases || []).forEach(c => put(c, false)); D.cases.forEach(c => put(c, true));
      m.forEach(c => { c.items = c.items.filter(i => !del['i:' + i.id]); if (c.notes) c.notes = c.notes.filter(n => !del['n:' + n.id]); });
      const merged = [...m.values()], after = snap(merged);
      const localChanged = after !== before, remoteChanged = !j.data || after !== remoteStr || JSON.stringify(del) !== JSON.stringify(remote.deleted || {});
      D.cases = merged; D.deleted = del;
      if (localChanged) { if (sel && !findCase(sel)) sel = null; try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) {} if (!document.getElementById('sh') && !document.activeElement.matches('input, textarea')) render(); toast('已和其他裝置的資料合併'); }
      if (remoteChanged) await pushCloud();
      cloudState = '已和雲端同步 ' + new Date().toTimeString().slice(0, 5); paintCloud();
    } catch (x) { cloudState = '連不上雲端，先用這台電腦的資料'; paintCloud(); }
  }
  const paintCloud = () => { const el = document.getElementById('cloudst'); if (el) el.textContent = cloudState; };

  /* 畫面狀態：sel=選中的個案代號，item=正在看的結果 */
  let sel = null, item = null, rep = false, noteId = null;
  CG.maskPII = true;
  const mq = window.matchMedia('(min-width: 900px)');
  const wide = () => mq.matches;
  mq.addEventListener('change', render);

  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const on = (sel_, fn) => document.querySelectorAll(sel_).forEach(el => el.addEventListener('click', ev => fn(el, ev)));
  const findCase = code => D.cases.find(c => c.code === code) || D.cases.find(c => (c.prev || []).includes(code));
  const sheet = html => {
    close(); const s = document.createElement('div'); s.id = 'sh';
    s.innerHTML = `<button class="scrim" aria-label="關閉"></button><div class="sheet" role="dialog">${html}</div>`;
    document.body.appendChild(s); s.querySelector('.scrim').onclick = close; return s;
  };
  const close = () => { const s = document.getElementById('sh'); if (s) s.remove(); };
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('已複製'); } catch (x) { toast('無法自動複製，請手動選取'); } };
  const siteBase = () => { let s = D.settings.site.trim(); if (!s.endsWith('/') && !s.endsWith('.html')) s += '/'; return s; };
  // 五年後的自己：把這位個案做過的價值、職能、職業結果一起帶進連結，個案端開頭可以回顧
  const caseCtx = c => {
    const last = t => c.items.filter(i => i.t === t && i.result).sort((a, b) => b.result.at - a.result.at)[0], ctx = {};
    const v = last('values'), i = last('inventory'), j = last('jobs');
    if (v) { ctx.values = v.result.d.sel.map(id => CG.VALUES[id].name); if (v.result.d.unmet) ctx.unmet = v.result.d.unmet.map(id => CG.VALUES[id].name); }
    if (i) ctx.strengths = i.result.d.str.map(id => CG.INV_BY[id].title);
    if (j && j.result.d.disliked) ctx.dislikes = j.result.d.disliked.map(id => CG.JOB[id].name);
    return Object.keys(ctx).length ? ctx : undefined;
  };
  // 連結只帶必要資料：預設的話、署名、收件網址都由網站本身補上，網址才會短
  const caseLink = (c, it, self) => {
    const st = D.settings, T = CG.TOOLS[it.t], o = { id: it.id, cn: c.code, t: it.t };
    if (it.s) o.s = it.s;
    if (it.m && it.m.trim() !== (T.msg || '').trim()) o.m = it.m;
    if (st.name && st.name !== CG.SITE.name) o.by = st.name;
    if (st.endpoint && st.endpoint !== CG.SITE.endpoint) o.e = st.endpoint;
    if (it.t === 'future') o.ctx = caseCtx(c);
    if (self) o.self = 1;
    // 只有基本資料時用更短的寫法：#k=工具.代號.編號.第幾次.稱呼
    if (Object.keys(o).every(k => ['id', 'cn', 't', 'n', 's'].includes(k)))
      return siteBase() + '#k=' + [o.t, o.cn, o.id, o.s || '', o.n || ''].map(x => encodeURIComponent(x).replace(/\./g, '%2E')).join('.');
    return siteBase() + '#c=' + CG.encode(o);
  };
  const last = c => Math.max(c.created || 0, ...c.items.map(i => (i.result && i.result.at) || i.at || 0));
  const newOnes = c => c.items.filter(i => i.result && !i.seen).length;
  const go = (code, it = null, r = false, nt = null) => { if (nt !== noteId) noteTab = null; sel = code; item = it; rep = r; noteId = nt; render(); window.scrollTo(0, 0); };

  /* ---------- 版面 ---------- */
  function render() {
    if (sel && !findCase(sel)) { sel = null; item = null; }
    const c = sel && findCase(sel);
    if (c && item && !item.seen) { item.seen = true; save(true); if (cloudOn()) { clearTimeout(pushTimer); pushTimer = setTimeout(pushCloud, 1500); } } // 看過就同步到其他裝置，但不算修改個案
    let main, bottom = '';
    if (wide()) {
      const right = !c ? `<div class="pane-empty"><p class="serif" style="font-size:24px">選一位個案</p><p class="muted small">或按「新增個案」開始。</p></div>`
        : rep ? reportHTML(c) : curNote(c) ? noteHTML(c, curNote(c)) : item ? resultHTML(c, item) : detailHTML(c);
      main = `<div class="panes"><aside class="pane-l">${listHTML()}</aside><section class="pane-r">${right}</section></div>`;
    } else if (c && rep) main = reportHTML(c);
    else if (c && curNote(c)) main = noteHTML(c, curNote(c));
    else if (c && item) main = resultHTML(c, item);
    else if (c) { main = detailHTML(c); bottom = `<button class="btn solid block" data-assign>${IC.plus}指派工具</button>`; }
    else { main = listHTML(); bottom = `<button class="btn solid block" data-add>${IC.plus}新增個案</button>`; }
    $app.innerHTML = `<main class="screen ${wide() ? 'wide' : ''}">${main}</main>${c && curNote(c) ? `<div class="print-only">${noteDocHTML(c, curNote(c))}</div>` : ''}${bottom ? `<div class="bottom"><div class="bottom-in">${bottom}</div></div>` : ''}`;
    bind();
  }

  // 下次晤談：當天的晤談到結束後 3 小時都還算「即將到來」
  const nextT = c => { if (!c.nextAt || c.closed) return 0; const t = new Date(c.nextAt).getTime(); return t && t > Date.now() - 3 * 3600e3 ? t : 0; };
  const WD = '日一二三四五六';
  const nextTxt = c => { const t = nextT(c); if (!t) return ''; const d = new Date(t), td = new Date(); td.setHours(0, 0, 0, 0);
    const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - td) / 864e5);
    const day = days === 0 ? '今天' : days === 1 ? '明天' : `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）`;
    return `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function listHTML() {
    // 排序：有排下次晤談的照時間先後 → 其他進行中的個案照最近活動 → 已結案
    const rank = c => c.closed ? 2 : nextT(c) ? 0 : 1;
    const cs = D.cases.slice().sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? nextT(a) - nextT(b) : last(b) - last(a)));
    return `<div class="row"><div class="grow"><p class="sec" style="margin:0">CAREER EXPLORATION ・ 諮詢師</p>
        <h1 class="serif" style="font-size:32px">我的個案</h1></div>
        <button class="back" data-pii aria-label="${CG.maskPII ? '顯示個資' : '隱藏個資'}" title="${CG.maskPII ? '顯示個資' : '隱藏個資'}" style="margin:0 2px 0 0">${CG.maskPII ? IC.eyeoff : IC.eye}</button>
        <button class="back" data-set aria-label="設定" style="margin:0">${IC.gear}</button></div>${CG.FLOURISH}
      <div class="row wrap" style="margin-top:12px">
        ${wide() ? `<button class="btn solid" data-add>${IC.plus}新增個案</button>` : ''}
        <button class="btn white" data-imp>貼上結果連結</button>
        ${D.settings.endpoint && D.settings.key ? `<button class="btn white" data-sync>${IC.sync}同步</button>` : ''}</div>
      <div class="mt">${cs.length ? cs.map(c => {
        const done = c.items.filter(i => i.result).length, wait = c.items.length - done;
        return `<button class="listrow ${c.code === sel ? 'cur' : ''}" data-c="${e(c.code)}"><span class="caseav serif">${e(c.code.length > 2 ? c.code.slice(-2) : c.code)}</span>
          <span class="grow"><b>${e(c.code)}</b> <span class="muted">${e(c.nick || c.alias || '')}</span><br>
          ${nextT(c) ? `<span class="tiny nextat">下次 ${nextTxt(c)}</span>` : `<span class="tiny muted">${c.items.length ? `完成 ${done}${wait ? `・等待 ${wait}` : ''}` : '尚未指派'}</span>`}</span>
          ${newOnes(c) ? '<span class="chip bg-sage">新結果</span>' : c.closed ? '<span class="chip white">已結案</span>' : ''}${IC.next}</button>`; }).join('')
        : `<div class="card center" style="padding:30px">還沒有個案</div>`}</div>
      <p class="center mt"><button class="linkbtn" data-bk>備份與還原</button></p>
      ${cloudOn() ? `<p class="center tiny muted" id="cloudst">${e(cloudState)}</p>` : ''}`;
  }

  function detailHTML(c) {
    const items = c.items.slice().sort((a, b) => b.at - a.at);
    return `${wide() ? '' : `<button class="back" data-home>${IC.back}我的個案</button>`}
      <div class="row"><div class="grow"><h1 class="serif" style="font-size:32px">${e(c.code)} <span class="muted" style="font-size:22px">${e(CG.pn(c.nick))}</span></h1></div>
        <button class="linkbtn" data-edit>編輯</button>${wide() ? `<button class="btn solid" data-assign>${IC.plus}指派工具</button>` : ''}</div>
      ${nextT(c) ? `<button class="chip bg-butter" data-edit style="display:inline-flex;margin-top:6px;border:0;cursor:pointer">下次晤談 ${nextTxt(c)}</button>` : c.closed ? '' : `<button class="linkbtn" data-edit style="margin-top:6px">${IC.plus}排下次晤談</button>`}
      ${c.dup && findCase(c.dup) && findCase(c.dup) !== c ? `<div class="dupnote small">同步時發現另一台裝置也有 ${e(c.dup)}，這筆改成 ${e(c.code)}。<span class="row" style="gap:8px;margin-top:6px"><button class="btn solid" data-mergedup>是同一人，合併到 ${e(c.dup)}</button><button class="btn white" data-keepdup>不同人，保留</button></span></div>` : ''}
      ${c.closed ? `<p class="chip bg-sage" style="display:inline-flex;margin-top:6px">已結案${c.closedAt ? '・' + e(c.closedAt.replace(/-/g, '/')) : ''}</p>` : ''}
      ${c.note ? `<p class="quote" style="margin-top:10px">${e(c.note)}</p>` : ''}
      ${c.closed && c.closeSum ? `<p class="sec mt">結案摘要</p><p class="quote pre">${e(c.closeSum)}</p>` : ''}
      ${profileHTML(c)}
      <div class="row wrap mt"><button class="btn white" data-report>個案報告</button><button class="btn white" data-addnote>${IC.plus}新的晤談</button><button class="btn white" data-ext>${IC.plus}外部測驗結果</button></div>
      ${(c.notes || []).length ? `<p class="sec mt">晤談紀錄</p><div class="stack">${c.notes.slice().sort((a, b) => b.date.localeCompare(a.date)).map(n => `
        <button class="listrow notebtn" data-note="${e(n.id)}"><span class="grow"><b>${n.s ? '第 ' + e(n.s) + ' 次・' : ''}${e(n.date.replace(/-/g, '/'))}</b>${n.topic ? `<span class="muted">・${e(n.topic)}</span>` : ''}<br><span class="tiny muted">${e((nv(n).proc || n.jot || n.plan || (n.live || []).map(x => x.x).join(' ') || '').replace(/\s+/g, ' ').slice(0, 60))}</span></span>${n.ok ? '' : '<span class="chip bg-butter">草稿</span>'}${IC.next}</button>`).join('')}</div>` : ''}
      <p class="sec mt">指派紀錄</p>
      ${items.length ? `<div class="itemgrid">${items.map(it => { const T = CG.TOOLS[it.t]; return `
        <button class="listrow" data-i="${e(it.id)}"><i class="dot bg-${T.color}"></i>
          <span class="grow"><b>${T.name}</b>${it.s ? `<span class="tiny muted">・第 ${e(it.s)} 次</span>` : ''}<br>
          <span class="tiny muted">${it.result ? '完成 ' + CG.fmtDate(it.result.at) : '指派 ' + CG.fmtDate(it.at)}</span></span>
          <span class="chip ${it.result ? (it.seen ? 'bg-sage' : 'bg-butter') : 'white'}">${it.result ? (it.seen ? '已完成' : '新結果') : '等待中'}</span></button>`; }).join('')}</div>`
        : '<div class="card center" style="padding:26px">還沒有指派工具</div>'}`;
  }

  // 同意書資料摘要，放在個案頁上方
  const intakeOf = c => c.items.filter(i => i.t === 'intake' && i.result).sort((a, b) => b.result.at - a.result.at)[0];
  function profileHTML(c) {
    const it = intakeOf(c); if (!it) return '';
    const d = it.result.d, f = (l, v) => v ? `<div><span class="tiny muted">${l}</span><b>${e(v)}</b></div>` : '';
    return `<div class="profile">${f('聯絡', CG.pc(d.contact))}${f('年齡', d.age)}${f('工作狀態', d.status)}${f('職務', d.job)}${f('困擾程度', d.level ? d.level + ' / 10' : '')}${f('晤談形式', d.mode)}
      ${d.issue ? `<div class="full"><span class="tiny muted">主要議題</span><p>${e(d.issue)}</p></div>` : ''}${d.hope ? `<div class="full"><span class="tiny muted">期待</span><p>${e(d.hope)}</p></div>` : ''}</div>`;
  }
  // 完整個案報告：基本資料、晤談紀錄、所有工具結果（依時間）
  function reportHTML(c) {
    const res = c.items.filter(i => i.result).sort((a, b) => a.result.at - b.result.at), notes = (c.notes || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const span = res.length ? `${CG.fmtDate(res[0].result.at)} – ${CG.fmtDate(res[res.length - 1].result.at)}` : '';
    const times = {}; res.forEach(i => { times[i.t] = (times[i.t] || 0) + 1; i._n = times[i.t]; });
    return `<div class="noprint"><button class="back" data-detail>${IC.back}${e(c.code)} ${e(CG.pn(c.nick))}</button>
      <div class="row wrap" style="margin:6px 0 18px"><button class="btn solid" data-pr>列印 / 存成 PDF</button><button class="btn white" data-casefile>下載個案檔</button></div></div>
      <article class="report">
        <header class="rp-hd"><p class="sec" style="margin:0">個案報告</p><h1 class="serif">${e(c.code)} ${e(CG.pn(c.nick))}</h1>
          <p class="small muted" style="margin:4px 0 0">${span ? '期間 ' + span + '・' : ''}${res.length} 份工具結果・${notes.length} 筆晤談紀錄・諮詢師 ${e(D.settings.name)}</p></header>
        ${c.note ? `<section class="rp-sec"><h2 class="serif">備註</h2><p class="pre">${e(c.note)}</p></section>` : ''}
        ${c.closed && c.closeSum ? `<section class="rp-sec"><h2 class="serif">結案摘要</h2><p class="pre">${e(c.closeSum)}</p></section>` : ''}
        ${notes.length ? `<section class="rp-sec"><h2 class="serif">晤談紀錄</h2>${notes.map(n => { const v = nv(n); return NSEC.some(([k]) => v[k] || v[k + 'R']) || v.topic ? noteDocHTML(c, n) : `<div class="rp-note"><b>第 ${e(n.s)} 次・${e(n.date.replace(/-/g, '/'))}・現場筆記</b>${n.plan ? `<p class="small pre" style="margin:6px 0 0"><b>今天的安排</b>\n${e(n.plan)}</p>` : ''}${n.jot ? `<p class="small pre" style="margin:6px 0 0">${e(n.jot)}</p>` : ''}${(n.live || []).map(x => `<p class="small" style="margin:4px 0 0">${e(x.x)}</p>`).join('')}</div>`; }).join('')}</section>` : ''}
        ${res.map(i => `<section class="rp-sec rp-res"><p class="tiny muted" style="margin:0 0 6px">${CG.TOOLS[i.t].name}${times[i.t] > 1 ? `・第 ${i._n} 次` : ''}${i.s ? `・第 ${e(i.s)} 次諮詢` : ''}</p>
          <div class="shot"><div class="frame">${CG.renderResult(i.result)}</div></div>
          <p class="noprint" style="margin:6px 0 0;text-align:right"><button class="linkbtn" data-jpg="${e(c.code)}-${e(CG.TOOLS[i.t].name)}-${CG.fmtDate(i.result.at).replace(/\//g, '')}">下載圖片</button></p>
          ${i.t === 'family' ? `<p class="sec mt">正式家系圖</p>${CG.genogram(i.result.d.people)}` : ''}</section>`).join('')}
        ${CG.creditFor(res.map(i => i.t)) ? `<p class="credit">${e(CG.creditFor(res.map(i => i.t)))}</p>` : ''}
      </article>`;
  }

  function resultHTML(c, it) {
    const r = it.result;
    return `<button class="back" data-detail>${IC.back}${e(c.code)} ${e(CG.pn(c.nick))}</button>
      <div class="resplit wide1"><div><div class="shot"><div class="frame">${CG.renderResult(r)}</div>${CG.CREDIT[r.t] ? `<p class="credit">${e(CG.CREDIT[r.t])}</p>` : ''}</div>
        ${r.t === 'family' ? `<section class="mt"><div class="row"><p class="sec grow" style="margin:0">正式家系圖（給督導）</p><button class="btn white noprint" data-geno>下載圖片</button></div><div id="geno" style="margin-top:10px">${CG.genogram(r.d.people)}</div></section>` : ''}</div>
      <div>${r.ok ? `<p class="tiny muted" style="margin:0 0 12px">✓ 個案於 ${CG.fmtDate(r.ok)} 同意進行</p>` : ''}<p class="sec">文字摘要</p><p class="quote small">${e(CG.summary(r.t, r.d))}</p>
      ${r.note ? `<p class="sec mt">個案的話</p><p class="quote small">${e(r.note)}</p>` : ''}
      <div class="row wrap mt noprint"><button class="btn white" data-cs>複製摘要</button><button class="btn white" data-jpg="${e(c.code)}-${e(CG.TOOLS[r.t].name)}-${CG.fmtDate(r.at).replace(/\//g, '')}">下載圖片</button><button class="btn white" data-pr>列印 / PDF</button></div>
      <p class="mt noprint"><button class="linkbtn" data-delr style="color:var(--accent)">刪除這筆結果</button></p></div></div>`;
  }

  function bind() {
    const c = sel && findCase(sel);
    on('[data-c]', el => go(el.dataset.c));
    on('[data-add]', () => editCase());
    on('[data-imp]', importSheet);
    on('[data-set]', settings);
    on('[data-pii]', () => { CG.maskPII = !CG.maskPII; render(); });
    on('[data-bk]', backup);
    on('[data-sync]', sync);
    on('[data-home]', () => go(null));
    on('[data-detail]', () => go(sel));
    if (!c) return;
    on('[data-edit]', () => editCase(c));
    on('[data-mergedup]', () => askMerge(c, findCase(c.dup)));
    on('[data-keepdup]', () => { delete c.dup; save(); render(); });
    on('[data-assign]', () => assign(c));
    on('[data-i]', el => { const it = c.items.find(i => i.id === el.dataset.i); it.result ? go(c.code, it) : linkSheet(c, it); });
    on('[data-report]', () => go(c.code, null, true));
    on('[data-addnote]', () => { const n = { id: CG.rid(), date: new Date().toISOString().slice(0, 10), s: String((c.notes || []).length + 1) }; c.notes = c.notes || []; c.notes.push(n); save(); go(c.code, null, false, n.id); });
    on('[data-ext]', () => extSheet(c));
    on('[data-note]', el => go(c.code, null, false, el.dataset.note));
    if (curNote(c)) bindNote(c, curNote(c));
    on('[data-jpg]', el => shotJpg(el, el.dataset.jpg));
    on('[data-casefile]', () => download(`個案檔-${c.code}-${stamp()}.json`, { type: 'cg-case', v: 1, exported: Date.now(), counselor: D.settings.name, case: c }));
    if (rep) on('[data-pr]', () => window.print());
    if (item) {
      const r = item.result;
      on('[data-cs]', () => { const m = CG.maskPII; CG.maskPII = true; const t = `${c.code} ${CG.TOOLS[r.t].name}（${CG.fmtDate(r.at)}）\n${CG.summary(r.t, r.d)}${r.note ? '\n個案的話：' + r.note : ''}`; CG.maskPII = m; copy(t); });
      on('[data-pr]', () => window.print());
      on('[data-geno]', () => svgToPng(document.querySelector('#geno svg'), `家系圖-${c.code}-${stamp()}.png`));
      on('[data-delr]', async () => { if (await CG.ask('刪除這筆結果？', '', '刪除')) { delete item.result; item.seen = false; item.mod = Date.now(); save(); go(c.code); } });
    }
  }

  /* ---------- 個案 ---------- */
  // 自動編號：C001、C002…（跳過已用過的）
  // 接著目前最大的號碼往下編（例如已有 C012，下一個就是 C013）
  const nextCode = () => { const max = Math.max(0, ...D.cases.map(c => +((c.code.match(/^C(\d+)$/) || [])[1] || 0))); let n = max + 1; while (findCase('C' + String(n).padStart(3, '0'))) n++; return 'C' + String(n).padStart(3, '0'); };
  // 把 src 合併進 dst：指派、結果、晤談記錄搬過去，src 移除，舊代號留著對應
  function mergeCase(src, dst) {
    src.items.forEach(i => { if (!dst.items.some(x => x.id === i.id)) { if (i.result) i.result.cn = dst.code; dst.items.push(i); } });
    (src.notes || []).forEach(n => { dst.notes = dst.notes || []; if (!dst.notes.some(x => x.id === n.id)) dst.notes.push(n); });
    ['nick', 'alias', 'nextAt', 'closeSum', 'closedAt'].forEach(f => { if (!dst[f] && src[f]) dst[f] = src[f]; });
    if (src.note && src.note !== dst.note) dst.note = [dst.note, src.note].filter(Boolean).join('\n');
    dst.prev = [...new Set([...(dst.prev || []), src.code, ...(src.prev || [])])].filter(k => k !== dst.code);
    delete dst.dup; dst.mod = Date.now();
    D.cases = D.cases.filter(x => x !== src); D.deleted = Object.assign(D.deleted || {}, { [src.code]: Date.now() });
    sel = dst.code; save(); close(); go(dst.code); toast(`已把 ${src.code} 合併到 ${dst.code}`);
  }
  async function askMerge(src, dst) {
    if (!dst || dst === src) return;
    if (await CG.ask(`把 ${src.code} 合併到 ${dst.code}？`, `${src.code} 的指派、結果和晤談記錄會移到 ${dst.code}，${src.code} 這個代號會移除；個案手上的舊連結仍然有效。`, '合併')) mergeCase(src, dst);
  }
  const ALIASES = ['烏龍', '包種', '東方美人', '鐵觀音', '碧螺春', '龍井', '普洱', '紅玉', '蜜香', '金萱', '四季春', '翠玉', '凍頂', '白毫', '梨山', '杉林溪', '白牡丹', '大紅袍', '正山小種', '伯爵', '大吉嶺', '阿薩姆', '錫蘭', '祁門', '玄米', '抹茶', '焙茶', '煎茶', '玉露', '茉莉', '桂花', '洋甘菊', '薄荷', '玫瑰', '蕎麥', '柚香',
    '拿鐵', '摩卡', '卡布', '美式', '馥列白', '瑪奇朵', '可塔朵', '濃縮', '冷萃', '手沖', '藝伎', '耶加雪菲', '西達摩', '曼特寧', '藍山', '肯亞', '瓜地馬拉', '哥倫比亞', '黃金曼巴', '日曬', '水洗', '蜜處理', '拉花', '奶泡']
  function editCase(c) {
    const s = sheet(`<h3>${c ? '編輯個案' : '新增個案'}</h3>
      <label class="lab" for="cd">個案代號</label><input class="field" id="cd" value="${e(c ? c.code : nextCode())}">
      <p class="tiny muted" style="margin:4px 0 0">${c ? '改代號後，個案手上的舊連結仍然有效。' : '已自動編號，也可以自己改。'}</p>
      <label class="lab mt" for="nk">個案看到的稱呼</label><input class="field" id="nk" value="${e(c ? c.nick : '')}" placeholder="例如 小安">
      <label class="lab mt" for="al">化名（記錄表用）</label><input class="field" id="al" value="${e(c && c.alias || '')}" placeholder="例如 烏龍">
      <div class="row wrap" id="alsug" style="gap:6px;margin-top:8px"></div>
      <label class="lab mt" for="nx">下次晤談</label><input class="field" type="datetime-local" id="nx" value="${e(c && c.nextAt || '')}">
      <label class="checkrow mt"><input type="checkbox" id="pe" ${c && c.peer ? 'checked' : ''}> 同儕晤談練習</label>
      <label class="lab mt" for="nt">備註（只有你看得到）</label><textarea class="field" id="nt">${e(c ? c.note : '')}</textarea>
      ${c ? `<label class="checkrow mt"><input type="checkbox" id="cl" ${c.closed ? 'checked' : ''}> 已結案</label>
      <div id="clbox" ${c.closed ? '' : 'hidden'}><label class="lab mt" for="cla">結案日期</label><input class="field" type="date" id="cla" value="${e(c.closedAt || new Date().toISOString().slice(0, 10))}">
      <label class="lab mt" for="cls">結案摘要</label><textarea class="field" id="cls" style="min-height:110px">${e(c.closeSum || '')}</textarea></div>` : ''}
      <button class="btn solid block mt" id="ok">儲存</button>
      ${c && D.cases.length > 1 ? `<details class="mt"><summary class="small">合併到另一個個案</summary>
        <div class="row mt"><select class="field grow" id="mg">${D.cases.filter(x => x !== c).sort((a, b) => a.code.localeCompare(b.code)).map(x => `<option value="${e(x.code)}" ${x.code === c.dup ? 'selected' : ''}>${e(x.code)}　${e(x.nick || x.alias || '')}</option>`).join('')}</select><button class="btn white" id="mgo">合併</button></div></details>` : ''}
      ${c ? '<p class="center"><button class="linkbtn" id="del" style="color:var(--accent)">刪除這個個案</button></p>' : ''}`);
    const sug = () => { const used = new Set(D.cases.map(x => x.alias).filter(Boolean)), pool = ALIASES.filter(a => !used.has(a)).sort(() => Math.random() - .5).slice(0, 5);
      s.querySelector('#alsug').innerHTML = pool.map(a => `<button class="chip" data-al="${a}">${a}</button>`).join('') + `<button class="linkbtn" data-alre>換一批</button>`;
      s.querySelectorAll('[data-al]').forEach(b => b.onclick = () => { s.querySelector('#al').value = b.dataset.al; });
      s.querySelector('[data-alre]').onclick = sug; };
    sug();
    const mgo = s.querySelector('#mgo'); if (mgo) mgo.onclick = () => askMerge(c, D.cases.find(x => x.code === s.querySelector('#mg').value));
    const clc = s.querySelector('#cl'); if (clc) clc.onchange = () => { s.querySelector('#clbox').hidden = !clc.checked; };
    s.querySelector('#ok').onclick = () => {
      const code = s.querySelector('#cd').value.trim(), nick = s.querySelector('#nk').value.trim(), note = s.querySelector('#nt').value.trim();
      const extra = { alias: s.querySelector('#al').value.trim(), peer: s.querySelector('#pe').checked, nextAt: s.querySelector('#nx').value };
      if (clc) Object.assign(extra, { closed: clc.checked, closedAt: clc.checked ? s.querySelector('#cla').value : '', closeSum: s.querySelector('#cls').value.trim() });
      if (!c) {
        if (!code) return toast('請填個案代號');
        if (findCase(code)) return toast('這個代號已經有了');
        D.cases.push(Object.assign({ code, nick, note, created: Date.now(), items: [] }, extra));
      } else {
        if (code && code !== c.code) {
          if (D.cases.some(x => x !== c && x.code === code)) return toast('這個代號已經有了');
          // 改代號：舊代號留著對應，個案用舊連結傳回的結果仍會歸到這裡
          c.prev = [...new Set([...(c.prev || []), c.code])]; D.deleted = Object.assign(D.deleted || {}, { [c.code]: Date.now() });
          c.items.forEach(i => { if (i.result) i.result.cn = code; }); c.code = code;
        }
        const live = D.cases.find(x => x.code === c.code) || c; // 編輯途中若同步換過資料，寫到目前那份
        const nv = Object.assign({ nick, note }, extra), now = Date.now();
        Object.keys(nv).forEach(k => { if ((live[k] ?? '') !== (nv[k] ?? '')) { live.fmod = live.fmod || {}; live.fmod[k] = now; } });
        Object.assign(live, nv); c = live;
      }
      save(); close(); go(c ? c.code : code);
    };
    const del = s.querySelector('#del');
    if (del) del.onclick = async () => {
      if (await CG.ask(`刪除個案 ${c.code}？`, '所有指派、結果和晤談紀錄都會一起刪除，無法復原。建議先到「個案報告」下載個案檔和 PDF 存檔。', '刪除')) { D.cases = D.cases.filter(x => x !== c); D.deleted = Object.assign(D.deleted || {}, { [c.code]: Date.now() }); save(); close(); go(null); }
    };
  }

  function assign(c) {
    let t = 'holland';
    const nextS = Math.max(0, ...c.items.map(i => +i.s || 0)) || '';
    const s = sheet(`<h3>指派工具給 ${e(c.code)}</h3>
      <div class="grid g2">${Object.entries(CG.TOOLS).filter(([, T]) => !T.counselorOnly).map(([k, T]) => `<button class="tile bg-${T.color} ${k === t ? 'on' : ''}" data-t="${k}"><b>${T.name}</b><span>${T.sub}</span></button>`).join('')}</div>
      <label class="lab mt" for="ss">第幾次諮詢</label><input class="field" id="ss" inputmode="numeric" value="${nextS}">
      <label class="lab mt" for="mm">給個案的話</label><textarea class="field" id="mm">${e(CG.TOOLS[t].msg)}</textarea>
      <button class="btn solid block mt" id="ok">產生連結</button>`);
    s.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const mm = s.querySelector('#mm'); if (mm.value === CG.TOOLS[t].msg) mm.value = CG.TOOLS[b.dataset.t].msg;
      t = b.dataset.t; s.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b));
    });
    s.querySelector('#ok').onclick = () => {
      const it = { id: CG.rid(), t, s: s.querySelector('#ss').value.trim(), m: s.querySelector('#mm').value.trim(), at: Date.now() };
      c.items.push(it); save(); go(c.code); linkSheet(c, it);
    };
  }

  function linkSheet(c, it) {
    const link = caseLink(c, it), T = CG.TOOLS[it.t];
    const msg = T.form ? `你好！想請你花 ${T.min} 分鐘填一下「${T.name}」，謝謝你：\n${link}` : `你好！這是這次諮詢要做的「${T.name}」，大約 ${T.min} 分鐘：\n${link}`;
    const s = sheet(`<h3>${T.name}的連結</h3>
      <p class="tiny muted linkbox">${e(link)}</p>
      <div class="stack mt"><a class="btn solid block" href="https://line.me/R/share?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">用 LINE 傳給個案</a>
        <button class="btn white block" id="cm">複製訊息</button><button class="btn white block" id="cl">只複製連結</button>
        <button class="btn white block" id="self">${it.t === 'family' ? '由我打開，和個案一起畫' : '我自己填（現場牌卡或訪談整理）'}</button>
        <a class="btn white block" href="${e(link)}" target="_blank" rel="noopener">預覽個案畫面</a></div>
      ${!D.settings.endpoint ? '<p class="tiny muted mt">尚未設定 Google 試算表，個案只能用 LINE 把結果連結傳回給你。</p>' : ''}
      <p class="center"><button class="linkbtn" id="del" style="color:var(--accent)">刪除這筆指派</button></p>`);
    s.querySelector('#cm').onclick = () => copy(msg);
    s.querySelector('#cl').onclick = () => copy(link);
    s.querySelector('#self').onclick = () => { const w = window.open(caseLink(c, it, true), '_blank'); if (!w) toast('瀏覽器擋住了新分頁，請允許彈出視窗'); close(); };
    s.querySelector('#del').onclick = async () => { if (await CG.ask('刪除這筆指派？', '', '刪除')) { c.items = c.items.filter(x => x !== it); D.deleted = Object.assign(D.deleted || {}, { ['i:' + it.id]: Date.now() }); save(); close(); go(c.code); } };
  }

  /* ---------- 外部測驗（例如 PAC 平台的 CII）結果紀錄 ---------- */
  function extSheet(c) {
    const s = sheet(`<h3>外部測驗結果</h3>
      <label class="lab" for="xn">量表名稱</label><input class="field" id="xn" value="CII 成人版生涯興趣量表">
      <label class="lab mt" for="xd">施測日期</label><input class="field" type="date" id="xd" value="${new Date().toISOString().slice(0, 10)}" style="max-width:220px">
      <p class="lab mt">六型分數（照報告填，可不填）</p>
      <div class="xgrid">${CG.RIASEC_ORDER.map(k => `<label><span>${k} ${CG.RIASEC[k].name}</span><input class="field" inputmode="decimal" data-sc="${k}"></label>`).join('')}</div>
      <label class="lab mt" for="xc">興趣代碼</label><input class="field" id="xc" placeholder="例如 SAE（不填會依分數自動算）" style="max-width:260px">
      <label class="lab mt" for="xo">報告重點或觀察</label><textarea class="field" id="xo" style="min-height:110px"></textarea>
      <button class="btn solid block mt" id="ok">存進個案紀錄</button>`);
    s.querySelector('#ok').onclick = () => {
      const sc = {}; s.querySelectorAll('[data-sc]').forEach(i => { const v = parseFloat(i.value); if (!isNaN(v)) sc[i.dataset.sc] = v; });
      let code = s.querySelector('#xc').value.trim().toUpperCase();
      if (!code && Object.keys(sc).length) code = Object.keys(sc).sort((a, b) => sc[b] - sc[a]).slice(0, 3).join('');
      const id = CG.rid(), at = new Date(s.querySelector('#xd').value || Date.now()).getTime() || Date.now();
      const r = { v: 1, id, cn: c.code, n: c.nick, by: D.settings.name, t: 'cii', at, self: 1, d: { name: s.querySelector('#xn').value.trim() || '外部測驗', date: s.querySelector('#xd').value, scores: sc, code, note: s.querySelector('#xo').value.trim() } };
      c.items.push({ id, t: 'cii', s: '', m: '', at, result: r, seen: true }); save(); close(); go(c.code);
    };
  }

  /* ---------- 晤談紀錄 ---------- */
  /* ---------- 晤談記錄表（依 CDA 範本） ---------- */
  const NSEC = [
    ['proc', '個案主述與諮詢歷程', '個案主訴、個案自述、諮詢師觀察、諮詢歷程', '對個案的發現、我的觀察'],
    ['assess', '個案主要問題（評估與診斷）', '1. 問題…　依據：…', '我的初步假設與概念化'],
    ['interv', '介入（輔導策略、輔導依據）', '使用的技術與工具、目的；輔導依據（理論）', '我的反思：做得好的、可以調整的'],
    ['next', '下一次會談目標', '', '']
  ];
  const curNote = c => noteId && (c.notes || []).find(n => n.id === noteId);
  // 舊版紀錄（摘要／工具／下次方向）轉成新欄位
  const nv = n => n.proc !== undefined || n.assess !== undefined ? n
    : Object.assign({}, n, { proc: n.sum || '', interv: n.tools ? '使用的工具或技術：' + n.tools : '', next: n.next || '' });
  const CN = '〇一二三四五六七八九十';
  const cnum = v => { const x = parseInt(v, 10); return !x ? (v || '') : x <= 10 ? CN[x] : x < 20 ? '十' + CN[x - 10] : String(x); };
  const noteTitle = (c, n) => `${c.peer ? '同儕晤談 - ' : ''}第${cnum(n.s)}次個案晤談記錄表`;
  const ta = (id, v, ph, rows = 4) => `<textarea class="field ntext" data-f="${id}" rows="${rows}" placeholder="${e(ph || '')}">${e(v || '')}</textarea>`;

  // 晤談紀錄分三步：現場筆記（晤談中隨手記）→ 素材（逐字稿、AI 摘要、手寫照片）→ 記錄表（依 CDA 範本）
  let noteTab = null;
  const LIVE_T = [['q', '原話'], ['o', '觀察'], ['n', '筆記']];
  const liveHTML = x => `<div class="lv lv-${x.t}" data-lv="${e(x.id)}"><span class="lv-tm">${new Date(x.at).toTimeString().slice(0, 5)}</span>
    <span class="lv-x" contenteditable="true" spellcheck="false">${e(x.x)}</span><button class="lv-del" data-lvdel="${e(x.id)}" aria-label="刪除">×</button></div>`;
  const prevNext = (c, n) => { const p = (c.notes || []).filter(x => x !== n && (+x.s || 0) < (+n.s || 0)).sort((a, b) => (+b.s) - (+a.s))[0]; return p ? nv(p).next || '' : ''; };
  function noteHTML(c, n0) {
    const n = nv(n0), live = n.live || [], hasForm = NSEC.some(([k]) => n[k] || n[k + 'R']) || n.topic || n.goal;
    const tab = noteTab || (hasForm ? 'form' : 'live');
    const tabs = [['live', '現場筆記', live.length + (n.jot ? 1 : 0)], ['raw', '素材', (n.raw ? 1 : 0) + (n.photos || []).length], ['form', '記錄表', 0]];
    return `<button class="back noprint" data-detail>${IC.back}${e(c.code)} ${e(CG.pn(c.nick))}</button>
      <div class="noprint">
      <div class="row wrap" style="align-items:flex-end;gap:10px"><div class="grow"><p class="sec" style="margin:0">${e(n.date.replace(/-/g, '/'))}</p><h1 class="serif" style="font-size:28px">第 ${e(n.s)} 次晤談</h1></div>
        <span class="chip ${n.ok ? 'bg-sage' : 'bg-butter'}">${n.ok ? '已確認' : '草稿'}</span></div>
      <div class="ntabs" role="tablist">${tabs.map(([k, l, cnt]) => `<button role="tab" aria-selected="${k === tab}" data-ntab="${k}">${l}${cnt ? `<small>${cnt}</small>` : ''}</button>`).join('')}</div>
      ${tab === 'live' ? `
        <div class="planbox"><div class="row"><span class="lab grow" style="margin:0">今天的安排</span>${!n.plan && prevNext(c, n0) ? `<button class="linkbtn" data-plannext>帶入上次的下次目標</button>` : ''}</div>
          ${ta('plan', n.plan, '目標、時間安排、想問的幾個問題', 6)}</div>
        <div class="jotbox"><span class="lab">晤談紀錄</span>${ta('jot', n.jot, '一路往下記就好', 18)}</div>
        ${live.length ? `<details class="mt"><summary class="small muted">之前的快速記錄（${live.length}）</summary><div class="lvlist" id="lvlist">${live.slice().reverse().map(liveHTML).join('')}</div></details>` : ''}`
      : tab === 'raw' ? `
        <label class="lab" for="rawin">逐字稿或 AI 摘要</label>${ta('raw', n.raw, '直接貼上整段', 10)}
        <div class="row wrap mt"><label class="btn white" for="rawf">上傳文字檔</label><input type="file" id="rawf" accept=".txt,.md,text/plain,text/markdown" hidden>
          <label class="btn white" for="phf">上傳手寫筆記照片</label><input type="file" id="phf" accept="image/*" multiple hidden></div>
        ${(n.photos || []).length ? `<div class="photos mt">${n.photos.map((src, i) => `<figure class="ph"><img src="${src}" alt="手寫筆記 ${i + 1}"><button class="lv-del" data-phdel="${i}" aria-label="刪除照片">×</button></figure>`).join('')}</div>` : ''}
        <div class="aibox mt"><div class="grow"><b>交給 Claude 整理</b><p class="tiny muted" style="margin:2px 0 0">複製後貼到你的私人 Claude（照片另外附上），再把整理結果貼回記錄表</p></div>
          <button class="btn solid" data-aicp>複製整理指令</button></div>`
      : `
        <div class="aibox"><div class="grow"><b>貼上 Claude 的整理結果</b><p class="tiny muted" style="margin:2px 0 0">會自動填進下面各欄，存成草稿</p></div><button class="btn white" data-aipaste>貼上結果</button></div>
        <div class="ngrid ng3 mt"><label><span class="lab">晤談日期</span><input class="field" type="date" data-f="date" value="${e(n.date)}"></label>
          <label><span class="lab">第幾次</span><input class="field" data-f="s" inputmode="numeric" value="${e(n.s)}"></label>
          <label><span class="lab">個案暱稱（化名）</span><input class="field" value="${e(c.alias || '')}" placeholder="在「編輯」設定" disabled></label></div>
        <div class="ngrid mt"><label><span class="lab">本次晤談主題</span>${ta('topic', n.topic, '', 2)}</label><label><span class="lab">本次晤談目標</span>${ta('goal', n.goal, '1. …', 3)}</label></div>
        ${NSEC.map(([k, t, ph, phr], i) => `<section class="nsec"><h2 class="serif"><span>${i + 1}</span>${t}</h2>
          <div class="ngrid"><label><span class="lab">內容紀錄</span>${ta(k, n[k], ph, k === 'next' ? 3 : 8)}</label>
          <label><span class="lab">諮詢反思、透過諮詢對個案發現</span>${ta(k + 'R', n[k + 'R'], phr, k === 'next' ? 3 : 8)}</label></div></section>`).join('')}
        <div class="row wrap mt"><button class="btn ${n.ok ? 'white' : 'solid'}" data-nok>${n.ok ? '改回草稿' : '確認定稿'}</button>
          <button class="btn white" data-ndoc>下載 Word</button><button class="btn white" data-npr>列印 / PDF</button></div>`}
      <p class="tiny muted" id="nsave" style="margin:12px 0 0">自動儲存</p>
      <p class="mt"><button class="linkbtn" data-ndel style="color:var(--accent)">刪除這次晤談</button></p></div>`;
  }
  // 依範本輸出的記錄表（列印、Word、個案報告共用）
  function noteDocHTML(c, n0) {
    const n = nv(n0), d = (n.date || '').split('-'), br = v => e(v || '').replace(/\n/g, '<br>');
    const dateTxt = d.length === 3 ? `${d[0]} 年 ${+d[1]} 月 ${+d[2]} 日` : e(n.date || '');
    return `<div class="ndoc"><h3 class="ndoc-t">${e(noteTitle(c, n))}</h3>
      <p class="ndoc-m">晤談日期：${dateTxt}</p>
      <table class="ndoc-h"><tr><td>諮詢師：${e(D.settings.sign || D.settings.name)}</td><td>個案暱稱：${e(c.alias || c.code)}${c.alias ? '（化名）' : ''}</td></tr></table>
      <table class="ndoc-tb"><tr><th>本次晤談主題</th><th>本次晤談目標</th></tr><tr><td>${br(n.topic)}</td><td>${br(n.goal)}</td></tr></table>
      <table class="ndoc-tb"><tr><th style="width:4%"></th><th style="width:48%">內容紀錄</th><th>諮詢反思、透過諮詢對個案發現</th></tr>
      ${NSEC.map(([k, t], i) => `<tr><td class="ndoc-n">${i + 1}</td><td><b>${t}</b><br>${br(n[k])}</td><td>${br(n[k + 'R'])}</td></tr>`).join('')}</table></div>`;
  }
  // 給私人 Claude 的整理指令（依 CDA 晤談記錄表）
  const AI_KEYS = [['topic', '本次晤談主題'], ['goal', '本次晤談目標'], ...NSEC.flatMap(([k, t], i) => [[k, `${i + 1} ${t}｜內容紀錄`], [k + 'R', `${i + 1} ${t}｜諮詢反思`]])];
  function aiPrompt(c, n) {
    const live = [n.plan ? `【今天的安排】\n${n.plan}` : '', n.jot ? `【晤談紀錄】\n${n.jot}` : '', (n.live || []).map(x => `${new Date(x.at).toTimeString().slice(0, 5)} [${LIVE_T.find(t => t[0] === x.t)[1]}] ${x.x}`).join('\n')].filter(Boolean).join('\n\n');
    const prev = (c.notes || []).filter(x => x !== n && (+x.s || 0) < (+n.s || 0)).sort((a, b) => (+a.s) - (+b.s)).map(x => `第 ${x.s} 次：主題 ${x.topic || '—'}；下次目標 ${nv(x).next || '—'}`).join('\n');
    return `請幫我把一次生涯諮詢晤談整理成 CDA「個案晤談記錄表」。我是 CDA 實習諮詢師，這是第 ${n.s} 次晤談（${n.date}）${c.peer ? '，同儕晤談練習' : ''}。

整理原則：
- 只根據下面的素材，不要補不存在的內容；不確定的地方寫「（待確認）」。
- 「個案主述與諮詢歷程」依序寫：個案主訴、個案自述、諮詢師觀察（含非語言線索）、諮詢歷程。
- 「個案主要問題（評估與診斷）」每點都寫「依據：」，盡量引用個案原話。
- 「介入」列出使用的技術與工具、各自目的，最後寫「輔導依據：」說明理論觀點（如 Super、CIP 等），標明是建議、由我判斷。
- 「諮詢反思」欄：先放素材中我自己的反思；再提出可以檢視的地方，例如是否太快給建議、是否回應主訴，標「（建議檢視）」。
- 「下一次會談目標」要具體，可以建議工具與要追問的問題。
- 用繁體中文、台灣用語。

請完全照下面的格式輸出（每段用【】標題開頭，不要加其他說明）：
${AI_KEYS.map(([, l]) => `【${l}】\n…`).join('\n')}

${prev ? `先前晤談：\n${prev}\n\n` : ''}現場筆記：
${live || '（無）'}

逐字稿或 AI 摘要：
${n.raw || '（無）'}
${(n.photos || []).length ? `\n（另外附上 ${n.photos.length} 張手寫筆記照片，請一併參考）` : ''}`;
  }
  function parseAI(txt) {
    const out = {}; const re = /【([^】]+)】/g; let m, marks = [];
    while ((m = re.exec(txt))) marks.push([m[1].trim(), m.index, m.index + m[0].length]);
    marks.forEach(([l, , end], i) => {
      const k = AI_KEYS.find(([, x]) => x.replace(/\s/g, '') === l.replace(/\s/g, ''));
      if (k) out[k[0]] = txt.slice(end, i + 1 < marks.length ? marks[i + 1][1] : undefined).trim().replace(/^…$/, '');
    });
    return out;
  }
  async function shrinkImg(file) {
    const url = URL.createObjectURL(file), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const sc = Math.min(1, 1200 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    return cv.toDataURL('image/jpeg', .72);
  }
  function bindNote(c, n) {
    const save = l => { n.mod = Date.now(); saveAll(l); };
    if (n.sum !== undefined && n.proc === undefined) { Object.assign(n, nv(n)); delete n.sum; delete n.tools; }
    let t = null;
    const st = () => document.getElementById('nsave');
    const later = () => { if (st()) st().textContent = '儲存中…'; clearTimeout(t); t = setTimeout(() => { save(); if (st()) st().textContent = '已自動儲存 ' + new Date().toTimeString().slice(0, 5); }, 600); };
    const grow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
    document.querySelectorAll('.ntext').forEach(grow);
    // 每打一個字就先存進這台電腦，上傳雲端則等停下來再一起送
    document.querySelectorAll('[data-f]').forEach(el => el.addEventListener('input', () => { if (el.tagName === 'TEXTAREA') grow(el); n[el.dataset.f] = el.value; n.mod = Date.now(); saveAll(true); later(); }));
    on('[data-plannext]', () => { n.plan = '本次目標（上次訂的）：\n' + prevNext(c, n) + '\n\n'; save(); render(); const el = document.querySelector('[data-f="plan"]'); if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length; } });
    on('[data-ntab]', el => { noteTab = el.dataset.ntab; render(); });
    // 現場筆記
    document.querySelectorAll('[data-lv] .lv-x').forEach(el => el.addEventListener('input', () => { const x = (n.live || []).find(y => y.id === el.parentNode.dataset.lv); if (x) { x.x = el.textContent; later(); } }));
    document.querySelectorAll('[data-lvdel]').forEach(el => { el.onclick = () => { n.live = n.live.filter(y => y.id !== el.dataset.lvdel); el.parentNode.remove(); save(); }; });
    // 素材
    const rawf = document.getElementById('rawf');
    if (rawf) rawf.onchange = async () => { const f = rawf.files[0]; if (!f) return; const txt = await f.text(); n.raw = (n.raw ? n.raw + '\n\n' : '') + txt; save(); render(); toast('已加入逐字稿'); };
    const phf = document.getElementById('phf');
    if (phf) phf.onchange = async () => {
      try { for (const f of phf.files) { n.photos = n.photos || []; n.photos.push(await shrinkImg(f)); } save(); render(); toast('已加入照片'); }
      catch (x) { toast('照片沒有加成功，請換一張試試'); }
    };
    on('[data-phdel]', async el => { if (await CG.ask('刪除這張照片？', '', '刪除')) { n.photos.splice(+el.dataset.phdel, 1); save(); render(); } });
    on('[data-aicp]', () => { copy(aiPrompt(c, n)); });
    on('[data-aipaste]', () => {
      const s = sheet(`<h3>貼上 Claude 的整理結果</h3><textarea class="field" id="aitx" style="min-height:220px" placeholder="【本次晤談主題】…"></textarea><button class="btn solid block mt" id="ok">填入記錄表</button>`);
      s.querySelector('#ok').onclick = async () => {
        const got = parseAI(s.querySelector('#aitx').value), ks = Object.keys(got);
        if (!ks.length) return toast('沒有找到【】標題，請確認是照格式輸出的內容');
        const filled = ks.filter(k => n[k] && n[k] !== got[k]).length;
        if (filled && !(await CG.ask('覆蓋已經寫的內容？', `有 ${filled} 個欄位已經有內容，會被新的結果取代。`, '覆蓋'))) return;
        Object.assign(n, got); n.ok = false; save(); close(); render(); toast(`已填入 ${ks.length} 個欄位，請檢查後確認定稿`);
      };
    });
    on('[data-nok]', () => { n.ok = !n.ok; save(); render(); toast(n.ok ? '已確認定稿' : '已改回草稿'); });
    on('[data-npr]', () => window.print());
    on('[data-ndoc]', () => {
      const css = 'body{font-family:"微軟正黑體","PingFang TC",sans-serif;font-size:11pt;line-height:1.6}table{border-collapse:collapse;width:100%;margin:8pt 0}td,th{border:1px solid #888;padding:6pt;vertical-align:top}th{background:#EFE7F5}.ndoc-h td{border:none;padding:2pt 0}.ndoc-t{text-align:center;font-size:15pt}.ndoc-n{text-align:center}';
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>${css}</style></head><body>${noteDocHTML(c, n)}</body></html>`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + html], { type: 'application/msword' }));
      a.download = `${c.code}-第${n.s || ''}次晤談記錄表.doc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    on('[data-ndel]', async () => { if (await CG.ask('刪除這次晤談？', '現場筆記、素材和記錄表都會一起刪除。', '刪除')) { c.notes = c.notes.filter(x => x !== n); D.deleted = Object.assign(D.deleted || {}, { ['n:' + n.id]: Date.now() }); save(); go(c.code); } });
  }
  // 把正式家系圖存成 PNG
  // 把一張結果卡存成 JPG（畫面上看到什麼就存什麼：眼睛關著時，名字也會是遮蔽的）
  const loadJs = src => new Promise((ok, no) => { if (window.html2canvas) return ok(); const t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = no; document.head.appendChild(t); });
  async function shotJpg(btn, name) {
    const box = btn.closest('.rp-res, .resplit').querySelector('.shot'); if (!box) return;
    const label = btn.textContent; btn.disabled = true; btn.textContent = '產生中…';
    try {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'); await document.fonts.ready;
      const cv = await window.html2canvas(box, { scale: 2, backgroundColor: '#FFFDF8', useCORS: true });
      const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', .92));
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.jpg`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (x) { toast('圖片沒有存成功，可以改用列印 / PDF'); }
    btn.disabled = false; btn.textContent = label;
  }
  function svgToPng(svg, name) {
    const xml = new XMLSerializer().serializeToString(svg), vb = svg.viewBox.baseVal, sc = 2;
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = vb.width * sc; cv.height = vb.height * sc;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
    };
    img.onerror = () => toast('圖片沒有存成功，可以改用個案報告的 PDF');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  function download(name, obj) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // 「我自己填」的分頁完成後，結果會直接傳回這裡
  window.addEventListener('message', ev => {
    const m = ev.data; if (!m || m.type !== 'cg-result' || !m.r || !CG.TOOLS[m.r.t]) return;
    if (addResult(m.r) === 'new') { save(); render(); toast('已存進個案紀錄'); }
  });

  /* ---------- 匯入 / 同步 ---------- */
  function addResult(r) {
    if (!r || !r.t || !CG.TOOLS[r.t]) return 'bad';
    let c = (r.id && D.cases.find(x => x.items.some(i => i.id === r.id))) || findCase(r.cn);
    if (!c) { c = { code: r.cn || '未分類', nick: r.n || '', note: '', created: Date.now(), items: [] }; D.cases.push(c); }
    let it = c.items.find(i => i.id === r.id);
    if (!it) { it = { id: r.id || CG.rid(), t: r.t, s: '', m: '', at: r.at }; c.items.push(it); }
    if (it.result && it.result.at >= r.at && (it.result.note || '') === (r.note || '')) return 'same';
    it.result = r; it.seen = false; it.mod = c.mod = Date.now(); return 'new';
  }
  const parseLinks = async txt => Promise.all((txt.match(CG.LINK_RE) || []).map(m => CG.unpack(m.replace(/^[?&#]r=/, ''))));

  function importSheet() {
    const s = sheet(`<h3>貼上結果連結</h3><p class="muted small">個案用 LINE 傳來的連結，可一次貼多個。</p>
      <textarea class="field" id="tx" placeholder="https://…#r=…"></textarea><button class="btn solid block mt" id="ok">匯入</button>`);
    s.querySelector('#ok').onclick = async () => {
      const rs = (await parseLinks(s.querySelector('#tx').value)).filter(Boolean);
      if (!rs.length) return toast('沒有找到結果連結');
      const n = rs.map(addResult).filter(x => x === 'new').length; save(); close(); render();
      toast(n ? `匯入 ${n} 筆新結果` : '這些結果都已經有了');
    };
  }

  async function sync(b) {
    b.innerHTML = '<span class="spin"></span>同步中'; b.disabled = true;
    try {
      const u = D.settings.endpoint + (D.settings.endpoint.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(D.settings.key);
      const j = await (await fetch(u)).json();
      if (j.error) throw new Error(j.error);
      const rs = (await Promise.all((j.rows || []).map(row => parseLinks(String(row.link || ''))))).flat().filter(Boolean);
      const n = rs.map(addResult).filter(x => x === 'new').length;
      save(); render(); toast(n ? `同步完成，${n} 筆新結果` : '沒有新結果');
    } catch (x) { render(); toast('同步失敗：請檢查試算表網址與讀取金鑰'); }
  }

  /* ---------- 設定 / 備份 ---------- */
  function settings() {
    const st = D.settings;
    const s = sheet(`<h3>設定</h3>
      <label class="lab" for="nm">你的稱呼（個案會看到）</label><input class="field" id="nm" value="${e(st.name)}">
      <label class="lab mt" for="sg">記錄表署名（只出現在你下載的記錄表）</label><input class="field" id="sg" value="${e(st.sign || '')}" placeholder="例如你的本名">
      <label class="lab mt" for="si">個案網站網址</label><input class="field" id="si" value="${e(st.site)}">
      <label class="lab mt" for="ep">Google 試算表收件網址（Apps Script）</label><input class="field" id="ep" value="${e(st.endpoint)}" placeholder="https://script.google.com/macros/s/…/exec">
      <label class="lab mt" for="ky">讀取金鑰</label><input class="field" id="ky" value="${e(st.key)}" placeholder="和 Apps Script 裡的 READ_KEY 一樣">
      <p class="tiny muted">設定試算表後，之後產生的新連結才會自動回傳；舊連結不受影響。</p>
      <label class="checkrow mt"><input type="checkbox" id="cl" ${st.cloud ? 'checked' : ''}> 同步到雲端（每台電腦、iPad 看到同一份個案）</label>
      <p class="tiny muted">資料會存在你自己的 Google 試算表裡。另一台電腦只要填一樣的試算表網址和讀取金鑰，打開就會看到同一份資料。</p>
      <button class="btn solid block mt" id="ok">儲存</button>`);
    s.querySelector('#ok').onclick = () => {
      Object.assign(st, { sign: s.querySelector('#sg').value.trim(), name: s.querySelector('#nm').value.trim() || '諮詢師', site: s.querySelector('#si').value.trim() || DEF.settings.site,
        endpoint: s.querySelector('#ep').value.trim(), key: s.querySelector('#ky').value.trim(), cloud: s.querySelector('#cl').checked });
      save(true); close(); render(); toast('已儲存');
      if (cloudOn()) pullCloud();
    };
  }

  function backup() {
    const s = sheet(`<h3>備份與還原</h3><p class="muted small">個案資料只存在這個瀏覽器。換電腦或清除瀏覽資料前，請先備份。</p>
      <div class="stack"><button class="btn solid block" id="ex">下載備份檔</button>
      <label class="btn white block" for="fi">從備份檔還原，或匯入個案檔</label><input type="file" id="fi" accept=".json,application/json" hidden></div>
      <p class="tiny muted mt">個案檔是在「個案報告」下載的單一個案資料。匯入時會和現有的同代號個案合併，方便個案再來時對照。</p>`);
    s.querySelector('#ex').onclick = () => download(`生涯探索備份-${stamp()}.json`, D);
    s.querySelector('#fi').onchange = async ev => {
      try {
        const j = JSON.parse(await ev.target.files[0].text());
        if (j.type === 'cg-case' && j.case && j.case.code) {
          const cur = D.cases.find(c => c.code === j.case.code); // 只比對現在的代號；舊代號（改過名的個案）不算同一個
          if (!cur) { j.case.mod = Date.now(); if (D.deleted) delete D.deleted[j.case.code]; D.cases.push(j.case); }
          else {
            j.case.items.forEach(it => { if (!cur.items.some(x => x.id === it.id)) cur.items.push(it); else if (it.result && !cur.items.find(x => x.id === it.id).result) Object.assign(cur.items.find(x => x.id === it.id), it); });
            (j.case.notes || []).forEach(n => { cur.notes = cur.notes || []; if (!cur.notes.some(x => x.id === n.id)) cur.notes.push(n); });
          }
          save(); close(); go(j.case.code); return toast(cur ? '已合併到現有個案' : '已匯入個案');
        }
        if (!Array.isArray(j.cases)) throw 0;
        if (!await CG.ask('用備份檔取代目前資料？', '目前的資料會被取代。', '還原')) return;
        D = j; D.settings = Object.assign({}, DEF.settings, D.settings); save(); close(); go(null); toast('已還原');
      } catch (x) { toast('這不是生涯探索的備份檔'); }
    };
  }

  render();
  pullCloud();
  window.addEventListener('focus', () => pullCloud());
})();
