# Quyết định và điểm lệch so với đặc tả

## Giai đoạn 1

- **TypeScript 6.0 thay vì 7.x.** `typescript-eslint` hiện chỉ hỗ trợ dưới 6.1.
- **`index.json` có thêm `ipaTokens`** cho cụm đã có bài học, để nút IPA ở trang danh sách không phải tải shard. Cụm chưa biên soạn thì chưa có IPA; không tự sinh phiên âm.
- **Số đếm trên pill tính cả từ khoá đang tìm và lọc sao**, ngoài hai chiều lọc còn lại, nên số trên pill luôn bằng số kết quả khi bấm vào.
- **Gõ số trong ô tìm kiếm** tìm thêm theo số thứ tự, kể cả số đã gộp (602 ra #483).
- **Thứ tự kết quả luôn theo số thứ tự**, chưa xếp hạng theo độ khớp vì đặc tả chưa chốt.
- **`links[].phrase` là chữ đúng như xuất hiện trong câu** (ví dụ `Watch out`), để giao diện gắn liên kết đúng chỗ mà không phải so khớp lại.
- **Danh sách chặn liên kết** (`link-overrides.json`). Danh mục có những mục trùng từ thường ngày như `minute`, `content`, `my foot`; gắn liên kết máy móc sẽ sai nghĩa. Tên cụm cắt gọn mà chỉ còn một từ cũng không được tự gắn.
- **Văn xuôi tiếng Việt trong bài** chỉ nhận liên kết cho cụm từ hai từ trở lên.
- **Header chỉ hiện nút đã hoạt động** (chọn bộ, IPA). Cài đặt, API, Flashcard, Cá nhân, chế độ tối và mũi tên mở bài sẽ xuất hiện ở giai đoạn tương ứng.
- **Trang HTML cũ của repo** chuyển vào `legacy-site/`.
