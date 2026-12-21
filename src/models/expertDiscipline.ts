// Which discipline an expert's sign-up answers point to, for opening Pick
// your tracks in the right place. A port of the app's
// lib/models/expert_discipline_match.dart (Dec 20, 2026): same phrases, same
// rules, so an expert lands in the same discipline on the phone and the web.
//
// It reads the area of expertise first, then the job title, then the bio
// (never the company: "Lawrence Livermore National Laboratory" says nothing
// about the person). Each field is searched for words and phrases that only
// belong to one discipline ("music", "attorney", "genetics"). Phrases are
// tried longest first and use up the words they match, so "sound engineer"
// counts as music, never as "engineer", and "state of the art" is not art.
//
// Wrong is worse than unknown, so it only names one discipline when the
// first answer with any match points to exactly one: every phrase found in
// it shares that discipline ("Robotics, Bioengineering" is TechVerse,
// because bioengineering fits TechVerse and BioSphere). An answer that names
// two different disciplines ("Music and marketing") always asks. A phrase
// that fits two on its own ("bioengineering", "game design") leaves a pair a
// later answer may narrow ("Bioengineering" with the job title "Robotics
// engineer" is TechVerse). Words that fit several disciplines ("design",
// "science", "research", "data", "director") are left out on purpose.

const TECH = 'techverse';
const VENTURE = 'ventureverse';
const BIO = 'biosphere';
const NOVA = 'novasphere';
const CIVIC = 'civicverse';
const IMAGINE = 'imaginex';
const ORDER = [TECH, VENTURE, BIO, NOVA, CIVIC, IMAGINE];

export type AnswerField = 'expertise' | 'title' | 'bio';

export interface ExpertDisciplineMatch {
  /** The one discipline the answers point to, or null. */
  disciplineId: string | null;
  /** Every discipline the answers fit, when there is no single one. Empty when nothing matched. */
  candidates: string[];
  /** The answers that decided it, in order. */
  fields: AnswerField[];
}

/**
 * Phrase → the disciplines it belongs to. An empty list uses the words up
 * without counting for anything. Written already normalized: lower case,
 * single spaces, no punctuation. A trailing "s" or "es" also matches.
 */
export const DISCIPLINE_PHRASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  // Used up so they don't count for the shorter words inside them.
  ['state of the art', []],
  ['martial art', []],
  ['culinary art', []],
  ['liberal art', []],
  ['art of', []],
  ['scientific literature', []],
  ['research literature', []],
  ['literature review', []],
  ['real estate developer', []],
  ['property developer', []],
  ['curriculum developer', []],
  ['social engineering', []],
  ['financial engineering', []],
  ['financial health', []],
  ['instructional design', []],
  ['experimental design', []],
  ['medical coding', []],
  ['thin film', []],
  ['moore s law', []],
  ['acting director', []],
  ['acting chair', []],
  ['acting head', []],
  ['bad actor', []],
  ['in law', []],
  ['business climate', []],
  ['political climate', []],
  ['environmental design', []],

  // Two disciplines at once.
  ['bioengineering', [BIO, TECH]],
  ['bioengineer', [BIO, TECH]],
  ['biomedical engineering', [BIO, TECH]],
  ['biomedical engineer', [BIO, TECH]],
  ['medical device', [BIO, TECH]],
  ['medical imaging', [BIO, TECH]],
  ['health tech', [BIO, TECH]],
  ['bioinformatics', [BIO, TECH]],
  ['computational biology', [BIO, TECH]],
  ['environmental engineering', [NOVA, TECH]],
  ['environmental engineer', [NOVA, TECH]],
  ['materials science', [NOVA, TECH]],
  ['space exploration', [NOVA, TECH]],
  ['game design', [TECH, IMAGINE]],
  ['game designer', [TECH, IMAGINE]],
  ['ux', [TECH, IMAGINE]],
  ['ui ux', [TECH, IMAGINE]],
  ['user experience', [TECH, IMAGINE]],
  ['interaction design', [TECH, IMAGINE]],
  ['web design', [TECH, IMAGINE]],
  ['web designer', [TECH, IMAGINE]],
  ['3d modeling', [TECH, IMAGINE]],
  ['sales engineer', [TECH, VENTURE]],
  ['product management', [TECH, VENTURE]],
  ['product manager', [TECH, VENTURE]],
  ['legal tech', [CIVIC, TECH]],
  ['tech policy', [CIVIC, TECH]],
  ['technology policy', [CIVIC, TECH]],
  ['ai policy', [CIVIC, TECH]],
  ['ai ethics', [CIVIC, TECH]],
  ['civic tech', [CIVIC, TECH]],
  ['health policy', [BIO, CIVIC]],
  ['bioethics', [BIO, CIVIC]],
  ['environmental policy', [NOVA, CIVIC]],
  ['environmental law', [NOVA, CIVIC]],
  ['climate policy', [NOVA, CIVIC]],
  ['energy policy', [NOVA, CIVIC]],
  ['biology', [BIO, NOVA]],
  ['biologist', [BIO, NOVA]],
  ['biochemistry', [BIO, NOVA]],
  ['biochemist', [BIO, NOVA]],
  ['economics', [VENTURE, CIVIC]],
  ['economist', [VENTURE, CIVIC]],
  ['journalism', [IMAGINE, CIVIC]],
  ['journalist', [IMAGINE, CIVIC]],
  ['mathematics', [NOVA, TECH]],
  ['mathematician', [NOVA, TECH]],

  // TechVerse: computer science, AI, engineering, CAD, product design.
  ['software', [TECH]],
  ['developer', [TECH]],
  ['programmer', [TECH]],
  ['programming', [TECH]],
  ['coding', [TECH]],
  ['computer science', [TECH]],
  ['computer scientist', [TECH]],
  ['computer engineering', [TECH]],
  ['computing', [TECH]],
  ['cybersecurity', [TECH]],
  ['cyber security', [TECH]],
  ['information security', [TECH]],
  ['data science', [TECH]],
  ['data scientist', [TECH]],
  ['data engineer', [TECH]],
  ['data analyst', [TECH]],
  ['machine learning', [TECH]],
  ['deep learning', [TECH]],
  ['neural network', [TECH]],
  ['artificial intelligence', [TECH]],
  ['ai', [TECH]],
  ['genetic algorithm', [TECH]],
  ['threat actor', [TECH]],
  ['robotics', [TECH]],
  ['robot', [TECH]],
  ['engineer', [TECH]],
  ['engineering', [TECH]],
  ['aerospace', [TECH]],
  ['aeronautic', [TECH]],
  ['hardware', [TECH]],
  ['firmware', [TECH]],
  ['embedded system', [TECH]],
  ['electronics', [TECH]],
  ['semiconductor', [TECH]],
  ['circuit design', [TECH]],
  ['chip design', [TECH]],
  ['cloud computing', [TECH]],
  ['devops', [TECH]],
  ['cad', [TECH]],
  ['cadathon', [TECH]],
  ['computer aided design', [TECH]],
  ['solidworks', [TECH]],
  ['autocad', [TECH]],
  ['3d printing', [TECH]],
  ['product design', [TECH]],
  ['product designer', [TECH]],
  ['industrial design', [TECH]],
  ['industrial designer', [TECH]],
  ['mechanical design', [TECH]],
  ['ceramic engineering', [TECH]],

  // VentureVerse: entrepreneurship and marketing.
  ['entrepreneur', [VENTURE]],
  ['entrepreneurship', [VENTURE]],
  ['entrepreneurial', [VENTURE]],
  ['founder', [VENTURE]],
  ['cofounder', [VENTURE]],
  ['co founder', [VENTURE]],
  ['startup', [VENTURE]],
  ['start up', [VENTURE]],
  ['venture capital', [VENTURE]],
  ['venture capitalist', [VENTURE]],
  ['angel investor', [VENTURE]],
  ['investor', [VENTURE]],
  ['marketing', [VENTURE]],
  ['marketer', [VENTURE]],
  ['advertising', [VENTURE]],
  ['branding', [VENTURE]],
  ['brand strategy', [VENTURE]],
  ['brand manager', [VENTURE]],
  ['public relations', [VENTURE]],
  ['social media', [VENTURE]],
  ['sales', [VENTURE]],
  ['business development', [VENTURE]],
  ['small business', [VENTURE]],
  ['business owner', [VENTURE]],
  ['business strategy', [VENTURE]],
  ['business administration', [VENTURE]],
  ['mba', [VENTURE]],
  ['e commerce', [VENTURE]],
  ['ecommerce', [VENTURE]],
  ['shark tank', [VENTURE]],

  // BioSphere: psychology, genetics, health sciences.
  ['psychology', [BIO]],
  ['psychologist', [BIO]],
  ['psychiatry', [BIO]],
  ['psychiatrist', [BIO]],
  ['psychotherapist', [BIO]],
  ['therapist', [BIO]],
  ['therapy', [BIO]],
  ['mental health', [BIO]],
  ['behavioral science', [BIO]],
  ['cognitive science', [BIO]],
  ['neuroscience', [BIO]],
  ['neuroscientist', [BIO]],
  ['genetics', [BIO]],
  ['geneticist', [BIO]],
  ['genetic', [BIO]],
  ['genomics', [BIO]],
  ['dna', [BIO]],
  ['crispr', [BIO]],
  ['drug developer', [BIO]],
  ['drug development', [BIO]],
  ['drug discovery', [BIO]],
  ['biotech', [BIO]],
  ['biotechnology', [BIO]],
  ['molecular biology', [BIO]],
  ['cell biology', [BIO]],
  ['microbiology', [BIO]],
  ['microbiologist', [BIO]],
  ['immunology', [BIO]],
  ['virology', [BIO]],
  ['biomedical', [BIO]],
  ['medicine', [BIO]],
  ['medical', [BIO]],
  ['physician', [BIO]],
  ['surgeon', [BIO]],
  ['surgery', [BIO]],
  ['nurse', [BIO]],
  ['nursing', [BIO]],
  ['pharmacist', [BIO]],
  ['pharmacy', [BIO]],
  ['pharmaceutical', [BIO]],
  ['pharmacology', [BIO]],
  ['dentist', [BIO]],
  ['dental', [BIO]],
  ['dentistry', [BIO]],
  ['veterinarian', [BIO]],
  ['public health', [BIO]],
  ['epidemiology', [BIO]],
  ['epidemiologist', [BIO]],
  ['health science', [BIO]],
  ['healthcare', [BIO]],
  ['health care', [BIO]],
  ['health', [BIO]],
  ['kinesiology', [BIO]],
  ['nutrition', [BIO]],
  ['nutritionist', [BIO]],
  ['dietitian', [BIO]],
  ['pediatric', [BIO]],
  ['pediatrician', [BIO]],
  ['oncology', [BIO]],
  ['cardiology', [BIO]],
  ['radiology', [BIO]],
  ['clinical', [BIO]],
  ['anatomy', [BIO]],
  ['physiology', [BIO]],

  // NovaSphere: core sciences, climate change and sustainability.
  ['physics', [NOVA]],
  ['physicist', [NOVA]],
  ['astrophysics', [NOVA]],
  ['astrophysicist', [NOVA]],
  ['astronomy', [NOVA]],
  ['astronomer', [NOVA]],
  ['space science', [NOVA]],
  ['planetary science', [NOVA]],
  ['chemistry', [NOVA]],
  ['chemist', [NOVA]],
  ['geology', [NOVA]],
  ['geologist', [NOVA]],
  ['geoscience', [NOVA]],
  ['earth science', [NOVA]],
  ['oceanography', [NOVA]],
  ['oceanographer', [NOVA]],
  ['meteorology', [NOVA]],
  ['meteorologist', [NOVA]],
  ['atmospheric science', [NOVA]],
  ['climate', [NOVA]],
  ['climatologist', [NOVA]],
  ['sustainability', [NOVA]],
  ['sustainable', [NOVA]],
  ['renewable energy', [NOVA]],
  ['renewables', [NOVA]],
  ['clean energy', [NOVA]],
  ['solar energy', [NOVA]],
  ['conservation', [NOVA]],
  ['environmental science', [NOVA]],
  ['environmental scientist', [NOVA]],
  ['environmental', [NOVA]],
  ['ecology', [NOVA]],
  ['ecologist', [NOVA]],
  ['marine biology', [NOVA]],
  ['marine biologist', [NOVA]],
  ['zoology', [NOVA]],
  ['botany', [NOVA]],
  ['wildlife', [NOVA]],

  // CivicVerse: mock trial, government, policy and rights.
  ['law', [CIVIC]],
  ['lawyer', [CIVIC]],
  ['attorney', [CIVIC]],
  ['legal', [CIVIC]],
  ['paralegal', [CIVIC]],
  ['judicial', [CIVIC]],
  ['judiciary', [CIVIC]],
  ['litigation', [CIVIC]],
  ['litigator', [CIVIC]],
  ['prosecutor', [CIVIC]],
  ['public defender', [CIVIC]],
  ['mock trial', [CIVIC]],
  ['courtroom', [CIVIC]],
  ['constitutional', [CIVIC]],
  ['civil rights', [CIVIC]],
  ['civil liberties', [CIVIC]],
  ['human rights', [CIVIC]],
  ['social justice', [CIVIC]],
  ['government', [CIVIC]],
  ['public policy', [CIVIC]],
  ['policy analyst', [CIVIC]],
  ['policy advisor', [CIVIC]],
  ['foreign policy', [CIVIC]],
  ['public administration', [CIVIC]],
  ['political science', [CIVIC]],
  ['politics', [CIVIC]],
  ['political', [CIVIC]],
  ['politician', [CIVIC]],
  ['civics', [CIVIC]],
  ['civic', [CIVIC]],
  ['city council', [CIVIC]],
  ['council member', [CIVIC]],
  ['mayor', [CIVIC]],
  ['legislature', [CIVIC]],
  ['legislative', [CIVIC]],
  ['legislator', [CIVIC]],
  ['senator', [CIVIC]],
  ['elected official', [CIVIC]],
  ['diplomat', [CIVIC]],
  ['diplomacy', [CIVIC]],
  ['international relations', [CIVIC]],
  ['urban planning', [CIVIC]],
  ['city planning', [CIVIC]],
  ['city planner', [CIVIC]],
  ['law enforcement', [CIVIC]],
  ['police', [CIVIC]],

  // ImagineX: arts, literature, music, drama and improv.
  ['art', [IMAGINE]],
  ['artist', [IMAGINE]],
  ['fine art', [IMAGINE]],
  ['art director', [IMAGINE]],
  ['painting', [IMAGINE]],
  ['painter', [IMAGINE]],
  ['illustration', [IMAGINE]],
  ['illustrator', [IMAGINE]],
  ['graphic design', [IMAGINE]],
  ['graphic designer', [IMAGINE]],
  ['fashion design', [IMAGINE]],
  ['fashion designer', [IMAGINE]],
  ['interior design', [IMAGINE]],
  ['interior designer', [IMAGINE]],
  ['set design', [IMAGINE]],
  ['costume design', [IMAGINE]],
  ['animation', [IMAGINE]],
  ['animator', [IMAGINE]],
  ['photography', [IMAGINE]],
  ['photographer', [IMAGINE]],
  ['sculpture', [IMAGINE]],
  ['sculptor', [IMAGINE]],
  ['ceramics', [IMAGINE]],
  ['music', [IMAGINE]],
  ['musician', [IMAGINE]],
  ['musical', [IMAGINE]],
  ['composer', [IMAGINE]],
  ['songwriter', [IMAGINE]],
  ['singer', [IMAGINE]],
  ['vocalist', [IMAGINE]],
  ['pianist', [IMAGINE]],
  ['piano', [IMAGINE]],
  ['guitar', [IMAGINE]],
  ['guitarist', [IMAGINE]],
  ['violin', [IMAGINE]],
  ['violinist', [IMAGINE]],
  ['cellist', [IMAGINE]],
  ['drummer', [IMAGINE]],
  ['orchestra', [IMAGINE]],
  ['choir', [IMAGINE]],
  ['audio engineer', [IMAGINE]],
  ['sound engineer', [IMAGINE]],
  ['sound design', [IMAGINE]],
  ['theatre', [IMAGINE]],
  ['theater', [IMAGINE]],
  ['drama', [IMAGINE]],
  ['improv', [IMAGINE]],
  ['actor', [IMAGINE]],
  ['actress', [IMAGINE]],
  ['acting coach', [IMAGINE]],
  ['playwright', [IMAGINE]],
  ['film', [IMAGINE]],
  ['filmmaker', [IMAGINE]],
  ['filmmaking', [IMAGINE]],
  ['cinematographer', [IMAGINE]],
  ['screenwriter', [IMAGINE]],
  ['screenwriting', [IMAGINE]],
  ['dance', [IMAGINE]],
  ['dancer', [IMAGINE]],
  ['choreographer', [IMAGINE]],
  ['choreography', [IMAGINE]],
  ['literature', [IMAGINE]],
  ['literary', [IMAGINE]],
  ['poetry', [IMAGINE]],
  ['poet', [IMAGINE]],
  ['novelist', [IMAGINE]],
  ['creative writing', [IMAGINE]],
  ['fiction', [IMAGINE]],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Longest phrases first, so the long ones use their words up first. */
const PATTERNS: Array<[RegExp, readonly string[]]> = [...DISCIPLINE_PHRASES]
  .sort(([a], [b]) => b.split(' ').length - a.split(' ').length || b.length - a.length)
  .map(([k, ids]) => [new RegExp(`(?<![a-z0-9])${escape(k)}(?:s|es)?(?![a-z0-9])`, 'g'), ids]);

const normalize = (t: string) => t.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/** The disciplines of each phrase found in one answer. */
function phrasesIn(text: string | null | undefined): Array<Set<string>> {
  let t = ` ${normalize(text ?? '')} `;
  const found: Array<Set<string>> = [];
  for (const [pattern, ids] of PATTERNS) {
    pattern.lastIndex = 0;
    if (!pattern.test(t)) continue;
    if (ids.length > 0) found.push(new Set(ids));
    t = t.replace(pattern, ' | ');
  }
  return found;
}

/** The disciplines one answer points to, all of them. */
export function disciplinesIn(text: string | null | undefined): Set<string> {
  return new Set(phrasesIn(text).flatMap((s) => [...s]));
}

const sorted = (ids: Set<string>) => ORDER.filter((id) => ids.has(id));

/** The discipline an expert's sign-up answers point to. */
export function matchExpertDiscipline(answers: { expertise?: string | null; title?: string | null; bio?: string | null }): ExpertDisciplineMatch {
  let fit: Set<string> | null = null;
  const used: AnswerField[] = [];
  for (const field of ['expertise', 'title', 'bio'] as const) {
    const phrases = phrasesIn(answers[field]);
    if (phrases.length === 0) continue;
    // What every phrase in this answer shares.
    const shared = phrases.slice(1).reduce((a, b) => new Set([...a].filter((x) => b.has(x))), new Set(phrases[0]));
    if (fit == null) {
      used.push(field);
      // It names two different disciplines: ask.
      if (shared.size === 0) {
        return { disciplineId: null, candidates: sorted(new Set(phrases.flatMap((p) => [...p]))), fields: used };
      }
      fit = shared;
    } else {
      // A later answer can narrow a pair down, never widen or contradict it.
      const narrowed: Set<string> = new Set([...fit].filter((x) => shared.has(x)));
      if (narrowed.size === 0 || narrowed.size === fit.size) continue;
      used.push(field);
      fit = narrowed;
    }
    const now: Set<string> = fit;
    if (now.size === 1) return { disciplineId: [...now][0], candidates: [], fields: used };
  }
  return { disciplineId: null, candidates: fit ? sorted(fit) : [], fields: used };
}

/** The match, limited to the disciplines that exist (a missing one is never picked). */
export function withinDisciplines(m: ExpertDisciplineMatch, ids: Iterable<string>): ExpertDisciplineMatch {
  const known = new Set([...ids].map((id) => id.toLowerCase()));
  if (m.disciplineId && known.has(m.disciplineId)) return m;
  const left = (m.disciplineId ? [m.disciplineId] : m.candidates).filter((c) => known.has(c));
  return left.length === 1
    ? { disciplineId: left[0], candidates: [], fields: m.fields }
    : { disciplineId: null, candidates: left, fields: m.fields };
}

/** The line under the discipline's name saying why it was picked. */
export function matchReason(m: ExpertDisciplineMatch, answers: { expertise?: string | null; title?: string | null }): string | null {
  if (!m.disciplineId) return null;
  const f = m.fields;
  if (f.length === 1 && f[0] === 'expertise') return `Based on your area of expertise: ${(answers.expertise ?? '').trim()}`;
  if (f.length === 1 && f[0] === 'title') return `Based on your job title: ${(answers.title ?? '').trim()}`;
  const names = { expertise: 'area of expertise', title: 'job title', bio: 'bio' };
  return `Based on your ${f.map((x) => names[x]).join(' and ')}`;
}
