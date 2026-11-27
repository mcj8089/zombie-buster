// config/domains.config.js
// 域名授权配置：仅允许 localhost 与 pipygames.com 正常运行。
// 其他域名加载完成后等待 3 秒自动跳转至 redirectTo。
export const DOMAINS = {
  // 允许的域名（host 部分，忽略协议/端口）
  allowed: ['localhost', '127.0.0.1', 'pipygames.com', 'www.pipygames.com'],
  // 被拦截后跳转的目标站点
  redirectTo: 'https://pipygames.com',
  // 等待时长（毫秒）
  waitMs: 3000,
};
