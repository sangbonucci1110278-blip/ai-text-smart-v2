import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';
const app=express(), key=process.env.GEMINI_API_KEY, port=process.env.PORT||3000;
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'100kb'}));
app.use(express.static('public'));
app.use('/api/',rateLimit({windowMs:60000,limit:12}));
const prompts={
summarize:'Tóm tắt văn bản tiếng Việt sau, giữ ý quan trọng, không thêm dữ kiện.',
analyze:'Phân tích chủ đề, mục đích, ý chính, luận điểm và từ khóa của văn bản tiếng Việt sau.',
sentiment:'Phân tích sắc thái văn bản: tích cực, tiêu cực, trung tính hoặc pha trộn; giải thích bằng dấu hiệu trong văn bản.',
grammar:'Kiểm tra chính tả, ngữ pháp, dấu câu và diễn đạt; nêu điểm cần sửa và đưa phiên bản đề xuất.',
question:'Chỉ trả lời câu hỏi dựa trên văn bản. Nếu văn bản không có thông tin, hãy nói rõ chưa đủ thông tin.'
};
app.get('/api/health',(_req,res)=>res.json({ok:true,aiConfigured:Boolean(key)}));
app.post('/api/ai',async(req,res)=>{
 try{
 if(!key)return res.status(503).json({error:'Chưa cấu hình GEMINI_API_KEY trên máy chủ.'});
 const {action,text,question}=req.body||{};
 if(!prompts[action])return res.status(400).json({error:'Chức năng không hợp lệ.'});
 if(typeof text!=='string'||!text.trim())return res.status(400).json({error:'Vui lòng nhập văn bản.'});
 if(text.length>18000)return res.status(413).json({error:'Văn bản tối đa 18.000 ký tự.'});
 if(action==='question'&&(!question||!String(question).trim()))return res.status(400).json({error:'Vui lòng nhập câu hỏi.'});
 const ai=new GoogleGenAI({apiKey:key});
 const prompt=prompts[action]+'\n\nVĂN BẢN:\n'+text+(action==='question'?'\n\nCÂU HỎI:\n'+String(question).slice(0,1000):'');
 const response=await ai.models.generateContent({model:'gemini-2.5-flash',contents:prompt,config:{temperature:.25,maxOutputTokens:1400}});
 const output=response.text?.trim();if(!output)return res.status(502).json({error:'AI chưa trả về nội dung.'});
 res.json({text:output});
 }catch(e){console.error(e);res.status(500).json({error:'Không kết nối được AI. Kiểm tra API key hoặc thử lại.'})}
});
app.listen(port,()=>console.log('AI Text Smart running on '+port));
