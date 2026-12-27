// Panel, messages, power bar and buttons shared by the sports.
const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = new URL('./sports.css', import.meta.url).href;
document.head.append(link);

const make = (tag, id, into) => {
  const e = document.createElement(tag);
  if (id) e.id = id;
  into?.append(e);
  return e;
};
export function createPanel() {
  const root = make('section', 'game'),
    top = make('div', 'gTop', root),
    title = make('strong', 'gTitle', top),
    info = make('span', 'gInfo', top),
    say = make('div', 'gSay', root),
    foot = make('div', 'gFoot', root),
    tip = make('p', 'gTip', foot),
    meter = make('div', 'gMeter', foot),
    label = make('span', '', meter),
    bar = make('div', '', meter),
    over = make('em', '', bar),
    fill = make('i', '', bar),
    mark = make('b', '', bar),
    btns = make('div', 'gBtns', foot),
    box = make('div', 'gBox', root),
    hud = document.getElementById('hud');
  root.hidden = say.hidden = tip.hidden = meter.hidden = box.hidden = true;
  say.setAttribute('role', 'status');
  box.setAttribute('role', 'dialog');
  document.body.insertBefore(root, document.getElementById('look'));
  let sayT = 0,
    shown = {},
    list = [];
  const text = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  };
  const button = (o, into) => {
    const b = make('button', '', into);
    b.type = 'button';
    if (o.main) b.className = 'main';
    if (o.key) {
      const k = make('kbd', '', b);
      k.className = 'desk';
      k.textContent = o.key;
    }
    b.append(o.text);
    if (o.down) {
      // held buttons: pressed and let go
      b.onpointerdown = (e) => {
        e.preventDefault();
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
        o.down();
      };
      b.onpointerup = b.onpointercancel = () => o.up?.();
      b.oncontextmenu = (e) => e.preventDefault();
    } else
      b.onclick = () => {
        o.go();
        document.getElementById('view').focus({ preventScroll: true });
      };
    b.tabIndex = into === btns ? -1 : 0;
    return b;
  };
  return {
    // side: buttons in the corner and tips at the top, so that the middle stays free
    open(t, side) {
      root.hidden = false;
      root.classList.toggle('side', !!side);
      text(title, t);
      text(info, '');
      tip.hidden = meter.hidden = say.hidden = box.hidden = true;
      hud.classList.add('sporting');
    },
    close() {
      root.hidden = box.hidden = say.hidden = true;
      hud.classList.remove('sporting', 'busy', 'boxed', 'walks');
      this.buttons([]);
    },
    // busy: the sport has the controls; otherwise you walk or drive as usual
    busy(on, walks) {
      hud.classList.toggle('busy', on);
      hud.classList.toggle('walks', !!walks);
    },
    title: (t) => text(title, t),
    info: (t) => text(info, t),
    tip(t) {
      tip.hidden = !t;
      if (t) text(tip, t);
    },
    say(t, ms = 1800) {
      clearTimeout(sayT);
      say.hidden = !t;
      if (!t) return;
      text(say, t);
      if (ms) sayT = setTimeout(() => (say.hidden = true), ms);
    },
    // m: { label, v, mark, over } as shares of the bar, or null
    meter(m) {
      meter.hidden = !m;
      if (!m) return;
      text(label, m.label || '');
      fill.style.width = `${Math.min(1, m.v) * 100}%`;
      mark.hidden = m.mark == null;
      if (m.mark != null) mark.style.left = `${Math.min(1, m.mark) * 100}%`;
      over.style.width = `${(m.over || 0) * 100}%`;
    },
    buttons(b) {
      const id = JSON.stringify(b.map((q) => [q.text, q.key, q.main]));
      list = b;
      if (id === shown.id) return;
      shown.id = id;
      btns.replaceChildren();
      b.forEach((q, i) =>
        button(
          {
            ...q,
            go: () => list[i]?.go?.(),
            down: q.down && (() => list[i]?.down?.()),
            up: () => list[i]?.up?.(),
          },
          btns,
        ),
      );
    },
    // while a shot is under way only the last button stays; the others keep their place
    quiet(on) {
      btns.classList.toggle('quiet', on);
    },
    light(on) {
      btns.querySelector('.main')?.classList.toggle('lit', on);
    },
    // A question with a few answers. rows: a small table, first row is the heading
    ask(t, body, choices, rows) {
      document.exitPointerLock?.();
      box.replaceChildren();
      const h = make('h2', 'gBoxT', box);
      h.textContent = t;
      box.setAttribute('aria-labelledby', 'gBoxT');
      if (body) make('p', '', box).textContent = body;
      if (rows) {
        const T = make('table', '', box);
        rows.forEach((r, i) => {
          const R = make('tr', '', T);
          for (const c of r) make(i ? 'td' : 'th', '', R).textContent = c;
        });
      }
      const row = make('div', '', box);
      row.className = 'row';
      const since = performance.now(); // a tap meant for the game must not answer the question
      for (const c of choices)
        button(
          {
            ...c,
            go: () => {
              if (performance.now() - since < 400) return;
              this.unask();
              c.go();
            },
          },
          row,
        );
      box.hidden = false;
      tip.hidden = meter.hidden = say.hidden = true;
      hud.classList.add('boxed');
      row.querySelector('.main')?.focus({ preventScroll: true });
    },
    unask() {
      box.hidden = true;
      box.replaceChildren();
      hud.classList.remove('boxed');
    },
    get asking() {
      return !box.hidden;
    },
  };
}
