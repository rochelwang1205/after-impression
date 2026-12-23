# after:impression

每天一幅畫，提醒自己放鬆。

- 今天：依日期選出一幅畫，配上療癒的話、介紹和放鬆小練習
- 慢慢看：帶你看三個細節
- 呼吸：一分鐘呼吸練習
- 分享：做成分享卡片或手機桌布，存到相簿
- 提醒：每日推播（iPhone 要先加到主畫面），或改用行事曆

## 在自己的電腦上執行

    python3 -m http.server 8000

然後打開 http://localhost:8000 。沒有需要安裝的套件，也沒有建置步驟。

## 新增一幅畫

1. 把圖片放進 `img/`，檔名是 `<id>.jpg`
2. 在 `paintings.js` 加一筆資料
3. 把 `sw.js` 的版本號 `V` 加一（改動任何檔案都要）

## 每日推播服務

`push/` 是一個 Cloudflare Worker，免費方案就夠用。它只存推播網址與金鑰、提醒時間和時區。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/rochelwang1205/after-impression/tree/main/push)

部署後，把 Worker 的網址填進 `config.js` 的 `PUSH_URL`，再把 `sw.js` 的版本號加一。
測試：`cd push && npm test`

## 圖片來源

畫家都已過世超過 70 年。《睡蓮》《臥室》《大碗島的星期日下午》《乾草堆，夏末》的圖片來自芝加哥藝術博物館，《星夜》《紅色的和諧》來自維基共享資源，其餘是專案原本收集的圖片。
