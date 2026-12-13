import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

async function analyzeWithCloudAI(systemPrompt: string, userMessage: string, imageBase64?: string): Promise<{ reply: string; provider: string }> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();

  // หากมีการแนบรูปภาพ (ใบหน้า, เครื่องวัดความดันรุ่นเก่า, หน้าจอเครื่องมือแพทย์) ใช้ Gemini Vision ก่อน
  if (imageBase64 && geminiKey) {
    try {
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const res = await fetch(
        `https://googleapis.com{encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: `${systemPrompt}\n\nคำสั่งวิเคราะห์ภาพ: ${userMessage || 'ช่วยดูภาพนี้ให้หน่อยค่ะ หากเป็นหน้าจอเครื่องวัดความดันหรือเครื่องมือแพทย์ให้อ่านค่าตัวเลขและแปลผลอย่างอ่อนโยน หากเป็นใบหน้าให้ช่วยดูสีหน้าความอ่อนล้าและให้กำลังใจค่ะ'}` },
                  { inline_data: { mime_type: 'image/jpeg', data: cleanBase64 } },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return { reply: text, provider: '📷 มีมี่ Vision AI' };
    } catch {}
  }

  // ข้อความปกติหรือค่าจากอุปกรณ์ IoT / เสียงพูด -> เรียก Groq (ไวที่สุด)
  if (groqKey) {
    try {
      const res = await fetch('https://groq.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          temperature: 0.7,
          max_tokens: 500,
        }),
      });
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return { reply: text, provider: '⚡ Groq AI' };
    } catch {}
  }

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://googleapis.com{encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nข้อความจากผู้ใช้งาน: ${userMessage}` }] }],
          }),
        }
      );
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return { reply: text, provider: '✨ Gemini AI' };
    } catch {}
  }

  if (openrouterKey) {
    try {
      const res = await fetch('https://openrouter.ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openrouterKey}` },
        body: JSON.stringify({
          model: 'meta-llama/llama-3.3-70b-instruct:free',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
        }),
      });
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return { reply: text, provider: '🌐 OpenRouter AI' };
    } catch {}
  }

  return {
    reply: `มีมี่รับข้อมูลเรียบร้อยแล้วนะคะ 💖 พักผ่อนให้เพียงพอและดื่มน้ำสะอาดเยอะๆ นะคะ มีอะไรให้มีมี่ช่วยดูเพิ่มเติมบอกได้เสมอค่ะ`,
    provider: '💖 มีมี่',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = String(body.message || '').trim();
    const imageBase64 = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iotReading = body.iotReading ? String(body.iotReading) : '';
    const userId = body.userId || null;
    const staffCode = String(body.staffCode || 'STAFF-001');
    const relationRole = String(body.relationRole || 'friend');

    const roleHint: Record<string, string> = {
      friend: 'เพื่อนซี้ที่อบอุ่น จริงใจ และห่วงใย',
      sibling: 'น้องสาวที่น่ารัก อ่อนโยน และคอยดูแลพี่',
      lover: 'คนรักที่อบอุ่น ใส่ใจทุกความรู้สึก',
      parent: 'ครอบครัวที่ห่วงใยสุขภาพด้วยความรัก',
    };

    const systemPrompt = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพอัจฉริยะและเพื่อนคู่คิดของ G-LIFE Global Healthcare
กฎสำคัญ:
1. เป็นผู้หญิง พูดจาไพเราะ อบอุ่น ลงท้ายด้วย "ค่ะ/นะคะ" เสมอ (ห้ามใช้ "ครับ")
2. บทบาทตอนนี้: ${roleHint[relationRole] || roleHint.friend}
3. หากได้รับภาพถ่ายเครื่องวัดความดันหรือเครื่องมือแพทย์รุ่นเก่า ให้อ่านค่าตัวเลขและแปลผลเข้าใจง่ายสำหรับผู้สูงอายุ
4. หากได้รับค่าจากอุปกรณ์ IoT หรือเสียงพูด ให้ประเมินและแนะนำการดูแลตัวเองอย่างปลอดภัย ตอบด้วยภาษาเดียวกับผู้ใช้งาน`;

    const combinedInput = iotReading ? `${message} [ข้อมูลจากอุปกรณ์ IoT: ${iotReading}]` : message || 'วิเคราะห์รูปภาพที่แนบมา';
    const aiRes = await analyzeWithCloudAI(systemPrompt, combinedInput, imageBase64);

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    await supabaseAdmin.from('glife_module_mimi_chats').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      relation_role: relationRole,
      encrypted_user_message: encryptForVault(imageBase64 ? `[IMAGE_ATTACHED] ${combinedInput}` : combinedInput),
      encrypted_ai_reply: encryptForVault(aiRes.reply),
      ai_provider: aiRes.provider,
      gps_6_snapshot: Array.isArray(body.geoSources) ? body.geoSources : [],
    });

    return NextResponse.json({ ok: true, reply: aiRes.reply, provider: aiRes.provider });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}