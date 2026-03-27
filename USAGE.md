# Novel Crawler - 使用指南

## 快速開始

### 1. 安裝依賴

```bash
cd novel-crawler
npm install
```

### 2. 測試站點可用性

在爬取之前，先測試目標站點是否可訪問：

```bash
node test-sites.js
```

### 3. 爬取小說

```bash
node index.js <小說 URL>
```

示例：
```bash
node index.js https://www.69shuba.com/book/58960.htm
```

---

## 支持的站點

| 站點 | URL | 狀態 | 說明 |
|------|-----|------|------|
| 69 書吧 | https://www.69shuba.com | ⚠️ | 有 Cloudflare 保護，可能需要手動驗證 |
| 起點中文網 | https://www.qidian.com | ⚠️ | 部分內容需要登錄 |
| QQ 閱讀 | https://m.qidian.com | ⚠️ | 部分內容需要登錄 |

**注意**: 由於各網站的反爬蟲機制，建議先測試再爬取。

---

## 配置選項

### 使用 Cookie（針對需要登錄的站點）

1. 複製配置示例文件：
```bash
cp config.example.js config.js
```

2. 獲取 Cookie：
   - 在瀏覽器中登錄網站
   - 打開開發者工具（F12）
   - 找到 Application/Storage → Cookies
   - 複製需要的 Cookie

3. 編輯 `config.js`，填入 Cookie

### 使用代理

如果遇到 IP 限制，可以配置代理：

```javascript
// config.js
module.exports = {
  proxy: {
    host: '127.0.0.1',
    port: 7890
  }
};
```

---

## 自定義站點支持

要添加新的小說網站支持，編輯 `index.js` 中的 `siteAdapters`：

```javascript
const siteAdapters = {
  'newsite': {
    name: '新網站名稱',
    patterns: ['newsite.com'],
    selectors: {
      title: ['h1', '.book-title'],
      chapterList: ['.catalog a', '.chapter-list a'],
      chapterContent: ['#content', '.content']
    }
  }
};
```

**說明**:
- `patterns`: URL 匹配模式
- `selectors`: HTML 選擇器（可多個，會自動嘗試）
  - `title`: 小說標題選擇器
  - `chapterList`: 章節列表選擇器
  - `chapterContent`: 章節內容選擇器

---

## 輸出格式

爬取的小說會保存為 TXT 文件：

```
output/
└── 小說標題/
    └── 小說標題.txt
```

文件包含：
- 小說標題
- 來源 URL
- 爬取時間
- 所有章节內容

---

## 常見問題

### Q: 為什麼顯示 403 Forbidden？
A: 網站有反爬蟲保護。嘗試：
1. 使用 Cookie 配置
2. 使用代理
3. 選擇其他網站

### Q: 為什麼章節列表為空？
A: 可能是：
1. HTML 結構不匹配 - 需要添加正確的選擇器
2. 頁面需要登錄 - 配置 Cookie
3. 網站有保護 - 嘗試其他網站

### Q: 爬取速度太慢？
A: 可以調整延遲時間：
```javascript
// config.js
download: {
  delay: 300  // 減少延遲（但可能增加被封鎖風險）
}
```

### Q: 中途失敗怎麼辦？
A: 爬蟲每 10 章自動保存一次。重新運行即可從中斷處繼續。

---

## 注意事項

1. **合法使用**: 僅用於個人學習和研究
2. **版權尊重**: 不要分發爬取的內容
3. **網站負載**: 設置合適的延遲，避免對網站造成壓力
4. **封鎖風險**: 頻繁爬取可能導致 IP 被封鎖

---

## 技術細節

### 架構

```
NovelCrawler
├── 站點檢測 (detectAdapter)
├── 頁面獲取 (fetchPage)
│   └── Puppeteer 瀏覽器
├── 信息提取
│   ├── getNovelInfo (標題)
│   ├── getChapterList (章節列表)
│   └── getChapterContent (章節內容)
└── 爬取控制 (crawl)
    └── 進度跟蹤 + 錯誤處理
```

### 依賴

- **puppeteer**: 瀏覽器自動化
- **cheerio**: HTML 解析
- **fs/path**: 文件操作

---

## 開發者

如有問題或建議，歡迎提交 Issue。
