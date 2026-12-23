'use strict';
/* 画面: 内見のチェックシート
   ・見に行く部屋の呼び名を足す → 部屋ごとにシートを重ねて開き、□に印とメモ（端末の中だけ・api.save('props')）
   ・「シートを見る（記録しない）」は印をつけない見るだけのシート
   ・印の数や割合は出さない（SPEC_COMMON：点数化・達成率を出さない）
   ・保存の形 props = [{ id, name, ticks:{ 行のkey:1 }, memo, marks:{ 条件のid:'o'|'t'|'x' } }]（marks は「わたしの条件」の画面が使う） */
(function(){
  function newId(){ return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  var MARK = { o:'○', t:'△', x:'×' };
  function sheetFileName(){
    var d = new Date();
    return 'heya-sheet-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.txt';
  }
  /* 1まいの文字: 部屋の呼び名・確かめた行・メモ・条件ごとの印。点数や割合は出さない */
  function sheetText(api, prop){
    var U = window.HEYA_UI, S = U.D.sheet, T = api.T;
    var L = [];
    L.push(prop.name);
    L.push(T('app.name'));
    L.push('');
    L.push(T('screen.naiken.exportChecked'));
    var any = false;
    S.rows.forEach(function(r){
      if(prop.ticks && prop.ticks[r.key]){ any = true; L.push('・' + (r.star ? '★ ' : '') + U.tx(r, 'check', api)); }
    });
    if(!any) L.push(T('screen.naiken.exportNone'));
    L.push('');
    L.push(T('screen.naiken.exportMemo'));
    L.push(prop.memo && String(prop.memo).trim() ? String(prop.memo).trim() : T('screen.naiken.exportNone'));
    var J = api.load('joken', null) || {};
    var items = (J.must || []).map(function(it){ return { it: it, must: true }; }).concat((J.want || []).map(function(it){ return { it: it, must: false }; }));
    L.push('');
    L.push(T('screen.naiken.exportJoken'));
    if(!items.length) L.push(T('screen.naiken.exportNone'));
    items.forEach(function(x){
      var v = (prop.marks && prop.marks[x.it.id]) || '';
      L.push('・' + (x.must ? '◆ ' : '') + x.it.text + '　' + (MARK[v] || T('screen.naiken.exportNoMark')));
    });
    L.push('');
    L.push(T('screen.naiken.exportFoot'));
    return L.join('\r\n') + '\r\n';
  }

  /* 2つの部屋を横に並べて、条件の○△×を見比べる(2026-12-23)。読むだけ(印は「条件」の画面でつける)。点数・順位・おすすめは出さない */
  function openCompare(api){
    var U = window.HEYA_UI;
    var ia = 0, ib = 1;
    var ov = U.overlay(api, 'pair-ov');
    U.mount(ov, api, function(api){
      var box = api.el('div', 'pair-box');
      var h = api.el('h2', 'scr-title', api.T('screen.naiken.pairH'));
      h.setAttribute('tabindex', '-1');
      box.appendChild(h);
      box.appendChild(api.el('p', 'hint', api.T('screen.naiken.pairLead')));
      var props = api.load('props', []) || [];
      var J = api.load('joken', null) || {};
      var must = Array.isArray(J.must) ? J.must : [], items = must.concat(Array.isArray(J.want) ? J.want : []);
      var out = api.el('div', 'pair-out');
      function pick(label, id, cur, set){
        var f = api.el('div', 'field');
        f.setAttribute('data-nodirty', '1');
        var lb = api.el('label', '', label);
        var s = document.createElement('select');
        s.id = id; lb.setAttribute('for', id);
        props.forEach(function(p, i){ var o = document.createElement('option'); o.value = String(i); o.textContent = p.name; s.appendChild(o); });
        s.value = String(cur);
        s.addEventListener('change', function(){ set(Number(s.value)); draw(); });
        f.appendChild(lb); f.appendChild(s);
        box.appendChild(f);
      }
      pick(api.T('screen.naiken.pairA'), 'pair-a', ia, function(v){ ia = v; });
      pick(api.T('screen.naiken.pairB'), 'pair-b', ib, function(v){ ib = v; });
      box.appendChild(out);
      function markOf(p, it){ var v = (p.marks && p.marks[it.id]) || ''; return MARK[v] ? MARK[v] : ''; }
      function draw(){
        out.textContent = '';
        var a = props[ia], b = props[ib];
        if(!a || !b) return;
        if(ia === ib){ out.appendChild(api.el('p', 'note', api.T('screen.naiken.pairSame'))); return; }
        if(!items.length){ out.appendChild(api.el('p', 'hint', api.T('screen.joken.noItems'))); return; }
        var tb = document.createElement('table');
        tb.className = 'pair';
        var tr = document.createElement('tr');
        tr.appendChild(api.el('th', 'pair-item', ''));
        tr.appendChild(api.el('th', 'pair-room', a.name));
        tr.appendChild(api.el('th', 'pair-room', b.name));
        tb.appendChild(tr);
        items.forEach(function(it){
          var va = markOf(a, it), vb = markOf(b, it);
          var diff = !!(va && vb && va !== vb);   // 両方に印があって、ちがうときだけ
          var row = document.createElement('tr');
          if(diff) row.className = 'diff';
          var th = api.el('th', 'pair-item', (must.indexOf(it) >= 0 ? '◆ ' : '') + it.text);
          if(diff) th.appendChild(api.el('span', 'pair-diff', api.T('screen.naiken.pairDiff')));
          row.appendChild(th);
          [va, vb].forEach(function(v){ row.appendChild(api.el('td', v ? 'pair-mark' : 'pair-none', v || api.T('screen.naiken.exportNoMark'))); });
          tb.appendChild(row);
        });
        out.appendChild(tb);
      }
      draw();
      return { box: box, h: h };
    });
  }

  function openSheet(api, propId, onclose, q){
    var U = window.HEYA_UI, D = U.D, S = D.sheet;
    var mount = U.mount;
    var props = api.load('props', []) || [];
    var prop = propId ? props.filter(function(p){ return p.id === propId; })[0] : null;
    function saveProp(){
      var all = api.load('props', []) || [];
      for(var i = 0; i < all.length; i++){ if(all[i].id === prop.id){ all[i] = prop; break; } }
      if(!api.save('props', all)){ api.toast(api.T('common.storageFull')); return false; }
      return true;   // 2026-10-30: 呼び出し側が「ほぞんしました」を出すかを決められるように
    }
    var query = q || '';
    var ov = U.overlay(api, 'sheet-ov');
    ov._onclose = onclose || null;
    mount(ov, api, function(api){
    var box = api.el('div', 'sheet-box');
    var h = api.el('h2', 'scr-title', prop ? prop.name : api.T('screen.naiken.title'));
    h.setAttribute('tabindex', '-1');
    box.appendChild(h);
    box.appendChild(api.el('p', 'hint', U.tx(S, 'lead', api)));   // ★の説明は lead の中にある(starHint を重ねて出さない)

    /* 持っていく物（開け閉め） */
    var bt = api.el('button', 'btn wide fold-btn', '▸ ' + api.T('screen.naiken.bringH'));
    bt.type = 'button';
    var bl = api.el('ul', 'bring-list hidden');
    (S.bring || []).forEach(function(b){
      var li = api.el('li', '');
      li.appendChild(api.el('b', '', U.tx(b, 'thing', api)));
      li.appendChild(api.el('span', '', U.tx(b, 'use', api)));
      bl.appendChild(li);
    });
    api.Tap.bind(bt, function(){ var open = bl.classList.contains('hidden'); bl.classList.toggle('hidden', !open); bt.textContent = (open ? '▾ ' : '▸ ') + api.T('screen.naiken.bringH'); });
    box.appendChild(bt); box.appendChild(bl);

    var shownRows = [];                 // 探す欄で隠す・出す
    var none = api.el('p', 'empty hidden', api.T('screen.common.searchNone'));
    box.appendChild(U.searchField(api, query, function(v){ query = v; filterRows(); }));
    box.appendChild(none);
    function filterRows(){
      var ws = U.qWords(query), any = false;
      shownRows.forEach(function(x){
        var n = 0;
        x.items.forEach(function(it){ var ok = !ws.length || U.hasWords(U.rowText(it.r, api), ws); it.li.classList.toggle('hidden', !ok); if(ok) n++; });
        x.sec.classList.toggle('hidden', !n);
        if(n) any = true;
      });
      none.classList.toggle('hidden', any);
    }

    var sel = U.getConcerns(api);
    S.groups.forEach(function(g){
      var rows = S.rows.filter(function(r){ return r.group === g.key; });
      if(!rows.length) return;
      var sec = api.el('section', 'nk-group');
      sec.appendChild(api.el('h3', 'nk-gh', U.tx(g, 'label', api)));
      if(g.lead) sec.appendChild(api.el('p', 'hint', U.tx(g, 'lead', api)));
      var ul = api.el('ul', 'nk-rows');
      var found = { sec: sec, items: [] };
      shownRows.push(found);
      rows.forEach(function(r){
        var li = api.el('li', 'nk-row' + (U.fits(r, sel) ? ' fit' : ''));
        var main;
        if(prop){
          main = api.el('button', 'nk-check');
          main.type = 'button';
          var draw = function(){
            var on = !!(prop.ticks && prop.ticks[r.key]);
            main.textContent = '';
            main.appendChild(api.el('span', 'nk-box', on ? '☑' : '☐'));
            main.appendChild(api.el('span', 'nk-txt', (r.star ? '★ ' : '') + U.tx(r, 'check', api)));
            main.setAttribute('aria-pressed', on ? 'true' : 'false');
            li.classList.toggle('on', on);
          };
          api.Tap.bind(main, function(){
            prop.ticks = prop.ticks || {};
            if(prop.ticks[r.key]) delete prop.ticks[r.key]; else prop.ticks[r.key] = 1;
            saveProp(); draw();
          });
          draw();
        } else {
          main = api.el('p', 'nk-check ro', (r.star ? '★ ' : '') + U.tx(r, 'check', api));
        }
        li.appendChild(main);
        if(r.hint) li.appendChild(api.el('p', 'nk-hint', U.tx(r, 'hint', api)));
        if(U.fits(r, sel)) li.appendChild(api.el('span', 'fit-mark', api.T('screen.common.fit')));
        (r.card_keys || []).forEach(function(k){
          var cd = U.cardByKey(k);
          if(!cd) return;
          var cb = api.el('button', 'link-btn', '→ ' + (U.cardIndex(k) + 1) + ' ' + U.tx(cd, 'title', api));
          cb.type = 'button';
          api.Tap.bind(cb, function(){ U.openCard(api, k); });
          li.appendChild(cb);
        });
        /* 出典（2026-10-08 Play の否承認への対応。行に書いた国や自治体の情報の根拠のページを、行から開けるように） */
        if((r.sources || []).length){
          var sp = api.el('div', 'nk-src');
          sp.appendChild(api.el('span', 'nk-src-lbl', api.T('screen.common.sources')));
          r.sources.forEach(function(s){ sp.appendChild(U.link(api, s.url, s.title + (s.publisher ? (api.lang === 'en' ? ' (' + s.publisher + ')' : '（' + s.publisher + '）') : ''))); });
          li.appendChild(sp);
        }
        ul.appendChild(li);
        found.items.push({ r: r, li: li });
      });
      sec.appendChild(ul);
      box.appendChild(sec);
    });

    if(prop){
      var f = api.el('div', 'field');
      f.setAttribute('data-nodirty', '1');           // 入れたらすぐ保存する欄（戻るボタンの書きかけに数えない）
      var lb = api.el('label', '', api.T('screen.naiken.memo'));
      var ta = document.createElement('textarea');
      ta.id = 'nk-memo'; lb.setAttribute('for', 'nk-memo');
      ta.rows = 5; ta.value = prop.memo || '';
      ta.addEventListener('input', function(){ prop.memo = ta.value; saveProp(); });
      f.appendChild(lb); f.appendChild(ta);
      box.appendChild(f);
      var row = api.el('div', 'btn-row');
      var rn = api.el('button', 'btn', api.T('screen.naiken.rename'));
      var dl = api.el('button', 'btn danger', api.T('screen.naiken.delProp'));
      rn.type = 'button'; dl.type = 'button';
      /* 呼び名をなおす（Play版の prompt は英語のボタンになるので、アプリの中の欄で） */
      var ed = api.el('div', 'add-row hidden');
      ed.setAttribute('data-nodirty', '1');
      var ein = document.createElement('input');
      ein.type = 'text'; ein.maxLength = 40; ein.setAttribute('aria-label', api.T('screen.naiken.namePh'));
      var eok = api.el('button', 'btn primary', api.T('common.save'));
      eok.type = 'button';
      ed.appendChild(ein); ed.appendChild(eok);
      api.Tap.bind(rn, function(){ ein.value = prop.name; ed.classList.remove('hidden'); try{ ein.focus(); }catch(_){} });
      api.Tap.bind(eok, function(){
        var v = ein.value.trim();
        if(!v){ api.toast(api.T('screen.naiken.noName')); return; }
        var before = prop.name;
        prop.name = v.slice(0, 40);
        if(!saveProp()){ prop.name = before; return; }   // 保存できなければ「いっぱい」だけ(欄は開いたまま・名前は元のまま)
        h.textContent = prop.name;
        ed.classList.add('hidden'); api.toast(api.T('common.saved'));
      });
      api.Tap.bind(dl, function(){
        api.ask(api.T('screen.naiken.delConfirm'), function(ok){
          if(!ok) return;
          var all = (api.load('props', []) || []).filter(function(p){ return p.id !== prop.id; });
          if(!api.save('props', all)){ api.toast(api.T('common.storageFull')); return; }   // 消せなかったら「けしました」を出さない
          api.toast(api.T('common.deleted'));
          if(ov.parentNode) ov.parentNode.removeChild(ov);
          if(ov._onclose) ov._onclose();
        });
      });
      row.appendChild(rn); row.appendChild(dl);
      box.appendChild(row);
      box.appendChild(ed);
      /* 不動産会社に見せる用に、この部屋の印・メモ・条件の○△×を文字だけの1まいにして かきだす(本人が押したときだけ・端末の外へは出ない) */
      var xb = api.el('button', 'btn wide export-btn', api.T('screen.naiken.exportBtn'));
      xb.type = 'button';
      api.Tap.bind(xb, function(){
        var a2 = window.App ? window.App.api() : api;
        a2.exportText(sheetFileName(), sheetText(a2, prop), a2.T('screen.naiken.exportBtn'));
      });
      box.appendChild(xb);
      box.appendChild(api.el('p', 'hint', api.T('screen.naiken.exportHint')));
    }
    filterRows();
    return { box: box, h: h };
    });
  }
  /* カードの画面の「言葉で探す」から、記録しないシートを探した言葉のまま開く */
  window.HEYA_UI.openSheetView = function(api, q){ openSheet(api, null, null, q); };

  window.SCREENS.register('naiken', {
    render: function(c, api){
      c.appendChild(api.el('h1', 'scr-title', api.T('screen.naiken.title')));
      c.appendChild(api.el('h2', 'sec-h', api.T('screen.naiken.propsH')));
      c.appendChild(api.el('p', 'hint', api.T('screen.naiken.propsHint')));
      var f = api.el('div', 'add-row');
      f.setAttribute('data-nodirty', '1');
      var inp = document.createElement('input');
      inp.type = 'text'; inp.maxLength = 40; inp.placeholder = api.T('screen.naiken.namePh');
      inp.setAttribute('aria-label', api.T('screen.naiken.namePh'));
      var add = api.el('button', 'btn primary', api.T('screen.naiken.add'));
      add.type = 'button';
      f.appendChild(inp); f.appendChild(add);
      c.appendChild(f);
      var list = api.el('ul', 'list prop-list');
      c.appendChild(list);
      var pair = api.el('button', 'btn wide pair-btn hidden', api.T('screen.naiken.pairBtn'));
      pair.type = 'button';
      api.Tap.bind(pair, function(){ openCompare(window.App ? window.App.api() : api); });
      c.appendChild(pair);
      function draw(){
        list.textContent = '';
        var props = api.load('props', []) || [];
        pair.classList.toggle('hidden', props.length < 2);
        props.forEach(function(p){
          var li = api.el('li', '');
          var b = api.el('button', 'prop-btn', p.name);
          b.type = 'button';
          api.Tap.bind(b, function(){ openSheet(api, p.id, draw); });
          li.appendChild(b);
          list.appendChild(li);
        });
        if(!props.length) list.appendChild(api.el('li', 'empty-li', api.T('common.empty')));
      }
      api.Tap.bind(add, function(){
        var v = inp.value.trim();
        if(!v){ api.toast(api.T('screen.naiken.noName')); return; }
        var props = api.load('props', []) || [];
        props.push({ id:newId(), name:v.slice(0, 40), ticks:{}, memo:'', marks:{} });
        if(!api.save('props', props)){ api.toast(api.T('common.storageFull')); return; }
        inp.value = '';
        api.markSaved();
        draw();
      });
      draw();
      var vb = api.el('button', 'btn wide view-btn', api.T('screen.naiken.view'));
      vb.type = 'button';
      api.Tap.bind(vb, function(){ openSheet(api, null); });
      c.appendChild(vb);
    }
  });
})();
