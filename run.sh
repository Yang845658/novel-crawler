#!/bin/bash
# Novel Crawler 啟動腳本
# 使用此腳本運行，避免目錄錯誤

# 獲取腳本所在目錄
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# 切換到項目目錄
cd "$SCRIPT_DIR"

# 檢查 node_modules 是否存在
if [ ! -d "node_modules" ]; then
    echo "❌ 依賴未安裝，正在安裝依賴..."
    npm install
fi

# 檢查是否有 URL 參數
if [ -z "$1" ]; then
    echo "❌ 請提供小說 URL"
    echo ""
    echo "用法：./run.sh <小說 URL>"
    echo ""
    echo "示例:"
    echo "  ./run.sh \"https://www.00shu.la/book/138679/\""
    echo ""
    exit 1
fi

# 運行爬蟲
echo "📖 開始爬取小說..."
echo "URL: $1"
echo ""
node index.js "$1"
