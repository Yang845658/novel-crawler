#!/bin/bash
# 補爬失敗章節腳本

PROJECT_DIR="/Users/yangwang/webgames/novel-crawler"
cd "$PROJECT_DIR"

echo "📖 Novel Crawler - 補爬失敗章節"
echo ""

# 查找失敗記錄文件
FAILED_FILE=$(find output -name "*-failed-chapters.txt" -type f | head -1)

if [ -z "$FAILED_FILE" ]; then
  echo "❌ 未找到失敗章節記錄文件"
  echo "請先運行主程序爬取小說"
  exit 1
fi

echo "找到失敗記錄：$FAILED_FILE"
echo ""

# 提取 URL 並補爬
echo "開始補爬失敗章節..."
node -e "
const fs = require('fs');
const path = require('fs').promises;

const failedFile = '$FAILED_FILE';
const content = fs.readFileSync(failedFile, 'utf-8');

// 提取 URL
const urls = content.match(/https:\/\/[^\s]+/g) || [];

console.log('找到 ' + urls.length + ' 個失敗章節');

if (urls.length === 0) {
  console.log('✅ 沒有需要補爬的章節');
  process.exit(0);
}

// 這裡只是列出 URL，實際補爬需要修改主程序
console.log('\\n請使用以下命令重新爬取:');
console.log('');
console.log('./run.sh \"https://www.00shu.la/book/138679/\"');
console.log('');
console.log('程序會自動跳過已存在的章節');
"
