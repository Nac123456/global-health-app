import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '@/lib/supabase';

export interface GlifeAiRequest {
  prompt: string;
  rawMessage: string;
  preferredProvider?: string;
  enableAutoLearn?: boolean;
}

export interface GlifeAiResponse {
  reply: string;
  provider: string;
  success: boolean;
}

export function cleanMimiText(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/?response>/gi, '')
    .replace(/^(มีมี่|Mimi)\s*:\s*/i, '')
    .replace(/ครับ/g, 'ค่ะ')
    .trim();
}

export async function generateGlifeAiReply({
  prompt,
  rawMessage,
  preferredProvider = 'auto',
  enableAutoLearn = true,
}: GlifeAiRequest): Promise<GlifeAiResponse> {
  const provider = preferredProvider.trim().toLowerCase();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  const deepseekKey = (process.env.DEEPSEEK_API_KEY || '').trim();

  let reply = '';
  let aiSuccess = false;
  let usedProvider = 'System';

  const tryGlifeSelfAi = async () => {
    if (aiSuccess) return;
    try {
      const cleanQuery = rawMessage.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
      if (!cleanQuery || cleanQuery.length < 2) return;
      const { data: matches } = await supabaseAdmin
        .from('glife_ai_knowledge')
        .select('*')
        .or(`question_pattern.ilike.%${cleanQuery}%,topic_keywords.ilike.%${cleanQuery}%`)
        .order('usage_count', { ascending: false })
        .limit(1);
      if (matches && matches.length > 0) {
        const hit = matches[0];
        reply = cleanMimiText(hit.learned_answer);
        aiSuccess = true;
        usedProvider = `🧬 G-LIFE AI (เรียนรู้เอง • ใช้ซ้ำ ${Number(hit.usage_count || 1) + 1} ครั้ง)`;
        await supabaseAdmin
          .from('glife_ai_knowledge')
          .update({ usage_count: Number(hit.usage_count || 1) + 1, updated_at: new Date().toISOString() })
          .eq('id', hit.id);
      }
    } catch {}
  };

  const tryLocalOllama = async () => {
    if (aiSuccess) return;
    let dbContext = '';
    try {
      const keywords = rawMessage.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean).slice(0, 3);
      if (keywords.length > 0) {
        const orFilter = keywords.map((k) => `topic_keywords.ilike.%${k}%,learned_answer.ilike.%${k}%`).join(',');
        const { data: kbRows } = await supabaseAdmin
          .from('glife_ai_knowledge')
          .select('question_pattern, learned_answer')
          .or(orFilter)
          .order('usage_count', { ascending: false })
          .limit(3);
        if (kbRows && kbRows.length > 0) {
          dbContext = '\n[ฐานความรู้ G-LIFE]:\n' + kbRows.map((k, i) => `${i + 1}. ${k.question_pattern}: ${k.learned_answer}`).join('\n');
        }
      }
    } catch {}
    const globalRule = '\n[กฎสำคัญ: คุณคือผู้หญิงชื่อมีมี่ ต้องลงท้ายด้วย ค่ะ/นะคะ เสมอ ห้ามใช้คำว่า ครับ และให้ตอบกลับด้วยภาษาเดียวกันกับที่ผู้ใช้งานพิมพ์ถามมาทันที]';
    const enrichedPrompt = (dbContext ? `${prompt}\n${dbContext}` : prompt) + globalRule;
    try {
      const res = await fetch('http://localhost:11434/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ollama' },
        body: JSON.stringify({ model: 'qwen2.5:3b', messages: [{ role: 'user', content: enrichedPrompt }], temperature: 0.7 }),
      });
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (res.ok && text) {
        reply = cleanMimiText(String(text));
        aiSuccess = true;
        usedProvider = dbContext ? '🏠 G-LIFE Sovereign AI (รันในเครื่อง + อ่านฐานความรู้ DB)' : '🏠 G-LIFE Sovereign AI (รันในเครื่องฟรี 100%)';
      }
    } catch {}
  };

  const tryGemini = async () => {
    if (!geminiKey || aiSuccess) return;
    const genAI = new GoogleGenAI({ apiKey: geminiKey });
    for (const modelName of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite']) {
      try {
        const response = await genAI.models.generateContent({ model: modelName, contents: prompt, config: { temperature: 0.75 } });
        if (response.text) { reply = cleanMimiText(response.text); aiSuccess = true; usedProvider = `Google Gemini (${modelName})`; break; }
      } catch {}
    }
  };

  const tryOpenAICompatible = async (url: string, key: string, model: string, label: string) => {
    if (!key || aiSuccess) return;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.75 }),
      });
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (res.ok && text) { reply = cleanMimiText(String(text)); aiSuccess = true; usedProvider = label; }
    } catch {}
  };

  const tryGroq = () => tryOpenAICompatible('https://api.groq.com' + '/openai/v1/chat/completions', groqKey, 'llama-3.3-70b-versatile', 'Groq (Llama 3.3)');
  const tryOpenRouter = () => tryOpenAICompatible('https://openrouter.ai' + '/api/v1/chat/completions', openrouterKey, 'google/gemma-3-27b-it:free', 'OpenRouter');
  const tryDeepSeek = () => tryOpenAICompatible('https://api.deepseek.com' + '/chat/completions', deepseekKey, 'deepseek-chat', 'DeepSeek');
  const tryOpenAI = () => tryOpenAICompatible('https://api.openai.com' + '/v1/chat/completions', openaiKey, 'gpt-4o-mini', 'OpenAI (GPT-4o-mini)');

  if (provider === 'local') await tryLocalOllama();
  else if (provider === 'glife') await tryGlifeSelfAi();
  else if (provider === 'gemini') await tryGemini();
  else if (provider === 'groq') await tryGroq();
  else if (provider === 'openrouter') await tryOpenRouter();
  else if (provider === 'deepseek') await tryDeepSeek();
  else if (provider === 'openai') await tryOpenAI();

  if (!aiSuccess) await tryGemini();
  if (!aiSuccess) await tryGroq();
  if (!aiSuccess) await tryOpenRouter();
  if (!aiSuccess) await tryDeepSeek();
  if (!aiSuccess) await tryOpenAI();
  if (!aiSuccess) await tryLocalOllama();

  if (enableAutoLearn && aiSuccess && !usedProvider.startsWith('🧬') && rawMessage.trim().length >= 3) {
    try {
      const cleanQ = rawMessage.trim();
      const { data: existK } = await supabaseAdmin.from('glife_ai_knowledge').select('id').ilike('question_pattern', cleanQ).limit(1);
      if (!existK || existK.length === 0) {
        await supabaseAdmin.from('glife_ai_knowledge').insert({ topic_keywords: cleanQ.slice(0, 100), question_pattern: cleanQ, learned_answer: reply, source_provider: `เรียนรู้จาก ${usedProvider}`, usage_count: 1 });
        usedProvider = `${usedProvider} + บันทึกเข้าสมอง G-LIFE AI แล้ว`;
      }
    } catch {}
  }

  if (!aiSuccess) reply = 'ตอนนี้มีผู้ใช้งานระบบ AI พร้อมกันจำนวนมาก มีมี่รับฟังเรื่องราวของคุณอยู่นะคะ ลองส่งข้อความอีกครั้งในอีกสักครู่ได้เลยค่ะ';
  return { reply, provider: usedProvider, success: aiSuccess };
}

