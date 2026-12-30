import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * base 说明：
 * - 生产构建部署在 GitHub Pages 的 /cat-island/ 子路径下，必须用绝对前缀
 * - 本地 dev 仍用 '/'，否则开发服务器需要带着子路径访问，预览会 404
 * 因此按命令类型区分，而不是写死一个值。
 */
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/cat-island/' : '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: true,
    port: 5173
  },
  build: {
    target: 'es2019',
    // Phaser 体积较大，单独拆包便于缓存；游戏代码保持精简
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser']
        }
      }
    }
  }
}));
