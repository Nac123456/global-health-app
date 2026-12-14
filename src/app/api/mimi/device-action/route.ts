import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type SceneMode = 'car_mode' | 'home_mode' | 'rest_mode' | 'general_mode' | string;

type FullDeviceOrchestrationPayload = {
  userId?: string;
  targetUserId?: string;
  userName?: string;
  sceneMode?: SceneMode;
  targetKind?: string;
  deviceId?: string;
  deviceName?: string;
  roomOrZone?: string;
  action?: string;
  value?: string | number | boolean;
  voiceAnnouncement?: string;
  relaxMood?: string;
  isDriving?: boolean;
  homeDevices?: Array<{
    targetKind?: string;
    deviceName?: string;
    roomOrZone?: string;
    action?: string;
    value?: string | number | boolean;
  }>;
  extraHelpers?: {
    crossSignalSummary?: boolean;
    smartNudgeTiming?: boolean;
    trainingCapture?: boolean;
  };
  contextNote?: string;
};

async function appendOrchestrationLog(record: Record<string, unknown>) {
  try {
    const dir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(path.join(dir, 'mimi_device_actions.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
  } catch {}
}

function buildScenePlan(p: FullDeviceOrchestrationPayload, who: string) {
  const mode = String(p.sceneMode || (p.isDriving ? 'car_mode' : 'general_mode')).trim().toLowerCase();
  const relaxMood = String(p.relaxMood || 'เพลงผ่อนคลายเบาๆ / เสียงธรรมชาติ').trim();
  const zone = String(p.roomOrZone || (mode === 'car_mode' ? 'ห้องโดยสารรถยนต์' : 'ภายในบ้าน')).trim();

  if (mode === 'car_mode' || p.isDriving) {
    const voiceText =
      String(p.voiceAnnouncement || '').trim() ||
      `มีมี่เชื่อมเสียงผ่านบลูทูธในรถและเปิด${relaxMood}ให้ ${who} แล้วนะคะ ขับรถปลอดภัย ไม่ต้องก้มมองจอ เดี๋ยวมีมี่ช่วยดูจังหวะพักให้เองค่ะ`;

    return {
      mode: 'car_mode',
      zone,
      nudgePolicy: 'brief_voice_only_while_driving',
      voiceAnnouncement: voiceText,
      commands: [
        {
          targetKind: 'car_bluetooth',
          deviceName: p.deviceName || 'บลูทูธในรถ',
          roomOrZone: zone,
          action: 'enable_mimi_voice_short',
          value: true,
        },
        {
          targetKind: 'car_relax_music',
          deviceName: 'เครื่องเสียงในรถ',
          roomOrZone: zone,
          action: 'play_relax_audio',
          value: relaxMood,
        },
      ],
    };
  }

  if (mode === 'home_mode' || mode === 'rest_mode') {
    const voiceText =
      String(p.voiceAnnouncement || '').trim() ||
      `มีมี่ปรับโหมด${mode === 'rest_mode' ? 'พักผ่อนในบ้าน' : 'ดูแลในบ้าน'}ให้ ${who} เรียบร้อยแล้วค่ะ จัดบรรยากาศให้สบายและคอยเตือนล่วงหน้าให้ตลอดนะคะ`;

    const defaultHomeCmds =
      Array.isArray(p.homeDevices) && p.homeDevices.length > 0
        ? p.homeDevices.map((item) => ({
            targetKind: item.targetKind || 'other_iot',
            deviceName: item.deviceName || 'อุปกรณ์ IoT ในบ้าน',
            roomOrZone: item.roomOrZone || zone,
            action: item.action || 'apply_scene',
            value: item.value ?? 'comfort',
          }))
        : [
            {
              targetKind: 'home_light',
              deviceName: 'ไฟในบ้าน',
              roomOrZone: zone,
              action: mode === 'rest_mode' ? 'dim_warm_light' : 'set_comfort_light',
              value: mode === 'rest_mode' ? 'soft_warm' : 'balanced',
            },
            {
              targetKind: 'home_climate',
              deviceName: 'แอร์/พัดลม/อากาศในบ้าน',
              roomOrZone: zone,
              action: 'set_comfort_climate',
              value: 'relax_air',
            },
          ];

    return {
      mode,
      zone,
      nudgePolicy: mode === 'rest_mode' ? 'gentle_quiet_nudge' : 'active_home_care',
      voiceAnnouncement: voiceText,
      commands: defaultHomeCmds,
    };
  }

  const singleKind = String(p.targetKind || 'other_iot').trim();
  const singleAction = String(p.action || 'trigger_action').trim();
  const singleDevice = String(p.deviceName || 'อุปกรณ์ IoT').trim();
  const voiceText =
    String(p.voiceAnnouncement || '').trim() ||
    `มีมี่สั่งงาน ${singleDevice} (${singleAction}) ให้ ${who} เรียบร้อยแล้วนะคะ`;

  return {
    mode: 'general_mode',
    zone,
    nudgePolicy: 'standard_care_nudge',
    voiceAnnouncement: voiceText,
    commands: [
      {
        targetKind: singleKind,
        deviceName: singleDevice,
        roomOrZone: zone,
        action: singleAction,
        value: p.value ?? true,
      },
    ],
  };
}

export async function GET(req: NextRequest) {
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  return NextResponse.json({
    ok: true,
    route: '/api/mimi/device-action',
    userId: userId || null,
    supportedModes: ['car_mode', 'home_mode', 'rest_mode', 'general_mode'],
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as FullDeviceOrchestrationPayload;
    const effectiveUserId = String(body.targetUserId || body.userId || '').trim() || null;
    const who = String(body.userName || effectiveUserId || 'คุณ').trim();
    const plan = buildScenePlan(body, who);
    const executedAt = new Date().toISOString();

    const resultRecord = {
      timestamp: executedAt,
      userId: effectiveUserId,
      userName: who,
      mode: plan.mode,
      zone: plan.zone,
      nudgePolicy: plan.nudgePolicy,
      voiceAnnouncement: plan.voiceAnnouncement,
      commands: plan.commands,
      extraHelpers: body.extraHelpers || null,
      contextNote: body.contextNote || null,
    };

    if (body.extraHelpers?.trainingCapture !== false) {
      await appendOrchestrationLog(resultRecord);
    }

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: effectiveUserId,
        relation_role: 'device_orchestrator',
        encrypted_user_message: encryptForVault(
          JSON.stringify({
            mode: plan.mode,
            zone: plan.zone,
            commands: plan.commands,
            contextNote: body.contextNote || '',
          })
        ),
        encrypted_ai_reply: encryptForVault(plan.voiceAnnouncement),
        ai_provider: '🎛️ มีมี่สั่งงานอุปกรณ์ IoT',
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      executedAt,
      userId: effectiveUserId,
      plan,
    });
  } catch (e: unknown) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}