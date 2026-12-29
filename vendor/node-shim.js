// 浏览器侧 Node 内置模块最小垫片：fengari 的 io/os/debug 原生路径在浏览器不触发，
// 仅用于让 esbuild 完成打包，实际 Lua 文件加载由 package.loaders 通过 XHR 提供。
const noop = function () {};
module.exports = new Proxy(noop, {
  get(_, k) {
    if (k === 'platform') return () => 'browser';
    if (k === 'EOL') return '\n';
    if (k === 'default' || k === '__esModule') return undefined;
    return noop;
  }
});
