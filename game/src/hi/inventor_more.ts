// More Hindi for the Inventor Lab: names of molecules, bottles, circuit parts and organs, and the
// cards that show them. The names are also used inside longer lines (translate.ts looks them up).
export const HI_NAMES: Record<string, string> = {
 // molecules
 "Water": "पानी", "Oxygen gas": "ऑक्सीजन गैस", "Carbon dioxide": "कार्बन डाइऑक्साइड", "Methane": "मीथेन", "Ammonia": "अमोनिया",
 "Nitrogen gas": "नाइट्रोजन गैस", "Ethene (ethylene)": "एथीन (एथिलीन)", "Acetic acid": "एसिटिक अम्ल", "Ethanol": "एथेनॉल",
 "Dimethyl ether": "डाइमेथिल ईथर", "Urea": "यूरिया", "Hydrogen chloride": "हाइड्रोजन क्लोराइड", "Hydrogen sulfide": "हाइड्रोजन सल्फ़ाइड",
 "Butane": "ब्यूटेन", "Isobutane": "आइसोब्यूटेन", "Benzene": "बेंज़ीन", "Glycine": "ग्लाइसीन", "Lactic acid": "लैक्टिक अम्ल",
 "Citric acid": "सिट्रिक अम्ल", "Glucose (open chain)": "ग्लूकोज़ (खुली शृंखला)", "Hydrogen gas": "हाइड्रोजन गैस",
 "Hydrogen peroxide": "हाइड्रोजन पेरॉक्साइड", "Ethane": "एथेन", "Ethyne (acetylene)": "एथाइन (एसिटिलीन)", "Propane": "प्रोपेन",
 "Formic acid": "फ़ॉर्मिक अम्ल", "Methanol": "मेथेनॉल", "Formaldehyde": "फ़ॉर्मेल्डिहाइड", "Hydrazine": "हाइड्राज़ीन", "Alanine": "ऐलानीन",
 "Acetone": "एसीटोन", "Glycerol": "ग्लिसरॉल", "Carbonic acid": "कार्बोनिक अम्ल", "Chlorine gas": "क्लोरीन गैस",
 "Hypochlorous acid": "हाइपोक्लोरस अम्ल", "Ethanethiol": "एथेनथायॉल",
 // bottles
 "Vinegar": "सिरका", "Lemon juice": "नींबू का रस", "Hydrochloric acid": "हाइड्रोक्लोरिक अम्ल", "Sodium hydroxide": "सोडियम हाइड्रॉक्साइड",
 "Soap solution": "साबुन का घोल", "Limewater": "चूने का पानी", "Copper sulfate solution": "कॉपर सल्फ़ेट का घोल", "Rice water": "चावल का पानी",
 "Universal indicator": "सार्वत्रिक सूचक", "Turmeric (haldi)": "हल्दी", "Iodine solution": "आयोडीन का घोल", "Baking soda": "बेकिंग सोडा",
 "Yeast": "ख़मीर", "Iron nail": "लोहे की कील", "Zinc granules": "जस्ते के दाने", "Magnesium ribbon": "मैग्नीशियम का फ़ीता",
 "Quicklime": "बिना बुझा चूना", "Copper sulfate crystals": "कॉपर सल्फ़ेट के क्रिस्टल",
 // circuit parts
 "Cell": "सेल", "Bulb": "बल्ब", "Wire": "तार", "Switch": "स्विच", "Resistor": "प्रतिरोधक", "Paper clip": "पेपर क्लिप", "Coin": "सिक्का",
 "Eraser": "रबड़", "Ice-cream stick": "आइसक्रीम की तीली",
 // the body
 "Vena cava": "महाशिरा", "Right atrium": "दायाँ अलिंद", "Right ventricle": "दायाँ निलय", "Pulmonary artery": "फुफ्फुस धमनी", "Lungs": "फेफड़े",
 "Pulmonary vein": "फुफ्फुस शिरा", "Left atrium": "बायाँ अलिंद", "Left ventricle": "बायाँ निलय", "Aorta": "महाधमनी", "Brain": "दिमाग़",
 "Arm muscles": "बाँह की मांसपेशियाँ", "Leg muscles": "पैर की मांसपेशियाँ", "Kidneys": "गुर्दे", "Small intestine": "छोटी आँत", "Liver": "यकृत",
 "Mouth": "मुँह", "Oesophagus": "ग्रासनली", "Windpipe": "साँस की नली", "Stomach": "पेट", "Large intestine": "बड़ी आँत", "Rectum": "मलाशय",
 // pea plants
 "Pure-breeding tall": "शुद्ध लंबा", "Pure-breeding short": "शुद्ध बौना", "Tall child from experiment 1": "प्रयोग 1 का लंबा बच्चा",
 "Tall hybrid": "लंबा संकर", "Mystery tall plant": "रहस्य वाला लंबा पौधा", "Pure-breeding purple": "शुद्ध बैंगनी",
 "Pure-breeding white": "शुद्ध सफ़ेद", "Tall purple hybrid": "लंबा बैंगनी संकर",
 "Tall, purple": "लंबा, बैंगनी", "Tall, white": "लंबा, सफ़ेद", "Short, purple": "बौना, बैंगनी", "Short, white": "बौना, सफ़ेद",
};

/** Labels, card headings and lines, matched against whole text nodes. */
export const HI_MORE: Record<string, string> = {
 // molecule cards
 "New molecule": "नया अणु", "Bonus molecule": "बोनस अणु", "Shape": "आकार", "Bond check": "बंधों की जाँच", "Add to journal": "डायरी में जोड़ो",
 "Molecule journal": "अणु डायरी", "Back to the bench": "मेज़ पर वापस", "Bond broken.": "बंध टूट गया।",
 "One down. Now build the other way.": "एक बन गया। अब दूसरे तरीक़े से बनाओ।",
 "Linear": "सीधा", "Linear, 180°": "सीधा, 180°", "Tetrahedral, 109.5°": "चतुष्फलकीय, 109.5°", "Pyramid, about 107°": "पिरामिड, लगभग 107°",
 "Bent, about 92°": "मुड़ा हुआ, लगभग 92°", "Bent": "मुड़ा हुआ", "Flat hexagon, 120°": "चपटा षट्भुज, 120°", "Flat": "चपटा", "Flat, 120°": "चपटा, 120°",
 "Flat, about 120°": "चपटा, लगभग 120°",
 "You have found every molecule here.": "तुमने यहाँ के सारे अणु ढूँढ लिए।",
 "Shapes follow VSEPR rules: electron pairs push each other as far apart as they can. Some famous substances can’t be built here. Table salt (NaCl) is held together by ionic bonds, not shared electrons. Ozone (O₃) and carbon monoxide (CO) need electric charges inside the molecule.":
  "आकार VSEPR नियमों से बनते हैं: इलेक्ट्रॉनों के जोड़े एक-दूसरे को जितना हो सके उतना दूर धकेलते हैं। कुछ मशहूर पदार्थ यहाँ नहीं बन सकते। खाने का नमक (NaCl) साझे इलेक्ट्रॉनों से नहीं, आयनिक बंधों से जुड़ा होता है। ओज़ोन (O₃) और कार्बन मोनोऑक्साइड (CO) के अणु के अंदर विद्युत आवेश चाहिए।",
 // reaction cards
 "New reaction": "नई अभिक्रिया", "Bonus reaction": "बोनस अभिक्रिया", "Type": "प्रकार", "What you saw": "तुमने क्या देखा", "Reaction journal": "अभिक्रिया डायरी",
 "Every Reaction Lab mission is done!": "अभिक्रिया लैब के सारे मिशन पूरे!", "You have found every reaction here.": "तुमने यहाँ की सारी अभिक्रियाएँ ढूँढ लीं।",
 "Not tested": "जाँचा नहीं", "In the beaker:": "बीकर में:", "The beaker is empty.": "बीकर ख़ाली है।", "Tap a bottle below to add it.": "डालने के लिए नीचे कोई बोतल छुओ।",
 "Gas coming off": "गैस निकल रही है",
 "This lab simplifies amounts and timings. Real experiments with acids, quicklime, burning magnesium and flames need a grown-up and safety goggles.":
  "यह लैब मात्रा और समय को सरल बनाकर दिखाती है। अम्ल, बिना बुझे चूने, जलते मैग्नीशियम और लौ वाले असली प्रयोगों में किसी बड़े का साथ और सुरक्षा चश्मा ज़रूरी है।",
 "citric acid": "सिट्रिक अम्ल", "HCl, dilute": "HCl, पतला", "NaOH, dilute": "NaOH, पतला", "soap + water": "साबुन + पानी", "starch": "स्टार्च", "drops": "बूँदें",
 "catalase inside": "अंदर कैटालेज़",
 "Acid meets carbonate": "अम्ल और कार्बोनेट का मेल", "The limewater test": "चूने के पानी की जाँच", "The pH scale": "pH पैमाना", "Haldi as an indicator": "हल्दी एक सूचक",
 "Neutralisation": "उदासीनीकरण", "Metal meets acid": "धातु और अम्ल का मेल", "The pop test": "पॉप की जाँच", "Iron pushes out copper": "लोहा ताँबे को हटाता है",
 "The glowing splint test": "सुलगती तीली की जाँच", "Quicklime meets water": "बिना बुझा चूना और पानी", "Burning magnesium": "जलता मैग्नीशियम",
 "The starch test": "स्टार्च की जाँच", "Crystals lose their water": "क्रिस्टल अपना पानी खोते हैं", "Water comes back": "पानी लौट आया",
 "Zinc pushes out copper": "जस्ता ताँबे को हटाता है", "Why cakes rise": "केक क्यों फूलते हैं",
 "Precipitation": "अवक्षेपण", "Indicator": "सूचक", "Displacement": "विस्थापन", "Combustion": "दहन", "Combination": "संयोजन", "Decomposition": "अपघटन", "Food test": "भोजन की जाँच",
 "Combination, gives out heat (exothermic)": "संयोजन, ऊष्मा निकलती है (ऊष्माक्षेपी)",
 "Acid + carbonate → salt + water + carbon dioxide": "अम्ल + कार्बोनेट → लवण + पानी + कार्बन डाइऑक्साइड",
 "Acid + base → salt + water": "अम्ल + क्षार → लवण + पानी", "acid + base → salt + water": "अम्ल + क्षार → लवण + पानी",
 "pH 0–6 acid · pH 7 neutral · pH 8–14 base": "pH 0–6 अम्ल · pH 7 उदासीन · pH 8–14 क्षार",
 "Turmeric: yellow in acids and water, red-brown in bases": "हल्दी: अम्ल और पानी में पीली, क्षार में लाल-भूरी",
 "Yellow turned red-brown": "पीला रंग लाल-भूरा हो गया", "Wood + O₂ → CO₂ + H₂O + heat": "लकड़ी + O₂ → CO₂ + H₂O + ऊष्मा",
 "CaO + H₂O → Ca(OH)₂ + heat": "CaO + H₂O → Ca(OH)₂ + ऊष्मा", "Iodine + starch → blue-black": "आयोडीन + स्टार्च → नीला-काला",
 "CuSO₄ + 5H₂O → CuSO₄·5H₂O + heat": "CuSO₄ + 5H₂O → CuSO₄·5H₂O + ऊष्मा",
 // gene cards
 "Tall": "लंबा", "Short": "बौना", "Punnett square": "पनेट वर्ग", "Punnett square for height": "ऊँचाई का पनेट वर्ग", "Punnett square for flower colour": "फूल के रंग का पनेट वर्ग",
 "Every child got one T and one t, so every child is Tt. T is": "हर बच्चे को एक T और एक t मिला, इसलिए हर बच्चा Tt है। T", "dominant": "प्रभावी है",
 ": one copy is enough to make a plant tall. The short version, t, is": ": पौधे को लंबा बनाने के लिए इसकी एक ही प्रति काफ़ी है। बौना करने वाला रूप t", "recessive": "अप्रभावी है",
 ". It is hidden, not gone.": "। वह छिपा है, ग़ायब नहीं।",
 "A plant is only short if it gets t from": "पौधा तभी बौना होता है जब उसे", "both": "दोनों",
 "parents. That happens in 1 of the 4 boxes, so about 1 seed in 4 grows short.": "माता-पिता से t मिले। ऐसा 4 में से 1 ख़ाने में होता है, इसलिए लगभग हर 4 में से 1 बीज बौना उगता है।",
 "Chance and ratios": "संयोग और अनुपात", "Expected": "उम्मीद", "Expected out of 16": "16 में से उम्मीद",
 "Each seed is like tossing two coins, so small numbers rarely come out exactly 3 : 1. Mendel grew 1,064 plants from this cross: 787 tall and 277 short, a ratio of 2.84 : 1.":
  "हर बीज दो सिक्के उछालने जैसा है, इसलिए कम संख्या में ठीक 3 : 1 कम ही आता है। मेंडल ने इस संकरण से 1,064 पौधे उगाए: 787 लंबे और 277 बौने, यानी 2.84 : 1 का अनुपात।",
 "Test cross": "परीक्षण संकरण", "test cross": "परीक्षण संकरण",
 "A short plant can only pass on t. If the mystery plant hides a t, about half the children grow short. If every child is tall, it is almost certainly TT. This is called a":
  "बौना पौधा सिर्फ़ t दे सकता है। अगर रहस्य वाले पौधे में t छिपा है, तो लगभग आधे बच्चे बौने होंगे। अगर हर बच्चा लंबा है, तो वह लगभग पक्का TT है। इसे",
 ", and plant breeders still use it.": "कहते हैं, और पौधों की नई क़िस्में बनाने वाले आज भी इसे काम में लेते हैं।",
 "Purple beats white": "बैंगनी सफ़ेद पर भारी",
 "Purple (P) is dominant over white (p), just as tall beats short. Mendel studied seven pea traits like this, including seed shape, seed colour and pod colour.":
  "बैंगनी (P) सफ़ेद (p) पर प्रभावी है, जैसे लंबा बौने पर। मेंडल ने मटर के ऐसे सात लक्षण जाँचे, जिनमें बीज का आकार, बीज का रंग और फली का रंग भी थे।",
 "Height and flower colour are passed on separately. A short white plant needs t and p from both parents: only 1 box in 16.":
  "ऊँचाई और फूल का रंग अलग-अलग आगे जाते हैं। सफ़ेद फूल वाले बौने पौधे को दोनों माता-पिता से t और p चाहिए: 16 में से सिर्फ़ 1 ख़ाना।",
 "Mendel’s famous ratio comes straight from the 4 × 4 Punnett square. With real seeds, chance makes the numbers wobble around it.":
  "मेंडल का मशहूर अनुपात सीधे 4 × 4 के पनेट वर्ग से आता है। असली बीजों में संयोग से संख्याएँ इसके आस-पास रहती हैं।",
 "Keep growing": "और उगाओ",
 // launch, light, graphs
 "Earth": "धरती", "Moon": "चाँद", "Mars": "मंगल", "slope m = up ÷ across": "ढाल m = ऊपर ÷ आड़े", "Solved ✓": "हल ✓",
 // circuits
 "tap to flip": "छूकर पलटो", "copper": "ताँबा", "steel": "इस्पात", "rubber": "रबर", "wood": "लकड़ी", "Take out": "निकालो", "remove a part": "एक पुर्ज़ा हटाओ",
 "Nothing left on the tray": "ट्रे ख़ाली है", "Short circuit!": "शॉर्ट सर्किट!", "A huge current is flowing and the cell is heating up.": "बहुत ज़्यादा धारा बह रही है और सेल गरम हो रहा है।",
 "A series circuit": "श्रेणी परिपथ", "A parallel circuit": "समांतर परिपथ",
 // the body
 "Oxygen delivered.": "ऑक्सीजन पहुँच गई।", "Nutrients picked up.": "पोषक तत्व ले लिए।", "Urea filtered out.": "यूरिया छन गया।",
 "Double circulation": "दोहरा परिसंचरण", "Starch to sugar": "स्टार्च से शक्कर", "No wrong turns": "एक भी ग़लत मोड़ नहीं", "Your route": "तुम्हारा रास्ता",
 "Mission complete": "मिशन पूरा", "End of the line": "रास्ता यहीं ख़त्म",
 // the forest
 "Press Run to watch 30 seasons": "30 मौसम देखने के लिए चलाओ दबाओ", "drought": "सूखा", "Predators need prey": "शिकारी को शिकार चाहिए", "Bringing predators back": "शिकारियों की वापसी",
 // machines
 "45 kg Asha": "45 kg आशा", "30 kg Ravi": "30 kg रवि",
 // equations
 "Check": "जाँच", "Your working": "तुम्हारा हल",
 "The 3D engine did not load. Check your connection and reload.": "3D इंजन नहीं खुला। इंटरनेट जाँचकर फिर से खोलो।",
};

const LOWER = Object.fromEntries(Object.entries(HI_NAMES).map(([k, v]) => [k.toLowerCase(), v]));
/** Hindi for a name as the lab writes it, in any case; the English name if there is none. */
export const hiName = (s: string) => LOWER[s.trim().toLowerCase()] ?? s;
const PH: Record<string, string> = { 'strongly acidic': 'तेज़ अम्लीय', acidic: 'अम्लीय', neutral: 'उदासीन', basic: 'क्षारीय', 'strongly basic': 'तेज़ क्षारीय' };
const CARRY: Record<string, string> = { 'Oxygen: full': 'ऑक्सीजन: भरी', 'Oxygen: empty': 'ऑक्सीजन: ख़ाली', nutrients: 'पोषक तत्व', 'urea (waste)': 'यूरिया (अपशिष्ट)' };
const FOOD: Record<string, string> = { 'roti (starch)': 'रोटी (स्टार्च)', 'dal (protein)': 'दाल (प्रोटीन)', 'vegetable fibre': 'सब्ज़ी का रेशा' };
const DEER_END: [RegExp, string][] = [
  [/The deer died out, so the tigers starved too\./, 'हिरण ख़त्म हो गए, इसलिए बाघ भी भूखे मर गए।'], [/The tigers died out\./, 'बाघ ख़त्म हो गए।'],
  [/The grass did not recover enough\./, 'घास काफ़ी नहीं लौटी।'], [/Start with 12 or more tigers\./, '12 या ज़्यादा बाघों से शुरू करो।'], [/Start with some deer\./, 'कुछ हिरणों से शुरू करो।'],
];
type Rep = (...m: string[]) => string;

/** Lines built from names and numbers. Checked before the older patterns in translate.ts. */
export const MORE_WHOLE: [RegExp, Rep][] = [
  [/^(Graph|Puzzle) (\d+) solved$/, (_m, w, n) => `${w === 'Graph' ? 'ग्राफ़' : 'पहेली'} ${n} हल`],
  [/^Experiment (\d+) done again$/, (_m, n) => `प्रयोग ${n} फिर पूरा`],
  // molecules
  [/^You built every mission molecule\. (\d+) bonus molecules are still hidden: try methanol, acetone or a rocket fuel made only of N and H\.$/,
    (_m, n) => `तुमने मिशन के सारे अणु बना लिए। ${n} बोनस अणु अभी छिपे हैं: मेथेनॉल, एसीटोन या सिर्फ़ N और H से बना रॉकेट ईंधन आज़माओ।`],
  [/^(.+) again\.$/, (m, n) => (hiName(n) === n ? m : `फिर से ${hiName(n)}।`)],
  [/^(\w+: \d bonds? ✓(?: · )?)+$/, m => m.replace(/(\d) bonds?/g, '$1 बंध')],
  [/^(\d+) of (\d+) built$/, (_m, a, b) => `${b} में से ${a} बने`],
  // reactions
  [/^(.+) is already in the beaker\.$/, (_m, n) => `${hiName(n)} पहले से बीकर में है।`],
  [/^(.+): pH (\d+), ([a-z ]+)\. \((\d+) on your pH chart\)$/, (_m, n, p, w, c) => `${hiName(n)}: pH ${p}, ${PH[w] || w}। (तुम्हारे pH चार्ट पर ${c})`],
  [/^(\d+) of (\d+) tested\.$/, (_m, a, b) => `${b} में से ${a} जाँचे।`], [/^(\d+) of (\d+) done\.$/, (_m, a, b) => `${b} में से ${a} पूरे।`],
  [/^(\d+) of (\d+) reactions$/, (_m, a, b) => `${b} में से ${a} अभिक्रियाएँ`],
  [/^\((strongly acidic|acidic|neutral|basic|strongly basic)\)( ·)?$/, (_m, w, d) => `(${PH[w]})${d || ''}`],
  // the beaker's contents: "Water ×2, Vinegar ·"
  [/^[A-Z][^·]*?(?: ×\d+)?(?:, [A-Z][^·,]*)* ·$/, m => m.slice(0, -2).split(', ').map(x => { const q = x.match(/^(.*?)( ×\d+)?$/)!; return hiName(q[1]) + (q[2] || ''); }).join(', ') + ' ·'],
  // genes: "Pure-breeding tall (TT) · Tall, purple"
  [/^(.*?)( \([^)]*\))? · ((?:Tall|Short), (?:purple|white))$/, (_m, n, g, p) => `${n.startsWith('Child of ') ? n.slice(9) + ' का बच्चा' : hiName(n)}${(g || '').replace(' or ', ' या ')} · ${hiName(p)}`],
  [/^· ((?:Tall|Short), (?:purple|white))$/, (_m, p) => `· ${hiName(p)}`],
  [/^It was (TT|Tt)$/, (_m, g) => `वह ${g} था`],
  [/^Last (?:self-pollination of (#\d+)|cross (#\d+) × (#\d+)), (\d+) seeds:$/, (_m, s, a, b, n) => s ? `पिछला स्व-परागण ${s}, ${n} बीज:` : `पिछला संकरण ${a} × ${b}, ${n} बीज:`],
  [/^Tall purple (\d+) · Tall white (\d+) · Short purple (\d+) · Short white (\d+)$/, (_m, a, b, c, d) => `लंबे बैंगनी ${a} · लंबे सफ़ेद ${b} · बौने बैंगनी ${c} · बौने सफ़ेद ${d}`],
  // launch, light, graphs
  [/^Your shot: (.+)$/, (_m, a) => `तुम्हारा शॉट: ${a}`],
  [/^At x = (.+ m): y = (.+ m)$/, (_m, a, b) => `x = ${a} पर: y = ${b}`],
  [/^sin\((.+)\) = (\S+) and sin\((.+)\) = (\S+)$/, (_m, a, b, c, d) => `sin(${a}) = ${b} और sin(${c}) = ${d}`],
  [/^(\d+) shots? · (\S+) m\/s at (\d+)°$/, (_m, a, b, c) => `${a} शॉट · ${c}° पर ${b} m/s`],
  [/^Crystals lit: (\d+) of (\d+)$/, (_m, a, b) => `जगमगाते क्रिस्टल: ${b} में से ${a}`],
  [/^(\d+) turns? · the fewest possible is (\d+)$/, (_m, a, b) => `${a} बार घुमाया · सबसे कम संभव: ${b}`],
  [/^The beam hit the inside face at (\d+)°, more than 41\.8°\.$/, (_m, a) => `किरण अंदर की सतह से ${a}° पर टकराई, जो 41.8° से ज़्यादा है।`],
  [/^At your last mirror: in at (\d+)°, out at (\d+)° \(measured from the normal\)$/, (_m, a, b) => `तुम्हारे आख़िरी दर्पण पर: ${a}° पर आई, ${b}° पर गई (अभिलंब से नापकर)`],
  [/^same slope: m = (.+)$/, (_m, a) => `एक जैसी ढाल: m = ${a}`],
  [/^Gems on your line: (\d+) of (\d+)$/, (_m, a, b) => `तुम्हारी रेखा पर रत्न: ${b} में से ${a}`],
  // circuits
  [/^Tap a glowing gap to place the (.+)\.$/, (_m, n) => `चमकती खाली जगह को छूकर यह लगाओ: ${hiName(n)}।`],
  [/^(Cell|Bulb|Wire|Switch|Resistor|Paper clip|Coin|Eraser|Ice-cream stick) ×(\d+)$/, (_m, n, c) => `${hiName(n)} ×${c}`],
  [/^3 V = 0\.5 A × 6 Ω  \(your reading: (.+) A\)$/, (_m, a) => `3 V = 0.5 A × 6 Ω  (तुम्हारा माप: ${a} A)`],
  // the body
  [/^→ (.+)$/, (_m, n) => `→ ${hiName(n)}`],
  [/^(.+)\.$/, (m, n) => (hiName(n) === n ? m : `${hiName(n)}।`)],
  [/^.+ → .+$/, m => { const p = m.split(' → '); return p.every(x => hiName(x) !== x) ? p.map(hiName).join(' → ') : m; }],
  [/^Oxygen: (?:full|empty)(?: · .+)?$/, m => m.split(' · ').map(x => CARRY[x] || x).join(' · ')],
  [/^Food: (.+)$/, (_m, f) => `खाना: ${FOOD[f] || f}`],
  [/^max (\d+) N$/, (_m, n) => `अधिकतम ${n} N`],
  [/^(\d+) wrong turns?$/, (_m, n) => `${n} ग़लत मोड़`],
  // the forest
  [/^After 30 seasons: grass (\d+), deer (\d+), tigers (\d+)\. (.*)Try different numbers\.$/, (_m, g, d, t, why) =>
    `30 मौसम बाद: घास ${g}, हिरण ${d}, बाघ ${t}। ${DEER_END.reduce((s, [re, h]) => s.replace(re, h), why)}अलग संख्याएँ आज़माओ।`],
];
/** Pieces of lines that also carry numbers or symbols. */
export const MORE_PIECES: [RegExp, string | Rep][] = [
  [/ both sides(\)?)$/, ' दोनों तरफ़$1'], [/\u00a0and\u00a0/, '\u00a0और\u00a0'],
];
