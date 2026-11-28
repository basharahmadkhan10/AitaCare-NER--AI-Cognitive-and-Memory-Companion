/**
 * Pure language UI labels for Patient Mode based on the patient's chosen primary_language.
 * When English is selected, 100% clean English is shown.
 * When a regional NER language is selected, UI converts to that language.
 */
const EN = {
  greeting: 'Namaskar',
  backToGames: 'Back to Games',
  listenQuestion: 'Listen Question',
  autoReadOn: 'Auto-Read: ON',
  autoReadOff: 'Auto-Read: OFF',
  gentleHint: 'Gentle Hint',
  restNow: 'Rest Now',
  openMemoryBook: 'Open Family Memory Book',
  hideMemoryBook: 'Hide Memory Book',
  calmMeBtn: 'I Feel Confused / Calm Me',
  gamesHeading: 'Memory & Brain Games',
  companionHeading: 'Daily Memory Companion',
  questionLabel: 'Question',
  ofLabel: 'of',
  scoreLabel: 'Score',
  cultureGameTitle: 'NER Cultural & Heritage Quiz (8 Questions)',
  familyGameTitle: 'Apno Ko Pehchano (Family Memory)',
  routineGameTitle: 'My Daily Life Quiz (8 Questions)',
  patternGameTitle: 'Folk Tone & Memory Quiz (5 Questions)',
};

const TRANSLATIONS = {
  English: EN,
  Assamese: {
    ...EN,
    greeting: 'নমস্কাৰ',
    backToGames: 'খেললৈ উভতি যাওক',
    listenQuestion: 'প্ৰশ্ন শুনক',
    autoReadOn: 'স্বয়ংক্ৰিয় পঢ়া: চালু',
    autoReadOff: 'স্বয়ংক্ৰিয় পঢ়া: বন্ধ',
    gentleHint: 'সহজ ইংগিত',
    restNow: 'জিৰণি লওক',
    openMemoryBook: 'পৰিয়ালৰ স্মৃতি কিতাপ',
    hideMemoryBook: 'স্মৃতি কিতাপ বন্ধ কৰক',
    calmMeBtn: 'শান্ত হওক / পৰিয়ালক মাতিব',
    gamesHeading: 'স্মৃতি আৰু মনৰ খেল',
    companionHeading: 'দৈনন্দিন সোঁৱৰণি সংগী',
    questionLabel: 'প্ৰশ্ন',
    ofLabel: '/',
    scoreLabel: 'নম্বৰ',
    cultureGameTitle: 'অসম আৰু উত্তৰ-পূব সংস্কৃতি খেল (৮ টা প্ৰশ্ন)',
    familyGameTitle: 'আপোনজনক চিনি লওক (পৰিয়ালৰ স্মৃতি)',
    routineGameTitle: 'মোৰ দৈনন্দিন জীৱন খেল (৮ টা প্ৰশ্ন)',
    patternGameTitle: 'লোক-সুৰ আৰু স্মৃতি খেল (৫ টা প্ৰশ্ন)',
  },
  Nepali: {
    ...EN,
    greeting: 'नमस्कार',
    backToGames: 'खेलमा फर्कनुहोस्',
    listenQuestion: 'प्रश्न सुन्नुहोस्',
    autoReadOn: 'स्वतः पढाइ: चालु',
    autoReadOff: 'स्वतः पढाइ: बन्द',
    gentleHint: 'सजिलो संकेत',
    restNow: 'आराम गर्नुहोस्',
    openMemoryBook: 'परिवारको सम्झना पुस्तिका',
    hideMemoryBook: 'पुस्तिका बन्द गर्नुहोस्',
    calmMeBtn: 'शान्त हुनुहोस् / परिवारलाई फोन',
    gamesHeading: 'सम्झना र मस्तिष्क खेल',
    companionHeading: 'दैनिक सम्झना साथी',
    questionLabel: 'प्रश्न',
    ofLabel: '/',
    scoreLabel: 'अंक',
    cultureGameTitle: 'संस्कृति र सम्पदा प्रश्नोत्तर (८ प्रश्न)',
    familyGameTitle: 'आफन्त चिन्नुहोस् (परिवार सम्झना)',
    routineGameTitle: 'मेरो दैनिक जीवन प्रश्नोत्तर (८ प्रश्न)',
    patternGameTitle: 'लोक धुन र सम्झना खेल (५ प्रश्न)',
  },
  Khasi: {
    ...EN,
    greeting: 'Kublei',
    backToGames: 'Phai sha ki Jingialehkai',
    listenQuestion: 'Sngap ia ka Jingkylli',
    gentleHint: 'Ka Jingbatai',
    restNow: 'Shongthait Shwa',
    openMemoryBook: 'Ka Kot Jingkynmaw Iing',
    calmMeBtn: 'Pyrkhat Jai-Jai / Phone Iing',
    gamesHeading: 'Ki Jingialehkai Jingkynmaw',
  },
  Mizo: {
    ...EN,
    greeting: 'Chibai',
    backToGames: 'Infiamnaah Kir Leh Rawh',
    listenQuestion: 'Zawhna Ngaithla Rawh',
    gentleHint: 'Puihna Tlem',
    restNow: 'Chawl Rih Rawh',
    openMemoryBook: 'Chhungkaw Hriatrengna Bu',
    calmMeBtn: 'Hahdam Rawh / Chhungte Biakna',
    gamesHeading: 'Hriatrengna Infiamna',
  },
  'Manipuri (Meiteilon)': {
    ...EN,
    greeting: 'খুরুমজরি',
    backToGames: 'মশান্নদা হল্লকউ',
    listenQuestion: 'ৱাহং তাউ',
    gentleHint: 'মতেং',
    restNow: 'পোথাউ',
    openMemoryBook: 'ইমুং-মনুংগী নিংশিং লাইরিক',
    calmMeBtn: 'ইংথনা লৈয়ু / ইমুংদা ফোন্',
    gamesHeading: 'নিংশিংবগী মশান্না',
  },
  Bodo: {
    ...EN,
    greeting: 'खुलुमबाय',
    backToGames: 'गेलेनायाव गिदिंफिन',
    listenQuestion: 'सोंनाय खोनासं',
    restNow: 'जिरायनि',
    calmMeBtn: 'गोजोन जानाय / नखर फन',
    gamesHeading: 'गोसोखां गेलेनाय',
  },
};

export function getPatientLabels(language) {
  return TRANSLATIONS[language] || EN;
}

// Comprehensive daily routine task dictionary for elder dementia care across NER languages
const ROUTINE_TASK_TRANSLATIONS = {
  Nepali: {
    'Bathing': 'नुहाउने समय',
    'Bath': 'नुहाउने समय',
    'Take Bath': 'नुहाउने समय',
    'Walking': 'हिँड्ने समय',
    'Evening Walk': 'साँझको हिँडाइ',
    'Morning Walk': 'बिहानको हिँडाइ',
    'Walk': 'हिँड्ने समय',
    'Breakfast': 'बिहानको खाना',
    'Morning Breakfast': 'बिहानको खाना',
    'Reading Books': 'किताब पढ्ने',
    'Reading Book': 'किताब पढ्ने',
    'Read Books': 'किताब पढ्ने',
    'Read Book': 'किताब पढ्ने',
    'Reading': 'पढ्ने समय',
    'Lunch': 'दिउँसोको खाना',
    'Afternoon Lunch': 'दिउँसोको खाना',
    'Snacks': 'खाजा खाने समय',
    'Evening Snacks': 'साँझको खाजा',
    'Play with childrens': 'नाति-नातिनासँग खेल्ने',
    'Play with children': 'बच्चाहरूसँग खेल्ने',
    'Play with kids': 'नाति-नातिनासँग खेल्ने',
    'Play': 'खेल्ने समय',
    'Sleep': 'सुत्ने समय',
    'Sleeping': 'सुत्ने समय',
    'Night Sleep': 'राती सुत्ने समय',
    'Morning Medicine': 'बिहानको औषधि',
    'Evening Medicine': 'साँझको औषधि',
    'Night Medicine': 'रातीको औषधि',
    'Medicine': 'औषधि खाने समय',
    'Drink Water': 'पानी पिउने समय',
    'Morning Tea': 'बिहानको चिया',
    'Evening Tea': 'साँझको चिया',
    'Tea': 'चिया खाने समय',
    'Dinner': 'रातीको खाना',
    'Rest': 'आराम गर्ने समय',
    'Exercise': 'कसरत गर्ने समय',
    'Prayer': 'पूजा / प्रार्थना',
    'Music': 'गीत / संगीत',
  },
  Assamese: {
    'Bathing': 'গা ধোৱা সময়',
    'Bath': 'গা ধোৱা',
    'Take Bath': 'গা ধোৱা সময়',
    'Walking': 'খোজ কঢ়া সময়',
    'Evening Walk': 'গধূলিৰ খোজ কঢ়া',
    'Morning Walk': 'পুৱাৰ খোজ কঢ়া',
    'Walk': 'খোজ কঢ়া সময়',
    'Breakfast': 'পুৱাৰ আহাৰ',
    'Morning Breakfast': 'পুৱাৰ আহাৰ',
    'Reading Books': 'কিতাপ পঢ়া সময়',
    'Reading Book': 'কিতাপ পঢ়া',
    'Read Books': 'কিতাপ পঢ়া',
    'Reading': 'পঢ়াৰ সময়',
    'Lunch': 'দুপৰীয়াৰ আহাৰ',
    'Snacks': 'জলপান খোৱা সময়',
    'Evening Snacks': 'গধূলিৰ জলপান',
    'Play with childrens': 'ল’ৰা-ছোৱালীৰ লগত খেলা',
    'Play with children': 'শিশুৰ লগত খেলা',
    'Play': 'খেলা সময়',
    'Sleep': 'টোপনি যোৱা সময়',
    'Sleeping': 'টোপনি যোৱা সময়',
    'Night Sleep': 'নিশাৰ টোপনি',
    'Morning Medicine': 'পুৱাৰ ঔষধ',
    'Evening Medicine': 'গধূলিৰ ঔষধ',
    'Night Medicine': 'নিশাৰ ঔষধ',
    'Medicine': 'ঔষধ খোৱা সময়',
    'Drink Water': 'পানী খোৱা সময়',
    'Morning Tea': 'পুৱাৰ চাহ',
    'Evening Tea': 'গধূলিৰ চাহ',
    'Tea': 'চাহ খোৱা সময়',
    'Dinner': 'নিশাৰ আহাৰ',
    'Rest': 'জিৰণি লোৱা সময়',
    'Exercise': 'ব্যায়াম কৰা',
    'Prayer': 'প্ৰাৰ্থনা',
  },
  Bodo: {
    'Bathing': 'दुगैनाय समा',
    'Walking': 'थिंथिनाय समा',
    'Walk': 'थिंथिनाय समा',
    'Breakfast': 'फुंनि ओंखाम',
    'Reading Books': 'बिजाब फरायनाय',
    'Lunch': 'सान्जुफानि ओंखाम',
    'Snacks': 'खाजा जानाय समा',
    'Play with childrens': 'गथ’फोरजों गेलेनाय',
    'Play': 'गेलेनाय समा',
    'Sleep': 'उन्दुनाय समा',
    'Morning Medicine': 'फुंनि मुलु',
    'Medicine': 'मुलु लोनाय',
    'Drink Water': 'दै लोंनाय समा',
    'Morning Tea': 'फुंनि साहा',
    'Tea': 'साहा लोंनाय',
    'Dinner': 'हरनि ओंखाम',
    'Rest': 'जिरायनो समा',
  },
  'Manipuri (Meiteilon)': {
    'Bathing': 'ঈরুথোকপা মতম',
    'Walking': 'খোঙনা চৎপা',
    'Walk': 'খোঙনা চৎপা',
    'Breakfast': 'অয়ুক্কী চাক',
    'Reading Books': 'লাইরিক পাবা',
    'Lunch': 'নুমিদাংগী চাক',
    'Snacks': 'চিঞ্জাক চাবা',
    'Play with childrens': 'অঙাংশিংগা শান্নবা',
    'Play': 'শান্নবা মতম',
    'Sleep': 'তুম্বা মতম',
    'Morning Medicine': 'অয়ুক্কী হিদাক',
    'Medicine': 'হিদাক চাবা',
    'Drink Water': 'ঈশিং থকপা',
    'Morning Tea': 'অয়ুক্কী চা',
    'Tea': 'চা থকপা',
    'Dinner': 'অহিংগী চাক',
    'Rest': 'পোথাবা মতম',
  },
  Khasi: {
    'Bathing': 'Suma',
    'Walking': 'Iaiaid',
    'Walk': 'Iaiaid',
    'Breakfast': 'Bam step',
    'Reading Books': 'Pule kot',
    'Lunch': 'Bam sngi',
    'Snacks': 'Bam ja tad',
    'Play with childrens': 'Jingialehkai bad ki khunlung',
    'Sleep': 'Thiah',
    'Morning Medicine': 'Dawai step',
    'Medicine': 'Dawai',
    'Drink Water': 'Dih um',
    'Morning Tea': 'Sha step',
    'Tea': 'Sha',
    'Dinner': 'Bam miet',
    'Rest': 'Shongthait',
  },
  Mizo: {
    'Bathing': 'Inbual hun',
    'Walking': 'Vakvelh hun',
    'Walk': 'Vakvelh',
    'Breakfast': 'Tukthuan',
    'Reading Books': 'Lehkhabu chhiar',
    'Lunch': 'Chhun chaw',
    'Snacks': 'Chawhmeh ei hun',
    'Play with childrens': 'Naupangte nen infiam',
    'Sleep': 'Mut hun',
    'Morning Medicine': 'Zing damdawi',
    'Medicine': 'Damdawi',
    'Drink Water': 'Tui in',
    'Morning Tea': 'Zing thingpui',
    'Tea': 'Thingpui',
    'Dinner': 'Zan chaw',
    'Rest': 'Chawlh hahdam',
  },
};

export function translateRoutineTask(task, language) {
  if (!task || !language || language === 'English') return task;
  const dict = ROUTINE_TASK_TRANSLATIONS[language];
  if (!dict) return task;

  const trimmed = String(task).trim();

  // 1. Exact case-insensitive match
  for (const [key, val] of Object.entries(dict)) {
    if (key.toLowerCase() === trimmed.toLowerCase()) {
      return val;
    }
  }

  // 2. Multi-word phrase match (sorted by length descending so longer phrases match first)
  const sortedKeys = Object.keys(dict).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const regex = new RegExp('(\\b)' + key.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&') + '(\\b)', 'i');
    if (regex.test(trimmed)) {
      return dict[key];
    }
  }

  // 3. Fallback: normalize 'ing' (e.g. 'Walking' -> 'Walk', 'Bathing' -> 'Bath')
  const baseWord = trimmed.replace(/ing$/i, '');
  for (const [key, val] of Object.entries(dict)) {
    if (key.toLowerCase() === baseWord.toLowerCase()) {
      return val;
    }
  }

  return trimmed;
}

// Helper: convert English time string like "07:00 AM" into elder-friendly native words
function formatNativeTimeSpoken(timeStr, language) {
  if (!timeStr) return '';
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return timeStr;

  const hour = parseInt(match[1], 10);
  const min = parseInt(match[2], 10);
  const period = (match[3] || '').toUpperCase();

  const nepaliNumbers = ['शून्य', 'एक', 'दुई', 'तीन', 'चार', 'पाँच', 'छ', 'सात', 'आठ', 'नौ', 'दस', 'एघार', 'बाह्र'];
  const assameseNumbers = ['শূন্য', 'এক', 'দুই', 'তিনি', 'চাৰি', 'পাঁচ', 'ছয়', 'সাত', 'আঠ', 'ন', 'দহ', 'এঘাৰ', 'বাৰ'];

  if (language === 'Nepali') {
    const periodWord = period === 'AM' ? (hour < 12 ? 'बिहान' : 'दिउँसो') : (hour < 5 || hour === 12 ? 'दिउँसो' : (hour < 8 ? 'साँझ' : 'राती'));
    const hWord = nepaliNumbers[hour] || String(hour);
    return min === 0 ? `${periodWord} ${hWord} बजे` : `${periodWord} ${hWord} बजेर ${min} मिनेट`;
  }

  if (language === 'Assamese') {
    const periodWord = period === 'AM' ? 'পুৱা' : (hour < 4 || hour === 12 ? 'দুপৰীয়া' : (hour < 8 ? 'গধূলি' : 'নিশা'));
    const hWord = assameseNumbers[hour] || String(hour);
    return min === 0 ? `${periodWord} ${hWord} বজাত` : `${periodWord} ${hWord} বাজি ${min} মিনিটত`;
  }

  return timeStr;
}

export function formatReminderSpeech(language, time, task) {
  const nativeTask = translateRoutineTask(task, language);
  const spokenTime = formatNativeTimeSpoken(time, language);

  switch (language) {
    case 'Nepali':
      return `${spokenTime} भयो। कृपया ${nativeTask} गर्नुहोस्।`;
    case 'Assamese':
      return `${spokenTime} হৈছে। এতিয়া ${nativeTask} কৰক।`;
    case 'Bodo':
      return `${time} जाबाय। दा ${nativeTask} खालामनाय समा जाबाय।`;
    case 'Manipuri (Meiteilon)':
      return `${time} তাখ্রে। হৌজিক ${nativeTask} তৌবগী মতম ওইরে।`;
    case 'Khasi':
      return `Ka la poi ka por ${time}. Sngewbha leh ia ka ${nativeTask}.`;
    case 'Mizo':
      return `Dar ${time} a ri ta. ${nativeTask} tih a hun e.`;
    default:
      return `Gentle reminder for ${time}. It is time for ${task}.`;
  }
}
