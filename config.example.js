/**
 * 配置文件示例
 * 
 * 複製此文件為 config.js 並填入您的配置
 */

module.exports = {
  // Cookie 配置（用於需要登錄的站點）
  cookies: [
    {
      name: 'cookie_name',
      value: 'cookie_value',
      domain: '.qidian.com',
      path: '/'
    }
    // 添加更多 cookie...
  ],
  
  // 代理配置（可選）
  proxy: {
    host: '127.0.0.1',
    port: 7890
  },
  
  // 下載設置
  download: {
    // 章節間延遲（毫秒）
    delay: 500,
    
    // 每多少章保存一次
    saveInterval: 10,
    
    // 超時時間（毫秒）
    timeout: 30000
  },
  
  // 輸出設置
  output: {
    // 默認輸出目錄
    dir: './output',
    
    // 文件編碼
    encoding: 'utf-8'
  }
};
