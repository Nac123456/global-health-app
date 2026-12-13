import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

function formatHonorific(rawName: string): string {
  const n = rawName.replace(/\s+/g, ' ').trim();
  if (!n || n === 'คุณ') return 'คุณ';
  return n.startsWith('คุณ') || n.startsWith('พี่') ? n : `คุณ${n}`;
}

function getInstantCareReply(rawMsg: string, who: string): { reply: string; provider: string } | null {
  const m = rawMsg.replace(/\s+/g, ' ').trim();
  if (!m) return null;

  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก/.test(m)) {
    return {
      reply: `มีมี่ห่วง${who}มากนะคะ อาการแบบนี้ต้องระวังเป็นพิเศษค่ะ ให้นั่งหรือนอนพักนิ่งๆ ห้ามฝืนเดินนะคะ อาการรุนแรงหรือร้าวไปแขน/กรามไหมคะ ถ้าหายใจลำบากหรืออาการหนัก ให้รีบกดปุ่ม SOS หรือพาไปโรงพยาบาลใกล้บ้านทันทีเลยนะคะ`,
      provider: '🚨 มีมี่คัดกรองด่วน (0 วิ)',
    };
  }

  const bpMatch = m.match(/\b(\d{2,3})\s*[\/\\]\s*(\d{2,3})\b/);
  if (bpMatch) {
    const sys = Number(bpMatch[1]);
    const dia = Number(bpMatch[2]);
    if (sys >= 50 && sys <= 260 && dia >= 30 && dia <= 180) {
      if (sys >= 160 || dia >= 100) {
        return {
          reply: `มีมี่ดูค่าความดัน ${sys}/${dia} ของ${who}แล้วสูงมากนะคะ ให้นั่งพักนิ่งๆ 15 นาที ห้ามเพิ่งเดินหรือทำงานหนักนะคะ ตอนนี้มีอาการปวดหัว ตาพร่า หรือแน่นหน้าอกร่วมด้วยไหมคะ หากมีให้รีบกดปุ่ม SOS ทันทีค่ะ`,
          provider: '🚨 วิเคราะห์ความดันด่วน (0 วิ)',
        };
      }
      if (sys >= 140 || dia >= 90) {
        return {
          reply: `ค่าความดัน ${sys}/${dia} ของ${who}เริ่มสูงเล็กน้อยนะคะ ลองนั่งพักผ่อน ลดอาหารเค็ม ดื่มน้ำเปล่า แล้วอีก 15 นาทีลองวัดซ้ำดูอีกครั้งนะคะ`,
          provider: '⚡ วิเคราะห์ความดัน (0 วิ)',
        };
      }
      return {
        reply: `ค่าความดัน ${sys}/${dia} ของ${who}อยู่ในเกณฑ์ดีเลยค่ะ ดูแลสุขภาพได้ดีมากนะคะ วันนี้มีอาการอ่อนเพลียหรือปวดเมื่อยตรงไหนไหมคะ`,
        provider: '⚡ วิเคราะห์ความดัน (0 วิ)',
      };
    }
  }

  const sugarMatch = m.match(/(?:น้ำตาล|เบาหวาน|sugar)\s*[:=]?\s*(\d{2,3})/i);
  if (sugarMatch) {
    const sugar = Number(sugarMatch[1]);
    if (sugar >= 20 && sugar <= 600) {
      if (sugar < 70) {
        return {
          reply: `ค่าน้ำตาล ${sugar} ของ${who}ต่ำกว่าปกติมากนะคะ หากรู้สึกใจสั่น มือสั่น หรือเหงื่อออก ให้รีบดื่มน้ำหวานหรืออมลูกอมทันทีเลยนะคะ`,
          provider: '🚨 เตือนน้ำตาลต่ำ (0 วิ)',
        };
      }
      if (sugar >= 180) {
        return {
          reply: `ค่าน้ำตาล ${sugar} ของ${who}สูงกว่าเกณฑ์นะคะ แนะนำดื่มน้ำเปล่าตามมากๆ งดของหวานและแป้งขัดขาว แล้วลองวัดซ้ำตามเวลาที่หมอนัดนะคะ`,
          provider: '⚡ วิเคราะห์น้ำตาล (0 วิ)',
        };
      }
      return {
        reply: `ค่าน้ำตาล ${sugar} ของ${who}อยู่ในเกณฑ์ปกติเลยค่ะ คุมอาหารได้ดีมากนะคะ`,
        provider: '⚡ วิเคราะห์น้ำตาล (0 วิ)',
      };
    }
  }

  if (/เสียงไอ|ลมหายใจ|หายใจหอบ|ไอแห้ง|มีเสมหะ/.test(m)) {
    return {
      reply: `มีมี่ช่วยดูเรื่องเสียงไอและลมหายใจให้${who}นะคะ ลองสังเกตว่าไอแห้งหรือมีเสมหะ หายใจเร็วหรือหอบเหนื่อยไหมคะ หากหายใจติดขัด พูดเป็นประโยคไม่ได้ หรือริมฝีปากคล้ำ ให้รีบกดปุ่ม SOS หรือไปพบหมอทันทีเลยนะคะ`,
      provider: '🎙️ วิเคราะห์ไอ/ลมหายใจ (0 วิ)',
    };
  }

  if (/PM2\.?5|สภาพอากาศ|อากาศ|ฝุ่น|อุณหภูมิ/.test(m)) {
    return {
      reply: `มีมี่ดูแลเรื่องอากาศและฝุ่นให้${who}นะคะ ช่วงที่อากาศร้อนหรือฝุ่นเยอะ ควรอยู่ในห้องที่อากาศถ่ายเทหรือสวมหน้ากากป้องกันฝุ่น หากเป็นผู้สูงอายุ เด็ก หรือมีโรคหอบหืด/หัวใจ ให้เลี่ยงการอยู่กลางแจ้งนานๆ นะคะ`,
      provider: '🌤️ ดูแลตามสภาพอากาศ (0 วิ)',
    };
  }

  if (/ดื่มน้ำ|กินยา|ยาประจำตัว/.test(m)) {
    return {
      reply: `มีมี่ช่วยเช็กเรื่องน้ำดื่มและการกินยาให้${who}นะคะ จิบน้ำสะอาดเรื่อยๆ ระหว่างวัน และกินยาตามเวลาที่หมอสั่ง ไม่ข้ามหรือเพิ่มยาเองนะคะ วันนี้กินยาครบมื้อหรือยังคะ`,
      provider: '💧 ดูแลน้ำดื่ม/กินยา (0 วิ)',
    };
  }

  if (/ผู้สูงอายุ|คนแก่/.test(m)) {
    return {
      reply: `มีมี่ช่วยดูแลผู้สูงอายุให้${who}นะคะ เน้นลุกนั่งช้าๆ ทางเดินสว่างไม่ลื่น ดื่มน้ำพอเหมาะ และคอยดูอาการเวียนหัวหรือความดันค่ะ วันนี้ท่านมีอาการตรงไหนที่ต้องระวังเป็นพิเศษไหมคะ`,
      provider: '👴 ดูแลผู้สูงอายุ (0 วิ)',
    };
  }

  if (/เด็กเล็ก|เด็ก/.test(m)) {
    return {
      reply: `มีมี่ช่วยดูแลเด็กให้${who}นะคะ คอยสังเกตอุณหภูมิร่างกาย การกินน้ำ การเล่น และความร่าเริงค่ะ ถ้าเด็กไข้สูง ซึม กินไม่ได้ หรือหายใจหอบ ให้รีบพาไปพบแพทย์ทันทีนะคะ`,
      provider: '👶 ดูแลเด็ก (0 วิ)',
    };
  }

  if (/ความจำ|อารมณ์|เครียด|นอนไม่หลับ/.test(m)) {
    return {
      reply: `มีมี่อยู่ข้างๆ ${who}เสมอนะคะ ลองหายใจเข้าลึกๆ ช้าๆ ผ่อนคลายร่างกาย และเล่าเรื่องที่กังวลให้มีมี่ฟังได้นะคะ วันนี้นอนหลับพักผ่อนกี่ชั่วโมงคะ`,
      provider: '🧠 ดูแลใจ/ความจำ (0 วิ)',
    };
  }

  if (/คำแนะนำเชิงรุก|แนะนำเชิงรุก|ดูแลเชิงรุก|ขอคำแนะนำ/.test(m)) {
    return {
      reply: `มีมี่พร้อมดูแลเชิงรุกให้${who}แล้วนะคะ ตอนนี้มีมี่ขอเช็ก 3 เรื่องสำคัญค่ะ: 1) วันนี้ดื่มน้ำสะอาดครบ 6-8 แก้วหรือยังคะ 2) นอนหลับพักผ่อนเพียงพอไหมคะ 3) มีอาการปวดเมื่อย เวียนหัว หรือความดันขึ้นไหมคะ ตอบข้อไหนก่อนก็ได้เลยค่ะ`,
      provider: '⚡ มีมี่แนะนำเชิงรุก',
    };
  }

  if (/ตัวร้อน|มีไข้|ไข้|ไอ|เจ็บคอ/.test(m)) {
    return {
      reply: `มีมี่รับทราบนะคะ ${who}มีตัวร้อนหรือเจ็บคอใช่ไหมคะ ลองวัดไข้ดูนะคะ ดื่มน้ำอุ่นหรือน้ำเปล่าบ่อยๆ พักผ่อนเยอะๆ ค่ะ ถ้าตัวร้อนจัด หายใจหอบ หรือซึมลง ให้รีบเช็ดตัวลดไข้และพบแพทย์นะคะ`,
      provider: '⚡ มีมี่ดูแลไว (0 วิ)',
    };
  }

  if (/ปวดหัว|เวียนหัว|มึนหัว|คลื่นไส้/.test(m)) {
    return {
      reply: `มีมี่อยู่ตรงนี้แล้วนะคะ ${who}ลองนั่งพักเงียบๆ หลับตาสักครู่ ค่อยๆ ลุกขึ้นช้าๆ นะคะ ปวดหรือเวียนหัวนานหรือยังคะ ถ้าตามัว แขนขาอ่อนแรง หรืออาเจียนไม่หยุด ให้รีบกดปุ่ม SOS หรือไปพบหมอทันทีนะคะ`,
      provider: '⚡ มีมี่ดูแลไว (0 วิ)',
    };
  }

  return null;
}

function getFriendlyFallback(rawMsg: string, who: string): { reply: string; provider: string } {
  const m = rawMsg.replace(/\s+/g, ' ').trim();
  if (/^[1-3]$/.test(m)) {
    return {
      reply: `มีมี่รับทราบข้อ ${m} ของ${who}แล้วนะคะ ตอนนี้มีอาการไม่สบายตรงไหนหรืออยากให้มีมี่ช่วยดูแลเรื่องอะไรเพิ่มไหมคะ`,
      provider: '⚡ มีมี่ตอบไวทันใจ',
    };
  }
  return {
    reply: `มีมี่รับฟัง${who}อยู่นะคะ เรื่อง "${m}" อย่าลืมพักผ่อนและดูแลสุขภาพด้วยนะคะ ตอนนี้มีอาการไม่สบายหรืออยากให้มีมี่ช่วยดูเรื่องไหนไหมคะ ถ้ามีอาการฉุกเฉินให้รีบกดปุ่ม SOS ทันทีเลยนะคะ`,
    provider: '⚡ มีมี่ตอบไวทันใจ',
  };
}

function sanitizeReply(raw: string): string {
  const txt = (raw || '').trim();
  if (!txt) return '';
  if (/here's a thinking process/i.test(txt) || /^\s*\d+\.\s*\*\*analyze user input/i.test(txt)) return '';
  const thaiChars = (txt.match(/[\u0E00-\u0E7F]/g) || []).length;
  if (thaiChars < 6) return '';
  return txt;
}

async function runBrain(sys: string, msg: string, who: string, img?: string, hist: Turn[] = []) {
  if (!img) {
    const instant = getInstantCareReply(msg, who);
    if (instant) return instant;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const ctx = hist.slice(-2).map((h) => `${h.sender === 'user' ? 'ผู้ใช้งาน' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\nก่อนหน้า:\n${ctx}\nล่าสุด:\n${msg}` : `${sys}\nล่าสุด:\n${msg}`;

  if (rKey) {
    const candidateModels = img
      ? ['google/gemma-3-27b-it:free', 'openrouter/free']
      : ['openrouter/free', 'google/gemma-3-27b-it:free'];

    for (const mdl of candidateModels) {
      try {
        const userContent = img
          ? [
              { type: 'text', text: `${sys}\n${msg || 'ช่วยดูภาพใบหน้า ผื่น อาการ หรือเครื่องวัดสุขภาพนี้ให้หน่อยนะคะ'}` },
              { type: 'image_url', image_url: { url: img } },
            ]
          : prompt;

        const r = await fetch(OPENROUTER_ENDPOINT, {
          method: 'POST',
          signal: AbortSignal.timeout(4500),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${rKey}`,
            'HTTP-Referer': 'https://global-health-app-seven.vercel.app',
            'X-Title': 'G-LIFE Global Care',
          },
          body: JSON.stringify({
            model: mdl,
            messages: img
              ? [{ role: 'user', content: userContent }]
              : [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
            temperature: 0.55,
            max_tokens: 340,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const contentText = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));

        if (r.ok && contentText) {
          return { reply: contentText, provider: img ? '📷 มีมี่ Vision AI' : '⚡ มีมี่ Fast AI' };
        }
      } catch {}
    }
  }

  if (img) {
    return {
      reply: `มีมี่ได้รับรูปของ${who}แล้วนะคะ ตอนนี้ช่วยบอกเพิ่มเติมได้ไหมคะว่าถ่ายจากจุดไหนหรือมีอาการตรงไหนที่กังวลเป็นพิเศษ ถ้าอาการรุนแรงหรือฉุกเฉินให้รีบกดปุ่ม SOS ทันทีเลยนะคะ`,
      provider: '📷 มีมี่รับรูปแล้ว',
    };
  }

  return getFriendlyFallback(msg, who);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'สวัสดีค่ะ';
    const who = formatHonorific(String(body.userName || body.name || 'คุณ'));
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const dept = body.department ? String(body.department).trim() : 'อายุรกรรมทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพของ G-LIFE (แผนก: ${dept}, โหมด: ${role}, ผู้ใช้: ${who})
ตอบสั้น กระชับ ไว ภาษาไทยง่ายๆ เหมาะกับผู้สูงอายุ เด็ก และกลุ่มเปราะบาง แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ ถามสั้นๆ 1 คำถามต่อครั้ง และเตือน SOS ทันทีหากมีอาการฉุกเฉิน`;

    const fullMsg = iot ? `${msg} [ค่าสุขภาพ: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, who, img, hist);

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: body.userId || null,
        relation_role: role,
        encrypted_user_message: encryptForVault(fullMsg),
        encrypted_ai_reply: encryptForVault(ai.reply),
        ai_provider: ai.provider,
      });
    } catch {}

    return NextResponse.json({ ok: true, reply: ai.reply, provider: ai.provider });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}