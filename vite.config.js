import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import obfuscator from 'rollup-plugin-obfuscator'

export default defineConfig({
  server: {
    host: '0.0.0.0'
  },
  plugins: [
    vue(),
    // 1. 高强度混淆：用于 API 签名等敏感逻辑
    obfuscator({
      include: ['src/api/userScore.js'],
      options: {
        compact: true,
        controlFlowFlattening: true,
        controlFlowFlatteningThreshold: 0.8,
        deadCodeInjection: true,
        deadCodeInjectionThreshold: 0.5,
        debugProtection: false,
        disableConsoleOutput: true,
        identifierNamesGenerator: 'hexadecimal',
        log: false,
        renameGlobals: false,
        rotateStringArray: true,
        selfDefending: true,
        stringArray: true,
        stringArrayEncoding: ['rc4'],
        stringArrayThreshold: 0.75,
        unicodeEscapeSequence: false
      }
    }),
    // 2. 高性能混淆：用于游戏核心逻辑
    obfuscator({
      include: ['src/game/TetrisEngine.js'],
      options: {
        compact: true,
        controlFlowFlattening: false,
        deadCodeInjection: false,
        debugProtection: false,
        disableConsoleOutput: true,
        identifierNamesGenerator: 'mangled',
        log: false,
        renameGlobals: false,
        rotateStringArray: true,
        selfDefending: false,
        stringArray: true,
        stringArrayEncoding: [],
        stringArrayThreshold: 0.3,
        unicodeEscapeSequence: false
      }
    })
  ],
  base: './', // 使得打包后的路径为相对路径，方便直接打开
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    minify: 'terser', // 使用 terser 进行混淆
    terserOptions: {
      compress: {
        drop_console: true, // 打包时移除 console
        drop_debugger: true
      }
    }
  }
})
