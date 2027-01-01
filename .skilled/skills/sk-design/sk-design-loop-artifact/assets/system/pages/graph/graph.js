// ───────────────────────────────────────────────────────────────────
// MODULE: Graph View
// ───────────────────────────────────────────────────────────────────
'use strict';

// The graph: items as nodes, what they wait for and what their spec names before them as
// wires, and a replay of the recorded history.

// ─────────────────────────────────────────────────────────────────────────────
// 1. LAYOUT
// ─────────────────────────────────────────────────────────────────────────────

// The smallest zoom a graph starts with, so its text can be read. Fit all may go below it.
const MIN_ZOOM = 0.9;

/**
 * A wire as one path with round corners, the corners the wires always had.
 *
 * @param {Array<Array<number>>} pts - The corners of the wire, each segment axis-aligned
 * @returns {string} The path data
 */
const roundPath = (pts) => {
  // A repeated corner would divide by zero, so equal neighbours collapse first.
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1],
      [x1, y1] = p[i],
      [x2, y2] = p[i + 1],
      l1 = Math.hypot(x1 - x0, y1 - y0) || 1,
      l2 = Math.hypot(x2 - x1, y2 - y1) || 1,
      r1 = Math.min(10, l1 / 2),
      r2 = Math.min(10, l2 / 2);
    d += `L${x1 + ((x0 - x1) / l1) * r1} ${y1 + ((y0 - y1) / l1) * r1}Q${x1} ${y1} ${x1 + ((x2 - x1) / l2) * r2} ${y1 + ((y2 - y1) / l2) * r2}`;
  }
  const z = p[p.length - 1];
  return d + `L${z[0]} ${z[1]}`;
};

/**
 * Places every item and routes every wire.
 *
 * Linked items stand in parts that hang together over both kinds of links. A part gets one
 * column per step of the order, and a part that is mostly a chain wraps into rows when its
 * columns do not fit the canvas. Items without a link stand in rows below. Wires run through
 * the channels between columns and the gaps between rows, so no wire crosses a node.
 *
 * @param {Array<Object>} l - Items to place
 * @returns {Object} Positions and wires, the size of a node and the size of the plane
 */
function layout(l) {
  const ids = new Set(l.map((i) => i.id)),
    depth = new Map();
  // Zero is stored before the walk goes on, so a circle in the records ends.
  const dep = (id) => {
    if (depth.has(id)) return depth.get(id);
    depth.set(id, 0);
    const i = itemById.get(id),
      p = i.after.concat(i.from).filter((a) => ids.has(a));
    const d = p.length ? Math.max(...p.map(dep)) + 1 : 0;
    depth.set(id, d);
    return d;
  };
  l.forEach((i) => dep(i.id));

  // Both kinds of links connect, in either direction.
  const linked = l.filter((i) => i.after.concat(i.from, i.next, i.to).some((x) => ids.has(x))),
    loose = l.filter((i) => !linked.includes(i));

  // The parts: the connected groups over both kinds of links.
  const near = new Map(l.map((i) => [i.id, []]));
  for (const i of l)
    for (const a of i.after.concat(i.from))
      if (ids.has(a)) {
        near.get(i.id).push(a);
        near.get(a).push(i.id);
      }
  const seen = new Set(),
    parts = [];
  for (const i of linked) {
    if (seen.has(i.id)) continue;
    const part = [],
      queue = [i.id];
    seen.add(i.id);
    while (queue.length) {
      const id = queue.pop();
      part.push(itemById.get(id));
      for (const n of near.get(id))
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
    }
    parts.push(part);
  }

  // The width of the canvas at the starting zoom, read from the window because the canvas is
  // not in the page yet. The page keeps 24 px at its sides, and 16 px on a phone.
  const margins = innerWidth <= 860 ? 32 : 48,
    availW = (innerWidth - margins) / MIN_ZOOM,
    // A column takes 280 px and the edges of the plane 128 px. A phone may show one column.
    perRow = Math.max(innerWidth <= 860 ? 1 : 3, Math.floor((availW - 128) / 280));

  const W = 216,
    H = 124,
    GX = 64,
    GY = 22,
    ML = 64,
    MR = 64,
    GAP = 40;

  // One part: its columns, rows, node places and wire routes, relative to its own corner.
  const placePart = (part) => {
    const cols = [];
    part.forEach((i) => (cols[depth.get(i.id)] ||= []).push(i));
    const full = cols.filter(Boolean),
      C = full.length,
      colOf = new Map();
    full.forEach((col, c) => col.forEach((i) => colOf.set(i.id, c)));
    // At most two items per column is mostly a chain, and a chain wraps into rows.
    const per = part.length / C <= 2 ? Math.min(perRow, C) : C,
      R = Math.ceil(C / per),
      rowOf = (c) => (c / per) | 0,
      inRow = (c) => c % per,
      tall = [];
    full.forEach((col, c) => {
      const r = rowOf(c);
      tall[r] = Math.max(tall[r] || 0, col.length);
    });

    // The wires of the part, both kinds, and the lane each routed wire gets. A wire between
    // neighbouring columns of one row keeps the old route through the channel between them.
    const wires = [];
    for (const i of part)
      for (const [kind, list] of [
        ['after', i.after],
        ['from', i.from],
      ])
        for (const a of list) if (ids.has(a)) wires.push({ a, b: i.id, kind });
    const xCount = new Map(),
      aCount = new Map(),
      gCount = new Map(),
      bump = (m, k) => {
        const n = m.get(k) || 0;
        m.set(k, n + 1);
        return n;
      };
    for (const w of wires) {
      const cs = colOf.get(w.a),
        ct = colOf.get(w.b),
        rs = rowOf(cs),
        rt = rowOf(ct),
        js = inRow(cs),
        jt = inRow(ct);
      w.plain = rs === rt && jt === js + 1;
      w.js = js;
      w.jt = jt;
      if (!w.plain) {
        // The exit lane sits in the channel right of the source, the approach lane in the
        // channel left of the target, and the transit lane in the gap the wire crosses.
        w.x = bump(xCount, js);
        w.m = bump(aCount, jt - 1);
        w.gap = rs === rt ? rs : rt - 1;
        w.g = bump(gCount, w.gap);
      }
    }

    // Rows and the gaps between them. A gap grows with the wires that cross it, and the gap
    // below the last row exists only when a wire needs it.
    const bandH = [],
      gapH = [],
      bandTop = [];
    for (let r = 0; r < R; r++) bandH[r] = tall[r] * (H + GY) - GY;
    for (let g = 0; g < R; g++) gapH[g] = Math.max(24, 16 + Math.min(gCount.get(g) || 0, 6) * 11);
    let y = 0;
    for (let r = 0; r < R; r++) {
      bandTop[r] = y;
      y += bandH[r];
      if (r < R - 1 || gCount.get(r)) y += gapH[r];
    }
    const ph = y,
      maxJ = Math.min(per, C) - 1,
      pw = ML + maxJ * (W + GX) + W + MR,
      colX = (j) => ML + j * (W + GX),
      colRight = (j) => colX(j) + W;

    // A node stands near the middle of what it links to, which keeps the wires short.
    const rel = new Map();
    full.forEach((col, c) => {
      const r = rowOf(c),
        off = ((tall[r] - col.length) * (H + GY)) / 2,
        want = (i) => {
          const p = i.after.concat(i.from).filter((a) => rel.has(a)).map((a) => rel.get(a).y);
          return p.length ? p.reduce((a, b) => a + b) / p.length : 1e3 + items.indexOf(i);
        };
      col.sort((a, b) => want(a) - want(b) || items.indexOf(a) - items.indexOf(b));
      col.forEach((i, n) =>
        rel.set(i.id, { x: colX(inRow(c)), y: bandTop[r] + off + n * (H + GY) }),
      );
    });

    // The route of each wire. A routed wire leaves to the right, runs down its channel into
    // the gap, crosses the gap, and enters the target from the left through its channel.
    for (const w of wires) {
      const s = rel.get(w.a),
        t = rel.get(w.b),
        sy = s.y + H / 2,
        ty = t.y + H / 2;
      if (w.plain) {
        const m = t.x - 32;
        w.pts = [
          [s.x + W, sy],
          [m, sy],
          [m, ty],
          [t.x - 8, ty],
        ];
        w.mid = [m, (sy + ty) / 2];
      } else {
        const xExit = colRight(w.js) + 6 + Math.min(w.x, 4) * 11,
          xApp = colX(w.jt) - 14 - Math.min(w.m, 4) * 11,
          yT = bandTop[w.gap] + bandH[w.gap] + 8 + Math.min(w.g, 5) * 11;
        w.pts = [
          [s.x + W, sy],
          [xExit, sy],
          [xExit, yT],
          [xApp, yT],
          [xApp, ty],
          [t.x - 8, ty],
        ];
        w.mid = [(xExit + xApp) / 2, yT];
      }
    }
    return { rel, wires, pw, ph, cols: maxJ + 1 };
  };

  // The parts stand one below another, and small parts beside each other when they fit.
  const placed = [];
  let px = ML,
    py = 40,
    rowW = 0,
    rowH = 0;
  for (const part of parts) {
    const lay = placePart(part);
    if (rowW && rowW + GAP + lay.pw > availW) {
      px = ML;
      py += rowH + GAP;
      rowW = 0;
      rowH = 0;
    }
    placed.push({ lay, px, py });
    px += lay.pw + GAP;
    rowW += (rowW ? GAP : 0) + lay.pw;
    rowH = Math.max(rowH, lay.ph);
  }

  // Everything gets its place on the plane, and the wires their corners.
  const pos = new Map(),
    wires = [];
  for (const p of placed) {
    for (const [id, r] of p.lay.rel) pos.set(id, { x: p.px + r.x, y: p.py + r.y });
    for (const w of p.lay.wires)
      wires.push({
        a: w.a,
        b: w.b,
        kind: w.kind,
        pts: w.pts.map(([x, y]) => [p.px + x, p.py + y]),
        mid: [p.px + w.mid[0], p.py + w.mid[1]],
      });
  }

  // Items without a recorded order stand in rows under the parts.
  const bottom = py + rowH,
    widest = Math.max(1, ...placed.map((p) => p.lay.cols)),
    loosePer = Math.max(widest, Math.ceil(Math.sqrt(loose.length * 1.6)), 1),
    hasNote = loose.length && parts.length,
    looseTop = (parts.length ? bottom + GAP : 40) + (hasNote ? 28 : 0),
    note = hasNote ? looseTop - 24 : 0;
  loose.forEach((i, k) =>
    pos.set(i.id, {
      x: ML + (k % loosePer) * (W + GX),
      y: looseTop + ((k / loosePer) | 0) * (H + GY),
    }),
  );

  let w = 0,
    h = 0;
  for (const p of placed) {
    w = Math.max(w, p.px + p.lay.pw);
    h = Math.max(h, p.py + p.lay.ph);
  }
  if (loose.length) {
    w = Math.max(w, ML + (loosePer - 1) * (W + GX) + W + MR);
    h = Math.max(h, looseTop + Math.ceil(loose.length / loosePer) * (H + GY) - GY);
  }
  return { pos, wires, W, H, note, w, h: h + 30 };
}

// The open work with what it waits for and what its spec names before it, the start of a
// large graph.
const openItems = () => {
  const o = itemsInGroup().filter((i) => stateOf(i) !== 'done'),
    need = new Set(o.flatMap((i) => i.after.concat(i.from)));
  return items.filter((i) => o.includes(i) || need.has(i.id));
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. GRAPH
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Draws the graph, its zoom and the replay.
 *
 * @returns {Array<HTMLElement|null>} The strip of figures, the switch, the canvas and the replay
 */
function graph() {
  const part = !isWhole && replayStep == null ? openItems() : [],
    l = part.length ? part : itemsInGroup();
  const L = layout(l),
    total = D.events.length;
  const sv = (tag, at) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(at || {})) e.setAttribute(k, v);
    return e;
  };
  const plane = h('div', { class: 'plane', style: `width:${L.w}px;height:${L.h}px` }),
    stage = h(
      'div',
      { class: 'stage', tabindex: '0', role: 'group', 'aria-label': 'Items and what they wait on' },
      h('div', {}, plane),
    );
  const lines = sv('svg', { width: L.w, height: L.h, 'aria-hidden': 'true' }),
    marks = sv('svg', { width: L.w, height: L.h, 'aria-hidden': 'true', class: 'marks' }),
    key = h('p', { class: 'key' });
  plane.append(lines);
  const edges = [];
  for (const w of L.wires) {
    const q = L.pos.get(w.b),
      d = roundPath(w.pts),
      e = sv('g'),
      line = sv('path', { d, class: 'wire' }),
      flow = sv('path', { d, class: 'dash' }),
      head = sv('path', {
        d: `M${q.x - 11} ${q.y + L.H / 2 - 6}L${q.x} ${q.y + L.H / 2}L${q.x - 11} ${q.y + L.H / 2 + 6}Z`,
        class: 'tip',
      });
    e.append(line, flow, head);
    e.setAttribute('class', 'edge ' + w.kind);
    lines.append(e);
    edges.push({ e, a: w.a, b: w.b, kind: w.kind, at: w.mid });
  }
  const nodes = new Map();
  // A finger cannot hover, so its first tap shows the links of an item and the second opens it.
  const isTouch = matchMedia('(pointer: coarse)').matches;
  let picked = null;
  const press = (e, i) => {
    // A press without a pointer comes from a keyboard, where the focus already shows the links.
    if (!isTouch || !e.detail || picked === i.id) return showPanel(i);
    picked = i.id;
    focus(i.id);
    say.textContent = i.title + '. Tap again to open it.';
  };
  const leave = () => {
    picked = null;
    focus();
  };
  for (const i of l) {
    const p = L.pos.get(i.id);
    const n = h('button', {
      style: `left:${p.x}px;top:${p.y}px`,
      onclick: (e) => press(e, i),
      onmouseenter: () => focus(i.id),
      onmouseleave: leave,
      onfocus: () => focus(i.id),
      onblur: leave,
    });
    nodes.set(i.id, n);
    plane.append(n);
  }
  if (L.note)
    plane.append(h('p', { class: 'loose', style: `top:${L.note}px` }, 'No recorded order'));
  plane.append(marks);
  let rel = new Set();
  // Marks an item with its direct neighbours over both kinds of links and dims the rest.
  function focus(id) {
    rel = new Set();
    if (id) {
      const i = itemById.get(id);
      rel.add(id);
      i.after.concat(i.from, i.next, i.to).forEach((a) => rel.add(a));
    }
    plane.classList.toggle('dim', !!id);
    nodes.forEach((n, k) => n.classList.toggle('rel', rel.has(k)));
    edges.forEach((x) => x.e.classList.toggle('rel', x.a === id || x.b === id));
  }
  const say = h('span', { role: 'status' }),
    range = h('input', {
      type: 'range',
      min: 0,
      max: total,
      value: replayStep ?? total,
      'aria-label': 'Step of the replay',
      oninput: (e) => {
        stop();
        set(+e.target.value);
      },
    }),
    posn = h('b', { class: 'pos' }),
    play = h(
      'button',
      { class: 'rbtn play', onclick: () => (replayTimer ? stop() : start()) },
      'Play',
    );
  const badge = (s) =>
    h(
      'span',
      { class: 'badge ' + s },
      navIcon(
        s === 'ready'
          ? 'bolt'
          : s === 'waiting'
            ? 'clock'
            : s === 'trouble'
              ? 'warn'
              : s === 'done'
                ? 'check'
                : 'clock',
      ),
      STATE_WORDS[s],
    );
  // Colours nodes and wires for the present or for one step, without placing them again.
  function paint(scroll) {
    const m = replayStep == null ? STATE_NOW : statesAt(replayStep),
      ev = replayStep ? D.events[replayStep - 1] : null;
    for (const [id, n] of nodes) {
      const i = itemById.get(id),
        s = m.get(id);
      n.className =
        'node ' +
        s +
        (ev && ev.id === id ? ' current' : '') +
        (rel.has(id) ? ' rel' : '') +
        (matchesFilter(i) || filter.s ? '' : ' off') +
        (filter.s && s !== filter.s ? ' off' : '');
      n.replaceChildren(
        h(
          'span',
          { class: 'nhead' },
          h('span', { class: 'ncap t', title: i.title }, i.title),
        ),
        h('span', { class: 'title' }, itemText(i)),
        badge(s),
      );
    }
    marks.replaceChildren();
    // A from wire carries the mark of a step only when no wait wire enters that item.
    const waitIn = new Set(edges.filter((x) => x.kind === 'after').map((x) => x.b));
    for (const x of edges) {
      const a = m.get(x.a),
        b = m.get(x.b),
        flow =
          x.kind === 'after'
            ? ['running', 'review'].includes(a)
              ? a
              : a === 'done' && b === 'ready'
                ? 'ready'
                : ''
            : '',
        path =
          x.kind === 'after' &&
          replayStep == null &&
          criticalPath.includes(x.a) &&
          criticalPath.includes(x.b) &&
          itemById.get(x.a).next.includes(x.b) &&
          criticalPath.indexOf(x.b) === criticalPath.indexOf(x.a) + 1,
        on = ev && x.b === ev.id && (x.kind === 'after' || !waitIn.has(x.b));
      x.flow = flow;
      x.path = path;
      x.e.setAttribute(
        'class',
        'edge ' + x.kind + (flow ? ' flow ' + flow : '') + (path ? ' path' : '') + (on ? ' on' : ''),
      );
      if (on) mark(x.at);
    }
    // The key names only the kinds of line the picture really holds.
    const hasPath = edges.some((x) => x.path),
      rows = [];
    if (edges.some((x) => x.kind === 'after' && !x.flow && !x.path))
      rows.push(h('span', { class: 'k-wait' }, h('i'), 'Waits for'));
    if (edges.some((x) => x.kind === 'from'))
      rows.push(h('span', { class: 'k-from' }, h('i'), 'Order named in the spec'));
    if (edges.some((x) => x.flow))
      rows.push(h('span', { class: 'k-flow' }, h('i'), 'Work flowing or ready'));
    if (hasPath) rows.push(h('span', { class: 'k-path' }, h('i'), 'Longest chain left'));
    key.replaceChildren(...rows);
    key.hidden = !rows.length;
    // A marked wire is drawn last, so a plain one never crosses over it.
    for (const x of edges) if (x.e.matches('.path,.flow,.on')) lines.append(x.e);
    if (ev && L.pos.has(ev.id) && !edges.some((x) => x.b === ev.id)) {
      const p = L.pos.get(ev.id);
      mark([p.x - 32, p.y + L.H / 2]);
    }
    range.value = replayStep ?? total;
    range.style.setProperty('--at', (replayStep ?? total) / total);
    posn.textContent = (replayStep ?? total) + '/' + total;
    say.textContent =
      replayStep == null
        ? hasPath
          ? 'Now. The thick line is the longest chain of work left, ' + criticalPath.length + ' items.'
          : criticalPath.length
            ? 'Now. The longest chain of work left has ' +
              criticalPath.length +
              (criticalPath.length === 1 ? ' item.' : ' items.')
            : items.length
              ? 'Now. All items are done.'
              : 'Now.'
        : ev
          ? itemById.get(ev.id).title +
            ' ' +
            (ev.why
              ? FLAG_WORDS[ev.why].toLowerCase()
              : { running: 'started', review: 'went to review', done: 'is done' }[ev.to]) +
            ', ' +
            formatDate(ev.at) +
            '.'
          : 'The start. Nothing has begun.';
    if (scroll && ev && L.pos.has(ev.id)) center(ev.id, scrollBehavior());
  }
  // The number of a step on the wire it changed.
  function mark([x, y]) {
    const g = sv('g'),
      t = sv('text', { x, y });
    t.textContent = replayStep;
    g.append(sv('circle', { cx: x, cy: y, r: 13 }), t);
    marks.append(g);
  }
  function center(id, behavior) {
    const p = L.pos.get(id);
    stage.scrollTo({
      left: (p.x + L.W / 2) * zoom - stage.clientWidth / 2,
      top: (p.y + L.H / 2) * zoom - stage.clientHeight / 2,
      behavior,
    });
  }
  // Moves to a step. The replay needs every item, so the open work makes room first.
  function set(n) {
    if (!isWhole) {
      isWhole = true;
      replayStep = n >= total ? null : Math.max(0, n);
      isZoomed = false;
      refresh();
      $('.ctl input').focus();
      return;
    }
    replayStep = n >= total ? null : Math.max(0, n);
    paint(true);
    if (replayStep == null) stop();
  }
  function stop() {
    clearInterval(replayTimer);
    replayTimer = null;
    play.textContent = 'Play';
  }
  // A long history plays faster, so a replay stays under a minute.
  function start() {
    if (!isWhole) {
      isWhole = true;
      replayStep = 0;
      isZoomed = false;
      refresh();
      $('.play').click();
      return;
    }
    if (replayStep == null) replayStep = 0;
    play.textContent = 'Pause';
    paint(true);
    replayTimer = setInterval(
      () => set(replayStep + 1),
      Math.max(150, Math.min(1100, 45000 / total)),
    );
  }
  function scale(z) {
    zoom = Math.min(1.2, Math.max(0.3, z));
    plane.style.transform = `scale(${zoom})`;
    plane.parentNode.style.cssText = `width:${L.w * zoom}px;height:${L.h * zoom}px;margin:auto`;
  }
  const fit = () => {
    isZoomed = true;
    scale(Math.min(stage.clientWidth / L.w, stage.clientHeight / L.h));
  };
  // Fits the graph to the canvas, but never so small that a title cannot be read.
  const auto = () => scale(Math.max(MIN_ZOOM, Math.min(1, stage.clientWidth / L.w)));
  const grown = new ResizeObserver(() => {
    if (!isZoomed && stage.clientWidth) auto();
  });
  grown.observe(stage);
  scale(zoom);
  paint();
  requestAnimationFrame(() => {
    if (!isZoomed) auto();
    const live = l.find((i) => stateOf(i) === 'running') || l[0];
    if (live)
      center(
        replayStep && L.pos.has(D.events[replayStep - 1].id)
          ? D.events[replayStep - 1].id
          : live.id,
        'auto',
      );
  });
  // A button that shows only an icon needs its words for a screen reader.
  const sq = (label, icon, fn, cls) =>
    h('button', { class: cls, 'aria-label': label, title: label, onclick: fn }, navIcon(icon));
  const pick = (v, t) =>
    h(
      'button',
      {
        id: 'w-' + v,
        'aria-pressed': String(isWhole === v),
        onclick: () => {
          isWhole = v;
          replayStep = null;
          isZoomed = false;
          refresh();
          $('#w-' + v).focus();
        },
      },
      t,
    );
  return [
    figures(),
    isLarge
      ? h(
          'div',
          { class: 'seg which', role: 'group', 'aria-label': 'Items in the graph' },
          pick(false, 'Open work'),
          pick(true, 'Everything'),
        )
      : null,
    h(
      'div',
      { class: 'graphbox' },
      h(
        'div',
        { class: 'canvas' },
        stage,
        h(
          'div',
          { class: 'zoom' },
          sq('Larger', 'plus', () => {
            isZoomed = true;
            scale(zoom + 0.15);
          }),
          sq('Smaller', 'minus', () => {
            isZoomed = true;
            scale(zoom - 0.15);
          }),
          sq('Fit all', 'fit', fit),
        ),
      ),
      key,
    ),
    h(
      'div',
      { class: 'replay' },
      h('p', { class: 'said' }, posn, say),
      h(
        'div',
        { class: 'ctl' },
        h(
          'button',
          {
            class: 'rbtn',
            'aria-label': 'Step back',
            onclick: () => {
              stop();
              set((replayStep ?? total) - 1);
            },
          },
          '←',
        ),
        play,
        range,
        h(
          'button',
          {
            class: 'rbtn',
            'aria-label': 'Step forward',
            onclick: () => {
              stop();
              if (replayStep != null) set(replayStep + 1);
            },
          },
          '→',
        ),
      ),
    ),
  ];
}
VIEWS.graph = { name: 'Graph', draw: graph };
