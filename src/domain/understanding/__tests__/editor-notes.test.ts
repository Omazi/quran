import shared from '../__fixtures__/editor-notes-cases.json';
import { withoutEditorNotes } from '../editor-notes';

// Short excerpts of the real files of the Release `data-ibn-kathir-ar-v1` (Ibn Kathir, Tafsir
// Center), quoted as they are stored, with the place they come from; the notes are those of the
// printed edition's editor, quoted only to test that they are taken out (D130).

describe('withoutEditorNotes: the notes of the editor taken out of the text (D130)', () => {
  it('takes out a note between « ¬ » and « ¥ », and the space before a punctuation mark (103:1)', () => {
    expect(withoutEditorNotes('مسيلمة الكذاب [لعنه الله] ¬زيادة من (حم).¥، [وذلك')).toBe(
      'مسيلمة الكذاب [لعنه الله]، [وذلك',
    );
  });

  it('leaves one space between two words (1:1)', () => {
    expect(
      withoutEditorNotes(
        'قال الإمام ¬ساقط من (ل).¥ [(العلم) ¬كذا في (ج) و (ع) و (ى) ووقع في (ز) و (ك) و (ن) و (هـ): "العالم".¥ الحبر العابد]',
      ),
    ).toBe('قال الإمام [(العلم) الحبر العابد]');
  });

  it('follows a note over a line break: the author’s words around it stay one line (2:44)', () => {
    expect(
      withoutEditorNotes(
        '[وروى ابن ¬ساقط من (ك).\r\nفي "تاريخ دمشق" (ج 17/ ق 867).¥ عساكر في "ترجمة الوليد بن عقبة"',
      ),
    ).toBe('[وروى ابن عساكر في "ترجمة الوليد بن عقبة"');
  });

  it('leaves no space at the start or the end of a line (1:1)', () => {
    expect(
      withoutEditorNotes(
        'ولا يراه الشيطان] ¬ساقط من (ن).¥.\r\n\r\n¬هذا الفصل إلى آخر بيتي المتنبي ساقط من (ز) و (ع).¥ فصل\r\nوالاستعاذة',
      ),
    ).toBe('ولا يراه الشيطان].\r\n\r\nفصل\r\nوالاستعاذة');
    expect(
      withoutEditorNotes(
        'سُورَةُ الفَاتِحَةِ ¬كذا في الأصول، وفي (ز): "فاتحة الكتاب".¥ (بسم الله الرحمن الرحيم) ¬من (ن).¥\r\n[يقال لها: الفاتحة',
      ),
    ).toBe('سُورَةُ الفَاتِحَةِ (بسم الله الرحمن الرحيم)\r\n[يقال لها: الفاتحة');
  });

  it('takes out the note calls left in the text: after a bracket, a parenthesis or quotes (1:1, 114:6)', () => {
    expect(withoutEditorNotes('الحبر العابد] (2) أبو محمد عبد الرحمن بن أبي حاتم')).toBe(
      'الحبر العابد] أبو محمد عبد الرحمن بن أبي حاتم',
    );
    expect(withoutEditorNotes('وهل فيكم (من) (2) يقرأ سورة آل عمران؟')).toBe(
      'وهل فيكم (من) يقرأ سورة آل عمران؟',
    );
    expect(withoutEditorNotes('الذي ردَّ كيده إلى الوسوسة" (1).\r\nورواه أبو داود')).toBe(
      'الذي ردَّ كيده إلى الوسوسة".\r\nورواه أبو داود',
    );
  });

  it('takes out a call that opens a line before a bracket (2:1), or ends a sentence (1:1)', () => {
    expect(withoutEditorNotes('و {المص (1)}] ¬ساقط من (ز).¥.\r\n(19) [وخمسة، مثل:')).toBe(
      'و {المص (1)}].\r\n[وخمسة، مثل:',
    );
    expect(withoutEditorNotes('فهو من باب ما توافقت فيه اللغات (1).\r\nسُورَةُ الفَاتِحَةِ')).toBe(
      'فهو من باب ما توافقت فيه اللغات.\r\nسُورَةُ الفَاتِحَةِ',
    );
  });

  it('keeps the numbers that are not calls: verses of the Quran, « رقم (15) » (21:101, 77:24; 2:1 above)', () => {
    const verses = 'الْحُسْنَى أُولَئِكَ عَنْهَا مُبْعَدُونَ(101)\r\nوقوله: {إِنّ';
    expect(withoutEditorNotes(verses)).toBe(verses);
    const reference = 'سبق بيانه في الآية رقم (15) (ونص كلامه هناك هو: أي: ويل لهم';
    expect(withoutEditorNotes(reference)).toBe(reference);
  });

  it('takes out the call « [*] » of a note of the preparer of the digital edition (10:79)', () => {
    expect(
      withoutEditorNotes(
        '{وَأُلْقِيَ السَّحَرَةُ سَاجِدِينَ (120) ¬من هنا يُستأنف الأصل.  [*] قال مُعِدُّ الكتاب للشاملة: بالمطبوع: (الشعراء)، والذي في الشعراء {فَأُلْقِيَ. . . .}¥ قَالُوا آمَنَّا بِرَبِّ الْعَالَمِينَ (121) رَبِّ مُوسَى وَهَارُونَ (122)} [الأعراف] [*] فظن فرعون',
      ),
    ).toBe(
      '{وَأُلْقِيَ السَّحَرَةُ سَاجِدِينَ (120) قَالُوا آمَنَّا بِرَبِّ الْعَالَمِينَ (121) رَبِّ مُوسَى وَهَارُونَ (122)} [الأعراف] فظن فرعون',
    );
  });

  it('turns the web markup into what it means: <br> a line break, &nbsp; a space (3:61, 3:77, 61:10)', () => {
    expect(withoutEditorNotes('وسلم -.<br>فانطلق الوفد')).toBe('وسلم -.\r\nفانطلق الوفد');
    expect(withoutEditorNotes('فلنذكر منها&nbsp;<br>ما تيسر:<br>(الحديث')).toBe(
      'فلنذكر منها\r\nما تيسر:\r\n(الحديث',
    );
    expect(withoutEditorNotes('أَلِيمٍ (10)}&nbsp; ثم فسر')).toBe('أَلِيمٍ (10)} ثم فسر');
  });
});

describe('withoutEditorNotes: signs that do not pair up (D130, the rule of last resort)', () => {
  it('drops a lone sign written inside parentheses, never the words around it (1:1, 2:58)', () => {
    expect(
      withoutEditorNotes(
        '[وحُكي (فخر الدين) ¬من (ج) و (ك) و (ل).¥ (¬ الرازي) (2) عن بعضهم (أنه ذهب إلى) ¬ساقط من (ن).¥ أن اسم الله',
      ),
    ).toBe('[وحُكي (فخر الدين) (الرازي) عن بعضهم (أنه ذهب إلى) أن اسم الله');
    expect(
      withoutEditorNotes(
        'أنها بيت المقدس] (¬).\r\n(وكان ¬(في (ز) و (ك) و (ن): "وهذا كان". وفي (هـ): "وهذا".¥ هذا) لما خرجوا',
      ),
    ).toBe('أنها بيت المقدس].\r\n(وكان هذا) لما خرجوا');
  });

  it('hides a note left open up to the end of the text, and says so with « […] » (3:90)', () => {
    expect(
      withoutEditorNotes(
        'هكذا رواه، وإسناده جيد ¬حكم عليه الحافظ ابن كثير بجودة إسناده، وهو إسناد الطبري المتقدم عن ابن عباس.',
      ),
    ).toBe('هكذا رواه، وإسناده جيد […]');
  });

  it('ends a note left open where the next note opens, hides the rest of the sentence that may hang on it, marks it « […] » (19:56)', () => {
    expect(
      withoutEditorNotes(
        'قال: السماء الرابعة ¬أخرجه الثوري بسنده ومتنه، وسنده صحيح موافق للحديث الصحيح المتقدم في بداية تفسير سورة الإسراء، وقال العوفي، عن ابن عباس: {وَرَفَعْنَاهُ مَكَانًا عَلِيًّا (57)} قال: رفع إلى السماء السادسة فمات بها ¬أخرجه الطبري بسند ضعيف من طريق العوفي به.¥، وهكذا قال الضحاك بن مزاحم ¬أخرجه البستي بسند حسن من طريق عبيد بن سليمان، وهو مخالف لما في الصحيحين أنه في السماء الرابعة.¥.\r\nوقال الحسن وغيره في قوله:',
      ),
    ).toBe('قال: السماء الرابعة […].\r\nوقال الحسن وغيره في قوله:');
  });

  it('hides what comes before a closing sign without an opening one, back to the line start, marked « […] »', () => {
    // [FIXTURE] no such sign in data-ibn-kathir-ar-v1; the rule is written for a later file.
    expect(withoutEditorNotes('أ.\r\nب ج¥ د ¬هـ¥ و')).toBe('أ.\r\n[…] د و');
  });
});

describe('withoutEditorNotes: what it leaves alone', () => {
  it('gives back a text with nothing to take out exactly as it is', () => {
    const plain = 'وقال الشافعي -رَحِمَهُ اللهُ-: لو تدبر الناس هذه السورة، لوسعتهم.\r\n\r\n***\r\nآخر';
    expect(withoutEditorNotes(plain)).toBe(plain);
  });

  it('changes nothing the second time (a file already without notes reads the same)', () => {
    const once = withoutEditorNotes(
      'الحبر العابد] ¬ساقط من (ل).¥ (2) (3) أبو محمد ¬من (ن).¥.<br>&nbsp;قال',
    );
    expect(once).toBe('الحبر العابد] أبو محمد.\r\nقال');
    expect(withoutEditorNotes(once)).toBe(once);
  });
});

describe('withoutEditorNotes: the same text as the tool that writes the files without notes', () => {
  it.each(shared.cases)('$source', ({ source, expected }) => {
    // tools/understanding-data/test_without_notes.py runs the very same cases.
    expect(withoutEditorNotes(source)).toBe(expected);
    expect(withoutEditorNotes(expected)).toBe(expected);
  });
});
