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
- **Header chỉ hiện nút đã hoạt động** (chọn bộ, IPA). Cài đặt, API, Flashcard, Cá nhân và chế độ tối sẽ xuất hiện ở giai đoạn tương ứng.
- **Trang HTML cũ của repo** chuyển vào `legacy-site/`.

## Giai đoạn 2

- **Cụm chưa có bài học vẫn mở được**, hiện nghĩa ngắn, nút nghe và ghi rõ là chưa có bài. Nhờ vậy mọi liên kết chéo đều có đích.
- **Bài ở tầng dưới được giữ nguyên trên trang, chỉ ẩn đi**, thay vì lưu rồi khôi phục vị trí cuộn. Vị trí đọc, panel ngữ pháp và chữ đang nhập vì thế luôn còn nguyên.
- **Ngăn xếp bài gắn với lịch sử trình duyệt**, nên thao tác quay lại của điện thoại lùi đúng từng bài. Đóng bài hoặc bấm Esc thì về thẳng danh sách.
- **Phần luyện tập đã có đề, gợi ý, đáp án và ô nhập.** Nút chấm AI, ghi âm và lưu lịch sử thuộc giai đoạn 4. Chữ đang nhập mất khi đóng bài hoặc chuyển cụm trước/sau.
- **Dạng biến đổi ghi trong `forms.variants` của một bài** được dùng để liên kết từ mọi bài khác tới bài đó.

## Giai đoạn 3

- **Flashcard ưu tiên thẻ chưa nhớ**, theo số thứ tự. Bộ đã nhớ hết thì cho ôn lại từ đầu, vì đặc tả chưa nói trường hợp này.
- **Phải lật thẻ rồi mới chấm được** bằng phím 1, 2, để tránh bấm nhầm.
- **Vuốt phải là đã nhớ, vuốt trái là chưa nhớ**, chỉ với cảm ứng và sau khi lật thẻ.
- **Mặt sau Flashcard không có liên kết chéo và phần luyện tập**, để không rời lượt học giữa chừng.
- **Mỗi lần chấm ghi một dòng vào nhật ký `events`** trong IndexedDB, làm nguồn cho trang thống kê ở giai đoạn 5. Hoàn tác xoá đúng dòng đó.
- **Giới tính giọng đọc nhận theo tên giọng**, vì trình duyệt không cung cấp thông tin này. Máy không có giọng phù hợp thì Cài đặt ghi rõ đang dùng giọng nào.
- **Màu nền mặc định theo cài đặt của máy.** Trên màn hình hẹp, nút đổi màu chỉ nằm trong Cài đặt.
- **Service worker tự viết** (`sw/`), không dùng thư viện, vì chỉ cần lưu sẵn vỏ ứng dụng và lưu dần shard bài học.

## Sửa âm thanh

- **Không đọc ngay sau khi ngắt câu trước.** Safari bỏ câu được xếp hàng ngay sau `cancel()`, nên chờ 150 ms. Khi máy đang rảnh vẫn đọc ngay trong cú chạm, vì iPhone chặn âm thanh không xuất phát từ cú chạm.
- **Giọng đã chọn không đọc được thì thử lại một lần bằng giọng mặc định của máy**, rồi mới báo lỗi.
- **Nút loa luôn hiện.** Trình duyệt không hỗ trợ thì bấm vào sẽ báo cách mở bằng Safari hoặc Chrome, thay vì ẩn nút.
- **Công tắc im lặng của iPhone** có thể tắt tiếng mà máy vẫn báo đã đọc, nên không phát hiện được; Cài đặt có ghi chú nhắc.
- **Danh sách giọng của máy trong Cài đặt**, ngoài lựa chọn Nam/Nữ của đặc tả, vì chất lượng giọng khác nhau nhiều. Ẩn các giọng hiệu ứng của Apple, xếp giọng máy kiểu cũ xuống cuối. Giọng đã chọn bị gỡ khỏi máy thì quay về tự động.
- **Có `wrangler.jsonc`** để Cloudflare biết phải đưa `dist` lên. Thiếu file này, lệnh `wrangler versions upload` dùng cho bản xem thử của nhánh báo lỗi. `name` phải trùng tên Worker trên Cloudflare.
