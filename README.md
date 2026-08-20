# 塔克小工具 - 社群影片抓取插件

一個 Manifest V3 Chrome 擴充功能：讀取 Threads、X 或 Pinterest 目前畫面中的影片與 GIF，顯示預覽後下載，並以「作者 - 當天日期」自動命名。X 與 Pinterest 影片會選擇最高畫質的完整 MP4，不會誤下載 HLS 分段。

## 功能

- X／Threads／Pinterest 當前畫面影片與 GIF 掃描及預覽。
- 全部／GIF／MP4 分類切換。
- 最高畫質完整 MP4 下載。
- Chrome 原生側邊欄與手動掃描。
- 深色／淺色液態玻璃介面。
- 預設下載至 Chrome 的 Downloads，亦可使用原生資料夾選擇器改存其他位置。
- 作者、日期與多影片序號自動命名。

## 從 Release 安裝

1. 前往 [Releases](https://github.com/tackcrypto1031/tack-social-video-downloader/releases/latest)。
2. 下載最新的 `tack-social-video-downloader-vX.Y.Z.zip`。
3. 將 ZIP 完整解壓縮到固定資料夾；安裝後請勿刪除該資料夾。
4. 開啟 `chrome://extensions/`。
5. 開啟右上角「開發人員模式」。
6. 選擇「載入未封裝項目」，並選取剛才解壓縮的資料夾。
7. 重新整理已開啟的 Threads／X 分頁。

Chrome 不支援直接安裝未上架 Chrome Web Store 的 ZIP，因此必須先解壓縮，再使用「載入未封裝項目」。

## 從原始碼安裝

1. 開啟 `chrome://extensions/`。
2. 開啟右上角「開發人員模式」。
3. 選擇「載入未封裝項目」。
4. 選擇本專案資料夾。
5. 安裝或更新後，在 `chrome://extensions/` 按一下「塔克小工具 - 社群影片抓取插件」的重新載入按鈕，再重新整理已開啟的 Threads／X 分頁。

## 使用

1. 將要下載的 Threads／X 貼文影片或 Pinterest Pin 捲到目前視窗內；若是 X，建議先播放一下影片，讓網站載入媒體來源。
2. 點擊「塔克小工具 - 社群影片抓取插件」圖示，Chrome 會在右側開啟固定側邊欄。
3. 按「掃描」才會開始辨識目前畫面；打開側邊欄本身不會自動掃描。
4. 使用「全部／GIF／MP4」切換分類。
5. 依預覽選擇單筆下載，或按「全部下載」。

預設檔名：

```text
tack1031 - 2026-08-20.mp4
tack1031 - 2026-08-20-2.mp4
```

## 下載位置

新安裝預設交由 Chrome 儲存至瀏覽器設定的下載資料夾，通常是 `Downloads`；即使該資料夾位於系統槽，也不需要插件額外取得磁碟權限。

如需改存桌面或其他位置，可在設定中按「選擇資料夾」。Chrome 會開啟系統原生資料夾選擇器，選擇結果會保存在瀏覽器的 IndexedDB；之後影片會直接串流寫入該資料夾，若權限失效，Chrome 會再次要求確認。Chrome 本身不允許擴充功能自動核准敏感系統目錄，插件不會繞過這項安全限制。

## 更新

下載新版 Release ZIP 並解壓縮覆蓋原資料夾，接著到 `chrome://extensions/` 按插件卡片上的重新載入按鈕。

## 權限說明

- `activeTab`、`scripting`：只在使用者要求掃描時讀取目前 X／Threads 分頁中的影片元素。
- `webRequest`：辨識已載入的媒體來源。
- `sidePanel`：顯示插件側邊欄。
- `storage`：儲存主題等偏好設定。
- `downloads`：將媒體下載到 Chrome 的預設 Downloads 資料夾。

## 偵測方式與限制

- X 與 Threads 只列出目前瀏覽器視窗範圍內的 `<video>`，避免把整個動態牆的影片混在一起。
- Pinterest 只接受目前網址中的 Pin ID，抓不到指定 Pin 時會顯示空清單，絕不以廣告或推薦內容補位。
- 同時記錄 Threads / X CDN 已載入的影片請求，用來處理網站常見的 `blob:` 播放網址。
- 若清單為空，將影片捲入畫面並播放一下後重新掃描；擴充功能首次安裝後需重新整理原本已開啟的分頁。
- 受 DRM、登入權限或平台傳輸策略保護的內容可能無法下載。請只下載你有權保存與使用的內容。
