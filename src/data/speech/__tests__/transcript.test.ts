import { createTranscriptStabilizer, whisperWords } from '../transcript';

describe('whisperWords', () => {
  it('splits what Whisper wrote into Arabic words, keeping their vowels', () => {
    // Whisper tiny, fine-tuned on the Quran, on 36:1–2 (measured, D42).
    expect(whisperWords(' يس وَالْقُرْآنِ الْحَكِيمِ ')).toEqual(['يس', 'وَالْقُرْآنِ', 'الْحَكِيمِ']);
  });

  it('drops what is not Arabic: punctuation, Latin words, bracketed sound labels', () => {
    expect(whisperWords('[Music] قُلْ، هُوَ (applause) اللَّهُ. أَحَدٌ!')).toEqual([
      'قُلْ',
      'هُوَ',
      'اللَّهُ',
      'أَحَدٌ',
    ]);
    expect(whisperWords('♪ ... Thank you.')).toEqual([]);
  });

  it('cuts a word that Whisper repeats in a loop down to two', () => {
    expect(whisperWords('اللَّهُ اللَّهُ اللَّهُ اللَّهُ اللَّهُ أَحَدٌ')).toEqual(['اللَّهُ', 'اللَّهُ', 'أَحَدٌ']);
    // 89:21 repeats a word twice: that stays.
    expect(whisperWords('دَكًّا دَكًّا')).toEqual(['دَكًّا', 'دَكًّا']);
  });
});

describe('createTranscriptStabilizer', () => {
  const words = (text: string) => text.split(' ');

  it('gives a word only once two passes in a row agree on it', () => {
    const stabilizer = createTranscriptStabilizer();
    expect(stabilizer.update(words('قل هو'))).toEqual([]);
    expect(stabilizer.update(words('قل هو الله'))).toEqual(['قل', 'هو']);
    expect(stabilizer.update(words('قل هو الله أحد'))).toEqual(['الله']);
  });

  it('never gives a word twice, and never takes one back', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قل هو الله'));
    expect(stabilizer.update(words('قل هو الله'))).toEqual(['قل', 'هو', 'الله']);
    // A later pass changes its mind about words already given: nothing more is given for them.
    expect(stabilizer.update(words('قال هو الله أحد'))).toEqual([]);
    expect(stabilizer.update(words('قال هو الله أحد'))).toEqual(['أحد']);
  });

  it('waits while two passes disagree on the next word', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('الحمد لله رب'));
    expect(stabilizer.update(words('الحمد لله ربي العالمين'))).toEqual(['الحمد', 'لله']);
    expect(stabilizer.update(words('الحمد لله رب العالمين'))).toEqual([]);
    expect(stabilizer.update(words('الحمد لله رب العالمين'))).toEqual(['رب', 'العالمين']);
  });

  it('compares words by their letters, not their vowels', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قُلْ هُوَ'));
    expect(stabilizer.update(words('قل هو اللَّهُ'))).toEqual(['قل', 'هو']);
  });

  it('gives every remaining word of the last pass when the phrase closes, then starts afresh', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قل هو'));
    stabilizer.update(words('قل هو الله'));
    expect(stabilizer.close(words('قل هو الله أحد'))).toEqual(['الله', 'أحد']);
    expect(stabilizer.update(words('الله الصمد'))).toEqual([]);
    expect(stabilizer.update(words('الله الصمد'))).toEqual(['الله', 'الصمد']);
  });
  it('finds the words already given by their letters when Whisper drops the start of the phrase (D68)', () => {
    // as-Sudais, Al-Fatiha (FOLLOW_RECORDINGS): the reading after « بسم الله الرحمن الرحيم » left
    // the basmala out. Counted by position, the next word given was « العالمين »: four words lost.
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('بسم الله'));
    expect(stabilizer.update(words('بسم الله الرحمن'))).toEqual(['بسم', 'الله']);
    expect(stabilizer.update(words('بسم الله الرحمن الرحيم'))).toEqual(['الرحمن']);
    expect(stabilizer.update(words('الحمد لله'))).toEqual([]);
    expect(stabilizer.update(words('الحمد لله رب العال'))).toEqual(['الحمد', 'لله']);
    expect(stabilizer.update(words('الحمد لله رب العالمين'))).toEqual(['رب']);
    expect(stabilizer.update(words('الحمد لله رب العالمين الرحمن'))).toEqual(['العالمين']);
  });

  it('places the words given at their first place, not at a later word spelled the same (D68)', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('بسم الله الرحمن الرحيم'));
    stabilizer.update(words('بسم الله الرحمن الرحيم'));
    const later = 'بسم الله الرحمن الرحيم الحمد لله رب العالمين الرحمن الرحيم';
    stabilizer.update(words(later));
    expect(stabilizer.update(words(later))).toEqual(words('الحمد لله رب العالمين الرحمن الرحيم'));
  });

  it('closes the phrase with the words after those given, wherever the reading puts them (D68)', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قل هو الله'));
    stabilizer.update(words('قل هو الله'));
    expect(stabilizer.close(words('هو الله أحد'))).toEqual(['أحد']);
  });

  it('tells the words of the latest reading that are not given yet (D68)', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قل هو'));
    expect(stabilizer.unconfirmed()).toEqual(['قل', 'هو']);
    stabilizer.update(words('قل هو الله'));
    expect(stabilizer.unconfirmed()).toEqual(['الله']);
    stabilizer.update(words('هو الله أحد'));
    expect(stabilizer.unconfirmed()).toEqual(['أحد']);
    stabilizer.close(words('قل هو الله أحد'));
    expect(stabilizer.unconfirmed()).toEqual([]);
  });
  it('finds a word given when a later reading cuts it in two, or joins two of them (D68)', () => {
    // 114:1, noise at 10 dB (voice bench, listening): « مِنَّاسٍ » given, then read « مِنْ نَاسٍ ».
    // Taken for two new words, « من » was given again and the passage was no longer found.
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('مناس'));
    stabilizer.update(words('مناس ملكين'));
    stabilizer.update(words('مناس ملكنة'));
    expect(stabilizer.update(words('من ناس ملك الناس'))).toEqual([]);
    expect(stabilizer.update(words('من ناس ملك الناس إله'))).toEqual(['ملك', 'الناس']);
    const joined = createTranscriptStabilizer();
    joined.update(words('يا أيها'));
    joined.update(words('يا أيها'));
    joined.update(words('ياأيها الناس'));
    expect(joined.update(words('ياأيها الناس اتقوا'))).toEqual(['الناس']);
  });
});

describe('createTranscriptStabilizer, following a recitation (D79)', () => {
  const words = (text: string) => text.split(' ');
  const following = () => createTranscriptStabilizer({ lastWordWaitsForMore: true });

  it('does not give the last word heard on two readings that agree: a held vowel read twice is no proof', () => {
    // Abdulbasit, 114:1 slowed to tartil (follow bench): « ٱلنَّاسِ », its alif held (madd), was read
    // « النار » by two readings in a row, given, and the real « الناس » then lit the next verse.
    const stabilizer = following();
    stabilizer.update(words('قل أعوذ برب النار'));
    expect(stabilizer.update(words('قل أعوذ برب النار'))).toEqual(['قل', 'أعوذ', 'برب']);
    expect(stabilizer.update(words('قل أعوذ برب الناس'))).toEqual([]);
    expect(stabilizer.close(words('قل أعوذ برب الناس'))).toEqual(['الناس']);
  });

  it('gives a word two readings agree on once the newer one heard a word after it', () => {
    const stabilizer = following();
    expect(stabilizer.update(words('قل هو'))).toEqual([]);
    expect(stabilizer.update(words('قل هو الله'))).toEqual(['قل', 'هو']);
    expect(stabilizer.update(words('قل هو الله'))).toEqual([]);
    expect(stabilizer.update(words('قل هو الله أحد'))).toEqual(['الله']);
  });

  it('shows the last word held back among the words not given yet', () => {
    const stabilizer = following();
    stabilizer.update(words('برب النار'));
    stabilizer.update(words('برب النار'));
    expect(stabilizer.unconfirmed()).toEqual(['النار']);
  });

  it('still gives every remaining word when the phrase closes', () => {
    const stabilizer = following();
    stabilizer.update(words('ملك الناس'));
    stabilizer.update(words('ملك الناس'));
    expect(stabilizer.close(words('ملك الناس'))).toEqual(['الناس']);
  });

  it('keeps the rule of two readings for the passage search (the default)', () => {
    const stabilizer = createTranscriptStabilizer();
    stabilizer.update(words('قل هو الله'));
    expect(stabilizer.update(words('قل هو الله'))).toEqual(['قل', 'هو', 'الله']);
  });

  it('gives nothing for an empty reading, held back or not', () => {
    const stabilizer = following();
    expect(stabilizer.update([])).toEqual([]);
    expect(stabilizer.update([])).toEqual([]);
    expect(stabilizer.unconfirmed()).toEqual([]);
  });
});
