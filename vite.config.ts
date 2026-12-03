import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Vite 单页哈希路由构建配置：统一文根 /wxgw/ + 四馆按需懒加载 + Three.js 独立分包
export default defineConfig({
  // 项目统一部署文根（对应 GitHub Pages 仓库名 wxgw）
  base: '/wxgw/',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      input: resolve(__dirname, 'index.html'),
      output: {
        // 将 Three.js 独立拆包，仅在访问 #/sunmao 时按需加载并最大化浏览器长期缓存命中
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          return undefined;
        },
      },
    },
  },
});
