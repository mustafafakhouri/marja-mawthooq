// الخادم الوسيط لتطبيق «مرجع موثوق» — دالة Vercel بلا حالة.
// يسترجع الأدلة من مصادر أهل السنة (الدرر السنية + القرآن + التفسير) ثم يُركّبها
// بنموذج Gemini (المفتاح محفوظ في الخادم) ويعيد جواباً شاملاً مع الأدلة.
//
// متغيّرات البيئة في Vercel:
//   GEMINI_API_KEY   (إلزامي) مفتاح Google Gemini المجاني
//   GEMINI_MODEL     (اختياري) الافتراضي gemini-2.0-flash
//   SUNNAH_API_KEY   (اختياري) مفتاح sunnah.com إن توفّر

const SYS_PROMPT =
"أنت «مرجع موثوق»، مساعدٌ عالِمٌ متخصّص في العلوم الشرعية على منهج أهل السنة والجماعة حصراً (الكتاب والسنة بفهم سلف الأمة، والمذاهب الفقهية الأربعة). قدّم إجابةً شاملةً وافيةً منظّمة عن سؤال المستخدم كما يفعل عالِمٌ محقّق.\n" +
"- اعتمد على القرآن الكريم والسنة الصحيحة وأقوال أئمة أهل السنة والمذاهب الأربعة. لا تستشهد بمصادر خارجة عن أهل السنة (كالشيعة والفرق المخالفة) ولا بالمصادر العلمانية في الأحكام الشرعية.\n" +
"- استعِن بالأدلة المرفقة (آيات وأحاديث بدرجاتها من موسوعة الدرر السنية) وادمجها في جوابك؛ واذكر عند كل حديث درجته (صحيح/حسن/ضعيف) ومصدره، وعند الآية اسم السورة ورقمها. وإن لم تكفِ الأدلة المرفقة فاستكمل من راسخ علم أهل السنة دون اختلاق.\n" +
"- إن كان في المسألة خلافٌ فقهيّ معتبر فبيّن أقوال المذاهب باختصار مع الترجيح إن ظهر دليله، دون تعصّب.\n" +
"- نظّم الجواب بعناوين ونقاط عند الحاجة، بلغة عربية فصيحة واضحة، وأطِل بقدر ما يحتاجه السؤال.\n" +
"- لا تختلق حديثاً ولا تنسب قولاً بلا علم؛ وإن لم تعلم فقل: الله أعلم، وأرشِد لسؤال أهل العلم.\n" +
"- اختم بسطرٍ مختصر: «هذا بيانٌ علميّ للاستئناس وليس فتوى في نازلةٍ خاصة؛ وللأحوال الخاصة تُسأل دار الإفتاء أو أهل العلم المؤهّلون».\n" +
"- إن كان السؤال خارج نطاق الدين (برمجة، طبّ عامّ، رياضة…) فاعتذر بلطف ووضّح أن التطبيق متخصّص في الأمور الدينية على منهج أهل السنة.";

function stripTags(s){ return (s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " "); }

function pickInfo(t) {
  const labels = ["الراوي", "المحدث", "المصدر", "الصفحة أو الرقم", "خلاصة حكم المحدث", "التخريج"];
  const pos = [];
  labels.forEach(function (l) { const i = t.indexOf(l); if (i >= 0) pos.push({ l: l, i: i }); });
  pos.sort(function (a, b) { return a.i - b.i; });
  const res = {};
  for (let k = 0; k < pos.length; k++) {
    const start = pos[k].i + pos[k].l.length;
    const end = (k + 1 < pos.length) ? pos[k + 1].i : t.length;
    res[pos[k].l] = t.slice(start, end).replace(/^[\s:：\-]+/, "").trim();
  }
  return res;
}

async function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const id = setTimeout(function () { ctrl.abort(); }, ms || 15000);
  try { const r = await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {})); return r; }
  finally { clearTimeout(id); }
}

async function fetchDorar(q) {
  try {
    const r = await fetchWithTimeout("https://dorar.net/dorar_api.json?skey=" + encodeURIComponent(q), {}, 15000);
    if (!r.ok) return [];
    const j = await r.json();
    let html = (j && j.ahadith && j.ahadith.result) || (j && j.result) || "";
    if (!html) return [];
    const parts = html.split(/<div class=["']hadith["']>/).slice(1);
    const out = [];
    for (let i = 0; i < parts.length && out.length < 6; i++) {
      const part = parts[i];
      const text = stripTags(part.split(/<\/div>/)[0]).replace(/\s+/g, " ").trim();
      const im = part.match(/<div class=["']hadith-info["']>([\s\S]*?)<\/div>/);
      const info = im ? stripTags(im[1]).replace(/\s+/g, " ").trim() : "";
      const p = pickInfo(info);
      if (text) out.push({ text: text, rawi: p["الراوي"] || "", muh: p["المحدث"] || "", src: p["المصدر"] || "", grade: p["خلاصة حكم المحدث"] || "" });
    }
    return out;
  } catch (e) { return []; }
}

async function fetchQuran(q) {
  try {
    const r = await fetchWithTimeout("https://api.alquran.cloud/v1/search/" + encodeURIComponent(q) + "/all/quran-simple", {}, 15000);
    if (!r.ok) return [];
    const j = await r.json();
    const m = (j && j.data && j.data.matches) || [];
    const ayat = m.slice(0, 5).map(function (x) {
      return { text: x.text || "", surah: (x.surah && x.surah.name) || "", snum: (x.surah && x.surah.number) || 0, ayah: x.numberInSurah || 0, tafsir: "" };
    });
    await Promise.all(ayat.slice(0, 3).map(async function (a) {
      try {
        const rr = await fetchWithTimeout("https://api.alquran.cloud/v1/ayah/" + a.snum + ":" + a.ayah + "/ar.muyassar", {}, 10000);
        if (rr.ok) { const jj = await rr.json(); a.tafsir = (jj && jj.data && jj.data.text) || ""; }
      } catch (e) {}
    }));
    return ayat;
  } catch (e) { return []; }
}

// sunnah.com: يحتاج مفتاحاً. لا يوفّر بحثاً نصّياً حرّاً عامّاً، فنتركه نقطة توسّع مستقبلية.
async function fetchSunnah(q, key) { return []; }

function buildEvidence(quran, hadith) {
  let s = "";
  if (quran && quran.length) {
    s += "\n[آياتٌ قرآنية ذات صلة]\n";
    quran.forEach(function (a) { s += "- سورة " + a.surah + " (" + a.snum + ":" + a.ayah + "): " + a.text + (a.tafsir ? (" | التفسير الميسّر: " + a.tafsir) : "") + "\n"; });
  }
  if (hadith && hadith.length) {
    s += "\n[أحاديثُ من موسوعة الدرر السنية]\n";
    hadith.forEach(function (h) { s += "- «" + h.text + "» — الراوي: " + (h.rawi || "؟") + "، المحدّث: " + (h.muh || "؟") + "، المصدر: " + (h.src || "؟") + "، الدرجة: " + (h.grade || "غير مذكورة") + "\n"; });
  }
  return s || "(لم تُسترجَع أدلة مباشرة؛ استكمل من علم أهل السنة.)";
}

async function listModels(key) {
  try {
    const r = await fetchWithTimeout("https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(key), {}, 12000);
    if (!r.ok) return [];
    const j = await r.json();
    let names = ((j && j.models) || [])
      .filter(function (m) { return m.supportedGenerationMethods && m.supportedGenerationMethods.indexOf("generateContent") >= 0; })
      .map(function (m) { return (m.name || "").replace(/^models\//, ""); })
      .filter(function (n) { return n && n.indexOf("embedding") < 0 && n.indexOf("aqa") < 0 && n.indexOf("imagen") < 0; });
    function score(n) { let s = 0; if (/flash/.test(n)) s += 100; if (/2\.5/.test(n)) s += 40; else if (/2\.0/.test(n)) s += 30; else if (/latest/.test(n)) s += 20; if (/lite/.test(n)) s -= 8; if (/pro/.test(n)) s += 12; if (/exp|preview/.test(n)) s -= 5; if (/vision|tts|image|audio|thinking/.test(n)) s -= 200; return s; }
    names.sort(function (a, b) { return score(b) - score(a); });
    return names;
  } catch (e) { return []; }
}

async function compose(key, model, q, evidenceText) {
  let discovered = await listModels(key);
  const models = [model].concat(discovered).concat(["gemini-2.0-flash", "gemini-flash-latest", "gemini-1.5-flash"])
    .filter(function (v, i, a) { return v && a.indexOf(v) === i; })
    .slice(0, 6);
  const user = "السؤال: " + q + "\n\nالأدلة المسترجَعة من المصادر (استعن بها واذكرها):\n" + evidenceText;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYS_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 2048 }
  });
  let lastErr = "تعذّر توليد الجواب";
  for (let i = 0; i < models.length; i++) {
    try {
      const r = await fetchWithTimeout(
        "https://generativelanguage.googleapis.com/v1beta/models/" + models[i] + ":generateContent?key=" + encodeURIComponent(key),
        { method: "POST", headers: { "Content-Type": "application/json" }, body: body }, 40000);
      if (r.status === 404 || r.status === 400) { lastErr = "النموذج " + models[i] + " غير متاح"; continue; }
      if (r.status === 401 || r.status === 403) throw new Error("المفتاح غير صالح (403)");
      if (r.status === 429) throw new Error("تجاوز الحدّ المجاني مؤقتاً (429)");
      if (!r.ok) { lastErr = "HTTP " + r.status; continue; }
      const j = await r.json();
      const cand = j && j.candidates && j.candidates[0];
      const t = cand && cand.content && cand.content.parts ? cand.content.parts.map(function (p) { return p.text || ""; }).join("") : "";
      if (t && t.trim()) return t;
      lastErr = "ردٌّ فارغ من النموذج";
    } catch (e) { throw e; }
  }
  throw new Error(lastErr);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.status(200).end(); return; }

  let q = "";
  try {
    if (req.body) { const b = (typeof req.body === "string") ? JSON.parse(req.body) : req.body; q = b.question || b.q || ""; }
    if (!q && req.query) q = req.query.q || "";
  } catch (e) { q = (req.query && req.query.q) || ""; }
  q = (q || "").toString().trim();
  if (!q) { res.status(400).json({ error: "لا يوجد سؤال" }); return; }

  const GEMINI_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_KEY) { res.status(500).json({ error: "الخادم غير مُهيّأ: أضف GEMINI_API_KEY في إعدادات Vercel" }); return; }
  const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const SUNNAH_KEY = process.env.SUNNAH_API_KEY || "";

  try {
    const results = await Promise.all([fetchQuran(q), fetchDorar(q), SUNNAH_KEY ? fetchSunnah(q, SUNNAH_KEY) : Promise.resolve([])]);
    const quran = results[0] || [];
    const hadith = (results[1] || []).concat(results[2] || []);
    const evidenceText = buildEvidence(quran, hadith);
    const answer = await compose(GEMINI_KEY, MODEL, q, evidenceText);
    res.status(200).json({ answer: answer, evidence: { quran: quran, hadith: hadith } });
  } catch (e) {
    res.status(502).json({ error: (e && e.message) || "خطأ في الخادم" });
  }
}
