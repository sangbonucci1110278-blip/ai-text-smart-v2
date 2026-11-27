
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '150kb' }));

app.use('/api/', rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}));

app.get('/', (_req, res) =>
  res.sendFile(path.join(__dirname, 'index.html'))
);

app.use(express.static(path.join(__dirname, 'public')));

// ========================================
// 1. TIỀN XỬ LÝ VĂN BẢN TIẾNG VIỆT
// ========================================

function normalize(word) {
  return word
    .toLocaleLowerCase('vi')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

const STOPWORDS = new Set(`
và là của có những các một một số trong trên dưới
với cho được từ này đó thì mà khi đã đang sẽ rất
cũng không nhưng hoặc hay vì nên để về tại theo
như vào ra do bởi nếu thì là rằng rằng ấy nó họ
tôi bạn chúng ta mình người mọi nhiều ít các
đây kia nào gì ai sao đâu vậy thế hơn nhất
còn lại đang từng mỗi tất cả luôn rất đã sẽ
`.trim().split(/\s+/).map(normalize));

function tokenize(text) {
  return (text.toLocaleLowerCase('vi').match(/[\p{L}\p{N}]+/gu) || [])
    .map(normalize)
    .filter(word => word.length > 1 && !STOPWORDS.has(word));
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+/u)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

function wordFrequency(text) {
  const words = tokenize(text);
  const frequencies = new Map();

  for (const word of words) {
    frequencies.set(word, (frequencies.get(word) || 0) + 1);
  }

  return [...frequencies.entries()]
    .sort((a, b) => b[1] - a[1]);
}

// ========================================
// 2. TF-IDF VÀ CHẤM ĐIỂM CÂU
// ========================================

function scoreSentences(sentences) {
  const documents = sentences.map(tokenize);
  const documentFrequency = new Map();

  for (const words of documents) {
    for (const word of new Set(words)) {
      documentFrequency.set(
        word,
        (documentFrequency.get(word) || 0) + 1
      );
    }
  }

  const totalDocuments = Math.max(sentences.length, 1);

  return documents.map((words, index) => {
    const frequencies = new Map();

    for (const word of words) {
      frequencies.set(word, (frequencies.get(word) || 0) + 1);
    }

    let score = 0;

    for (const [word, count] of frequencies) {
      const tf = count / Math.max(words.length, 1);
      const df = documentFrequency.get(word) || 0;
      const idf = Math.log(1 + totalDocuments / (1 + df));

      score += tf * idf;
    }

    // Ưu tiên câu có độ dài hợp lý.
    const lengthBonus = Math.min(words.length / 12, 1);

    // Ưu tiên câu ở phần đầu văn bản một chút.
    const positionBonus = 1 / (1 + index * 0.15);

    return {
      sentence: sentences[index],
      score: score * (0.85 + lengthBonus * 0.15) * positionBonus,
      index
    };
  });
}

// ========================================
// 3. TÓM TẮT VĂN BẢN
// ========================================

function summarize(text) {
  const sentences = splitSentences(text);

  if (sentences.length <= 2) {
    return `**Tóm tắt văn bản:**\n\n${text.trim()}`;
  }

  const scored = scoreSentences(sentences);

  const targetCount = Math.max(
    2,
    Math.min(
      sentences.length,
      Math.ceil(sentences.length * 0.35)
    )
  );

  const selected = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.index - b.index);

  return [
    '**TÓM TẮT NỘI DUNG**',
    '',
    ...selected.map((item, index) =>
      `${index + 1}. ${item.sentence}`
    ),
    '',
    `**Đánh giá:** Đã chọn ${selected.length}/${sentences.length} câu quan trọng theo thuật toán TF-IDF.`
  ].join('\n');
}

// ========================================
// 4. PHÂN TÍCH TỪ KHÓA VÀ NỘI DUNG
// ========================================

function analyze(text) {
  const words = tokenize(text);
  const sentences = splitSentences(text);
  const frequencies = wordFrequency(text);

  const keywords = frequencies.slice(0, 10);

  const paragraphs = text
    .split(/\n\s*\n/)
    .filter(p => p.trim());

  const averageLength = sentences.length
    ? (text.length / sentences.length).toFixed(1)
    : 0;

  return [
    '**PHÂN TÍCH VĂN BẢN TIẾNG VIỆT**',
    '',
    '**1. Thống kê tổng quan**',
    `- Số ký tự: ${text.length}`,
    `- Số từ: ${(text.match(/[\p{L}\p{N}]+/gu) || []).length}`,
    `- Số từ khóa sau lọc: ${words.length}`,
    `- Số câu: ${sentences.length}`,
    `- Số đoạn: ${paragraphs.length}`,
    `- Độ dài trung bình mỗi câu: ${averageLength} ký tự`,
    '',
    '**2. Từ khóa nổi bật**',
    ...(keywords.length
      ? keywords.map(([word, count], i) =>
          `${i + 1}. ${word} (${count} lần)`
        )
      : ['Không tìm thấy từ khóa nổi bật.']),
    '',
    '**3. Nhận xét cấu trúc**',
    `- Văn bản có ${sentences.length} câu.`,
    `- Có ${paragraphs.length} đoạn văn.`,
    `- ${sentences.length > 10 ? 'Văn bản tương đối dài.' : 'Văn bản có độ dài ngắn hoặc trung bình.'}`,
    '',
    '**4. Chủ đề và nội dung**',
    `Các từ xuất hiện nổi bật: ${keywords.slice(0, 5).map(x => x[0]).join(', ') || 'Chưa xác định'}.`,
    '',
    '*Kết quả được tính bằng thuật toán thống kê và xử lý ngôn ngữ, không phải đánh giá ngữ nghĩa của mô hình ngôn ngữ lớn.*'
  ].join('\n');
}

// ========================================
// 5. PHÂN TÍCH CẢM XÚC
// ========================================

const POSITIVE = `
đẹp tốt tuyệt vời vui hạnh phúc yêu thích thành công
phát triển hữu ích tích cực thân thiện tuyệt đẹp
ấn tượng xuất sắc hài lòng vui vẻ sôi động hấp dẫn
yên bình thuận lợi may mắn tự hào đáng yêu
hiệu quả chất lượng tuyệt hảo thú vị tuyệt diệu
`.trim().split(/\s+/).map(normalize);

const NEGATIVE = `
xấu tệ buồn thất bại thất vọng ghét tiêu cực
khó khăn nguy hiểm ô nhiễm tồi tệ chán nản
đau khổ lo lắng tức giận thất vọng yếu kém
sai lỗi hỏng kém bất lợi đáng tiếc phiền
không hài lòng bất ổn nghiêm trọng
`.trim().split(/\s+/).map(normalize);

const NEGATIONS = new Set([
  'khong', 'chang', 'chua', 'chua', 'khonghe'
]);

function sentiment(text) {
  const words = (text.toLocaleLowerCase('vi').match(/[\p{L}\p{N}]+/gu) || [])
    .map(normalize);

  let positive = 0;
  let negative = 0;
  const evidence = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let isPositive = POSITIVE.includes(word);
    let isNegative = NEGATIVE.includes(word);

    if (!isPositive && !isNegative) continue;

    // Xử lý phủ định đơn giản trong 3 từ phía trước.
    const context = words.slice(Math.max(0, i - 3), i);
    const negated = context.some(w => NEGATIONS.has(w));

    if (negated) {
      [isPositive, isNegative] = [isNegative, isPositive];
    }

    if (isPositive) {
      positive++;
      evidence.push(`+ ${word}`);
    }

    if (isNegative) {
      negative++;
      evidence.push(`- ${word}`);
    }
  }

  let label = 'Trung tính';

  if (positive > negative) label = 'Tích cực';
  if (negative > positive) label = 'Tiêu cực';

  if (positive > 0 && negative > 0 && positive === negative) {
    label = 'Pha trộn';
  }

  const total = positive + negative;
  const confidence = total
    ? (Math.max(positive, negative) / total * 100).toFixed(1)
    : '0';

  return [
    '**PHÂN TÍCH CẢM XÚC**',
    '',
    `**Kết quả:** ${label}`,
    '',
    `- Từ tích cực: ${positive}`,
    `- Từ tiêu cực: ${negative}`,
    `- Tỷ lệ từ có sắc thái nổi trội: ${confidence}%`,
    '',
    '**Dấu hiệu nhận diện:**',
    ...(evidence.length
      ? [...new Set(evidence)].map(x => `- ${x}`)
      : ['- Không tìm thấy từ cảm xúc trong từ điển.']),
    '',
    '*Đây là phương pháp từ điển kết hợp quy tắc phủ định đơn giản. Kết quả có thể chưa chính xác với câu mỉa mai hoặc ngữ cảnh phức tạp.*'
  ].join('\n');
}

// ========================================
// 6. KIỂM TRA VÀ CẢI THIỆN VĂN BẢN
// ========================================

function improveText(text) {
  let corrected = text;
  const suggestions = [];

  const original = corrected;

  corrected = corrected
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([,.!?;:])([^\s\n])/g, '$1 $2')
    .replace(/([,.!?;:])\s*([,.!?;:])/g, '$1');

  if (corrected !== original) {
    suggestions.push('Đã chuẩn hóa khoảng trắng và dấu câu.');
  }

  corrected = corrected
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .trim();

  if (corrected !== original && !suggestions.length) {
    suggestions.push('Đã loại bỏ khoảng trắng thừa.');
  }

  const repeated = corrected.match(/\b(\p{L}+)(?:\s+\1\b)+/giu);

  if (repeated) {
    suggestions.push(
      `Phát hiện cụm từ có thể bị lặp: ${[...new Set(repeated)].join(', ')}.`
    );
  }

  return [
    '**KIỂM TRA VÀ CẢI THIỆN VĂN BẢN**',
    '',
    '**1. Kết quả kiểm tra**',
    ...(suggestions.length
      ? suggestions.map(x => `- ${x}`)
      : ['- Không phát hiện lỗi định dạng cơ bản.']),
    '',
    '**2. Văn bản sau khi xử lý**',
    '',
    corrected,
    '',
    '*Lưu ý: Công cụ kiểm tra quy tắc định dạng và một số trường hợp lặp từ. Chưa thay thế được từ điển chính tả hoặc công cụ kiểm tra ngữ pháp chuyên sâu.*'
  ].join('\n');
}

// ========================================
// 7. HỎI ĐÁP THEO NỘI DUNG VĂN BẢN
// ========================================

function answerQuestion(text, question) {
  const sentences = splitSentences(text);
  const queryWords = new Set(tokenize(question));

  if (!queryWords.size) {
    return 'Vui lòng nhập câu hỏi có nội dung rõ ràng.';
  }

  const results = sentences.map((sentence, index) => {
    const words = tokenize(sentence);
    const sentenceWords = new Set(words);

    let overlap = 0;

    for (const word of queryWords) {
      if (sentenceWords.has(word)) overlap++;
    }

    const score = overlap / Math.sqrt(
      Math.max(queryWords.size * sentenceWords.size, 1)
    );

    return { sentence, score, index };
  });

  const relevant = results
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index);

  if (!relevant.length) {
    return 'Văn bản chưa cung cấp đủ thông tin để trả lời câu hỏi này. Không tìm thấy câu có từ khóa liên quan.';
  }

  return [
    '**KẾT QUẢ TÌM KIẾM TRONG VĂN BẢN**',
    '',
    'Các câu có nội dung liên quan đến câu hỏi:',
    '',
    ...relevant.map((item, i) =>
      `${i + 1}. ${item.sentence}`
    ),
    '',
    '**Nhận xét:** Kết quả được tìm bằng độ tương đồng từ khóa. Đây là thông tin trích xuất từ văn bản, không phải câu trả lời suy luận ngữ nghĩa.'
  ].join('\n');
}

// ========================================
// 8. API KIỂM TRA TRẠNG THÁI
// ========================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: false,
    nlpReady: true,
    engine: 'Vietnamese NLP',
    service: 'AI TEXT SMART',
    version: '3.0.0'
  });
});

app.post('/api/test-ai', (_req, res) => {
  res.json({
    ok: true,
    model: 'Vietnamese NLP Engine 3.0',
    text: 'Hệ thống xử lý ngôn ngữ tự nhiên tiếng Việt đã hoạt động thành công. Không cần API Key.'
  });
});

// ========================================
// 9. API XỬ LÝ VĂN BẢN
// ========================================

const actions = {
  summarize,
  analyze,
  sentiment,
  grammar: improveText
};

app.post('/api/ai', (req, res) => {
  const requestId = randomUUID();

  try {
    const { action, text, question } = req.body || {};

    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({
        error: 'Vui lòng nhập văn bản trước khi thực hiện.'
      });
    }

    if (text.length > 30_000) {
      return res.status(413).json({
        error: 'Văn bản tối đa 30.000 ký tự.'
      });
    }

    if (action === 'question') {
      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({
          error: 'Vui lòng nhập câu hỏi.'
        });
      }

      if (question.length > 1500) {
        return res.status(400).json({
          error: 'Câu hỏi tối đa 1.500 ký tự.'
        });
      }

      return res.json({
        text: answerQuestion(text.trim(), question.trim()),
        model: 'Vietnamese NLP Engine 3.0'
      });
    }

    if (!actions[action]) {
      return res.status(400).json({
        error: 'Chức năng không hợp lệ.'
      });
    }

    const output = actions[action](text.trim());

    return res.json({
      text: output,
      model: 'Vietnamese NLP Engine 3.0'
    });

  } catch (error) {
    console.error(`[NLP ${requestId}]`, error);

    return res.status(500).json({
      error: 'Có lỗi trong quá trình xử lý văn bản. Vui lòng thử lại.',
      code: 'NLP_PROCESSING_ERROR',
      requestId
    });
  }
});

// ========================================
// 10. KHỞI ĐỘNG MÁY CHỦ
// ========================================

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `AI TEXT SMART v3.0.0 running on port ${PORT}; engine=Vietnamese NLP; no external API required.`
  );
});

