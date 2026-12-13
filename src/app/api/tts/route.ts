import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const text = (req.nextUrl.searchParams.get('text') || '').slice(0, 200).trim();
  const lang = req.nextUrl.searchParams.get('lang') || 'th';
  if (!text) return new NextResponse('No text', { status: 400 });

  try {
    const url = `https://googleapis.com{encodeURIComponent(lang)}&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return new NextResponse('TTS failed', { status: 502 });
    const audioBuf = await res.arrayBuffer();
    return new NextResponse(audioBuf, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch {
    return new NextResponse('TTS error', { status: 500 });
  }
}