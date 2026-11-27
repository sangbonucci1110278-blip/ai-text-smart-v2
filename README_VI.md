# AI Text Smart — Hướng dẫn nhanh

## Chức năng
- Tóm tắt văn bản bằng AI.
- Phân tích chủ đề và từ khóa.
- Phân tích cảm xúc/sắc thái.
- Kiểm tra chính tả, ngữ pháp và cải thiện diễn đạt.
- Hỏi đáp dựa trên văn bản.

## Chạy trên máy tính
1. Cài Node.js LTS.
2. Mở Terminal tại thư mục dự án và chạy `npm install`.
3. Thiết lập biến môi trường GEMINI_API_KEY do người quản lý tạo trong Google AI Studio.
   - macOS/Linux: `export GEMINI_API_KEY="YOUR_KEY"`
   - Windows PowerShell: `$env:GEMINI_API_KEY="YOUR_KEY"`
4. Chạy `npm start`, sau đó mở http://localhost:3000.

## Triển khai trên Render
1. Đưa các tệp dự án lên repository GitHub (không tải API key hoặc .env lên).
2. Trên Render chọn New > Web Service, kết nối repository.
3. Build Command: `npm install`; Start Command: `npm start`.
4. Trong Environment thêm `GEMINI_API_KEY` với API key bí mật.
5. Deploy và mở URL Render cấp.

API key không được chia sẻ, đưa vào HTML hay commit lên GitHub. Người chưa đủ tuổi/quyền quản lý tài khoản cần nhờ giáo viên hoặc phụ huynh/người giám hộ hỗ trợ. Có thể có giới hạn hoặc chi phí API; kiểm tra chính sách hiện hành. Không nhập thông tin nhạy cảm. AI có thể sai, cần kiểm tra kết quả.
