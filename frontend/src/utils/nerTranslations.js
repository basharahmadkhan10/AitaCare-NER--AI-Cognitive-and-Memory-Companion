/**
 * Localized Patient Mode UI labels for North Eastern Region (NER) languages.
 * Falls back cleanly to English if a language or key is not mapped.
 */
const EN = {
  greeting: 'Namaskar',
  backToGames: 'Back to Games',
  listenQuestion: 'Listen Question',
  autoReadOn: 'Auto-Read: ON',
  autoReadOff: 'Auto-Read: OFF',
  lifeline5050: '50-50 Lifeline',
  gentleHint: 'Gentle Hint',
  restNow: 'Rest Now',
  openMemoryBook: 'Open Family Memory Book',
  hideMemoryBook: 'Hide Memory Book',
  calmMeBtn: 'I Feel Confused / Calm Me',
  gamesHeading: 'Customized Cognitive Games',
  companionHeading: 'Daily Memory Companion',
  questionLabel: 'Question',
  ofLabel: 'of',
  scoreLabel: 'Score',
};

const TRANSLATIONS = {
  English: EN,
  Assamese: {
    ...EN,
    greeting: 'নমস্কাৰ (Namaskar)',
    backToGames: 'খেললৈ উভতি যাওক (Back)',
    listenQuestion: 'প্ৰশ্ন শুনক (Listen)',
    lifeline5050: '৫০-৫০ সহায় (50-50)',
    gentleHint: 'সহজ ইংগিত (Hint)',
    restNow: 'জিৰণি লওক (Rest)',
    openMemoryBook: 'পৰিয়ালৰ স্মৃতি কিতাপ',
    calmMeBtn: 'শান্ত হওক / পৰিয়ালক মাতিব',
    companionHeading: 'দৈনন্দিন সোঁৱৰণি সংগী',
  },
  Nepali: {
    ...EN,
    greeting: 'नमस्कार (Namaskar)',
    backToGames: 'खेलमा फर्कनुहोस् (Back)',
    listenQuestion: 'प्रश्न सुन्नुहोस् (Listen)',
    gentleHint: 'सजिलो संकेत (Hint)',
    restNow: 'आराम गर्नुहोस् (Rest)',
    openMemoryBook: 'परिवारको सम्झना पुस्तिका',
    calmMeBtn: 'शान्त हुनुहोस् / परिवारलाई फोन',
  },
  Khasi: {
    ...EN,
    greeting: 'Kublei (Namaskar)',
    backToGames: 'Phai sha ki Jingialehkai',
    listenQuestion: 'Sngap ia ka Jingkylli',
    gentleHint: 'Ka Jingbatai',
    restNow: 'Shongthait Shwa',
    openMemoryBook: 'Ka Kot Jingkynmaw Iing',
    calmMeBtn: 'Pyrkhat Jai-Jai / Phone Iing',
  },
  Mizo: {
    ...EN,
    greeting: 'Chibai (Namaskar)',
    backToGames: 'Infiamnaah Kir Leh Rawh',
    listenQuestion: 'Zawhna Ngaithla Rawh',
    gentleHint: 'Puihna Tlem',
    restNow: 'Chawl Rih Rawh',
    openMemoryBook: 'Chhungkaw Hriatrengna Bu',
    calmMeBtn: 'Hahdam Rawh / Chhungte Biakna',
  },
  'Manipuri (Meiteilon)': {
    ...EN,
    greeting: 'খুরুমজরি (Khurumjari)',
    backToGames: 'মশান্নদা হল্লকউ (Back)',
    listenQuestion: 'ৱাহং তাউ (Listen)',
    gentleHint: 'মতেং (Hint)',
    restNow: 'পোথাউ (Rest)',
    openMemoryBook: 'ইমুং-মনুংগী নিংশিং লাইরিক',
    calmMeBtn: 'ইংথনা লৈয়ু / ইমুংদা ফোন্',
  },
  Bodo: {
    ...EN,
    greeting: 'खुलुमबाय (Khulumbai)',
    backToGames: 'गेलेनायाव गिदिंफिन (Back)',
    listenQuestion: 'सोंनाय खोनासं (Listen)',
    restNow: 'जिरायनि (Rest)',
    calmMeBtn: 'गोजोन जानाय / नखर फन',
  },
};

export function getPatientLabels(language) {
  return TRANSLATIONS[language] || EN;
}
