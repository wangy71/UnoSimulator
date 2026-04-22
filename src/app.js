import { MiniUnoCore } from './simulator.js';

const board = document.getElementById('board');
const wiresSvg = document.getElementById('wires');
const statusEl = document.getElementById('status');
const runBtn = document.getElementById('runBtn');
const stopBtn = document.getElementById('stopBtn');
const resetBtn = document.getElementById('resetBtn');
const hexInput = document.getElementById('hexInput');

const core = new MiniUnoCore();

const state = {
  components: [],
  wires: [],
  selectedPin: null,
  counts: { button: 0, led: 0, segment: 0 },
  nextId: 1,
};

const unoPins = ['D0','D1','D2','D3','D4','D5','D6','D7','D8','D9','D10','D11','D12','D13','5V','GND','A0','A1','A2','A3','A4','A5'];
const unoDigitalMap = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`D${i}`, i]));

createUno();
bindUi();

core.onPinsUpdated = (pins) => {
  updateUnoPins(pins);
  drivePeripherals(pins);
};

function bindUi() {
  document.querySelectorAll('[data-add]').forEach((btn) => {
    btn.addEventListener('click', () => addComponent(btn.dataset.add));
  });

  runBtn.addEventListener('click', () => {
    core.start();
    statusEl.textContent = '状态：运行中';
  });

  stopBtn.addEventListener('click', () => {
    core.stop();
    statusEl.textContent = '状态：已停止';
  });

  resetBtn.addEventListener('click', () => {
    core.reset();
    statusEl.textContent = '状态：已复位';
  });

  hexInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    core.loadHex(text);
    statusEl.textContent = `状态：HEX 已加载 (${file.name})`;
  });
}

function createUno() {
  const uno = document.createElement('div');
  uno.className = 'device uno';
  uno.dataset.id = 'uno';
  uno.innerHTML = '<strong>Arduino UNO</strong><div class="pins"></div>';
  const pinsWrap = uno.querySelector('.pins');

  unoPins.forEach((name) => pinsWrap.appendChild(makePinEl('uno', name)));
  board.appendChild(uno);
}

function addComponent(type) {
  if (type === 'button' && state.counts.button >= 4) return alert('按钮上限为 4');
  if (type === 'led' && state.counts.led >= 8) return alert('LED 上限为 8');
  if (type === 'segment' && state.counts.segment >= 1) return alert('仅支持 1 个 2 位数码管');

  const minCheck = {
    button: { min: 2, current: state.counts.button },
    led: { min: 3, current: state.counts.led },
  };

  const id = `${type}-${state.nextId++}`;
  const el = document.createElement('div');
  el.className = 'device';
  el.dataset.id = id;
  el.style.left = `${420 + Math.random() * 220}px`;
  el.style.top = `${60 + Math.random() * 280}px`;

  if (type === 'button') {
    state.counts.button++;
    el.innerHTML = `<strong>按钮 ${state.counts.button}</strong><div class="pins"></div><button class="press-btn">按下</button>`;
    const p = el.querySelector('.pins');
    p.appendChild(makePinEl(id, 'SIG'));
    p.appendChild(makePinEl(id, 'GND'));
    el.querySelector('.press-btn').addEventListener('mousedown', () => el.dataset.pressed = '1');
    el.querySelector('.press-btn').addEventListener('mouseup', () => el.dataset.pressed = '0');
    el.querySelector('.press-btn').addEventListener('mouseleave', () => el.dataset.pressed = '0');
  }

  if (type === 'led') {
    state.counts.led++;
    el.innerHTML = `<strong>LED ${state.counts.led}</strong><div class="led-dot"></div><div class="pins"></div><select class="led-color"><option>red</option><option>green</option><option>blue</option><option>yellow</option></select>`;
    const p = el.querySelector('.pins');
    p.appendChild(makePinEl(id, 'ANODE'));
    p.appendChild(makePinEl(id, 'CATHODE'));
  }

  if (type === 'segment') {
    state.counts.segment++;
    el.innerHTML = '<strong>2位共阳数码管</strong><div class="seg">88</div><div class="pins"></div>';
    const p = el.querySelector('.pins');
    ['CA1', 'CA2', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'].forEach((pin) => p.appendChild(makePinEl(id, pin)));
  }

  if (minCheck[type]) {
    const { min, current } = minCheck[type];
    if (current + 1 === min) {
      statusEl.textContent = `状态：${type} 已达到最低建议数量 ${min}`;
    }
  }

  makeDraggable(el);
  board.appendChild(el);
  state.components.push({ id, type, el });
}

function makePinEl(ownerId, pinName) {
  const pin = document.createElement('div');
  pin.className = 'pin low';
  pin.dataset.ownerId = ownerId;
  pin.dataset.pinName = pinName;
  pin.textContent = pinName;
  pin.addEventListener('click', (e) => {
    e.stopPropagation();
    onPinClick(pin);
  });
  return pin;
}

function onPinClick(pinEl) {
  if (!state.selectedPin) {
    state.selectedPin = pinEl;
    pinEl.classList.add('selected');
    return;
  }

  if (state.selectedPin === pinEl) {
    state.selectedPin.classList.remove('selected');
    state.selectedPin = null;
    return;
  }

  state.wires.push({ from: pinRef(state.selectedPin), to: pinRef(pinEl) });
  state.selectedPin.classList.remove('selected');
  state.selectedPin = null;
  redrawWires();
}

function pinRef(pinEl) {
  return {
    ownerId: pinEl.dataset.ownerId,
    pinName: pinEl.dataset.pinName,
  };
}

function redrawWires() {
  wiresSvg.innerHTML = '';
  for (const wire of state.wires) {
    const a = locatePin(wire.from.ownerId, wire.from.pinName);
    const b = locatePin(wire.to.ownerId, wire.to.pinName);
    if (!a || !b) continue;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', a.x);
    line.setAttribute('y1', a.y);
    line.setAttribute('x2', b.x);
    line.setAttribute('y2', b.y);
    line.setAttribute('stroke', '#4d4d4d');
    line.setAttribute('stroke-width', '2');
    wiresSvg.appendChild(line);
  }
}

function locatePin(ownerId, pinName) {
  const el = board.querySelector(`.pin[data-owner-id="${ownerId}"][data-pin-name="${pinName}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const parent = board.getBoundingClientRect();
  return { x: rect.left - parent.left + rect.width / 2, y: rect.top - parent.top + rect.height / 2 };
}

function makeDraggable(el) {
  let dx = 0;
  let dy = 0;
  let dragging = false;

  el.addEventListener('mousedown', (e) => {
    if (e.target.classList.contains('pin') || e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') return;
    dragging = true;
    const r = el.getBoundingClientRect();
    dx = e.clientX - r.left;
    dy = e.clientY - r.top;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const p = board.getBoundingClientRect();
    el.style.left = `${e.clientX - p.left - dx}px`;
    el.style.top = `${e.clientY - p.top - dy}px`;
    redrawWires();
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
  });
}

function updateUnoPins(pins) {
  Object.entries(unoDigitalMap).forEach(([name, idx]) => {
    const pin = board.querySelector(`.pin[data-owner-id="uno"][data-pin-name="${name}"]`);
    if (!pin) return;
    const isHigh = pins[idx] === 1;
    pin.classList.toggle('high', isHigh);
    pin.classList.toggle('low', !isHigh);
  });
}

function drivePeripherals(pins) {
  // 根据连线读取各外设所连 UNO 引脚电平。
  const resolveUnoDigital = (ownerId, targetPin) => {
    for (const w of state.wires) {
      const a = w.from.ownerId === ownerId && w.from.pinName === targetPin ? w.to : null;
      const b = w.to.ownerId === ownerId && w.to.pinName === targetPin ? w.from : null;
      const endpoint = a || b;
      if (!endpoint) continue;
      if (endpoint.ownerId !== 'uno') continue;
      const idx = unoDigitalMap[endpoint.pinName];
      if (idx === undefined) continue;
      return pins[idx];
    }
    return 0;
  };

  for (const c of state.components) {
    if (c.type === 'led') {
      const anode = resolveUnoDigital(c.id, 'ANODE');
      const cathode = resolveUnoDigital(c.id, 'CATHODE');
      const on = anode === 1 && cathode === 0;
      const color = c.el.querySelector('.led-color').value;
      c.el.querySelector('.led-dot').style.background = on ? color : '#333';
      c.el.querySelector('.led-dot').style.boxShadow = on ? `0 0 12px ${color}` : 'none';
    }

    if (c.type === 'segment') {
      const segPins = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
      const val = segPins.map((p) => resolveUnoDigital(c.id, p)).join('');
      c.el.querySelector('.seg').textContent = decodeSeg(val);
    }

    if (c.type === 'button' && c.el.dataset.pressed === '1') {
      // 这里只提供可视反馈，不把按钮反驱到 MCU（保持简化）
      c.el.style.borderColor = '#ff6600';
    } else if (c.type === 'button') {
      c.el.style.borderColor = '#bbb';
    }
  }
}

function decodeSeg(bits) {
  const map = {
    '1111110': '0', '0110000': '1', '1101101': '2', '1111001': '3',
    '0110011': '4', '1011011': '5', '1011111': '6', '1110000': '7',
    '1111111': '8', '1111011': '9',
  };
  const d = map[bits] ?? '-';
  return `${d}${d}`;
}

window.addEventListener('resize', redrawWires);
board.addEventListener('click', () => {
  if (state.selectedPin) {
    state.selectedPin.classList.remove('selected');
    state.selectedPin = null;
  }
});
