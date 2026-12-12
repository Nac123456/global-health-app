import { supabaseAdmin } from './supabase';

export async function recordAudit(params: {
  actorRef?: string;
  eventName: string;
  tableName: string;
  recordId?: string;
  payload?: Record<string, unknown>;
  lat?: number;
  lng?: number;
}) {
  const pointWKT = params.lat && params.lng ? `POINT(${params.lng} ${params.lat})` : null;
  await supabaseAdmin.from('glife_audit_trail').insert({
    actor_ref: params.actorRef || 'GUEST_USER',
    event_name: params.eventName,
    table_name: params.tableName,
    record_id: params.recordId || null,
    payload: params.payload || {},
    location: pointWKT,
  });
}
