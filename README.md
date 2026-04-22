# UNO Mini Simulator（从零实现）

一个**独立、功能简化**的 Arduino UNO 仿真应用（前端纯 HTML/CSS/JS）：

- 处理器：1 个 UNO 模块（固定）
- 外设：
  - 轻触按钮：2~4（允许添加到 4 个）
  - 多色 LED：3~8（允许添加到 8 个）
  - 2 位共阳数码管：1 个
- 支持加载 `.hex` 文件进行仿真驱动（简化内核，不是完整 AVR 指令级仿真）

## 参考的现有项目（调研）

1. AVR8js（Wokwi 开源的 AVR 8-bit 仿真核心）
   - https://github.com/wokwi/avr8js
2. Wokwi Simulator（工业级在线仿真）
   - https://wokwi.com/
3. simavr（桌面端 AVR 仿真器）
   - https://github.com/buserror/simavr

> 设计取向：参考以上项目的“HEX 驱动 + 元件仿真 + 连线”思路，但本仓库实现的是教育/演示用途的轻量最小可用版本。

## 快速启动

```bash
python3 -m http.server 5173
# 浏览器打开 http://localhost:5173
```

## 当前实现范围

- 拖拽外设到画布。
- 点击引脚两次完成连线。
- 加载 HEX 后可以运行/停止/复位。
- UNO 数字口 D0~D13 会动态变化并驱动 LED/数码管显示。

## 已知限制

- **不是完整 ATmega328P 指令级仿真**，而是使用 HEX 数据作为确定性激励源。
- 按钮目前仅提供按压视觉反馈，暂未回灌到 MCU 输入引脚。
- 数码管目前做了简化段码显示。
