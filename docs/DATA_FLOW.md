# BYOKey Speak PWA データフロー

確認日: 2026-08-11

| データ | ブラウザ保存 | 外部送信先 | BYOKey Labのアプリサーバー | バックアップ |
| --- | --- | --- | --- | --- |
| Gemini APIキー | 暗号化IndexedDBまたはsession memory | Google Gemini API | 送信しない | 含めない |
| 会話本文 | IndexedDB | Google Gemini API | 送信しない | 含める |
| Coach Skills | IndexedDB | Google Gemini API | 送信しない | 含める |
| CEFR | IndexedDB | Google Gemini API | 送信しない | 含める |
| Vocabulary・学習メモ | IndexedDB | 通常は送信しない | 送信しない | 含める |
| 会話分析対象 | IndexedDB | 利用者操作時にGoogle Gemini API | 送信しない | 結果を含める |
| Daily News | IndexedDB cache | 公開JSONをGET | 利用者データを送らない | 含めない |
| 端末の読み上げ | 原則保存しない | 通常は外部送信しない。端末・ブラウザ実装に依存 | 送信しない | 含めない |
| Gemini TTSの読み上げ本文・音声 | 同じ返信の音声だけを端末内キャッシュへ保存しうる | 利用者操作時にGoogle Gemini API | 送信しない | 含めない |
| Gemini Liveの音声・文字起こし | 字幕を会話履歴へ保存。シャドーイングのマイク音声（最大60秒分）と直前のお手本はメモリのみ | 同意後にフリートークの音声はGoogle Gemini Live APIへ送信。シャドーイングの音声は発話ごとにGoogle Gemini APIで独立して文字起こし。練習の指示、照合結果、切り替え時の直近の字幕はLiveへ送信。終了時に語彙抽出用に今回の文字起こしをGoogle Gemini APIへ送信 | 送信しない | 文字起こしと登録語彙を含む |
| 音声入力 | 原則保存しない | ブラウザの音声認識サービスの場合がある | 送信しない | 含めない |

APIキー、会話本文、Coach Skills、学習履歴は、BYOKey Labが運営するアプリケーションサーバーやデータベースへ送信されません。
AI処理に必要なデータは、利用者のブラウザからGoogle Gemini APIへ直接送信されます。
静的ファイルを配信するホスティング事業者は、一般的なWeb配信に伴うアクセス情報を処理する場合があります。
