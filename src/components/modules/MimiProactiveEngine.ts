'use client';

export type ProactiveDepartmentId =
  | 'emergency'
  | 'cardio_respiratory'
  | 'neuro_head'
  | 'infectious_ent'
  | 'gi_abdomen'
  | 'msk_caregiver'
  | 'skin_wound'
  | 'vitals_meds_herbs'
  | 'nutrition_lifestyle';

export interface ProactiveFollowUp {
  department: ProactiveDepartmentId;
  headline: string;
  questions: string[];
  careTips: string[];
  urgentHint?: string;
}

function resolvePreferredName(rawName?: string): string {
  const cleaned = String(rawName || '')
    .replace(/^คุณ(?=พี่)/, '')
    .trim();
  if (!cleaned || cleaned === 'คุณ' || /^kong$/i.test(cleaned) || /^คุณพี่ก้อง$/i.test(cleaned)) {
    return 'พี่ก้อง';
  }
  return cleaned;
}

function normalizeThaiQuery(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/ปวดหัว/g, 'ปวดศีรษะ')
    .replace(/เวียนหัว/g, 'เวียนศีรษะ')
    .replace(/หายใจไม่ออก/g, 'หายใจลำบาก')
    .replace(/ตัวลุม/g, 'ตัวร้อน')
    .replace(/ท้องเสีย/g, 'ถ่ายเหลว');
}

function dedupeQuestions(questions: string[], normalizedText: string): string[] {
  const seen = new Set<string>();
  const filtered: string[] = [];

  for (const q of questions) {
    const key = q.trim();
    if (!key || seen.has(key)) continue;

    // หากผู้ใช้บอกระยะเวลาหรือตัวเลขมาแล้ว ให้ลดคำถามซ้ำเรื่องเวลา/อุณหภูมิ/ค่าที่บอกแล้ว
    const mentionsDuration = /(กี่นาที|กี่ชั่วโมง|กี่วัน|มานาน|ตั้งแต่เมื่อไหร่|เมื่อเช้า|เมื่อคืน)/.test(
      normalizedText,
    );
    const mentionsTemp = /(องศา|ปรอท|วัดไข้|ไข้\s*\d)/.test(normalizedText);
    if (mentionsDuration && /เริ่มเป็นตอนไหน|มานานกี่/.test(key)) continue;
    if (mentionsTemp && /วัดอุณหภูมิ/.test(key)) continue;

    seen.add(key);
    filtered.push(key);
  }

  return filtered;
}

export function analyzeProactiveSymptom(text: string, userName: string): ProactiveFollowUp | null {
  const q = normalizeThaiQuery(text);
  if (!q) return null;

  const safeName = resolvePreferredName(userName);

  // 1. ภาวะฉุกเฉินรุนแรง / สัญญาณอันตรายเฉียบพลัน
  if (
    q.includes('หน้าเบี้ยว') ||
    q.includes('ปากเบี้ยว') ||
    q.includes('แขนขาอ่อนแรง') ||
    q.includes('หมดสติ') ||
    q.includes('ชัก') ||
    q.includes('พูดไม่ชัด') ||
    q.includes('แน่นหน้าอก') ||
    q.includes('หายใจลำบาก') ||
    q.includes('หน้ามืด')
  ) {
    return {
      department: 'emergency',
      headline: `มีมี่จับสัญญาณสำคัญได้ทันทีค่ะ ${safeName} — ขอซักอาการเร่งด่วนก่อนนะ`,
      questions: dedupeQuestions(
        [
          'อาการเริ่มเกิดขึ้นทันทีหรือค่อย ๆ เป็นมาคะ และเริ่มตั้งแต่กี่โมงแล้ว?',
          'ตอนนั่งหรือนอนพักนิ่ง ๆ อาการดีขึ้นไหม หรือมีอาการร้าวไปที่กราม แขน หรือหลังไหมคะ?',
          'มีเหงื่อแตกเย็น ใจสั่น เวียนศีรษะ หรือสับสนร่วมด้วยไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'หยุดทำกิจกรรมทันที นั่งหรือนอนในท่าที่หายใจสะดวกที่สุด คลายเสื้อผ้าให้หลวมค่ะ',
        'หากมีอาการรุนแรงหรือเพิ่มขึ้นเรื่อย ๆ ให้รีบกดปุ่ม SOS หรือติดต่อหน่วยแพทย์ฉุกเฉินทันทีค่ะ',
      ],
      urgentHint: 'หากมีอาการฉุกเฉินรุนแรง ควรรีบกดปุ่ม SOS หรือติดต่อหน่วยแพทย์ฉุกเฉินทันทีค่ะ',
    };
  }

  // 2. ระบบประสาท / ปวดศีรษะ / เวียนศีรษะ
  if (q.includes('ปวดศีรษะ') || q.includes('เวียนศีรษะ') || q.includes('เวียน') || q.includes('มึน')) {
    return {
      department: 'neuro_head',
      headline: `มีมี่ช่วยซักอาการปวดศีรษะ/เวียนศีรษะให้ต่อเลยนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'ปวดหรือมึนตรงไหนเป็นหลักคะ (ขมับ หน้าผาก ท้ายทอย หรือมึนทั้งศีรษะ)?',
          'วันนี้ได้ดื่มน้ำ นอนหลับ หรือทานมื้อหลักครบไหมคะ?',
          'มีอาการคลื่นไส้ อาเจียน ตาพร่า หรือโคลงเคลงเวลาลุกยืนหรือหันศีรษะไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'พักในห้องที่อากาศถ่ายเทและแสงไม่จ้าเกินไป ลองจิบน้ำเปล่าช้า ๆ ค่ะ',
      ],
    };
  }

  // 3. ระบบทางเดินหายใจ / ไข้ / หู คอ จมูก
  if (
    q.includes('ไข้') ||
    q.includes('ตัวร้อน') ||
    q.includes('หนาวสั่น') ||
    q.includes('เจ็บคอ') ||
    q.includes('ไอ') ||
    q.includes('คัดจมูก') ||
    q.includes('น้ำมูก')
  ) {
    return {
      department: 'infectious_ent',
      headline: `มีมี่ซักอาการไข้/ระบบทางเดินหายใจต่อให้เลยนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'วัดอุณหภูมิร่างกายได้เท่าไหร่แล้วคะ และมีอาการหนาวสั่นไหม?',
          'เริ่มมีอาการเจ็บคอ คัดจมูก ไอ มีเสมหะ หรือปวดเมื่อยตามตัวมานานกี่วันแล้วคะ?',
        ],
        q,
      ),
      careTips: [
        'เช็ดตัวลดไข้ด้วยน้ำอุ่นหากตัวร้อน และจิบน้ำอุ่นหรือน้ำเปล่าบ่อย ๆ ค่ะ',
      ],
    };
  }

  // 4. ระบบทางเดินอาหาร / ท้อง / คลื่นไส้
  if (
    q.includes('ปวดท้อง') ||
    q.includes('จุกเสียด') ||
    q.includes('ท้องอืด') ||
    q.includes('ถ่ายเหลว') ||
    q.includes('คลื่นไส้') ||
    q.includes('อาเจียน') ||
    q.includes('กรดไหลย้อน')
  ) {
    return {
      department: 'gi_abdomen',
      headline: `มีมี่ช่วยซักอาการทางเดินอาหารให้ต่อเลยนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'ปวดหรือแน่นท้องบริเวณไหนเป็นหลักคะ (ลิ้นปี่ ใต้ชายโครง รอบสะดือ หรือท้องน้อย)?',
          'ก่อนมีอาการได้ทานอาหารรสจัด ของหมักดอง ของมัน หรือทานอาหารไม่ตรงเวลาไหมคะ?',
          'มีอาการถ่ายเหลว ถ่ายเป็นมูกเลือด คลื่นไส้ หรืออาเจียนร่วมด้วยไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'เลือกทานอาหารอ่อน ย่อยง่าย รสไม่จัด และจิบน้ำหรือสารละลายเกลือแร่หากมีการถ่ายเหลวค่ะ',
      ],
    };
  }

  // 5. กล้ามเนื้อ กระดูก ข้อ (รวมปวดคอ ต้นคอ บ่า ไหล่ หลัง เอว เข่า) และผู้ดูแล / ผู้ป่วยติดเตียง
  if (
    q.includes('ปวดคอ') ||
    q.includes('ตึงคอ') ||
    q.includes('ต้นคอ') ||
    q.includes('บ่า') ||
    q.includes('ไหล่') ||
    q.includes('ปวดหลัง') ||
    q.includes('ปวดเอว') ||
    q.includes('ปวดเข่า') ||
    q.includes('ปวดเมื่อย') ||
    q.includes('ติดเตียง') ||
    q.includes('พลิกตัว') ||
    q.includes('แผลกดทับ')
  ) {
    return {
      department: 'msk_caregiver',
      headline: `มีมี่ช่วยซักเรื่องการเคลื่อนไหวและอาการปวดตึงให้ต่อนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'ปวดหรือตึงบริเวณไหนเป็นพิเศษคะ (เช่น ต้นคอ บ่า ไหล่ หลัง เอว หรือเข่า) และอาการเริ่มเป็นตอนไหน?',
          'มีอาการชา แปล๊บ หรือร้าวลงแขน/ขา รวมถึงข้อบวมแดงร้อนไหมคะ?',
          'หากเป็นการดูแลผู้ป่วยติดเตียง ตอนนี้มีการพลิกตัวและตรวจผิวหนังตามจุดกดทับสม่ำเสมอไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'พักการก้มหน้าหรือนั่งจอนาน ๆ ขยับคอและไหล่ช้า ๆ เบา ๆ ประคบอุ่นบริเวณที่ตึง และหลีกเลี่ยงการยกของหนักหรือบิดตัวแรงค่ะ',
      ],
    };
  }

  // 6. ผิวหนัง ผื่น แผล หรือจุดที่ถ่ายรูปส่งให้มีมี่ดู
  if (
    q.includes('ผื่น') ||
    q.includes('คัน') ||
    q.includes('ตุ่ม') ||
    q.includes('แผล') ||
    q.includes('บวมแดง') ||
    q.includes('ถ่ายรูป')
  ) {
    return {
      department: 'skin_wound',
      headline: `มีมี่ช่วยซักเรื่องผิวหนังและจุดที่กังวลให้ต่อนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'ผื่นหรือแผลอยู่ที่ตำแหน่งไหน และเริ่มสังเกตเห็นมานานกี่วันแล้วคะ?',
          'มีอาการคัน แสบ ร้อน บวม หรือมีน้ำเหลือง/หนองซึมไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'หลีกเลี่ยงการเกาหรือแกะบริเวณที่เป็น และสามารถกดเปิดกล้องถ่ายรูปให้มีมี่ช่วยดูประกอบได้นะคะ',
      ],
    };
  }

  // 7. ค่าสัญญาณชีพ ยา และยาสมุนไพร
  if (
    q.includes('ความดัน') ||
    q.includes('ชีพจร') ||
    q.includes('หัวใจเต้น') ||
    q.includes('น้ำตาล') ||
    q.includes('ออกซิเจน') ||
    q.includes('กินยา') ||
    q.includes('ลืมกินยา') ||
    q.includes('สมุนไพร') ||
    q.includes('กัญชา')
  ) {
    return {
      department: 'vitals_meds_herbs',
      headline: `มีมี่ช่วยดูเรื่องค่าสุขภาพ ยา และสมุนไพรให้ต่อนะคะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'วัดค่าความดัน ชีพจร น้ำตาล หรือออกซิเจนได้เท่าไหร่คะ และวัดตอนนั่งพักกี่นาทีแล้ว?',
          'ตอนนี้ทานยาประจำ ยาสมุนไพร หรืออาหารเสริมตัวไหนอยู่บ้าง และมีอาการข้างเคียงไหมคะ?',
        ],
        q,
      ),
      careTips: [
        'ควรจดบันทึกค่าที่วัดได้พร้อมเวลา และอย่าปรับหรือหยุดยาประจำเองโดยไม่ปรึกษาแพทย์/เภสัชกรค่ะ',
      ],
    };
  }

  // 8. การนอน อาหาร โภชนาการ และความเครียด
  if (
    q.includes('เพลีย') ||
    q.includes('เหนื่อย') ||
    q.includes('นอนไม่หลับ') ||
    q.includes('เครียด') ||
    q.includes('กังวล') ||
    q.includes('กินข้าว') ||
    q.includes('เบื่ออาหาร')
  ) {
    return {
      department: 'nutrition_lifestyle',
      headline: `มีมี่ช่วยดูเรื่องการพักผ่อน อาหาร และความรู้สึกให้ต่อนะ ${safeName}`,
      questions: dedupeQuestions(
        [
          'เมื่อคืนนอนหลับได้กี่ชั่วโมง ตื่นกลางดึกบ่อยไหม และวันนี้ทานอาหารครบมื้อไหมคะ?',
          'ความรู้สึกตอนนี้มาจากงาน ร่างกาย หรือเรื่องที่ค้างคาใจอยู่คะ?',
        ],
        q,
      ),
      careTips: [
        'ลองผ่อนคลายกล้ามเนื้อไหล่และกราม หายใจเข้าลึก ๆ ช้า ๆ สัก 3-5 รอบก่อนคุยต่อค่ะ',
      ],
    };
  }

  return null;
}

export function buildNudgeMessage(userName: string, nudgeCount: number): string {
  const safeName = resolvePreferredName(userName);
  const nudges = [
    `สะกิดเบา ๆ นะคะ ${safeName} — ตอนนี้เป็นยังไงบ้าง พักผ่อนหรือดื่มน้ำบ้างหรือยังคะ?`,
    `ทักมาสะกิดถามไถ่นะคะ ${safeName} มีอาการอะไรอยากให้มีมี่ช่วยเช็กหรือคุยระบายไหม?`,
    `มีมี่ยังอยู่ตรงนี้นะคะ ${safeName} อยากให้ช่วยซักอาการ ถ่ายรูปดูจุดที่กังวล หรือคุยเล่นเรื่องไหนต่อดีคะ?`,
  ];
  return nudges[nudgeCount % nudges.length];
}