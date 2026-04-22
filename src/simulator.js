// 简化 UNO 仿真内核：
// 1) 支持加载 Intel HEX 文本并映射到 32KB Flash 缓冲区
// 2) 非完整 AVR 指令仿真，仅做“轻量节拍”运行：根据代码字节变化驱动数字引脚状态
// 3) 目标是提供可交互电路演示，而不是精确 MCU 模型

export class MiniUnoCore {
  constructor() {
    this.flash = new Uint8Array(32768);
    this.digitalPins = new Array(14).fill(0);
    this.running = false;
    this.pc = 0;
    this.tickTimer = null;
    this.tickCount = 0;
    this.onPinsUpdated = () => {};
  }

  loadHex(text) {
    this.flash.fill(0xff);
    const lines = text.split(/\r?\n/).filter(Boolean);
    for (const raw of lines) {
      if (!raw.startsWith(':')) continue;
      const line = raw.slice(1).trim();
      const len = parseInt(line.slice(0, 2), 16);
      const addr = parseInt(line.slice(2, 6), 16);
      const type = parseInt(line.slice(6, 8), 16);
      if (type === 0x00) {
        for (let i = 0; i < len; i++) {
          const b = parseInt(line.slice(8 + i * 2, 10 + i * 2), 16);
          if (addr + i < this.flash.length) this.flash[addr + i] = b;
        }
      } else if (type === 0x01) {
        break;
      }
    }
    this.pc = 0;
    this.tickCount = 0;
  }

  reset() {
    this.stop();
    this.pc = 0;
    this.tickCount = 0;
    this.digitalPins.fill(0);
    this.onPinsUpdated(this.digitalPins);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.tickTimer = setInterval(() => this.tick(), 20);
  }

  stop() {
    this.running = false;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  tick() {
    // 注意：这不是 AVR 指令级仿真。
    // 这里用 flash 数据作为可重复的激励源，让加载不同 HEX 时能观察不同引脚行为。
    const b0 = this.flash[this.pc % this.flash.length];
    const b1 = this.flash[(this.pc + 1) % this.flash.length];
    for (let i = 0; i < 14; i++) {
      const seed = (b0 ^ (b1 << (i % 3)) ^ this.tickCount ^ (i * 13)) & 0xff;
      const bit = (seed >> (i % 8)) & 1;
      this.digitalPins[i] = bit;
    }
    this.pc = (this.pc + 2) % this.flash.length;
    this.tickCount++;
    this.onPinsUpdated(this.digitalPins);
  }
}
