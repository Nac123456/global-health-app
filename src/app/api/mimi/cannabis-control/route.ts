import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type CannabisControlPayload = {
  userId?: string;
  subjectUserId?: string;
  userName?: string;
  mode?: 'monitoring' | 'inventory_batch' | 'adverse_check' | 'compliance_audit' | string;
  batchOrItemCode?: string;
  formType?: 'extract' | 'flower' | 'oil' | 'topical' | 'edible' | 'other' | string;
  quantityNote?: string;
  reportedSymptoms?: string[];
  isDrivingOrOperating?: boolean;
  isPregnantOrYouth?: boolean;
  regionOrRuleContext?: string;
  note?: string;
};

function assessCannabisSafety(p: CannabisControlPayload): {
  riskLevel: 'normal' | 'caution' | 'high_alert';
  warnings: string[];
  guidance: string;
} {
  const warnings: string[] = [];
  let riskLevel: 'normal' | 'caution' | 'high_alert' = 'normal';

  const symptoms = Array.isArray(p.reportedSymptoms)
    ? p.reportedSymptoms.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const symptomJoined = symptoms.join(' ');

  if (/ใจสั่นแรง|แน่นหน้าอก|หายใจลำบาก|สับสนรุนแรง|ชัก|หมดสติ|ประสาทหลอน|อาเจียนไม่หยุด/.test(symptomJoined)) {
    riskLevel = 'high_alert';
    warnings.push('ตรวจพบอาการไม่พึงประสงค์รุนแรง ควรหยุดการใช้ทันที นั่งหรือนอนพักในที่ปลอดภัย และรีบขอความช่วยเหลือทางการแพทย์หรือกดปุ่ม SOS ทันทีค่ะ');
  } else if (symptoms.length > 0 || /เวียนหัว|ง่วงซึม|ปากแห้ง|ตาพร่า|คลื่นไส้|กระสับกระส่าย/.test(symptomJoined)) {
    riskLevel = 'caution';
    warnings.push(`พบรายงานอาการที่ควรเฝ้าระวัง (${symptoms.join(', ') || symptomJoined}) ควรหยุดทำกิจกรรมที่ต้องใช้สมาธิสูง พักผ่อน และติดตามอาการอย่างใกล้ชิดค่ะ`);
  }

  if (p.isDrivingOrOperating) {
    riskLevel = 'high_alert';
    warnings.push('ห้ามขับขี่ยานพาหนะหรือทำงานกับเครื่องจักร/ของมีคมหากมีผลข้างเคียงหรือความเสี่ยงด้านความตื่นตัวและสมาธิค่ะ');
  }

  if (p.isPregnantOrYouth) {
    riskLevel = 'high_alert';
    warnings.push('กลุ่มเยาวชน ผู้ตั้งครรภ์ หรือผู้ให้นมบุตร มีความเสี่ยงสูงเป็นพิเศษ ควรหลีกเลี่ยงและปรึกษาแพทย์หรือหน่วยงานที่เกี่ยวข้องอย่างเคร่งครัดค่ะ');
  }

  if (!warnings.length) {
    warnings.push('บันทึกข้อมูลการกำกับดูแลเรียบร้อย ควรปฏิบัติตามกฎหมาย ระเบียบ และคำแนะนำของผู้เชี่ยวชาญอย่างเคร่งครัด และหลีกเลี่ยงการใช้ร่วมกับสารที่กดประสาทหรือแอลกอฮอล์ค่ะ');
  }

  const guidance =
    riskLevel === 'high_alert'
      ? 'มีมี่จัดระดับเป็นความเสี่ยงสูง: หยุดกิจกรรมเสี่ยงทันที ดูแลความปลอดภัยของตัวบุคคล และติดต่อแพทย์หรือหน่วยฉุกเฉินหากอาการไม่ทุเลาค่ะ'
      : riskLevel === 'caution'
      ? 'มีมี่จัดระดับเป็นข้อควรระวัง: ชะลอกิจกรรม พักผ่อน ดื่มน้ำพอเหมาะ และบันทึกอาการต่อเนื่องเพื่อทบทวนค่ะ'
      : 'มีมี่บันทึกข้อมูลการติดตามและกำกับดูแลไว้ในระบบเรียบร้อยแล้วค่ะ สามารถเรียกดูประวัติย้อนหลังหรือบันทึกเหตุการณ์เพิ่มเติมได้ตลอดค่ะ';

  return { riskLevel, warnings, guidance };
}

async function appendCannabisAuditLog(entry: Record<string, unknown>) {
  try {
    const dir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(path.join(dir, 'mimi_cannabis_governance.jsonl'), `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {}
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as CannabisControlPayload;
    const subjectUserId = String(body.subjectUserId || body.userId || '').trim();
    if (!subjectUserId) {
      return NextResponse.json(
        { ok: false, error: 'กรุณาระบุ subjectUserId หรือ userId สำหรับบันทึกการกำกับดูแล' },
        { status: 400 }
      );
    }

    const who = String(body.userName || subjectUserId).trim();
    const mode = String(body.mode || 'monitoring').trim();
    const formType = String(body.formType || 'other').trim();
    const batchOrItemCode = String(body.batchOrItemCode || '').trim() || null;
    const regionContext = String(body.regionOrRuleContext || 'ตามข้อกำหนดและกฎหมายที่เกี่ยวข้อง').trim();
    const assessment = assessCannabisSafety(body);

    const summary = [
      `ผู้ถูกกำกับดูแล/ผู้ใช้: ${who} (${subjectUserId})`,
      `โหมด: ${mode}`,
      `รูปแบบ: ${formType}`,
      batchOrItemCode ? `รหัส/ล็อต: ${batchOrItemCode}` : '',
      body.quantityNote ? `รายละเอียดปริมาณ: ${String(body.quantityNote).trim()}` : '',
      `บริบทกติกา: ${regionContext}`,
      `ระดับความเสี่ยง: ${assessment.riskLevel}`,
      body.note ? `บันทึกเพิ่ม: ${String(body.note).trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const replyText = `มีมี่อัปเดตระบบกำกับดูแลและติดตามของ ${who} แล้วนะคะ (${assessment.guidance}) ข้อควรระวัง: ${assessment.warnings.join(' / ')}`;

    await appendCannabisAuditLog({
      timestamp: new Date().toISOString(),
      userId: subjectUserId,
      userName: who,
      mode,
      formType,
      batchOrItemCode,
      regionContext,
      riskLevel: assessment.riskLevel,
      warnings: assessment.warnings,
      guidance: assessment.guidance,
      summary,
      replyText,
    });

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: subjectUserId,
        relation_role: 'cannabis_governance',
        encrypted_user_message: encryptForVault(`[CannabisControl:${mode}] ${summary}`),
        encrypted_ai_reply: encryptForVault(replyText),
        ai_provider: '🌿 มีมี่ • กำกับดูแลและติดตามกัญชา',
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      userId: subjectUserId,
      mode,
      formType,
      batchOrItemCode,
      riskLevel: assessment.riskLevel,
      warnings: assessment.warnings,
      guidance: assessment.guidance,
      reply: replyText,
      summary,
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const userFilter = (req.nextUrl.searchParams.get('userId') || req.nextUrl.searchParams.get('subjectUserId') || '').trim();
    const filePath = path.join(process.cwd(), 'data', 'glife-ai-training', 'mimi_cannabis_governance.jsonl');
    const items: Array<Record<string, unknown>> = [];

    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const lines = raw.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line) as Record<string, unknown>;
          const recUser = String(parsed.userId || '').trim();
          if (userFilter && recUser !== userFilter) continue;
          items.push(parsed);
        } catch {}
      }
    } catch {}

    return NextResponse.json({
      ok: true,
      userId: userFilter || null,
      count: items.length,
      records: items.slice(-25),
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}