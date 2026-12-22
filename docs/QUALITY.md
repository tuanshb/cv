# Kiểm soát chất lượng bài học

Mỗi bài phải qua đủ ba lớp trước khi được đưa vào ứng dụng. CI chạy `npm run qc` và chặn bài còn lỗi hoặc chưa rà soát.

## 1. Kiểm tra bằng máy

| Lệnh | Kiểm tra |
| --- | --- |
| `npm run validate` | Đủ trường, đúng số lượng, khớp danh mục, liên kết có đích |
| `npm run qc -- 11-50` | Các luật dưới đây, kèm cảnh báo cần người rà cân nhắc |
| `sh scripts/content/languagetool/run.sh 11-50` | Ngữ pháp tiếng Anh bằng LanguageTool. Cần Java 17+ và Maven, chạy tay, không nằm trong CI |

`qc` báo lỗi khi:

- câu ví dụ, đáp án hoặc hội thoại không dùng cụm đang học, kể cả dạng chia và dạng tách;
- đề viết lại câu đã chứa sẵn cụm;
- câu tiếng Anh trùng nhau, trong một bài hoặc giữa các bài;
- sai chính tả tiếng Anh hoặc tiếng Việt, dùng từ kiểu Anh, thiếu dấu câu;
- phiên âm khác từ điển phát âm CMU (giọng Mỹ).

`qc` cảnh báo khi: câu quá dài so với cấp (A 14, B 18, C 22 từ), hai câu gần giống nhau, phần giải ngữ pháp nhắc chữ không có trong câu, nhiều ví dụ mở đầu giống nhau, người soạn tự ghi là chưa chắc.

Máy không biết một câu có tự nhiên hay bản dịch có đúng ý hay không. Phần đó thuộc lớp 2.

## 2. Rà soát lại từng bài

In bài bằng `npm run qc -- --sheet 11-20` rồi đọc lại toàn bộ với vai người phản biện. Bài đạt khi trả lời “có” cho mọi câu:

1. Nghĩa đứng đầu đúng nghĩa đích trong danh mục, đủ các nghĩa danh mục nêu.
2. Người Mỹ thật sự nói câu này, trong đúng tình huống đó.
3. Bản dịch đúng ý, đúng giọng, đọc như tiếng Việt tự nhiên.
4. Phần ngữ pháp gọi đúng tên thì và cấu trúc của chính câu đó.
5. Nhãn sắc thái và cảnh báo ngữ cảnh đúng mức.
6. Lỗi hay mắc là lỗi có thật; câu bị coi là sai thì đúng là sai trong tiếng Anh Mỹ.
7. Cụm đồng nghĩa, trái nghĩa, dễ nhầm có liên quan và phân biệt đúng.
8. Đề viết lại và đáp án cùng một ý.
9. Nguồn gốc chỉ ghi khi chắc chắn.

Sửa xong thì chạy lại lớp 1, rồi ghi nhận bằng `npm run qc -- --approve 11-20`. Kết quả nằm ở `data-src/<bộ>/reviews.json` dưới dạng mã nội dung: sửa một chữ là bài phải rà lại.

## Giọng đọc

Bộ tạo giọng có thể đọc sai chữ có hai cách phát âm (close, read, record, used to) và ký hiệu như 24/7. Khi bài mới
có những chữ này, xem bảng `SPOKEN` trong `scripts/audio/make.py`, thêm mẫu còn thiếu rồi chạy với `--respell`.

## 3. Điểm còn phân vân

Điều không chắc thì ghi vào `quality.flags` và hạ `confidence`. Chỉ những điểm này mới cần hỏi chủ dự án.

## Bản nháp dạng dòng

Soạn bằng dạng dòng cho gọn, rồi dịch sang JSON:

```
npx tsx scripts/content/compile.ts nhap.txt data-src/everyday-american/lessons/0011-0020.json
```

Các ô cách nhau bằng ` | `, các ý trong một ô cách nhau bằng ` ;; `. Thông tin danh mục tự điền theo id.

```
#13
ipa in:ɪn no:noʊ time:taɪm | ghi chú trọng âm
m nghĩa | F, N, I, S, V hoặc X | ghi chú        (trang trọng, trung tính, thân mật, tiếng lóng, thô tục nhẹ, thô tục)
core giải thích chính
u cấu trúc | ghi chú | câu | bản dịch | khung câu | ý ;; ý
ctx ngữ cảnh
nu sắc thái
mi lỗi hay mắc
co cụm dễ nhầm | khác nhau
or nguồn gốc
sy đồng nghĩa | sắc thái
an trái nghĩa | sắc thái
cl cụm đi kèm ;; cụm đi kèm
fv dạng khác ;; dạng khác
fg ghi chú ngữ pháp
x câu | bản dịch | khung câu | ý ;; ý            (đúng 6 dòng: 3 ví dụ chính, 3 ví dụ thêm)
d bối cảnh | khung ngữ pháp | ý ;; ý             (rồi 2-4 dòng A, B)
A câu | bản dịch
B câu | bản dịch
r đề | gợi ý | đáp án                            (đúng 3 dòng)
s câu mẫu                                       (đúng 2 dòng)
q medium | điểm chưa chắc
```

## Bài học Vocab 5000

Quy trình giống trên, thêm tên bộ vào lệnh: `npm run qc -- vocab-5000 1-10`, `npm run qc -- vocab-5000 --sheet 1-10`, `npm run qc -- vocab-5000 --approve 1-10`. Không ghi tên bộ thì khoảng số được hiểu là của Everyday American.

```
npx tsx scripts/content/compile-words.ts nhap.txt data-src/vocab-5000/lessons/0001-0010.json
```

```
#1
st ghi chú trọng âm, cách đọc
forms dạng biến đổi ;; dạng biến đổi
n từ loại | nghĩa | sắc thái                     (mỗi nghĩa một dòng, các dòng dưới thuộc nghĩa đó)
img mô tả tiếng Việt | lời mô tả tiếng Anh để tạo hình
x cụm | nghĩa cụm | câu | bản dịch | khung câu | ý ;; ý
g tiêu đề | giải thích thêm
sy từ đồng nghĩa | khác nhau | câu | bản dịch
an từ trái nghĩa | khác nhau | câu | bản dịch
p câu tiếng Việt | gợi ý | đáp án | đáp án khác
fam từ cùng gốc | từ loại | nghĩa
q medium | điểm chưa chắc
```

## Bài học ngữ pháp

Lệnh `qc` ghi thêm tên bộ `grammar`. Mỗi bài có 2-4 phần lý thuyết, 6-8 ví dụ, 3-5 lỗi thường gặp và đúng 10 câu luyện: 4 điền chỗ trống, 3 viết lại, 3 dịch.

```
npx tsx scripts/content/compile-grammar.ts nhap.txt data-src/grammar/lessons/01-10.json
```

```
#66
goal học xong làm được gì
pre 21, 30                                      (chủ điểm nên học trước)
next 72                                         (chủ điểm học tiếp)
s tên phần lý thuyết                            (các dòng f, t, ok, e, h, r dưới đây thuộc phần đó)
f công thức
t đoạn giải thích
ok ghi chú nền xanh
e câu tiếng Anh | bản dịch
h cột | cột | cột                               (mở bảng)
r ô | ô | ô                                     (một hàng của bảng)
x câu | bản dịch | khung câu | ý ;; ý | từ, từ  (từ phải có trong Vocab 5000)
w câu sai | câu đúng | vì sao
tip mẹo nhớ
pf câu có ___ | gợi ý | đáp án ;; đáp án khác | giải thích
pr câu gốc (Mở đầu...) | gợi ý | đáp án ;; đáp án khác | giải thích
pt câu tiếng Việt | gợi ý | đáp án ;; đáp án khác | giải thích
q medium | điểm chưa chắc
```

Chữ giữa hai dấu `**` được in đậm. Máy so đáp án không phân biệt hoa thường, dấu câu và cách viết tắt, nên không cần ghi cả `don't` lẫn `do not`.
