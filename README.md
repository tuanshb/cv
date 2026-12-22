# Everyday American

Ứng dụng web cá nhân để học 2.106 cụm từ giao tiếp Mỹ. Chạy hoàn toàn trên trình duyệt: không đăng nhập, không máy chủ, dữ liệu học lưu trên thiết bị.

Trạng thái: xong giai đoạn 3 trên 6 (danh sách, bài học, Flashcard, giọng đọc, chế độ tối, học offline). Đã biên soạn 11 bài học trên 2.106 cụm.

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

Thêm một bộ từ vựng: tạo thư mục mới trong `data-src/` với `phrases.json` và `taxonomy.json`, thêm một dòng vào `data-src/collections.json`, rồi chạy `npm run data`.

## Cài lên iPhone và học offline

Mở địa chỉ ứng dụng bằng Safari, bấm nút Chia sẻ rồi chọn "Thêm vào MH chính". Cần mở ứng dụng một lần khi có mạng; sau đó danh sách, tìm kiếm và Flashcard chạy được khi mất mạng. Bài học đọc được offline sau khi đã mở, hoặc khi đã mở một bài khác cùng nhóm 100 số thứ tự.

Học offline chỉ hoạt động ở bản build chạy trên HTTPS hoặc localhost, không hoạt động với `npm run dev`.

## Triển khai

Đang chạy trên Cloudflare Workers (static assets), nối thẳng với repo: lệnh build `npm run build`, thư mục xuất `dist`. Bản build dùng đường dẫn tương đối nên chạy được cả trên GitHub Pages.

`legacy-site/` giữ trang HTML cũ của repo này và không nằm trong bản build.
