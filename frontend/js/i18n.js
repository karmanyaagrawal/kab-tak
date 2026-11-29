// Interface text for the home page, navigation and footer in three languages.
// Forms, results and letters stay in English: offices accept English letters,
// and the deadline rules are checked in English. The guide explains every step
// in Hindi and Kannada.
export const LANGS = [
  { code: "en", name: "English" },
  { code: "hi", name: "हिन्दी" },
  { code: "kn", name: "ಕನ್ನಡ" },
];

const T = {
  en: {
    navCases: "My cases", navImpact: "Impact", navGuide: "Guide", navPrivacy: "Privacy",
    langLabel: "Language",
    heroTitle: "Your application says pending. Until when?",
    heroLede: "Kab Tak? works out the deadline the law sets for your application, tells you whether it has passed, and writes the letter that escalates it. No sign-up.",
    problemTitle: "Facing a problem with an office?",
    problemText: "Read what to do next: how to send your letter with proof, free legal aid (15100), CPGRAMS, and when police or court make sense.",
    problemBtn: "Read the guide",
    pickTitle: "What are you waiting for?",
    pick: {
      scholarship: ["My scholarship hasn't been paid", "No legal deadline, so we use a 60-day check-in"],
      rti_reply: ["I filed an RTI and haven't had an answer", "30 days to reply under the RTI Act"],
      udid: ["My disability certificate or UDID card is stuck", "3 months under the disability rules"],
      rti_first_appeal: ["I filed an RTI first appeal and I'm waiting", "30 days to decide, then 90 days to appeal again"],
    },
    check: "Check",
    howTitle: "How it works",
    how: [["Tell us 3 or 4 dates. ", "When you applied and whether you've had a reply."],
      ["See where you stand. ", "Today against the legal deadline, with the section of the law it comes from."],
      ["Send the next letter. ", "An appeal, reminder or RTI, filled in and ready to print or email."]],
    lookTitle: "Just looking?",
    samples: ["Try a stuck scholarship", "Try an unanswered RTI", "Try a delayed UDID card"],
    englishNote: "",
    footer: "Kab Tak? gives guidance based on the published rules. It is not legal advice: check the deadline against the Act, or ask a legal aid clinic, before relying on it.",
    offline: "You're offline. Deadlines and letters still work; new cases save on this device.",
  },
  hi: {
    navCases: "मेरे केस", navImpact: "असर", navGuide: "गाइड", navPrivacy: "निजता",
    langLabel: "भाषा",
    heroTitle: "आपका आवेदन 'पेंडिंग' है। कब तक?",
    heroLede: "Kab Tak? बताता है कि कानून ने आपके आवेदन के लिए कौन-सी समय-सीमा तय की है, वह बीत चुकी है या नहीं, और आगे भेजने के लिए पत्र तैयार करता है। कोई साइन-अप नहीं।",
    problemTitle: "किसी दफ़्तर से परेशानी है?",
    problemText: "आगे क्या करें, यह पढ़ें: पत्र सबूत के साथ कैसे भेजें, मुफ़्त कानूनी सहायता (15100), CPGRAMS, और पुलिस या अदालत कब सही रास्ता है।",
    problemBtn: "गाइड पढ़ें",
    pickTitle: "आप किसका इंतज़ार कर रहे हैं?",
    pick: {
      scholarship: ["मेरी छात्रवृत्ति नहीं मिली", "कानूनी समय-सीमा नहीं है, इसलिए 60 दिन बाद जाँच"],
      rti_reply: ["मैंने RTI डाली, जवाब नहीं आया", "RTI कानून में जवाब के लिए 30 दिन"],
      udid: ["मेरा दिव्यांगता प्रमाणपत्र / UDID कार्ड अटका है", "दिव्यांगता नियमों में 3 महीने"],
      rti_first_appeal: ["मैंने RTI की पहली अपील की, इंतज़ार कर रहा/रही हूँ", "फ़ैसले के लिए 30 दिन, फिर दूसरी अपील के लिए 90 दिन"],
    },
    check: "जाँचें",
    howTitle: "यह कैसे काम करता है",
    how: [["3 या 4 तारीखें बताइए। ", "आपने कब आवेदन किया और जवाब आया या नहीं।"],
      ["अपनी स्थिति देखिए। ", "आज की तारीख बनाम कानूनी समय-सीमा, कानून की धारा के साथ।"],
      ["अगला पत्र भेजिए। ", "अपील, रिमाइंडर या RTI, भरा हुआ, प्रिंट या ईमेल के लिए तैयार।"]],
    lookTitle: "बस देखना चाहते हैं?",
    samples: ["अटकी छात्रवृत्ति का उदाहरण", "बिना जवाब की RTI का उदाहरण", "देर से आए UDID कार्ड का उदाहरण"],
    englishNote: "फ़ॉर्म और पत्र अंग्रेज़ी में हैं, क्योंकि दफ़्तर अंग्रेज़ी पत्र स्वीकार करते हैं। हर कदम की हिन्दी में जानकारी गाइड में है।",
    footer: "Kab Tak? प्रकाशित नियमों पर आधारित जानकारी देता है। यह कानूनी सलाह नहीं है: भरोसा करने से पहले कानून से समय-सीमा जाँचें या कानूनी सहायता केंद्र से पूछें।",
    offline: "आप ऑफ़लाइन हैं। समय-सीमा और पत्र अब भी काम करते हैं; नए केस इसी फ़ोन पर सेव होंगे।",
  },
  kn: {
    navCases: "ನನ್ನ ಕೇಸ್‌ಗಳು", navImpact: "ಪರಿಣಾಮ", navGuide: "ಮಾರ್ಗದರ್ಶಿ", navPrivacy: "ಗೌಪ್ಯತೆ",
    langLabel: "ಭಾಷೆ",
    heroTitle: "ನಿಮ್ಮ ಅರ್ಜಿ 'ಬಾಕಿ' ಎಂದು ತೋರಿಸುತ್ತಿದೆ. ಎಲ್ಲಿಯವರೆಗೆ?",
    heroLede: "ಕಾನೂನು ನಿಮ್ಮ ಅರ್ಜಿಗೆ ನಿಗದಿಪಡಿಸಿದ ಗಡುವು ಯಾವುದು, ಅದು ಮುಗಿದಿದೆಯೇ ಎಂದು Kab Tak? ತಿಳಿಸುತ್ತದೆ ಮತ್ತು ಮುಂದಿನ ಹಂತದ ಪತ್ರವನ್ನು ಸಿದ್ಧಪಡಿಸುತ್ತದೆ. ಸೈನ್-ಅಪ್ ಬೇಕಿಲ್ಲ.",
    problemTitle: "ಯಾವುದಾದರೂ ಕಚೇರಿಯಿಂದ ತೊಂದರೆಯೇ?",
    problemText: "ಮುಂದೆ ಏನು ಮಾಡಬೇಕು ಎಂದು ಓದಿ: ಪುರಾವೆಯೊಂದಿಗೆ ಪತ್ರ ಕಳುಹಿಸುವುದು, ಉಚಿತ ಕಾನೂನು ನೆರವು (15100), CPGRAMS, ಮತ್ತು ಪೊಲೀಸ್ ಅಥವಾ ನ್ಯಾಯಾಲಯ ಯಾವಾಗ ಸೂಕ್ತ.",
    problemBtn: "ಮಾರ್ಗದರ್ಶಿ ಓದಿ",
    pickTitle: "ನೀವು ಯಾವುದಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದ್ದೀರಿ?",
    pick: {
      scholarship: ["ನನ್ನ ವಿದ್ಯಾರ್ಥಿವೇತನ ಬಂದಿಲ್ಲ", "ಕಾನೂನು ಗಡುವು ಇಲ್ಲ, ಆದ್ದರಿಂದ 60 ದಿನಗಳ ನಂತರ ಪರಿಶೀಲನೆ"],
      rti_reply: ["ನಾನು RTI ಸಲ್ಲಿಸಿದೆ, ಉತ್ತರ ಬಂದಿಲ್ಲ", "RTI ಕಾಯ್ದೆಯಡಿ ಉತ್ತರಕ್ಕೆ 30 ದಿನ"],
      udid: ["ನನ್ನ ಅಂಗವೈಕಲ್ಯ ಪ್ರಮಾಣಪತ್ರ / UDID ಕಾರ್ಡ್ ಬಾಕಿ ಇದೆ", "ಅಂಗವೈಕಲ್ಯ ನಿಯಮಗಳಡಿ 3 ತಿಂಗಳು"],
      rti_first_appeal: ["ನಾನು RTI ಮೊದಲ ಮೇಲ್ಮನವಿ ಸಲ್ಲಿಸಿದ್ದೇನೆ, ಕಾಯುತ್ತಿದ್ದೇನೆ", "ತೀರ್ಮಾನಕ್ಕೆ 30 ದಿನ, ನಂತರ ಎರಡನೇ ಮೇಲ್ಮನವಿಗೆ 90 ದಿನ"],
    },
    check: "ಪರಿಶೀಲಿಸಿ",
    howTitle: "ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
    how: [["3 ಅಥವಾ 4 ದಿನಾಂಕಗಳನ್ನು ತಿಳಿಸಿ. ", "ನೀವು ಯಾವಾಗ ಅರ್ಜಿ ಸಲ್ಲಿಸಿದಿರಿ ಮತ್ತು ಉತ್ತರ ಬಂದಿದೆಯೇ."],
      ["ನಿಮ್ಮ ಸ್ಥಿತಿ ನೋಡಿ. ", "ಇಂದಿನ ದಿನಾಂಕ ಮತ್ತು ಕಾನೂನು ಗಡುವು, ಕಾಯ್ದೆಯ ಸೆಕ್ಷನ್ ಸಹಿತ."],
      ["ಮುಂದಿನ ಪತ್ರ ಕಳುಹಿಸಿ. ", "ಮೇಲ್ಮನವಿ, ನೆನಪಿನ ಪತ್ರ ಅಥವಾ RTI, ತುಂಬಿದ ರೂಪದಲ್ಲಿ, ಮುದ್ರಣ ಅಥವಾ ಇಮೇಲ್‌ಗೆ ಸಿದ್ಧ."]],
    lookTitle: "ಸುಮ್ಮನೆ ನೋಡುತ್ತಿದ್ದೀರಾ?",
    samples: ["ಬಾಕಿ ವಿದ್ಯಾರ್ಥಿವೇತನದ ಉದಾಹರಣೆ", "ಉತ್ತರವಿಲ್ಲದ RTI ಉದಾಹರಣೆ", "ತಡವಾದ UDID ಕಾರ್ಡ್ ಉದಾಹರಣೆ"],
    englishNote: "ಫಾರ್ಮ್‌ಗಳು ಮತ್ತು ಪತ್ರಗಳು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿವೆ, ಏಕೆಂದರೆ ಕಚೇರಿಗಳು ಇಂಗ್ಲಿಷ್ ಪತ್ರಗಳನ್ನು ಸ್ವೀಕರಿಸುತ್ತವೆ. ಪ್ರತಿ ಹಂತದ ವಿವರ ಕನ್ನಡದಲ್ಲಿ ಮಾರ್ಗದರ್ಶಿಯಲ್ಲಿದೆ.",
    footer: "Kab Tak? ಪ್ರಕಟಿತ ನಿಯಮಗಳ ಆಧಾರದ ಮೇಲೆ ಮಾಹಿತಿ ನೀಡುತ್ತದೆ. ಇದು ಕಾನೂನು ಸಲಹೆಯಲ್ಲ: ಅವಲಂಬಿಸುವ ಮೊದಲು ಕಾಯ್ದೆಯಲ್ಲಿ ಗಡುವನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಕಾನೂನು ನೆರವು ಕೇಂದ್ರವನ್ನು ಕೇಳಿ.",
    offline: "ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಗಡುವುಗಳು ಮತ್ತು ಪತ್ರಗಳು ಈಗಲೂ ಕೆಲಸ ಮಾಡುತ್ತವೆ; ಹೊಸ ಕೇಸ್‌ಗಳು ಈ ಫೋನ್‌ನಲ್ಲೇ ಉಳಿಯುತ್ತವೆ.",
  },
};

export function getLang() {
  let l = "en";
  try { l = localStorage.getItem("kt.lang") || "en"; } catch { /* ignore */ }
  return T[l] ? l : "en";
}
export function setLang(l) {
  try { localStorage.setItem("kt.lang", T[l] ? l : "en"); } catch { /* ignore */ }
}
export function t(key) {
  const l = getLang();
  return T[l][key] !== undefined ? T[l][key] : T.en[key];
}

// ---------- Whole-site translation ----------
// Every screen is built in English. When Hindi or Kannada is chosen, this
// translates the visible text after each render, using data/ui-i18n.json.
// Numbers and dates are lifted out first, so "Overdue by 223 days" matches
// the entry "Overdue by {n} days". Letters (.sheet) stay in English, and
// anything the user typed (form values) is never touched.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = {
  hi: ["जन॰", "फ़र॰", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अग॰", "सित॰", "अक्टू॰", "नव॰", "दिस॰"],
  kn: ["ಜನ.", "ಫೆಬ್ರ.", "ಮಾರ್ಚ್", "ಏಪ್ರಿ.", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗ.", "ಸೆಪ್ಟೆಂ.", "ಅಕ್ಟೋ.", "ನವೆಂ.", "ಡಿಸೆಂ."],
};
const DATE_RE = /\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g;
const NUM_RE = /\b\d+(?:\.\d+)?\b/g;
const SKIP = ".sheet, [data-notranslate], .lang-bar, script, style, textarea, input, select option[value='']";
let UI = null;
let observer = null;

function localDate(d, lang) {
  return d.replace(DATE_RE, (_, day, mon, yr) => `${day} ${MONTH_NAMES[lang][MONTHS.indexOf(mon)]} ${yr}`);
}

function translateString(s, lang) {
  const dict = UI && UI[lang];
  if (!dict) return null;
  const lead = s.match(/^\s*/)[0];
  const trail = s.match(/\s*$/)[0];
  const core = s.trim();
  if (!core || !/[A-Za-z]/.test(core)) return null;
  const dates = [];
  const nums = [];
  let tpl = core.replace(DATE_RE, (m) => { dates.push(m); return "{d}"; });
  tpl = tpl.replace(NUM_RE, (m) => { nums.push(m); return "{n}"; });
  let out = dict[tpl];
  if (out === undefined) {
    // "Disability certificate (UDID), District Hospital" → translate the known head only.
    const i = core.indexOf(", ");
    if (i > 0 && dict[core.slice(0, i)] !== undefined) return lead + dict[core.slice(0, i)] + core.slice(i) + trail;
    return null;
  }
  out = out.replace(/\{d\}/g, () => localDate(dates.shift() || "", lang)).replace(/\{n\}/g, () => nums.shift() || "");
  return lead + out + trail;
}

function translateNode(root, lang) {
  if (!root) return;
  if (root.nodeType === 3) {
    const p = root.parentElement;
    if (!p || p.closest(SKIP)) return;
    // Remember the English source, so switching language (or back to English)
    // works on text that isn't re-rendered, like the footer.
    if (root.__ktOut === undefined || root.nodeValue !== root.__ktOut) root.__ktSrc = root.nodeValue;
    const t = lang === "en" ? root.__ktSrc : translateString(root.__ktSrc, lang);
    const next = t === null ? root.__ktSrc : t;
    if (next !== root.nodeValue) root.nodeValue = next;
    root.__ktOut = next;
    return;
  }
  if (root.nodeType !== 1 || root.closest(SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => translateNode(n, lang));
  const els = [root, ...root.querySelectorAll("[placeholder], [aria-label], [title]")];
  for (const el of els) {
    if (el.closest(".sheet, [data-notranslate], .lang-bar")) continue;
    for (const a of ["placeholder", "aria-label", "title"]) {
      const v = el.getAttribute && el.getAttribute(a);
      if (!v) continue;
      el.__ktA = el.__ktA || {};
      const rec = el.__ktA[a] || {};
      if (rec.out === undefined || v !== rec.out) rec.src = v;
      const t = lang === "en" ? rec.src : translateString(rec.src, lang);
      rec.out = t === null ? rec.src : t;
      el.__ktA[a] = rec;
      if (rec.out !== v) el.setAttribute(a, rec.out);
    }
  }
}

function translateTitle(lang) {
  if (lang === "en") return;
  const parts = document.title.split(" – Kab Tak?");
  if (parts.length === 2 && parts[0]) {
    const t = translateString(parts[0], lang);
    if (t) document.title = `${t} – Kab Tak?`;
  }
}

export async function loadUITranslations() {
  if (UI) return UI;
  try { UI = await (await fetch("data/ui-i18n.json")).json(); } catch { UI = {}; }
  return UI;
}

export function translatePage() {
  const lang = getLang();
  if (!UI) return;
  if (observer) observer.disconnect();
  translateNode(document.body, lang);
  translateTitle(lang);
  if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

export function startAutoTranslate() {
  if (observer) return;
  let queued = false;
  observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; translatePage(); });
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  translatePage();
}
