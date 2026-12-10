/**
 * Offline English-to-Hindi translator + phonetic Devanagari transliterator
 * tailored for Bihar PM POSHAN / Mid-Day Meal (MDM) and kirana grocery items.
 */

const PHRASE_MAP: Record<string, string> = {
  // Core 12 MDM Items & exact variants
  "mix pulses": "दाल (मिक्स)",
  "mixed pulses": "दाल (मिक्स)",
  "mix dal": "दाल (मिक्स)",
  "mixed dal": "दाल (मिक्स)",
  pulses: "दाल",
  dal: "दाल",
  "toor dal": "अरहर दाल",
  "arhar dal": "अरहर दाल",
  "moong dal": "मूंग दाल",
  "masoor dal": "मसूर दाल",
  "urad dal": "उड़द दाल",
  "chana dal": "चना दाल",
  "lal chana": "लाल चना",
  "red gram": "लाल चना",
  "black chana": "काला चना",
  "kabuli chana": "काबुली चना",
  chana: "चना",
  "soyabean chunks": "सोयाबीन बड़ी",
  "soybean chunks": "सोयाबीन बड़ी",
  "soya chunks": "सोयाबीन बड़ी",
  "soya bari": "सोयाबीन बड़ी",
  "soya badi": "सोयाबीन बड़ी",
  soyabean: "सोयाबीन",
  soybean: "सोयाबीन",
  soya: "सोया",
  potato: "आलू",
  potatoes: "आलू",
  aloo: "आलू",
  onion: "प्याज",
  onions: "प्याज",
  pyaz: "प्याज",
  "green vegetable": "हरी मौसमी सब्जी",
  "green vegetables": "हरी मौसमी सब्जी",
  "seasonal vegetable": "मौसमी सब्जी",
  "seasonal vegetables": "मौसमी सब्जी",
  vegetable: "सब्जी",
  vegetables: "सब्जी",
  sabji: "सब्जी",
  sabzi: "सब्जी",
  "mustard oil": "सरसों तेल",
  "refined oil": "रिफाइंड तेल",
  "soyabean oil": "सोयाबीन तेल",
  "soybean oil": "सोयाबीन तेल",
  "sunflower oil": "सूरजमुखी तेल",
  "cooking oil": "खाना पकाने का तेल",
  "groundnut oil": "मूंगफली तेल",
  "coconut oil": "नारियल तेल",
  oil: "तेल",
  ghee: "घी",
  "desi ghee": "देसी घी",
  "iodized salt": "आयोडीन युक्त नमक",
  "rock salt": "सेंधा नमक",
  "black salt": "काला नमक",
  salt: "नमक",
  namak: "नमक",
  "egg/fruit": "अंडा / मौसमी फल",
  "egg / fruit": "अंडा / मौसमी फल",
  "boiled egg": "उबला अंडा",
  egg: "अंडा",
  eggs: "अंडा",
  "seasonal fruit": "मौसमी फल",
  fruit: "फल",
  fruits: "फल",
  "lpg/log wood": "रसोई गैस / जलावन",
  "lpg / log wood": "रसोई गैस / जलावन",
  "lpg gas": "रसोई गैस",
  "cooking gas": "रसोई गैस",
  lpg: "रसोई गैस",
  gas: "गैस",
  "log wood": "जलावन लकड़ी",
  firewood: "जलावन लकड़ी",
  wood: "लकड़ी",
  fuel: "ईंधन",
  coal: "कोयला",
  spice: "मसाला",
  spices: "मसाला",
  masala: "मसाला",
  "rice (chawal)": "चावल (सरकारी आवंटन)",
  "fortified rice": "फोर्टिफाइड चावल",
  "boiled rice": "उसना चावल",
  "usna rice": "उसना चावल",
  "arwa rice": "अरवा चावल",
  rice: "चावल",
  chawal: "चावल",

  // Grains, flours, snacks & dairy
  wheat: "गेहूँ",
  "wheat flour": "गेहूँ का आटा",
  flour: "आटा",
  atta: "आटा",
  maida: "मैदा",
  besan: "बेसन",
  suji: "सूजी",
  semolina: "सूजी",
  rava: "रवा",
  dalia: "दलिया",
  porridge: "दलिया",
  poha: "पोहा (चूरा)",
  chura: "चूरा",
  murmura: "मुरमुरा",
  sattu: "सत्तू",
  "chana sattu": "चना सत्तू",
  maize: "मक्का",
  corn: "मक्का",
  ragi: "रागी (मडुआ)",
  bajra: "बाजरा",
  jowar: "ज्वार",
  oats: "ओट्स",
  bread: "ब्रेड",
  biscuit: "बिस्कुट",
  biscuits: "बिस्कुट",
  vermicelli: "सेवई",
  sewai: "सेवई",
  papad: "पापड़",
  milk: "दूध",
  "milk powder": "दूध पाउडर",
  curd: "दही",
  dahi: "दही",
  buttermilk: "छाछ",
  paneer: "पनीर",
  butter: "मक्खन",

  // Sweets, dry fruits & condiments
  sugar: "चीनी",
  chini: "चीनी",
  jaggery: "गुड़",
  gur: "गुड़",
  honey: "शहद",
  groundnut: "मूंगफली",
  groundnuts: "मूंगफली",
  peanut: "मूंगफली",
  peanuts: "मूंगफली",
  moongfali: "मूंगफली",
  cashew: "काजू",
  almond: "बादाम",
  almonds: "बादाम",
  raisins: "किशमिश",
  raisin: "किशमिश",
  kishmish: "किशमिश",
  makhana: "मखाना",
  chikki: "चिक्की",
  laddu: "लड्डू",
  halwa: "हलवा",
  kheer: "खीर",
  khichdi: "खिचड़ी",
  tadka: "तड़का",
  roti: "रोटी",
  paratha: "पराठा",
  bathua: "बथुआ",
  noodles: "नूडल्स",
  pasta: "पास्ता",
  sauce: "सॉस",
  ketchup: "केचप",
  jam: "जैम",
  juice: "जूस",
  pickle: "अचार",
  achar: "अचार",
  vinegar: "सिरका",
  tea: "चाय",
  "tea leaves": "चाय पत्ती",
  coffee: "कॉफी",
  water: "पानी",
  "drinking water": "पेयजल",

  // Individual spices & aromatics
  turmeric: "हल्दी",
  "turmeric powder": "हल्दी पाउडर",
  haldi: "हल्दी",
  "red chilli": "लाल मिर्च",
  "red chilli powder": "लाल मिर्च पाउडर",
  "green chilli": "हरी मिर्च",
  chilli: "मिर्च",
  chili: "मिर्च",
  mirch: "मिर्च",
  coriander: "धनिया",
  "coriander powder": "धनिया पाउडर",
  dhania: "धनिया",
  cumin: "जीरा",
  "cumin seeds": "जीरा",
  jeera: "जीरा",
  "garam masala": "गरम मसाला",
  "black pepper": "काली मिर्च",
  pepper: "मिर्च",
  mustard: "सरसों / राई",
  "mustard seeds": "सरसों दाना",
  fenugreek: "मेथी",
  methi: "मेथी",
  cardamom: "इलायची",
  clove: "लौंग",
  cinnamon: "दालचीनी",
  asafoetida: "हींग",
  hing: "हींग",
  bayleaf: "तेजपत्ता",
  "bay leaf": "तेजपत्ता",
  garlic: "लहसुन",
  lehsun: "लहसुन",
  ginger: "अदरक",
  adrak: "अदरक",
  tamarind: "इमली",
  imli: "इमली",

  // Specific vegetables & fruits
  tomato: "टमाटर",
  tomatoes: "टमाटर",
  cauliflower: "फूलगोभी",
  cabbage: "पत्तागोभी",
  brinjal: "बैंगन",
  eggplant: "बैंगन",
  okra: "भिंडी",
  ladyfinger: "भिंडी",
  bhindi: "भिंडी",
  peas: "मटर",
  "green peas": "हरी मटर",
  carrot: "गाजर",
  carrots: "गाजर",
  radish: "मूली",
  spinach: "पालक",
  palak: "पालक",
  "bottle gourd": "लौकी",
  lauki: "लौकी",
  pumpkin: "कद्दू",
  kaddu: "कद्दू",
  "bitter gourd": "करेला",
  karela: "करेला",
  "ridge gourd": "तोरई",
  beans: "बीन्स / फली",
  "green beans": "हरी फली",
  lemon: "नींबू",
  cucumber: "खीरा",
  jackfruit: "कटहल",
  banana: "केला",
  bananas: "केला",
  apple: "सेब",
  apples: "सेब",
  guava: "अमरूद",
  orange: "संतरा",
  mango: "आम",
  papaya: "पपीता",
  watermelon: "तरबूज",
  pomegranate: "अनार",
  grapes: "अंगूर",

  // Hygiene / kitchen non-food items
  soap: "साबुन",
  detergent: "डिटर्जेंट / सर्फ",
  "washing powder": "कपड़ा धोने का पाउडर",
  "dishwash": "बर्तन साफ करने का साबुन",
  soda: "सोडा",
  "baking soda": "मीठा सोडा",
};

const WORD_MAP: Record<string, string> = {
  ...PHRASE_MAP,
  mix: "मिक्स",
  mixed: "मिश्रित",
  green: "हरा",
  red: "लाल",
  yellow: "पीला",
  black: "काला",
  white: "सफेद",
  powder: "पाउडर",
  whole: "साबुत",
  fresh: "ताजा",
  dry: "सूखा",
  raw: "कच्चा",
  boiled: "उबला",
  fortified: "फोर्टिफाइड",
  refined: "रिफाइंड",
  seasonal: "मौसमी",
  packet: "पैकेट",
  pack: "पैकेट",
  tin: "टिन",
  bottle: "बोतल",
  bag: "बोरा",
  cylinder: "सिलेंडर",
  small: "छोटा",
  big: "बड़ा",
  seed: "बीज",
  seeds: "दाना",
  leaf: "पत्ता",
  leaves: "पत्ती",
  govt: "सरकारी",
  government: "सरकारी",
  supplied: "आवंटित",
  free: "निःशुल्क",
  and: "और",
};

const CONSONANTS: [string, string][] = [
  ["ksh", "क्ष"],
  ["chh", "छ"],
  ["gy", "ज्ञ"],
  ["kh", "ख"],
  ["gh", "घ"],
  ["ch", "च"],
  ["jh", "झ"],
  ["th", "थ"],
  ["dh", "ध"],
  ["ph", "फ"],
  ["bh", "भ"],
  ["sh", "श"],
  ["tr", "त्र"],
  ["ng", "ंग"],
  ["k", "क"],
  ["q", "क"],
  ["c", "क"],
  ["g", "ग"],
  ["j", "ज"],
  ["z", "ज़"],
  ["t", "ट"],
  ["d", "ड"],
  ["n", "न"],
  ["p", "प"],
  ["f", "फ"],
  ["b", "ब"],
  ["m", "म"],
  ["y", "य"],
  ["r", "र"],
  ["l", "ल"],
  ["v", "व"],
  ["w", "व"],
  ["s", "स"],
  ["h", "ह"],
  ["x", "क्स"],
];

const VOWELS: [string, string, string][] = [
  // [latin, standalone, matra]
  ["aa", "आ", "ा"],
  ["ee", "ई", "ी"],
  ["oo", "ऊ", "ू"],
  ["ai", "ऐ", "ै"],
  ["au", "औ", "ौ"],
  ["ou", "औ", "ौ"],
  ["ri", "ऋ", "ृ"],
  ["a", "अ", ""],
  ["i", "इ", "ि"],
  ["u", "उ", "ु"],
  ["e", "ए", "े"],
  ["o", "ओ", "ो"],
];

/**
 * Fallback phonetic Roman-to-Devanagari transliterator for custom/regional words
 * not found in the grocery dictionary (e.g., "Makhana" -> "मखाना").
 */
export function transliterateWordToHindi(rawWord: string): string {
  const word = rawWord.toLowerCase().trim();
  if (!word) return "";
  if (/[\u0900-\u097F]/.test(word)) return rawWord;
  if (!/^[a-z]+$/.test(word)) return rawWord;

  let out = "";
  let i = 0;
  let lastWasConsonant = false;

  while (i < word.length) {
    // Check vowel digraphs and single vowels
    let matchedVowel: [string, string, string] | null = null;
    for (const v of VOWELS) {
      if (word.startsWith(v[0], i)) {
        matchedVowel = v;
        break;
      }
    }

    if (matchedVowel) {
      const [latin, standalone, matra] = matchedVowel;
      if (lastWasConsonant) {
        // Word-final "-a" in Indian item names typically sounds like "आ" matra ("ा")
        if (latin === "a" && i === word.length - 1 && word.length > 2) {
          out += "ा";
        } else {
          out += matra;
        }
      } else {
        out += standalone;
      }
      lastWasConsonant = false;
      i += latin.length;
      continue;
    }

    // Check consonant digraphs and single consonants
    let matchedConsonant: [string, string] | null = null;
    for (const c of CONSONANTS) {
      if (word.startsWith(c[0], i)) {
        matchedConsonant = c;
        break;
      }
    }

    if (matchedConsonant) {
      const [latin, dev] = matchedConsonant;
      if (lastWasConsonant) {
        if (word[i - 1] === "n" && latin !== "n" && latin !== "ng") {
          out = out.slice(0, -1) + "ं" + dev;
        } else if (word[i - 1] === latin && latin.length === 1) {
          // Geminate / double consonant: e.g. "tt" -> "ट्ट", "ll" -> "ल्ल"
          out += "्" + dev;
        } else {
          out += dev;
        }
      } else {
        out += dev;
      }
      lastWasConsonant = true;
      i += latin.length;
      continue;
    }

    out += word[i];
    lastWasConsonant = false;
    i += 1;
  }

  return out;
}

function translateSegment(segment: string): string {
  const cleaned = segment
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!cleaned) return "";

  if (PHRASE_MAP[cleaned]) {
    return PHRASE_MAP[cleaned];
  }

  // Try matching longest known phrases left-to-right across words
  const words = cleaned.split(" ");
  const resultParts: string[] = [];
  let idx = 0;

  while (idx < words.length) {
    let matched = false;
    for (let len = Math.min(3, words.length - idx); len >= 2; len--) {
      const slice = words.slice(idx, idx + len).join(" ");
      if (PHRASE_MAP[slice]) {
        resultParts.push(PHRASE_MAP[slice]);
        idx += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const w = words[idx];
    if (WORD_MAP[w]) {
      resultParts.push(WORD_MAP[w]);
    } else if (/^\d+$/.test(w)) {
      resultParts.push(w);
    } else {
      resultParts.push(transliterateWordToHindi(w));
    }
    idx += 1;
  }

  return resultParts.join(" ").trim();
}

/**
 * Translates an English/Hinglish MDM item name into Hindi (Devanagari).
 * Preserves "/" splits and parenthetical notes like "RICE (CHAWAL)" or "EGG / FRUIT".
 */
export function suggestHindiItemName(englishName: string): string {
  const trimmed = englishName.trim();
  if (!trimmed) return "";

  // Already contains Devanagari script — return as-is
  if (/[\u0900-\u097F]/.test(trimmed)) {
    return trimmed;
  }

  const exact = PHRASE_MAP[trimmed.toLowerCase().replace(/\s+/g, " ")];
  if (exact) return exact;

  // Handle parenthetical qualifiers: "MUSTARD OIL (TIN)" -> "सरसों तेल (टिन)"
  const parenMatch = /^([^(]+?)\s*\(([^)]+)\)\s*$/.exec(trimmed);
  if (parenMatch) {
    const mainHi = suggestHindiItemName(parenMatch[1]);
    const innerHi = suggestHindiItemName(parenMatch[2]);
    if (mainHi && innerHi) {
      return mainHi === innerHi ? mainHi : `${mainHi} (${innerHi})`;
    }
  }

  // Handle "/" separated items: "APPLE / BANANA" -> "सेब / केला"
  if (trimmed.includes("/")) {
    const parts = trimmed
      .split("/")
      .map((p) => translateSegment(p))
      .filter(Boolean);
    return parts.join(" / ");
  }

  return translateSegment(trimmed);
}
