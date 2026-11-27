# AI TEXT SMART v2.0

Phiên bản hoàn thiện dựa trên sample HTML/Node.js người dùng cung cấp. Giữ bố cục xanh dương, hai khung văn bản/kết quả, các tác vụ NLP và bổ sung kiểm tra kết nối Gemini thực tế.

## Chức năng
- Tóm tắt văn bản tiếng Việt.
- Phân tích chủ đề, mục đích, ý chính, luận điểm và từ khóa.
- Phân tích cảm xúc (tích cực/tiêu cực/trung tính/pha trộn).
- Kiểm tra chính tả, ngữ pháp và cải thiện diễn đạt.
- Hỏi đáp chỉ dựa trên văn bản đã nhập.
- Đếm từ/ký tự, văn bản mẫu, xóa, sao chép kết quả.
- Nút “Kiểm tra kết nối AI” gọi Gemini thật, không chỉ kiểm tra biến môi trường.
- API trả mã lỗi có phân loại; Logs Render ghi status và thông báo lỗi đã giới hạn, không ghi API key.

## Chạy local
1. Cài Node.js 20 trở lên.
2. Trong thư mục dự án chạy `npm install`.
3. Đặt biến môi trường `GEMINI_API_KEY` (không commit key lên GitHub).
4. Tuỳ chọn đặt `GEMINI_MODEL`; mặc định `gemini-3.5-flash-lite`.
5. Chạy `npm start`, mở `http://localhost:3000`.

## Deploy mới trên Render
1. Tạo repository GitHub mới, ví dụ `ai-text-smart-v2`.
2. Upload **nội dung bên trong thư mục này** lên thư mục gốc repository (để `package.json` và `server.js` nằm ở root).
3. Render Dashboard > New > Web Service > kết nối repository.
4. Root Directory: để trống.
5. Build Command: `npm install`.
6. Start Command: `npm start`.
7. Environment: thêm `GEMINI_API_KEY` với API key do bạn tự tạo; thêm `GEMINI_MODEL=gemini-3.5-flash-lite` nếu muốn cố định model.
8. Deploy.

## Kiểm tra
- `https://YOUR-SERVICE.onrender.com/api/health`: hiển thị `ok`, `aiConfigured`, `model`, `version`.
- Mở website, nhấn “Kiểm tra kết nối AI”. Nút này gửi prompt thử nghiệm tới Gemini thật và hiển thị lỗi đã phân loại nếu thất bại.
- Sau đó thử Tóm tắt / Phân tích / Cảm xúc / Kiểm tra / Hỏi đáp.
- Nếu lỗi, xem Render > Logs. Tìm dòng `[Gemini ...]`; dòng này ghi loại lỗi/status và message, không ghi API key.

## Các lỗi thường gặp
- `GEMINI_AUTH`: API key sai, bị vô hiệu hoá hoặc không có quyền.
- `MODEL_NOT_FOUND`: model không được hỗ trợ cho key/project; đổi `GEMINI_MODEL` trong Render Environment sang model được phép trong AI Studio.
- `QUOTA_EXCEEDED`: hết hạn mức hoặc bị giới hạn tốc độ.
- `NETWORK_ERROR`: máy chủ không kết nối được tới Gemini.

Không gửi API key cho người khác, không đưa vào HTML/JavaScript phía trình duyệt, không commit `.env`.
