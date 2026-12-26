# Everyday American, Vocab 5000 và Ngữ pháp

Ứng dụng web cá nhân để học tiếng Anh Mỹ, gồm ba phần: 2.106 cụm từ giao tiếp (Everyday American), 4.910 từ vựng (Vocab 5000) và 93 chủ điểm ngữ pháp. Bấm nhãn ở tiêu đề để chuyển phần. Các phần dùng chung cài đặt và key AI, còn tiến độ học tính riêng. Chạy hoàn toàn trên trình duyệt: không đăng nhập, không máy chủ, dữ liệu học lưu trên thiết bị.

Có danh sách và tìm kiếm, bài học, Flashcard, luyện tập và luyện phát âm có AI chấm, thống kê, sao lưu, chế độ tối và học offline. Đã biên soạn 2098 bài học trên 2.106 cụm, 4910 bài trên 4.910 từ và đủ 93 chủ điểm ngữ pháp.

## Chạy trên máy

Cần Node 22.12 trở lên.

```bash
npm ci
npm run dev        # mở bản phát triển
npm run build      # tạo dữ liệu, kiểm tra, rồi build ra dist/
npm run validate   # kiểm tra dữ liệu, chạy trước mỗi lần commit dữ liệu
npm test
```

## Dữ liệu

- `data-src/` là nguồn để sửa. `public/data/` do `npm run data` sinh ra, không sửa tay.
- `data-src/everyday-american/phrases.json`: danh mục 2.106 cụm.
- `data-src/everyday-american/lessons/`: bài học, mỗi file là một bài hoặc một mảng bài. Quy trình biên soạn nằm ở `prompts/lam-giau-bai-hoc.md`.
- `data-src/everyday-american/link-overrides.json`: chặn hoặc thêm dạng chữ khi liên kết chéo bắt nhầm hoặc bỏ sót.
- `data-src/vocab-5000/`: danh mục `words.json` và các bài học từ vựng.
- `data-src/grammar/`: danh mục `topics.json` và các bài học ngữ pháp.
- Hình minh hoạ của Vocab 5000 nằm ở `data-src/vocab-5000/images/<số thứ tự 4 chữ số>-<số nghĩa>.webp` (720×540). Thêm hoặc thay hình xong thì chạy `npm run data` để gói lại vào `public/images/`; thư mục đó không đưa vào git.

Thêm một bộ từ vựng: tạo thư mục mới trong `data-src/` với `phrases.json` và `taxonomy.json`, thêm một dòng vào `data-src/collections.json`, rồi chạy `npm run data`.

## Bài học

Cách soạn và kiểm soát chất lượng bài học ở [docs/QUALITY.md](docs/QUALITY.md).

## Giọng đọc

Trong Cài đặt có ba nguồn giọng:

- **Tạo sẵn** (mặc định): giọng AI Kokoro, đã tạo sẵn cho mọi câu của các bài học và nằm trong `public/audio/`. Không cần key, nghe được khi mất mạng nếu bài đã mở một lần.
- **Gemini**: tạo bằng key của bạn khi bấm loa, rồi lưu trên máy để nghe lại.
- **Của máy**: giọng của trình duyệt.

Sau khi thêm hoặc sửa bài học, chạy lại `scripts/audio/make.py` (cách cài ghi ở đầu file). Câu chưa có giọng tạo sẵn vẫn đọc được bằng giọng của máy.

## Key AI

Bấm nút chìa khoá, chọn Thêm key, chọn nhà cung cấp rồi dán key. Hỗ trợ Google Gemini, OpenAI, Anthropic, OpenRouter và máy chủ tương thích OpenAI. Chỉ Gemini và OpenAI nghe được bản ghi âm khi chấm phát âm.

Key lưu trong trình duyệt của máy bạn, có thể mã hoá bằng mật khẩu tự đặt. Key không nằm trong mã nguồn hay file sao lưu tiến độ, và chỉ được gửi tới chính nhà cung cấp đó.

## Sao lưu tiến độ

Trang Cá nhân có nút Xuất và Nhập tiến độ. Nhập là gộp thêm, không ghi đè dữ liệu mới hơn. iPhone có thể xoá dữ liệu web khi lâu không mở ứng dụng, nên hãy xuất file định kỳ.

## Cài lên iPhone và học offline

Mở địa chỉ ứng dụng bằng Safari, bấm nút Chia sẻ rồi chọn "Thêm vào MH chính". Cần mở ứng dụng một lần khi có mạng; sau đó danh sách, tìm kiếm và Flashcard chạy được khi mất mạng. Bài học đọc được offline sau khi đã mở, hoặc khi đã mở một bài khác cùng nhóm 100 số thứ tự.

Học offline chỉ hoạt động ở bản build chạy trên HTTPS hoặc localhost, không hoạt động với `npm run dev`.

## Triển khai

Đang chạy trên Cloudflare Workers (static assets), nối thẳng với repo: lệnh build `npm run build`, thư mục xuất `dist`. Bản build dùng đường dẫn tương đối nên chạy được cả trên GitHub Pages.

`legacy-site/` giữ trang HTML cũ của repo này và không nằm trong bản build.
