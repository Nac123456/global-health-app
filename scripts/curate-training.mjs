import { promises as fs } from 'node:fs';
import path from 'node:path';

const sourcePath = path.join(process.cwd(), 'data', 'glife-ai-training', 'mimi_conversations.jsonl');
const outDir = path.join(process.cwd(), 'data', 'glife-ai-training');
const outPath = path.join(outDir, 'mimi_curated_sft.jsonl');

function isCleanSample(row) {
  const input = String(row?.input || '').trim();
  const output = String(row?.output || '').trim();
  if (input.length < 2 || output.length < 10) return false;
  if (/here's a thinking process/i.test(output)) return false;
  const thaiCount = (output.match(/[\u0E00-\u0E7F]/g) || []).length;
  return thaiCount >= 8;
}

async function run() {
  try {
    const raw = await fs.readFile(sourcePath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const seen = new Set();
    const curated = [];

    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (!isCleanSample(obj)) continue;
        const key = `${String(obj.input || '').trim()}||${String(obj.output || '').trim()}`;
        if (seen.has(key)) continue;
        seen.add(key);

        curated.push({
          messages: [
            {
              role: 'system',
              content: obj.profileSummary
                ? `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE บริบทผู้ใช้: ${obj.profileSummary}`
                : 'คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE',
            },
            { role: 'user', content: String(obj.input).trim() },
            { role: 'assistant', content: String(obj.output).trim() },
          ],
          meta: {
            userId: obj.userId || null,
            provider: obj.provider || null,
            hasImage: Boolean(obj.hasImage),
            timestamp: obj.timestamp || null,
          },
        });
      } catch {}
    }

    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(
      outPath,
      curated.map((item) => JSON.stringify(item)).join('\n') + (curated.length ? '\n' : ''),
      'utf8'
    );

    console.log(`✅ คัดชุดข้อมูลฝึกคุณภาพสูงเรียบร้อย: ${curated.length} รายการ -> ${outPath}`);
  } catch (err) {
    console.error('❌ อ่านไฟล์ต้นฉบับไม่สำเร็จ:', err instanceof Error ? err.message : String(err));
  }
}

run();