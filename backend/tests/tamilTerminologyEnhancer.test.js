'use strict';

const {
  GRAMMAR_TERMS,
  VOCABULARY_TERMS,
  enhanceTamilTranslation,
} = require('../src/services/tamilTerminologyEnhancer');
const {
  createTamilTranslationService,
} = require('../src/services/tamilTranslationService');

describe('Tamil terminology enhancer (deterministic, context-aware)', () => {
  test('applies curated isolated grammar terms only in grammar contexts and preserves punctuation', () => {
    const cases = [
      ['Subject', 'பொருள்', 'எழுவாய்'],
      ['Object', 'பொருள்', 'செயப்படுபொருள்'],
      ['Pronoun', 'உச்சரிப்பு', 'பிரதிபெயர்'],
      ['Adjective', 'பெயர்ச்சொல்', 'உரிச்சொல்'],
      ['Adverb', 'வினைச்சொல்', 'வினையடை'],
      ['Preposition', 'முன்நிபந்தனை', 'முன்னிடைச்சொல்'],
      ['Conjunction', 'இணைத்தல்', 'இணைப்புச் சொல்'],
      ['Interjection', 'இடைமறிப்பு', 'வியப்புச்சொல்'],
      ['Tense', 'பதற்றம்.', 'காலம்.'],
      ['Present tense', 'தற்போதைய பதற்றம்', 'நிகழ்காலம்'],
      ['Past tense', 'கடந்த கால நிலை', 'இறந்தகாலம்'],
      ['Future tense', 'எதிர்கால பதற்றம்', 'எதிர்காலம்'],
      ['Simple present', 'எளிய பரிசு', 'எளிய நிகழ்காலம்'],
      ['Present continuous', 'தற்போதைய தொடர்ச்சியான', 'நிகழ்காலத் தொடர்வினை'],
      ['Present perfect', 'சரியான முறையில் வழங்கவும்', 'நிகழ்கால நிறைவு'],
      ['Active voice', 'செயலில் குரல்', 'செயப்பாட்டு வினை'],
      ['Passive voice', 'செயலற்ற குரல்.', 'செயப்படுபொருள் வினை.'],
      ['Direct speech', 'நேரடி பேச்சு', 'நேரடிப் பேச்சு'],
      ['Indirect speech', 'மறைமுக பேச்சு', 'மறைமுகப் பேச்சு'],
      ['Singular', 'ஒற்றை', 'ஒருமை'],
      ['Plural', 'பன்மை', 'பன்மை'],
      ['Clause', 'பிரிவு', 'உட்பிரிவு'],
      ['Phrase', 'சொற்றொடர்', 'சொற்றொடர்'],
      ['Sentence', 'வாக்கியம்', 'வாக்கியம்'],
      ['Predicate', 'முன்கணிப்பு', 'பயனிலை'],
      ['Auxiliary verb', 'துணை வினைச்சொல்', 'துணை வினைச்சொல்'],
    ];

    for (const [source, modelOutput, expected] of cases) {
      expect(enhanceTamilTranslation({
        sourceText: source,
        translatedText: modelOutput,
        context: 'grammar_title',
      })).toBe(expected);
    }

    // Grammar terms do not apply in vocabulary or general contexts.
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
      context: 'vocab_word',
    })).toBe('பொருள்');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
      context: 'general',
    })).toBe('பொருள்');
    expect(enhanceTamilTranslation({
      sourceText: 'Subject',
      translatedText: 'பொருள்',
    })).toBe('பொருள்');
  });

  test('applies curated isolated vocabulary terms only in vocabulary contexts', () => {
    const cases = [
      ['Meaning', 'அர்த்தம்.', 'அர்த்தம்.'],
      ['Definition', 'வரையறை', 'வரையறை'],
      ['Synonym', 'ஒத்த சொல்', 'ஒத்த சொல்'],
      ['Antonym', 'எதிர்ப்பெயர்', 'எதிர்ச்சொல்'],
      ['Pronunciation', 'உச்சரிப்பு', 'உச்சரிப்பு'],
      ['Example sentence', 'உதாரண வாக்கியம்', 'உதாரண வாக்கியம்'],
      ['Context', 'சூழல்', 'சூழல்'],
      ['Idiom', 'பழமொழி', 'மரபுத் தொடர்'],
      ['Phrase', 'சொற்றொடர்', 'சொற்றொடர்'],
      ['Phrasal verb', 'சொற்றொடர் வினைச்சொல்', 'சொற்றொடர் வினை'],
      ['Vocabulary', 'சொற்களஞ்சியம்', 'சொற்களஞ்சியம்'],
      ['Word formation', 'வார்த்தை உருவாக்கம்', 'சொல் உருவாக்கம்'],
    ];

    for (const [source, modelOutput, expected] of cases) {
      expect(enhanceTamilTranslation({
        sourceText: source,
        translatedText: modelOutput,
        context: 'vocab_word',
      })).toBe(expected);
    }

    expect(enhanceTamilTranslation({
      sourceText: 'Idiom',
      translatedText: 'பழமொழி',
      context: 'grammar_title',
    })).toBe('பழமொழி');
  });

  test('leaves uncertain terms (modal verb, expression) as provider output pending review', () => {
    expect(GRAMMAR_TERMS['modal verb'].apply).toBe(false);
    expect(VOCABULARY_TERMS.expression.apply).toBe(false);
    expect(enhanceTamilTranslation({
      sourceText: 'Modal verb',
      translatedText: 'மாதிரி வினைச்சொல்',
      context: 'grammar_title',
    })).toBe('மாதிரி வினைச்சொல்');
    expect(enhanceTamilTranslation({
      sourceText: 'Expression',
      translatedText: 'வெளிப்பாடு',
      context: 'vocab_word',
    })).toBe('வெளிப்பாடு');
  });

  test('corrects subject/predicate sentences and avoids the thing/object collision', () => {
    expect(enhanceTamilTranslation({
      sourceText: 'Every sentence has a subject and a predicate.',
      translatedText: 'ஒவ்வொரு வாக்கியத்திற்கும் ஒரு பொருள் மற்றும் ஒரு முன்னறிவிப்பு உள்ளது.',
      context: 'grammar_explanation',
    })).toBe('ஒவ்வொரு வாக்கியத்திற்கும் ஒரு எழுவாய் மற்றும் ஒரு பயனிலை உள்ளது.');

    expect(enhanceTamilTranslation({
      sourceText: 'The predicate tells what the subject does or is.',
      translatedText: 'பொருள் என்ன செய்கிறது அல்லது என்ன என்பதை முன்கணிப்பு கூறுகிறது.',
      context: 'grammar_explanation',
    })).toBe('எழுவாய் என்ன செய்கிறது அல்லது என்ன என்பதை பயனிலை கூறுகிறது.');

    // "thing" also renders as பொருள்; collision must keep the noun definition intact.
    const nounSentence = 'A noun names a person, place, thing, or idea.';
    const nounOutput = 'ஒரு பெயர்ச்சொல் ஒரு நபர், இடம், பொருள் அல்லது யோசனையை பெயரிட்டுள்ளது.';
    expect(enhanceTamilTranslation({
      sourceText: nounSentence,
      translatedText: nounOutput,
      context: 'grammar_rule',
    })).toBe(nounOutput);

    // General context remains untouched for ambiguous uses (email subject).
    const ambiguous = 'மின்னஞ்சலின் பொருள் ஒரு புதிய திட்டமாகும்.';
    expect(enhanceTamilTranslation({
      sourceText: 'The subject of the email was a new project.',
      translatedText: ambiguous,
      context: 'general',
    })).toBe(ambiguous);
  });

  test('splits multi-sentence paragraphs and corrects only aligned affected sentences', () => {
    const source = 'A noun names a person, place, thing, or idea. Pronouns take the place of nouns. A complete sentence needs a subject and a predicate.';
    const modelOutput = 'ஒரு பெயர்ச்சொல் ஒரு நபர், இடம், பொருள் அல்லது யோசனையை பெயரிட்டுள்ளது. உச்சரிப்புகள் பெயர்ச்சொற்களின் இடத்தைப் பெறுகின்றன. ஒரு முழுமையான வாக்கியத்திற்கு ஒரு பொருள் மற்றும் ஒரு முன்னறிவிப்பு தேவைப்படுகிறது.';
    expect(enhanceTamilTranslation({
      sourceText: source,
      translatedText: modelOutput,
      context: 'grammar_rule',
    })).toBe(
      'ஒரு பெயர்ச்சொல் ஒரு நபர், இடம், பொருள் அல்லது யோசனையை பெயரிட்டுள்ளது. பிரதிபெயர்கள் பெயர்ச்சொற்களின் இடத்தைப் பெறுகின்றன. ஒரு முழுமையான வாக்கியத்திற்கு ஒரு எழுவாய் மற்றும் ஒரு பயனிலை தேவைப்படுகிறது.'
    );

    // If sentence counts disagree, sentence-level rules are skipped safely.
    const mismatched = 'ஒரு பொருள். இன்னும் ஒரு பொருள். மூன்றாவது வாக்கியம்.';
    expect(enhanceTamilTranslation({
      sourceText: 'A complete sentence needs a subject and a predicate.',
      translatedText: mismatched,
      context: 'grammar_rule',
    })).toBe(mismatched);
  });

  test('corrects observed vocabulary and grammar terminology phrases without partial-word damage', () => {
    expect(enhanceTamilTranslation({
      sourceText: 'An idiom is a phrase whose meaning cannot be understood from the individual words alone.',
      translatedText: 'ஒரு முட்டாள்தனம் என்பது ஒரு சொற்றொடரின் அர்த்தத்தை தனிப்பட்ட சொற்களிலிருந்து மட்டும் புரிந்து கொள்ள முடியாது.',
      context: 'vocab_meaning',
    })).toBe('ஒரு மரபுத் தொடர் என்பது ஒரு சொற்றொடரின் அர்த்தத்தை தனிப்பட்ட சொற்களிலிருந்து மட்டும் புரிந்து கொள்ள முடியாது.');

    expect(enhanceTamilTranslation({
      sourceText: 'An antonym is a word that means the opposite of another word.',
      translatedText: 'எதிர்ப்பெயர் என்பது மற்றொரு வார்த்தைக்கு எதிரானது என்று பொருள்படும் ஒரு சொல்.',
      context: 'vocab_meaning',
    })).toBe('எதிர்ச்சொல் என்பது மற்றொரு வார்த்தைக்கு எதிரானது என்று பொருள்படும் ஒரு சொல்.');

    expect(enhanceTamilTranslation({
      sourceText: 'A phrasal verb is a verb combined with a preposition or adverb that creates a new meaning.',
      translatedText: 'ஒரு சொற்றொடர் வினைச்சொல் என்பது ஒரு புதிய அர்த்தத்தை உருவாக்கும் ஒரு முன்னுரை அல்லது வினைச்சொல்லுடன் இணைந்த வினைச்சொல் ஆகும்.',
      context: 'vocab_meaning',
    })).toBe('ஒரு சொற்றொடர் வினை என்பது ஒரு புதிய அர்த்தத்தை உருவாக்கும் ஒரு முன்னிடைச்சொல் அல்லது வினையடையுடன் இணைந்த வினைச்சொல் ஆகும்.');

    // Partial-word protection: "பொருள்கள்" must not match "பொருள்".
    const partial = 'பொருள்கள் ஒரு அகநிலை சோதனைக்கு உட்படுத்தப்பட்டன.';
    expect(enhanceTamilTranslation({
      sourceText: 'The objects were subjected to a subjective test.',
      translatedText: partial,
      context: 'grammar_rule',
    })).toBe(partial);
  });

  test('handles adjective/adverb collisions and registers only intended occurrences', () => {
    expect(enhanceTamilTranslation({
      sourceText: 'An adjective describes a noun or a pronoun.',
      translatedText: 'ஒரு பெயர்ச்சொல் ஒரு பெயர்ச்சொல் அல்லது பிரதிபெயரை விவரிக்கிறது.',
      context: 'grammar_rule',
    })).toBe('ஒரு உரிச்சொல் ஒரு பெயர்ச்சொல் அல்லது பிரதிபெயரை விவரிக்கிறது.');

    expect(enhanceTamilTranslation({
      sourceText: 'An adverb describes a verb, an adjective, or another adverb.',
      translatedText: 'வினைச்சொல் என்பது வினைச்சொல், பெயர்ச்சொல் அல்லது மற்றொரு வினைச்சொல்லை விவரிக்கிறது.',
      context: 'grammar_rule',
    })).toBe('வினையடை என்பது வினைச்சொல்லை, உரிச்சொல்லை அல்லது மற்றொரு வினையடையை விவரிக்கிறது.');
  });

  test('preserves punctuation, numbers, proper nouns, code-like ASCII, and restores placeholders', () => {
    const source = 'Use `x = 5` in the example and run `console.log(x)` to print the value.';
    const modelOutput = 'எடுத்துக்காட்டில் `x = 5` ஐப் பயன்படுத்தி, `console.log(x)` ஐ இயக்கி 5 மதிப்பை அச்சிடவும்!';
    const enhanced = enhanceTamilTranslation({
      sourceText: source,
      translatedText: modelOutput,
      context: 'grammar_rule',
    });
    expect(enhanced).toBe(modelOutput);
    expect(enhanced).toContain('`x = 5`');
    expect(enhanced).toContain('`console.log(x)`');
    expect(enhanced).toContain('5');
    expect(enhanced).toContain('!');
    expect(enhanced).not.toMatch(/\uE000|\uE001/);

    const improper = enhanceTamilTranslation({
      sourceText: 'Every sentence has a subject and a predicate.',
      translatedText: 'ஒவ்வொரு வாக்கியத்திற்கும் ஒரு பொருள் மற்றும் ஒரு முன்னறிவிப்பு உள்ளது.',
      context: 'grammar_explanation',
    });
    expect(improper).not.toMatch(/\uE000|\uE001/);
    // Idempotent on an already enhanced output.
    expect(enhanceTamilTranslation({
      sourceText: 'Every sentence has a subject and a predicate.',
      translatedText: improper,
      context: 'grammar_explanation',
    })).toBe(improper);
  });

  test('returns provider output unchanged on malformed input or unexpected errors', () => {
    expect(enhanceTamilTranslation()).toBeUndefined();
    expect(enhanceTamilTranslation({ sourceText: null, translatedText: 'x', context: 'grammar_rule' })).toBe('x');
    expect(enhanceTamilTranslation({ sourceText: 'Tense', translatedText: '', context: 'grammar_title' })).toBe('');
    expect(enhanceTamilTranslation({
      sourceText: 'Tense',
      translatedText: 'பதற்றம்.',
      context: 'not-a-context',
    })).toBe('பதற்றம்.');
  });
});

describe('tamilTranslationService integration with terminology enhancer', () => {
  function makeProvider(modelOutputFor) {
    const calls = [];
    const provider = {
      id: 'google-cloud-translation-advanced',
      version: 'v3',
      calls,
      isConfigured: () => true,
      async translate(text, options) {
        calls.push({ text, options });
        return { translatedText: await modelOutputFor(text, options, calls.length) };
      },
    };
    return provider;
  }

  test('enhances after provider, preserves provider call contract, caches enhanced output by context', async () => {
    const provider = makeProvider((text) => (text === 'Tense' ? 'பதற்றம்.' : 'பொருள்'));
    const service = createTamilTranslationService({ provider });

    const grammar = await service.translateText({ text: 'Tense', context: 'grammar_title' });
    expect(grammar).toMatchObject({
      language: 'ta',
      text: 'காலம்.',
      cached: false,
    });
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toEqual({
      text: 'Tense',
      options: { sourceLanguage: 'en', targetLanguage: 'ta' },
    });
    expect(JSON.stringify(provider.calls[0])).not.toMatch(/grammar_title/);

    const cached = await service.translateText({ text: '  Tense  ', context: 'grammar_title' });
    expect(cached.cached).toBe(true);
    expect(cached.text).toBe('காலம்.');
    expect(provider.calls).toHaveLength(1);

    const general = await service.translateText({ text: 'Tense', context: 'general' });
    expect(general.cached).toBe(false);
    expect(general.text).toBe('பதற்றம்.');
    expect(provider.calls).toHaveLength(2);
  });

  test('coalesces concurrent requests and returns the same enhanced result once', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const provider = makeProvider(async () => {
      await gate;
      return 'ஒரு பொருள்.';
    });
    let providerCalls = 0;
    const originalTranslate = provider.translate;
    provider.translate = async (text, options) => {
      providerCalls += 1;
      return originalTranslate(text, options);
    };
    const service = createTamilTranslationService({ provider });

    const p1 = service.translateText({
      text: 'Every sentence has a subject and a predicate.',
      context: 'grammar_rule',
    });
    const p2 = service.translateText({
      text: 'Every sentence has a subject and a predicate.',
      context: 'grammar_rule',
    });
    release();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(providerCalls).toBe(1);
    expect(r1.text).toBe('ஒரு எழுவாய்.');
    expect(r2.text).toBe('ஒரு எழுவாய்.');
    expect([r1.coalesced, r2.coalesced].filter(Boolean)).toHaveLength(1);
  });

  test('does not cache or alter provider timeout/unavailable error behavior', async () => {
    const provider = makeProvider(() => {
      const err = new Error('timeout');
      err.code = 'TRANSLATION_TIMEOUT';
      throw err;
    });
    const service = createTamilTranslationService({ provider });
    await expect(service.translateText({
      text: 'Every sentence has a subject and a predicate.',
      context: 'grammar_rule',
    })).rejects.toMatchObject({ code: 'TRANSLATION_TIMEOUT' });
    expect(service.getCacheSize()).toBe(0);
  });
});
