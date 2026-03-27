# Novel Crawler - 小說爬蟲

一個支持多個小說網站的通用爬蟲工具，使用 Puppeteer 繞過反爬蟲機制。

## 功能特點

- ✅ 使用 Puppeteer 模擬真實瀏覽器
- ✅ 自動檢測站點類型
- ✅ 靈活選擇器系統（適應不同 HTML 結構）
- ✅ 提取小說章節和內容
- ✅ 保存為 TXT 格式
- ✅ 斷點續傳支持（每 10 章自動保存）
- ✅ 詳細的錯誤處理和日誌記錄

## 支持的站點

| 站點 | URL | 狀態 | 備註 |
|------|-----|------|------|
| 00 小說網 | https://www.00shu.la | ✅ 完全支持 | 無反爬蟲保護 |
| 69 書吧 | https://www.69shuba.com | ⚠️ 需手動驗證 | Cloudflare 保護嚴格 |
| 起點中文網 | https://www.qidian.com | ⚠️ 需登錄 | 部分內容需要登錄 |
| QQ 閱讀 | https://m.qidian.com | ⚠️ 需登錄 | 部分內容需要登錄 |
| QQ 閱讀書城 | https://m.qqxsww.com | ❌ 不可用 | 網站無法連接 |

**注意**: 由於各網站的反爬蟲機制不同，建議先使用 `node test-sites.js` 測試目標站點的可用性。

## 安裝

```bash
npm install
```

## 使用

```bash
# 爬取單本小說
node index.js <小說 URL>

# 示例
node index.js https://www.69shuba.com/book/58960.htm
```

## 開發流程

遵循 **測試 - 分析 - 修改** 循環：
1. 測試目標站點
2. 分析 HTML 結構差異
3. 修改適配代碼
4. 重複直到無錯誤

## License

MIT
