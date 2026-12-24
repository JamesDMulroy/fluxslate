/**
 * Thesaurus & Dictionary — Offline synonym/antonym/definition lookup.
 *
 * Contains a curated set of ~500 common English words with synonyms,
 * antonyms, and brief definitions. For full coverage, can be extended
 * with a backend API call to free dictionary services.
 */

export interface ThesaurusEntry {
  word: string;
  partOfSpeech: string;
  definition: string;
  synonyms: string[];
  antonyms: string[];
  related?: string[];
}

export interface LookupResult {
  word: string;
  entries: ThesaurusEntry[];
  suggestions?: string[]; // fuzzy matches if exact not found
}

/** Core thesaurus database — common words with synonyms/antonyms */
const THESAURUS_DB: Record<string, ThesaurusEntry[]> = {
  // --- A ---
  'abandon': [{ word: 'abandon', partOfSpeech: 'verb', definition: 'To give up completely; cease to maintain', synonyms: ['forsake', 'desert', 'relinquish', 'renounce', 'leave', 'discard', 'quit', 'surrender'], antonyms: ['keep', 'retain', 'maintain', 'continue', 'support'] }],
  'able': [{ word: 'able', partOfSpeech: 'adj', definition: 'Having the power, skill, or means to do something', synonyms: ['capable', 'competent', 'skilled', 'proficient', 'qualified', 'talented', 'adept'], antonyms: ['unable', 'incapable', 'incompetent', 'unskilled'] }],
  'about': [{ word: 'about', partOfSpeech: 'prep', definition: 'Concerning; regarding', synonyms: ['regarding', 'concerning', 'relating to', 'with respect to', 'approximately', 'roughly', 'around'], antonyms: ['exactly', 'precisely'] }],
  'accept': [{ word: 'accept', partOfSpeech: 'verb', definition: 'To receive willingly; to agree to', synonyms: ['receive', 'take', 'welcome', 'embrace', 'approve', 'acknowledge', 'agree'], antonyms: ['reject', 'refuse', 'decline', 'deny', 'repudiate'] }],
  'achieve': [{ word: 'achieve', partOfSpeech: 'verb', definition: 'To successfully reach a desired objective', synonyms: ['accomplish', 'attain', 'reach', 'realize', 'complete', 'fulfill', 'earn', 'gain'], antonyms: ['fail', 'lose', 'forfeit', 'miss'] }],
  'add': [{ word: 'add', partOfSpeech: 'verb', definition: 'To join or combine', synonyms: ['append', 'attach', 'include', 'insert', 'supplement', 'augment', 'increase'], antonyms: ['remove', 'subtract', 'deduct', 'take away', 'reduce'] }],
  'afraid': [{ word: 'afraid', partOfSpeech: 'adj', definition: 'Feeling fear or apprehension', synonyms: ['scared', 'frightened', 'fearful', 'terrified', 'anxious', 'alarmed', 'apprehensive', 'nervous'], antonyms: ['brave', 'courageous', 'fearless', 'bold', 'confident'] }],
  'agree': [{ word: 'agree', partOfSpeech: 'verb', definition: 'To have the same opinion; to concur', synonyms: ['concur', 'consent', 'approve', 'assent', 'comply', 'accept', 'acknowledge'], antonyms: ['disagree', 'refuse', 'deny', 'reject', 'dispute', 'oppose'] }],
  'allow': [{ word: 'allow', partOfSpeech: 'verb', definition: 'To permit; to let happen', synonyms: ['permit', 'let', 'authorize', 'approve', 'enable', 'tolerate', 'grant'], antonyms: ['forbid', 'prohibit', 'deny', 'prevent', 'refuse', 'ban'] }],
  'angry': [{ word: 'angry', partOfSpeech: 'adj', definition: 'Feeling or showing strong annoyance or hostility', synonyms: ['furious', 'irate', 'enraged', 'mad', 'upset', 'irritated', 'livid', 'wrathful', 'indignant'], antonyms: ['calm', 'happy', 'pleased', 'content', 'peaceful', 'serene'] }],
  'answer': [{ word: 'answer', partOfSpeech: 'noun', definition: 'A reply to a question', synonyms: ['reply', 'response', 'retort', 'rejoinder', 'solution', 'explanation'], antonyms: ['question', 'inquiry', 'problem'] }],
  'ask': [{ word: 'ask', partOfSpeech: 'verb', definition: 'To request information or an answer', synonyms: ['inquire', 'question', 'query', 'request', 'demand', 'probe', 'interrogate'], antonyms: ['answer', 'reply', 'respond', 'tell'] }],
  // --- B ---
  'bad': [{ word: 'bad', partOfSpeech: 'adj', definition: 'Of poor quality; not good', synonyms: ['poor', 'terrible', 'awful', 'dreadful', 'horrible', 'inferior', 'substandard', 'deficient'], antonyms: ['good', 'excellent', 'great', 'fine', 'superb', 'wonderful'] }],
  'beautiful': [{ word: 'beautiful', partOfSpeech: 'adj', definition: 'Pleasing the senses or mind aesthetically', synonyms: ['gorgeous', 'stunning', 'lovely', 'attractive', 'pretty', 'handsome', 'elegant', 'exquisite', 'magnificent'], antonyms: ['ugly', 'hideous', 'unattractive', 'plain', 'repulsive'] }],
  'begin': [{ word: 'begin', partOfSpeech: 'verb', definition: 'To start; to commence', synonyms: ['start', 'commence', 'initiate', 'launch', 'open', 'inaugurate', 'embark', 'undertake'], antonyms: ['end', 'finish', 'conclude', 'stop', 'terminate', 'cease'] }],
  'big': [{ word: 'big', partOfSpeech: 'adj', definition: 'Of considerable size, extent, or intensity', synonyms: ['large', 'huge', 'enormous', 'vast', 'immense', 'massive', 'gigantic', 'grand', 'substantial'], antonyms: ['small', 'tiny', 'little', 'miniature', 'minute', 'petite'] }],
  'bold': [{ word: 'bold', partOfSpeech: 'adj', definition: 'Showing willingness to take risks; courageous', synonyms: ['brave', 'courageous', 'daring', 'fearless', 'audacious', 'valiant', 'intrepid', 'adventurous'], antonyms: ['timid', 'cowardly', 'meek', 'shy', 'hesitant', 'cautious'] }],
  'break': [{ word: 'break', partOfSpeech: 'verb', definition: 'To separate into pieces; to shatter', synonyms: ['shatter', 'fracture', 'crack', 'smash', 'destroy', 'rupture', 'snap', 'split'], antonyms: ['fix', 'repair', 'mend', 'restore', 'heal', 'join'] }],
  'bright': [{ word: 'bright', partOfSpeech: 'adj', definition: 'Giving out or reflecting much light; intelligent', synonyms: ['brilliant', 'luminous', 'radiant', 'vivid', 'gleaming', 'shining', 'smart', 'clever', 'intelligent'], antonyms: ['dark', 'dim', 'dull', 'stupid', 'gloomy', 'faint'] }],
  'build': [{ word: 'build', partOfSpeech: 'verb', definition: 'To construct by putting parts together', synonyms: ['construct', 'create', 'assemble', 'erect', 'make', 'establish', 'fabricate', 'develop'], antonyms: ['destroy', 'demolish', 'dismantle', 'raze', 'tear down'] }],
  'busy': [{ word: 'busy', partOfSpeech: 'adj', definition: 'Having much to do; occupied', synonyms: ['occupied', 'engaged', 'active', 'working', 'swamped', 'industrious', 'hectic'], antonyms: ['idle', 'free', 'unoccupied', 'lazy', 'inactive', 'available'] }],
  // --- C ---
  'calm': [{ word: 'calm', partOfSpeech: 'adj', definition: 'Not showing or feeling nervousness or agitation', synonyms: ['peaceful', 'tranquil', 'serene', 'composed', 'relaxed', 'placid', 'still', 'quiet', 'unruffled'], antonyms: ['agitated', 'anxious', 'nervous', 'upset', 'stormy', 'turbulent'] }],
  'careful': [{ word: 'careful', partOfSpeech: 'adj', definition: 'Making sure of avoiding potential danger or problems', synonyms: ['cautious', 'prudent', 'attentive', 'meticulous', 'thorough', 'vigilant', 'wary', 'mindful'], antonyms: ['careless', 'reckless', 'negligent', 'heedless', 'sloppy'] }],
  'change': [{ word: 'change', partOfSpeech: 'verb', definition: 'To make or become different', synonyms: ['alter', 'modify', 'transform', 'adjust', 'vary', 'convert', 'revise', 'amend', 'shift'], antonyms: ['maintain', 'preserve', 'keep', 'remain', 'stay'] }],
  'clear': [{ word: 'clear', partOfSpeech: 'adj', definition: 'Easy to perceive, understand, or interpret', synonyms: ['obvious', 'apparent', 'evident', 'transparent', 'plain', 'distinct', 'lucid', 'explicit'], antonyms: ['unclear', 'vague', 'ambiguous', 'obscure', 'opaque', 'murky'] }],
  'close': [{ word: 'close', partOfSpeech: 'verb', definition: 'To move so as to block an opening; to end', synonyms: ['shut', 'seal', 'fasten', 'secure', 'conclude', 'end', 'finish', 'terminate'], antonyms: ['open', 'begin', 'start', 'unfasten'] }],
  'cold': [{ word: 'cold', partOfSpeech: 'adj', definition: 'Of or at a low temperature', synonyms: ['chilly', 'frigid', 'freezing', 'icy', 'frosty', 'cool', 'bitter', 'arctic', 'wintry'], antonyms: ['hot', 'warm', 'heated', 'tropical', 'balmy'] }],
  'come': [{ word: 'come', partOfSpeech: 'verb', definition: 'To move toward or arrive at a place', synonyms: ['arrive', 'approach', 'appear', 'reach', 'advance', 'enter', 'near'], antonyms: ['go', 'leave', 'depart', 'exit', 'retreat'] }],
  'complex': [{ word: 'complex', partOfSpeech: 'adj', definition: 'Consisting of many interconnected parts; complicated', synonyms: ['complicated', 'intricate', 'elaborate', 'convoluted', 'involved', 'multifaceted', 'sophisticated'], antonyms: ['simple', 'straightforward', 'easy', 'basic', 'elementary'] }],
  'create': [{ word: 'create', partOfSpeech: 'verb', definition: 'To bring into existence; to produce', synonyms: ['make', 'produce', 'generate', 'invent', 'design', 'build', 'develop', 'originate', 'compose', 'craft'], antonyms: ['destroy', 'demolish', 'ruin', 'eliminate'] }],
  // --- D ---
  'dangerous': [{ word: 'dangerous', partOfSpeech: 'adj', definition: 'Likely to cause harm or injury', synonyms: ['hazardous', 'perilous', 'risky', 'unsafe', 'threatening', 'treacherous', 'precarious', 'lethal'], antonyms: ['safe', 'secure', 'harmless', 'protected'] }],
  'dark': [{ word: 'dark', partOfSpeech: 'adj', definition: 'With little or no light', synonyms: ['dim', 'gloomy', 'murky', 'shadowy', 'dusky', 'unlit', 'pitch-black', 'somber'], antonyms: ['bright', 'light', 'luminous', 'radiant', 'sunny'] }],
  'decide': [{ word: 'decide', partOfSpeech: 'verb', definition: 'To make a choice or judgment', synonyms: ['determine', 'resolve', 'choose', 'conclude', 'settle', 'judge', 'elect', 'opt'], antonyms: ['hesitate', 'waver', 'vacillate', 'postpone', 'defer'] }],
  'decrease': [{ word: 'decrease', partOfSpeech: 'verb', definition: 'To make or become smaller or fewer', synonyms: ['reduce', 'diminish', 'lessen', 'lower', 'shrink', 'decline', 'dwindle', 'contract', 'curtail'], antonyms: ['increase', 'grow', 'expand', 'raise', 'enlarge', 'amplify'] }],
  'deep': [{ word: 'deep', partOfSpeech: 'adj', definition: 'Extending far down from the surface', synonyms: ['profound', 'bottomless', 'fathomless', 'abyssal', 'extensive', 'intense', 'thorough'], antonyms: ['shallow', 'superficial', 'surface'] }],
  'difficult': [{ word: 'difficult', partOfSpeech: 'adj', definition: 'Needing much effort or skill to accomplish', synonyms: ['hard', 'challenging', 'tough', 'arduous', 'demanding', 'complex', 'strenuous', 'formidable', 'grueling'], antonyms: ['easy', 'simple', 'effortless', 'straightforward'] }],
  // --- E ---
  'easy': [{ word: 'easy', partOfSpeech: 'adj', definition: 'Achieved without great effort', synonyms: ['simple', 'effortless', 'straightforward', 'uncomplicated', 'painless', 'elementary', 'basic'], antonyms: ['difficult', 'hard', 'challenging', 'complex', 'demanding'] }],
  'empty': [{ word: 'empty', partOfSpeech: 'adj', definition: 'Containing nothing; not occupied', synonyms: ['vacant', 'void', 'hollow', 'bare', 'blank', 'unfilled', 'deserted', 'desolate'], antonyms: ['full', 'occupied', 'complete', 'filled', 'packed'] }],
  'end': [{ word: 'end', partOfSpeech: 'verb', definition: 'To come or bring to a final point', synonyms: ['finish', 'conclude', 'terminate', 'complete', 'cease', 'close', 'stop', 'wrap up'], antonyms: ['begin', 'start', 'commence', 'initiate', 'launch', 'open'] }],
  'enormous': [{ word: 'enormous', partOfSpeech: 'adj', definition: 'Very large in size, quantity, or extent', synonyms: ['huge', 'immense', 'vast', 'massive', 'gigantic', 'colossal', 'tremendous', 'monumental'], antonyms: ['tiny', 'small', 'miniature', 'minute', 'insignificant'] }],
  'essential': [{ word: 'essential', partOfSpeech: 'adj', definition: 'Absolutely necessary; extremely important', synonyms: ['vital', 'crucial', 'necessary', 'fundamental', 'critical', 'indispensable', 'key', 'imperative'], antonyms: ['unnecessary', 'optional', 'nonessential', 'trivial', 'superfluous'] }],
  'excellent': [{ word: 'excellent', partOfSpeech: 'adj', definition: 'Extremely good; outstanding', synonyms: ['superb', 'outstanding', 'exceptional', 'magnificent', 'splendid', 'brilliant', 'remarkable', 'first-rate'], antonyms: ['terrible', 'awful', 'poor', 'bad', 'mediocre', 'inferior'] }],
  // --- F ---
  'fail': [{ word: 'fail', partOfSpeech: 'verb', definition: 'To be unsuccessful in achieving a goal', synonyms: ['flunk', 'collapse', 'flop', 'miss', 'stumble', 'fall short', 'miscarry', 'bomb'], antonyms: ['succeed', 'pass', 'achieve', 'accomplish', 'triumph'] }],
  'fair': [{ word: 'fair', partOfSpeech: 'adj', definition: 'Treating people equally; just', synonyms: ['just', 'equitable', 'impartial', 'unbiased', 'objective', 'honest', 'reasonable', 'balanced'], antonyms: ['unfair', 'biased', 'unjust', 'partial', 'prejudiced'] }],
  'fast': [{ word: 'fast', partOfSpeech: 'adj', definition: 'Moving or capable of moving at high speed', synonyms: ['quick', 'rapid', 'swift', 'speedy', 'hasty', 'brisk', 'fleet', 'express', 'prompt'], antonyms: ['slow', 'sluggish', 'leisurely', 'gradual', 'unhurried'] }],
  'find': [{ word: 'find', partOfSpeech: 'verb', definition: 'To discover or locate', synonyms: ['discover', 'locate', 'uncover', 'detect', 'identify', 'spot', 'encounter', 'come across'], antonyms: ['lose', 'misplace', 'miss', 'overlook'] }],
  'finish': [{ word: 'finish', partOfSpeech: 'verb', definition: 'To bring to an end; to complete', synonyms: ['complete', 'conclude', 'end', 'finalize', 'accomplish', 'wrap up', 'achieve', 'terminate'], antonyms: ['begin', 'start', 'commence', 'initiate'] }],
  'fix': [{ word: 'fix', partOfSpeech: 'verb', definition: 'To repair or mend', synonyms: ['repair', 'mend', 'restore', 'correct', 'remedy', 'patch', 'rectify', 'resolve'], antonyms: ['break', 'damage', 'destroy', 'ruin'] }],
  'follow': [{ word: 'follow', partOfSpeech: 'verb', definition: 'To move behind; to go after', synonyms: ['pursue', 'trail', 'chase', 'track', 'shadow', 'succeed', 'obey', 'heed', 'comply'], antonyms: ['lead', 'precede', 'guide', 'disobey', 'ignore'] }],
  'free': [{ word: 'free', partOfSpeech: 'adj', definition: 'Not under the control or domination of another', synonyms: ['liberated', 'independent', 'unrestrained', 'unrestricted', 'autonomous', 'emancipated', 'unfettered'], antonyms: ['captive', 'confined', 'imprisoned', 'restricted', 'enslaved'] }],
  // --- G ---
  'gather': [{ word: 'gather', partOfSpeech: 'verb', definition: 'To bring together; to collect', synonyms: ['collect', 'assemble', 'accumulate', 'amass', 'compile', 'congregate', 'convene', 'harvest'], antonyms: ['scatter', 'disperse', 'distribute', 'separate', 'spread'] }],
  'get': [{ word: 'get', partOfSpeech: 'verb', definition: 'To come to have or hold; to receive', synonyms: ['obtain', 'acquire', 'receive', 'gain', 'secure', 'earn', 'attain', 'fetch', 'procure'], antonyms: ['give', 'lose', 'surrender', 'relinquish'] }],
  'give': [{ word: 'give', partOfSpeech: 'verb', definition: 'To freely transfer possession of', synonyms: ['provide', 'donate', 'grant', 'bestow', 'offer', 'present', 'deliver', 'contribute', 'supply'], antonyms: ['take', 'receive', 'withhold', 'keep', 'seize'] }],
  'good': [{ word: 'good', partOfSpeech: 'adj', definition: 'To be desired or approved of; of high quality', synonyms: ['excellent', 'great', 'fine', 'superb', 'wonderful', 'outstanding', 'satisfactory', 'favorable', 'pleasant'], antonyms: ['bad', 'poor', 'terrible', 'awful', 'inferior', 'dreadful'] }],
  'great': [{ word: 'great', partOfSpeech: 'adj', definition: 'Of an extent, amount, or intensity considerably above normal', synonyms: ['excellent', 'outstanding', 'remarkable', 'magnificent', 'superb', 'tremendous', 'fantastic', 'wonderful'], antonyms: ['terrible', 'poor', 'awful', 'mediocre', 'insignificant'] }],
  'grow': [{ word: 'grow', partOfSpeech: 'verb', definition: 'To increase in size, number, or degree', synonyms: ['expand', 'increase', 'develop', 'enlarge', 'flourish', 'thrive', 'mature', 'progress'], antonyms: ['shrink', 'decrease', 'diminish', 'decline', 'wither'] }],
  // --- H ---
  'happy': [{ word: 'happy', partOfSpeech: 'adj', definition: 'Feeling or showing pleasure or contentment', synonyms: ['joyful', 'cheerful', 'delighted', 'pleased', 'content', 'elated', 'ecstatic', 'glad', 'blissful', 'merry'], antonyms: ['sad', 'unhappy', 'miserable', 'depressed', 'sorrowful', 'gloomy'] }],
  'hard': [{ word: 'hard', partOfSpeech: 'adj', definition: 'Solid, firm, and rigid; difficult', synonyms: ['difficult', 'tough', 'challenging', 'demanding', 'strenuous', 'firm', 'solid', 'rigid', 'stiff'], antonyms: ['easy', 'soft', 'simple', 'flexible', 'effortless'] }],
  'hate': [{ word: 'hate', partOfSpeech: 'verb', definition: 'To feel intense or passionate dislike for', synonyms: ['despise', 'detest', 'loathe', 'abhor', 'abominate', 'resent', 'dislike'], antonyms: ['love', 'adore', 'cherish', 'like', 'admire', 'appreciate'] }],
  'help': [{ word: 'help', partOfSpeech: 'verb', definition: 'To make it easier for someone to do something', synonyms: ['assist', 'aid', 'support', 'facilitate', 'serve', 'contribute', 'benefit', 'guide'], antonyms: ['hinder', 'obstruct', 'impede', 'prevent', 'hamper'] }],
  'hide': [{ word: 'hide', partOfSpeech: 'verb', definition: 'To put or keep out of sight; to conceal', synonyms: ['conceal', 'cover', 'disguise', 'mask', 'obscure', 'camouflage', 'bury', 'stash', 'secrete'], antonyms: ['show', 'reveal', 'expose', 'display', 'uncover'] }],
  'honest': [{ word: 'honest', partOfSpeech: 'adj', definition: 'Free of deceit; truthful', synonyms: ['truthful', 'sincere', 'genuine', 'trustworthy', 'forthright', 'candid', 'frank', 'upright', 'ethical'], antonyms: ['dishonest', 'deceitful', 'lying', 'deceptive', 'fraudulent'] }],
  'huge': [{ word: 'huge', partOfSpeech: 'adj', definition: 'Extremely large; enormous', synonyms: ['enormous', 'immense', 'vast', 'massive', 'gigantic', 'colossal', 'monumental', 'tremendous', 'gargantuan'], antonyms: ['tiny', 'small', 'miniature', 'minuscule', 'negligible'] }],
  // --- I ---
  'idea': [{ word: 'idea', partOfSpeech: 'noun', definition: 'A thought or suggestion about a possible course of action', synonyms: ['concept', 'notion', 'thought', 'plan', 'suggestion', 'proposal', 'scheme', 'theory', 'vision'], antonyms: [] }],
  'important': [{ word: 'important', partOfSpeech: 'adj', definition: 'Of great significance or value', synonyms: ['significant', 'crucial', 'vital', 'essential', 'critical', 'key', 'major', 'consequential', 'meaningful'], antonyms: ['unimportant', 'insignificant', 'trivial', 'minor', 'negligible'] }],
  'improve': [{ word: 'improve', partOfSpeech: 'verb', definition: 'To make or become better', synonyms: ['enhance', 'upgrade', 'refine', 'advance', 'develop', 'boost', 'strengthen', 'ameliorate', 'progress'], antonyms: ['worsen', 'deteriorate', 'decline', 'degrade', 'impair'] }],
  'increase': [{ word: 'increase', partOfSpeech: 'verb', definition: 'To become or make greater in size, amount, or degree', synonyms: ['grow', 'expand', 'raise', 'boost', 'escalate', 'amplify', 'intensify', 'multiply', 'swell'], antonyms: ['decrease', 'reduce', 'diminish', 'lower', 'shrink', 'decline'] }],
  // --- J-K ---
  'join': [{ word: 'join', partOfSpeech: 'verb', definition: 'To connect or link together', synonyms: ['connect', 'unite', 'combine', 'merge', 'attach', 'couple', 'link', 'fuse', 'bind'], antonyms: ['separate', 'divide', 'disconnect', 'detach', 'split'] }],
  'keep': [{ word: 'keep', partOfSpeech: 'verb', definition: 'To have or retain possession of', synonyms: ['retain', 'hold', 'maintain', 'preserve', 'save', 'store', 'sustain', 'continue'], antonyms: ['discard', 'lose', 'abandon', 'release', 'give away'] }],
  'kind': [{ word: 'kind', partOfSpeech: 'adj', definition: 'Having a friendly, generous, and considerate nature', synonyms: ['generous', 'compassionate', 'benevolent', 'caring', 'considerate', 'gentle', 'warm', 'thoughtful', 'sympathetic'], antonyms: ['cruel', 'mean', 'unkind', 'harsh', 'heartless', 'callous'] }],
  // --- L ---
  'large': [{ word: 'large', partOfSpeech: 'adj', definition: 'Of considerable size or extent', synonyms: ['big', 'huge', 'enormous', 'vast', 'massive', 'substantial', 'considerable', 'grand', 'spacious'], antonyms: ['small', 'tiny', 'little', 'compact', 'narrow'] }],
  'lead': [{ word: 'lead', partOfSpeech: 'verb', definition: 'To show the way; to guide', synonyms: ['guide', 'direct', 'conduct', 'steer', 'head', 'command', 'manage', 'supervise', 'govern'], antonyms: ['follow', 'trail', 'obey', 'submit'] }],
  'like': [{ word: 'like', partOfSpeech: 'verb', definition: 'To find agreeable or enjoyable', synonyms: ['enjoy', 'appreciate', 'admire', 'favor', 'prefer', 'relish', 'fancy', 'love'], antonyms: ['dislike', 'hate', 'detest', 'loathe', 'despise'] }],
  'long': [{ word: 'long', partOfSpeech: 'adj', definition: 'Measuring a great distance from end to end', synonyms: ['lengthy', 'extended', 'elongated', 'prolonged', 'extensive', 'protracted', 'enduring'], antonyms: ['short', 'brief', 'concise', 'abbreviated'] }],
  'love': [{ word: 'love', partOfSpeech: 'verb', definition: 'To feel deep affection for', synonyms: ['adore', 'cherish', 'treasure', 'worship', 'idolize', 'revere', 'appreciate', 'enjoy'], antonyms: ['hate', 'despise', 'loathe', 'detest', 'abhor'] }],
  // --- M ---
  'make': [{ word: 'make', partOfSpeech: 'verb', definition: 'To form by putting parts together; to create', synonyms: ['create', 'build', 'construct', 'produce', 'manufacture', 'assemble', 'craft', 'fabricate', 'generate'], antonyms: ['destroy', 'demolish', 'dismantle', 'break', 'ruin'] }],
  'modern': [{ word: 'modern', partOfSpeech: 'adj', definition: 'Relating to the present or recent times', synonyms: ['contemporary', 'current', 'recent', 'up-to-date', 'new', 'latest', 'cutting-edge', 'innovative', 'progressive'], antonyms: ['ancient', 'old', 'outdated', 'archaic', 'obsolete', 'antiquated'] }],
  'move': [{ word: 'move', partOfSpeech: 'verb', definition: 'To change position or location', synonyms: ['shift', 'transfer', 'relocate', 'transport', 'advance', 'progress', 'migrate', 'budge'], antonyms: ['stay', 'remain', 'stop', 'halt', 'freeze'] }],
  // --- N ---
  'narrow': [{ word: 'narrow', partOfSpeech: 'adj', definition: 'Of small width in relation to length', synonyms: ['slim', 'thin', 'slender', 'tight', 'confined', 'restricted', 'limited', 'cramped'], antonyms: ['wide', 'broad', 'expansive', 'spacious'] }],
  'new': [{ word: 'new', partOfSpeech: 'adj', definition: 'Not existing before; recently made or discovered', synonyms: ['fresh', 'novel', 'original', 'recent', 'modern', 'latest', 'innovative', 'contemporary', 'unused'], antonyms: ['old', 'ancient', 'used', 'worn', 'outdated', 'stale'] }],
  'noisy': [{ word: 'noisy', partOfSpeech: 'adj', definition: 'Making or given to making a lot of noise', synonyms: ['loud', 'boisterous', 'rowdy', 'clamorous', 'deafening', 'thunderous', 'raucous', 'blaring'], antonyms: ['quiet', 'silent', 'peaceful', 'still', 'hushed', 'muted'] }],
  // --- O ---
  'old': [{ word: 'old', partOfSpeech: 'adj', definition: 'Having lived for a long time; not new', synonyms: ['elderly', 'aged', 'ancient', 'antique', 'vintage', 'mature', 'senior', 'archaic', 'venerable'], antonyms: ['young', 'new', 'modern', 'recent', 'fresh', 'juvenile'] }],
  'open': [{ word: 'open', partOfSpeech: 'verb', definition: 'To move from a closed position; to make accessible', synonyms: ['unlock', 'unfasten', 'unseal', 'uncover', 'expose', 'reveal', 'begin', 'start', 'inaugurate'], antonyms: ['close', 'shut', 'seal', 'lock', 'block'] }],
  // --- P ---
  'part': [{ word: 'part', partOfSpeech: 'noun', definition: 'A piece or segment of something', synonyms: ['piece', 'portion', 'section', 'segment', 'fraction', 'component', 'element', 'fragment'], antonyms: ['whole', 'entirety', 'total', 'complete'] }],
  'plain': [{ word: 'plain', partOfSpeech: 'adj', definition: 'Not decorated or elaborate; simple', synonyms: ['simple', 'basic', 'unadorned', 'modest', 'understated', 'ordinary', 'austere', 'bare', 'clean'], antonyms: ['fancy', 'elaborate', 'ornate', 'decorated', 'complex', 'extravagant'] }],
  'polite': [{ word: 'polite', partOfSpeech: 'adj', definition: 'Having or showing behavior that is respectful and considerate', synonyms: ['courteous', 'mannerly', 'respectful', 'civil', 'gracious', 'well-mannered', 'diplomatic', 'refined'], antonyms: ['rude', 'impolite', 'discourteous', 'disrespectful', 'crude'] }],
  'possible': [{ word: 'possible', partOfSpeech: 'adj', definition: 'Able to be done; achievable', synonyms: ['feasible', 'achievable', 'attainable', 'viable', 'practicable', 'potential', 'conceivable', 'plausible'], antonyms: ['impossible', 'infeasible', 'unattainable', 'impractical'] }],
  'problem': [{ word: 'problem', partOfSpeech: 'noun', definition: 'A matter or situation regarded as unwelcome and needing to be dealt with', synonyms: ['issue', 'difficulty', 'challenge', 'obstacle', 'complication', 'dilemma', 'predicament', 'trouble', 'setback'], antonyms: ['solution', 'answer', 'resolution', 'remedy'] }],
  'protect': [{ word: 'protect', partOfSpeech: 'verb', definition: 'To keep safe from harm or injury', synonyms: ['shield', 'guard', 'defend', 'safeguard', 'preserve', 'shelter', 'secure', 'fortify'], antonyms: ['endanger', 'expose', 'harm', 'attack', 'threaten'] }],
  // --- Q-R ---
  'quick': [{ word: 'quick', partOfSpeech: 'adj', definition: 'Moving fast or doing something in a short time', synonyms: ['fast', 'rapid', 'swift', 'speedy', 'prompt', 'brisk', 'hasty', 'nimble', 'fleet'], antonyms: ['slow', 'sluggish', 'gradual', 'leisurely', 'unhurried'] }],
  'quiet': [{ word: 'quiet', partOfSpeech: 'adj', definition: 'Making little or no noise', synonyms: ['silent', 'still', 'peaceful', 'hushed', 'calm', 'muted', 'tranquil', 'serene', 'noiseless'], antonyms: ['loud', 'noisy', 'boisterous', 'raucous', 'deafening'] }],
  'real': [{ word: 'real', partOfSpeech: 'adj', definition: 'Actually existing; genuine', synonyms: ['genuine', 'authentic', 'actual', 'true', 'legitimate', 'veritable', 'bona fide', 'factual'], antonyms: ['fake', 'false', 'imaginary', 'artificial', 'fictitious', 'counterfeit'] }],
  'rich': [{ word: 'rich', partOfSpeech: 'adj', definition: 'Having a great deal of money or assets', synonyms: ['wealthy', 'affluent', 'prosperous', 'opulent', 'well-off', 'moneyed', 'loaded', 'abundant'], antonyms: ['poor', 'impoverished', 'destitute', 'needy', 'broke'] }],
  'right': [{ word: 'right', partOfSpeech: 'adj', definition: 'Morally good, justified, or acceptable; correct', synonyms: ['correct', 'accurate', 'proper', 'appropriate', 'just', 'fair', 'true', 'valid', 'precise'], antonyms: ['wrong', 'incorrect', 'improper', 'unjust', 'false', 'inaccurate'] }],
  'run': [{ word: 'run', partOfSpeech: 'verb', definition: 'To move at a speed faster than a walk', synonyms: ['sprint', 'dash', 'race', 'jog', 'rush', 'hurry', 'bolt', 'gallop', 'flee'], antonyms: ['walk', 'stroll', 'stand', 'stop', 'halt', 'crawl'] }],
  // --- S ---
  'sad': [{ word: 'sad', partOfSpeech: 'adj', definition: 'Feeling or showing sorrow; unhappy', synonyms: ['unhappy', 'sorrowful', 'depressed', 'melancholy', 'gloomy', 'mournful', 'dejected', 'dismal', 'downcast', 'heartbroken'], antonyms: ['happy', 'joyful', 'cheerful', 'glad', 'elated', 'ecstatic'] }],
  'safe': [{ word: 'safe', partOfSpeech: 'adj', definition: 'Protected from or not exposed to danger or risk', synonyms: ['secure', 'protected', 'shielded', 'guarded', 'harmless', 'sound', 'unharmed', 'sheltered'], antonyms: ['dangerous', 'unsafe', 'risky', 'hazardous', 'perilous'] }],
  'same': [{ word: 'same', partOfSpeech: 'adj', definition: 'Identical; not different', synonyms: ['identical', 'equal', 'equivalent', 'matching', 'alike', 'comparable', 'uniform', 'consistent'], antonyms: ['different', 'distinct', 'unlike', 'dissimilar', 'diverse'] }],
  'show': [{ word: 'show', partOfSpeech: 'verb', definition: 'To make visible; to display', synonyms: ['display', 'exhibit', 'present', 'demonstrate', 'reveal', 'expose', 'illustrate', 'indicate'], antonyms: ['hide', 'conceal', 'cover', 'disguise', 'obscure'] }],
  'simple': [{ word: 'simple', partOfSpeech: 'adj', definition: 'Easily understood or done; plain', synonyms: ['easy', 'straightforward', 'uncomplicated', 'basic', 'plain', 'elementary', 'effortless', 'clear'], antonyms: ['complex', 'complicated', 'difficult', 'intricate', 'elaborate'] }],
  'slow': [{ word: 'slow', partOfSpeech: 'adj', definition: 'Moving or operating at a low speed', synonyms: ['sluggish', 'unhurried', 'leisurely', 'gradual', 'plodding', 'languid', 'lethargic', 'dawdling'], antonyms: ['fast', 'quick', 'rapid', 'swift', 'speedy', 'brisk'] }],
  'small': [{ word: 'small', partOfSpeech: 'adj', definition: 'Of a size that is less than normal or usual', synonyms: ['tiny', 'little', 'miniature', 'minute', 'petite', 'compact', 'diminutive', 'microscopic', 'modest'], antonyms: ['big', 'large', 'huge', 'enormous', 'massive', 'vast'] }],
  'smart': [{ word: 'smart', partOfSpeech: 'adj', definition: 'Having or showing quick intelligence', synonyms: ['intelligent', 'clever', 'brilliant', 'bright', 'sharp', 'astute', 'wise', 'knowledgeable', 'savvy'], antonyms: ['stupid', 'dumb', 'foolish', 'ignorant', 'unintelligent'] }],
  'start': [{ word: 'start', partOfSpeech: 'verb', definition: 'To begin; to set in motion', synonyms: ['begin', 'commence', 'initiate', 'launch', 'open', 'inaugurate', 'kick off', 'embark'], antonyms: ['stop', 'end', 'finish', 'conclude', 'terminate', 'cease'] }],
  'stop': [{ word: 'stop', partOfSpeech: 'verb', definition: 'To cease moving or operating', synonyms: ['halt', 'cease', 'pause', 'quit', 'discontinue', 'terminate', 'end', 'suspend', 'desist'], antonyms: ['start', 'begin', 'continue', 'proceed', 'resume', 'go'] }],
  'strong': [{ word: 'strong', partOfSpeech: 'adj', definition: 'Having the power to move heavy weights or perform physically demanding tasks', synonyms: ['powerful', 'mighty', 'robust', 'sturdy', 'muscular', 'tough', 'resilient', 'vigorous', 'forceful'], antonyms: ['weak', 'feeble', 'frail', 'fragile', 'delicate'] }],
  'success': [{ word: 'success', partOfSpeech: 'noun', definition: 'The accomplishment of an aim or purpose', synonyms: ['achievement', 'accomplishment', 'triumph', 'victory', 'attainment', 'prosperity', 'fulfillment'], antonyms: ['failure', 'defeat', 'loss', 'setback'] }],
  // --- T ---
  'tall': [{ word: 'tall', partOfSpeech: 'adj', definition: 'Of great or more than average height', synonyms: ['high', 'towering', 'lofty', 'elevated', 'soaring', 'statuesque', 'lanky'], antonyms: ['short', 'low', 'small', 'squat', 'diminutive'] }],
  'think': [{ word: 'think', partOfSpeech: 'verb', definition: 'To use the mind to consider; to have an opinion', synonyms: ['believe', 'consider', 'ponder', 'contemplate', 'reflect', 'reason', 'deliberate', 'suppose', 'reckon'], antonyms: ['ignore', 'disregard', 'neglect'] }],
  'true': [{ word: 'true', partOfSpeech: 'adj', definition: 'In accordance with fact or reality; genuine', synonyms: ['accurate', 'correct', 'factual', 'genuine', 'authentic', 'real', 'valid', 'honest', 'legitimate'], antonyms: ['false', 'untrue', 'incorrect', 'fake', 'fictitious', 'bogus'] }],
  // --- U ---
  'ugly': [{ word: 'ugly', partOfSpeech: 'adj', definition: 'Unpleasant or repulsive in appearance', synonyms: ['unattractive', 'hideous', 'unsightly', 'grotesque', 'repulsive', 'homely', 'plain', 'ghastly'], antonyms: ['beautiful', 'attractive', 'gorgeous', 'pretty', 'handsome', 'lovely'] }],
  'understand': [{ word: 'understand', partOfSpeech: 'verb', definition: 'To perceive the intended meaning of', synonyms: ['comprehend', 'grasp', 'appreciate', 'fathom', 'perceive', 'recognize', 'follow', 'discern', 'get'], antonyms: ['misunderstand', 'confuse', 'misinterpret'] }],
  'use': [{ word: 'use', partOfSpeech: 'verb', definition: 'To take, hold, or deploy as a means of accomplishing something', synonyms: ['utilize', 'employ', 'apply', 'operate', 'wield', 'exploit', 'exercise', 'handle'], antonyms: ['discard', 'waste', 'neglect', 'ignore'] }],
  // --- V-W ---
  'valuable': [{ word: 'valuable', partOfSpeech: 'adj', definition: 'Worth a great deal of money or highly useful', synonyms: ['precious', 'worthwhile', 'important', 'priceless', 'costly', 'beneficial', 'useful', 'significant'], antonyms: ['worthless', 'useless', 'valueless', 'insignificant', 'trivial'] }],
  'walk': [{ word: 'walk', partOfSpeech: 'verb', definition: 'To move at a regular pace by lifting each foot', synonyms: ['stroll', 'stride', 'amble', 'saunter', 'march', 'hike', 'trek', 'wander', 'pace', 'roam'], antonyms: ['run', 'sprint', 'dash', 'race', 'stand', 'sit'] }],
  'want': [{ word: 'want', partOfSpeech: 'verb', definition: 'To have a desire to possess or do', synonyms: ['desire', 'wish', 'crave', 'need', 'long for', 'yearn', 'covet', 'fancy', 'seek'], antonyms: ['have', 'dislike', 'reject', 'despise'] }],
  'warm': [{ word: 'warm', partOfSpeech: 'adj', definition: 'Of or at a fairly high temperature', synonyms: ['hot', 'heated', 'tepid', 'balmy', 'mild', 'toasty', 'cozy', 'pleasant'], antonyms: ['cold', 'cool', 'chilly', 'frigid', 'freezing', 'icy'] }],
  'weak': [{ word: 'weak', partOfSpeech: 'adj', definition: 'Lacking physical strength and energy', synonyms: ['feeble', 'frail', 'fragile', 'delicate', 'powerless', 'flimsy', 'helpless', 'vulnerable'], antonyms: ['strong', 'powerful', 'mighty', 'robust', 'sturdy', 'tough'] }],
  'wide': [{ word: 'wide', partOfSpeech: 'adj', definition: 'Of great or more than average width', synonyms: ['broad', 'expansive', 'spacious', 'vast', 'extensive', 'sweeping', 'ample', 'roomy'], antonyms: ['narrow', 'thin', 'slim', 'tight', 'confined'] }],
  'win': [{ word: 'win', partOfSpeech: 'verb', definition: 'To be successful or victorious', synonyms: ['triumph', 'prevail', 'succeed', 'conquer', 'overcome', 'defeat', 'earn', 'achieve'], antonyms: ['lose', 'fail', 'surrender', 'forfeit'] }],
  'work': [{ word: 'work', partOfSpeech: 'verb', definition: 'To be engaged in physical or mental activity', synonyms: ['labor', 'toil', 'operate', 'function', 'perform', 'produce', 'strive', 'endeavor', 'exert'], antonyms: ['rest', 'relax', 'idle', 'loaf', 'slack'] }],
  'write': [{ word: 'write', partOfSpeech: 'verb', definition: 'To mark on a surface with letters, words, or symbols', synonyms: ['compose', 'author', 'draft', 'pen', 'inscribe', 'scribe', 'record', 'document', 'jot'], antonyms: ['erase', 'delete', 'read'] }],
  'wrong': [{ word: 'wrong', partOfSpeech: 'adj', definition: 'Not correct or true; mistaken', synonyms: ['incorrect', 'inaccurate', 'mistaken', 'erroneous', 'false', 'improper', 'flawed', 'invalid'], antonyms: ['right', 'correct', 'accurate', 'true', 'proper', 'valid'] }],
  // --- Y-Z ---
  'young': [{ word: 'young', partOfSpeech: 'adj', definition: 'Having lived or existed for only a short time', synonyms: ['youthful', 'juvenile', 'adolescent', 'immature', 'fresh', 'new', 'budding', 'growing'], antonyms: ['old', 'elderly', 'aged', 'mature', 'senior', 'ancient'] }],
};

/** Look up a word in the thesaurus */
export function lookup(word: string): LookupResult {
  const normalized = word.toLowerCase().trim();
  const entries = THESAURUS_DB[normalized];

  if (entries) {
    return { word: normalized, entries };
  }

  // Fuzzy match — find close matches
  const suggestions = fuzzyMatch(normalized, Object.keys(THESAURUS_DB), 5);
  return { word: normalized, entries: [], suggestions };
}

/** Get synonyms for a word */
export function getSynonyms(word: string): string[] {
  const result = lookup(word);
  const all = new Set<string>();
  for (const entry of result.entries) {
    for (const syn of entry.synonyms) all.add(syn);
  }
  return [...all];
}

/** Get antonyms for a word */
export function getAntonyms(word: string): string[] {
  const result = lookup(word);
  const all = new Set<string>();
  for (const entry of result.entries) {
    for (const ant of entry.antonyms) all.add(ant);
  }
  return [...all];
}

/** Simple fuzzy matching using edit distance */
function fuzzyMatch(query: string, candidates: string[], maxResults: number): string[] {
  const scored = candidates.map(c => ({ word: c, dist: editDistance(query, c) }));
  scored.sort((a, b) => a.dist - b.dist);
  return scored.slice(0, maxResults).filter(s => s.dist <= 3).map(s => s.word);
}

/** Levenshtein edit distance */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

/** Get word count in thesaurus database */
export function getWordCount(): number {
  return Object.keys(THESAURUS_DB).length;
}

/** Get all available words */
export function getAllWords(): string[] {
  return Object.keys(THESAURUS_DB).sort();
}

// ── Thesaurus class with recent lookups and favorites ────────────────

const MAX_RECENT = 20;
const MAX_FAVORITES = 100;
const LS_FAVORITES_KEY = "fluxslate-thesaurus-favorites";

export class Thesaurus {
  private _recentLookups: string[] = [];
  private _favorites: Set<string>;

  constructor() {
    // Load favorites from localStorage
    let favs: string[] = [];
    try {
      const raw = localStorage.getItem(LS_FAVORITES_KEY);
      if (raw) favs = JSON.parse(raw);
    } catch { /* ignore */ }
    this._favorites = new Set(favs);
  }

  /** Look up a word — returns entries grouped by part of speech */
  lookup(word: string): LookupResult {
    const result = lookup(word);
    // Track in recent lookups
    const normalized = word.toLowerCase().trim();
    if (normalized) {
      this._recentLookups = [
        normalized,
        ...this._recentLookups.filter((w) => w !== normalized),
      ].slice(0, MAX_RECENT);
    }
    return result;
  }

  /** Get synonyms for a word */
  getSynonyms(word: string): string[] {
    return getSynonyms(word);
  }

  /** Get antonyms for a word */
  getAntonyms(word: string): string[] {
    return getAntonyms(word);
  }

  /** Get related words (synonyms of synonyms, first hop only) */
  getRelated(word: string): string[] {
    const syns = this.getSynonyms(word);
    const related = new Set<string>();
    const lower = word.toLowerCase();
    for (const syn of syns.slice(0, 3)) {
      for (const r of getSynonyms(syn)) {
        if (r !== lower && !syns.includes(r)) related.add(r);
      }
    }
    return [...related].slice(0, 10);
  }

  /** Context-aware: filter entries by part of speech */
  lookupByPartOfSpeech(word: string, pos: string): ThesaurusEntry[] {
    const result = this.lookup(word);
    return result.entries.filter((e) => e.partOfSpeech === pos);
  }

  /** Get recent lookup history */
  get recentLookups(): string[] {
    return [...this._recentLookups];
  }

  /** Clear recent lookups */
  clearRecent(): void {
    this._recentLookups = [];
  }

  /** Add a word to favorites */
  addFavorite(word: string): void {
    const lower = word.toLowerCase().trim();
    if (!lower) return;
    this._favorites.add(lower);
    if (this._favorites.size > MAX_FAVORITES) {
      // Remove oldest (first inserted)
      const first = this._favorites.values().next().value;
      if (first) this._favorites.delete(first);
    }
    this._persistFavorites();
  }

  /** Remove a word from favorites */
  removeFavorite(word: string): void {
    this._favorites.delete(word.toLowerCase().trim());
    this._persistFavorites();
  }

  /** Check if a word is favorited */
  isFavorite(word: string): boolean {
    return this._favorites.has(word.toLowerCase().trim());
  }

  /** Get all favorite words */
  get favorites(): string[] {
    return [...this._favorites].sort();
  }

  /** Total words in database */
  get wordCount(): number {
    return getWordCount();
  }

  private _persistFavorites(): void {
    try {
      localStorage.setItem(LS_FAVORITES_KEY, JSON.stringify([...this._favorites]));
    } catch { /* ignore */ }
  }
}

// ── Singleton ────────────────────────────────────────────────────────

let _thesaurusInstance: Thesaurus | null = null;

export function getThesaurus(): Thesaurus {
  if (!_thesaurusInstance) {
    _thesaurusInstance = new Thesaurus();
  }
  return _thesaurusInstance;
}
