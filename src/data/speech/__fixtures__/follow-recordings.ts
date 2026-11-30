/**
 * Real readings of the voice bench (D68): what the app's Whisper model (base q5_1, flash attention
 * off, whisper.cpp 1.9.3 on a computer) wrote on each pass of the app's engine in follow mode, on
 * whole recordings, in order. `close`: the pass that closed its phrase. Text only: no audio is in
 * this repository (EveryAyah: personal and educational use; Faraj Elahjal: permissive licence).
 */
export interface FollowRecording {
  readonly name: string;
  readonly reader: 'ordinary' | 'professional';
  readonly about: string;
  /** The verse the following starts at. */
  readonly from: { readonly surah: number; readonly verse: number };
  /** The verses recited, in the order they were said. */
  readonly recited: readonly (readonly [number, number])[];
  readonly passes: readonly {
    readonly at: number;
    readonly text: string;
    readonly close: boolean;
  }[];
}

export const FOLLOW_RECORDINGS: readonly FollowRecording[] = [
  {
    name: 'abdurrahmaansudais-001-001|orig',
    reader: 'professional',
    about: 'Al-Fatiha by as-Sudais: Whisper drops the basmala from the growing phrase',
    from: { surah: 1, verse: 1 },
    recited: [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [1, 5],
    ],
    passes: [
      { at: 1490, text: 'بِسْمِ اللَّهِ', close: false },
      { at: 2710, text: 'بِسْمِ اللَّهِ الرَّحْمَنِ', close: false },
      { at: 3930, text: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 5090, text: 'الْحَمْدُ لِلَّهِ', close: false },
      { at: 6330, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالِ', close: false },
      { at: 7530, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', close: false },
      { at: 8730, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', close: false },
      { at: 9970, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 11170, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 12410, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ', close: false },
      { at: 13630, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ', close: false },
      { at: 14830, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ', close: false },
      {
        at: 16070,
        text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُونَ',
        close: false,
      },
      {
        at: 17310,
        text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَصَبُرُ',
        close: false,
      },
      {
        at: 18510,
        text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        close: false,
      },
      {
        at: 19120,
        text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        close: true,
      },
    ],
  },
  {
    name: 'faraj-2-1|orig',
    reader: 'ordinary',
    about:
      'An ordinary reader says the basmala first (Whisper writes it \u00ab \u0648\u064e\u0625\u0650\u0644\u064e\u0651\u0647\u0650 \u00bb)',
    from: { surah: 83, verse: 1 },
    recited: [
      [83, 1],
      [83, 2],
      [83, 3],
    ],
    passes: [
      { at: 1450, text: '', close: false },
      { at: 2690, text: 'وَاللَّهِ الرَّحْمَنِ', close: false },
      { at: 3910, text: 'وَإِلَّهِ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 5110, text: 'وَإِلَّهِ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 6350, text: 'وَإِلَّهِ الرَّحْمَنِ الرَّحِمَنِ وَيْلٌ لِلْمُطَفِّرِينَ', close: false },
      { at: 7550, text: 'وَإِلَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفُونَ', close: false },
      { at: 8770, text: 'وَبِاللَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفُونَ الَّذِينَ', close: false },
      { at: 9930, text: 'الَّذِينَ إِذَا اكْتَالُوا عَلَى', close: false },
      { at: 11150, text: 'الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ', close: false },
      { at: 12370, text: 'الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ يَتَوْفُونَ', close: false },
      { at: 13570, text: 'الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ يَتَوْفُونَ', close: false },
      {
        at: 14910,
        text: 'وَيَبِاللَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ يَتَوْفُونَ وَإِذَا كَالُونَ',
        close: false,
      },
      {
        at: 16130,
        text: 'وَيَبِاللَّهِ الرَّحْمَنِ الرَّحْمَنِ وَيْلٌ لِلْمُقَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ يَتَوْفُونَ وَإِذَا كَالُوهُمْ مَوَّلَانُونَ',
        close: false,
      },
      {
        at: 17350,
        text: 'وَيْلَهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّارِ يَسْتَوْفُونَ وَإِذَا كَالُوهُمْ مَوَّلًا يُخْفِرُونَ',
        close: false,
      },
      {
        at: 18550,
        text: 'وَيَبِاللَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَتَوْفُونَ وَإِذَا كَالُوهُمْ مَوْوَزًا يُخْسِرُونَ',
        close: false,
      },
      {
        at: 19200,
        text: 'وَيَبِاللَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ لِلْمُقَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَتَوْفُونَ وَإِذَا كَالُوهُمْ مَوْوَزَانٌ يُخْفِرُونَ',
        close: true,
      },
    ],
  },
  {
    name: 'husary-112-001|reprise1',
    reader: 'professional',
    about: '112:1 recited, then taken again from its start',
    from: { surah: 112, verse: 1 },
    recited: [
      [112, 1],
      [112, 1],
      [112, 2],
      [112, 3],
    ],
    passes: [
      { at: 1870, text: 'قُلْ', close: false },
      { at: 3110, text: 'قُلْ هُوَ اللَّهُ', close: false },
      { at: 4310, text: 'قُلْ هُوَ اللَّهُ', close: false },
      { at: 5530, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', close: false },
      { at: 5960, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', close: true },
      { at: 7770, text: 'قُلْ', close: false },
      { at: 9010, text: 'قُلْ هُوَ اللَّهُ', close: false },
      { at: 10230, text: 'قُلْ هُوَ اللَّهُ أَعْلَمُ', close: false },
      { at: 11430, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', close: false },
      { at: 11860, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', close: true },
      { at: 13470, text: 'اللَّهُ', close: false },
      { at: 14670, text: 'اللَّهُ', close: false },
      { at: 15890, text: 'اللَّهُ الصَّمَدُ', close: false },
      { at: 16490, text: 'اللَّهُ الصَّمَدُ', close: true },
      { at: 18290, text: 'لَمْ يَ', close: false },
      { at: 19490, text: 'لَمْ يَلِدْ', close: false },
      { at: 20730, text: 'لَمْ يَلِدْ وَلَمْ يُرْ', close: false },
      { at: 21930, text: 'لَمْ يَلِدْ وَلَمْ يُولَ', close: false },
      { at: 22730, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', close: true },
    ],
  },
  {
    name: 'husary-112-001|pause3s-112:1:2',
    reader: 'professional',
    about: 'A hesitation of 3 s in the middle of 112:1',
    from: { surah: 112, verse: 1 },
    recited: [
      [112, 1],
      [112, 2],
      [112, 3],
    ],
    passes: [
      { at: 1870, text: 'قُلْ', close: false },
      { at: 3110, text: 'قُلْ هُوَ اللَّهُ', close: false },
      { at: 3810, text: 'قُلْ هُوَ اللَّهُ', close: true },
      { at: 6870, text: 'طه', close: false },
      { at: 8090, text: ' اللَّهُ أَحَدٌ', close: false },
      { at: 8990, text: ' اللَّهُ أَحَدٌ', close: true },
      { at: 10570, text: 'اللَّهُ', close: false },
      { at: 11770, text: 'اللَّهُ', close: false },
      { at: 12990, text: 'اللَّهُ الصَّمَدُ', close: false },
      { at: 13690, text: 'اللَّهُ الصَّمَدُ', close: true },
      { at: 15490, text: 'لَمْ يَ', close: false },
      { at: 16690, text: 'لَمْ يَلِدْ', close: false },
      { at: 17930, text: 'لَمْ يَلِدْ وَلَمْ يُرْ', close: false },
      { at: 19130, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', close: false },
      { at: 19830, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', close: true },
    ],
  },
  {
    name: 'abdurrahmaansudais-001-001|skipverse2',
    reader: 'professional',
    about: '1:2 left out (its audio removed)',
    from: { surah: 1, verse: 1 },
    recited: [
      [1, 1],
      [1, 3],
      [1, 4],
      [1, 5],
    ],
    passes: [
      { at: 1490, text: 'بِسْمِ اللَّهِ', close: false },
      { at: 2710, text: 'بِسْمِ اللَّهِ الرَّحْمَنِ', close: false },
      { at: 3930, text: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 5090, text: 'الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 6290, text: 'الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 7490, text: 'الرَّحْمَنِ الرَّحِيمِ', close: false },
      { at: 8750, text: 'الرَّحْمَنِ الرَّحِيمِ نَالِكِ يَوْمِ الدِّينِ', close: false },
      { at: 9950, text: 'الرَّحْمَنِ الرَّحِيمِ نَالِكِ يَوْمِ الدِّينِ', close: false },
      { at: 11190, text: 'الرَّحْمَنِ الرَّحِيمِ نَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ', close: false },
      { at: 12410, text: 'الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ', close: false },
      { at: 13630, text: 'الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', close: false },
      { at: 14830, text: 'الرَّحْمَنِ الرَّحِيمِ نَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', close: true },
    ],
  },
  {
    name: 'abdulbasitmurattal-114-001~tartil|orig',
    reader: 'professional',
    about:
      'An-Nas by Abdulbasit slowed to tartil (x0.7, 2-4 s between verses, D79): the held alif of « ٱلنَّاسِ » read « النار » twice',
    from: { surah: 114, verse: 1 },
    recited: [
      [114, 1],
      [114, 2],
      [114, 3],
      [114, 4],
    ],
    passes: [
      { at: 2290, text: 'قُلْ أَعُوذٌ', close: false },
      { at: 3110, text: 'قُلْ أَعُوذُ بِرَجْلٍ', close: false },
      { at: 3910, text: 'قُلْ أَعُوذُ بِرَبِّي', close: false },
      { at: 4730, text: 'قُلْ أَعُوذُ بِرَبِّ النَّارِ', close: false },
      { at: 5530, text: 'قُلْ أَعُوذُ بِرَبِّ النَّارِ', close: false },
      { at: 6330, text: 'قُلْ أَعُوذُ بِرَبِّ النَّارِ', close: false },
      { at: 7130, text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', close: true },
      { at: 13070, text: 'مَلِكِينَ', close: false },
      { at: 13870, text: 'مَلِكِينَ', close: false },
      { at: 14670, text: 'مَلِكِنَّا', close: false },
      { at: 15490, text: 'مَلِكِ النَّاسِ', close: false },
      { at: 16290, text: 'مَلِكِ النَّاسِ', close: true },
      { at: 19770, text: 'إِلَى', close: false },
      { at: 20570, text: 'إِلَهِ', close: false },
      { at: 21370, text: 'إِلَهٍ', close: false },
      { at: 22190, text: 'إِلَهِ النَّارِ', close: false },
      { at: 22990, text: 'إِلَهِ النَّادِ', close: false },
      { at: 23790, text: 'إِلَهِ النَّاسِ', close: true },
      { at: 29370, text: 'مِنْ', close: false },
      { at: 30190, text: 'مِنْ شَرٍّ', close: false },
      { at: 31010, text: 'مِنْ شَرِّ الْوَتَادِ', close: false },
      { at: 31810, text: 'مِنْ شَرِّ الْوَسْوَى', close: false },
      { at: 32610, text: 'مِنْ شَرِّ الْوَسْوَاسِ', close: false },
      { at: 33430, text: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَمِرِينَ', close: false },
      { at: 34230, text: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّ', close: false },
      { at: 35030, text: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّارِ', close: false },
      { at: 35830, text: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', close: false },
      { at: 36430, text: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', close: true },
    ],
  },
];
