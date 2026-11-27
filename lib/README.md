# lib/ — 第三方依赖目录

本作《ZOMBIE BUSTER / 毁灭僵尸》为 **2D 横版动作射击**，渲染层使用原生 **Canvas 2D**，
因此运行时不需要 Three.js，工程可完全离线单机运行，无 CDN 依赖。

- `three.module.js`：按交付规范保留占位文件（ES Module 形态），供未来 3D 化扩展或
  `importmap` 引用；2D 模式下不会被实际加载。
- 所有美术/音频均为本地原创资源（`assets/`），无外部网络依赖。
