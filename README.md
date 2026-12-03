# 塔克小工具 - 社群影片抓取插件

一個免費、開源、在瀏覽器本機運作的 Manifest V3 Chrome 擴充功能：讀取 Threads、X 或 Pinterest 目前畫面中的影片與 GIF，顯示預覽後下載，並以「作者 - 當天日期」自動命名。X 與 Pinterest 影片會選擇最高畫質的完整 MP4，不會誤下載 HLS 分段。

> [!IMPORTANT]
> 本工具只適用於你自行擁有、已取得權利人許可，或依適用法律得合法保存的媒體。貼文可公開瀏覽，不代表內容已進入公有領域，也不代表你已取得下載、重製、散布或重新上傳的權利。請先閱讀下方的[負責任使用與法律聲明](#負責任使用與法律聲明)。

## 功能

- X／Threads／Pinterest（包含 Idea／Story Pin）當前畫面影片與 GIF 掃描及預覽。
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

## YouTube（MP4／MP3，需本機 yt-dlp，僅 Windows）

YouTube 影片網址有簽章保護，高畫質影像與聲音分開傳輸，因此插件不自行解析，而是透過 Chrome Native Messaging 呼叫你電腦上的 [yt-dlp](https://github.com/yt-dlp/yt-dlp) 與 ffmpeg 下載、合併及轉檔。

1. 安裝相依工具：

   ```powershell
   winget install OpenJS.NodeJS yt-dlp.yt-dlp Gyan.FFmpeg
   ```

2. 到 `chrome://extensions/` 複製本插件的 ID（32 個英文字母）。
3. 在插件資料夾開啟 PowerShell，執行（只寫入目前使用者的登錄檔 HKCU）：

   ```powershell
   powershell -ExecutionPolicy Bypass -File native-host\install.ps1 -ExtensionId <插件 ID>
   ```

4. 重新載入插件，開啟 YouTube 影片頁（含 Shorts）並按「掃描」，選擇「下載 MP4」或「下載 MP3」。

- MP4：最高畫質的 H.264＋AAC，合併為單一 MP4，相容性最好（4K 等只有 VP9／AV1 的畫質不會選用）。
- MP3：最高音質，內嵌封面與標題資訊。
- 檔名：`頻道名稱 - 日期 - 影片標題`，固定存到使用者的 `Downloads` 資料夾。
- YouTube 改版導致失效時，先更新 yt-dlp：`winget upgrade yt-dlp.yt-dlp`。
- 移除：`powershell -ExecutionPolicy Bypass -File native-host\uninstall.ps1`。

YouTube 服務條款原則上禁止未經授權下載，請只下載你擁有權利或已取得授權的內容，並遵守下方的負責任使用聲明。

## 下載位置

新安裝預設交由 Chrome 儲存至瀏覽器設定的下載資料夾，通常是 `Downloads`；即使該資料夾位於系統槽，也不需要插件額外取得磁碟權限。

如需改存桌面或其他位置，可在設定中按「選擇資料夾」。Chrome 會開啟系統原生資料夾選擇器，選擇結果會保存在瀏覽器的 IndexedDB；之後影片會直接串流寫入該資料夾，若權限失效，Chrome 會再次要求確認。Chrome 本身不允許擴充功能自動核准敏感系統目錄，插件不會繞過這項安全限制。

## 更新

下載新版 Release ZIP 並解壓縮覆蓋原資料夾，接著到 `chrome://extensions/` 按插件卡片上的重新載入按鈕。

## 權限說明

- `activeTab`、`scripting`：只在使用者要求掃描時讀取目前 X／Threads／Pinterest 分頁中的媒體資訊。
- `webRequest`：辨識已載入的媒體來源。
- `sidePanel`：顯示插件側邊欄。
- `storage`：儲存主題等偏好設定。
- `downloads`：將媒體下載到 Chrome 的預設 Downloads 資料夾。

本擴充功能沒有要求 Chrome 的 `cookies` 權限，也不會直接讀取或匯出你的密碼、Cookie 或 Session Token。不過，網站請求可能沿用目前瀏覽工作階段，由瀏覽器自動附帶適用的登入憑證，因而提供登入後可見的內容；「瀏覽器看得到」不等於已取得下載或再利用授權。

## 隱私與資料處理

- 媒體辨識與下載都在使用者自己的瀏覽器中進行。
- 專案維護者沒有架設後端服務，不會收到媒體網址、帳號憑證、瀏覽紀錄或下載內容。
- 下載檔案會直接由來源平台的媒體主機傳送至使用者選擇的位置或 Chrome 預設下載資料夾。
- 主題設定可能依使用者的 Chrome 同步設定由瀏覽器同步；自訂資料夾授權保存在本機瀏覽器儲存空間。
- 上述說明不包含 X、Meta、Pinterest、Google 或其他第三方依其自身條款與隱私政策進行的資料處理。

## 偵測方式與限制

- X 與 Threads 只列出目前瀏覽器視窗範圍內的 `<video>`，避免把整個動態牆的影片混在一起。
- Pinterest 只接受目前網址中的 Pin ID，抓不到指定 Pin 時會顯示空清單，絕不以廣告或推薦內容補位。
- 同時記錄 Threads / X CDN 已載入的影片請求，用來處理網站常見的 `blob:` 播放網址。
- 若清單為空，將影片捲入畫面並播放一下後重新掃描；擴充功能首次安裝後需重新整理原本已開啟的分頁。
- 受 DRM、登入權限或平台傳輸策略保護的內容可能無法下載。請只下載你有權保存與使用的內容。

## 負責任使用與法律聲明

本專案提供的是一般用途的本機媒體保存工具，不提供任何媒體內容，也不代表內容權利人或平台授予下載權。使用者必須自行確認並遵守所在地法律、著作權、隱私權、肖像權及來源平台的服務條款。

請只用於下列媒體：

- 你自行創作或擁有完整權利的媒體。
- 權利人已明確允許你下載或保存的媒體。
- 以開放授權或公有領域方式提供，且你的使用符合其授權條件的媒體。
- 其他依適用法律明確允許保存的媒體；合理使用須依個案判斷，不能只因非營利或私人使用就自動成立。

請勿將本專案用於：

- 規避 DRM、加密、登入、驗證、付費牆、私人帳號、追蹤者限定、年齡或地區限制等技術或存取控制。
- 未經授權大量下載帳號內容、建立媒體資料庫，或使用機器人規避平台限制。
- 移除浮水印、作者標示、權利管理資訊或其他來源資訊。
- 未經授權重新上傳、散布、販售、公開播送、公開傳輸或以下載內容冒充自己的作品。
- 侵害著作權、商標權、隱私權、肖像權或違反任何適用法律及平台條款的用途。

本專案目前不宣稱能技術上辨識所有私人或受限內容。即使擴充功能能偵測或下載某個媒體，也不表示該行為合法、符合合理使用，或受到平台允許。

### English notice

This project is intended only for media that you own, have permission to download, or are otherwise legally permitted to save. Public availability does not mean that a work is free of copyright.

It is not intended to bypass DRM, access controls, authentication, private accounts, paywalls, age gates, or geographic restrictions. Users are solely responsible for complying with applicable laws, intellectual-property rights, privacy and publicity rights, and the terms of the relevant platforms.

This project is not affiliated with, endorsed by, or sponsored by X Corp., Meta Platforms, Inc., Pinterest, Inc., or Google LLC. It is provided as-is, without legal advice or any representation that a particular use is lawful or permitted by a platform.

### 第三方平台條款

本工具並未取得 X Corp.、Meta Platforms, Inc.、Pinterest, Inc. 或 Google LLC 的認可、贊助或授權，亦與這些公司沒有隸屬關係；所有第三方名稱與商標均屬其各自權利人所有。

第三方平台可能限制未經授權的自動化存取、資料收集或 scraping。使用本工具可能受下列現行條款及其後續版本影響：

- [X Terms of Service](https://x.com/en/tos)
- [Meta Automated Data Collection Terms](https://www.facebook.com/legal/automated_data_collection_terms)
- [Instagram Terms of Use](https://www.facebook.com/help/instagram/581066165581870)
- [Pinterest Terms of Service](https://policy.pinterest.com/en-gb/terms-of-service)

專案維護者不代表本工具符合每個使用者所在地的法律或每個平台的條款。平台可能變更其規則、限制功能、封鎖自動化行為或採取其他措施；使用者須自行承擔帳號限制、內容權利爭議及其他使用風險。

### 台灣著作權參考

依台灣經濟部智慧財產局公開資料，可公開瀏覽的著作仍受著作權保護；個人或家庭非營利重製仍須在合理範圍內，且是否構成合理使用應依具體情況判斷。規避防盜拷措施及提供相關規避技術另受規範。可參考：

- [著作權法第 51 條](https://www.tipo.gov.tw/tw/copyright/694-17686.html)
- [著作權法第 80 條之 2](https://www.tipo.gov.tw/tw/copyright/694-17503.html)
- [著作權法第 87 條](https://www.tipo.gov.tw/tw/copyright/694-17650.html)

本節是一般資訊，不構成法律意見，也不能取代律師依實際功能、宣傳方式、營利模式與使用情境提供的專業建議。若未來加入廣告、贊助、付費版本、批量下載、雲端代理或 Chrome Web Store 發佈，建議在上線前重新接受法律審查。

## 權利人聯絡

本 Repository 與 Release 不代管任何第三方社群影片。如果你是權利人，認為本專案本身包含侵權程式碼、文件或資產，請透過 [GitHub Issues](https://github.com/tackcrypto1031/tack-social-video-downloader/issues) 提供具體檔案、權利基礎與聯絡方式；維護者會進行合理審查。

## License

本專案原始碼以 [MIT License](LICENSE) 授權，Copyright © 2026 tackcrypto1031。

MIT License 僅授權本 Repository 中由專案權利人擁有的程式碼與文件，不授予任何第三方平台、商標、API、貼文或媒體內容的權利。MIT License 的免責與責任限制不會取代使用者遵守適用法律及第三方條款的義務。
