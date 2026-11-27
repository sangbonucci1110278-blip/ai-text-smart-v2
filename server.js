import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GEMINI_API_KEY?.trim();
// Can be overridden in Render Environment without changing source code.
const MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '150kb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false }));
// Serve the uploaded index.html from the repository root.
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
// Keep support for any future static assets placed in /public.
app.use(express.static(path.join(__dirname, 'public')));

const prompts = {
  summarize: 'Bạn là trợ lý tóm tắt văn bản tiếng Việt. Hãy tóm tắt chính xác, giữ các ý quan trọng, không thêm thông tin không có trong văn bản. Trình bày mạch lạc bằng gạch đầu dòng và kết luận ngắn.',
  analyze: 'Phân tích văn bản tiếng Việt theo các mục: chủ đề, mục đích, nội dung chính, các ý/luận điểm quan trọng, từ khóa và nhận xét. Chỉ suy luận từ văn bản, phân biệt rõ suy luận với dữ kiện.',
  sentiment: 'Phân tích cảm xúc/sắc thái văn bản tiếng Việt. Xác định nhãn tích cực, tiêu cực, trung tính hoặc pha trộn; nêu dấu hiệu từ ngữ/câu làm căn cứ và giải thích ngắn gọn. Không đánh đồng mô tả với cảm xúc.',
  grammar: 'Kiểm tra chính tả, dấu câu, ngữ pháp và cách diễn đạt tiếng Việt. Nêu các điểm cần chỉnh (nếu có), sau đó đưa phiên bản đề xuất hoàn chỉnh. Giữ nguyên ý nghĩa và không tự thêm dữ kiện.',
  question: 'Bạn là trợ lý hỏi đáp theo ngữ cảnh. Chỉ trả lời dựa trên văn bản được cung cấp. Nếu văn bản không chứa câu trả lời, hãy nói rõ “Văn bản chưa cung cấp đủ thông tin để kết luận”. Không bịa thông tin.'
};

function classifyError(error) {
  const status = Number(error?.status || error?.statusCode || error?.response?.status || 0);
  const message = String(error?.message || error?.error?.message || 'Unknown error');
  const lower = message.toLowerCase();
  if (status === 400 || /invalid.argument|bad request|malformed/i.test(lower)) return { status: 400, code: 'BAD_REQUEST', message: 'Yêu cầu gửi đến Gemini chưa đúng định dạng. Hãy thử lại với văn bản ngắn hơn.' };
  if (status === 401 || status === 403 || /api key|permission|unauthenticated|forbidden|unauthorized/i.test(lower)) return { status: 502, code: 'GEMINI_AUTH', message: 'Gemini từ chối xác thực. Hãy kiểm tra API key và quyền truy cập Gemini API trong Google AI Studio.' };
  if (status === 404 || /not found|model.*not/i.test(lower)) return { status: 502, code: 'MODEL_NOT_FOUND', message: `Không tìm thấy model “${MODEL}” hoặc model không được hỗ trợ cho API key này. Hãy kiểm tra GEMINI_MODEL trong Render.` };
  if (status === 429 || /quota|rate.?limit|resource exhausted/i.test(lower)) return { status: 429, code: 'QUOTA_EXCEEDED', message: 'Gemini đang giới hạn lượt gọi hoặc đã hết hạn mức. Hãy kiểm tra Usage/Billing của Google AI Studio rồi thử lại sau.' };
  if (status >= 500 || /unavailable|overloaded|internal/i.test(lower)) return { status: 503, code: 'GEMINI_UNAVAILABLE', message: 'Dịch vụ Gemini hiện tạm thời không sẵn sàng. Vui lòng thử lại sau.' };
  if (/fetch failed|timeout|network|econn|socket/i.test(lower)) return { status: 503, code: 'NETWORK_ERROR', message: 'Máy chủ không kết nối được tới Gemini. Hãy thử lại sau hoặc kiểm tra kết nối máy chủ.' };
  return { status: 502, code: 'GEMINI_ERROR', message: 'Gemini chưa xử lý được yêu cầu. Hãy xem Logs trên Render để biết nguyên nhân chi tiết.' };
}

function logGeminiError(error, requestId) {
  // Do not log environment variables or API keys.
  console.error(`[Gemini ${requestId}]`, {
    name: error?.name,
    status: error?.status || error?.statusCode || error?.response?.status,
    message: String(error?.message || 'Unknown error').slice(0, 1200)
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(API_KEY), model: MODEL, service: 'AI TEXT SMART', version: '2.0.0' });
});

async function runGemini(prompt, maxOutputTokens = 1400) {
  if (!API_KEY) {
    const error = new Error('GEMINI_API_KEY is missing');
    error.status = 503;
    throw error;
  }
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  return ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { temperature: 0.2, maxOutputTokens }
  });
}

app.post('/api/test-ai', async (_req, res) => {
  const requestId = randomUUID();
  try {
    const response = await runGemini('Hãy trả lời đúng một câu bằng tiếng Việt: Kết nối AI TEXT SMART thành công.');
    const output = response.text?.trim();
    if (!output) return res.status(502).json({ ok: false, code: 'EMPTY_RESPONSE', error: 'Gemini đã phản hồi nhưng không có nội dung.' });
    res.json({ ok: true, model: MODEL, text: output });
  } catch (error) {
    logGeminiError(error, requestId);
    const issue = classifyError(error);
    res.status(issue.status).json({ ok: false, code: issue.code, error: issue.message, requestId });
  }
});

app.post('/api/ai', async (req, res) => {
  const requestId = randomUUID();
  try {
    const { action, text, question } = req.body || {};
    if (!prompts[action]) return res.status(400).json({ error: 'Chức năng không hợp lệ.' });
    if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Vui lòng nhập văn bản trước khi thực hiện.' });
    if (text.length > 30_000) return res.status(413).json({ error: 'Văn bản tối đa 30.000 ký tự.' });
    if (action === 'question' && (typeof question !== 'string' || !question.trim())) return res.status(400).json({ error: 'Vui lòng nhập câu hỏi.' });
    const prompt = `${prompts[action]}\n\n--- VĂN BẢN ĐẦU VÀO ---\n${text.trim()}${action === 'question' ? `\n\n--- CÂU HỎI ---\n${question.trim().slice(0, 1500)}` : ''}`;
    const response = await runGemini(prompt, action === 'grammar' ? 2200 : 1600);
    const output = response.text?.trim();
    if (!output) return res.status(502).json({ error: 'Gemini đã phản hồi nhưng không có nội dung. Hãy thử lại.', code: 'EMPTY_RESPONSE' });
    res.json({ text: output, model: MODEL });
  } catch (error) {
    logGeminiError(error, requestId);
    const issue = classifyError(error);
    res.status(issue.status).json({ error: issue.message, code: issue.code, requestId });
  }
});

app.listen(PORT, () => console.log(`AI TEXT SMART v2.0.0 listening on ${PORT}; model=${MODEL}; apiKeyConfigured=${Boolean(API_KEY)}`));
