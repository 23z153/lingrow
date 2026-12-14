const DailyWord = require('../models/DailyWord');
const VocabularyWord = require('../models/VocabularyWord');
const { syllabifyWord, capitalizeWord } = require('./weakWordService');

const CURATED_WORD_POOL = [
  {
    word: 'Perspicacious',
    partOfSpeech: 'adjective',
    meaning: 'Having a ready insight into and understanding of things; sharp-witted and perceptive.',
    relevancy: 'Essential for academic debates and interview discussions when analyzing complex problems or research findings.',
    example: 'The perspicacious student quickly identified the underlying flaw in the case study.',
    question: {
      prompt: 'During a case study review, Aarav immediately spots a hidden statistical flaw that everyone else missed. Which phrase best describes his observation?',
      options: [
        'A perspicacious observation',
        'A fastidious oversight',
        'An ambiguous assumption',
        'A magnanimous mistake'
      ],
      correctAnswer: 0,
      explanation: '"Perspicacious" means having sharp insight, keen mental perception, and deep understanding.'
    },
  },
  {
    word: 'Magnanimous',
    partOfSpeech: 'adjective',
    meaning: 'Generous or forgiving, especially toward a rival or less powerful person.',
    relevancy: 'Highly valued in leadership and group project dynamics when resolving conflicts with grace.',
    example: 'Despite winning the debate, Ravi was magnanimous and praised his opponent’s strong points.',
    question: {
      prompt: 'After winning the college debate championship, Priya congratulated her runner-up opponent and offered to share her research notes with them. Her behavior is best described as:',
      options: [
        'Pedantic and strict',
        'Magnanimous and noble',
        'Ubiquitous and distant',
        'Ambiguous and silent'
      ],
      correctAnswer: 1,
      explanation: 'Magnanimity refers to noble generosity and gracious forgiveness toward rivals or team members.'
    },
  },
  {
    word: 'Eloquence',
    partOfSpeech: 'noun',
    meaning: 'Fluent, persuasive, and expressive speaking or writing.',
    relevancy: 'Core goal of LinGrow AI! Expressing your thoughts fluently without hesitation during presentations.',
    example: 'Her eloquence during the campus keynote address inspired the entire audience.',
    question: {
      prompt: 'Which sentence best demonstrates the quality of "eloquence" in professional communication?',
      options: [
        'She spoke haltingly with long silences and frequent filler words.',
        'Her articulate speech smoothly persuaded the panel with clear, expressive arguments.',
        'He shouted over everyone else to dominate the room.',
        'The presenter read word-for-word from a text document in a flat monotone.'
      ],
      correctAnswer: 1,
      explanation: 'Eloquence is fluent, articulate, persuasive, and expressive speaking or writing.'
    },
  },
  {
    word: 'Equanimity',
    partOfSpeech: 'noun',
    meaning: 'Mental calmness, composure, and evenness of temper, especially in a difficult situation.',
    relevancy: 'Crucial for viva exams, stressful job interviews, and high-pressure Q&A sessions.',
    example: 'She handled the aggressive interview questions with remarkable equanimity.',
    question: {
      prompt: 'When an interviewer asked a sudden, challenging technical question, Ananya took a calm breath, smiled, and answered logically. She demonstrated:',
      options: [
        'Panic and hesitation',
        'Equanimity under pressure',
        'Hasty defensive posture',
        'Laconian indifference'
      ],
      correctAnswer: 1,
      explanation: 'Equanimity signifies remaining mentally calm, balanced, and composed under high-stress situations.'
    },
  },
  {
    word: 'Fastidious',
    partOfSpeech: 'adjective',
    meaning: 'Very attentive to and concerned about accuracy, detail, and cleanliness.',
    relevancy: 'Key attribute expected in software engineering, research writing, and quality assurance.',
    example: 'The team lead was fastidious about code indentation and documentation standards.',
    question: {
      prompt: 'A senior software reviewer meticulously checks every variable name, boundary condition, and code formatting style before approving a pull request. This reviewer is:',
      options: [
        'Rushed and careless',
        'Fastidious about quality',
        'Indifferent to errors',
        'Ambiguous in feedback'
      ],
      correctAnswer: 1,
      explanation: 'Fastidious describes someone who is extremely thorough, careful, and attentive to accuracy and details.'
    },
  },
  {
    word: 'Ubiquitous',
    partOfSpeech: 'adjective',
    meaning: 'Present, appearing, or found everywhere.',
    relevancy: 'Frequently used in technology & business writing (e.g., "Smartphones have become ubiquitous").',
    example: 'Artificial intelligence tools are rapidly becoming ubiquitous in modern higher education.',
    question: {
      prompt: 'Smartphones, cloud storage, and messaging apps have become so common that almost every college student uses them daily. In modern technology terms, they are:',
      options: [
        'Rare novelties',
        'Ubiquitous tools',
        'Obsolete systems',
        'Perspicacious devices'
      ],
      correctAnswer: 1,
      explanation: 'Ubiquitous means existing or present everywhere at once.'
    },
  },
  {
    word: 'Laconism',
    partOfSpeech: 'noun',
    meaning: 'The practice of using very few words to express an idea effectively; conciseness.',
    relevancy: 'Highly prized in executive summaries, pitch decks, and crisp professional email writing.',
    example: 'The CEO was famous for his laconism, answering complex queries in just one punchy sentence.',
    question: {
      prompt: 'When asked to summarize a 100-page project report, the engineering lead gave a single, 8-word sentence that perfectly captured the key outcome. This practice is known as:',
      options: [
        'Laconism',
        'Verbosity',
        'Fastidiousness',
        'Equanimity'
      ],
      correctAnswer: 0,
      explanation: 'Laconism is the art of expressing deep ideas using very few, highly effective words.'
    },
  },
];

function getFormattedDate(d = new Date()) {
  return d.toISOString().split('T')[0]; // YYYY-MM-DD
}

function cleanScrapedText(str) {
  return String(str || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;|&ndash;/gi, '—')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scrapes today's word from Merriam-Webster RSS feed or Free Dictionary API
 */
async function scrapeWebWord() {
  try {
    const res = await fetch('https://www.merriam-webster.com/wotd/feed/rss2', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) LinGrowAI-Scraper/1.0' },
      signal: AbortSignal.timeout(6500),
    });

    if (res.ok) {
      const xml = await res.text();
      const itemMatch = xml.match(/<item>([\s\S]*?)<\/item>/i);
      if (itemMatch) {
        const item = itemMatch[1];
        const rawWord = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim();
        const rawShortDef = item.match(/<merriam:shortdef>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/merriam:shortdef>/i)?.[1];
        const rawSummary = item.match(/<itunes:summary>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/itunes:summary>/i)?.[1];
        const shortDef = cleanScrapedText(rawShortDef);
        const summary = cleanScrapedText(rawSummary);

        if (rawWord && shortDef) {
          const posMatch = summary?.match(/\b(noun|verb|adjective|adverb)\b/i);
          const partOfSpeech = posMatch ? posMatch[1].toLowerCase() : 'adjective';
          const exampleMatch = (rawSummary || '').match(/\/\/\s*([\s\S]*?)(?=\n|\[|$)/);
          const example = exampleMatch ? cleanScrapedText(exampleMatch[1]) : `Her speech was characterized by clear, ${rawWord} expressions.`;
          const meaning = shortDef.charAt(0).toUpperCase() + shortDef.slice(1);
          const relevancy = `Using "${rawWord}" enhances your vocabulary precision in academic papers, campus speeches, and technical job interviews.`;

          const question = {
            prompt: `In which of the following real-world situations is the word "${rawWord}" used most appropriately?`,
            options: [
              `When describing something that is ${meaning.toLowerCase()}.`,
              `When referring to a loud, chaotic argument in a crowded hall.`,
              `When describing an unexpected delay in railway scheduling.`,
              `When asking for a financial discount at a retail counter.`
            ],
            correctAnswer: 0,
            explanation: `"${rawWord}" (${partOfSpeech}) means: ${meaning}.`
          };

          return {
            word: rawWord,
            partOfSpeech,
            meaning,
            relevancy,
            example,
            source: 'scraped',
            question,
          };
        }
      }
    }
  } catch (err) {
    console.error('[wordScraper] Live web scrape error:', err.message);
  }

  return null;
}

/**
 * Gets or creates today's Daily Word record
 */
async function getTodayWord() {
  const dateStr = getFormattedDate();

  // Check if today's word already exists in MongoDB
  let existing = await DailyWord.findOne({ dateStr });
  if (existing && existing.source === 'scraped') return existing;

  // Try live web scrape
  const scraped = await scrapeWebWord();
  if (scraped) {
    if (existing) {
      // Upgrade existing record to live scraped word
      Object.assign(existing, scraped);
      await existing.save();
      return existing;
    }
    existing = new DailyWord({
      dateStr,
      ...scraped,
    });
    await existing.save();
    return existing;
  }

  if (existing) return existing;

  // Fallback: Pick from curated pool based on day index
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const fallbackItem = CURATED_WORD_POOL[dayOfYear % CURATED_WORD_POOL.length];

  existing = new DailyWord({
    dateStr,
    ...fallbackItem,
    source: 'curated',
  });
  await existing.save();

  return existing;
}

/**
 * ============================================================================
 * CENTRALIZED VOCABULARY REPOSITORY & LEGITIMATE SCRAPING ENGINE
 * ============================================================================
 */

const INITIAL_CENTRAL_LEXICON = [
  {
    word: 'Perspicacious',
    phonetic: '/ˌpɜː.spɪˈkeɪ.ʃəs/',
    partOfSpeech: 'adjective',
    meaning: 'Having keen mental insight and quick understanding of complex matters.',
    explanation: 'Describes someone who notices subtle details, patterns, or flaws that others overlook and grasps the root cause quickly.',
    usageContext: 'Ideal for academic case studies, technical design reviews, and behavioral interviews when praising sharp analytical thinking.',
    exampleSentence: 'The perspicacious engineer spotted the race condition in the payment workflow during code review.',
    synonyms: ['insightful', 'perceptive', 'astute', 'discerning'],
    antonyms: ['oblivious', 'unobservant', 'obtuse'],
  },
  {
    word: 'Magnanimous',
    phonetic: '/mæɡˈnæn.ɪ.məs/',
    partOfSpeech: 'adjective',
    meaning: 'Generous, noble, and forgiving, especially toward a rival or less powerful person.',
    explanation: 'Refers to showing grace in victory or refusing to hold petty grudges even when you hold an advantage over someone else.',
    usageContext: 'Commonly used in leadership feedback, team retrospectives, campus debates, and stories about ethical conduct.',
    exampleSentence: 'Even after winning the hackathon, our team captain was magnanimous and praised the runner-up prototype.',
    synonyms: ['generous', 'gracious', 'charitable', 'noble'],
    antonyms: ['petty', 'vindictive', 'resentful'],
  },
  {
    word: 'Eloquence',
    phonetic: '/ˈɛl.ə.kwəns/',
    partOfSpeech: 'noun',
    meaning: 'Fluent, expressive, and persuasive speaking or writing.',
    explanation: 'Captures the ability to organize thoughts clearly and deliver them with confidence, rhythm, and emotional resonance.',
    usageContext: 'Frequently used when evaluating keynote speeches, interview answers, viva presentations, and persuasive essays.',
    exampleSentence: 'Her eloquence during the placement group discussion convinced the panel without raising her voice.',
    synonyms: ['articulateness', 'fluency', 'expressiveness', 'oratory'],
    antonyms: ['inarticulateness', 'hesitation', 'haltingness'],
  },
  {
    word: 'Equanimity',
    phonetic: '/ˌɛk.wəˈnɪm.ɪ.ti/',
    partOfSpeech: 'noun',
    meaning: 'Mental calmness and composure, especially during difficult or stressful moments.',
    explanation: 'Describes emotional steadiness under pressure—staying rational and balanced instead of panicking or reacting impulsively.',
    usageContext: 'Valuable in technical interviews, production outage calls, viva exams, and high-stakes negotiations.',
    exampleSentence: 'When the live demo crashed mid-presentation, Priya answered the judges with remarkable equanimity.',
    synonyms: ['composure', 'serenity', 'poise', 'calmness'],
    antonyms: ['panic', 'agitation', 'anxiety'],
  },
  {
    word: 'Fastidious',
    phonetic: '/fæsˈtɪd.i.əs/',
    partOfSpeech: 'adjective',
    meaning: 'Very attentive to accuracy, cleanliness, and fine details.',
    explanation: 'Used for people or habits characterized by high standards and careful verification before calling work complete.',
    usageContext: 'Relevant in software quality assurance, lab documentation, architecture specs, and formal academic writing.',
    exampleSentence: 'The senior reviewer was fastidious about unit-test coverage and clear API error messages.',
    synonyms: ['meticulous', 'scrupulous', 'thorough', 'exacting'],
    antonyms: ['careless', 'sloppy', 'negligent'],
  },
  {
    word: 'Ubiquitous',
    phonetic: '/juːˈbɪk.wɪ.təs/',
    partOfSpeech: 'adjective',
    meaning: 'Present, appearing, or found everywhere at the same time.',
    explanation: 'Describes technologies, tools, or cultural phenomena so widespread that people encounter them constantly in daily life.',
    usageContext: 'Widely used in tech essays, product pitches, industry interviews, and research introductions.',
    exampleSentence: 'Two-factor authentication has become ubiquitous across university portals and banking apps.',
    synonyms: ['omnipresent', 'pervasive', 'widespread', 'universal'],
    antonyms: ['rare', 'scarce', 'uncommon'],
  },
  {
    word: 'Pragmatic',
    phonetic: '/præɡˈmæt.ɪk/',
    partOfSpeech: 'adjective',
    meaning: 'Dealing with problems sensibly and realistically based on practical results.',
    explanation: 'Focuses on what actually works under real-world constraints of time, budget, and team capacity rather than pure theory.',
    usageContext: 'Essential in workplace sprint planning, system-design interviews, and project management discussions.',
    exampleSentence: 'With only two days before finals, we chose a pragmatic deployment plan instead of rewriting the UI.',
    synonyms: ['practical', 'realistic', 'sensible', 'grounded'],
    antonyms: ['idealistic', 'impractical', 'unrealistic'],
  },
  {
    word: 'Resilient',
    phonetic: '/rɪˈzɪl.i.ənt/',
    partOfSpeech: 'adjective',
    meaning: 'Able to recover quickly from setbacks, failures, or tough conditions.',
    explanation: 'Applies both to people who bounce back from rejection or stress and to systems designed to stay reliable under faults.',
    usageContext: 'Common in HR interviews ("tell me about a setback"), distributed systems discussions, and personal growth stories.',
    exampleSentence: 'The backend remained resilient during peak exam traffic thanks to automatic retry queues.',
    synonyms: ['adaptable', 'tough', 'durable', 'tenacious'],
    antonyms: ['fragile', 'brittle', 'vulnerable'],
  },
  {
    word: 'Ambiguous',
    phonetic: '/æmˈbɪɡ.ju.əs/',
    partOfSpeech: 'adjective',
    meaning: 'Open to more than one interpretation; unclear or imprecise.',
    explanation: 'Indicates that a statement, requirement, or pronoun leaves listeners unsure about the exact intended meaning.',
    usageContext: 'Very useful in client meetings, requirement reviews, legal clauses, and clarifying interview prompts.',
    exampleSentence: 'Because the assignment prompt was ambiguous, two teams built completely different dashboard layouts.',
    synonyms: ['vague', 'unclear', 'equivocal', 'obscure'],
    antonyms: ['explicit', 'clear', 'unambiguous'],
  },
  {
    word: 'Cogent',
    phonetic: '/ˈkoʊ.dʒənt/',
    partOfSpeech: 'adjective',
    meaning: 'Clear, logical, and strongly convincing.',
    explanation: 'Describes an argument or explanation backed by solid reasoning and evidence so that listeners easily agree.',
    usageContext: 'Great for debate rebuttals, research proposals, design docs, and persuasive workplace emails.',
    exampleSentence: 'Arjun made a cogent argument for caching database queries rather than upgrading server hardware.',
    synonyms: ['convincing', 'compelling', 'persuasive', 'sound'],
    antonyms: ['weak', 'unconvincing', 'muddled'],
  },
  {
    word: 'Mitigate',
    phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
    partOfSpeech: 'verb',
    meaning: 'To make something less severe, harmful, or painful.',
    explanation: 'Means taking proactive steps to reduce the impact or likelihood of a risk, bug, or difficult situation.',
    usageContext: 'Standard vocabulary in cybersecurity, risk management, healthcare, and post-mortem engineering reports.',
    exampleSentence: 'Adding rate limiting and input validation helped mitigate brute-force login attempts.',
    synonyms: ['alleviate', 'reduce', 'lessen', 'soften'],
    antonyms: ['aggravate', 'intensify', 'worsen'],
  },
  {
    word: 'Nuance',
    phonetic: '/ˈnjuː.ɑːns/',
    partOfSpeech: 'noun',
    meaning: 'A subtle difference in meaning, tone, expression, or feeling.',
    explanation: 'Highlights fine distinctions that change how a sentence, policy, or cultural gesture is understood.',
    usageContext: 'Helpful in cross-cultural communication, interview diplomacy, literature analysis, and UX copywriting.',
    exampleSentence: 'Understanding cultural nuance helped our international team collaborate without misunderstandings.',
    synonyms: ['subtlety', 'distinction', 'refinement', 'shade'],
    antonyms: ['bluntness', 'oversimplification', 'coarseness'],
  },
  {
    word: 'Synthesize',
    phonetic: '/ˈsɪn.θə.saɪz/',
    partOfSpeech: 'verb',
    meaning: 'To combine separate ideas, facts, or findings into a coherent whole.',
    explanation: 'Goes beyond summarizing individual sources by weaving them together into a unified conclusion or framework.',
    usageContext: 'Core academic verb for literature reviews, executive briefings, and case-study presentations.',
    exampleSentence: 'Good product managers synthesize user interviews and telemetry metrics into clear roadmap priorities.',
    synonyms: ['integrate', 'combine', 'unify', 'amalgamate'],
    antonyms: ['separate', 'divide', 'fragment'],
  },
  {
    word: 'Lucid',
    phonetic: '/ˈluː.sɪd/',
    partOfSpeech: 'adjective',
    meaning: 'Expressed clearly and easy to understand.',
    explanation: 'Describes explanations, documentation, or thinking that removes confusion and makes complex ideas transparent.',
    usageContext: 'Used to compliment clear documentation, lecture explanations, and well-structured interview answers.',
    exampleSentence: 'The mentor gave a lucid walkthrough of JWT token rotation that every first-year student understood.',
    synonyms: ['clear', 'intelligible', 'coherent', 'transparent'],
    antonyms: ['confusing', 'obscure', 'cryptic'],
  },
  {
    word: 'Tenacious',
    phonetic: '/təˈneɪ.ʃəs/',
    partOfSpeech: 'adjective',
    meaning: 'Holding firmly to a goal; persistent and determined despite obstacles.',
    explanation: 'Describes sustained determination—continuing to investigate, practice, or build even when initial attempts fail.',
    usageContext: 'Ideal for describing debugging persistence, competitive exam preparation, and career resilience.',
    exampleSentence: 'Her tenacious troubleshooting finally uncovered the subtle timezone bug in the scheduler.',
    synonyms: ['persistent', 'determined', 'resolute', 'steadfast'],
    antonyms: ['yielding', 'irresolute', 'quitting'],
  },
  {
    word: 'Candid',
    phonetic: '/ˈkæn.dɪd/',
    partOfSpeech: 'adjective',
    meaning: 'Truthful, direct, and straightforward without hiding flaws.',
    explanation: 'Means speaking honestly and constructively, even when the feedback is uncomfortable, rather than sugarcoating.',
    usageContext: 'Valued in 1-on-1 mentoring, sprint retrospectives, peer code reviews, and leadership conversations.',
    exampleSentence: 'During our post-project review, the mentor offered candid advice on tightening our presentation pace.',
    synonyms: ['frank', 'honest', 'forthright', 'direct'],
    antonyms: ['evasive', 'guarded', 'insincere'],
  },
  {
    word: 'Veracity',
    phonetic: '/vəˈræs.ɪ.ti/',
    partOfSpeech: 'noun',
    meaning: 'Accuracy, truthfulness, and conformity to verified facts.',
    explanation: 'Refers to whether claims, citations, or datasets can be trusted as factually accurate and reliable.',
    usageContext: 'Crucial in research citations, fact-checking, journalism, and data-driven business proposals.',
    exampleSentence: 'Always verify the veracity of benchmark statistics before citing them in your thesis defense.',
    synonyms: ['truthfulness', 'accuracy', 'authenticity', 'credibility'],
    antonyms: ['falsehood', 'deception', 'inaccuracy'],
  },
  {
    word: 'Ephemeral',
    phonetic: '/ɪˈfɛm.ər.əl/',
    partOfSpeech: 'adjective',
    meaning: 'Lasting for only a very short period of time.',
    explanation: 'Describes trends, temporary files, or moments that appear briefly and vanish quickly compared to enduring foundations.',
    usageContext: 'Used in cloud architecture ("ephemeral containers"), media commentary, and reflective essays.',
    exampleSentence: 'Viral internet slang is often ephemeral, whereas clear communication habits last an entire career.',
    synonyms: ['transient', 'fleeting', 'short-lived', 'temporary'],
    antonyms: ['permanent', 'enduring', 'lasting'],
  },
  {
    word: 'Coherent',
    phonetic: '/koʊˈhɪr.ənt/',
    partOfSpeech: 'adjective',
    meaning: 'Logical, consistent, and sticking together clearly as a unified message.',
    explanation: 'Ensures each sentence and paragraph connects smoothly to the main point so the listener never gets lost.',
    usageContext: 'Key grading criterion in IELTS/TOEFL speaking, essays, pitch decks, and structured interviews.',
    exampleSentence: 'Using clear signposting phrases made his five-minute project pitch remarkably coherent.',
    synonyms: ['logical', 'consistent', 'unified', 'structured'],
    antonyms: ['disjointed', 'incoherent', 'rambling'],
  },
  {
    word: 'Versatile',
    phonetic: '/ˈvɜːr.sə.təl/',
    partOfSpeech: 'adjective',
    meaning: 'Able to adapt smoothly to many different roles, tasks, or situations.',
    explanation: 'Highlights flexibility across contexts—whether switching between technical and non-technical audiences or wearing multiple hats.',
    usageContext: 'Popular in resumes, startup interviews, and describing multi-purpose tools or teammates.',
    exampleSentence: 'Because she is a versatile communicator, she can brief executives and pair-program with interns equally well.',
    synonyms: ['adaptable', 'flexible', 'multifaceted', 'all-around'],
    antonyms: ['inflexible', 'rigid', 'limited'],
  },
  {
    word: 'Articulate',
    phonetic: '/ɑːrˈtɪk.jə.lət/',
    partOfSpeech: 'adjective',
    meaning: 'Able to express thoughts and ideas clearly, fluently, and effectively.',
    explanation: 'Describes speakers who choose precise words and enunciate cleanly so their message lands effortlessly.',
    usageContext: 'Directly relevant to campus placements, panel interviews, and classroom discussions.',
    exampleSentence: 'An articulate explanation of trade-offs often impresses interviewers more than memorized buzzwords.',
    synonyms: ['eloquent', 'fluent', 'clear-spoken', 'expressive'],
    antonyms: ['inarticulate', 'tongue-tied', 'mumbling'],
  },
  {
    word: 'Diligent',
    phonetic: '/ˈdɪl.ɪ.dʒənt/',
    partOfSpeech: 'adjective',
    meaning: 'Showing steady, careful effort and persistence in work or study.',
    explanation: 'Emphasizes consistent daily discipline and thoroughness rather than last-minute cramming.',
    usageContext: 'Frequently used in academic recommendations, internship evaluations, and daily study habits.',
    exampleSentence: 'Through diligent daily practice, she raised her pronunciation accuracy from 65% to 94%.',
    synonyms: ['industrious', 'assiduous', 'conscientious', 'hardworking'],
    antonyms: ['lazy', 'careless', 'negligent'],
  },
  {
    word: 'Prudent',
    phonetic: '/ˈpruː.dənt/',
    partOfSpeech: 'adjective',
    meaning: 'Acting with careful judgment and foresight about future consequences.',
    explanation: 'Means thinking ahead to avoid unnecessary risks and making wise, well-weighed decisions.',
    usageContext: 'Used in engineering trade-offs, financial planning, policy debates, and leadership choices.',
    exampleSentence: 'Running automated tests before merging the release branch is a prudent engineering habit.',
    synonyms: ['wise', 'sensible', 'cautious', 'judicious'],
    antonyms: ['reckless', 'rash', 'imprudent'],
  },
  {
    word: 'Substantiate',
    phonetic: '/səbˈstæn.ʃi.eɪt/',
    partOfSpeech: 'verb',
    meaning: 'To provide concrete evidence or data to support and prove a claim.',
    explanation: 'Turns an unsupported opinion into a credible argument by backing it up with metrics, citations, or examples.',
    usageContext: 'Essential in research papers, debate speeches, STAR-method interviews, and business proposals.',
    exampleSentence: 'Please substantiate your latency improvement claim with before-and-after benchmark numbers.',
    synonyms: ['verify', 'corroborate', 'validate', 'prove'],
    antonyms: ['disprove', 'refute', 'contradict'],
  },
  {
    word: 'Exemplary',
    phonetic: '/ɪɡˈzɛm.plər.i/',
    partOfSpeech: 'adjective',
    meaning: 'Serving as an admirable model; representing the highest standard of its kind.',
    explanation: 'Describes work, behavior, or leadership so well executed that others look to it as a benchmark.',
    usageContext: 'Used in award citations, performance appraisals, and academic honors.',
    exampleSentence: 'Her exemplary teamwork during the final sprint kept the entire capstone project on schedule.',
    synonyms: ['model', 'commendable', 'outstanding', 'admirable'],
    antonyms: ['deplorable', 'substandard', 'flawed'],
  },
  {
    word: 'Cognizant',
    phonetic: '/ˈkɒɡ.nɪ.zənt/',
    partOfSpeech: 'adjective',
    meaning: 'Having clear knowledge or mindful awareness of a fact or situation.',
    explanation: 'Indicates active awareness—taking constraints, risks, or other people’s perspectives into account before acting.',
    usageContext: 'Formal and professional word for interviews, project risk assessments, and ethical discussions.',
    exampleSentence: 'Developers must remain cognizant of accessibility requirements when designing interactive forms.',
    synonyms: ['aware', 'mindful', 'conscious', 'informed'],
    antonyms: ['oblivious', 'unaware', 'ignorant'],
  },
  {
    word: 'Concise',
    phonetic: '/kənˈsaɪs/',
    partOfSpeech: 'adjective',
    meaning: 'Giving a lot of information clearly and in just a few words.',
    explanation: 'Values brevity without losing essential meaning—cutting filler words and repetition.',
    usageContext: 'Crucial for executive emails, resume bullet points, stand-up updates, and timed interviews.',
    exampleSentence: 'Keep your stand-up update concise: share what you finished, what is next, and any blockers.',
    synonyms: ['brief', 'succinct', 'pithy', 'compact'],
    antonyms: ['verbose', 'wordy', 'rambling'],
  },
  {
    word: 'Empathy',
    phonetic: '/ˈɛm.pə.θi/',
    partOfSpeech: 'noun',
    meaning: 'The ability to understand and share the feelings and perspective of another person.',
    explanation: 'Helps communicators listen actively and respond thoughtfully rather than judging or talking past someone.',
    usageContext: 'Central in UX research, customer support, leadership, conflict resolution, and teamwork.',
    exampleSentence: 'Listening with empathy during user interviews revealed pain points our telemetry never showed.',
    synonyms: ['compassion', 'understanding', 'sensitivity', 'rapport'],
    antonyms: ['apathy', 'indifference', 'callousness'],
  },
  {
    word: 'Paradigm',
    phonetic: '/ˈpær.ə.daɪm/',
    partOfSpeech: 'noun',
    meaning: 'A standard pattern, model, or foundational way of thinking about a subject.',
    explanation: 'Represents the overarching mental model or framework that shapes how a field solves problems.',
    usageContext: 'Common in computer science, academic research, business strategy, and technology keynotes.',
    exampleSentence: 'Asynchronous event-driven programming introduced a new paradigm for high-concurrency web servers.',
    synonyms: ['model', 'framework', 'archetype', 'standard'],
    antonyms: ['anomaly', 'exception', 'deviation'],
  },
  {
    word: 'Alacrity',
    phonetic: '/əˈlæk.rɪ.ti/',
    partOfSpeech: 'noun',
    meaning: 'Brisk and cheerful readiness or eagerness to take action.',
    explanation: 'Conveys positive energy and prompt willingness when accepting a challenge or helping a teammate.',
    usageContext: 'Polished vocabulary for professional recommendations, narrative writing, and interviews.',
    exampleSentence: 'She accepted the opportunity to mentor incoming freshmen with genuine alacrity.',
    synonyms: ['eagerness', 'readiness', 'enthusiasm', 'zeal'],
    antonyms: ['reluctance', 'hesitation', 'apathy'],
  },
  {
    word: 'Vindicate',
    phonetic: '/ˈvɪn.dɪ.keɪt/',
    partOfSpeech: 'verb',
    meaning: 'To clear someone of blame or prove that a decision was right after doubt.',
    explanation: 'Shows that subsequent evidence confirmed a contested choice, hypothesis, or reputation.',
    usageContext: 'Useful in debates, case studies, historical essays, and engineering retrospectives.',
    exampleSentence: 'Months of smooth uptime vindicated the team’s decision to add strict schema validation.',
    synonyms: ['justify', 'exonerate', 'validate', 'absolve'],
    antonyms: ['blame', 'incriminate', 'refute'],
  },
  {
    word: 'Proliferate',
    phonetic: '/prəˈlɪf.ə.reɪt/',
    partOfSpeech: 'verb',
    meaning: 'To increase or spread rapidly in numbers or variety.',
    explanation: 'Describes fast expansion—often of tools, ideas, or ecosystems—within a short span of time.',
    usageContext: 'Frequently appears in technology journalism, economic essays, and academic debates.',
    exampleSentence: 'Open-source language models have proliferated rapidly across university research labs.',
    synonyms: ['multiply', 'expand', 'mushroom', 'escalate'],
    antonyms: ['dwindle', 'shrink', 'decline'],
  },
  {
    word: 'Discerning',
    phonetic: '/dɪˈsɜːr.nɪŋ/',
    partOfSpeech: 'adjective',
    meaning: 'Showing good judgment and the ability to recognize quality or subtle differences.',
    explanation: 'Describes someone who evaluates options thoughtfully instead of accepting claims at face value.',
    usageContext: 'Used in critical reading, design critiques, hiring discussions, and consumer/product reviews.',
    exampleSentence: 'A discerning reader checks primary sources before sharing sensational headlines.',
    synonyms: ['perceptive', 'selective', 'astute', 'judicious'],
    antonyms: ['undiscriminating', 'gullible', 'careless'],
  },
  {
    word: 'Galvanize',
    phonetic: '/ˈɡæl.və.naɪz/',
    partOfSpeech: 'verb',
    meaning: 'To shock or inspire someone or a group into sudden, decisive action.',
    explanation: 'Captures how a compelling speech, event, or insight energizes people to rally around a shared goal.',
    usageContext: 'Great for leadership stories, speeches, civic essays, and motivational contexts.',
    exampleSentence: 'The mentor’s opening challenge galvanized the class into building working prototypes in 48 hours.',
    synonyms: ['inspire', 'motivate', 'energize', 'spur'],
    antonyms: ['discourage', 'demotivate', 'dampen'],
  },
  {
    word: 'Reciprocity',
    phonetic: '/ˌrɛs.ɪˈprɒs.ɪ.ti/',
    partOfSpeech: 'noun',
    meaning: 'The practice of exchanging things with others for mutual benefit.',
    explanation: 'Describes balanced two-way relationships in collaborations, diplomacy, and communities.',
    usageContext: 'Useful in negotiation courses, networking advice, sociology, and team culture discussions.',
    exampleSentence: 'Healthy study groups thrive on reciprocity—everyone both asks questions and shares notes.',
    synonyms: ['mutuality', 'exchange', 'give-and-take', 'cooperation'],
    antonyms: ['exploitation', 'selfishness', 'one-sidedness'],
  },
  {
    word: 'Corroborate',
    phonetic: '/kəˈrɒb.ə.reɪt/',
    partOfSpeech: 'verb',
    meaning: 'To confirm or give independent support to a statement, theory, or finding.',
    explanation: 'Strengthens credibility by showing that a second independent source agrees with the first.',
    usageContext: 'Standard in research methodology, journalism, debugging logs, and debate cross-examination.',
    exampleSentence: 'Server access logs corroborated the user’s report that the timeout occurred right at midnight.',
    synonyms: ['confirm', 'verify', 'substantiate', 'validate'],
    antonyms: ['contradict', 'refute', 'disprove'],
  },
];

const SCRAPE_SEED_CANDIDATES = [
  'ubiquitous', 'ephemeral', 'perspicacious', 'magnanimous', 'equanimity',
  'pragmatic', 'resilient', 'ambiguous', 'cogent', 'mitigate',
  'nuance', 'synthesize', 'lucid', 'tenacious', 'candid',
  'veracity', 'coherent', 'versatile', 'articulate', 'diligent',
  'prudent', 'substantiate', 'exemplary', 'cognizant', 'concise',
  'empathy', 'paradigm', 'alacrity', 'vindicate', 'proliferate',
  'discerning', 'galvanize', 'reciprocity', 'corroborate', 'eloquence',
  'fastidious', 'collaborate', 'immutable', 'authentic', 'methodical',
];

function normalizeWordText(raw) {
  return String(raw || '').toLowerCase().trim().replace(/[^a-z-]/g, '');
}

function validateVocabularyEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  const norm = normalizeWordText(entry.normalizedWord || entry.word);
  if (!norm || !/^[a-z]{3,22}$/.test(norm)) return false;
  if (!entry.meaning || String(entry.meaning).trim().length < 8) return false;
  if (!entry.partOfSpeech || String(entry.partOfSpeech).trim().length < 2) return false;
  if (!entry.phonetic || String(entry.phonetic).trim().length < 2) return false;
  if (!entry.exampleSentence || String(entry.exampleSentence).trim().length < 10) return false;
  if (!entry.explanation || String(entry.explanation).trim().length < 10) return false;
  if (!entry.usageContext || String(entry.usageContext).trim().length < 10) return false;
  if (!entry.sourceName || !entry.sourceUrl || !entry.licenseInformation) return false;
  if (/\b(band|album|film|surname|pokemon|video game)\b/i.test(entry.meaning)) return false;
  return true;
}

function normalizeVocabularyEntry(raw, defaults = {}) {
  const norm = normalizeWordText(raw.normalizedWord || raw.word);
  const displayWord = capitalizeWord(norm);
  const cleanMeaning = String(raw.meaning || '').trim();
  const cleanPos = String(raw.partOfSpeech || defaults.partOfSpeech || 'vocabulary').toLowerCase().trim();
  const cleanExample = String(raw.exampleSentence || raw.example || '').trim();
  const cleanExplanation = String(
    raw.explanation ||
      (cleanMeaning ? `In English communication, "${displayWord}" (${cleanPos}) means ${cleanMeaning.charAt(0).toLowerCase() + cleanMeaning.slice(1)}` : '')
  ).trim();
  const cleanContext = String(
    raw.usageContext ||
      `Useful for college presentations, technical interviews, workplace discussions, and everyday conversations when expressing ideas with "${norm}".`
  ).trim();

  const dedupeList = (arr) =>
    Array.from(
      new Set(
        (Array.isArray(arr) ? arr : [])
          .map((s) => String(s || '').toLowerCase().trim())
          .filter((s) => s && s !== norm && /^[a-z -]{2,30}$/.test(s))
      )
    ).slice(0, 6);

  return {
    word: displayWord,
    normalizedWord: norm,
    pronunciation: String(raw.pronunciation || raw.audioUrl || '').trim(),
    phonetic: String(raw.phonetic || `/${norm}/`).trim(),
    syllabification: String(raw.syllabification || syllabifyWord(norm)).trim(),
    partOfSpeech: cleanPos,
    meaning: cleanMeaning.charAt(0).toUpperCase() + cleanMeaning.slice(1),
    explanation: cleanExplanation,
    usageContext: cleanContext,
    exampleSentence: cleanExample,
    synonyms: dedupeList(raw.synonyms),
    antonyms: dedupeList(raw.antonyms),
    sourceName: String(raw.sourceName || defaults.sourceName || 'LinGrow Curated Lexicon').trim(),
    sourceUrl: String(raw.sourceUrl || defaults.sourceUrl || 'https://api.dictionaryapi.dev/').trim(),
    licenseInformation: String(
      raw.licenseInformation || defaults.licenseInformation || 'Curated Open Educational Lexicon (CC BY-SA compatible)'
    ).trim(),
    poolVersion: Number(raw.poolVersion || defaults.poolVersion || 1),
    qualityScore: Number(raw.qualityScore || 100),
    active: true,
  };
}

/**
 * Fetches rich dictionary entry for a word from Free Dictionary API (CC BY-SA 3.0 / Wiktionary)
 * Respects timeouts, polite User-Agent, and never bypasses access controls.
 */
async function fetchFromFreeDictionaryApi(word, fallbackMeta = {}) {
  const norm = normalizeWordText(word);
  if (!norm) return null;

  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(norm)}`, {
      headers: { 'User-Agent': 'LinGrowAI-VocabEngine/1.0 (educational-app)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;

    const entries = await res.json();
    if (!Array.isArray(entries) || entries.length === 0) return null;

    const entry = entries[0];
    const phonetic = entry.phonetic || (entry.phonetics || []).find((p) => p.text)?.text || `/${norm}/`;
    const rawAudio = (entry.phonetics || []).find((p) => p.audio && (/^https?:\/\//i.test(p.audio) || p.audio.startsWith('//')))?.audio || '';
    const audioUrl = rawAudio.startsWith('//') ? `https:${rawAudio}` : rawAudio;

    let partOfSpeech = fallbackMeta.partOfSpeech || '';
    let meaning = fallbackMeta.meaning || '';
    let exampleSentence = fallbackMeta.exampleSentence || '';
    const synonyms = [];
    const antonyms = [];

    for (const m of entry.meanings || []) {
      if (!partOfSpeech && m.partOfSpeech) partOfSpeech = m.partOfSpeech;
      if (Array.isArray(m.synonyms)) synonyms.push(...m.synonyms);
      if (Array.isArray(m.antonyms)) antonyms.push(...m.antonyms);
      for (const def of m.definitions || []) {
        if (!meaning && def.definition) meaning = cleanScrapedText(def.definition);
        if (!exampleSentence && def.example) exampleSentence = cleanScrapedText(def.example);
        if (Array.isArray(def.synonyms)) synonyms.push(...def.synonyms);
        if (Array.isArray(def.antonyms)) antonyms.push(...def.antonyms);
      }
    }

    if (!meaning) return null;
    if (!exampleSentence) {
      exampleSentence = `In a formal discussion, using the word "${norm}" helps express the idea with greater clarity.`;
    }

    return normalizeVocabularyEntry(
      {
        word: norm,
        phonetic,
        pronunciation: audioUrl,
        partOfSpeech,
        meaning,
        exampleSentence,
        synonyms,
        antonyms,
        sourceName: fallbackMeta.sourceName || 'Free Dictionary API (Wiktionary)',
        sourceUrl: fallbackMeta.sourceUrl || `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(norm)}`,
        licenseInformation: 'Wiktionary CC BY-SA 3.0 via dictionaryapi.dev',
      },
      {}
    );
  } catch (_) {
    return null;
  }
}

/**
 * Discovers additional candidate words from Merriam-Webster WOTD RSS feed
 */
async function discoverMerriamWebsterCandidates(excludeSet = new Set(), max = 10) {
  try {
    const res = await fetch('https://www.merriam-webster.com/wotd/feed/rss2', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinGrowAI-VocabEngine/1.0)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
    const out = [];
    for (const match of items) {
      const itemXml = match[1];
      const w = normalizeWordText(itemXml.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]);
      if (!w || !/^[a-z]{4,18}$/.test(w) || excludeSet.has(w)) continue;
      excludeSet.add(w);
      out.push(w);
      if (out.length >= max) break;
    }
    return out;
  } catch (_) {
    return [];
  }
}

/**
 * Discovers additional candidate words from Datamuse API (open public API)
 */
async function discoverDatamuseCandidates(theme = 'communication', excludeSet = new Set(), max = 15) {
  try {
    const res = await fetch(
      `https://api.datamuse.com/words?ml=${encodeURIComponent(theme)}&md=dp&max=${Math.min(40, max * 2)}`,
      {
        headers: { 'User-Agent': 'LinGrowAI-VocabEngine/1.0' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    const out = [];
    for (const item of data) {
      const w = normalizeWordText(item.word);
      if (!w || !/^[a-z]{5,16}$/.test(w) || excludeSet.has(w)) continue;
      if (w.endsWith('s') && !/(ss|us|is|ous)$/.test(w)) continue;
      excludeSet.add(w);
      out.push(w);
      if (out.length >= max) break;
    }
    return out;
  } catch (_) {
    return [];
  }
}

/**
 * Scrapes and stores validated vocabulary words into the centralized VocabularyWord collection.
 * Respects test-mode guardrails and handles network errors gracefully.
 */
async function scrapeAndStoreVocabularyWords({ targetNewWords = 10, allowLiveScrape = null } = {}) {
  const shouldLiveScrape =
    allowLiveScrape !== null
      ? Boolean(allowLiveScrape)
      : process.env.NODE_ENV !== 'test' || process.env.ALLOW_LIVE_SCRAPE_IN_TEST === '1';

  const existingDocs = await VocabularyWord.find({}).select('normalizedWord').lean();
  const existingSet = new Set(existingDocs.map((d) => d.normalizedWord));
  const inserted = [];

  if (shouldLiveScrape && targetNewWords > 0) {
    const candidateWords = SCRAPE_SEED_CANDIDATES.filter((w) => !existingSet.has(normalizeWordText(w)));
    if (candidateWords.length < targetNewWords * 2) {
      const mwWords = await discoverMerriamWebsterCandidates(new Set([...existingSet, ...candidateWords]), 10);
      candidateWords.push(...mwWords);
    }
    if (candidateWords.length < targetNewWords * 2) {
      const themes = ['eloquence', 'leadership', 'technology', 'analysis', 'communication'];
      for (const theme of themes) {
        if (candidateWords.length >= targetNewWords * 2) break;
        const extra = await discoverDatamuseCandidates(theme, new Set([...existingSet, ...candidateWords]), 10);
        candidateWords.push(...extra);
      }
    }

    // Polite rate-limited batch fetching
    for (const rawWord of candidateWords) {
      if (inserted.length >= targetNewWords) break;
      const entry = await fetchFromFreeDictionaryApi(rawWord);
      if (entry && validateVocabularyEntry(entry) && !existingSet.has(entry.normalizedWord)) {
        try {
          const saved = await VocabularyWord.findOneAndUpdate(
            { normalizedWord: entry.normalizedWord },
            { $setOnInsert: entry },
            { upsert: true, new: true }
          );
          if (saved) {
            existingSet.add(entry.normalizedWord);
            inserted.push(saved);
          }
        } catch (_) {}
      }
    }
  }

  return { attemptedLive: shouldLiveScrape, insertedCount: inserted.length, inserted };
}

/**
 * Ensures the centralized VocabularyWord repository has at least `minRequired` active words.
 * Uses legitimate live scraping first when enabled, and falls back to INITIAL_CENTRAL_LEXICON
 * for offline/initial bootstrap (never inventing fake words beyond verified pool).
 */
async function ensureCentralVocabularyPool({ minRequired = 30, allowBackfill = null, allowLiveScrape = null } = {}) {
  let count = await VocabularyWord.countDocuments({ active: true });
  if (count >= minRequired) {
    return { count, sufficient: true, added: 0 };
  }

  // Only backfill from INITIAL_CENTRAL_LEXICON automatically on initial empty-DB bootstrap
  // (or when explicitly requested via allowBackfill=true, e.g. from seed.js).
  const shouldBackfill = allowBackfill !== null ? Boolean(allowBackfill) : count === 0;

  let added = 0;

  // 1. Try legitimate live scraping if enabled
  const needed = minRequired - count;
  const scrapeResult = await scrapeAndStoreVocabularyWords({
    targetNewWords: needed,
    allowLiveScrape,
  });
  added += scrapeResult.insertedCount;
  count = await VocabularyWord.countDocuments({ active: true });

  // 2. Backfill from verified INITIAL_CENTRAL_LEXICON on empty DB / explicit seed
  if (shouldBackfill && count < minRequired) {
    const existingDocs = await VocabularyWord.find({}).select('normalizedWord').lean();
    const existingSet = new Set(existingDocs.map((d) => d.normalizedWord));

    for (const rawItem of INITIAL_CENTRAL_LEXICON) {
      if (count >= Math.max(minRequired, INITIAL_CENTRAL_LEXICON.length)) break;
      const entry = normalizeVocabularyEntry(rawItem, {
        sourceName: 'LinGrow Academic & Workplace Lexicon',
        sourceUrl: 'https://lingrow.ai/curriculum/vocabulary-pool',
        licenseInformation: 'LinGrow Open Educational Vocabulary Dataset (CC BY 4.0)',
      });
      if (!existingSet.has(entry.normalizedWord) && validateVocabularyEntry(entry)) {
        try {
          await VocabularyWord.findOneAndUpdate(
            { normalizedWord: entry.normalizedWord },
            { $setOnInsert: entry },
            { upsert: true, new: true }
          );
          existingSet.add(entry.normalizedWord);
          added += 1;
          count += 1;
        } catch (_) {}
      }
    }
  }

  count = await VocabularyWord.countDocuments({ active: true });
  return { count, sufficient: count >= minRequired, added };
}

module.exports = {
  getTodayWord,
  getFormattedDate,
  INITIAL_CENTRAL_LEXICON,
  normalizeWordText,
  normalizeVocabularyEntry,
  validateVocabularyEntry,
  fetchFromFreeDictionaryApi,
  scrapeAndStoreVocabularyWords,
  ensureCentralVocabularyPool,
};
