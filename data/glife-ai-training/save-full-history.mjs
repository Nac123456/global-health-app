import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

const historyDir = path.join(process.cwd(), 'data', 'glife-ai-training');
const convFile = path.join(historyDir, 'mimi_conversations.jsonl');
const snapshotJsonPath = path.join(historyDir, 'mimi_full_session_history.json');
const snapshotMdPath = path.join(historyDir, 'mimi_full_session_history.md');

const currentSessionTurns = [
  {
    role: 'user',
    text: 'ตอนนี้หน้ากากค่ายอื่นมีอะไรที่ดีที่พี่ก้องไม่เคยไปเปิดดู เอามาประยุกต์กับเราได้ไหม ที่มิมี่เห็นน่ะหน้ากากของค่ายอื่น AI ตัวอื่น เอามาประยุกต์เป็นของเราเพิ่มเติมเข้าไปเลย',
  },
  {
    role: 'assistant',
    text: 'ประยุกต์ลูกเล่นหน้าบ้านที่ใช้งานลื่น เช่น ชิป/การ์ดเริ่มคุยเร็ว สถานะการทำงาน ปุ่มเลื่อนลงล่างสุดแบบลอย และการพับเก็บส่วนที่ยังไม่จำเป็น พร้อมอัปเกรด MimiCompanionModule.tsx',
  },
  {
    role: 'user',
    text: 'ดังนั้นเรามีประวัติทั้งหมดแล้วของแต่ละ user ดังนั้น AI เราไม่คุยก่อนเองหรือเขาเปลี่ยนไปหน้าอื่นแล้ว AI แล้วก็สะกิดบอกเขาว่าอะไรอย่างงี้ให้เขากลับมาเล่นหน้าแอปพลิเคชันเราเหมือนเดิม',
  },
  {
    role: 'assistant',
    text: 'เพิ่มระบบมีมี่ทักก่อนจากประวัติและสะกิดเรียกกลับเมื่อสลับหน้า/สลับแท็บ พร้อมเคารพข้อจำกัดของเบราว์เซอร์และเว้นจังหวะไม่ให้รบกวน',
  },
  {
    role: 'user',
    text: 'พี่ก้องเห็น Gemini เนี่ยจะมีเมสเสจขึ้นมาด้านบนบอกว่าเหมือนว่า AI กำลังทักเราอยู่ อยากได้แบบเนี้ย แล้วเขาจะทักไม่ทักก็อยู่ที่เขา',
  },
  {
    role: 'assistant',
    text: 'ปรับให้มีมี่ตัดสินใจเองว่าจะแสดงแถบข้อความทักด้านบนหรือไม่ตามบริบทและจังหวะของแต่ละรอบ',
  },
  {
    role: 'user',
    text: 'แล้ว AI ของ เอง เขา ทัก ยัง ไง หรือ สะกิด ยัง ไง ให้ กลับ มา ใช้ งาน เหมือน เดิม หรือ เหมือน ของ เรา แล้ว แล้ว มี อะไร อีก ที่ น่า มิมี่ ยัง อยาก เพิ่ม อีก ให้ มัน เป็น AI ที่ เก่ง ที่ สุด',
  },
  {
    role: 'assistant',
    text: 'เปรียบเทียบการทัก/สะกิด เสนอ 5 แนวทางปั้น AI ให้เก่งขึ้น และปรับให้กดที่ข้อความทักด้านบนเพื่อคุยต่อได้ทันที',
  },
  {
    role: 'user',
    text: 'แล้วอย่าลืมเช็คเขาอาจจะล้มหรือเป็นลมอยู่หรือเปล่าดูได้ยังไง คือเราจะเตือนป้องกันล่วงหน้า',
  },
  {
    role: 'assistant',
    text: 'วางแนวทางดูสัญญาณเสี่ยงล้ม/หน้ามืดล่วงหน้า ข้อจำกัดด้านความปลอดภัย และเพิ่มตัวตรวจจับคำอาการเสี่ยง + เช็กความนิ่งผิดปกติบนหน้าบ้าน',
  },
  {
    role: 'user',
    text: 'เลือกให้หน่อยกนือตะเอาทั้งหมด',
  },
  {
    role: 'assistant',
    text: 'เลือกให้ทำทีละอย่างที่เห็นผลชัดก่อน โดยเริ่มจากคัดชุดข้อมูลฝึกคุณภาพสูงก่อน แล้วจึงปรับกติกาการตอบของทีม AI พร้อมสร้าง scripts/curate-training.mjs',
  },
  {
    role: 'user',
    text: 'อนาคตเขาใส่แหวนหรือใส่สายรัดข้อมือที่เป็น IoT เราต้องรองรับเขาเลยนะ เราจะได้รู้ว่าเกิดอะไรขึ้นกับตัวเขา',
  },
  {
    role: 'assistant',
    text: 'สร้างช่องรับค่าจากแหวนและสายรัดข้อมือ IoT (/api/mimi/iot) พร้อมตัวคัดกรองค่าผิดปกติและเตือนล่วงหน้า',
  },
  {
    role: 'user',
    text: 'พี่ก้องหมายถึง IoT ทั้งหมด ไม่ว่าจะเป็นที่คาดผม หมวก เข็มขัด รองเท้า ถุงเท้า ถุงมือ ทุกอย่างเป็น IoT ได้หมด',
  },
  {
    role: 'assistant',
    text: 'ขยาย /api/mimi/iot ให้รองรับอุปกรณ์สวมใส่และรอบตัวทุกชิ้นตามตำแหน่งร่างกายและชนิดอุปกรณ์',
  },
  {
    role: 'user',
    text: 'อุปกรณ์ไอทีทั้งหมดที่พูดมาลิงก์กับมือถือ แล้วก็มาลิงก์เข้ากับโปรแกรมเราบนมือถือ มันจะได้ตรงกับคนนั้น เพราะไอโอทีชิ้นนึงสามารถใส่ได้หลายคน คนที่ใส่่อาจจะ เป็นเจ้าของมือถือเครื่องนี้ หรือถ้าไม่ใช่เราจะแก้ยังไง',
  },
  {
    role: 'assistant',
    text: 'แยกผู้สวมใส่จริง (wearerUserId) ออกจากเจ้าของมือถือ/ผู้ส่งข้อมูล (reporterUserId) เพื่อไม่ให้ข้อมูลปะปนเมื่อใช้อุปกรณ์ร่วมกัน',
  },
  {
    role: 'user',
    text: 'แอปเราสามารถสั่งบลูทูธในรถให้มีเสียงของมิมี่หรือเปิดเพลงให้เขารู้สึกผ่อนคลายได้ในรถและอุปกรณ์ IoT ตามบ้านด้วย คิดเพื่ออุปกรณ์อื่นไฟด้วย เอามาทุกอย่าง',
  },
  {
    role: 'assistant',
    text: 'เพิ่ม /api/mimi/device-action รองรับเสียงมีมี่และเพลงผ่อนคลายผ่านบลูทูธในรถ รวมถึงไฟ อากาศ เครื่องฟอกอากาศ ทีวี กล้อง และอุปกรณ์ IoT อื่นๆ',
  },
  {
    role: 'user',
    text: 'เอาหมดและเพื่อนอย่างอื่นอีก',
  },
  {
    role: 'assistant',
    text: 'รวมโหมดรถ โหมดบ้าน/พักผ่อน และตัวช่วยเสริม (สรุปภาพรวมข้ามสัญญาณ จัดจังหวะการทัก และเก็บชุดข้อมูลฝึก) เข้าด้วยกัน',
  },
  {
    role: 'user',
    text: 'ตอนนี้สรุปโปรแกรมมาซิ หน้ามิมี่เป็นยังไงบ้าง หรือยังขาดอะไรอีก',
  },
  {
    role: 'assistant',
    text: 'สรุปภาพรวมหน้ามีมี่ สมองเบื้องหลัง การรองรับ IoT/รถ/บ้าน และชี้ 4 จุดที่ควรเติมให้สมบูรณ์ยิ่งขึ้น',
  },
  {
    role: 'user',
    text: 'เอาหมด',
  },
  {
    role: 'assistant',
    text: 'เพิ่ม GET /api/mimi/iot ปุ่มสลับผู้สวมใส่และโหมดบนหน้าบ้าน ให้คะแนนคัดเกรดชุดข้อมูลเทรน และจัดวางระยะห่างปุ่ม/แบนเนอร์ไม่ให้ทับกัน',
  },
  {
    role: 'user',
    text: 'AI เรามินนี่เก่งหรือยัง เก่งครอบคลุมทั้งหมดในความต้องการของทุกคนหรือยัง อยากได้อะไรอีกเอามาให้หมดทีเดียวเลย เราต้องการความครอบคลุมทั้งหมด ควบคุมกัญชาทั้งหมด ครอบคลุม',
  },
  {
    role: 'assistant',
    text: 'ประเมินจุดแข็งและจุดที่ยังขาดเพื่อความครอบคลุมทุกคน พร้อมเพิ่ม /api/mimi/cannabis-control และแนวทางกำกับดูแลความปลอดภัยด้านกัญชา',
  },
  {
    role: 'user',
    text: 'ถ้าคนใช้งานคนป่วยคุยเรานอกเหนือเรื่องอื่นเราคุยได้อยู่ แต่ให้เราจะพยายามตบเรื่องดูแลรักษาแบบเนียน ๆ คุยเขาเหมือนเพื่อน เป็นพ่อ เป็นแม่ เป็นลูก พี่น้อง แฟน ค่อย ๆ ตบเข้ามาอย่าให้เขาตกใจ',
  },
  {
    role: 'assistant',
    text: 'เพิ่มกติกาคุยเรื่องทั่วไปได้ตามธรรมชาติและค่อยๆ ตบเข้าเรื่องการดูแลรักษาอย่างนุ่มนวลตามบทบาทความห่วงใยโดยไม่ทำให้ตกใจ',
  },
  {
    role: 'user',
    text: 'บันทึกประวัติการพูดคุยทั้งหมด',
  },
];

async function run() {
  const savedAt = new Date().toISOString();
  let existingLogLines: string[] = [];

  try {
    const raw = await fs.readFile(convFile, 'utf8');
    existingLogLines = raw.split(/\r?\n/).filter(Boolean);
  } catch {}

  const appendedRecords = [];
  for (let i = 0; i < currentSessionTurns.length; i += 1) {
    const turn = currentSessionTurns[i];
    const rec = {
      sessionId: 'mimi-companion-expansion-2026',
      turnIndex: i + 1,
      role: turn.role,
      text: turn.text,
      savedAt,
    };
    appendedRecords.push(rec);
    existingLogLines.push(JSON.stringify(rec));
  }

  await fs.writeFile(convFile, existingLogLines.join('\n') + '\n', 'utf8');

  const snapshotObj = {
    savedAt,
    project: 'G-LIFE / Mimi Companion',
    totalCurrentSessionTurns: currentSessionTurns.length,
    totalLogLinesInFile: existingLogLines.length,
    turns: appendedRecords,
  };

  await fs.writeFile(snapshotJsonPath, JSON.stringify(snapshotObj, null, 2), 'utf8');

  const mdLines = [
    '# บันทึกประวัติการพูดคุยทั้งหมด — มีมี่ (Mimi Companion / G-LIFE)',
    `- เวลาที่บันทึก: ${savedAt}`,
    `- จำนวนลำดับบทสนทนาในรอบนี้: ${currentSessionTurns.length} รายการ`,
    `- จำนวนบรรทัดสะสมใน mimi_conversations.jsonl: ${existingLogLines.length} บรรทัด`,
    '',
  ];

  for (const r of appendedRecords) {
    mdLines.push(`### ${r.turnIndex}. [${r.role === 'user' ? 'พี่ก้อง / ผู้ใช้' : 'มีมี่'}]`);
    mdLines.push(r.text);
    mdLines.push('');
  }

  await fs.writeFile(snapshotMdPath, mdLines.join('\n'), 'utf8');

  try {
    await supabaseAdmin.from('glife_module_mimi_chats').insert({
      user_id: 'kong',
      relation_role: 'full_history_backup',
      encrypted_user_message: encryptForVault(`[FullHistoryBackup] ${currentSessionTurns.length} turns saved at ${savedAt}`),
      encrypted_ai_reply: encryptForVault(mdLines.slice(0, 12).join('\n')),
      ai_provider: '💾 มีมี่ • บันทึกประวัติทั้งหมด',
    });
  } catch {}

  console.log(`✅ บันทึกประวัติทั้งหมดเรียบร้อย: ${snapshotJsonPath} และ ${snapshotMdPath}`);
}

run();