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

// Common daily routine task translations across NER languages
const ROUTINE_TASK_TRANSLATIONS = {
  Assamese: {
    'Morning Medicine': 'পুৱাৰ ঔষধ',
    'Medicine': 'ঔষধ',
    'Drink Water': 'পানী খোৱা',
    'Morning Tea': 'পুৱাৰ চাহ',
    'Tea': 'চাহ',
    'Breakfast': 'পুৱাৰ আহাৰ',
    'Lunch': 'দুপৰীয়াৰ আহাৰ',
    'Dinner': 'নিশাৰ আহাৰ',
    'Evening Walk': 'গধূলিৰ খোজ কঢ়া',
    'Walk': 'খোজ কঢ়া',
    'Rest': 'জিৰণি',
    'Sleep': 'টোপনি',
  },
  Nepali: {
    'Morning Medicine': 'बिहानको औषधि',
    'Medicine': 'औषधि',
    'Drink Water': 'पानी पिउनुहोस्',
    'Morning Tea': 'बिहानको चिया',
    'Tea': 'चिया',
    'Breakfast': 'बिहानको खाना',
    'Lunch': 'दिउँसोको खाना',
    'Dinner': 'रातीको खाना',
    'Evening Walk': 'साँझको पैदल यात्रा',
    'Walk': 'हिँड्ने',
    'Rest': 'आराम',
    'Sleep': 'सुत्ने समय',
  },
  Bodo: {
    'Morning Medicine': 'फुंनि मुलु',
    'Medicine': 'मुलु',
    'Drink Water': 'दै लोंनाय',
    'Morning Tea': 'फुंनि साहा',
    'Tea': 'साहा',
    'Breakfast': 'फुंनि ओंखाम',
    'Lunch': 'सान्जुफानि ओंखाम',
    'Dinner': 'हरनि ओंखाम',
    'Rest': 'जिरायनो',
  },
  'Manipuri (Meiteilon)': {
    'Morning Medicine': 'অয়ুক্কী হিদাক',
    'Medicine': 'হিদাক',
    'Drink Water': 'ঈশিং থকপা',
    'Morning Tea': 'অয়ুক্কী চা',
    'Tea': 'চা',
    'Breakfast': 'অয়ুক্কী চাক',
    'Lunch': 'নুমিদাংগী চাক',
    'Dinner': 'অহিংগী চাক',
    'Rest': 'পোথাবা',
  },
  Khasi: {
    'Morning Medicine': 'Dawai step',
    'Medicine': 'Dawai',
    'Drink Water': 'Dih um',
    'Morning Tea': 'Sha step',
    'Tea': 'Sha',
    'Breakfast': 'Bam step',
    'Lunch': 'Bam sngi',
    'Dinner': 'Bam miet',
  },
  Mizo: {
    'Morning Medicine': 'Zing damdawi',
    'Medicine': 'Damdawi',
    'Drink Water': 'Tui in',
    'Morning Tea': 'Zing thingpui',
    'Tea': 'Thingpui',
    'Breakfast': 'Tukthuan',
    'Lunch': 'Chhun chaw',
    'Dinner': 'Zan chaw',
  },
};

export function translateRoutineTask(task, language) {
  if (!task || !language || language === 'English') return task;
  const dict = ROUTINE_TASK_TRANSLATIONS[language];
  if (!dict) return task;
  // Exact match
  if (dict[task]) return dict[task];
  // Substring match (e.g. "Take Morning Medicine" -> "পুৱাৰ ঔষধ")
  for (const [key, val] of Object.entries(dict)) {
    if (task.toLowerCase().includes(key.toLowerCase())) {
      return task.replace(new RegExp(key, 'gi'), val);
    }
  }
  return task;
}

export function formatReminderSpeech(language, time, task) {
  const nativeTask = translateRoutineTask(task, language);
  switch (language) {
    case 'Nepali':
      return `${time} को समय भयो। कृपया ${nativeTask} गर्नुहोस्।`;
    case 'Assamese':
      return `${time} বাজিল। এতিয়া ${nativeTask} কৰাৰ সময় হৈছে।`;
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
