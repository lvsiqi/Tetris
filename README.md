# Vue 3 俄罗斯方块项目文档

本项目已使用 Vue 3 + Vite 重构，支持代码混淆和模块化开发。

## 目录结构

```
vue-tetris-h5/
├── dist/               # 打包输出目录
├── public/             # 静态资源
├── src/
│   ├── api/            # API 交互模块
│   │   └── userScore.js
│   ├── game/           # 游戏核心逻辑
│   │   └── TetrisEngine.js
│   ├── App.vue         # 主应用组件
│   ├── main.js         # 入口文件
│   └── style.css       # 全局样式
├── index.html          # HTML 入口
├── package.json        # 项目配置
├── vite.config.js      # Vite 构建配置
└── README.md           # 说明文档
```

## 开发运行

1.  **安装依赖**
    ```bash
    npm install
    ```

2.  **启动开发服务器**
    ```bash
    npm run dev
    ```
    访问控制台输出的地址（通常是 `http://localhost:5173`）。

## 打包构建

本项目配置了 `terser` 进行代码混淆和压缩。

1.  **构建生产版本**
    ```bash
    npm run build
    ```

2.  **构建产物**
    构建完成后，文件会生成在 `dist` 目录下。
    *   `dist/index.html`: 入口文件
    *   `dist/assets/`: 包含混淆后的 JS 和 CSS 文件

3.  **本地预览打包结果**
    ```bash
    npm run preview
    ```

## 配置说明

### API 配置
在 `src/api/userScore.js` 中修改后端地址：
```javascript
const API_BASE_URL = 'http://localhost:9000'
const API_SECRET = 'game-server-2024'
```

### 混淆配置
在 `vite.config.js` 中：
```javascript
build: {
  minify: 'terser',
  terserOptions: {
    compress: {
      drop_console: true, // 移除 console.log
      drop_debugger: true
    }
  }
}
```

## 游戏逻辑
*   **核心引擎**: `src/game/TetrisEngine.js` 封装了 Canvas 绘制、碰撞检测、方块移动等逻辑，与 Vue 组件解耦。
*   **状态管理**: Vue 组件通过回调函数接收游戏状态（分数、结束等），并响应式更新 UI。
