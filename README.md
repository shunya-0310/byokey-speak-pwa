# BYOKey Speak PWA（体験版）

BYOKey Speak PWAは、Gemini専用の登録不要BYOK型英会話PWAです。
ユーザー自身のGemini APIキーを、ユーザーのブラウザからGoogle Gemini APIへ直接送信します。

BYOKey Labは、APIキーを受信、保存、閲覧するためのアプリケーションサーバーやデータベースを持ちません。
APIキー、会話、Vocabulary、進捗、過去の分析結果はブラウザ内に保存されます。

## 体験版の範囲

PWA版は無料の体験版です。Geminiテキスト会話、Quick Assist、端末の音声入力・読み上げ、Gemini TTS、Vocabulary List、学習記録、コーチ設定、バックアップを利用できます。

- Daily Newsの配信・通知は利用できません。
- 新しい会話分析は利用できません。保存済みの分析結果は削除しません。
- CEFRはA1・A2のみ選べます。保存済みのB1〜C2設定はA2へ安全に切り替えます。

Daily News、会話分析、CEFR B1〜C2はAndroid製品版で利用できます: https://play.google.com/store/apps/details?id=com.byokeylab.speak

## 重要な注意

クライアント側でAPIキーを扱う構成は、Google公式の一般的なセキュリティ推奨とは異なります。
このPWAは、利用者がリスクを理解し、専用キー、利用制限、請求アラート、利用量確認、キーのローテーションを行う前提で提供します。

ソースコードはGitHubで公開し、データの保存先、通信先、APIキーの取扱いを第三者が確認できるようにします。
ただし、オープンソースであること自体がAPIキーを保護するものではありません。

## 外部通信

- `https://generativelanguage.googleapis.com`: Gemini API呼び出し。
- `wss://generativelanguage.googleapis.com`: Gemini Liveの双方向音声通信。WebSocket URLに利用者のキーを含むため、開発者ツールの接続情報や通信ログを共有しないでください。

独自API、Supabase、Cloudflare Functions、解析SDK、広告SDKは使いません。

## 音声モード

Settings の「レベル、コーチ設定」から、Gemini Live専用の声と発音のベースを選択できます。初期値はZephyrと米国英語です。変更は次のLiveから反映され、通常の読み上げ設定には影響しません。発音のベースを日本語にしても英語を使えます。説明と練習で使う言語はCoach Skillsで指定してください。

チャット右上の **Live** から同意して開始します。Gemini 4 Live にCEFRとCoach Skillsを渡し、日英混在で会話します。以前のチャット本文はLiveに送りません。最初にコーチが挨拶します。声が届かない場合は入力メーター、字幕、ブラウザのマイク権限を確認してください。

「シャドーイングがしたい」「普通の会話に戻って」と話すか、Live画面のモードボタンで切り替えます。シャドーイングでは発話による割り込みを無効にし、日本語で案内して英語のお手本を読むよう指示します。「もう一度」「次へ」「もっとゆっくり」はお手本の後に伝えてください。声での切り替えが難しいときはボタンを使えます。

切り替え時は同じマイクを使ってGoogleに再接続し、今回の直近4往復までの字幕（各発話の末尾500文字まで）を再送します。切り替え中の声は送信されません。文字起こしは通常の会話履歴として保存します。録音は保存しません。終了時に利用者の字幕があれば今回の文字起こしを設定中のテキストモデルに送信し、最大8件の表現を単語帳へ反映します。音声と語彙抽出にはAPI利用料がかかる場合があります。画面が非表示になるとマイクを停止します。タブを閉じると未保存分や語彙抽出が失われるため、終了ボタンで保存完了を確認してください。

ビルド後の `node scripts/e2e-live.mjs` はChromiumの疑似マイクと模擬APIで動作します。実際の声とGoogle APIを使った確認は別途必要です。

- **端末の読み上げ**: ブラウザ・OS標準音声を利用する無料モード。品質は端末により異なる。
- **Gemini TTS**: `gemini-3.8-flash-lite-tts` から受信した24 kHz PCM音声を順次再生するモード。読み上げ本文と声の指示は分けて送信します。API利用料が発生する場合があります。同じ返信の再生には端末内キャッシュを使います。保存済みの旧TTSモデル設定は起動時とバックアップ復元時に移行します。
- **読み上げ&マイクオート**: 返信を読み上げた後、英語マイクを自動で起動する補助モード。話し終えたら英マイクを押して送信する。

`public/voice-previews/` には、BYOKey Labが一回だけGemini TTSで生成した各音声の短い例文を同梱します。設定画面での声の試聴は静的ファイルの再生であり、利用者のAPIキーやGemini APIを使用しません。
現在の30音声の試聴素材は旧`gemini-3.1-flash-tts-preview`で生成したものです。実際の新モデルによる読み上げとは音質が異なる場合があります。生成元は`manifest.json`の音声ごとの`model`に記録します。

## 開発

```powershell
pnpm install
pnpm build
pnpm test
```

## 公開

Cloudflare Pagesでは静的ファイルだけを配信します。

- Build command: `pnpm build`
- Output directory: `dist`
- Functions、D1、KV、R2、Web Analyticsは追加しません。
