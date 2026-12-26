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
- **Có `wrangler.jsonc`** để Cloudflare biết phải đưa `dist` lên. Thiếu file này, lệnh `wrangler versions upload` dùng cho bản xem thử của nhánh báo lỗi. `name` phải trùng tên Worker trên Cloudflare. Khối `previews` để trống là bắt buộc với lệnh `wrangler preview` mà Cloudflare chạy cho mỗi nhánh.

## Giọng đọc tạo sẵn và giọng Gemini

- **Giọng mặc định là âm thanh tạo sẵn bằng Kokoro** (nữ `af_heart`, nam `am_michael`), thay cho giọng của trình duyệt như đặc tả. Hien đã nghe thử và đồng ý hai giọng này. Giọng của trình duyệt vẫn chọn được, và dùng cho câu chưa có âm thanh.
- **Mỗi bài và mỗi giọng là một gói `.bin`** chứa nhiều đoạn mp3, vì gói miễn phí của Cloudflare Workers giới hạn 20.000 file mỗi phiên bản. Mỗi gói khoảng 400 KB, nên đủ 2.106 bài sẽ vào khoảng 1,7 GB; cần tính lại chỗ lưu trước khi làm hàng loạt.
- **Gemini là lựa chọn thêm.** Hạn mức miễn phí của giọng Gemini thấp, nên âm thanh đã tạo được lưu trong IndexedDB. Model chính hết lượt thì thử `gemini-3.8-flash-lite-tts` trước khi lùi về giọng tạo sẵn.

## Giai đoạn 4: quản lý API và chấm AI

- **Gọi API bằng `fetch`, không dùng SDK**, vì ứng dụng nói chuyện với năm loại máy chủ và chỉ cần vài kiểu yêu cầu.
- **Đã kiểm tra CORS của Gemini và Anthropic.** OpenAI và OpenRouter chưa kiểm tra được từ môi trường phát triển.
- **Tạm nghỉ tính theo từng model của từng key**: bị giới hạn tốc độ thì nghỉ theo thời gian nhà cung cấp báo (mặc định 1 phút), hết quota hoặc sai key thì nghỉ 1 giờ. Sửa key hoặc kiểm tra kết nối thành công thì dùng lại ngay.
- **Mỗi key ghi riêng model cho chấm câu, chấm phát âm và giọng đọc.** Để trống là không dùng key đó cho tính năng ấy.
- **Mật khẩu bảo vệ key**: ô đặt mật khẩu luôn hiện sẵn nhưng không bắt buộc. Mật khẩu chỉ giữ trong bộ nhớ, nên mở lại ứng dụng phải nhập lại. Quên thì phải xoá key và nhập key mới.
- **Bản ghi âm được đổi sang WAV 16 kHz** trước khi gửi, vì định dạng ghi âm của Safari không nằm trong danh sách Gemini hỗ trợ. Bản ghi không được lưu lại.
- **Phát âm: từ 80 là Đạt, từ 60 là Khá**, dưới đó là Cần luyện. Đặc tả chưa cho ngưỡng.
- **Nút Chấm tất cả** gộp mọi câu đã viết vào một lần gọi, để đỡ tốn lượt miễn phí. Câu đã chấm mà chưa sửa thì không gửi lại; muốn chấm lại thì bấm Chấm điểm ở câu đó. AI bỏ sót câu nào thì chỉ câu đó báo lỗi.

## Giai đoạn 5: trang cá nhân

- **Hoàn thành một điểm luyện tập** nghĩa là cả ba câu viết lại, hoặc câu tự đặt, được AI chấm Đúng hoặc từ 50 điểm. Không có key thì cụm chỉ tính là đã học qua Flashcard.
- **% câu làm đúng chỉ tính kết luận Đúng**, không tính đúng một phần.
- **Chuỗi ngày học** tính ngày có ít nhất một lượt Flashcard, luyện câu hoặc phát âm được chấm. Hôm nay chưa học thì chuỗi tới hôm qua vẫn giữ.
- **Thời gian học** cộng mỗi 15 giây khi đang mở bài hoặc Flashcard, dừng sau 2 phút không thao tác.
- **Nhập tiến độ là gộp**: Flashcard giữ kết quả mới hơn, lịch sử không nhân đôi.
- **Trên màn hẹp hơn 360 px**, nút API nằm trong Cài đặt vì đầu trang không đủ chỗ.

## Bài học chia thành tab

- **Các phần của bài nằm trong tab, ngay sau phần nghĩa** (Cách dùng, Ví dụ, Lưu ý, Liên quan, Luyện tập), theo yêu cầu và ảnh mẫu của Hien, thay cho một trang dài. Hàng tab bám đầu trang khi cuộn. Mặt sau Flashcard dùng chung cách dàn này, không có tab Luyện tập.
- **Ghi âm luyện phát âm chuyển vào tab Luyện tập**, để hàng tab nằm sát phần nghĩa. Cụm chưa có bài học vẫn hiện phần ghi âm dưới phần nghĩa.
- **Tab không chọn chỉ ẩn đi**, nên chữ đang nhập và kết quả chấm không mất khi đổi tab. Mở cụm khác thì về tab đầu.

## Nội dung bài học

- **Chất lượng do quy trình kiểm soát, không do Hien đọc từng bài**, theo yêu cầu của Hien. Quy trình ở `docs/QUALITY.md`.
- **Lượt rà soát do Claude làm**, cùng một người với lượt soạn, nên không độc lập hoàn toàn. Vì vậy những gì máy đo được đều để máy kiểm tra.
- **Soạn cấp A trước**, theo số thứ tự.
- **Bài mẫu #1073** được sửa phần nói về đại từ: “run over it” vẫn dùng được ở nghĩa rà soát.

## Liên kết giữa ba phần

- **Từ và cụm từ đã có bài ở phần khác mang liên kết ngay trong câu**, theo yêu cầu của Hien, thay cho hàng từ tách riêng dưới câu ví dụ ngữ pháp. Bấm vào là mở thẳng bài, quay lại thì về đúng chỗ đang đọc.
- **Chỉ mục đã có bài học mới nhận liên kết từ phần khác.** Soạn thêm bài rồi chạy `npm run data` thì liên kết tự có ở mọi câu.
- **Tên chủ điểm ngữ pháp** (ví dụ `quá khứ đơn`, `used to`) khai ở `data-src/grammar/terms.json`, dùng để liên kết từ lời giải thích và câu ví dụ của hai phần kia. Cụm dễ hiểu sang nghĩa khác như `should have` thì không khai.
- **Lời giải thích ngữ pháp dưới câu chỉ nhận liên kết tới chủ điểm ngữ pháp**; chip từ liên quan chỉ mở phần khác khi trùng cả tên.

## Vocab 5000

- **Chung một ứng dụng, chuyển qua nhãn ở tiêu đề**, theo yêu cầu của Hien, thay cho dự án tách riêng nối bằng đường dẫn như đặc tả. Cài đặt, key AI và sao lưu dùng chung; tiến độ, thẻ ghi nhớ và thống kê tính riêng từng bộ.
- **Bộ có `"kind": "words"` trong `collections.json`** thì dùng bài học và thẻ ghi nhớ kiểu từ vựng. Mục giữ chỗ "Other" đã bỏ.
- **Thẻ ghi nhớ từ vựng ôn theo lịch giãn cách** (3, 7, 15, 33 ngày, tối đa 180). Everyday American vẫn ôn theo nhớ và chưa nhớ.
- **Luyện dịch chấm Đúng, Gần đúng hoặc Sai kèm câu sửa**, không cho điểm số.
- **Mỗi nghĩa một hình**, từ bộ 7.311 hình Hien gửi ngày 2026-12-26, để ở `data-src/vocab-5000/images/<id 4 số>-<số nghĩa>.webp`. Từ flat (#1613) chỉ dùng 4 trong 5 hình vì hai nghĩa cuối đã gộp. Chữ thay thế của hình lấy theo nghĩa, vì `image.alt` trong bài là ý tưởng lúc soạn chứ không tả đúng hình thật.
- **Nhãn từ loại viết tắt** (n), (v), (adj) đứng sau từ ở trang bài học, theo yêu cầu của Hien. Từ có nhiều nghĩa thì ghi đủ các loại, ví dụ (n, v). Danh mục gốc không có từ loại, nên từ chưa có bài thì chưa có nhãn.
- **Từ flat (#1613) có 4 nghĩa thay vì 5.** Danh mục gốc cắt nhầm ở dấu phẩy thành hai nghĩa “căn hộ (kiểu Anh” và “người Mỹ nói apartment)”, nay gộp lại một. Tổng số nghĩa còn 7.310. Muốn trở về như cũ thì sửa `words.json`, số đếm `EXPECTED` trong `scripts/lib/words.ts` và bài #1613. Đã dò cả danh mục, chỉ có từ này bị vậy.
- **Nút Che nghĩa và chọn 1, 2, 3 cột** nằm ở danh sách của Everyday American và Vocab 5000.
- **Chỗ lưu trữ:** Cloudflare Workers gói miễn phí cho tối đa 20.000 file mỗi phiên bản. Để riêng từng hình thì có hơn 21.600 file, nên `npm run data` nối các hình của một bài thành một gói `public/images/vocab-5000/<id>.bin`, còn khoảng 19.200 file. Gói này không đưa vào git. Nếu sau này thêm trên 700 file nữa thì cần gộp tiếp hoặc chuyển sang nơi khác, ví dụ Cloudflare R2.

## Ngữ pháp

- **93 chủ điểm là bộ thứ ba**, chuyển qua nhãn ở tiêu đề như hai bộ kia. Tên chủ điểm được rút gọn để vừa màn hình điện thoại; nội dung đầy đủ hiện ở dòng dưới.
- **So với đáp án có sẵn trước, chỉ hỏi AI khi khác đáp án.** Câu điền chỗ trống không cần AI. Không có key vẫn luyện được: câu khác đáp án thì báo là chưa chắc và không ghi vào thống kê.
- **Đã học một chủ điểm** nghĩa là làm đúng 8 trong 10 câu luyện, hoặc đã nhớ ở Flashcard.
- **Flashcard ngữ pháp** có tên chủ điểm ở mặt trước, lý thuyết, ví dụ và lỗi thường gặp ở mặt sau. Chỉ gồm chủ điểm đã có bài.
- **Từ vựng trong câu ví dụ không được khó hơn cấp của chủ điểm**, kiểm tra theo danh sách `words` của từng câu.
- **Chủ điểm gắn nhãn A1 đến C1 như Vocab 5000**, theo yêu cầu của Hien, thay cho A, B, C trong đặc tả. Mức A tách thành A1 và A2, mức B thành B1 và B2, mức C thành C1; số thứ tự học giữ nguyên. Đặc tả không ghi mức chi tiết nên ranh giới do Claude xếp theo độ khó thường gặp trong khung CEFR.
- **Gắn thẻ chủ điểm bằng quy tắc mẫu câu** (`scripts/lib/tagger.ts`), không dùng AI, chạy khi `npm run data`. Thử trên 1.488 câu của chính các bài ngữ pháp: chủ điểm của bài nằm trong ba thẻ ở khoảng hai phần ba số câu. Các chủ điểm quá chung (mạo từ, đại từ, sở hữu, danh từ số nhiều...) không tự gắn. Chỗ gắn sai thì ghi `grammar.topics` (câu ví dụ) hoặc `grammarTopics` (câu luyện) ngay trong bài nguồn.
- **Lọc theo chủ điểm** ở hai bộ từ vựng chỉ tính chủ điểm chính của từng câu ví dụ.
- **Hình chủ điểm** để ở `data-src/grammar/images/<id 4 số>.webp` (720×540), kèm phần `figure` trong bài. Hiện mới có hình của #66.
