/* 生涯探索 — 個案端 */
(function () {
  const CG = window.CG, e = CG.esc, $app = document.getElementById('app');
  const KEY = 'cg-client-v1';
  const IC = {
    back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    up: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>',
    heart: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    send: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-3-6.5z"/></svg>',
    save: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/></svg>',
    lock: '<svg class="ic" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };

  /* ---------- 儲存 ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { s: {} }; } catch (x) { return { s: {} }; } };
  const store = load();
  if (!store.s || typeof store.s !== 'object') store.s = {};
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (x) { } };

  let S = null; // 目前的諮詢 { cs, prog, result, sent }
  const save = () => { if (S) { store.s[S.cs.id] = S; persist(); } };

  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const byRaw = () => S.cs.by || '諮詢師';
  const by = () => e(byRaw());
  const view = (html, bottom = '') => {
    const cr = S && CG.CREDIT[S.cs.t] ? `<p class="credit">${e(CG.CREDIT[S.cs.t])}</p>` : '';
    $app.innerHTML = `<main class="screen">${html}${cr}</main>${bottom ? `<div class="bottom"><div class="bottom-in">${bottom}</div></div>` : ''}`;
    window.scrollTo(0, 0);
  };
  const on = (sel, fn) => document.querySelectorAll(sel).forEach(el => el.addEventListener('click', ev => fn(el, ev)));
  const backBtn = (label = '上一步') => `<button class="back" data-back>${IC.back}${label}</button>`;
  const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };
  const privacy = () => `<p class="privacy">${IC.lock}<span>你的回答只存在這台裝置上，按「傳給 ${by()}」才會送出，不會公開。</span></p>`;

  /* ---------- 進入點 ---------- */
  function start() {
    const p = new URLSearchParams(location.search.slice(1) || location.hash.slice(1));
    if (p.get('r')) { CG.unpack(p.get('r')).then(r => r && CG.TOOLS[r.t] ? showShared(r) : home('這個連結好像不完整，請再跟諮詢師確認一次。')); return; }
    if (p.get('c') || p.get('k')) {
      let cs;
      if (p.get('k')) {
        const raw = (location.hash.match(/[#&]k=([^&]*)/) || location.search.match(/[?&]k=([^&]*)/) || [])[1] || '';
        const [t, cn, id, s, ...n] = raw.split('.').map(x => { try { return decodeURIComponent(x); } catch (z) { return x; } });
        cs = id && t ? { id, cn, t, s: s || undefined, n: n.join('.') || undefined } : null;
      } else cs = CG.decode(p.get('c'));
      if (!cs || !CG.TOOLS[cs.t] || CG.TOOLS[cs.t].counselorOnly) return home('這個連結好像不完整，請再跟諮詢師確認一次。');
      if (cs) { cs.by = cs.by || CG.SITE.name; cs.e = cs.e || CG.SITE.endpoint || undefined; }
      S = store.s[cs.id] || { cs, prog: null, result: null, sent: null };
      S.cs = cs; save();
      return S.result ? done() : (S.prog ? run() : welcome());
    }
    home();
  }

  function home(err) {
    const W = CG.SITE;
    view(`${err ? `<div class="card" style="margin-bottom:18px">${e(err)}</div>` : ''}
      <section class="landing split">
        <div class="split-a"><p class="sec">CAREER EXPLORATION ・ 生涯諮詢</p>
          <h1 class="serif land-h">${e(W.name)}</h1><p class="land-tag serif">${e(W.tagline)}</p>${CG.FLOURISH}
          <section class="toolart bg-pink land-art"><i class="cut"></i><i class="cut2"></i>
            ${W.who ? `<p class="land-who">${e(W.who)}</p>` : ''}<p class="tiny muted" style="margin:${W.who ? '12px' : '0'} 0 0">可以一起聊</p>
            <div class="row wrap" style="margin-top:8px">${W.topics.map(x => `<span class="chip white">${e(x)}</span>`).join('')}</div></section>
          <p class="sec mt">關於我</p>
          <div class="land-stats">${W.stats.map(([n, u, l]) => `<div><b class="serif">${e(n)}<small>${e(u)}</small></b><span>${e(l)}</span></div>`).join('')}</div>
          <div class="land-about">${W.about.map(x => `<p>${e(x)}</p>`).join('')}</div>
          ${W.linkedin ? `<a class="btn white mt" href="${e(W.linkedin)}" target="_blank" rel="noopener">在 LinkedIn 看完整經歷 ↗</a>` : ''}</div>
        <div class="split-b">
          <div class="pricecard"><span class="tiny muted">諮詢費用</span><div class="price serif">${e(W.price)}<small>${e(W.unit)}</small></div>
            ${(W.plans || []).map(([l, p, n]) => `<div class="plan"><span class="tiny muted">${e(l)}</span><b class="serif">${e(p)}</b><small class="tiny muted">${e(n)}</small></div>`).join('')}
            <ul>${W.how.map(x => `<li>${e(x)}</li>`).join('')}</ul></div>
          <form class="applyform" id="apply" novalidate>
            <h2 class="serif">申請諮詢</h2><p class="muted small" style="margin:2px 0 10px">留下聯絡方式，我有空時會回覆你。</p>
            <label class="lab" for="ap-n">怎麼稱呼你</label><input class="field" id="ap-n" maxlength="30" autocomplete="name">
            <label class="lab mt" for="ap-e">Email</label><input class="field" id="ap-e" type="email" maxlength="80" autocomplete="email">
            <label class="lab mt" for="ap-m">想聊什麼（可不填）</label><textarea class="field" id="ap-m" maxlength="500" style="min-height:80px"></textarea>
            <button class="btn solid block mt" type="submit">送出申請</button>
            <p class="tiny muted" style="margin:8px 0 0">你的資料只會用來回覆你，不會公開或提供給其他人。</p>
          </form></div>
      </section>
      <p class="tiny muted center mt">已經收到諮詢師的連結了嗎？直接打開那個連結就可以開始。</p>`);
    document.getElementById('apply').addEventListener('submit', async ev => {
      ev.preventDefault();
      const n = document.getElementById('ap-n').value.trim(), em = document.getElementById('ap-e').value.trim(), m = document.getElementById('ap-m').value.trim();
      if (!n) return toast('請填寫怎麼稱呼你');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return toast('Email 好像不太對，再確認一下');
      const f = document.getElementById('apply'), b = f.querySelector('button');
      if (!W.endpoint) return toast('目前暫時無法線上申請，請稍後再試');
      b.disabled = true; b.innerHTML = '<span class="spin"></span>';
      try {
        await fetch(W.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'apply', name: n, email: em, msg: m }) });
        f.innerHTML = `<div class="center" style="padding:20px 0"><div class="done-ic">${IC.check}</div><h2 class="serif">收到了，謝謝你</h2><p class="muted small">我會盡快用 Email 回覆你。</p></div>`;
      } catch (x) { b.disabled = false; b.textContent = '送出申請'; toast('沒有送出去，可能是網路不穩，請再試一次'); }
    });
  }

  function welcome() {
    const t = CG.TOOLS[S.cs.t], needOk = S.cs.t !== 'intake' && !t.form;
    view(`<div class="hello split"><div class="split-a"><p class="sec">CAREER EXPLORATION ・ 生涯探索</p>
      <h1 class="serif">${S.cs.n ? e(S.cs.n) + '，你好' : '你好'}</h1>${CG.FLOURISH}
      <section class="toolart bg-${t.color}"><i class="cut"></i><i class="cut2"></i>
        <p class="tiny muted" style="margin:0">${t.form ? '一份小回饋' : '這次的練習'}${S.cs.s ? '・第 ' + e(S.cs.s) + ' 次諮詢' : ''}</p>
        <h2 class="serif">${t.name}</h2><p class="small muted" style="margin:2px 0 0">${t.sub}・約 ${t.min} 分鐘</p></section></div>
      <div class="split-b"><div class="letter"><p style="margin:0;white-space:pre-wrap">${e(S.cs.m || t.msg)}</p>
        <p class="tiny muted" style="margin:10px 0 0;text-align:right">— ${by()}</p></div>
      ${privacy()}
      <p class="tiny muted">做到一半離開也沒關係，下次打開同一個連結會接著做。</p>
      ${needOk ? `<label class="checkrow okrow"><input type="checkbox" id="okc"> 我了解這個練習的用途，同意進行</label>` : ''}
      <button class="btn solid block deskonly" data-go>開始</button></div></div>`,
      `<button class="btn solid block" data-go>開始</button>`);
    // 使用測驗或評估工具前，先取得個案同意（同意書本身除外）
    const sync = () => { const ok = !needOk || document.getElementById('okc').checked; document.querySelectorAll('[data-go]').forEach(b => { b.disabled = !ok; b.setAttribute('aria-disabled', !ok); }); };
    if (needOk) { document.getElementById('okc').addEventListener('change', sync); sync(); }
    on('[data-go]', () => { if (needOk && !document.getElementById('okc').checked) return; if (needOk) S.ok = Date.now(); S.prog = initProg(S.cs.t); save(); run(); });
    document.body.classList.add('has-desk-cta');
  }

  function initProg(t) {
    if (t === 'holland') return { i: 0, rate: {}, order: [], phase: 'cards', seq: shuffle(CG.RIASEC_ORDER) };
    if (t === 'jobs') return { i: 0, sel: [], dis: [], phase: 'pick', mode: 'grid', seq: shuffle(CG.JOBS.map(j => j.id)) };
    if (t === 'values') return { i: 0, sel: [], top: [], phase: 'pick', mode: 'card', seq: shuffle(Object.keys(CG.VALUES).map(Number)) };
    if (t === 'balance') return { now: CG.BALANCE.map(() => 5), ideal: null, phase: 'now', focus: [], fnote: '' };
    if (t === 'inventory') return { i: 0, str: [], weak: [], mode: 'card', seq: shuffle(CG.INV.map(c => c.id)) };
    if (t === 'growth') return { phase: 'pick', sel: [], lv: {}, note: {}, lang: { name: '', skills: [] } };
    if (t === 'future') return { i: 0, age: '', a: {}, words: ['', '', ''] };
    if (t === 'intake') return { page: 0, v: { date: new Date().toISOString().slice(0, 10) } };
    if (CG.TOOLS[t] && CG.TOOLS[t].form) return { page: 0, v: {} };
    if (t === 'family') return { phase: 'draw', sel: null, seq: 1, people: [{ id: 0, rel: '我', gen: 0, grp: 'me', job: '', infl: '', feel: null, passed: false }], q: ['', '', ''] };
    if (t === 'odyssey') return { tab: 0, plans: CG.ODYSSEY.map(R => ({ name: '', years: ['', '', '', '', ''], g: { resources: 5, liking: 5, confidence: 5, coherence: 5 }, q: ['', '', ''] })) };
    if (t === 'rainbow') return { phase: 'intro', r: 0, age: '', lv: Object.fromEntries(CG.RAINBOW_ROLES.map(r => [r[0], [0, 0, 0, 0, 0]])), focus: [], fnote: '' };
  }

  const run = () => { document.body.classList.remove('has-desk-cta'); ({ holland, jobs: pickTool, values: pickTool, balance, inventory, growth, future, family, odyssey, rainbow, intake, fb: form, close: form })[S.cs.t](); };

  function finish(d) {
    S.result = { v: 1, id: S.cs.id, cn: S.cs.cn, n: S.cs.n, by: S.cs.by, t: S.cs.t, at: Date.now(), d };
    if (S.ok) S.result.ok = S.ok;
    if (S.cs.self) S.result.self = 1;
    save();
    // 諮詢師自己填（現場牌卡或訪談整理）：直接存回打開這頁的個案管理頁
    if (S.cs.self && window.opener) {
      try { window.opener.postMessage({ type: 'cg-result', r: S.result }, '*'); S.sent = Date.now(); save(); setTimeout(() => toast('已存回個案管理頁，可以關閉這個分頁'), 300); } catch (x) { }
    }
    done();
  }

  /* ---------- 興趣類型 ---------- */
  const LV = [[3, '很像我'], [2, '有點像'], [1, '不太像']];
  function holland() {
    const P = S.prog;
    if (P.phase === 'cards') {
      const k = P.seq[P.i], R = CG.RIASEC[k];
      view(`<div class="row"><span class="grow sec" style="margin:0">興趣類型</span><span class="count"><b>${P.i + 1}</b> / 6</span></div>
        <div class="prog">${P.seq.map((x, i) => `<i class="${i <= P.i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="split"><section class="bigcard bg-${R.bg} split-a"><i class="cut"></i>
          <div class="letterbig">${k}</div><h2 class="serif">${R.name} <span class="en">${R.en}</span></h2>
          <p>${R.desc}</p><div class="row wrap">${R.keys.map(x => `<span class="chip white">${x}</span>`).join('')}</div></section>
        <div class="split-b"><p class="center muted small ask">這像你嗎？</p>
        <div class="choices">${LV.map(([v, l]) => `<button class="choice ${P.rate[k] === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
        <div class="navs">${P.i > 0 ? backBtn() : '<span></span>'}</div></div></div>`);
      on('[data-v]', el => {
        P.rate[k] = +el.dataset.v;
        if (P.i < 5) P.i++; else { P.phase = 'board'; P.order = boardOrder(P); }
        save(); setTimeout(holland, 160);
      });
      on('[data-back]', () => { P.i--; save(); holland(); });
      return;
    }
    // 攤開整理：三層，可隨時換層、調整順序
    P.order = boardOrder(P);
    const zone = ([v, l]) => {
      const ks = P.order.filter(k => P.rate[k] === v);
      return `<section class="zone z${v}"><div class="zone-hd"><b>${l}</b><span class="tiny muted">${ks.length} 個</span></div>
        <div class="zone-bd">${ks.length ? ks.map((k, i) => `
          <div class="tcard bg-${CG.RIASEC[k].bg}">
            <div class="tcard-top"><span class="tl serif">${k}</span><div class="grow"><b>${CG.RIASEC[k].name}</b><div class="tiny muted">${CG.RIASEC[k].keys.join('・')}</div></div>
              ${i > 0 ? `<button class="mini" data-up="${k}" aria-label="把${CG.RIASEC[k].name}往前移">${IC.up}</button>` : ''}</div>
            <div class="seg3" role="group" aria-label="${CG.RIASEC[k].name}像你嗎">${LV.map(([vv, ll]) => `<button class="${P.rate[k] === vv ? 'on' : ''}" data-k="${k}" data-v="${vv}">${ll}</button>`).join('')}</div>
          </div>`).join('') : `<p class="zone-empty tiny muted">還沒有</p>`}</div></section>`;
    };
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">整理一下</h2>
      <p class="muted small">想法改變了可以隨時換位置；同一層裡越前面越像你。</p>
      <div class="board">${LV.map(zone).join('')}</div>`,
      `<span class="grow count">興趣代碼 <b class="serif" style="font-size:22px;letter-spacing:.1em">${P.order.slice(0, 3).join('')}</b></span><button class="btn solid" id="fin">完成</button>`);
    on('[data-k]', el => {
      const k = el.dataset.k; P.rate[k] = +el.dataset.v;
      P.order = P.order.filter(x => x !== k).concat(k); // 換到新層時排在該層最後
      save(); keepScroll(holland);
    });
    on('[data-up]', el => {
      const k = el.dataset.up, same = P.order.filter(x => P.rate[x] === P.rate[k]), i = same.indexOf(k);
      const a = P.order.indexOf(same[i - 1]), b = P.order.indexOf(k);[P.order[a], P.order[b]] = [P.order[b], P.order[a]];
      save(); keepScroll(holland);
    });
    on('[data-back]', () => { P.phase = 'cards'; P.i = 5; save(); holland(); });
    document.getElementById('fin').onclick = () => finish({ rate: Object.assign({}, P.rate), order: P.order.slice() });
  }
  // 依層級排序，同層保留使用者的順序
  function boardOrder(P) {
    const base = (P.order && P.order.length === 6) ? P.order : P.seq;
    return LV.flatMap(([v]) => base.filter(k => P.rate[k] === v));
  }

  /* ---------- 職業偏好 / 價值導航 ---------- */
  const LIM = { values: { min: 8, max: 15 }, jobs: { min: 5, max: 8 } };
  const DIS = 3; // 最不喜歡的職業數
  function itemOf(id) {
    if (S.cs.t === 'jobs') { const j = CG.JOB[id]; return { id, name: j.name, desc: j.desc, job: j, bg: 'card' }; }
    const v = CG.VALUES[id]; return { id, name: v.name, desc: v.desc, bg: v.bg, gname: v.gname };
  }
  // 依分類分群的攤開清單；jobs 依何倫碼主類型，values 依價值分類
  function groupedGrid(tile, skip = []) {
    if (S.cs.t === 'values') return CG.VALUE_GROUPS.map(g => `<p class="groupname"><i class="bg-${g.bg}"></i>${g.name}</p><div class="grid">${g.items.map(x => tile(x[0])).join('')}</div>`).join('');
    const groups = CG.JOB_GROUPS.map(([g]) => [g, CG.JOBS.filter(j => CG.jobGroupOf(j) === g && !skip.includes(j.id))]).filter(x => x[1].length);
    const jump = `<nav class="jump" aria-label="跳到學群">${groups.map(([g], i) => `<button data-jump="${i}">${g}</button>`).join('')}</nav>`;
    return jump + groups.map(([g, js], i) => `<p class="groupname" id="g-${i}">${g}<span class="tiny muted">${js.length}</span></p>
      <div class="grid jgrid">${js.map(j => tile(j.id)).join('')}</div>`).join('');
  }
  const bindJump = () => on('[data-jump]', el => { const g = document.getElementById('g-' + el.dataset.jump); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); });

  const jobTile = (id, on, cls = '') => { const j = CG.JOB[id]; return `<div class="jtile ${on ? 'on ' + cls : ''}">
      <button class="jt-main" data-t="${id}" aria-pressed="${on}"><b>${e(j.name)}</b><span>${e(j.desc)}</span></button>
      <button class="jt-info" data-info="${id}" aria-label="${e(j.name)}的詳細內容">詳細</button></div>`; };
  const jobDetail = j => `<dl class="jdl"><div><dt>學群</dt><dd>${e(j.field)}</dd></div><div><dt>興趣代碼</dt><dd class="jc">${j.code}</dd></div>
      <div><dt>知識</dt><dd>${j.skills.map(e).join('、')}</dd></div><div><dt>活動</dt><dd>${j.goals.map(e).join('、')}</dd></div>
      <div class="full"><dt>工作內容</dt><dd>${e(j.desc)}</dd></div></dl>`;
  function infoSheet(id, list, max, label, rerender) {
    const j = CG.JOB[id], on = list.includes(id);
    const s = sheet(`<h3>${e(j.name)}</h3>${jobDetail(j)}
      <button class="btn ${on ? 'white' : 'solid'} block mt" id="tg">${on ? '取消選擇' : label}</button>`);
    s.querySelector('#tg').onclick = () => {
      const n = list.indexOf(id);
      if (n >= 0) list.splice(n, 1); else if (list.length < max) list.push(id); else return toast(`最多 ${max} 個，先取消一個再選`);
      save(); close(); keepScroll(rerender);
    };
  }

  function pickTool() {
    const P = S.prog, isV = S.cs.t === 'values', T = CG.TOOLS[S.cs.t], L = LIM[S.cs.t];
    if (!isV && P.phase === 'dislike') return jobsDislike();
    if (isV && P.phase === 'unmet') return valuesUnmet();
    const full = P.sel.length >= L.max, ok = P.sel.length >= L.min;
    const head = `<div class="row"><span class="grow sec" style="margin:0">${T.name}</span></div>
      ${isV ? `<h2 class="serif" style="font-size:28px">在乎的 ${L.min}–${L.max} 個</h2>` : `<h2 class="serif" style="font-size:28px">最喜歡的 ${L.min}–${L.max} 個</h2><p class="muted small" style="margin:2px 0 0">只看有沒有興趣，不用管技能、了解程度或收入。</p>`}
      <div class="tabs" style="margin-top:12px"><button class="tab ${P.mode === 'card' ? 'on' : ''}" data-mode="card">一張一張看</button><button class="tab ${P.mode === 'grid' ? 'on' : ''}" data-mode="grid">全部攤開</button></div>`;
    const bottom = `<span class="count grow">已選 <b>${P.sel.length}</b> / ${L.min}–${L.max}</span>
      <button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>下一步</button>`;
    let body = '';
    if (P.mode === 'card') {
      if (P.i >= P.seq.length) {
        body = `<div class="card center mt" style="padding:34px 20px"><div class="done-ic">${IC.check}</div>
          <h2 class="serif" style="font-size:26px">全部看完了</h2><p class="muted small">可以到「全部攤開」再調整。</p></div>`;
      } else {
        const it = itemOf(P.seq[P.i]), liked = P.sel.includes(it.id);
        body = `<p class="count mt" style="margin-bottom:8px">第 ${P.i + 1} / ${P.seq.length} 張</p>
          <div class="split"><section class="bigcard jobcard split-a ${isV ? 'bg-' + it.bg : 'jobfull'}"><i class="cut"></i>
            ${isV ? `<div class="gname">${e(it.gname)}</div><h2 class="vtext">${e(it.name)}</h2>`
              : `<h2>${e(it.name)}</h2>${jobDetail(it.job)}`}</section>
          <div class="split-b"><div class="pickrow"><button class="btn white" data-skip>${isV ? '沒那麼重要' : '沒興趣'}</button>
            <button class="btn ${liked ? 'solid' : 'white'}" data-like ${full && !liked ? 'disabled' : ''}>${IC.heart}${isV ? '認同' : '喜歡'}</button></div>
          <div class="navs">${P.i > 0 ? backBtn('上一張') : '<span></span>'}</div>
          ${full && !liked ? `<p class="center tiny muted">已選滿 ${L.max} 個，可到「全部攤開」替換。</p>` : ''}</div></div>`;
      }
    } else {
      body = groupedGrid(id => { const o = P.sel.includes(id);
        if (!isV) return jobTile(id, o);
        const it = itemOf(id); return `<button class="tile vtile bg-${it.bg} ${o ? 'on' : ''}" data-t="${id}" aria-pressed="${o}">${e(it.name)}</button>`; });
    }
    view(head + body, bottom);
    bindJump();
    on('[data-info]', el => infoSheet(+el.dataset.info, P.sel, L.max, '喜歡', pickTool));
    on('[data-mode]', el => { P.mode = el.dataset.mode; save(); pickTool(); });
    on('[data-skip]', () => { P.sel = P.sel.filter(x => x !== P.seq[P.i]); P.i++; save(); pickTool(); });
    on('[data-like]', () => {
      const id = P.seq[P.i]; if (!P.sel.includes(id)) P.sel.push(id); P.i++; save(); pickTool();
      if (P.sel.length === L.max) toast(`選滿 ${L.max} 個了，可以按「下一步」`);
    });
    on('[data-back]', () => { P.i--; save(); pickTool(); });
    on('[data-t]', el => {
      const id = +el.dataset.t, n = P.sel.indexOf(id);
      if (n >= 0) P.sel.splice(n, 1); else if (P.sel.length < L.max) P.sel.push(id); else return toast(`最多 ${L.max} 個，先取消一個再選`);
      save(); keepScroll(pickTool);
    });
    document.getElementById('fin').onclick = () => {
      if (isV) { P.phase = 'unmet'; P.unmet = (P.unmet || []).filter(x => P.sel.includes(x)); save(); return pickTool(); }
      P.phase = 'dislike'; P.dis = (P.dis || []).filter(x => !P.sel.includes(x));
      save(); pickTool();
    };
  }

  function valuesUnmet() {
    const P = S.prog, MIN = 5, MAX = 8;
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">目前最沒有被滿足的</h2>
      <p class="muted small" style="margin:2px 0 0">從在乎的價值裡，選出現在生活中最缺少的 ${MIN}–${MAX} 個。</p>
      <div class="grid mt">${P.sel.map(id => { const v = CG.VALUES[id], o = P.unmet.includes(id); return `<button class="tile vtile bg-${v.bg} ${o ? 'on' : ''}" data-t="${id}" aria-pressed="${o}">${e(v.name)}</button>`; }).join('')}</div>`,
      `<span class="count grow">已選 <b>${P.unmet.length}</b> / ${MIN}–${MAX}</span><button class="btn solid" id="fin" ${P.unmet.length >= MIN ? '' : 'disabled'}>完成</button>`);
    on('[data-back]', () => { P.phase = 'pick'; save(); pickTool(); });
    on('[data-t]', el => {
      const id = +el.dataset.t, n = P.unmet.indexOf(id);
      if (n >= 0) P.unmet.splice(n, 1); else if (P.unmet.length < MAX) P.unmet.push(id); else return toast(`最多 ${MAX} 個，先取消一個再選`);
      save(); keepScroll(valuesUnmet);
    });
    document.getElementById('fin').onclick = () => finish({ sel: P.sel.slice(), unmet: P.unmet.slice() });
  }

  function jobsDislike() {
    const P = S.prog;
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">最不喜歡的 ${DIS} 個</h2>
      <p class="muted small" style="margin:2px 0 0">一樣只看興趣，選出最不想做的工作。</p>
      ${groupedGrid(id => jobTile(id, P.dis.includes(id), 'dis'), P.sel)}`,
      `<span class="count grow">已選 <b>${P.dis.length}</b> / ${DIS}</span><button class="btn solid" id="fin" ${P.dis.length < DIS ? 'disabled' : ''}>完成</button>`);
    bindJump();
    on('[data-info]', el => infoSheet(+el.dataset.info, P.dis, DIS, '選為不喜歡', jobsDislike));
    on('[data-back]', () => { P.phase = 'pick'; save(); pickTool(); });
    on('[data-t]', el => {
      const id = +el.dataset.t, n = P.dis.indexOf(id);
      if (n >= 0) P.dis.splice(n, 1); else if (P.dis.length < DIS) P.dis.push(id); else return toast(`最多 ${DIS} 個，先取消一個再選`);
      save(); keepScroll(jobsDislike);
    });
    document.getElementById('fin').onclick = () => finish({ liked: P.sel.slice(), disliked: P.dis.slice() });
  }

  /* ---------- 生命平衡輪 ---------- */
  function balance() {
    const P = S.prog;
    if (P.phase === 'focus') {
      view(`${backBtn()}<h2 class="serif" style="font-size:28px">最想先調整哪些？</h2>
        <p class="muted small">最多選 3 個。</p>
        <div class="row wrap mt">${CG.BALANCE.map((n, i) => `<button class="opt ${P.focus.includes(i) ? 'on' : ''}" data-f="${i}">${n}<span class="tiny muted"> ${P.now[i]}→${P.ideal[i]}</span></button>`).join('')}</div>
        <label class="lab mt" for="fn">想寫點什麼嗎？（可不填）</label>
        <textarea class="field" id="fn" placeholder="例如：為什麼想先從這裡開始">${e(P.fnote)}</textarea>`,
        `<button class="btn solid block" id="fin">完成</button>`);
      on('[data-back]', () => { P.phase = 'ideal'; save(); balance(); });
      on('[data-f]', el => {
        const i = +el.dataset.f, n = P.focus.indexOf(i);
        P.fnote = document.getElementById('fn').value;
        if (n >= 0) P.focus.splice(n, 1); else if (P.focus.length < 3) P.focus.push(i); else return toast('最多 3 個');
        save(); balance();
      });
      document.getElementById('fin').onclick = () => { P.fnote = document.getElementById('fn').value.trim(); finish({ now: P.now, ideal: P.ideal, focus: P.focus, fnote: P.fnote }); };
      return;
    }
    const isNow = P.phase === 'now', vals = isNow ? P.now : P.ideal;
    const chart = () => CG.radar(isNow ? [{ vals: P.now, fill: '#E3EADD', stroke: '#4F6652', op: .7 }]
      : [{ vals: P.ideal, fill: '#F7EDCF', stroke: '#C2A878', dash: 1, op: .55 }, { vals: P.now, fill: '#E3EADD', stroke: '#4F6652', op: .55 }], CG.BALANCE);
    view(`${isNow ? '' : backBtn()}<div class="row"><span class="grow sec" style="margin:0">生命平衡輪</span><span class="count"><b>${isNow ? 1 : 2}</b> / 2</span></div>
      <h2 class="serif" style="font-size:28px;margin-top:6px">${isNow ? '現在的滿意度' : '近期理想的樣子'}</h2>
      <p class="muted small" style="margin:2px 0 0">${isNow ? '0 是非常不滿意，10 是非常滿意。' : '半年內，你希望各面向到幾分？'}</p>
      <div class="split balance-split"><div class="split-a chartbox"><div id="chart">${chart()}</div>
      ${isNow ? '' : '<div class="legend"><span><i style="background:#4F6652"></i>現在</span><span><i style="background:#C2A878"></i>理想</span></div>'}</div>
      <div class="split-b stack sliders ${isNow ? '' : 'ideal'}">${CG.BALANCE.map((n, i) => `
        <div class="slide"><div class="hd"><label for="s${i}">${n}</label><span class="val" id="v${i}">${vals[i]}</span></div>
        ${slider('s' + i, vals[i], n, i)}</div>`).join('')}</div></div>`,
      `<button class="btn solid block" id="nx">${isNow ? '下一步：理想' : '下一步'}</button>`);
    document.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => {
      const i = +r.dataset.i; vals[i] = +r.value; document.getElementById('v' + i).textContent = r.value;
      document.getElementById('chart').innerHTML = chart(); save();
    }));
    on('[data-back]', () => { P.phase = 'now'; save(); balance(); });
    document.getElementById('nx').onclick = () => {
      if (isNow) { P.phase = 'ideal'; if (!P.ideal) P.ideal = P.now.slice(); } else P.phase = 'focus';
      save(); balance();
    };
  }

  /* 有刻度的 0–10 滑桿 */
  function slider(id, v, label, i, cls = '') {
    return `<input type="range" id="${id}" min="0" max="10" step="1" value="${v}" data-i="${i}" aria-label="${e(label)}" class="${cls}">
      <div class="ticks" aria-hidden="true">${Array.from({ length: 11 }, (_, k) => `<span class="${k % 5 === 0 ? 'major' : ''}">${k}</span>`).join('')}</div>`;
  }

  /* ---------- 職能盤點 ---------- */
  const INVMAX = 7, INVMIN = 5;
  function inventory() {
    const P = S.prog;
    const done_ = P.str.length >= INVMIN && P.weak.length >= INVMIN;
    const state = id => P.str.includes(id) ? 's' : P.weak.includes(id) ? 'w' : '';
    const setState = (id, st) => {
      P.str = P.str.filter(x => x !== id); P.weak = P.weak.filter(x => x !== id);
      if (st === 's') { if (P.str.length >= INVMAX) { toast(`擅長最多 ${INVMAX} 個，先取消一個`); return false; } P.str.push(id); }
      if (st === 'w') { if (P.weak.length >= INVMAX) { toast(`不擅長最多 ${INVMAX} 個，先取消一個`); return false; } P.weak.push(id); }
      save(); return true;
    };
    const gm = c => CG.INV_GROUPS.find(x => x[0] === c.g);
    const head = `<div class="row"><span class="grow sec" style="margin:0">職能盤點</span></div>
      <h2 class="serif" style="font-size:28px">擅長、不擅長各 ${INVMIN}–${INVMAX} 個</h2>
      <p class="muted small" style="margin:2px 0 0">跟自己比就好，不用跟別人比。</p>
      <div class="tabs" style="margin-top:12px"><button class="tab ${P.mode === 'card' ? 'on' : ''}" data-mode="card">一張一張看</button><button class="tab ${P.mode === 'grid' ? 'on' : ''}" data-mode="grid">全部攤開</button></div>`;
    const bottom = `<span class="count grow">擅長 <b>${P.str.length}</b>　不擅長 <b>${P.weak.length}</b><span class="tiny"> / 各 ${INVMIN}–${INVMAX}</span></span>
      <button class="btn solid" id="fin" ${done_ ? '' : 'disabled'}>完成</button>`;
    let body = '';
    if (P.mode === 'card') {
      if (P.i >= P.seq.length) body = `<div class="card center mt" style="padding:34px 20px"><div class="done-ic">${IC.check}</div>
          <h2 class="serif" style="font-size:26px">全部看完了</h2><p class="muted small">可以到「全部攤開」再調整。</p></div>`;
      else {
        const c = CG.INV_BY[P.seq[P.i]], st = state(c.id), g = gm(c);
        body = `<p class="count mt" style="margin-bottom:8px">第 ${P.i + 1} / ${P.seq.length} 張</p>
          <div class="split"><section class="bigcard invcard split-a bg-${g[2]}"><i class="cut"></i>
            <div class="gname">${g[1]}</div><h2 class="serif">${e(c.title)}</h2>
            <ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul></section>
          <div class="split-b"><div class="choices">
            <button class="choice ${st === 's' ? 'on' : ''}" data-st="s">擅長</button>
            <button class="choice ${st === 'w' ? 'on' : ''}" data-st="w">不擅長</button>
            <button class="choice" data-st="">都不是，下一張</button></div>
          <div class="navs">${P.i > 0 ? backBtn('上一張') : '<span></span>'}<button class="linkbtn" data-info="${c.id}">更多內容</button></div></div></div>`;
      }
    } else {
      body = CG.INV_GROUPS.map(([k, n, bg]) => `<p class="groupname"><i class="bg-${bg}"></i>${n}</p><div class="grid jgrid">${CG.INV.filter(c => c.g === k).map(c => { const st = state(c.id); return `
        <div class="itile ${st ? 'on ' + st : ''}"><div class="it-top"><b>${e(c.title)}</b><button class="it-info" data-info="${c.id}">詳細</button></div>
          <p>${e(c.desc[0])}</p>
          <div class="seg2"><button class="${st === 's' ? 'on' : ''}" data-set="${c.id}" data-v="s">擅長</button><button class="${st === 'w' ? 'on' : ''}" data-set="${c.id}" data-v="w">不擅長</button></div></div>`; }).join('')}</div>`).join('');
    }
    view(head + body, bottom);
    on('[data-mode]', el => { P.mode = el.dataset.mode; save(); inventory(); });
    on('[data-st]', el => { const id = P.seq[P.i], v = el.dataset.st; if (v && state(id) === v) { setState(id, ''); return inventory(); } if (setState(id, v)) { P.i++; save(); setTimeout(inventory, 140); } });
    on('[data-back]', () => { P.i--; save(); inventory(); });
    on('[data-set]', el => { const id = +el.dataset.set, v = el.dataset.v; setState(id, state(id) === v ? '' : v); keepScroll(inventory); });
    on('[data-info]', el => {
      const c = CG.INV_BY[+el.dataset.info], g = gm(c);
      const s = sheet(`<p class="tiny muted" style="margin:0">${g[1]}</p><h3>${e(c.title)}</h3>
        <ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul>
        <dl class="jdl"><div class="full"><dt>過度使用時</dt><dd>${c.shadow.map(e).join('；')}</dd></div>
          <div class="full"><dt>適合發揮的地方</dt><dd>${e(c.fit[0])}｜${e(c.fit[1])}</dd></div>
          <div class="full"><dt>想提升的話</dt><dd>${c.improve.map(x => e(x.replace(/^\d+\.\s*/, ''))).join('；')}</dd></div></dl>
        <div class="row mt"><button class="btn white grow" data-v="w">不擅長</button><button class="btn solid grow" data-v="s">擅長</button></div>`);
      s.querySelectorAll('.sheet [data-v]').forEach(b => b.onclick = () => { setState(c.id, state(c.id) === b.dataset.v ? '' : b.dataset.v); close(); keepScroll(inventory); });
    });
    document.getElementById('fin').onclick = () => finish({ str: P.str.slice(), weak: P.weak.slice() });
  }

  /* ---------- 職能成長（渴望提升的職能） ---------- */
  const GMAX = 5;
  function invInfoHTML(c) {
    return `<ul class="dlines">${c.desc.map(x => `<li>${e(x)}</li>`).join('')}</ul>
      <dl class="jdl"><div class="full"><dt>適合發揮的地方</dt><dd>${e(c.fit[0])}｜${e(c.fit[1])}</dd></div>
        <div class="full"><dt>想提升的話</dt><dd>${c.improve.map(x => e(x.replace(/^\d+\.\s*/, ''))).join('；')}</dd></div></dl>`;
  }
  function growth() {
    const P = S.prog;
    if (P.phase === 'rate') return growthRate();
    const all = CG.INV.concat(CG.INV_LANG);
    const toggle = id => { const n = P.sel.indexOf(id); if (n >= 0) P.sel.splice(n, 1); else if (P.sel.length < GMAX) P.sel.push(id); else { toast(`最多 ${GMAX} 個，先取消一個再選`); return false; } save(); return true; };
    view(`<div class="row"><span class="grow sec" style="margin:0">職能成長</span></div>
      <h2 class="serif" style="font-size:28px">最想提升的 1–${GMAX} 個</h2>
      <p class="muted small" style="margin:2px 0 0">不用管現在好不好，選你接下來最想加強的。</p>
      ${CG.INV_GROUPS.map(([k, n, bg]) => `<p class="groupname"><i class="bg-${bg}"></i>${n}</p><div class="grid jgrid">${all.filter(c => c.g === k).map(c => { const o = P.sel.includes(c.id); return `
        <div class="jtile ${o ? 'on' : ''}"><button class="jt-main" data-t="${c.id}" aria-pressed="${o}"><b>${e(c.title)}${c.extra ? '<span class="newtag">新增</span>' : ''}</b><span>${e(c.desc[0])}</span></button>
          <button class="jt-info" data-info="${c.id}" aria-label="${e(c.title)}的詳細內容">詳細</button></div>`; }).join('')}</div>`).join('')}`,
      `<span class="count grow">已選 <b>${P.sel.length}</b> / 1–${GMAX}</span><button class="btn solid" id="fin" ${P.sel.length ? '' : 'disabled'}>下一步</button>`);
    on('[data-t]', el => { if (toggle(+el.dataset.t)) keepScroll(growth); });
    on('[data-info]', el => {
      const c = CG.INV_BY[+el.dataset.info], on_ = P.sel.includes(c.id);
      const s = sheet(`<h3>${e(c.title)}</h3>${invInfoHTML(c)}<button class="btn ${on_ ? 'white' : 'solid'} block mt" id="tg">${on_ ? '取消選擇' : '想提升'}</button>`);
      s.querySelector('#tg').onclick = () => { if (toggle(c.id)) { close(); keepScroll(growth); } };
    });
    document.getElementById('fin').onclick = () => { P.phase = 'rate'; save(); growth(); };
  }
  function growthRate() {
    const P = S.prog, ok = P.sel.every(id => P.lv[id]);
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">有多想提升？</h2>
      <p class="muted small" style="margin:2px 0 0">也可以寫下想怎麼做、需要什麼支持（可不填）。</p>
      <div class="stack mt">${P.sel.map(id => { const c = CG.INV_BY[id], v = P.lv[id] || 0; return `
        <section class="gcard"><b class="serif" style="font-size:20px">${e(c.title)}</b>
          <div class="lvl" role="group" aria-label="${e(c.title)}想提升的程度">${[1, 2, 3, 4, 5].map(k => `<button class="${k <= v ? 'fill' : ''} ${k === v ? 'on' : ''}" data-lv="${id}" data-v="${k}" aria-label="${CG.GROW_LV[k]}"><i></i><span>${CG.GROW_LV[k]}</span></button>`).join('')}</div>
          ${c.id === CG.INV_LANG.id ? `<div class="langbox"><label class="lab" for="lg">哪一種語言？</label><input class="field" id="lg" value="${e(P.lang.name)}" placeholder="例如：英文、日文">
            <p class="lab" style="margin-top:12px">想加強哪些？</p><div class="row wrap">${CG.LANG_SKILLS.map(k => `<button class="opt ${P.lang.skills.includes(k) ? 'on' : ''}" data-sk="${k}">${k}</button>`).join('')}</div></div>` : ''}
          <textarea class="field" data-note="${id}" placeholder="想怎麼提升、需要什麼支持？" style="margin-top:12px;min-height:72px">${e(P.note[id] || '')}</textarea></section>`; }).join('')}</div>`,
      `<span class="grow"></span><button class="btn solid" id="fin" ${ok ? '' : 'disabled'}>完成</button>`);
    const keep = () => { document.querySelectorAll('[data-note]').forEach(t => { P.note[t.dataset.note] = t.value; }); const lg = document.getElementById('lg'); if (lg) P.lang.name = lg.value; save(); };
    document.querySelectorAll('textarea, #lg').forEach(t => t.addEventListener('input', keep));
    on('[data-lv]', el => { keep(); P.lv[el.dataset.lv] = +el.dataset.v; save(); keepScroll(growthRate); });
    on('[data-sk]', el => { keep(); const k = el.dataset.sk, n = P.lang.skills.indexOf(k); if (n >= 0) P.lang.skills.splice(n, 1); else P.lang.skills.push(k); save(); keepScroll(growthRate); });
    on('[data-back]', () => { keep(); P.phase = 'pick'; save(); growth(); });
    document.getElementById('fin').onclick = () => {
      keep();
      const items = P.sel.map(id => ({ id, lv: P.lv[id], note: (P.note[id] || '').trim() })).sort((a, b) => b.lv - a.lv);
      const d = { items };
      if (P.sel.includes(CG.INV_LANG.id)) d.lang = { name: P.lang.name.trim(), skills: CG.LANG_SKILLS.filter(k => P.lang.skills.includes(k)) };
      finish(d);
    };
  }

  /* ---------- 五年後的自己 ---------- */
  // 盤點資料：先用諮詢師連結帶的，沒有就找這台裝置上同一個案做過的結果
  function futureCtx() {
    if (S.cs.ctx) return S.cs.ctx;
    const mine = t => Object.values(store.s).filter(x => x.result && x.cs.t === t && x.cs.cn === S.cs.cn).sort((p, q) => q.result.at - p.result.at)[0];
    const v = mine('values'), i = mine('inventory'), j = mine('jobs'), ctx = {};
    if (v) { ctx.values = v.result.d.sel.map(id => CG.VALUES[id].name); if (v.result.d.unmet) ctx.unmet = v.result.d.unmet.map(id => CG.VALUES[id].name); }
    if (i) ctx.strengths = i.result.d.str.map(id => CG.INV_BY[id].title);
    if (j && j.result.d.disliked) ctx.dislikes = j.result.d.disliked.map(id => CG.JOB[id].name);
    return Object.keys(ctx).length ? ctx : null;
  }
  function future() {
    const P = S.prog, ctx = futureCtx(), Q = CG.FUTURE_QS.filter(q => q[0] !== 'review' || ctx), n = Q.length;
    if (P.i >= n) P.i = n - 1;
    if (!P.alloc) P.alloc = CG.FUTURE_ALLOC.map(() => 20);
    const [k, title, hint] = Q[P.i], yr = new Date().getFullYear() + 5, total = P.alloc.reduce((x, y) => x + y, 0);
    let field = '';
    if (k === 'review') field = `<div class="ctxbox">${CG.ctxHTML(ctx)}</div>`;
    else if (k === 'words') field = `<div class="stack">${P.words.map((w, j) => `<input class="field" data-w="${j}" maxlength="12" value="${e(w)}" placeholder="關鍵字 ${j + 1}" aria-label="關鍵字 ${j + 1}">`).join('')}</div>
      <p class="tiny muted mt" style="margin-bottom:8px">參考看看</p><div class="row wrap">${CG.FUTURE_TAGS.map(t => `<button class="opt ${P.words.includes(t) ? 'on' : ''}" data-tag="${t}">${t}</button>`).join('')}</div>`;
    else if (k === 'alloc') field = `<div class="allocbar" aria-hidden="true">${P.alloc.map((v, j) => v ? `<i style="flex:${v};background:${CG.FUTURE_ALLOC_COL[j]}"></i>` : '').join('')}</div>
      <p class="alloc-total ${total === 100 ? 'ok' : ''}">已分配 <b>${total}</b> / 100${total !== 100 ? `，${total < 100 ? '還差 ' + (100 - total) : '多了 ' + (total - 100)}` : ''}</p>
      <div class="stack">${CG.FUTURE_ALLOC.map((l, j) => `<div class="arow"><span class="adot" style="background:${CG.FUTURE_ALLOC_COL[j]}"></span><span class="grow">${l}</span>
        <button class="mini" data-al="${j}" data-d="-5" aria-label="${l}減 5">−</button><b class="aval">${P.alloc[j]}</b><button class="mini" data-al="${j}" data-d="5" aria-label="${l}加 5">＋</button></div>`).join('')}</div>`;
    else field = `<textarea class="field ftext" id="ft" aria-label="${title}" placeholder="慢慢寫，想到什麼都可以">${e(P.a[k] || '')}</textarea>`;
    view(`<div class="row"><span class="grow sec" style="margin:0">五年後的自己</span><span class="count"><b>${P.i + 1}</b> / ${n}</span></div>
      <div class="prog">${Q.map((x, j) => `<i class="${j <= P.i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="split"><section class="toolart bg-pink split-a futurecard" style="margin-top:0"><i class="cut"></i><i class="cut2"></i>
        <p class="tiny muted" style="margin:0" id="fy">${yr} 年${+P.age ? `・你 ${+P.age + 5} 歲` : ''}</p>
        <h2 class="serif">${title}</h2><p class="muted" style="margin:6px 0 0">${hint}</p></section>
      <div class="split-b">
        ${P.i === 0 ? `<div class="agebox" style="justify-content:flex-start;margin:0 0 14px"><label for="age">現在幾歲？（可不填）</label><input class="field" id="age" inputmode="numeric" maxlength="3" value="${e(P.age)}"></div>` : ''}
        ${field}</div></div>`,
      `${P.i > 0 ? `<button class="btn white" data-prev>上一題</button>` : ''}<span class="grow"></span><button class="btn solid" id="nx" ${k === 'alloc' && total !== 100 ? 'disabled' : ''}>${P.i < n - 1 ? '下一題' : '完成'}</button>`);
    const keep = () => {
      const t = document.getElementById('ft'); if (t) P.a[k] = t.value;
      document.querySelectorAll('[data-w]').forEach(i => { P.words[+i.dataset.w] = i.value; });
      const a = document.getElementById('age'); if (a) P.age = a.value.replace(/\D/g, '');
      save();
    };
    document.querySelectorAll('textarea, input.field').forEach(el => el.addEventListener('input', keep));
    const age = document.getElementById('age'); if (age) age.addEventListener('input', () => { document.getElementById('fy').textContent = `${yr} 年` + (+P.age ? `・你 ${+P.age + 5} 歲` : ''); });
    on('[data-tag]', el => {
      keep(); const t = el.dataset.tag, n_ = P.words.indexOf(t);
      if (n_ >= 0) P.words[n_] = ''; else { const j = P.words.findIndex(w => !w.trim()); if (j < 0) return toast('三個都填好了，先刪掉一個再選'); P.words[j] = t; }
      save(); keepScroll(future);
    });
    on('[data-al]', el => { const j = +el.dataset.al; P.alloc[j] = Math.max(0, Math.min(100, P.alloc[j] + +el.dataset.d)); save(); keepScroll(future); });
    on('[data-prev]', () => { keep(); P.i--; save(); future(); });
    document.getElementById('nx').onclick = async () => {
      keep();
      if (P.i < n - 1) { P.i++; save(); return future(); }
      const texts = ['day', 'work', 'people', 'proud', 'letter'];
      const filled = texts.filter(q => (P.a[q] || '').trim()).length + (P.words.some(w => w.trim()) ? 1 : 0);
      if (filled < 3 && !await CG.ask('還有很多題空著', '還是要先完成嗎？之後也可以重新做。', '先完成')) return;
      finish({ year: yr, age: +P.age || null, ctx: ctx || undefined, a: Object.fromEntries(texts.map(q => [q, (P.a[q] || '').trim()])), alloc: P.alloc.slice(), words: P.words.map(w => w.trim()).filter(Boolean) });
    };
  }

  /* ---------- 諮詢同意書與晤談前問卷 ---------- */
  function intake() {
    const P = S.prog, I = CG.INTAKE, v = P.v, pg = P.page;
    const field = ([k, label, type, req, opts, hint, other]) => {
      const id = 'q-' + k, R = req ? '<span class="req">必填</span>' : '';
      if (type === 'text') return `<div class="qf"><label class="lab" for="${id}">${label}${R}</label>${hint ? `<p class="qhint">${hint}</p>` : ''}<input class="field" id="${id}" data-k="${k}" value="${e(v[k] || '')}"></div>`;
      if (type === 'textarea') return `<div class="qf"><label class="lab" for="${id}">${label}${R}</label>${hint ? `<p class="qhint">${hint}</p>` : ''}<textarea class="field" id="${id}" data-k="${k}">${e(v[k] || '')}</textarea></div>`;
      if (type === 'scale') return `<div class="qf"><p class="lab">${label}${R}</p><div class="scale10" role="group" aria-label="${label}">${Array.from({ length: 10 }, (_, i) => `<button class="${+v[k] === i + 1 ? 'on' : ''}" data-sc="${k}" data-v="${i + 1}">${i + 1}</button>`).join('')}</div><div class="scale-ends"><span>幾乎沒有困擾</span><span>非常困擾</span></div></div>`;
      if (type === 'radio') { const isOther = v[k] && !opts.includes(v[k]);
        return `<div class="qf"><p class="lab">${label}${R}</p><div class="row wrap">${opts.map(o => `<button class="opt ${v[k] === o ? 'on' : ''}" data-r="${k}" data-v="${e(o)}">${e(o)}</button>`).join('')}${other ? `<button class="opt ${isOther || v[k + '_o'] ? 'on' : ''}" data-ro="${k}">其他</button>` : ''}</div>
          ${other && (isOther || v[k + '_o']) ? `<input class="field" style="margin-top:8px" data-other="${k}" value="${e(isOther ? v[k] : '')}" placeholder="請填寫" aria-label="${label}・其他">` : ''}</div>`; }
    };
    let body = '';
    if (pg === 0) body = `<p class="intro">${e(I.intro)}</p><h2 class="serif qh">第一部分｜諮詢同意書</h2><p class="muted small">開始諮詢之前，請閱讀以下說明：</p>
      <ol class="consent">${I.consent.map(([t, x]) => `<li><b>${t}</b><p>${e(x)}</p></li>`).join('')}</ol>
      <div class="qf"><p class="lab">同意聲明<span class="req">必填</span></p><label class="checkrow agree"><input type="checkbox" id="agree" ${v.agree ? 'checked' : ''}> ${e(I.agree)}</label></div>
      <div class="qf"><p class="lab">晤談錄音<span class="req">必填</span></p><div class="stack">${I.rec.map(o => `<button class="opt ${v.rec === o ? 'on' : ''}" data-r="rec" data-v="${e(o)}" style="text-align:left">${e(o)}</button>`).join('')}</div></div>
      <div class="qf"><label class="lab" for="q-sign">簽名<span class="req">必填</span></label><p class="qhint">請輸入您的全名，作為電子簽名。</p><input class="field signf" id="q-sign" data-k="sign" value="${e(v.sign || '')}" autocomplete="name"></div>
      <div class="qf"><label class="lab" for="q-date">簽署日期<span class="req">必填</span></label><input class="field" type="date" id="q-date" data-k="date" value="${e(v.date || '')}" style="max-width:220px"></div>`;
    else if (pg === 1) body = `<h2 class="serif qh">第二部分｜關於您</h2><p class="muted small">以下資料只用於了解您的背景，選填的題目可以略過。</p>${I.p2.map(field).join('')}`;
    else body = `<h2 class="serif qh">第三部分｜諮詢需求</h2><p class="muted small">寫下您想到的就好，不用完整。第一次晤談時，我們會再一起聊。</p>${I.p3.map(field).join('')}`;
    view(`<div class="row"><span class="grow sec" style="margin:0">諮詢同意書與晤談前問卷</span><span class="count"><b>${pg + 1}</b> / 3</span></div>
      <div class="prog">${[0, 1, 2].map(i => `<i class="${i <= pg ? 'on' : ''}"></i>`).join('')}</div><div class="qform">${body}</div>`,
      `${pg > 0 ? `<button class="btn white" data-prev>上一頁</button>` : ''}<span class="grow"></span><button class="btn solid" id="nx">${pg < 2 ? '下一頁' : '送出'}</button>`);
    const keep = () => {
      document.querySelectorAll('[data-k]').forEach(el => { v[el.dataset.k] = el.value; });
      document.querySelectorAll('[data-other]').forEach(el => { v[el.dataset.other] = el.value; });
      const a = document.getElementById('agree'); if (a) v.agree = a.checked;
      save();
    };
    document.querySelectorAll('input, textarea').forEach(el => el.addEventListener('input', keep));
    const ag = document.getElementById('agree'); if (ag) ag.addEventListener('change', keep);
    on('[data-r]', el => { keep(); const k = el.dataset.r; v[k] = el.dataset.v; delete v[k + '_o']; save(); keepScroll(intake); });
    on('[data-ro]', el => { keep(); const k = el.dataset.ro; v[k + '_o'] = 1; if (CG.INTAKE.p2.find(f => f[0] === k)[4].includes(v[k])) v[k] = ''; save(); keepScroll(intake); });
    on('[data-sc]', el => { keep(); v[el.dataset.sc] = +el.dataset.v; save(); keepScroll(intake); });
    on('[data-prev]', () => { keep(); P.page--; save(); intake(); });
    document.getElementById('nx').onclick = () => {
      keep();
      const fields = pg === 0 ? [] : (pg === 1 ? I.p2 : I.p3);
      const miss = pg === 0 ? [!v.agree && '同意聲明', !v.rec && '晤談錄音', !(v.sign || '').trim() && '簽名', !v.date && '簽署日期'].filter(Boolean)
        : fields.filter(f => f[3] && !String(v[f[0]] || '').trim()).map(f => f[1].replace(/？.*$/, '？'));
      if (miss.length) return toast('還有必填的題目：' + miss[0]);
      if (pg < 2) { P.page++; save(); return intake(); }
      const out = { sign: v.sign.trim(), date: v.date, rec: v.rec, agree: true };
      I.p2.concat(I.p3).forEach(([k]) => { if (v[k] !== undefined && String(v[k]).trim() !== '') out[k] = typeof v[k] === 'string' ? v[k].trim() : v[k]; });
      finish(out);
    };
  }

  /* ---------- 晤談回饋／結案回饋 ---------- */
  function form() {
    const P = S.prog, v = P.v, pages = CG.FORMS[S.cs.t], pg = P.page, page = pages[pg], T = CG.TOOLS[S.cs.t];
    const sub = x => String(x || '').replace(/\{by\}/g, byRaw());
    const field = ([k, label, type, req, opts, hint, ends, explain]) => {
      const id = 'q-' + k, R = req ? '<span class="req">必填</span>' : '', L = e(sub(label));
      const H = hint ? `<p class="qhint">${e(sub(hint))}</p>` : '';
      const X = explain ? `<ul class="explain">${explain.map(x => `<li>${e(sub(x))}</li>`).join('')}</ul>` : '';
      if (type === 'textarea') return `<div class="qf"><label class="lab" for="${id}">${L}${R}</label>${H}<textarea class="field" id="${id}" data-k="${k}">${e(v[k] || '')}</textarea></div>`;
      if (type === 'scale') return `<div class="qf"><p class="lab">${L}${R}</p>${H}<div class="scale10" role="group" aria-label="${L}">${Array.from({ length: 10 }, (_, i) => `<button class="${+v[k] === i + 1 ? 'on' : ''}" data-sc="${k}" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>${ends ? `<div class="scale-ends"><span>${e(ends[0])}</span><span>${e(ends[1])}</span></div>` : ''}</div>`;
      if (type === 'radio') return `<div class="qf"><p class="lab">${L}${R}</p>${X}${H}<div class="row wrap">${opts.map(o => `<button class="opt ${v[k] === o ? 'on' : ''}" data-r="${k}" data-v="${e(o)}">${e(o)}</button>`).join('')}</div></div>`;
      return '';
    };
    const n = pages.length;
    view(`<div class="row"><span class="grow sec" style="margin:0">${T.name}</span>${n > 1 ? `<span class="count"><b>${pg + 1}</b> / ${n}</span>` : ''}</div>
      ${n > 1 ? `<div class="prog">${pages.map((_, i) => `<i class="${i <= pg ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="qform">${page.title ? `<h2 class="serif qh">${e(sub(page.title))}</h2>` : ''}${page.note ? `<p class="muted small">${e(sub(page.note))}</p>` : ''}${page.qs.map(field).join('')}</div>`,
      `${pg > 0 ? `<button class="btn white" data-prev>上一頁</button>` : ''}<span class="grow"></span><button class="btn solid" id="nx">${pg < n - 1 ? '下一頁' : '送出'}</button>`);
    const keep = () => { document.querySelectorAll('[data-k]').forEach(el => { v[el.dataset.k] = el.value; }); save(); };
    document.querySelectorAll('textarea').forEach(el => el.addEventListener('input', keep));
    on('[data-r]', el => { keep(); v[el.dataset.r] = el.dataset.v; save(); keepScroll(form); });
    on('[data-sc]', el => { keep(); v[el.dataset.sc] = +el.dataset.v; save(); keepScroll(form); });
    on('[data-prev]', () => { keep(); P.page--; save(); form(); });
    document.getElementById('nx').onclick = () => {
      keep();
      const miss = page.qs.filter(q => q[3] && !String(v[q[0]] ?? '').trim());
      if (miss.length) return toast('還有必填的題目：' + sub(miss[0][1]));
      if (pg < n - 1) { P.page++; save(); return form(); }
      const out = {}; pages.forEach(p => p.qs.forEach(([k]) => { if (v[k] !== undefined && String(v[k]).trim() !== '') out[k] = typeof v[k] === 'string' ? v[k].trim() : v[k]; }));
      finish(out);
    };
  }

  /* ---------- 家庭圖 ---------- */
  function family() {
    const P = S.prog;
    if (P.phase === 'reflect') return familyReflect();
    const has = rel => P.people.some(p => p.rel === rel);
    view(`<div class="row"><span class="grow sec" style="margin:0">家庭圖</span></div>
      <h2 class="serif" style="font-size:28px">畫出你的家人</h2>
      <p class="muted small" style="margin:2px 0 0">按下面的按鈕加入家人，點卡片可以寫他做什麼工作、對你有什麼影響。</p>
      <div class="split mt fam-split"><div class="split-a">${CG.famTree(P.people, P.sel)}</div>
      <div class="split-b"><p class="sec">加入家人</p>
        <div class="row wrap">${CG.FAM_RELS.map(([rel, gen, grp, one]) => `<button class="opt addrel" data-add="${rel}" ${one && has(rel) ? 'disabled' : ''}>＋${rel}</button>`).join('')}</div>
        <p class="sec mt">已加入</p>
        <div class="stack">${P.people.map(p => `<button class="listrow fam-item" data-p="${p.id}"><span class="grow"><b>${e(p.rel)}${p.name ? ' ' + e(p.name) : ''}</b><br><span class="tiny muted">${e(p.job || '還沒寫工作')}${p.infl ? '・' + e(p.infl.slice(0, 18)) : ''}</span></span>${IC.next}</button>`).join('')}</div></div></div>`,
      `<span class="count grow">${P.people.length - 1} 位家人</span><button class="btn solid" id="nx" ${P.people.length > 1 ? '' : 'disabled'}>下一步</button>`);
    on('[data-add]', el => {
      const [rel, gen, grp] = CG.FAM_RELS.find(r => r[0] === el.dataset.add);
      const p = { id: P.seq++, rel: rel === '其他重要的人' ? '' : rel, gen, grp, name: '', job: '', infl: '', feel: null, passed: false };
      P.people.push(p); save(); keepScroll(family); editPerson(p.id, rel === '其他重要的人');
    });
    on('[data-p]', el => editPerson(+el.dataset.p));
    document.querySelectorAll('.fnode').forEach(n => n.addEventListener('keydown', ev => { if (ev.key === 'Enter') editPerson(+n.dataset.p); }));
    document.getElementById('nx').onclick = () => { P.phase = 'reflect'; P.sel = null; save(); family(); };
  }
  function editPerson(id, askRel) {
    const P = S.prog, p = P.people.find(x => x.id === id), me = p.grp === 'me', needSex = !CG.FAM_SEX[p.rel] || askRel;
    P.sel = id; save(); keepScroll(family);
    const s = sheet(`<h3>${me ? '我' : e(p.rel || '其他重要的人')}</h3>
      ${askRel ? `<label class="lab" for="fr">他是你的？</label><input class="field" id="fr" maxlength="8" value="${e(p.rel)}" placeholder="例如：好朋友、表哥、老師、前主管">
        <label class="lab mt">在家庭圖的哪一層？</label><div class="row wrap">${[[-2, '祖父母輩'], [-1, '父母輩'], [0, '我這一代'], [1, '子女輩']].map(([g, l]) => `<button class="opt ${p.gen === g ? 'on' : ''}" data-gen="${g}">${l}</button>`).join('')}</div>` : ''}
      ${me ? '' : `<label class="lab ${askRel ? 'mt' : ''}" for="fn2">名字或暱稱（可不填）</label><input class="field" id="fn2" maxlength="8" value="${e(p.name)}">`}
      ${needSex ? `<label class="lab ${me || askRel ? '' : 'mt'}">性別（畫正式家系圖用）</label><div class="row wrap">${[['m', '男'], ['f', '女']].map(([k, l]) => `<button class="opt ${p.sex === k ? 'on' : ''}" data-sex="${k}">${l}</button>`).join('')}</div>` : ''}
      <label class="lab mt" for="fa">${me ? '年齡' : '年齡（可不填）'}</label><input class="field" id="fa" inputmode="numeric" maxlength="3" value="${e(p.age || '')}" style="max-width:120px">
      <label class="lab mt" for="fj">${me ? '我現在的工作或狀態' : '他做什麼工作？'}</label><input class="field" id="fj" maxlength="20" value="${e(p.job)}" placeholder="${me ? '例如：產品設計、學生、待業中' : '例如：老師、開小吃店、家管'}">
      ${me ? '' : `<label class="lab mt" for="fi">他對你的工作選擇，有什麼期待或影響？</label><textarea class="field" id="fi" maxlength="120" style="min-height:76px" placeholder="例如：希望我考公職、常說做自己喜歡的就好">${e(p.infl)}</textarea>
      <label class="lab mt">和你的關係</label><div class="row wrap">${CG.FAM_FEEL.map((f, i) => `<button class="opt ${p.feel === i ? 'on' : ''}" data-feel="${i}">${f}</button>`).join('')}</div>
      <label class="checkrow mt"><input type="checkbox" id="fp" ${p.passed ? 'checked' : ''}> 已過世</label>`}
      <button class="btn solid block mt" id="ok">好了</button>
      ${me ? '' : '<p class="center"><button class="linkbtn" id="rm" style="color:var(--accent)">移除這位家人</button></p>'}`);
    let gen = p.gen;
    s.querySelectorAll('[data-sex]').forEach(b => b.onclick = () => { p.sex = b.dataset.sex; s.querySelectorAll('[data-sex]').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelectorAll('[data-feel]').forEach(b => b.onclick = () => { p.feel = p.feel === +b.dataset.feel ? null : +b.dataset.feel; s.querySelectorAll('[data-feel]').forEach(x => x.classList.toggle('on', +x.dataset.feel === p.feel)); });
    s.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => { gen = +b.dataset.gen; s.querySelectorAll('[data-gen]').forEach(x => x.classList.toggle('on', x === b)); });
    const v = q => { const el = s.querySelector(q); return el ? el.value.trim() : ''; };
    s.querySelector('#ok').onclick = () => {
      if (askRel) { p.rel = v('#fr') || '重要的人'; p.gen = gen; }
      if (!me) { p.name = v('#fn2'); p.infl = v('#fi'); p.passed = s.querySelector('#fp').checked; }
      p.job = v('#fj'); p.age = v('#fa').replace(/\D/g, ''); P.sel = null; save(); close(); keepScroll(family);
    };
    const rm = s.querySelector('#rm'); if (rm) rm.onclick = () => { P.people = P.people.filter(x => x.id !== id); P.sel = null; save(); close(); keepScroll(family); };
    s.querySelector('.scrim').onclick = () => { P.sel = null; save(); close(); keepScroll(family); };
  }
  function familyReflect() {
    const P = S.prog;
    view(`${backBtn()}<h2 class="serif" style="font-size:28px">看著這張圖</h2>
      <p class="muted small" style="margin:2px 0 0">想到什麼就寫什麼，不用每題都寫。</p>
      <div class="split mt"><div class="split-a">${CG.famTree(P.people)}</div>
      <div class="split-b stack">${CG.FAM_QS.map((q, i) => `<div><label class="lab" for="fq${i}">${q}</label><textarea class="field" id="fq${i}" data-q="${i}">${e(P.q[i])}</textarea></div>`).join('')}</div></div>`,
      `<span class="grow"></span><button class="btn solid" id="fin">完成</button>`);
    const keep = () => { document.querySelectorAll('[data-q]').forEach(t => { P.q[+t.dataset.q] = t.value; }); save(); };
    document.querySelectorAll('[data-q]').forEach(t => t.addEventListener('input', keep));
    on('[data-back]', () => { keep(); P.phase = 'draw'; save(); family(); });
    document.getElementById('fin').onclick = () => { keep(); finish({ people: P.people.map(p => Object.assign({}, p)), q: P.q.map(x => x.trim()) }); };
  }

  /* ---------- 奧德賽計畫 ---------- */
  function odyssey() {
    const P = S.prog, i = P.tab, R = CG.ODYSSEY[i], pl = P.plans[i];
    view(`<div class="row"><span class="grow sec" style="margin:0">奧德賽計畫</span><span class="count"><b>${i + 1}</b> / 3</span></div>
      <div class="tabs" style="margin-top:10px">${CG.ODYSSEY.map((x, k) => `<button class="tab ${k === i ? 'on' : ''}" data-tab="${k}">${x.short}</button>`).join('')}</div>
      <div class="split mt"><div class="split-a"><section class="toolart bg-${['sage', 'sky', 'pink'][i]}" style="margin-top:0"><i class="cut"></i>
        <p class="tiny muted" style="margin:0">${R.short}｜${R.title}</p><h2 class="serif" style="font-size:24px">${R.sum}</h2>
        <p class="small muted" style="margin:6px 0 0">${R.ask}</p></section>
        <label class="lab mt" for="on">幫這條路取個名字</label><input class="field" id="on" maxlength="30" value="${e(pl.name)}" placeholder="例如：在花蓮開一間小書店">
        <p class="sec mt">四個儀表</p>
        <div class="stack">${CG.ODY_GAUGES.map(([k, l]) => `<div class="slide"><div class="hd"><label for="g-${k}">${l}</label><span class="val" id="gv-${k}">${pl.g[k]}</span></div>${slider('g-' + k, pl.g[k], l, k)}</div>`).join('')}</div></div>
      <div class="split-b"><p class="sec">接下來五年</p>
        <div class="stack">${pl.years.map((y, k) => `<div><label class="lab" for="y${k}">第 ${k + 1} 年</label><textarea class="field yr" id="y${k}" data-y="${k}" maxlength="200" placeholder="會在哪裡、做什麼、和誰一起、正在累積什麼？">${e(y)}</textarea></div>`).join('')}</div>
        <p class="sec mt">想問自己的</p>
        <div class="stack">${CG.ODY_QS.map((q, k) => `<div><label class="lab" for="q${k}">${q}</label><textarea class="field yr" id="q${k}" data-q="${k}" maxlength="200">${e(pl.q[k])}</textarea></div>`).join('')}</div></div></div>`,
      `${i > 0 ? `<button class="btn white" data-prev>上一個</button>` : ''}<span class="grow"></span><button class="btn solid" id="nx">${i < 2 ? '下一個：' + CG.ODYSSEY[i + 1].short : '完成'}</button>`);
    const keep = () => {
      pl.name = document.getElementById('on').value;
      document.querySelectorAll('[data-y]').forEach(t => { pl.years[+t.dataset.y] = t.value; });
      document.querySelectorAll('[data-q]').forEach(t => { pl.q[+t.dataset.q] = t.value; });
      save();
    };
    document.querySelectorAll('input.field, textarea').forEach(el => el.addEventListener('input', keep));
    document.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => { pl.g[r.dataset.i] = +r.value; document.getElementById('gv-' + r.dataset.i).textContent = r.value; save(); }));
    on('[data-tab]', el => { keep(); P.tab = +el.dataset.tab; save(); odyssey(); });
    on('[data-prev]', () => { keep(); P.tab--; save(); odyssey(); });
    document.getElementById('nx').onclick = async () => {
      keep();
      if (i < 2) { P.tab++; save(); return odyssey(); }
      const empty = P.plans.map((x, k) => (!x.name.trim() && !x.years.some(y => y.trim())) ? CG.ODYSSEY[k].short : '').filter(Boolean);
      if (empty.length && !await CG.ask(`${empty.join('、')}還沒寫`, '還是要先完成嗎？之後也可以重新做。', '先完成')) return;
      finish({ plans: P.plans.map(x => ({ name: x.name.trim(), years: x.years.map(y => y.trim()), g: Object.assign({}, x.g), q: x.q.map(q => q.trim()) })) });
    };
  }

  /* ---------- 人生彩虹輪 ---------- */
  // 依年齡判斷每個階段是走過、現在還是未來
  const stageStatus = (age, j) => { if (!age) return ''; const [, a1, a2] = CG.RAINBOW_STAGES[j]; return age > (a2 === 80 ? 200 : a2) ? 'past' : age >= a1 ? 'now' : 'future'; };
  const ST_LABEL = { past: '走過了・填實際', now: '現在', future: '還沒到・填希望' };
  function rainbowIntro() {
    const P = S.prog, demo = { child: [3, 2, 1, 1, 1], student: [3, 3, 1, 0, 0], leisure: [1, 2, 1, 2, 3], citizen: [0, 1, 1, 2, 2], worker: [0, 1, 3, 3, 1], home: [0, 0, 2, 3, 2] };
    view(`<div class="row"><span class="grow sec" style="margin:0">人生彩虹輪</span></div>
      <h2 class="serif" style="font-size:28px">怎麼看這道彩虹？</h2>
      <div class="split mt"><div class="split-a chartbox"><div class="card">${CG.rainbow(demo, 35)}<p class="center tiny muted" style="margin:0">示範圖</p></div></div>
      <div class="split-b"><ol class="steps rsteps">
        <li><b>每一圈顏色是一個角色</b><br><span class="muted small">子女、學生、休閒者、公民、工作者、持家者。</span></li>
        <li><b>從左到右是年齡</b><br><span class="muted small">左邊是出生，右邊是 80 歲以後，分成五個人生階段。</span></li>
        <li><b>顏色越深，投入越多</b><br><span class="muted small">投入指的是花在這個角色上的時間和心力。</span></li>
        <li><b>走過的填實際，還沒到的填希望</b><br><span class="muted small">接下來會一個角色一個角色問你。</span></li></ol>
        <div class="agebox" style="justify-content:flex-start;margin-top:8px"><label for="age">你現在幾歲？</label><input class="field" id="age" inputmode="numeric" maxlength="3" value="${e(P.age)}" placeholder="例如 32"></div></div></div>`,
      `<span class="grow"></span><button class="btn solid" id="nx">開始填</button>`);
    document.getElementById('nx').onclick = () => { P.age = document.getElementById('age').value.replace(/\D/g, '').slice(0, 3); P.phase = 'role'; P.r = 0; save(); rainbow(); };
  }
  function rainbowRole() {
    const P = S.prog, R = CG.RAINBOW_ROLES, [k, n, col] = R[P.r], age = +P.age || 0;
    view(`<div class="row"><span class="grow sec" style="margin:0">人生彩虹輪</span><span class="count"><b>${P.r + 1}</b> / ${R.length}</span></div>
      <div class="prog">${R.map((x, j) => `<i class="${j <= P.r ? 'on' : ''}"></i>`).join('')}</div>
      <div class="split"><div class="split-a chartbox"><div id="rb">${CG.rainbow(P.lv, age, k)}</div></div>
      <div class="split-b"><h2 class="serif" style="font-size:28px"><i class="rdot big" style="background:${col}"></i>作為「${n}」</h2>
        <p class="muted small" style="margin:2px 0 12px">${CG.RAINBOW_DESC[k]}。在每個階段，你投入多少？</p>
        <div class="stack">${CG.RAINBOW_STAGES.map(([sn, a1, a2], j) => { const st = stageStatus(age, j), v = P.lv[k][j]; return `
          <div class="rstage ${st}"><div class="rs-hd"><b>${sn}</b><span class="tiny muted">${a1}${a2 === 80 ? ' 歲以後' : '–' + a2 + ' 歲'}</span>${st ? `<span class="rs-tag ${st}">${ST_LABEL[st]}</span>` : ''}</div>
            <div class="seg4" role="group" aria-label="${n}・${sn}">${CG.RAINBOW_LV.map((l, x) => `<button class="${x === v ? 'on' : ''}" data-j="${j}" data-v="${x}" style="--c:${col}">${l}</button>`).join('')}</div></div>`; }).join('')}</div></div></div>`,
      `<button class="btn white" data-prev>上一步</button><span class="grow"></span><button class="btn solid" id="nx">${P.r < R.length - 1 ? '下一個：' + R[P.r + 1][1] : '看看整道彩虹'}</button>`);
    on('[data-j]', el => { P.lv[k][+el.dataset.j] = +el.dataset.v; save(); keepScroll(rainbowRole); });
    on('[data-prev]', () => { if (P.r > 0) P.r--; else P.phase = 'intro'; save(); rainbow(); });
    document.getElementById('nx').onclick = () => { if (P.r < R.length - 1) P.r++; else P.phase = 'map'; save(); rainbow(); };
  }
  function rainbow() {
    const P = S.prog;
    if (P.phase === 'intro') return rainbowIntro();
    if (P.phase === 'role') return rainbowRole();
    if (P.phase === 'focus') {
      view(`${backBtn()}<h2 class="serif" style="font-size:28px">最想調整哪個角色？</h2>
        <p class="muted small">最多選 2 個。</p>
        <div class="row wrap mt">${CG.RAINBOW_ROLES.map(([k, n, col]) => `<button class="opt ${P.focus.includes(k) ? 'on' : ''}" data-f="${k}"><i class="rdot" style="background:${col}"></i>${n}</button>`).join('')}</div>
        <label class="lab mt" for="fn">想寫點什麼嗎？（可不填）</label>
        <textarea class="field" id="fn" placeholder="例如：想把更多時間留給哪個角色">${e(P.fnote)}</textarea>`,
        `<button class="btn solid block" id="fin">完成</button>`);
      on('[data-back]', () => { P.phase = 'map'; save(); rainbow(); });
      on('[data-f]', el => {
        const k = el.dataset.f, n = P.focus.indexOf(k); P.fnote = document.getElementById('fn').value;
        if (n >= 0) P.focus.splice(n, 1); else if (P.focus.length < 2) P.focus.push(k); else return toast('最多 2 個');
        save(); rainbow();
      });
      document.getElementById('fin').onclick = () => { P.fnote = document.getElementById('fn').value.trim(); finish({ age: +P.age || null, lv: P.lv, focus: P.focus, fnote: P.fnote }); };
      return;
    }
    const age = +P.age || 0, cur = age ? CG.RAINBOW_STAGES.findIndex(st => age >= st[1] && age <= (st[2] === 80 ? 200 : st[2])) : -1;
    view(`<div class="row"><span class="grow sec" style="margin:0">人生彩虹輪</span></div>
      ${backBtn()}<h2 class="serif" style="font-size:28px">你的人生彩虹</h2>
      <p class="muted small" style="margin:2px 0 0">想調整的話，點格子就會換一級：沒有 → 一點 → 中等 → 很多。</p>
      <div class="split mt"><div class="split-a chartbox"><div id="rb">${CG.rainbow(P.lv, age)}</div>
        <div class="agebox"><label for="age">你現在幾歲？</label><input class="field" id="age" inputmode="numeric" maxlength="3" value="${e(P.age)}" placeholder="例如 32"></div></div>
      <div class="split-b"><div class="rgrid" role="grid">
        <div class="rg-row rg-hd"><span></span>${CG.RAINBOW_STAGES.map((st, j) => `<span class="${j === cur ? 'cur' : ''}">${st[0]}<small>${st[1]}–${st[2] === 80 ? '' : st[2]}</small></span>`).join('')}</div>
        ${CG.RAINBOW_ROLES.map(([k, n, col]) => `<div class="rg-row"><span class="rg-role"><i class="rdot" style="background:${col}"></i>${n}</span>
          ${P.lv[k].map((v, j) => `<button class="rg-cell lv${v} ${j === cur ? 'cur' : ''}" data-k="${k}" data-j="${j}" style="--c:${col}" aria-label="${n}・${CG.RAINBOW_STAGES[j][0]}：${CG.RAINBOW_LV[v]}">${'<i></i>'.repeat(3)}</button>`).join('')}</div>`).join('')}
      </div></div></div>`,
      `<button class="btn solid block" id="nx">下一步</button>`);
    on('[data-k]', el => {
      const k = el.dataset.k, j = +el.dataset.j; P.lv[k][j] = (P.lv[k][j] + 1) % 4; save();
      el.className = `rg-cell lv${P.lv[k][j]} ${j === cur ? 'cur' : ''}`; el.setAttribute('aria-label', el.getAttribute('aria-label').replace(/：.*/, '：' + CG.RAINBOW_LV[P.lv[k][j]]));
      document.getElementById('rb').innerHTML = CG.rainbow(P.lv, age);
    });
    document.getElementById('age').addEventListener('change', ev => { P.age = ev.target.value.replace(/\D/g, '').slice(0, 3); save(); keepScroll(rainbow); });
    on('[data-back]', () => { P.phase = 'role'; P.r = CG.RAINBOW_ROLES.length - 1; save(); rainbow(); });
    document.getElementById('nx').onclick = () => { P.age = document.getElementById('age').value.replace(/\D/g, ''); P.phase = 'focus'; save(); rainbow(); };
  }

  /* ---------- 完成 / 結果 ---------- */
  const resultLink = async r => location.origin + location.pathname + '#r=' + await CG.pack(r);

  function done() {
    const r = S.result;
    if (!r.by) r.by = S.cs.by;
    view(`<div class="noprint donehead"><div class="done-ic">${IC.check}</div>
        <h1 class="serif center" style="font-size:30px">完成了，謝謝你</h1>
        <p class="center muted small">這是你的結果，可以存下來，也可以傳給${by()}。</p></div>
      <div class="split donesplit"><div class="split-a"><div class="frame" id="work">${CG.renderResult(r)}</div></div>
      <div class="split-b noprint">
        ${S.sent ? `<p class="sentnote small muted">${IC.check} 已傳給${by()}・${CG.fmtDate(S.sent)}</p>`
        : `<label class="lab" for="note">想對${by()}說的話（可不填）</label>
        <textarea class="field" id="note" placeholder="做的時候有什麼感覺或發現？">${e(r.note || '')}</textarea>`}
        ${privacy()}
        <div class="stack deskonly mt"><button class="btn solid block" data-sd>${IC.send}${S.sent ? '再傳一次' : '傳給' + by()}</button><button class="btn white block" data-sv>${IC.save}存下來</button></div>
        <p class="center"><button class="linkbtn" id="redo">重新做一次</button></p>
      </div></div>`,
      `<button class="btn white" data-sv>${IC.save}存下來</button><button class="btn solid grow" data-sd>${IC.send}${S.sent ? '再傳一次' : '傳給' + by()}</button>`);
    document.body.classList.add('has-desk-cta');
    const keepNote = () => { const n = document.getElementById('note'); if (n) { r.note = n.value.trim(); save(); } };
    const n = document.getElementById('note'); if (n) n.addEventListener('input', keepNote);
    on('[data-sv]', () => { keepNote(); saveSheet(r); });
    on('[data-sd]', () => { keepNote(); sendSheet(r); });
    document.getElementById('redo').onclick = async () => {
      if (!await CG.ask('要重新做一次嗎？', '目前的結果會被取代。', '重新做')) return;
      S.result = null; S.sent = null; S.prog = initProg(S.cs.t); save(); run();
    };
  }

  function sheet(html) {
    close();
    const s = document.createElement('div'); s.id = 'sh';
    s.innerHTML = `<button class="scrim" aria-label="關閉"></button><div class="sheet" role="dialog">${html}</div>`;
    document.body.appendChild(s); s.querySelector('.scrim').onclick = close;
    return s;
  }
  const close = () => { const s = document.getElementById('sh'); if (s) s.remove(); };

  async function copy(txt) {
    try { await navigator.clipboard.writeText(txt); toast('已複製'); }
    catch (x) { toast('無法自動複製，請長按連結複製'); }
  }
  const lineUrl = txt => 'https://line.me/R/share?text=' + encodeURIComponent(txt);

  async function sendSheet(r) {
    const link = await resultLink(r), T = CG.TOOLS[r.t];
    const msg = `${byRaw()}您好，這是我的「${T.name}」結果：\n${link}`;
    const shareBlock = `<div class="stack mt"><a class="btn solid block" href="${lineUrl(msg)}" target="_blank" rel="noopener">用 LINE 傳連結</a>
      <button class="btn white block" id="cp">複製連結</button></div>
      <p class="tiny muted mt">連結裡就是你的結果，請只傳給${by()}。</p>`;
    if (!S.cs.e) {
      const s = sheet(`<h3>傳給${by()}</h3><p class="muted small">用 LINE 把連結傳給${by()}就好了。</p>${shareBlock}`);
      const mark = () => { S.sent = Date.now(); save(); done(); };
      s.querySelector('#cp').onclick = () => { copy(link); mark(); };
      s.querySelector('a.btn').addEventListener('click', mark);
      return;
    }
    const s = sheet(`<div class="center" id="st"><span class="spin"></span><p class="muted small">傳送中…</p></div>`);
    const body = JSON.stringify({ id: r.id, cn: r.cn, n: r.n, tool: T.name, summary: CG.summary(r.t, r.d), note: r.note || '', link });
    // 先用一般請求送出，能讀到回覆「ok」就確定送到了；讀不到時再補送一次，並改用連結當備援
    let sure = false;
    try { const res = await fetch(S.cs.e, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }); sure = (await res.text()).trim() === 'ok'; } catch (x) {}
    if (!sure) { try { await fetch(S.cs.e, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }); } catch (x) {} }
    S.sent = Date.now(); save(); done();
    if (sure) {
      const note = `${byRaw()}您好，我完成「${T.name}」了，結果已經傳給你。`;
      sheet(`<div class="center"><div class="done-ic">${IC.check}</div><h3>已傳給${by()}</h3></div>
        <p class="muted small center">想跟${by()}說一聲的話：</p>
        <div class="stack mt"><a class="btn white block" href="${lineUrl(note)}" target="_blank" rel="noopener">用 LINE 告訴${by()}</a></div>`);
      return;
    }
    const s2 = sheet(`<h3>傳給${by()}</h3><p class="muted small">網路有點不穩，為了保險，請用 LINE 把連結傳給${by()}。</p>${shareBlock}`);
    s2.querySelector('#cp').onclick = () => copy(link);
  }

  function saveSheet(r) {
    const s = sheet(`<h3>存下來</h3><div class="stack">
      <button class="btn solid block" id="img">存成圖片</button>
      <button class="btn white block" id="pdf">存成 PDF</button>
      <button class="btn white block" id="lk">複製結果連結</button></div>
      <p class="tiny muted mt">這台裝置也會自動保留，之後打開同一個連結就看得到。</p>`);
    s.querySelector('#pdf').onclick = () => { close(); setTimeout(() => window.print(), 200); };
    s.querySelector('#lk').onclick = async () => copy(await resultLink(r));
    s.querySelector('#img').onclick = async ev => {
      const b = ev.currentTarget; b.innerHTML = '<span class="spin"></span>'; b.disabled = true;
      try { await saveImage(r); close(); } catch (x) { b.textContent = '存成圖片'; b.disabled = false; toast('圖片沒有存成功，可以改用 PDF'); }
    };
  }

  function loadScript(src) {
    return new Promise((res, rej) => { if (window.html2canvas) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function saveImage(r) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await document.fonts.ready;
    const canvas = await window.html2canvas(document.getElementById('work'), { scale: 2, backgroundColor: '#FFFDF8', useCORS: true });
    const name = `生涯探索-${CG.TOOLS[r.t].name}-${CG.fmtDate(r.at).replace(/\//g, '')}.png`;
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file] }); return; } catch (x) { if (x.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* 結果連結（唯讀） */
  function showShared(r) {
    S = { cs: { id: r.id, t: r.t, n: r.n, by: r.by }, result: r };
    view(`<p class="sec">CAREER EXPLORATION ・ 生涯探索</p><div class="sharedwrap"><div class="frame" id="work">${CG.renderResult(r)}</div></div>`,
      `<button class="btn white grow" id="sv">${IC.save}存下來</button>`);
    document.getElementById('sv').onclick = () => saveSheet(r);
  }

  // 同一個分頁打開另一條連結時（只換了 # 後面），重新載入對應畫面
  window.addEventListener('hashchange', () => { close(); S = null; document.body.classList.remove('has-desk-cta'); start(); });
  start();
})();
