#!/bin/bash
# Novel Crawler 啟動腳本 - 可在任何位置運行
# 使用絕對路徑，避免目錄錯誤

# 項目絕對路徑
PROJECT_DIR="/Users/yangwang/webgames/novel-crawler"

# 檢查目錄是否存在
if [ ! -d "$PROJECT_DIR" ]; then
    echo "❌ 錯誤：項目目錄不存在"
    echo "路徑：$PROJECT_DIR"
    exit 1
fi

# 切換到項目目錄
cd "$PROJECT_DIR" || exit 1

# 檢查 node_modules 是否存在
if [ ! -d "node_modules" ]; then
    echo "❌ 依賴未安裝，正在安裝依賴..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依賴安裝失敗"
        exit 1
    fi
fi

# 檢查是否有 URL 參數
if [ -z "$1" ]; then
    echo "❌ 請提供小說 URL"
    echo ""
    echo "用法：$0 <小說 URL>"
    echo ""
    echo "示例:"
    echo "  $0 \"https://www.00shu.la/book/138679/\""
    echo "  $0 \"https://www.00shu.la/book/123456/\""
    echo ""
    echo "支持的網站:"
    echo "  - 00 小說網：https://www.00shu.la"
    echo ""
    exit 1
fi

# 運行爬蟲
echo "📖 Novel Crawler - 小說爬蟲"
echo "項目目錄：$PROJECT_DIR"
echo "目標 URL: $1"
echo ""
node index.js "$1"
