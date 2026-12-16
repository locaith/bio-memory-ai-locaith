# Bio-Memory: privacy

*Last updated: 16 December 2026. Applies to Bio-Memory on Windows (the Microsoft Store app and the one-line install), macOS and Linux,
and to the Claude Desktop extension and the Gemini CLI extension that start it.*

Bio-Memory is made by Locaith Solution Tech (Vietnam). It is a long-term memory for the AI apps on your computer. **It has no
account, no sign-in and no server of ours: nothing you or your AI apps put in it is sent to Locaith.**

## What it keeps, and where

- **Your memory**: the notes your AI apps save through Bio-Memory, the notes you add yourself, and, only if you turn it on, what it
  takes in from your AI conversations and the document folders you choose. It is one file on your computer:
  `Bio-Memory\memory.db` in your profile folder (`%USERPROFILE%` on Windows, your home folder on macOS and Linux), unless you chose
  another place.
- **Its settings**: a small file of its own (on Windows in `%LOCALAPPDATA%\bio-memory`) with your language and choices.
- **The AI apps you connect**: Bio-Memory writes one entry, `bio-memory`, in the settings of each AI app you choose (for example
  Claude Desktop, Codex, Gemini CLI, Cursor, VS Code), and keeps a copy of each file as it was before. Disconnecting takes the entry
  out.

## What leaves your computer

- **To the AI apps you connect**: when an AI app asks Bio-Memory to recall something, the notes it finds go to that app, and from
  there to the company that runs its model (Anthropic, OpenAI, Google and others), under that app's own privacy terms. Connect only
  the apps you trust with your memory.
- **Updates**: the Microsoft Store app is updated by the Microsoft Store. The copy installed with the one-line install asks GitHub
  (github.com/locaith/bio-memory-ai-locaith) for a newer release when its window opens, at most once every ten minutes; nothing of
  your memory and nothing that identifies you is in that request (GitHub sees your IP address, as for any download). You can turn
  this off in the window (Privacy).
- **Web AIs, only if you start it**: `bio-memory web start` lets a web AI (ChatGPT, Claude.ai) reach your memory through a tunnel
  you set up; what it recalls then passes through the tunnel's provider and the web AI's company. Nothing of this runs unless you
  start it.

Nothing else: no analytics, no telemetry, no advertising, no tracking.

## In the background (optional)

Off until you turn it on. When on, Bio-Memory starts with your session, without a window, and every ten minutes takes in new AI
conversations and new or changed documents in the folders you chose. It sends nothing anywhere. Turn it off in the window
(Privacy), with `bio-memory background off`, or in Windows Settings › Apps › Startup.

## Forgetting, and removing it

- Ask your AI app (or use the window) to forget a note: it is taken out, and the window shows what was forgotten.
- Uninstalling the program leaves your memory file where it is, so that nothing you kept is lost by accident. Delete the
  `Bio-Memory` folder in your profile to remove it for good.

## Children

Bio-Memory is a general productivity tool and is not directed at children.

## Contact

Locaith Solution Tech — locaithsolution@locaith.com — https://github.com/locaith/bio-memory-ai-locaith

---

## Tiếng Việt

*Cập nhật 16/12/2026.* Bio-Memory do Locaith Solution Tech làm: trí nhớ dài hạn cho các ứng dụng AI trên máy của bạn. **Không tài
khoản, không đăng nhập, không máy chủ nào của chúng tôi: không gì bạn hay AI của bạn đưa vào được gửi về Locaith.**

- **Giữ gì, ở đâu**: trí nhớ là một tệp trên máy bạn, `Bio-Memory\memory.db` trong thư mục người dùng (trừ khi bạn chọn chỗ khác);
  cài đặt nhỏ của chương trình ở `%LOCALAPPDATA%\bio-memory`; với mỗi ứng dụng AI bạn chọn nối, chương trình ghi một mục
  `bio-memory` vào cài đặt của ứng dụng đó (có giữ bản cũ), ngắt kết nối thì gỡ mục đó.
- **Cái gì ra khỏi máy**: khi ứng dụng AI bạn đã nối hỏi Bio-Memory, các ghi chú tìm được đi tới ứng dụng đó và công ty chạy mô hình
  của nó, theo điều khoản của ứng dụng đó. Bản trên Microsoft Store do Store cập nhật; bản cài bằng một dòng lệnh hỏi GitHub có bản
  mới không (không kèm gì trong trí nhớ, tắt được). `bio-memory web start` chỉ chạy khi bạn tự bật. Không phân tích, không quảng
  cáo, không theo dõi.
- **Chạy nền**: tắt cho tới khi bạn bật; tắt lại ở cửa sổ (Riêng tư), bằng `bio-memory background off`, hoặc Cài đặt Windows ›
  Ứng dụng › Khởi động.
- **Quên và gỡ**: nhờ AI (hoặc cửa sổ) quên một ghi chú là gỡ hẳn. Gỡ chương trình vẫn giữ tệp trí nhớ; muốn xoá hẳn thì xoá
  thư mục `Bio-Memory` trong thư mục người dùng.
- **Liên hệ**: locaithsolution@locaith.com
