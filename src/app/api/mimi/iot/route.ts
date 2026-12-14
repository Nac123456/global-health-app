import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type WearableKind =
  | 'headband'
  | 'hat'
  | 'belt'
  | 'shoe'
  | 'sock'
  | 'glove'
  | 'ring'
  | 'band'
  | 'watch'
  | 'other'
  | string;

type WearerAwareIotPayload = {
  userId?: string;
  wearerUserId?: string;
  wearerName?: string;
  reporterUserId?: string;
  deviceId?: string;
  deviceType?: WearableKind;
  deviceName?: string;
  bodyZone?: string;
  heartRate?: number;
  spo2?: number;
  skinTempC?: number;
  steps?: number;
  balanceScore?: number;
  gripPressure?: number;
  postureTiltDeg?: number;
  breathingRate?: number;
  isStationary?: boolean;
  isFallSuspected?: boolean;
  batteryPct?: number;
  recordedAt?: string;
  note?: string;
};

const WEARABLE_THAI_LABEL: Record<string, { title: string; zone: string }> = {
  headband: { title: 'ที่คาดผม IoT', zone: 'ศีรษะ/หน้าผาก' },
  hat: { title: 'หมวก IoT', zone: 'ศีรษะ' },
  belt: { title: 'เข็มขัด IoT', zone: 'ลำตัว/เอว' },
  shoe: { title: 'รองเท้า IoT', zone: 'เท้า/การเดินและทรงตัว' },
  sock: { title: 'ถุงเท้า IoT', zone: 'เท้า/ฝ่าเท้า' },
  glove: { title: 'ถุงมือ IoT', zone: 'มือ/ปลายนิ้ว' },
  ring: { title: 'แหวน IoT', zone: 'นิ้วมือ' },
  band: { title: 'สายรัดข้อมือ IoT', zone: 'ข้อมือ' },
  watch: { title: 'นาฬิกา IoT', zone: 'ข้อมือ' },
};

function resolveWearableMeta(deviceType?: string, deviceName?: string, bodyZone?: string) {
  const key = String(deviceType || 'other').trim().toLowerCase();
  const preset = WEARABLE_THAI_LABEL[key];
  return {
    normalizedType: key || 'other',
    title: String(deviceName || preset?.title || `อุปกรณ์ IoT (${key || 'ทั่วไป'})`).trim(),
    zone: String(bodyZone || preset?.zone || 'ทั่วไป').trim(),
  };
}

function evaluateUniversalIotAlerts(p: WearerAwareIotPayload, title: string, zone: string, wearerLabel: string): string[] {
  const alerts: string[] = [];

  if (p.isFallSuspected) {
    alerts.push(`${title} (${zone}) ที่ ${wearerLabel} สวมใส่ตรวจพบสัญญาณการเอียงหรือหยุดเคลื่อนไหวผิดปกติ ควรเช็กความปลอดภัยและรีบพักหรือขอความช่วยเหลือทันทีนะคะ`);
  }
  if (typeof p.postureTiltDeg === 'number' && !Number.isNaN(p.postureTiltDeg) && Math.abs(p.postureTiltDeg) >= 45) {
    alerts.push(`${title} (${zone}) ของ ${wearerLabel} ตรวจพบมุมเอียงของร่างกาย/ศีรษะค่อนข้างมาก (${p.postureTiltDeg}°) ควรระวังอาการหน้ามืดหรือเสียการทรงตัวค่ะ`);
  }
  if (typeof p.balanceScore === 'number' && !Number.isNaN(p.balanceScore) && p.balanceScore > 0 && p.balanceScore < 55) {
    alerts.push(`${title} (${zone}) ของ ${wearerLabel} ชี้ว่าความมั่นคงในการทรงตัวต่ำลง (${p.balanceScore}/100) ควรเดินช้าๆ จับที่ยึด และเลี่ยงพื้นที่ลื่นนะคะ`);
  }
  if (typeof p.heartRate === 'number' && !Number.isNaN(p.heartRate)) {
    if (p.heartRate >= 120) {
      alerts.push(`ชีพจรของ ${wearerLabel} วัดได้ ${p.heartRate} ครั้ง/นาที ค่อนข้างเร็ว ควรนั่งหรือนอนพักและสังเกตอาการใจสั่นหรือแน่นหน้าอกนะคะ`);
    } else if (p.heartRate > 0 && p.heartRate < 48) {
      alerts.push(`ชีพจรของ ${wearerLabel} วัดได้ ${p.heartRate} ครั้ง/นาที ค่อนข้างช้า หากมีอาการเวียนหัว หน้ามืด หรือจะเป็นลม ให้รีบพักทันทีนะคะ`);
    }
  }
  if (typeof p.spo2 === 'number' && !Number.isNaN(p.spo2) && p.spo2 > 0 && p.spo2 < 94) {
    alerts.push(`ค่าออกซิเจนในเลือดโดยประมาณของ ${wearerLabel} อยู่ที่ ${p.spo2}% ควรพักผ่อน นั่งตัวตรงหายใจลึกๆ และสังเกตอาการหายใจลำบากนะคะ`);
  }
  if (typeof p.breathingRate === 'number' && !Number.isNaN(p.breathingRate) && (p.breathingRate >= 26 || (p.breathingRate > 0 && p.breathingRate < 9))) {
    alerts.push(`จังหวะการหายใจของ ${wearerLabel} จาก ${title} อยู่ที่ ${p.breathingRate} ครั้ง/นาที ผิดไปจากช่วงปกติ ควรนั่งพักและสังเกตอาการค่ะ`);
  }
  if (typeof p.skinTempC === 'number' && !Number.isNaN(p.skinTempC) && p.skinTempC >= 38.0) {
    alerts.push(`อุณหภูมิผิวของ ${wearerLabel} จาก ${title} (${zone}) สูงถึง ${p.skinTempC}°C ควรระวังอากาศร้อนหรือภาวะร่างกายร้อนเกินไปนะคะ`);
  }
  if (typeof p.batteryPct === 'number' && !Number.isNaN(p.batteryPct) && p.batteryPct <= 15) {
    alerts.push(`แบตเตอรี่ของ ${title} เหลือ ${p.batteryPct}% อย่าลืมชาร์จเพื่อไม่ให้ขาดการติดตามต่อเนื่องนะคะ`);
  }

  return alerts;
}

async function logIotTelemetry(record: Record<string, unknown>) {
  try {
    const dataDir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dataDir, { recursive: true });
    const filePath = path.join(dataDir, 'mimi_iot_telemetry.jsonl');
    await fs.appendFile(filePath, `${JSON.stringify(record)}\n`, 'utf8');
  } catch {}
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as WearerAwareIotPayload;
    const reporterUserId = String(body.reporterUserId || '').trim() || null;
    const wearerUserId = String(body.wearerUserId || body.userId || reporterUserId || '').trim();

    if (!wearerUserId) {
      return NextResponse.json(
        { ok: false, error: 'กรุณาระบุ wearerUserId หรือ userId ของผู้สวมใส่อุปกรณ์ IoT' },
        { status: 400 }
      );
    }

    const wearerLabel = String(body.wearerName || wearerUserId).trim();
    const isDifferentFromPhoneOwner = Boolean(reporterUserId && reporterUserId !== wearerUserId);
    const meta = resolveWearableMeta(body.deviceType, body.deviceName, body.bodyZone);
    const deviceId = String(body.deviceId || '').trim() || null;
    const recordedAt = String(body.recordedAt || new Date().toISOString()).trim();

    const parts: string[] = [
      `ผู้สวมใส่จริง: ${wearerLabel} (${wearerUserId})`,
      `ชิ้นงาน: ${meta.title}${deviceId ? ` [${deviceId}]` : ''}`,
      `ตำแหน่ง: ${meta.zone}`,
    ];
    if (isDifferentFromPhoneOwner && reporterUserId) {
      parts.push(`ส่งผ่านเครื่องของ: ${reporterUserId}`);
    }
    if (typeof body.heartRate === 'number') parts.push(`ชีพจร ${body.heartRate} bpm`);
    if (typeof body.spo2 === 'number') parts.push(`SpO2 ${body.spo2}%`);
    if (typeof body.breathingRate === 'number') parts.push(`หายใจ ${body.breathingRate}/นาที`);
    if (typeof body.skinTempC === 'number') parts.push(`อุณหภูมิ ${body.skinTempC}°C`);
    if (typeof body.steps === 'number') parts.push(`ก้าวเดิน ${body.steps} ก้าว`);
    if (typeof body.balanceScore === 'number') parts.push(`ทรงตัว ${body.balanceScore}/100`);
    if (typeof body.gripPressure === 'number') parts.push(`แรงจับ ${body.gripPressure}`);
    if (typeof body.postureTiltDeg === 'number') parts.push(`มุมเอียง ${body.postureTiltDeg}°`);
    if (typeof body.isStationary === 'boolean') parts.push(body.isStationary ? 'อยู่นิ่ง' : 'มีการเคลื่อนไหว');
    if (typeof body.batteryPct === 'number') parts.push(`แบต ${body.batteryPct}%`);
    if (body.note) parts.push(`หมายเหตุ: ${String(body.note).trim()}`);

    const iotSummary = parts.join(' | ');
    const alerts = evaluateUniversalIotAlerts(body, meta.title, meta.zone, wearerLabel);

    const wearerNote = isDifferentFromPhoneOwner && reporterUserId
      ? ` (บันทึกเข้าประวัติของ ${wearerLabel} โดยส่งผ่านมือถือของ ${reporterUserId})`
      : ` (บันทึกเข้าประวัติของ ${wearerLabel})`;

    const mimiMessage =
      alerts.length > 0
        ? `มีมี่รับค่าจาก ${meta.title} (${meta.zone})${wearerNote} แล้วนะคะ (${iotSummary}) — ข้อควรระวัง: ${alerts.join(' / ')}`
        : `มีมี่รับค่าจาก ${meta.title} (${meta.zone})${wearerNote} เรียบร้อยแล้วค่ะ (${iotSummary}) จะให้มีมี่ช่วยดูเรื่องไหนต่อดีคะ`;

    await logIotTelemetry({
      timestamp: new Date().toISOString(),
      recordedAt,
      userId: wearerUserId,
      wearerUserId,
      wearerName: wearerLabel,
      reporterUserId,
      isDifferentFromPhoneOwner,
      deviceId,
      deviceType: meta.normalizedType,
      deviceName: meta.title,
      bodyZone: meta.zone,
      metrics: {
        heartRate: body.heartRate ?? null,
        spo2: body.spo2 ?? null,
        breathingRate: body.breathingRate ?? null,
        skinTempC: body.skinTempC ?? null,
        steps: body.steps ?? null,
        balanceScore: body.balanceScore ?? null,
        gripPressure: body.gripPressure ?? null,
        postureTiltDeg: body.postureTiltDeg ?? null,
        isStationary: body.isStationary ?? null,
        isFallSuspected: body.isFallSuspected ?? null,
        batteryPct: body.batteryPct ?? null,
      },
      alerts,
      iotSummary,
      mimiMessage,
    });

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: wearerUserId,
        relation_role: 'iot_telemetry',
        encrypted_user_message: encryptForVault(`[IoT:${meta.normalizedType}@${meta.zone}|wearer:${wearerUserId}] ${iotSummary}`),
        encrypted_ai_reply: encryptForVault(mimiMessage),
        ai_provider: `📡 มีมี่ • ${meta.title}`,
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      userId: wearerUserId,
      wearerUserId,
      wearerName: wearerLabel,
      reporterUserId,
      isDifferentFromPhoneOwner,
      deviceId,
      deviceType: meta.normalizedType,
      deviceName: meta.title,
      bodyZone: meta.zone,
      recordedAt,
      iotSummary,
      alerts,
      mimiMessage,
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}