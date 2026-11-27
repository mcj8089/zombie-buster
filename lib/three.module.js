// lib/three.module.js
// 说明：本作为 2D 横版游戏，采用 Canvas 2D 渲染，无需 Three.js。
// 该文件按交付规范保留（ES Module 形态），供将来 3D 化扩展或 importmap 引用。
// 2D 模式下不会被实际加载。
const THREE = {
  version: 'r160-placeholder',
  note: '2D Canvas mode active; Three.js is optional for this project.',
};
export { THREE };
export default THREE;
