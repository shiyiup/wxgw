import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Vite 单页哈希路由构建配置：相对基准路径全场景通配（同时兼容自定义域名根路径与子路径部署）+ 四馆按需懒加载 + Three.js 独立分包
export default defineConfig({
  // 使用相对路径，同时兼容自定义域名（如 https://wxgw.你的域名.com/#/）与 GitHub 默认子路径（/wxgw/#/）
  base: './',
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
