/**
 * AutoCorrect Engine for FluxSlate
 *
 * Provides automatic text correction including:
 * - 200+ common misspelling corrections
 * - Smart quotes (straight → curly)
 * - Smart dashes (-- → em dash, space-dash-space → en dash)
 * - Auto-capitalization after sentence-ending punctuation
 * - Ordinal superscript detection (1st, 2nd, 3rd)
 * - Custom user-defined corrections
 */

// ── Default corrections map (200+ entries) ──────────────────────────

export const DEFAULT_CORRECTIONS: Map<string, string> = new Map([
  // ── A ──
  ["aand", "and"],
  ["abbout", "about"],
  ["abotu", "about"],
  ["abouta", "about a"],
  ["aboutit", "about it"],
  ["abscence", "absence"],
  ["absense", "absence"],
  ["accomodate", "accommodate"],
  ["accomodation", "accommodation"],
  ["acheive", "achieve"],
  ["acheiving", "achieving"],
  ["achievment", "achievement"],
  ["acn", "can"],
  ["acording", "according"],
  ["acorss", "across"],
  ["acquaintence", "acquaintance"],
  ["adress", "address"],
  ["adresing", "addressing"],
  ["agian", "again"],
  ["agianst", "against"],
  ["agin", "again"],
  ["ahppen", "happen"],
  ["ahve", "have"],
  ["allready", "already"],
  ["alot", "a lot"],
  ["alright", "all right"],
  ["amke", "make"],
  ["amoung", "among"],
  ["amung", "among"],
  ["anbd", "and"],
  ["adn", "and"],
  ["anotehr", "another"],
  ["anohter", "another"],
  ["aparent", "apparent"],
  ["apparantly", "apparently"],
  ["apperance", "appearance"],
  ["arguement", "argument"],
  ["arguemnt", "argument"],
  ["aslo", "also"],
  ["ateh", "the"],
  ["awya", "away"],

  // ── B ──
  ["baceause", "because"],
  ["bakc", "back"],
  ["bcak", "back"],
  ["becasue", "because"],
  ["becuase", "because"],
  ["beeing", "being"],
  ["befoer", "before"],
  ["begining", "beginning"],
  ["beleif", "belief"],
  ["beleive", "believe"],
  ["belive", "believe"],
  ["benifit", "benefit"],
  ["benifits", "benefits"],
  ["betwen", "between"],
  ["buisness", "business"],
  ["busines", "business"],
  ["byt", "but"],

  // ── C ──
  ["calender", "calendar"],
  ["cahnge", "change"],
  ["cahnged", "changed"],
  ["canot", "cannot"],
  ["cant", "can't"],
  ["changeing", "changing"],
  ["cheif", "chief"],
  ["claer", "clear"],
  ["clera", "clear"],
  ["comeing", "coming"],
  ["comittee", "committee"],
  ["commited", "committed"],
  ["commitee", "committee"],
  ["completly", "completely"],
  ["concious", "conscious"],
  ["considerd", "considered"],
  ["contian", "contain"],
  ["continous", "continuous"],
  ["convienent", "convenient"],
  ["copywrite", "copyright"],
  ["corect", "correct"],
  ["coudl", "could"],
  ["cpoy", "copy"],
  ["creaet", "create"],
  ["curent", "current"],

  // ── D ──
  ["deatils", "details"],
  ["decison", "decision"],
  ["definately", "definitely"],
  ["definatly", "definitely"],
  ["definetly", "definitely"],
  ["dependant", "dependent"],
  ["desing", "design"],
  ["develope", "develop"],
  ["developement", "development"],
  ["develoment", "development"],
  ["diferent", "different"],
  ["diffrent", "different"],
  ["disapoint", "disappoint"],
  ["dissapear", "disappear"],
  ["dissapoint", "disappoint"],
  ["docu", "document"],
  ["doesnt", "doesn't"],
  ["dont", "don't"],
  ["donw", "down"],

  // ── E ──
  ["eahc", "each"],
  ["ehr", "her"],
  ["embarass", "embarrass"],
  ["enviroment", "environment"],
  ["enviromental", "environmental"],
  ["equiptment", "equipment"],
  ["esle", "else"],
  ["essencial", "essential"],
  ["everytime", "every time"],
  ["excercise", "exercise"],
  ["exmaple", "example"],
  ["expereince", "experience"],
  ["explaination", "explanation"],

  // ── F ──
  ["familar", "familiar"],
  ["feild", "field"],
  ["fianlly", "finally"],
  ["fiel", "file"],
  ["finaly", "finally"],
  ["foriegn", "foreign"],
  ["fourty", "forty"],
  ["freind", "friend"],
  ["frmo", "from"],
  ["frome", "from"],
  ["funciton", "function"],
  ["futher", "further"],

  // ── G ──
  ["gerat", "great"],
  ["geting", "getting"],
  ["goign", "going"],
  ["gonig", "going"],
  ["goverment", "government"],
  ["governemnt", "government"],
  ["grammer", "grammar"],
  ["graet", "great"],
  ["gruop", "group"],
  ["gurantee", "guarantee"],

  // ── H ──
  ["happend", "happened"],
  ["haev", "have"],
  ["hav", "have"],
  ["haveing", "having"],
  ["heared", "heard"],
  ["heigth", "height"],
  ["helpfull", "helpful"],
  ["herat", "heart"],
  ["hsa", "has"],
  ["hte", "the"],
  ["htere", "there"],
  ["htey", "they"],
  ["hting", "thing"],
  ["htink", "think"],
  ["htis", "this"],

  // ── I ──
  ["idae", "idea"],
  ["idaes", "ideas"],
  ["imediate", "immediate"],
  ["immediatly", "immediately"],
  ["importnat", "important"],
  ["incldue", "include"],
  ["independant", "independent"],
  ["indepedent", "independent"],
  ["infomation", "information"],
  ["informaiton", "information"],
  ["insted", "instead"],
  ["inteh", "in the"],
  ["intresting", "interesting"],
  ["isnt", "isn't"],
  ["itis", "it is"],
  ["itnerest", "interest"],
  ["itwas", "it was"],
  ["iwll", "will"],
  ["iwth", "with"],

  // ── J/K ──
  ["jsut", "just"],
  ["knwo", "know"],
  ["konw", "know"],

  // ── L ──
  ["langauge", "language"],
  ["lenght", "length"],
  ["liek", "like"],
  ["lisence", "license"],
  ["littel", "little"],
  ["lsat", "last"],
  ["lvoe", "love"],

  // ── M ──
  ["maintainance", "maintenance"],
  ["makeing", "making"],
  ["managment", "management"],
  ["manger", "manager"],
  ["mear", "near"],
  ["milennium", "millennium"],
  ["mispell", "misspell"],
  ["mkae", "make"],
  ["moeny", "money"],
  ["moer", "more"],
  ["msot", "most"],
  ["muhc", "much"],
  ["mvoe", "move"],

  // ── N ──
  ["nkow", "know"],
  ["nwe", "new"],
  ["necesary", "necessary"],
  ["neccessary", "necessary"],
  ["negotation", "negotiation"],
  ["nto", "not"],
  ["nothign", "nothing"],

  // ── O ──
  ["occassion", "occasion"],
  ["occured", "occurred"],
  ["occurence", "occurrence"],
  ["ofthe", "of the"],
  ["omre", "more"],
  ["onyl", "only"],
  ["oppurtunity", "opportunity"],
  ["orignal", "original"],
  ["otehr", "other"],
  ["ouput", "output"],
  ["owrk", "work"],

  // ── P ──
  ["particualr", "particular"],
  ["pateint", "patient"],
  ["peice", "piece"],
  ["peopel", "people"],
  ["peronal", "personal"],
  ["persnol", "personal"],
  ["planed", "planned"],
  ["plaese", "please"],
  ["poeple", "people"],
  ["poitn", "point"],
  ["posession", "possession"],
  ["potentialy", "potentially"],
  ["preffer", "prefer"],
  ["privelege", "privilege"],
  ["probaly", "probably"],
  ["probelm", "problem"],
  ["progam", "program"],
  ["programing", "programming"],
  ["probelms", "problems"],
  ["proejct", "project"],
  ["prominant", "prominent"],
  ["publically", "publicly"],

  // ── Q ──
  ["questoin", "question"],
  ["quesiton", "question"],

  // ── R ──
  ["realy", "really"],
  ["reccomend", "recommend"],
  ["recieve", "receive"],
  ["reciept", "receipt"],
  ["reconize", "recognize"],
  ["referance", "reference"],
  ["religous", "religious"],
  ["remeber", "remember"],
  ["reprot", "report"],
  ["requirment", "requirement"],
  ["resutl", "result"],
  ["reuslt", "result"],
  ["reveiw", "review"],
  ["runnign", "running"],

  // ── S ──
  ["safty", "safety"],
  ["saem", "same"],
  ["schedual", "schedule"],
  ["seach", "search"],
  ["seperate", "separate"],
  ["shoudl", "should"],
  ["similiar", "similar"],
  ["sincerly", "sincerely"],
  ["smae", "same"],
  ["soem", "some"],
  ["soemthing", "something"],
  ["speach", "speech"],
  ["strat", "start"],
  ["strentgh", "strength"],
  ["sturcture", "structure"],
  ["succesful", "successful"],
  ["successfull", "successful"],
  ["sucess", "success"],
  ["suposed", "supposed"],
  ["suprise", "surprise"],
  ["syas", "says"],
  ["sytem", "system"],

  // ── T ──
  ["tahn", "than"],
  ["taht", "that"],
  ["teh", "the"],
  ["thats", "that's"],
  ["ther", "there"],
  ["theri", "their"],
  ["thier", "their"],
  ["thnig", "thing"],
  ["thnak", "thank"],
  ["thnaks", "thanks"],
  ["thougth", "thought"],
  ["throuhg", "through"],
  ["tiem", "time"],
  ["tihs", "this"],
  ["tnhe", "the"],
  ["todya", "today"],
  ["togehter", "together"],
  ["togther", "together"],
  ["tommorrow", "tomorrow"],
  ["tongiht", "tonight"],
  ["truely", "truly"],
  ["tyhe", "the"],
  ["tpye", "type"],

  // ── U ──
  ["undecided", "undecided"],
  ["unitl", "until"],
  ["unkown", "unknown"],
  ["unles", "unless"],
  ["untill", "until"],
  ["usefull", "useful"],
  ["useing", "using"],
  ["usally", "usually"],
  ["ususally", "usually"],

  // ── V ──
  ["veyr", "very"],
  ["vrey", "very"],

  // ── W ──
  ["waht", "what"],
  ["wanna", "want to"],
  ["wasnt", "wasn't"],
  ["wehn", "when"],
  ["werre", "were"],
  ["whcih", "which"],
  ["whent", "went"],
  ["wher", "where"],
  ["whihc", "which"],
  ["whith", "with"],
  ["wiht", "with"],
  ["wihout", "without"],
  ["willbe", "will be"],
  ["withe", "with"],
  ["withotu", "without"],
  ["wnat", "want"],
  ["wnated", "wanted"],
  ["wokr", "work"],
  ["woudl", "would"],
  ["wouldnt", "wouldn't"],
  ["writting", "writing"],
  ["writeing", "writing"],
  ["wtih", "with"],

  // ── Y/Z ──
  ["yera", "year"],
  ["yeras", "years"],
  ["yoru", "your"],
  ["youre", "you're"],
  ["yuor", "your"],
]);

// ── Ordinal pattern ─────────────────────────────────────────────────

/** Matches ordinal numbers: 1st, 2nd, 3rd, 4th, 21st, 22nd, 23rd, 111th, etc. */
const ORDINAL_REGEX = /\b(\d+)(st|nd|rd|th)\b/g;

/** Sentence-ending punctuation followed by whitespace and a lowercase letter */
const AUTO_CAP_REGEX = /([.!?])\s+([a-z])/g;

// ── Smart quote helpers ─────────────────────────────────────────────

/**
 * Heuristically convert straight quotes to curly (typographic) quotes.
 *
 * Rules:
 * - A double quote preceded by whitespace or at string start → opening "
 * - A double quote preceded by a non-whitespace character → closing "
 * - Same logic for single quotes, with extra care to not mangle apostrophes
 */
function applySmartQuotes(input: string): string {
  let result = "";
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const prev = i > 0 ? input[i - 1] : "";

    if (ch === '"') {
      // Opening if at start, after whitespace, or after opening paren/bracket
      const isOpening = i === 0 || /[\s(\[{]/.test(prev);
      result += isOpening ? "\u201C" : "\u201D";
    } else if (ch === "'") {
      // Detect apostrophe: preceded by a letter and followed by a letter (e.g. don't, it's)
      const next = i < input.length - 1 ? input[i + 1] : "";
      const isApostrophe = /[a-zA-Z]/.test(prev) && /[a-zA-Z]/.test(next);
      if (isApostrophe) {
        result += "\u2019"; // Right single quote (also serves as apostrophe)
      } else {
        const isOpening = i === 0 || /[\s(\[{]/.test(prev);
        result += isOpening ? "\u2018" : "\u2019";
      }
    } else {
      result += ch;
    }
  }
  return result;
}

// ── Smart dash helpers ──────────────────────────────────────────────

/**
 * Convert dash sequences to typographic dashes:
 * - `--` (double hyphen) → em dash (U+2014)
 * - ` - ` (space-hyphen-space) → en dash with spaces (U+2013)
 */
function applySmartDashes(input: string): string {
  // Em dash: -- (not preceded/followed by -)
  let result = input.replace(/(?<!-)--(?!-)/g, "\u2014");
  // En dash: space-hyphen-space (but not already converted em dashes)
  result = result.replace(/ - /g, " \u2013 ");
  return result;
}

// ── AutoCorrect Engine ──────────────────────────────────────────────

export interface OrdinalMatch {
  /** Full matched text, e.g. "1st" */
  text: string;
  /** The numeric portion, e.g. "1" */
  number: string;
  /** The ordinal suffix, e.g. "st" */
  suffix: string;
  /** Start index in the processed string */
  index: number;
}

export class AutoCorrectEngine {
  private corrections: Map<string, string>;
  private smartQuotesEnabled: boolean;
  private smartDashesEnabled: boolean;
  private autoCapsEnabled: boolean;

  constructor() {
    // Clone the default map so mutations don't affect the shared default
    this.corrections = new Map(DEFAULT_CORRECTIONS);
    this.smartQuotesEnabled = true;
    this.smartDashesEnabled = true;
    this.autoCapsEnabled = true;
  }

  // ── Configuration ───────────────────────────────────────────────

  /** Enable or disable smart (curly) quote replacement. */
  toggleSmartQuotes(enabled: boolean): void {
    this.smartQuotesEnabled = enabled;
  }

  /** Enable or disable smart dash replacement (-- → em, space-dash-space → en). */
  toggleSmartDashes(enabled: boolean): void {
    this.smartDashesEnabled = enabled;
  }

  /** Enable or disable auto-capitalization after sentence-ending punctuation. */
  toggleAutoCapitalization(enabled: boolean): void {
    this.autoCapsEnabled = enabled;
  }

  // ── Rule management ─────────────────────────────────────────────

  /** Add or overwrite a correction rule. */
  addRule(from: string, to: string): void {
    this.corrections.set(from.toLowerCase(), to);
  }

  /** Remove a correction rule. Returns true if the rule existed. */
  removeRule(from: string): boolean {
    return this.corrections.delete(from.toLowerCase());
  }

  /** Check if a correction rule exists for the given word. */
  hasRule(from: string): boolean {
    return this.corrections.has(from.toLowerCase());
  }

  /** Get the correction for a word, or undefined if no rule exists. */
  getCorrection(from: string): string | undefined {
    return this.corrections.get(from.toLowerCase());
  }

  /** Return the total number of active correction rules. */
  get ruleCount(): number {
    return this.corrections.size;
  }

  /** Reset corrections to the built-in defaults, discarding user additions. */
  resetToDefaults(): void {
    this.corrections = new Map(DEFAULT_CORRECTIONS);
  }

  // ── Ordinal detection ───────────────────────────────────────────

  /**
   * Find all ordinal numbers in the text (1st, 2nd, 3rd, 4th, 21st, etc.).
   * Returns match info that can be used by the editor to apply superscript
   * formatting to the suffix portion.
   */
  detectOrdinals(text: string): OrdinalMatch[] {
    const matches: OrdinalMatch[] = [];
    ORDINAL_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = ORDINAL_REGEX.exec(text)) !== null) {
      const num = m[1];
      const suffix = m[2];
      // Validate the suffix is correct for the number
      if (isValidOrdinalSuffix(parseInt(num, 10), suffix)) {
        matches.push({
          text: m[0],
          number: num,
          suffix,
          index: m.index,
        });
      }
    }
    return matches;
  }

  // ── Main processing ─────────────────────────────────────────────

  /**
   * Process text through all enabled autocorrect features.
   *
   * Pipeline order:
   * 1. Word-level misspelling corrections
   * 2. Auto-capitalization after sentence-ending punctuation
   * 3. Smart dashes
   * 4. Smart quotes
   *
   * The order matters: corrections run first so smart punctuation
   * operates on already-corrected text.
   */
  process(text: string): string {
    let result = text;

    // 1. Word-level corrections
    result = this.applyCorrections(result);

    // 2. Auto-capitalization
    if (this.autoCapsEnabled) {
      result = this.applyAutoCapitalization(result);
    }

    // 3. Smart dashes (before quotes so dashes in quoted text are handled)
    if (this.smartDashesEnabled) {
      result = applySmartDashes(result);
    }

    // 4. Smart quotes
    if (this.smartQuotesEnabled) {
      result = applySmartQuotes(result);
    }

    return result;
  }

  // ── Internal ────────────────────────────────────────────────────

  /** Replace misspelled words using the corrections map. */
  private applyCorrections(input: string): string {
    // Match word boundaries: sequences of word characters
    return input.replace(/\b([a-zA-Z']+)\b/g, (match) => {
      const lower = match.toLowerCase();
      const correction = this.corrections.get(lower);
      if (!correction) return match;

      // Preserve original casing pattern
      return matchCase(match, correction);
    });
  }

  /** Capitalize the first letter after sentence-ending punctuation + whitespace. */
  private applyAutoCapitalization(input: string): string {
    return input.replace(AUTO_CAP_REGEX, (_match, punct: string, letter: string) => {
      return punct + " " + letter.toUpperCase();
    });
  }
}

// ── Utility functions ───────────────────────────────────────────────

/**
 * Apply the casing pattern of `original` to `replacement`.
 *
 * Patterns handled:
 * - ALL CAPS → ALL CAPS
 * - Title Case (first letter upper) → Title Case
 * - lowercase → lowercase
 */
function matchCase(original: string, replacement: string): string {
  if (original === original.toUpperCase()) {
    return replacement.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Check whether an ordinal suffix is valid for the given number.
 *
 * English ordinal rules:
 * - Numbers ending in 11, 12, 13 → "th"
 * - Numbers ending in 1 → "st"
 * - Numbers ending in 2 → "nd"
 * - Numbers ending in 3 → "rd"
 * - Everything else → "th"
 */
function isValidOrdinalSuffix(n: number, suffix: string): boolean {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return suffix === "th";
  }
  const mod10 = n % 10;
  switch (mod10) {
    case 1: return suffix === "st";
    case 2: return suffix === "nd";
    case 3: return suffix === "rd";
    default: return suffix === "th";
  }
}
