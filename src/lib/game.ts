// Pixel Football Manager: game logic. Pure functions that mutate a plain state object.

export type Pos = 'QB' | 'RB' | 'TE' | 'WR' | 'DL' | 'LB' | 'DB' | 'K'
export type Dev = 'Slow' | 'Normal' | 'Fast' | 'Elite'

export interface Player {
  id: number; first: string; last: string; pos: Pos; year: number
  ovr: number; pot: number; dev: Dev; stars: number; snaps: number; walkOn?: boolean; inj?: number; lock?: boolean
  trait?: Trait
  /** The four skills for his position (see SKILLS). OVR is their weighted average. */
  skills?: number[]
  /** This season's stats. Cleared each offseason. */
  stats?: Stats
  /** Trophies he has won, e.g. "Golden Helmet 2027". */
  awards?: string[]
  /** He has used his redshirt: a season of REDSHIRT_GAMES or fewer games that didn't cost him a year. */
  rs?: boolean
  /** What you promised him as a recruit. Only counts in his freshman season. */
  promise?: PromiseKind
  /** Stats from his past seasons, for career records. */
  career?: Partial<Stats>
}
export interface Stats { g: number; passYds: number; passTd: number; int: number; rushYds: number; rushTd: number; recYds: number; recTd: number; sacks: number; tkw: number; fg: number }
export interface Team {
  id: number; school: string; mascot: string; abbr: string; color: string
  conf: number; prestige: number; roster: Player[]
  /** Blue blood program: see BLUE_BLOODS. */
  blueBlood?: boolean
  /** Cupcakes only: this season's wins over FBS teams, and the all-time record [wins, losses]. */
  upsets?: string[]; allTime?: [number, number]
  w: number; l: number; cw: number; cl: number
  confChamp?: boolean; playoff?: boolean; champ?: boolean
  /** This season: the bowl it plays in (index into BOWLS), and whether it has the Golden Helmet winner. */
  bowl?: number; helmet?: boolean
}
export type Rotation = 'starters' | 'rotate' | 'half'
/** Rotate puts the bench in once you lead by this many points. */
export const DEFAULT_ROTATE_AT = 21
export const rotateAtOf = (g: State) => g.rotateAt ?? DEFAULT_ROTATE_AT
/** Rating blend for the matchup preview. Rotate only kicks in during a blowout, so it previews as starters. */
export const previewBlend = (r: Rotation) => r === 'half' ? 0.5 : 0
export type GameType = 'cupcake' | 'nonconf' | 'conf' | 'ccg' | 'quarter' | 'semi' | 'final' | 'bowl'
export interface Game {
  week: number; home: number; away: number; type: GameType
  hs?: number; as?: number; played: boolean
  /** Only for your games: how you subbed, the lead you set for Rotate, and the share of drives your backups played. */
  sub?: Rotation; subAt?: number; rotation?: number
  /** Only for your games: the drive log, both game plans and your offensive and defensive players of the game. */
  log?: Drive[]; plan?: Plan; oppPlan?: Plan; potg?: string; dpotg?: string
  /** The week's Saturday Spotlight game. */
  spotlight?: boolean
  /** Bowl games: index into BOWLS. */
  bowl?: number
  /** Playoff games: the two teams' seeds, home first. */
  seeds?: [number, number]
  /** Your home games: crowd size, and fan meter change after the game. */
  attendance?: number; fanDelta?: number
  /** Rivalry Week: index into g.rivalries. */
  rivalry?: number
}
export interface Recruit {
  id: number; first: string; last: string; pos: Pos; stars: number
  ovr: number; pot: number; dev: Dev
  /** Scouted OVR: reveals his OVR, skills and whether he's a hidden gem. */
  scouted: boolean
  /** Scouted traits: reveals his potential, dev trait and trait. */
  traitsScouted?: boolean
  offered: boolean; visited: boolean
  interest: number
  /** Hidden: the first school to reach this lands him (you also need an offer and a roster spot). */
  line: number
  /** Other schools in the race, most interested first. */
  schools: RecruitSchool[]
  stage: RecruitStage
  /** Weeks his list is cut to a top 10 and then a top 3, after that week's games. */
  cuts: [number, number]
  /** You missed a cut and can't recruit him anymore. */
  out?: boolean
  committed: number | null
  trait?: Trait
  skills?: number[]
  /** Rated like a 5-star despite fewer stars. Hidden until his OVR is scouted. */
  gem?: boolean
  /** On your board because you're following him. */
  followed?: boolean
  /** Week of a game-day visit. A home win that week adds interest, a loss takes some away. */
  visitWeek?: number
  /** What you promised him. He expects it as a freshman. */
  promise?: PromiseKind
}
/** A school chasing a recruit. pace is its hidden weekly pull, as a share of his line. */
export interface RecruitSchool { id: number; pts: number; pace: number }
export type RecruitStage = 'open' | 'top10' | 'top3'
export interface SeasonReport {
  year: number; record: string; finish: string; prestigeBefore: number; prestigeAfter: number
  graduated: string[]; signed: string[]; walkOns: number; bigJumps: string[]
  /** How far over ROSTER_MAX you came out of signing day. You cut down before week 1. */
  over?: number
  /** Your players who redshirted and keep a year. */
  redshirts?: string[]
  /** Your offseason development plan: who worked on what and how much he grew. */
  plan?: string[]
  transfersIn?: string[]; transfersOut?: string[]
  ad?: { met: number; total: number; strikes: number; fired: boolean; lines: string[] }
  drafted?: string[]; boosters?: number
  /** Coordinators who left for head coaching jobs, and interim coaches promoted to fill a vacancy. */
  staffLeft?: string[]
}
export interface PortalEntry {
  /** A copy of the player when he entered. The real one stays on his old roster until signing day. */
  p: Player; from: number; reason: string
  interest: number; rival: number; rivalTeam: number; offered: boolean; visited: boolean
  /** On your portal board because you're following him. */
  followed?: boolean
  /** null until he picks a school. During the window only the user can land him; rivals take the rest on signing day. */
  to: number | null
}
export interface Portal { points: number; entries: PortalEntry[] }
export interface Settings { difficulty: 'easy' | 'normal' | 'hard'; injuries: 'off' | 'normal' | 'high' }
export const DEFAULT_SETTINGS: Settings = { difficulty: 'normal', injuries: 'normal' }
export const settingsOf = (g: State): Settings => ({ ...DEFAULT_SETTINGS, ...(g.settings ?? {}) })
const DIFF_MULT = { easy: 1.35, normal: 1, hard: 0.75 }
const INJ_MULT = { off: 0, normal: 1, high: 2 }
export interface State {
  settings?: Settings
  version: number; seed: number; nextId: number
  year: number; week: number; phase: 'season' | 'offseason'
  user: number; teams: Team[]; cupcakes: Team[]; confNames: string[]
  schedule: Game[]; recruits: Recruit[]; points: number; focus: number[]
  /** Game-day subs: starters all game, backups once up by rotateAt, or backups the whole 2nd half. */
  rotation: Rotation; rotateAt?: number; plan?: Plan; fans?: number; news: string[];
  /** Which skill each player in training works on (index into SKILLS[pos]). */
  focusSkill?: Record<number, number>
  history: { year: number; record: string; finish: string; prestige: number }[]
  champion: number | null; report: SeasonReport | null
  portal?: Portal | null
  recap?: Recap | null
  /** The last weekly recap, kept after you close it for the My Week page. */
  lastRecap?: Recap | null
  staff?: Coach[]; staffMarket?: Coach[]
  ad?: AD
  awards?: Award[]
  /** Live signing day in progress: picks decided up front, revealed one at a time. */
  signing?: SigningDay | null
  /** Set when the AD fires you: schools offering you a job. */
  fired?: { offers: number[] } | null
  facilities?: Partial<Record<Facility, number>>
  /** Booster money in $M, spent on facilities. */
  boosters?: number
  drafts?: DraftClass[]
  /** One in-conference rival per team, played every year in Rivalry Week for a trophy. */
  rivalries?: Rivalry[]
  /** Head coaching offers for your coordinators, open until signing day. */
  poach?: PoachOffer[]
  /** This year's spring game and training camp, played before week 1. */
  preseason?: Preseason | null
  /** This week's practice plan. A plan from an earlier week doesn't count: unplanned weeks are Normal with no group. */
  practice?: PracticePlan
  /** School record books by team id. */
  records?: Record<number, RecordBook>
}
export interface Preseason {
  year: number
  spring?: { score: [number, number]; lines: string[] }
  camp?: { focus: Pos[]; lines: string[] }
}

// ---------- Recruiting promises ----------
export type PromiseKind = 'time' | 'start'
/** share: the snaps he expects as a freshman. interest: what the promise adds when you make it. */
export const PROMISES: Record<PromiseKind, { name: string; share: number; interest: number; text: string }> = {
  time: { name: 'Playing time', share: 0.25, interest: 12, text: 'at least 25% of snaps as a freshman' },
  start: { name: 'Starting job', share: 0.6, interest: 25, text: 'a starting job as a freshman (60% of snaps)' },
}
export const MAX_PROMISES = 3
/** Promises in this year's class: undecided recruits and your commits. */
export const promisesMade = (g: State) => g.recruits.filter(r => r.promise && (r.committed === null || r.committed === g.user)).length

// ---------- Practice ----------
export type Practice = 'light' | 'normal' | 'hard'
/** Weekly practice: grow scales every player's growth from games and training, inj scales injury odds. */
export const PRACTICE: Record<Practice, { name: string; grow: number; inj: number; note: string }> = {
  light: { name: 'Light', grow: 0.75, inj: 0.6, note: 'Fewer injuries, less growth.' },
  normal: { name: 'Normal', grow: 1, inj: 1, note: 'The usual week.' },
  hard: { name: 'Hard', grow: 1.3, inj: 1.6, note: 'More growth, more injuries.' },
}
/** One position group gets extra work each week. */
export interface PracticePlan { week: number; intensity: Practice; group: Pos | null }
/** Extra growth for each player in the practice group, scaled by intensity, dev and staff. */
const PRACTICE_GROUP_GROWTH = 0.2
export const practicePlanned = (g: State) => g.phase === 'season' && g.practice?.week === g.week
/** This week's plan, or Normal with no group if you haven't planned it. */
export const practiceOf = (g: State): PracticePlan => practicePlanned(g) ? g.practice! : { week: g.week, intensity: 'normal', group: null }
export function setPractice(g: State, intensity: Practice, group: Pos | null) {
  if (g.phase !== 'season') return 'Practice is during the season.'
  g.practice = { week: g.week, intensity, group }
  return `Practice set: ${PRACTICE[intensity].name.toLowerCase()}${group ? `, extra work for the ${group} group` : ''}.`
}
/** The practice group's extra work. Injured players sit out. */
function groupPractice(g: State) {
  const plan = practiceOf(g)
  if (!plan.group) return
  const mult = PRACTICE[plan.intensity].grow, grew: string[] = []
  for (const p of g.teams[g.user].roster) {
    if (p.pos !== plan.group || p.inj) continue
    const before = Math.round(p.ovr)
    grow(p, PRACTICE_GROUP_GROWTH * mult * devBoost(g, p) * (p.trait === 'Gym rat' ? 2 : 1))
    if (Math.round(p.ovr) > before) grew.push(`${p.last} +${Math.round(p.ovr) - before}`)
  }
  log(g, 'info', `Practice: the ${plan.group} group put in extra work${grew.length ? ` (${grew.join(', ')})` : ''}.`)
}

// ---------- Record book ----------
export type RecStat = 'passYds' | 'passTd' | 'rushYds' | 'rushTd' | 'recYds' | 'recTd' | 'sacks' | 'tkw' | 'fg'
/** lo and hi: the range a school's seeded single-season record falls in, by prestige. */
export const RECORD_STATS: { k: RecStat; name: string; lo: number; hi: number }[] = [
  { k: 'passYds', name: 'Passing yards', lo: 2800, hi: 4600 }, { k: 'passTd', name: 'Passing TDs', lo: 14, hi: 30 },
  { k: 'rushYds', name: 'Rushing yards', lo: 1200, hi: 2100 }, { k: 'rushTd', name: 'Rushing TDs', lo: 11, hi: 24 },
  { k: 'recYds', name: 'Receiving yards', lo: 1150, hi: 1800 }, { k: 'recTd', name: 'Receiving TDs', lo: 7, hi: 15 },
  { k: 'sacks', name: 'Sacks', lo: 7, hi: 14 }, { k: 'tkw', name: 'Takeaways', lo: 5, hi: 10 }, { k: 'fg', name: 'Field goals', lo: 14, hi: 25 },
]
export interface RecordEntry { v: number; name: string; pos: Pos; years: string; id?: number }
export interface RecordBook { season: Record<RecStat, RecordEntry>; career: Record<RecStat, RecordEntry> }
const RECORD_POS: Record<RecStat, Pos> = { passYds: 'QB', passTd: 'QB', rushYds: 'RB', rushTd: 'RB', recYds: 'WR', recTd: 'WR', sacks: 'DL', tkw: 'DB', fg: 'K' }
/** A made-up history of school records, bigger at bigger programs. */
function seedRecords(g: State, t: Team): RecordBook {
  const book = { season: {}, career: {} } as RecordBook
  for (const { k, lo, hi } of RECORD_STATS) {
    const f = clamp(0.3 + t.prestige / 20 + (rnd() - 0.5) * 0.2, 0.2, 0.95)
    const v = Math.round(lo + (hi - lo) * f), y = ri(1978, g.year - 1), cy = ri(1975, g.year - 5)
    const pos = k.startsWith('rec') && rnd() < 0.2 ? 'TE' : RECORD_POS[k]
    book.season[k] = { v, name: `${pick(FIRST)} ${pick(LAST)}`, pos, years: `${y}` }
    book.career[k] = { v: Math.round(v * (2.2 + rnd() * 0.8)), name: `${pick(FIRST)} ${pick(LAST)}`, pos, years: `${cy}–${cy + 3}` }
  }
  return book
}
/** Your school's record book, made the first time it's needed. Call inside a seeded action. */
function ensureRecords(g: State) {
  const all = (g.records ??= {})
  return (all[g.user] ??= seedRecords(g, g.teams[g.user]))
}
export const recordBook = (g: State): RecordBook | null => g.records?.[g.user] ?? null
/** Updates your record book after a week. A new holder makes the news; a holder adding to his own record doesn't. */
function checkRecords(g: State) {
  const book = ensureRecords(g)
  for (const p of g.teams[g.user].roster) {
    if (!p.stats) continue
    const first = g.year - (p.year - 1) - (p.rs ? 1 : 0)
    for (const { k, name } of RECORD_STATS) {
      const bump = (kind: 'season' | 'career', v: number, years: string) => {
        const r = book[kind][k]
        if (v <= r.v) return
        book[kind][k] = { v, name: `${p.first} ${p.last}`, pos: p.pos, years, id: p.id }
        if (r.id !== p.id) log(g, 'award', `School record! ${p.pos} ${p.first} ${p.last} has ${v.toLocaleString()} ${name[0].toLowerCase() + name.slice(1)} ${kind === 'season' ? 'this season' : 'in his career'}, passing ${r.name} (${r.v.toLocaleString()}, ${r.years}).`)
      }
      bump('season', p.stats[k], `${g.year}`)
      bump('career', (p.career?.[k] ?? 0) + p.stats[k], first < g.year ? `${first}–${g.year}` : `${g.year}`)
    }
  }
}

// ---------- Skills ----------
/** Four skills per position. Order matters: SKILL_WEIGHTS and styleRatings() use the same order. */
export const SKILLS: Record<Pos, [string, string, string, string]> = {
  QB: ['Accuracy', 'Throw power', 'Vision', 'Poise'],
  RB: ['Speed', 'Power', 'Elusiveness', 'Hands'],
  WR: ['Speed', 'Hands', 'Route running', 'Elusiveness'],
  TE: ['Hands', 'Blocking', 'Speed', 'Route running'],
  DL: ['Pass rush', 'Run stop', 'Strength', 'Quickness'],
  LB: ['Tackling', 'Coverage', 'Blitz', 'Instincts'],
  DB: ['Coverage', 'Speed', 'Ball skills', 'Tackling'],
  K: ['Kick power', 'Accuracy', 'Clutch', 'Consistency'],
}
/** How much each skill counts toward OVR. Each row adds up to 1. */
export const SKILL_WEIGHTS: Record<Pos, [number, number, number, number]> = {
  QB: [0.35, 0.25, 0.25, 0.15],
  RB: [0.3, 0.25, 0.3, 0.15],
  WR: [0.3, 0.3, 0.25, 0.15],
  TE: [0.3, 0.35, 0.15, 0.2],
  DL: [0.3, 0.3, 0.2, 0.2],
  LB: [0.3, 0.25, 0.2, 0.25],
  DB: [0.35, 0.25, 0.2, 0.2],
  K: [0.35, 0.35, 0.15, 0.15],
}
const r1 = (n: number) => Math.round(n * 10) / 10
export const skillOvr = (pos: Pos, sk: number[]) => SKILL_WEIGHTS[pos].reduce((n, w, i) => n + w * sk[i], 0)
/** Skills spread around an OVR, up to about 9 either way, shifted so their weighted average is exactly that OVR. */
function makeSkills(ovr: number, pos: Pos, roll: () => number) {
  const w = SKILL_WEIGHTS[pos]
  const off = w.map(() => (roll() * 2 - 1) * 9)
  const c = off.reduce((n, o, i) => n + o * w[i], 0)
  return off.map(o => clamp(r1(ovr + o - c), 20, 99))
}
/** Skills for a player or recruit from before skills existed, from a hash so OVR stays the same and nothing random is used. */
function skillsFor(x: { id: number; ovr: number; pos: Pos }) {
  let k = 0
  return makeSkills(x.ovr, x.pos, () => hashRoll(x.id, k++, 77))
}
export function skillsOf(p: { id: number; ovr: number; pos: Pos; skills?: number[] }) {
  return p.skills ?? (p.skills = skillsFor(p))
}
/**
 * Growth in OVR points, never past potential. With a focus skill, all of it goes into that skill
 * (so the skill jumps more than OVR does). Otherwise it spreads evenly over all four.
 */
function addGrowth(p: Player, amt: number, focus?: number) {
  const sk = skillsOf(p), w = SKILL_WEIGHTS[p.pos]
  const room = p.pot - skillOvr(p.pos, sk)
  if (amt <= 0 || room <= 0) return
  amt = Math.min(amt, room)
  if (focus === undefined) for (let i = 0; i < 4; i++) sk[i] = Math.min(99, r1(sk[i] + amt))
  else sk[focus] = Math.min(99, r1(sk[focus] + amt / w[focus]))
  p.ovr = r1(skillOvr(p.pos, sk))
}
/** Gives every player and recruit in an older save their skills. */
function ensureSkills(g: State) {
  for (const t of [...g.teams, ...g.cupcakes]) for (const p of t.roster) skillsOf(p)
  for (const r of g.recruits) skillsOf(r)
}
export const trainingSkill = (g: State, id: number) => g.focus.includes(id) ? (g.focusSkill?.[id] ?? 0) : null
/** Puts a player in training on one skill, or switches his skill. Training the same skill again stops it. */
export function setTraining(g: State, id: number, skill: number) {
  const p = g.teams[g.user].roster.find(x => x.id === id)
  if (g.phase === 'offseason' && p && graduating(g, p) && !g.focus.includes(id)) return `${p.first} ${p.last} is graduating.`
  if (g.focus.includes(id)) {
    if ((g.focusSkill?.[id] ?? 0) === skill) { toggleFocus(g, id); return '' }
  } else if (g.focus.length >= MAX_FOCUS) return `Only ${MAX_FOCUS} players can train at a time.`
  else g.focus.push(id)
  g.focusSkill = { ...(g.focusSkill ?? {}), [id]: skill }
  return ''
}

// ---------- Traits ----------
export type Trait = 'Leader' | 'Big-game' | 'Gym rat' | 'Injury-prone' | 'Homesick'
export const TRAITS: Record<Trait, { good: boolean; text: string }> = {
  Leader: { good: true, text: 'Teammates at his position are happier.' },
  'Big-game': { good: true, text: 'Plays up in conference title and playoff games.' },
  'Gym rat': { good: true, text: 'Gets double from training and grows more in the offseason.' },
  'Injury-prone': { good: false, text: 'Gets hurt twice as often.' },
  Homesick: { good: false, text: 'More likely to enter the transfer portal.' },
}
function rollTrait(): Trait | undefined {
  const r = rnd()
  return r < 0.08 ? 'Leader' : r < 0.15 ? 'Big-game' : r < 0.23 ? 'Gym rat' : r < 0.3 ? 'Injury-prone' : r < 0.36 ? 'Homesick' : undefined
}

// ---------- Weekly recap ----------
export type RecapKind = 'injury' | 'commit' | 'lost' | 'list' | 'visit' | 'goal' | 'league' | 'trait' | 'info' | 'spotlight' | 'bowl' | 'award' | 'rivalry' | 'staff'
export interface Recap {
  week: number; label: string; rankBefore: number; rankAfter: number
  result?: { opp: number; my: number; their: number; win: boolean; home: boolean; type: GameType; spotlight?: boolean; fanDelta?: number; attendance?: number }
  lines: { kind: RecapKind; text: string }[]
}
let building: Recap | null = null
/** Adds to league news, and to this week's recap while a week is being simmed. */
function log(g: State, kind: RecapKind, text: string) {
  g.news.unshift(text)
  if (g.news.length > 80) g.news.length = 80
  building?.lines.push({ kind, text })
}
export function weekName(week: number) {
  return week <= REGULAR_WEEKS ? `Week ${week}` : week === 13 ? 'Conference title week' : week === 14 ? 'Bowls and playoff quarterfinals'
    : week === 15 ? 'Playoff semifinals' : 'National title game'
}
/** The national title game's week. The season ends after it. */
export const FINAL_WEEK = 16
const POSTSEASON: GameType[] = ['ccg', 'quarter', 'semi', 'final', 'bowl']
/** Postseason games don't count toward the regular-season record. */
export const isPostseason = (t: GameType) => POSTSEASON.includes(t)
export const PLAYOFF_TEAMS = 8

// ---------- Bowls ----------
/** Made-up sponsor bowls, best matchup first. Each has a tradition that plays out after the game. */
export const BOWLS: { name: string; icon: string; tradition: string; done: (coach: string) => string }[] = [
  { name: 'Frosted Waffle Bowl', icon: '🧇', tradition: 'The giant waffle mascot gets lowered into a toaster after the game.',
    done: c => `The waffle mascot was lowered into the giant toaster, and ${c} took the first bite.` },
  { name: 'Pickle Jar Bowl', icon: '🥒', tradition: 'The winning coach gets a bucket of pickle juice dumped on him.',
    done: c => `${c} got a full bucket of pickle juice over the head.` },
  { name: 'Hot Sauce Bowl', icon: '🌶', tradition: 'The winning captains each take a spoonful of ghost-pepper sauce.',
    done: () => 'The captains took their spoonfuls of ghost-pepper sauce. Two of them cried on live TV.' },
  { name: 'Corn Dog Classic', icon: '🌭', tradition: 'The trophy is a six-foot golden corn dog.',
    done: c => `${c} hoisted the six-foot golden corn dog.` },
  { name: 'Gravy Boat Bowl', icon: '🛶', tradition: 'The winners take a lap of the field in a giant gravy boat.',
    done: () => 'The winners paddled a giant gravy boat around the field.' },
  { name: 'Cheese Puff Bowl', icon: '🧀', tradition: 'Cannons blast orange cheese dust over the winning sideline.',
    done: () => 'The cheese cannons fired, and the winning sideline turned bright orange.' },
  { name: 'Sweet Tea Bowl', icon: '🧋', tradition: 'The winning coach gets a sweet tea bath from a giant pitcher.',
    done: c => `${c} got the sweet tea bath. Extra ice.` },
  { name: 'Funnel Cake Bowl', icon: '🍰', tradition: 'The winning team gets buried in powdered sugar.',
    done: () => 'The winners disappeared under a cloud of powdered sugar.' },
]
const BOWL_MIN_WINS = 6
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

// ---------- RNG (seeded so a save replays the same way) ----------
let s = 1
export function setSeed(n: number) { s = n >>> 0 || 1 }
export function getSeed() { return s }
function rnd() {
  s = (s + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
const pick = <T>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]] }
  return arr
}

// ---------- Constants ----------
export const SLOTS: Pos[] = ['QB', 'RB', 'TE', 'WR', 'WR', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB', 'K']
export const POSITIONS: Pos[] = ['QB', 'RB', 'TE', 'WR', 'DL', 'LB', 'DB', 'K']
export const STARTERS: Record<Pos, number> = { QB: 1, RB: 1, TE: 1, WR: 2, DL: 2, LB: 2, DB: 2, K: 1 }
export const GROUP: Record<Pos, number> = { QB: 2, RB: 2, TE: 2, WR: 4, DL: 4, LB: 4, DB: 4, K: 2 }
export const ROSTER_MAX = 20
/** A player who plays this many games or fewer in a season keeps a year of eligibility, once. */
export const REDSHIRT_GAMES = 4
export const gamesPlayed = (p: Player) => p.stats?.g ?? 0
/** He can still redshirt this season: hasn't used it and hasn't played past REDSHIRT_GAMES. */
export const canRedshirt = (p: Player) => !p.rs && gamesPlayed(p) <= REDSHIRT_GAMES
/** After the season: he redshirts, so a senior comes back instead of graduating. */
const redshirts = (g: State, p: Player) => g.phase === 'offseason' && canRedshirt(p)
/** Leaves after this season: a senior who can't redshirt. */
export const graduating = (g: State, p: Player) => p.year >= 4 && !redshirts(g, p)
export const yearLabel = (p: Player) => `${p.rs ? 'RS ' : ''}${YEARS[p.year]}`
/** You can sign this many past your open roster spots, then cut down to ROSTER_MAX before week 1. */
export const OVERSIGN_MAX = 5
export const BENCH_MAX = 8
const AI_BENCH: Pos[] = ['QB', 'RB', 'WR', 'WR', 'DL', 'DL', 'LB', 'DB']
export const POINTS_PER_WEEK = 100
export const MAX_OFFERS = 12
export const MAX_FOCUS = 3
export const REGULAR_WEEKS = 12
/** scout reveals OVR and skills, traits reveals potential, dev trait and trait. */
export const COST = { contact: 10, scout: 5, traits: 5, visit: 30 }
const DEV_MULT: Record<Dev, number> = { Slow: 0.7, Normal: 1, Fast: 1.3, Elite: 1.6 }

const FIRST = ['Jalen', 'Marcus', 'Tyler', 'Caleb', 'Deshawn', 'Brady', 'Isaiah', 'Cole', 'Trey', 'Jaylen', 'Mason', 'Darius', 'Eli', 'Bryce', 'Xavier', 'Hunter', 'Malik', 'Grant', 'Tre', 'Owen', 'Jordan', 'Kendrick', 'Luke', 'Andre', 'Zion', 'Wyatt', 'Cam', 'Jace', 'Rashad', 'Noah', 'Dante', 'Colby', 'Micah', 'Quinn', 'Silas', 'Rico', 'Tanner', 'Amari', 'Beau', 'Kobe']
const LAST = ['Johnson', 'Carter', 'Hughes', 'Ward', 'Bishop', 'Reeves', 'Coleman', 'Price', 'Hale', 'Brooks', 'Sanders', 'Fletcher', 'Mack', 'Dawson', 'Pryor', 'Tate', 'Holloway', 'Banks', 'Whitaker', 'Greer', 'Vance', 'Moody', 'Booker', 'Pruitt', 'Lyle', 'Combs', 'Sutton', 'Rivers', 'Fox', 'Barnes', 'Oakley', 'Stroud', 'Pace', 'Kemp', 'McCoy', 'Hester', 'Rollins', 'Duke', 'Ingram', 'Shaw']

const CONFS = ['Southern Highlands Conference', 'Sun Coast Conference', 'Great Lakes Eight', 'Golden Coast Conference']
/** How each conference starts out. Prestige below follows these tiers, with some overlap at the edges. */
export const CONF_TIERS = ['Power conference', 'Small schools', 'Strong', 'Middle']
/** Programs that are always big: prestige never drops below BLUE_BLOOD_FLOOR, and coaching one comes with big expectations. */
export const BLUE_BLOODS = ['Smoky Mountain', 'Knoxville', 'Cedar Falls', 'Big Sur']
export const BLUE_BLOOD_FLOOR = 7
/** Coaching a blue blood: the AD sets goals as if your prestige were this much higher. */
const BLUE_BLOOD_EXPECT = 1
/** Coaching a blue blood: booster money and the fan baseline are bigger. */
const BLUE_BLOOD_BOOSTERS = 1.3, BLUE_BLOOD_FANS = 10
// school, mascot, abbr, color, base prestige
const SCHOOLS: [string, string, string, string, number][] = [
  ['Cumberland', 'Wolves', 'CUM', '#c2410c', 7], ['Blue Ridge State', 'Hawks', 'BRS', '#1d4ed8', 8], ['Knoxville', 'Rivermen', 'KNX', '#f97316', 9], ['Watauga Tech', 'Engineers', 'WAT', '#b91c1c', 6],
  ['Tennessee Valley State', 'Miners', 'TVS', '#525252', 5], ['Smoky Mountain', 'Bears', 'SMU', '#7c3aed', 9], ['Chattahoochee State', 'Gators', 'CHS', '#0f766e', 7], ['Pine Bluff A&M', 'Owls', 'PBA', '#a16207', 5],
  ['Bayou State', 'Pelicans', 'BAY', '#9333ea', 5], ['Mobile Bay', 'Mariners', 'MOB', '#0369a1', 3], ['Galveston', 'Storm', 'GAL', '#dc2626', 2], ['Tallahassee Tech', 'Seminoles', 'TTE', '#9f1239', 4],
  ['Coastal Carolina A&M', 'Pirates', 'CCA', '#0d9488', 2], ['Okefenokee', 'Cranes', 'OKE', '#4d7c0f', 1], ['Sabine', 'Cajuns', 'SAB', '#ca8a04', 1], ['Pensacola', 'Admirals', 'PEN', '#1e3a8a', 3],
  ['Prairie State', 'Bison', 'PRS', '#92400e', 5], ['Ozark', 'Razorbacks', 'OZK', '#991b1b', 6], ['Platte River', 'Huskers', 'PLR', '#b91c1c', 7], ['Cedar Falls', 'Panthers', 'CDF', '#6d28d9', 8],
  ['Lake Erie', 'Lumberjacks', 'LKE', '#eab308', 5], ['Great Lakes State', 'Muskies', 'GLS', '#c2410c', 4], ['Wabash State', 'Ironmen', 'WAB', '#334155', 3], ['Maumee Valley', 'Badgers', 'MAU', '#0f766e', 6],
  ['Cascade', 'Ducks', 'CAS', '#16a34a', 5], ['Sierra State', 'Grizzlies', 'SIS', '#1e40af', 6], ['Mojave', 'Scorpions', 'MOJ', '#d97706', 2], ['Willamette', 'Beavers', 'WIL', '#ea580c', 4],
  ['Puget Sound', 'Orcas', 'PUG', '#0e7490', 4], ['High Desert', 'Coyotes', 'HDS', '#a8a29e', 2], ['Big Sur', 'Condors', 'BSU', '#be123c', 8], ['Tahoe', 'Avalanche', 'TAH', '#2563eb', 2],
]
/** The small schools every FBS team plays twice. They don't play each other. */
export const CUPCAKE_CONF = 'Cupcake Conference'
const CUPCAKES: [string, string, string, string][] = [
  ['Northwest Directional', 'Sheep', 'NWD', '#15803d'], ['Little Rock Christian', 'Lambs', 'LRC', '#1e3a8a'], ['Saint Agnes', 'Doves', 'SAG', '#0284c7'], ['Eastern Lowland', 'Moles', 'ELO', '#78350f'],
  ['Valley Tech JC', 'Gnats', 'VTJ', '#a16207'], ['Mount Pleasant', 'Kittens', 'MTP', '#db2777'], ['Ferris Junction', 'Ducklings', 'FJN', '#ca8a04'], ['Cobb County Poly', 'Hamsters', 'CCP', '#c2410c'],
]

// ---------- Generation ----------
function rollDev(): Dev { const r = rnd(); return r < 0.2 ? 'Slow' : r < 0.75 ? 'Normal' : r < 0.95 ? 'Fast' : 'Elite' }
function ratingsForStars(stars: number) {
  const base = [0, 40, 46, 52, 58, 64][stars]
  const ovr = base + ri(0, 10)
  const pot = clamp(ovr + ri(10, 20) + stars * 2, 0, 99)
  return { ovr, pot }
}
function newId(g: State) { return g.nextId++ }
function makePlayer(g: State, pos: Pos, stars: number, year: number, walkOn = false): Player {
  let { ovr, pot } = ratingsForStars(stars)
  if (walkOn) { ovr -= 4; pot -= 6 }
  const dev = rollDev()
  for (let y = 1; y < year; y++) ovr = Math.min(pot, ovr + Math.round((pot - ovr) * 0.3 * DEV_MULT[dev]) + ri(0, 2))
  const p: Player = { id: newId(g), first: pick(FIRST), last: pick(LAST), pos, year, ovr, pot, dev, stars, snaps: 0, walkOn }
  p.skills = makeSkills(ovr, pos, rnd)
  const trait = rollTrait()
  if (trait) p.trait = trait
  return p
}
function starsForPrestige(p: number) { return clamp(Math.round(p / 2.3 + rnd() * 1.8 - 0.4), 1, 5) }

function buildRoster(g: State, prestige: number): Player[] {
  const roster: Player[] = []
  for (const pos of [...SLOTS, ...AI_BENCH]) roster.push(makePlayer(g, pos, starsForPrestige(prestige), ri(1, 4)))
  return roster
}

export function newGame(userIndex: number, seed = Date.now()): State {
  setSeed(seed)
  const g: State = {
    version: 1, seed, nextId: 1, year: 2027, week: 1, phase: 'season', user: userIndex,
    teams: [], cupcakes: [], confNames: CONFS, schedule: [], recruits: [], points: POINTS_PER_WEEK,
    focus: [], rotation: 'starters', rotateAt: DEFAULT_ROTATE_AT, news: [], history: [], champion: null, report: null, settings: { ...DEFAULT_SETTINGS },
  }
  g.teams = SCHOOLS.map(([school, mascot, abbr, color, p], i) => ({
    id: i, school, mascot, abbr, color, conf: Math.floor(i / 8), prestige: p + Math.round(rnd() * 10) / 10,
    roster: [], w: 0, l: 0, cw: 0, cl: 0, ...(BLUE_BLOODS.includes(school) ? { blueBlood: true } : {}),
  }))
  for (const t of g.teams) t.roster = buildRoster(g, t.prestige)
  g.cupcakes = CUPCAKES.map(([school, mascot, abbr, color], i) => ({
    id: 100 + i, school, mascot, abbr, color, conf: -1, prestige: 0.5,
    roster: [...SLOTS, ...AI_BENCH].map(pos => makePlayer(g, pos, 1, ri(1, 4), true)),
    w: 0, l: 0, cw: 0, cl: 0,
  }))
  g.rivalries = makeRivalries(g)
  g.schedule = makeSchedule(g)
  g.recruits = makeRecruits(g)
  g.staff = (['assistant', 'oc', 'dc'] as Role[]).map(r => makeCoach(g, r, 1))
  g.staffMarket = makeMarket(g)
  g.ad = { goals: makeGoals(g), strikes: 0, bonus: 0 }
  ensureRecords(g)
  g.facilities = {}; g.boosters = STARTING_BOOSTERS
  g.news.unshift(`Welcome to ${g.teams[userIndex].school}. Your first season kicks off with a cupcake game.`)
  g.seed = getSeed()
  return g
}
export const SCHOOL_LIST = SCHOOLS.map(([school, mascot, , color, p], i) => ({ i, school, mascot, color, prestige: p, conf: CONFS[Math.floor(i / 8)], blueBlood: BLUE_BLOODS.includes(school) }))

// ---------- Rivalries ----------
/** Made-up trophies for the rivalry games. */
export const TROPHIES: { name: string; icon: string }[] = [
  { name: 'Copper Kettle', icon: '🫖' }, { name: 'Brass Weathervane', icon: '🧭' }, { name: 'Lighthouse Lamp', icon: '🏮' },
  { name: 'Rusty Anchor', icon: '⚓' }, { name: 'Silver Spur', icon: '🐎' }, { name: 'Mason Jar', icon: '🫙' },
  { name: 'Broken Paddle', icon: '🛶' }, { name: 'Peach Basket', icon: '🍑' }, { name: 'Tin Rooster', icon: '🐓' },
  { name: 'River Stone', icon: '🪨' }, { name: 'Rail Spike', icon: '🚂' }, { name: 'Oyster Shell', icon: '🦪' },
  { name: 'Pine Cone Cup', icon: '🌲' }, { name: 'Lucky Horseshoe', icon: '🍀' }, { name: 'Old Fiddle', icon: '🎻' },
  { name: 'Cornhusk Crown', icon: '🌽' },
]
export interface Rivalry {
  a: number; b: number; trophy: number
  /** All-time series, a's wins first. Starts with a made-up history. */
  wins: [number, number]
  /** Team holding the trophy, and how many straight it has won. */
  holder: number; streak: number
  last?: { year: number; winner: number; score: string }
}
/** Rivalry Week: the last week of conference play. */
export const RIVALRY_WEEK = 11
/** In a rivalry game the weaker team plays above itself: this much added to its offense and defense. */
export const RIVAL_UNDERDOG = 2.5
/** Extra fan meter swing for winning or losing your rivalry game. */
const RIVAL_FANS = 5
/** Interest added to undecided recruits your rival is chasing when you beat them. */
const RIVAL_RECRUIT = 4

function fakeSeries(g: State, a: number, b: number, trophy: number): Rivalry {
  const games = ri(70, 120)
  const share = clamp(0.5 + (g.teams[a].prestige - g.teams[b].prestige) * 0.03 + (rnd() - 0.5) * 0.12, 0.3, 0.7)
  const aw = Math.round(games * share)
  const holder = rnd() < share ? a : b
  return { a, b, trophy, wins: [aw, games - aw], holder, streak: ri(1, 4) }
}
/** Pairs every team with a rival in its own conference. */
function makeRivalries(g: State): Rivalry[] {
  const out: Rivalry[] = []
  const trophies = shuffle(TROPHIES.map((_, i) => i))
  for (let c = 0; c < g.confNames.length; c++) {
    const ids = shuffle(g.teams.filter(t => t.conf === c).map(t => t.id))
    for (let i = 0; i + 1 < ids.length; i += 2) out.push(fakeSeries(g, ids[i], ids[i + 1], trophies[out.length % trophies.length]))
  }
  return out
}
/** After realignment, rivals in different conferences get new in-conference rivals (and a fresh made-up history). */
function fixRivalries(g: State) {
  const rv = g.rivalries ?? []
  const broken = rv.filter(r => g.teams[r.a].conf !== g.teams[r.b].conf)
  if (!broken.length) return
  const keep = rv.filter(r => !broken.includes(r))
  const freeTrophies = broken.map(r => r.trophy)
  const loose = broken.flatMap(r => [r.a, r.b])
  for (let c = 0; c < g.confNames.length; c++) {
    const ids = loose.filter(id => g.teams[id].conf === c)
    for (let i = 0; i + 1 < ids.length; i += 2) keep.push(fakeSeries(g, ids[i], ids[i + 1], freeTrophies.shift() ?? 0))
  }
  g.rivalries = keep
}
export function rivalryOf(g: State, id: number) {
  const i = (g.rivalries ?? []).findIndex(r => r.a === id || r.b === id)
  return i < 0 ? null : { i, r: g.rivalries![i], rival: (g.rivalries![i].a === id ? g.rivalries![i].b : g.rivalries![i].a) }
}
export const trophyName = (r: Rivalry) => `the ${TROPHIES[r.trophy].name}`
/** One line on the series from a team's side: "Leads 52-47", "Trails", "Tied". */
export function seriesText(g: State, r: Rivalry, id: number) {
  const mine = r.a === id ? r.wins[0] : r.wins[1], theirs = r.a === id ? r.wins[1] : r.wins[0]
  return mine === theirs ? `Series tied ${mine}-${theirs}` : `${mine > theirs ? 'You lead' : 'You trail'} the series ${mine}-${theirs}`
}
function settleRivalry(g: State, gm: Game) {
  const r = g.rivalries?.[gm.rivalry ?? -1]
  if (!r || !gm.played) return
  const w = gm.hs! > gm.as! ? gm.home : gm.away
  if (w === r.a) r.wins[0]++; else r.wins[1]++
  r.streak = r.holder === w ? r.streak + 1 : 1
  const kept = r.holder === w
  r.holder = w
  r.last = { year: g.year, winner: w, score: `${Math.max(gm.hs!, gm.as!)}-${Math.min(gm.hs!, gm.as!)}` }
  const t = TROPHIES[r.trophy], wt = team(g, w), lt = team(g, w === r.a ? r.b : r.a)
  if (w === g.user || lt.id === g.user) {
    log(g, 'rivalry', w === g.user
      ? `${t.icon} ${kept ? `You kept ${trophyName(r)}` : `You took back ${trophyName(r)}`} from ${lt.school}!${r.streak >= 3 ? ` That's ${r.streak} in a row.` : ''}`
      : `${t.icon} ${wt.school} ${kept ? 'kept' : 'took'} ${trophyName(r)}. It stays in their trophy case for a year.`)
  }
}

function makeSchedule(g: State): Game[] {
  const games: Game[] = []
  const confs = [0, 1, 2, 3].map(c => g.teams.filter(t => t.conf === c).map(t => t.id))
  // cupcake weeks
  // Every cupcake plays 4 games each cupcake week, and no FBS team draws the same cupcake twice.
  const order = shuffle(g.teams.map(t => t.id)), per = order.length / g.cupcakes.length
  order.forEach((id, j) => {
    const c = Math.floor(j / per)
    games.push({ week: 1, home: id, away: g.cupcakes[c].id, type: 'cupcake', played: false })
    games.push({ week: 4, home: id, away: g.cupcakes[(c + (j % per) + 1) % g.cupcakes.length].id, type: 'cupcake', played: false })
  })
  // nonconference vs other conferences
  const pairings: [number, number, number][] = [[2, 0, 1], [3, 0, 2], [12, 0, 3]]
  for (const [week, a, b] of pairings) {
    const others = [0, 1, 2, 3].filter(c => c !== a && c !== b)
    for (const [x, y] of [[a, b], [others[0], others[1]]]) {
      const ys = shuffle([...confs[y]])
      confs[x].forEach((tid, i) => { const home = rnd() < 0.5; games.push({ week, home: home ? tid : ys[i], away: home ? ys[i] : tid, type: 'nonconf', played: false }) })
    }
  }
  // conference round robin, weeks 5 to 11 (circle method). Rivals sit opposite each other, so they meet in the
  // first round, which is played last: Rivalry Week.
  const rv = g.rivalries ?? []
  for (const conf of confs) {
    const pairs = rv.filter(r => conf.includes(r.a) && conf.includes(r.b))
    const paired = new Set(pairs.flatMap(r => [r.a, r.b]))
    const rest = shuffle(conf.filter(id => !paired.has(id)))
    const left = [...pairs.map(r => r.a), ...rest.slice(0, rest.length / 2)], right = [...pairs.map(r => r.b), ...rest.slice(rest.length / 2)]
    const arr = [...left, ...right.reverse()]
    for (let r = 0; r < 7; r++) {
      for (let i = 0; i < 4; i++) {
        const a = arr[i], b = arr[7 - i]
        const home = (r + i) % 2 === 0
        const week = RIVALRY_WEEK - r
        const ri2 = r === 0 ? rv.findIndex(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)) : -1
        games.push({ week, home: home ? a : b, away: home ? b : a, type: 'conf', played: false, ...(ri2 >= 0 ? { rivalry: ri2 } : {}) })
      }
      arr.splice(1, 0, arr.pop()!)
    }
  }
  balanceHomeAway(g, games)
  return games
}

/** Home games each FBS team gets against other FBS teams (cupcakes are always at home on top of this). */
const FBS_HOME_TARGET = 5
/**
 * Conference games flip last season's site (home-and-home), then sites are swapped until every team
 * has FBS_HOME_TARGET home games against FBS teams, swapping non-conference games before conference ones.
 * `g.schedule` is still last season's schedule when this runs.
 */
function balanceHomeAway(g: State, games: Game[]) {
  const lastHome = new Map<string, number>()
  for (const x of g.schedule ?? []) if (x.type === 'conf') lastHome.set([x.home, x.away].sort((a, b) => a - b).join('-'), x.home)
  const fbs = games.filter(x => x.type === 'conf' || x.type === 'nonconf')
  for (const x of fbs) {
    const was = lastHome.get([x.home, x.away].sort((a, b) => a - b).join('-'))
    if (x.type === 'conf' && was === x.home) [x.home, x.away] = [x.away, x.home]
  }
  // Every team plays 10 FBS games, an even number, so an exact 5/5 split always exists.
  // Fix one surplus at a time by flipping a chain of games from a team with too many home games
  // to one with too few (everyone in between stays even). Non-conference games go first.
  const homes = new Map<number, number>()
  for (const x of fbs) homes.set(x.home, (homes.get(x.home) ?? 0) + 1)
  const h = (id: number) => homes.get(id) ?? 0
  const chain = (from: number, edges: Game[]) => {
    const prev = new Map<number, Game>([[from, null as unknown as Game]])
    const queue = [from]
    while (queue.length) {
      const u = queue.shift()!
      if (u !== from && h(u) < FBS_HOME_TARGET) {
        const path: Game[] = []
        for (let v = u; v !== from; v = prev.get(v)!.home) path.push(prev.get(v)!)
        return path
      }
      for (const x of edges) if (x.home === u && !prev.has(x.away)) { prev.set(x.away, x); queue.push(x.away) }
    }
    return null
  }
  const nonconf = fbs.filter(x => x.type === 'nonconf')
  for (let guard = 0; guard < 200; guard++) {
    const heavy = shuffle(g.teams.map(t => t.id)).find(id => h(id) > FBS_HOME_TARGET)
    if (heavy === undefined) break
    const path = chain(heavy, nonconf) ?? chain(heavy, fbs)
    if (!path) break
    for (const x of path) { homes.set(x.home, h(x.home) - 1); homes.set(x.away, h(x.away) + 1); [x.home, x.away] = [x.away, x.home] }
  }
}

/** Lowest OVR of a 5-star or hidden gem recruit (they range up to 10 higher). */
export const ELITE_OVR = 68
/** Share of 2 to 4-star recruits who are secretly rated like 5-stars. */
const GEM_CHANCE = 0.05
export interface NextYearPlayer { id: number; name: string; ovr: number; from: 'roster' | 'commit' | 'transfer' }
/** Who you'll have at a position next season, best first: returning players, commits and incoming transfers (at today's OVR). */
export function nextYearAt(g: State, pos: Pos, exceptId = -1): NextYearPlayer[] {
  const leaving = portalLeaving(g)
  const row = (p: { id: number; last: string; ovr: number }, from: NextYearPlayer['from']) => ({ id: p.id, name: p.last, ovr: Math.round(p.ovr), from })
  return [
    ...g.teams[g.user].roster.filter(p => p.pos === pos && !graduating(g, p) && !leaving.has(p.id)).map(p => row(p, 'roster')),
    ...g.recruits.filter(x => x.pos === pos && x.committed === g.user && x.id !== exceptId).map(x => row(x, 'commit')),
    ...portalIncoming(g).filter(p => p.pos === pos).map(p => row(p, 'transfer')),
  ].sort((a, b) => b.ovr - a.ovr)
}
/** Where a player of this OVR would rank at the position next season: 1 is the top of the depth chart. */
export const depthSlot = (pool: NextYearPlayer[], ovr: number) => 1 + pool.filter(p => p.ovr > ovr).length
/** Would this recruit start for you next season, against returning players, other commits and incoming transfers? */
export function recruitWouldStart(g: State, r: Recruit) {
  return depthSlot(nextYearAt(g, r.pos, r.id), r.ovr) <= STARTERS[r.pos]
}
/** Weeks (after that week's games) a recruit cuts his list to a top 10, and then to a top 3. */
export const CUT_TOP10: [number, number] = [3, 5]
export const CUT_TOP3: [number, number] = [7, 9]
/** Weekly pull of the front-runner and of the other schools, as a share of his line. Tuned so about half of each class signs before signing day. */
const FRONT_PACE = 0.045
const PACK_PACE = 0.015
/** Schools left in a top 3 push harder. */
const TOP3_PUSH = 1.2
/**
 * The schools after a recruit: 8 to 20, more for higher stars, mostly programs whose prestige fits his stars.
 * One front-runner starts well ahead; the pack starts low, a few of them fast.
 */
function makeSchoolList(g: State, stars: number, line: number): RecruitSchool[] {
  const fit = (t: Team) => Math.max(0.15, 1 - Math.abs(t.prestige - stars * 2) / 6)
  const ai = g.teams.filter(t => t.id !== g.user).map(t => ({ t, f: fit(t), k: fit(t) + (rnd() - 0.5) * 0.6 }))
    .sort((a, b) => b.k - a.k).slice(0, 6 + stars * 2 + ri(0, 4))
  return ai.map(({ t, f }, i) => i === 0
    ? { id: t.id, pts: Math.round(line * (0.3 + 0.4 * rnd())), pace: FRONT_PACE * (0.15 + 3 * rnd() ** 2) }
    : { id: t.id, pts: Math.round(line * (0.05 + 0.35 * f * rnd())), pace: PACK_PACE * f * (0.3 + 2.6 * rnd() ** 3) })
    .sort((a, b) => b.pts - a.pts)
}
function starRoll() { const r = rnd(); return r < 0.04 ? 5 : r < 0.18 ? 4 : r < 0.53 ? 3 : r < 0.83 ? 2 : 1 }
function makeRecruits(g: State): Recruit[] {
  const list: Recruit[] = []
  const weights: Pos[] = ['QB', 'RB', 'RB', 'TE', 'WR', 'WR', 'WR', 'DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'DB', 'DB', 'DB', 'K']
  for (let i = 0; i < 130; i++) {
    const stars = starRoll()
    let { ovr, pot } = ratingsForStars(stars)
    // Blue-chip 5-stars can start as freshmen. Hidden gems look like 2-4 stars but are rated like 5-stars; only scouting shows it.
    const gem = stars >= 2 && stars <= 4 && rnd() < GEM_CHANCE
    if (stars === 5 || gem) { ovr = ELITE_OVR + ri(0, 10); pot = clamp(ovr + ri(gem ? 8 : 10, gem ? 16 : 18), 0, 99) }
    const pos = pick(weights)
    const line = 28 + stars * 13 + ri(0, 15)
    list.push({
      id: newId(g), first: pick(FIRST), last: pick(LAST), pos, stars, ovr, pot, dev: rollDev(), skills: makeSkills(ovr, pos, rnd),
      scouted: false, offered: false, visited: false, interest: ri(0, 15),
      line, schools: makeSchoolList(g, stars, line), stage: 'open', cuts: [ri(CUT_TOP10[0], CUT_TOP10[1]), ri(CUT_TOP3[0], CUT_TOP3[1])],
      committed: null, trait: rollTrait(), ...(gem ? { gem } : {}),
    })
  }
  // By stars only: sorting by OVR would put the hidden gems at the top of their tier and give them away.
  return list.sort((a, b) => b.stars - a.stars)
}

// ---------- Depth chart and ratings ----------
export function depth(team: Team) {
  const out: Record<Pos, { starters: Player[]; backups: Player[]; hurt: Player[] }> = {} as any
  for (const pos of POSITIONS) {
    const all = team.roster.filter(p => p.pos === pos).sort((a, b) => (b.lock ? 1 : 0) - (a.lock ? 1 : 0) || b.ovr - a.ovr)
    const ps = all.filter(p => !p.inj)
    out[pos] = { starters: ps.slice(0, STARTERS[pos]), backups: ps.slice(STARTERS[pos]), hurt: all.filter(p => p.inj) }
  }
  return out
}
export const EMERGENCY_OVR = 38
const sum = (ps: Player[]) => ps.reduce((n, p) => n + p.ovr, 0)
function groupRating(d: ReturnType<typeof depth>, pos: Pos, blend: number) {
  const n = STARTERS[pos], st = d[pos].starters
  const stAvg = (sum(st) + (n - st.length) * EMERGENCY_OVR) / n
  const bu = d[pos].backups.slice(0, n)
  if (!bu.length) return stAvg
  // positions without enough backups keep their starters on the field
  const rotAvg = (sum(bu) + sum(st.slice(bu.length)) + (n - Math.max(st.length, bu.length)) * EMERGENCY_OVR) / n
  return stAvg * (1 - blend) + rotAvg * blend
}
export function teamRatings(team: Team, blend = 0) {
  const d = depth(team)
  const R = (p: Pos) => groupRating(d, p, blend)
  const off = R('QB') * 0.32 + R('RB') * 0.16 + R('TE') * 0.12 + R('WR') * 0.4
  const def = R('DL') * 0.35 + R('LB') * 0.3 + R('DB') * 0.35
  const k = R('K')
  return { off, def, k, ovr: off * 0.48 + def * 0.44 + k * 0.08 }
}

// ---------- Simulation ----------
// ---------- Weather ----------
export type Weather = 'clear' | 'rain' | 'wind' | 'snow' | 'indoors'
/** pass: rating lost on passing plays, scaled by how much a team throws. drive: change to every drive's success. fg: change to field goal odds. */
const WEATHER_FX: Record<Weather, { pass: number; drive: number; fg: number }> = {
  clear: { pass: 0, drive: 0, fg: 0 }, indoors: { pass: 0, drive: 0, fg: 0 },
  rain: { pass: 3, drive: -0.01, fg: -0.06 },
  wind: { pass: 4, drive: 0, fg: -0.15 },
  snow: { pass: 5, drive: -0.03, fg: -0.12 },
}
export const WEATHER_TEXT: Record<Weather, { icon: string; name: string; note: string }> = {
  clear: { icon: '☀', name: 'Clear', note: 'Perfect football weather.' },
  indoors: { icon: '🏟', name: 'Indoors', note: 'Played under a roof. No weather to worry about.' },
  rain: { icon: '🌧', name: 'Rain', note: 'A wet ball. Passing and kicking get sloppy.' },
  wind: { icon: '💨', name: 'Wind', note: 'Gusty. Deep passes and field goals are a gamble.' },
  snow: { icon: '❄', name: 'Snow', note: 'Hard to throw, hard to kick, hard to score. A day to run it.' },
}
/** Chance of rain, wind and late-season snow by conference region (Southern Highlands, Sun Coast, Great Lakes, Golden Coast). */
const CLIMATE = [
  { rain: 0.18, wind: 0.08, snow: 0.16 },
  { rain: 0.26, wind: 0.06, snow: 0 },
  { rain: 0.12, wind: 0.2, snow: 0.2 },
  { rain: 0.2, wind: 0.12, snow: 0.06 },
]
/** A repeatable 0 to 1 roll from numbers, so weather needs no saved state and doesn't touch the game's RNG. */
function hashRoll(...xs: number[]) {
  let h = 2166136261
  for (const x of xs) { h ^= x + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909) }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** The forecast for a game, from the home team's region and the week. Snow only shows up from week 9. */
export function weatherOf(g: State, x: Game): Weather {
  if (x.type === 'ccg' || x.type === 'semi' || x.type === 'final') return 'indoors'
  const home = team(g, x.home)
  // Bowls are in warm places: Sun Coast weather, no snow.
  const c = x.type === 'bowl' ? { ...CLIMATE[1], snow: 0 } : CLIMATE[home.conf] ?? CLIMATE[0]
  const r = hashRoll(g.year, x.week, x.home, x.away)
  const snow = c.snow * clamp((x.week - 8) / 4, 0, 1)
  return r < snow ? 'snow' : r < snow + c.rain ? 'rain' : r < snow + c.rain + c.wind ? 'wind' : 'clear'
}

// ---------- Saturday Spotlight ----------
/** Extra poll score for winning the Spotlight game. */
const SPOTLIGHT_RANK_BONUS = 1.2
/**
 * The week's biggest game: the one with the best-ranked pair of teams. Fixed once it's been played,
 * otherwise picked from the current poll, so the preview and the game match.
 */
export function spotlightGame(g: State, week = g.week): Game | undefined {
  const games = g.schedule.filter(x => x.week === week && x.type !== 'cupcake')
  const set = games.find(x => x.spotlight)
  if (set || games.some(x => x.played)) return set
  if (!games.length) return undefined
  const rank = new Map(rankAt(g, lastPlayedWeek(g)).map(r => [r.team.id, r.rank]))
  const val = (id: number) => { const r = rank.get(id) ?? 99; return r <= TOP_N ? TOP_N + 1 - r : 0 }
  const score = (x: Game) => val(x.home) + val(x.away) + (val(x.home) && val(x.away) ? 10 : 0) + (x.type === 'conf' ? 1 : 0) - x.home / 1000
  return [...games].sort((a, b) => score(b) - score(a))[0]
}

// ---------- Fan meter ----------
export const fansOf = (g: State) => g.fans ?? clamp(Math.round(35 + g.teams[g.user].prestige * 4 + (g.teams[g.user].blueBlood ? BLUE_BLOOD_FANS : 0)), 0, 100)
export function fanMood(f: number) {
  return f >= 85 ? 'Rabid' : f >= 65 ? 'Fired up' : f >= 45 ? 'Steady' : f >= 25 ? 'Restless' : 'Apathetic'
}
/** Seats in your stadium. Each stadium level adds 9,000. */
export const stadiumSeats = (g: State) => 35000 + facilityLevel(g, 'stadium') * 9000
function attendanceFor(g: State, spotlight: boolean) {
  const share = clamp(0.4 + fansOf(g) / 100 * 0.65 + (spotlight ? 0.1 : 0), 0, 1)
  return Math.round(stadiumSeats(g) * share / 100) * 100
}
/** How a result moves your fans. Home results count more, a cupcake loss is a disaster. */
function fanSwing(win: boolean, home: boolean, oppRanked: boolean, spotlight: boolean, cupcake: boolean, margin: number) {
  if (win) return (home ? 4 : 2) + (oppRanked ? 3 : 0) + (spotlight ? 5 : 0) - (cupcake ? 3 : 0)
  return -((home ? 5 : 3) + (margin >= 21 ? 3 : 0) + (cupcake ? 12 : 0) + (spotlight ? 2 : 0))
}

// ---------- Game plan ----------
/** Run share: 0.2 means throw 80% of the time, 0.8 means run 80%. Used for the offense and for what a defense expects. */
export type Lean = number
export const LEAN_MIN = 0.2
export const LEAN_MAX = 0.8
export const LEAN_STEP = 0.05
/** off: how your offense leans. def: what your defense sells out to stop. */
export interface Plan { off: Lean; def: Lean }
export const DEFAULT_PLAN: Plan = { off: 0.5, def: 0.5 }
const snapLean = (x: number) => clamp(Math.round(x / LEAN_STEP) * LEAN_STEP, LEAN_MIN, LEAN_MAX)
/** Plain words for a lean, for the recap. */
export function leanWord(x: number, side: 'off' | 'def') {
  const pct = Math.round(x * 100)
  if (side === 'off') return x >= 0.6 ? `run-heavy (${pct}% runs)` : x <= 0.4 ? `pass-heavy (${100 - pct}% passes)` : `balanced (${pct}% runs)`
  return x >= 0.6 ? 'geared to stop the run' : x <= 0.4 ? 'geared to stop the pass' : 'balanced'
}
/** How much the game plan matters. 1.5 puts smart plans about 5 win% above balanced. */
const PLAN_WEIGHT = 1.5
/** Like groupRating, for a mix of skills at one position instead of OVR. */
function groupSkill(d: ReturnType<typeof depth>, pos: Pos, mix: number[], blend: number) {
  const val = (p: Player) => { const sk = skillsOf(p); return mix.reduce((n, w, i) => n + w * sk[i], 0) }
  const n = STARTERS[pos], st = d[pos].starters
  const sum = (ps: Player[]) => ps.reduce((t, p) => t + val(p), 0)
  const stAvg = (sum(st) + (n - st.length) * EMERGENCY_OVR) / n
  const bu = d[pos].backups.slice(0, n)
  if (!bu.length) return stAvg
  const rotAvg = (sum(bu) + sum(st.slice(bu.length)) + (n - Math.max(st.length, bu.length)) * EMERGENCY_OVR) / n
  return stAvg * (1 - blend) + rotAvg * blend
}
/** Run and pass strength on both sides of the ball, built from the skills that matter for each. Feeds the game plan and scouting. */
export function styleRatings(team: Team, blend = 0) {
  const d = depth(team)
  const S = (pos: Pos, mix: number[]) => groupSkill(d, pos, mix, blend)
  return {
    // RB speed, power, elusiveness; TE blocking; QB vision
    runOff: S('RB', [0.3, 0.35, 0.35, 0]) * 0.5 + S('TE', [0, 1, 0, 0]) * 0.25 + S('QB', [0, 0, 1, 0]) * 0.25,
    // QB accuracy, throw power, poise; WR speed, hands, routes; TE hands and routes
    passOff: S('QB', [0.45, 0.3, 0, 0.25]) * 0.5 + S('WR', [0.3, 0.35, 0.35, 0]) * 0.4 + S('TE', [0.6, 0, 0, 0.4]) * 0.1,
    // DL run stop and strength; LB tackling and instincts
    runDef: S('DL', [0, 0.6, 0.4, 0]) * 0.55 + S('LB', [0.6, 0, 0, 0.4]) * 0.45,
    // DB coverage, speed, ball skills; LB coverage and blitz; DL pass rush and quickness
    passDef: S('DB', [0.5, 0.25, 0.25, 0]) * 0.6 + S('LB', [0, 0.6, 0.4, 0]) * 0.2 + S('DL', [0.7, 0, 0, 0.3]) * 0.2,
  }
}
type Style = ReturnType<typeof styleRatings>
/**
 * One side attacking. `off` is the attack's edge from leaning into its strengths and the defense's weak spot.
 * `def` is the defense's edge from guessing the lean: +3 for a right guess, -3 for the opposite one.
 */
export function planEdge(o: Style, offLean: Lean, d: Style, defLean: Lean) {
  const rs = offLean
  const off = (rs - 0.5) * ((o.runOff - d.runDef) - (o.passOff - d.passDef)) * PLAN_WEIGHT
  // A read within 0.1 of their real lean pays off; one 0.4 off or more costs you.
  const def = (2 - 10 * Math.abs(rs - defLean)) * PLAN_WEIGHT
  return { off, def }
}
/** What a coach would call against this opponent. With `rng`, a quarter of offenses and a third of defenses mix it up. */
export function aiPlan(t: Team, opp: Team, rng = true, weather: Weather = 'clear'): Plan {
  if (t.conf < 0) return { ...DEFAULT_PLAN }
  const me = styleRatings(t), them = styleRatings(opp)
  // Lean toward whatever works better against this opponent, then (with rng) mix it up so it can't be read perfectly.
  let off = 0.5 + ((me.runOff - them.runDef) - (me.passOff - them.passDef)) * 0.025
  let def = 0.5 + ((them.runOff - me.runDef) - (them.passOff - me.passDef)) * 0.025
  if (rng) { off += (rnd() - 0.5) * 0.3; def += (rnd() - 0.5) * 0.4 }
  // Bad weather: coaches keep the ball on the ground and expect the other team to as well.
  if (WEATHER_FX[weather].pass >= 4) { off = Math.max(off, 0.55); def = Math.max(def, 0.55) }
  return { off: snapLean(clamp(off, 0.25, 0.75)), def: snapLean(def) }
}
/** Expected rating swing from your plan against their likely plan, for the matchup preview. */
export function planPreview(me: Team, opp: Team, plan: Plan, blend = 0) {
  const theirs = aiPlan(opp, me, false)
  const sm = styleRatings(me, blend), so = styleRatings(opp)
  const mine = planEdge(sm, plan.off, so, theirs.def), them = planEdge(so, theirs.off, sm, plan.def)
  return { theirs, offense: mine.off - mine.def, defense: them.def - them.off, net: (mine.off - mine.def + them.def - them.off) / 2 }
}
/** Plain-English scouting lines on an opponent. */
export function scouting(t: Team) {
  const s = styleRatings(t)
  const o = s.runOff - s.passOff, d = s.runDef - s.passDef
  return {
    ...s,
    offense: Math.abs(o) < 3 ? 'Balanced offense' : o > 0 ? 'Better at running the ball' : 'Better through the air',
    defense: Math.abs(d) < 3 ? 'No clear weak spot on defense' : d > 0 ? 'Weak against the pass' : 'Weak against the run',
  }
}

// ---------- Game sim (drive by drive) ----------
export type DriveEnd = 'td' | 'fg' | 'miss' | 'punt' | 'turnover' | 'downs'
/**
 * One possession. Field spots are yards from the offense's own goal line (0 to 100),
 * which is what the gamecast draws.
 */
export interface Drive {
  q: number; side: 0 | 1; text: string; pts: number; score: [number, number]
  start: number; end: number; plays: number; result: DriveEnd
}
type Boost = { off: number; def: number }
/** How a side subs: never, once leading by `at`, or for the whole 2nd half. */
type Sub = { mode: Rotation; at: number }
interface Side { team: Team; sub: Sub; boost: Boost; plan: Plan }
/** Whether a side's backups are on the field for a drive in quarter q, given its lead. */
const benchIn = (s: Sub, q: number, lead: number) => s.mode === 'half' ? q >= 3 : s.mode === 'rotate' ? lead >= s.at : false
const DRIVES = 22
/** Late in a game, a team trailing by this much scores more easily against a prevent defense. */
const GARBAGE_LEAD = 21
const GARBAGE_BOOST = 0.15
/** Home crowd: added to the home offense's drive success, and AWAY_SHARE of it taken from the visitors'. */
export const HOME_EDGE = 0.035
const AWAY_SHARE = 0.6
/** Home edge for a team playing at home. Your stadium upgrades add to it. */
export function homeEdge(g: State, homeId: number, spotlight = false) {
  const mine = homeId === g.user ? facilityLevel(g, 'stadium') * STADIUM_EDGE + (fansOf(g) - 50) / 50 * FAN_EDGE : 0
  return Math.max(0, HOME_EDGE + mine + (spotlight ? SPOTLIGHT_CROWD : 0))
}
/** Full stadium (fans 100) adds this to your home edge; an empty one (fans 0) takes it away. */
const FAN_EDGE = 0.012
/** Extra home edge when the Spotlight show is in town. */
const SPOTLIGHT_CROWD = 0.01
/** The same edge in team-rating points, for the win odds on the matchup card. */
export const homeEdgeRating = (g: State, homeId: number, spotlight = false) => homeEdge(g, homeId, spotlight) * 65 * (1 + AWAY_SHARE) / 2
/** Conference title games, bowls, playoff semifinals and the title game are at neutral sites. Quarterfinals are at the higher seed. */
export const isNeutral = (x: Game) => x.type === 'ccg' || x.type === 'semi' || x.type === 'final' || x.type === 'bowl'
/** A player for a play, from the backups when the bench is in, otherwise the starters. */
function onField(dd: ReturnType<typeof depth>, pos: Pos, bench: boolean) {
  const d = dd[pos]
  const pool = bench && d.backups.length ? d.backups : d.starters
  return pool.length ? pick(pool) : null
}
const nm = (p: Player | null) => p ? p.last : 'a walk-on'
const st = (p: Player | null) => p ? (p.stats ??= { g: 0, passYds: 0, passTd: 0, int: 0, rushYds: 0, rushTd: 0, recYds: 0, recTd: 0, sacks: 0, tkw: 0, fg: 0 }) : null
function playGame(A: Side, B: Side, homeAdv: number, wantLog: boolean, weather: Weather = 'clear') {
  const fx = WEATHER_FX[weather]
  const wx = (s: Side) => -fx.pass * (1 - s.plan.off)
  // Ratings with starters (0) and with the bench in (1). Each drive uses whichever unit each side has out there.
  const rt = [A, B].map(s => [teamRatings(s.team, 0), teamRatings(s.team, 1)])
  const sty = [A, B].map(s => [styleRatings(s.team, 0), styleRatings(s.team, 1)])
  const ra = rt[0][0], rb = rt[1][0]
  const both = [A, B]
  const odds = new Map<string, { p: number; td: number; k: number }>()
  /** Drive odds for side o on offense, with each side's starters or bench. */
  const driveOdds = (o: 0 | 1, ob: boolean, db: boolean) => {
    const key = `${o}${+ob}${+db}`
    const hit = odds.get(key); if (hit) return hit
    const off = both[o], def = both[1 - o], oi = +ob, di = +db
    const e = planEdge(sty[o][oi], off.plan.off, sty[1 - o][di], def.plan.def)
    const gap = (rt[o][oi].off + off.boost.off + e.off + wx(off)) - (rt[1 - o][di].def + def.boost.def + e.def)
    const home = o === 0 ? homeAdv : -homeAdv * AWAY_SHARE
    const v = { p: clamp(0.36 + gap / 65 + home + fx.drive, 0.1, 0.72), td: clamp(0.6 + gap / 150, 0.35, 0.85), k: rt[o][oi].k }
    odds.set(key, v); return v
  }
  const benchDrives = [0, 0]
  const score: [number, number] = [0, 0]
  const log: Drive[] = []
  const credit = new Map<Player, { td: number; pass: number; turn: number; sack: number; fg: number }>()
  const give = (pl: Player | null, k: 'td' | 'pass' | 'turn' | 'sack' | 'fg') => {
    if (!pl) return
    const c = credit.get(pl) ?? { td: 0, pass: 0, turn: 0, sack: 0, fg: 0 }
    c[k]++; credit.set(pl, c)
  }
  const dd = [depth(A.team), depth(B.team)]
  for (const d of dd) for (const pos of POSITIONS) for (const pl of d[pos].starters) st(pl)!.g++
  for (let i = 0; i < DRIVES; i++) {
    const side = (i % 2) as 0 | 1, q = Math.min(4, Math.floor(i / 5.5) + 1)
    // Who has their bench in this drive, from the score going into it.
    const bl = benchIn(both[side].sub, q, score[side] - score[1 - side]), dbl = benchIn(both[1 - side].sub, q, score[1 - side] - score[side])
    if (bl) benchDrives[side]++
    if (dbl) benchDrives[1 - side]++
    const x = { ...driveOdds(side, bl, dbl), s: both[side] }
    let pts = 0, kind: 'td' | 'fg' | 'miss' | 'stop' = 'stop'
    // Garbage time: a team down three scores late faces a soft prevent defense.
    const garbage = q >= 4 && score[1 - side] - score[side] >= GARBAGE_LEAD ? GARBAGE_BOOST : 0
    if (rnd() < x.p + garbage) {
      if (rnd() < x.td) { pts = 7; kind = 'td' } else if (rnd() < 0.55 + x.k / 300 + fx.fg) { pts = 3; kind = 'fg' } else kind = 'miss'
    }
    score[side] += pts
    // Who touched the ball, and the yards. Every game keeps stats; only your games keep the text log.
    const od = dd[side], ddf = dd[1 - side]
    const rs = x.s.plan.off
    const run = rnd() < rs
    const qb = onField(od, 'QB', bl)
    // Carries: mostly the lead back, with QB keepers and the odd sweep to a receiver.
    const rr = rnd()
    const rusher = rr < 0.15 ? qb : rr < 0.25 ? onField(od, 'WR', bl) : onField(od, 'RB', bl)
    const rec = onField(od, rnd() < 0.7 ? 'WR' : 'TE', bl)
    const yards = kind === 'td' ? ri(45, 85) : kind === 'fg' ? ri(30, 60) : kind === 'miss' ? ri(25, 55) : ri(0, 40)
    // Where the drive started and stopped, for the gamecast. Kicks happen from where the drive stalled.
    let start = kind === 'td' ? 100 - yards : ri(15, 35)
    let end = kind === 'td' ? 100 : kind === 'fg' ? clamp(start + yards, 65, 97) : kind === 'miss' ? clamp(start + yards, 61, 80) : clamp(start + yards, start, 75)
    if (kind === 'fg' || kind === 'miss') start = Math.min(start, end - 10)
    const gained = end - start
    const plays = gained < 10 ? 3 : clamp(Math.round(gained / 7) + ri(1, 3), 4, 14)
    let result: DriveEnd = kind === 'td' ? 'td' : kind === 'fg' ? 'fg' : kind === 'miss' ? 'miss' : 'punt'
    // About 60% of yards come through the air with a balanced plan.
    const passYds = clamp(Math.round(yards * (1 - rs) * 1.25 * (0.6 + rnd() * 0.8)), 0, yards)
    if (passYds) { st(qb) && (st(qb)!.passYds += passYds); st(rec) && (st(rec)!.recYds += passYds) }
    if (yards - passYds) st(rusher) && (st(rusher)!.rushYds += yards - passYds)
    let text = ''
    if (kind === 'td') {
      if (run) { text = `${Math.min(gained, ri(1, 45))}-yd TD run by ${nm(rusher)}`; give(rusher, 'td'); st(rusher) && st(rusher)!.rushTd++ }
      else { text = `${nm(qb)} ${Math.min(gained, ri(4, 75))}-yd TD pass to ${nm(rec)}`; give(qb, 'pass'); give(rec, 'td'); st(qb) && st(qb)!.passTd++; st(rec) && st(rec)!.recTd++ }
    } else if (kind === 'fg') {
      const k = onField(od, 'K', bl); text = `${nm(k)} ${117 - end}-yd field goal`; give(k, 'fg'); st(k) && st(k)!.fg++
    } else if (kind === 'miss') {
      text = `${nm(onField(od, 'K', bl))} missed a ${117 - end}-yd field goal`
    } else {
      const r = rnd()
      if (r < 0.2) {
        result = 'turnover'
        if (!run) { const db = onField(ddf, 'DB', dbl); text = `${nm(qb)} intercepted by ${nm(db)}`; give(db, 'turn'); st(db) && st(db)!.tkw++; st(qb) && st(qb)!.int++ }
        else { const lb = onField(ddf, rnd() < 0.6 ? 'LB' : 'DL', dbl); text = `${nm(rusher)} fumbled, recovered by ${nm(lb)}`; give(lb, 'turn'); st(lb) && st(lb)!.tkw++ }
      } else if (r < 0.42) {
        const dl = onField(ddf, rnd() < 0.7 ? 'DL' : 'LB', dbl); text = `Sacked by ${nm(dl)} on third down. Punt`; give(dl, 'sack'); st(dl) && st(dl)!.sacks++
      } else {
        // Most stalled drives punt; going for it and failing is rarer (about 1 in 20 drives).
        text = gained < 10 ? 'Three and out. Punt' : rnd() < 0.2 && end >= 40 ? 'Turned over on downs' : end >= 45 && end <= 60 ? 'Stalled near midfield. Punt' : 'Drive stalls. Punt'
        if (text === 'Turned over on downs') result = 'downs'
      }
    }
    if (wantLog) log.push({ q, side, text, pts, score: [score[0], score[1]], start, end, plays, result })
  }
  const edge = (ra.ovr + (A.boost.off + A.boost.def) / 2) - (rb.ovr + (B.boost.off + B.boost.def) / 2)
  while (score[0] === score[1]) {
    const side = rnd() < 0.5 + edge / 60 ? 0 : 1, pts = pick([3, 7])
    score[side] += pts
    const od = dd[side]
    const who = pts === 7 ? onField(od, rnd() < 0.5 ? 'RB' : 'WR', false) : onField(od, 'K', false)
    if (pts === 7) { st(who) && (who!.pos === 'RB' ? st(who)!.rushTd++ : st(who)!.recTd++) } else st(who) && st(who)!.fg++
    if (wantLog) {
      const end = pts === 7 ? 100 : ri(80, 92)
      log.push({ q: 5, side: side as 0 | 1, text: pts === 7 ? `Overtime TD by ${nm(who)}` : `Overtime ${117 - end}-yd field goal by ${nm(who)}`, pts, score: [score[0], score[1]],
        start: 75, end, plays: ri(3, 7), result: pts === 7 ? 'td' : 'fg' })
    }
  }
  // Backups who got in get a game played on their stat line.
  const share = benchDrives.map(n => n / DRIVES)
  dd.forEach((d, i) => { if (share[i] > 0) for (const pos of POSITIONS) for (const pl of d[pos].backups.slice(0, STARTERS[pos])) st(pl)!.g++ })
  return { hs: score[0], as: score[1], log, credit, share }
}
/** Kickers count as offense for player of the game. */
const POTG_OFF: Pos[] = ['QB', 'RB', 'TE', 'WR', 'K'], POTG_DEF: Pos[] = ['DL', 'LB', 'DB']
/** OVR each player of the game gains (never past his potential). */
export const POTG_LEVEL = 1
type GameStats = Map<number, Stats>
/** Copies a roster's season stats so the game's own numbers can be worked out after it's played. */
const statSnapshot = (team: Team): GameStats => new Map(team.roster.map(p => [p.id, { ...(st(p)!) }]))
/**
 * Your offensive and defensive players of the game. Offense counts touchdowns, TD passes, field goals and yards;
 * defense counts takeaways and sacks, and on a quiet day it goes to the best defensive starter.
 * Each one levels up by POTG_LEVEL.
 */
function playersOfGame(team: Team, credit: ReturnType<typeof playGame>['credit'], before: GameStats) {
  const d = depth(team)
  const pick1 = (side: Pos[], score: (p: Player) => number) => {
    let best: Player | null = null, top = 0
    for (const p of team.roster) { if (!side.includes(p.pos)) continue; const v = score(p); if (v > top) { top = v; best = p } }
    return best ?? side.flatMap(pos => d[pos].starters).sort((a, b) => b.ovr - a.ovr)[0] ?? null
  }
  const yds = (p: Player) => {
    const a = st(p)!, b = before.get(p.id)
    return { pass: a.passYds - (b?.passYds ?? 0), rush: a.rushYds - (b?.rushYds ?? 0), rec: a.recYds - (b?.recYds ?? 0) }
  }
  const off = pick1(POTG_OFF, p => {
    const c = credit.get(p), y = yds(p)
    return (c ? c.td * 6 + c.pass * 4 + c.fg * 2 : 0) + (y.pass + y.rush + y.rec) / 25
  })
  const def = pick1(POTG_DEF, p => { const c = credit.get(p); return c ? c.turn * 5 + c.sack * 3 : 0 })
  const award = (p: Player | null, bits: (string | false | 0)[], quiet: string) => {
    if (!p) return undefined
    const was = p.ovr
    addGrowth(p, POTG_LEVEL)
    const up = Math.round(p.ovr) - Math.round(was)
    const line = bits.filter(Boolean).join(', ') || quiet
    return `${p.pos} ${p.first} ${p.last}: ${line}${up > 0 ? ` · levels up to ${Math.round(p.ovr)} OVR` : ' · already at his ceiling'}`
  }
  const oc = off ? credit.get(off) : undefined, oy = off ? yds(off) : { pass: 0, rush: 0, rec: 0 }
  const dc = def ? credit.get(def) : undefined
  const n = (k: number, one: string, many = one + 's') => k > 0 && `${k} ${k > 1 ? many : one}`
  return {
    off: award(off, [oy.pass > 0 && `${oy.pass} pass yds`, oy.rush > 0 && `${oy.rush} rush yds`, oy.rec > 0 && `${oy.rec} rec yds`,
      n(oc?.pass ?? 0, 'TD pass', 'TD passes'), n(oc?.td ?? 0, 'TD'), n(oc?.fg ?? 0, 'FG')], 'led the offense'),
    def: award(def, [n(dc?.turn ?? 0, 'takeaway'), n(dc?.sack ?? 0, 'sack')], 'anchored the defense'),
  }
}
/** Growth for a backup who plays the whole game. Half a game (the 2nd half) gives 0.6. */
const BENCH_GROWTH = 1.2
/** In-season growth for a starter per full game. Less than rotated backups get, so rotating still builds the bench. */
const STARTER_GROWTH = 0.12
function applySnaps(team: Team, blend: number, isUser: boolean, focus: number[], injMult = 1, devMult: (p: Player) => number = () => 1, heal = 0, focusSkill: Record<number, number> = {}): string[] {
  const d = depth(team)
  const played: [Player, number][] = []
  for (const pos of POSITIONS) {
    const bu = d[pos].backups.slice(0, STARTERS[pos])
    d[pos].starters.forEach((p, i) => {
      const snaps = i < bu.length ? Math.round(60 * (1 - blend)) : 60
      played.push([p, snaps])
      // Game experience: starters improve a little every game they play.
      if (snaps > 0) grow(p, STARTER_GROWTH * (snaps / 60) * devMult(p))
    })
    for (const p of bu) {
      const snaps = Math.round(60 * blend)
      played.push([p, snaps])
      if (snaps > 0) grow(p, BENCH_GROWTH * blend * devMult(p))
    }
  }
  if (isUser) for (const id of focus) { const p = team.roster.find(x => x.id === id); if (p) grow(p, 0.35 * (p.trait === 'Gym rat' ? 2 : 1) * devMult(p), focusSkill[id] ?? 0) }
  const hurt: string[] = []
  for (const [p, snaps] of played) {
    p.snaps += snaps
    if (snaps > 0 && rnd() < 0.014 * injMult * (snaps / 60) * (p.trait === 'Injury-prone' ? 2 : 1)) {
      p.inj = Math.max(1, ri(1, 4) - heal)
      hurt.push(`${p.pos} ${p.first} ${p.last} is hurt, out ${p.inj} week${p.inj > 1 ? 's' : ''}.`)
    }
  }
  return hurt
}
function grow(p: Player, amt: number, focus?: number) {
  const gap = p.pot - p.ovr
  if (gap <= 0) return
  addGrowth(p, amt * DEV_MULT[p.dev] * (gap > 15 ? 1.2 : 1), focus)
}

export const team = (g: State, id: number) => id >= 100 ? g.cupcakes[id - 100] : g.teams[id]
export const label = (t: Team) => `${t.school}`

export function userNextGame(g: State) { return g.schedule.find(x => !x.played && (x.home === g.user || x.away === g.user) && x.week === g.week) }

export function simWeek(g: State) {
  if (g.phase !== 'season' || overRoster(g) > 0) return
  ensureProgram(g)
  const before = rankAt(g, lastPlayedWeek(g))
  const rankBefore = before.find(r => r.team.id === g.user)!.rank
  const oppRank = new Map(before.map(r => [r.team.id, r.rank]))
  const goalsBefore = (g.ad?.goals ?? []).map(x => goalProgress(g, x).done)
  building = { week: g.week, label: weekName(g.week), rankBefore, rankAfter: rankBefore, lines: [] }
  setSeed(g.seed)
  // Postseason games are normally scheduled when the week before ends. This catches older saves.
  scheduleNextRound(g)
  const spot = spotlightGame(g)
  if (spot) spot.spotlight = true
  for (const t of g.teams) for (const p of t.roster) if (p.inj) p.inj--
  const games = g.schedule.filter(x => x.week === g.week && !x.played)
  for (const gm of games) {
    const h = team(g, gm.home), a = team(g, gm.away)
    const userHome = gm.home === g.user, userAway = gm.away === g.user
    const isUser = userHome || userAway
    // AI coaches run their bench in the 2nd half against a cupcake.
    const mySub: Sub = { mode: g.rotation, at: rotateAtOf(g) }
    const hSub: Sub = userHome ? mySub : { mode: gm.type === 'cupcake' ? 'half' : 'starters', at: 0 }
    const aSub: Sub = userAway ? mySub : { mode: 'starters', at: 0 }
    if (isUser) { gm.sub = mySub.mode; if (mySub.mode === 'rotate') gm.subAt = mySub.at }
    const neutral = isNeutral(gm)
    const big = isPostseason(gm.type)
    const homeAdv = neutral ? 0 : homeEdge(g, h.id, !!gm.spotlight)
    const weather = weatherOf(g, gm)
    const myPlan = g.plan ?? DEFAULT_PLAN
    const hp = userHome ? myPlan : aiPlan(h, a, true, weather), ap = userAway ? myPlan : aiPlan(a, h, true, weather)
    const hBoost = gameDayBoost(g, h, big), aBoost = gameDayBoost(g, a, big)
    // Rivalry games: throw out the records. The weaker team plays above itself.
    if (gm.rivalry !== undefined) {
      const dog = teamRatings(h).ovr < teamRatings(a).ovr ? hBoost : aBoost
      dog.off += RIVAL_UNDERDOG; dog.def += RIVAL_UNDERDOG
    }
    const before = isUser ? statSnapshot(userHome ? h : a) : null
    const res = playGame({ team: h, sub: hSub, boost: hBoost, plan: hp }, { team: a, sub: aSub, boost: aBoost, plan: ap }, homeAdv, isUser, weather)
    const hs = res.hs, as = res.as
    gm.hs = hs; gm.as = as; gm.played = true
    // Share of drives each side's bench played, which sets snaps and growth.
    const [hb, ab] = res.share
    if (isUser) gm.rotation = userHome ? hb : ab
    if (isUser) {
      gm.log = res.log; gm.plan = { ...myPlan }; gm.oppPlan = userHome ? ap : hp
      const pog = playersOfGame(userHome ? h : a, res.credit, before!)
      gm.potg = pog.off; gm.dpotg = pog.def
      if (pog.off) log(g, 'award', `Offensive player of the game: ${pog.off}.`)
      if (pog.def) log(g, 'award', `Defensive player of the game: ${pog.def}.`)
    }
    const hw = hs > as
    if (!big) { hw ? h.w++ : h.l++; hw ? a.l++ : a.w++ }
    if (gm.type === 'cupcake') {
      const cup = h.conf < 0 ? h : a, fbs = cup === h ? a : h
      if (winnerOf(gm) === cup.id) {
        const sc = `${Math.max(hs, as)}-${Math.min(hs, as)}`
        ;(cup.upsets ??= []).push(`Week ${g.week}: beat ${fbs.school} ${sc}`)
        if (!isUser) log(g, 'league', `UPSET: ${cup.school} stunned ${fbs.school} ${sc}.`)
      }
    }
    if (gm.type === 'conf') { if (hw) { h.cw++; a.cl++ } else { a.cw++; h.cl++ } }
    if (gm.type === 'ccg') (hw ? h : a).confChamp = true
    if (gm.type === 'final') { const c = hw ? h : a; c.champ = true; g.champion = c.id }
    settleRivalry(g, gm)
    const im = INJ_MULT[settingsOf(g).injuries]
    const med = facilityLevel(g, 'medical')
    const pr = PRACTICE[practiceOf(g).intensity]
    const userInj = im * (1 - med * 0.12) * pr.inj, heal = Math.floor(med / 2)
    const hurtH = h.conf >= 0 ? applySnaps(h, hb, userHome, g.focus, userHome ? userInj : im, userHome ? p => devBoost(g, p) * pr.grow : undefined, userHome ? heal : 0, g.focusSkill) : []
    const hurtA = a.conf >= 0 ? applySnaps(a, ab, userAway, g.focus, userAway ? userInj : im, userAway ? p => devBoost(g, p) * pr.grow : undefined, userAway ? heal : 0, g.focusSkill) : []
    if (isUser) {
      const opp = userHome ? a : h
      const my = userHome ? hs : as, their = userHome ? as : hs, win = my > their
      const tag = gm.type === 'ccg' ? 'Conference title game: ' : gm.type === 'quarter' ? 'Playoff quarterfinal: ' : gm.type === 'semi' ? 'Playoff semifinal: '
        : gm.type === 'final' ? 'National title game: ' : gm.type === 'bowl' ? `${BOWLS[gm.bowl ?? 0].name}: ` : ''
      g.news.unshift(`Week ${g.week}. ${tag}${win ? 'Beat' : 'Lost to'} ${opp.school} ${my}-${their}.${gm.type === 'final' && win ? ' NATIONAL CHAMPIONS!' : ''}`)
      const oppRanked = (oppRank.get(opp.id) ?? 99) <= TOP_N
      const fanDelta = fanSwing(win, userHome, oppRanked, !!gm.spotlight, gm.type === 'cupcake', Math.abs(my - their))
      if (userHome && !neutral) gm.attendance = attendanceFor(g, !!gm.spotlight)
      const bonusFans = win && gm.type === 'bowl' ? 3 : win && (gm.type === 'quarter' || gm.type === 'semi') ? 4 : gm.rivalry !== undefined ? (win ? RIVAL_FANS : -RIVAL_FANS) : 0
      if (gm.rivalry !== undefined && win) {
        let n = 0
        for (const r of g.recruits) if (r.committed === null && !r.out && r.schools.some(s => s.id === opp.id) && (r.offered || r.interest >= 15)) { r.interest += RIVAL_RECRUIT; n++ }
        if (n) log(g, 'rivalry', `${n} recruit${n > 1 ? 's' : ''} ${opp.school} is chasing took notice of the win (+${RIVAL_RECRUIT} interest).`)
      }
      g.fans = clamp(fansOf(g) + fanDelta + bonusFans, 0, 100)
      gm.fanDelta = fanDelta + bonusFans
      if (gm.type === 'bowl') {
        const b = BOWLS[gm.bowl ?? 0]
        log(g, 'bowl', win ? `${b.icon} ${b.name} champions! ${cap(b.done('you'))}` : `${b.icon} Lost the ${b.name}. ${cap(b.done(`${opp.school}'s coach`))}`)
      }
      building.result = { opp: opp.id, my, their, win, home: userHome, type: gm.type, spotlight: !!gm.spotlight, fanDelta, attendance: gm.attendance }
      if (gm.spotlight) {
        let n = 0
        for (const r of g.recruits) {
          if (r.committed !== null || r.out) continue
          if (r.offered) { r.interest = Math.max(0, r.interest + (win ? 6 : -3)); n++ }
          else if (win && r.interest >= 20) { r.interest += 3; n++ }
        }
        log(g, 'spotlight', win
          ? `Saturday Spotlight: you won on the national stage.${n ? ` ${n} recruit${n > 1 ? 's' : ''} watching got more interested.` : ''}`
          : `Saturday Spotlight: a loss on the national stage. Your offers cooled off a little.`)
      }
      ;(userHome ? hurtH : hurtA).forEach(x => log(g, 'injury', x))
      if (big) {
        const d = depth(userHome ? h : a)
        const stars = POSITIONS.flatMap(pos => d[pos].starters).filter(p => p.trait === 'Big-game')
        if (stars.length) log(g, 'trait', `Big-game players stepped up: ${stars.map(p => `${p.pos} ${p.last}`).join(', ')}.`)
      }
      // game-day visits
      const ranked = (oppRank.get(opp.id) ?? 99) <= TOP_N
      for (const r of g.recruits) {
        if (r.visitWeek !== g.week || r.committed !== null || r.out) continue
        const base = visitSwing(g, win, ranked) + (win && userHome ? Math.round((fansOf(g) - 50) / 12) : 0)
        const delta = gm.spotlight ? Math.round(base * 1.5) : base
        r.interest = Math.max(0, r.interest + delta)
        log(g, 'visit', win
          ? `${r.pos} ${r.first} ${r.last} loved the ${ranked ? 'win over a ranked team' : 'win'} on his visit (+${delta}).`
          : `${r.pos} ${r.first} ${r.last} left his visit after the loss (${delta}).`)
      }
    } else if (gm.spotlight && !big) {
      const w = team(g, hs > as ? gm.home : gm.away), l = team(g, hs > as ? gm.away : gm.home)
      log(g, 'spotlight', `Saturday Spotlight at ${h.school}: ${w.school} beat ${l.school} ${Math.max(hs, as)}-${Math.min(hs, as)}.`)
    } else if (big) {
      const w = team(g, hs > as ? gm.home : gm.away), l = team(g, hs > as ? gm.away : gm.home)
      const sc = `${Math.max(hs, as)}-${Math.min(hs, as)}`
      if (gm.type === 'bowl') { const b = BOWLS[gm.bowl ?? 0]; log(g, 'bowl', `${b.icon} ${w.school} won the ${b.name} over ${l.school}, ${sc}. ${cap(b.done(`the ${w.mascot} coach`))}`) }
      else {
        const what = gm.type === 'ccg' ? `won the ${g.confNames[w.conf]} title` : gm.type === 'quarter' ? 'won a playoff quarterfinal'
          : gm.type === 'semi' ? 'advanced to the national title game' : 'won the national title'
        log(g, 'league', `${w.school} ${what}, beating ${l.school} ${sc}.`)
      }
    }
  }
  if (games.some(x => x.home === g.user || x.away === g.user)) { checkRecords(g); groupPractice(g) }
  if (g.week === FINAL_WEEK) checkPromises(g)
  if (g.week <= REGULAR_WEEKS) recruitingTick(g)
  if (g.week === REGULAR_WEEKS) log(g, 'info', 'Regular season is over. Recruiting is closed until next season.')
  if (g.week === 13) awardHelmet(g)
  const goals = g.ad?.goals ?? []
  // Only goals that can't be lost again once met. Rank and conference place move every week.
  const locks = (x: Goal) => x.kind === 'wins' || x.kind === 'confWins' || x.kind === 'recruits' || (x.kind === 'conf' && x.target === 1)
  goals.forEach((x, i) => { if (locks(x) && !goalsBefore[i] && goalProgress(g, x).done) log(g, 'goal', `AD goal met: ${x.text}.`) })
  g.week++
  g.points = weeklyPoints(g)
  g.rotation = 'starters'
  // season over?
  if (g.week > FINAL_WEEK) g.phase = 'offseason'
  else scheduleNextRound(g)
  g.seed = getSeed()
  if (g.phase === 'offseason') { openPortal(g); coachingCarousel(g) }
  building.rankAfter = rankAt(g, lastPlayedWeek(g)).find(r => r.team.id === g.user)!.rank
  if (g.phase === 'offseason') building.lines.push({ kind: 'info', text: 'The season is over. The transfer portal is open until signing day.' })
  g.recap = building
  g.lastRecap = building
  building = null
}

/** The Cupcake Conference: most wins over FBS teams first. */
export function cupcakeStandings(g: State) {
  return [...g.cupcakes].sort((a, b) => b.w - a.w || a.l - b.l || ((b.allTime?.[0] ?? 0) - (a.allTime?.[0] ?? 0)))
}
/** Season over: did you keep your promises? A broken one leaves him unhappy, so he may enter the portal. */
function checkPromises(g: State) {
  const games = userGamesPlayed(g)
  for (const p of g.teams[g.user].roster) {
    if (!p.promise || p.year !== 1) continue
    const pr = PROMISES[p.promise], share = games ? p.snaps / (games * 60) : 0
    log(g, share >= pr.share ? 'info' : 'lost', share >= pr.share
      ? `Promise kept: ${p.pos} ${p.first} ${p.last} got ${pr.name.toLowerCase()} (${Math.round(share * 100)}% of snaps).`
      : `Broken promise: ${p.pos} ${p.first} ${p.last} was promised ${pr.name.toLowerCase()} but played ${Math.round(share * 100)}% of snaps. He may leave.`)
  }
}
export function confStandings(g: State, conf: number) {
  return g.teams.filter(t => t.conf === conf).sort((a, b) =>
    (b.cw - b.cl) - (a.cw - a.cl) || (b.w - b.l) - (a.w - a.l) || teamRatings(b).ovr - teamRatings(a).ovr)
}
/** Adds the next postseason round once the week before it is done, so you can preview it and set a plan. */
function scheduleNextRound(g: State) {
  const has = (type: GameType) => g.schedule.some(x => x.type === type)
  if (g.week === 13 && !has('ccg')) addConfChampionships(g)
  if (g.week === 14 && !has('quarter')) addPlayoffAndBowls(g)
  if (g.week === 15 && !has('semi')) addSemis(g)
  if (g.week === 16 && !has('final')) addFinal(g)
}
function addConfChampionships(g: State) {
  for (let c = 0; c < 4; c++) {
    const [a, b] = confStandings(g, c)
    g.schedule.push({ week: 13, home: a.id, away: b.id, type: 'ccg', played: false })
  }
}
const winnerOf = (x: Game) => (x.hs! > x.as! ? x.home : x.away)
/** The playoff field: conference champions plus the best-ranked others, seeded by rank. Shared by the real selection and the projection. */
function selectField(ranked: Team[], champIds: Set<number>) {
  const field = new Set([...champIds])
  for (const t of ranked) { if (field.size >= PLAYOFF_TEAMS) break; field.add(t.id) }
  return ranked.filter(t => field.has(t.id))
}
/** Bowl matchups: the best remaining teams paired in order, avoiding same-conference games when possible. Best pair gets the top bowl. */
function pairBowls(pool: Team[]) {
  const left = [...pool], out: { bowl: number; a: Team; b: Team }[] = []
  for (let b = 0; b < BOWLS.length && left.length >= 2; b++) {
    const a = left.shift()!
    let j = left.findIndex(t => t.conf !== a.conf)
    if (j < 0) j = 0
    out.push({ bowl: b, a, b: left.splice(j, 1)[0] })
  }
  return out
}
/** Eight-team playoff and the bowls for everyone else good enough. */
function addPlayoffAndBowls(g: State) {
  const ranked = rankAt(g, lastPlayedWeek(g)).map(r => r.team)
  const seeds = selectField(ranked, new Set(ranked.filter(t => t.confChamp).map(t => t.id)))
  const field = new Set(seeds.map(t => t.id))
  seeds.forEach(t => (t.playoff = true))
  for (let i = 0; i < PLAYOFF_TEAMS / 2; i++) {
    const hi = seeds[i], lo = seeds[PLAYOFF_TEAMS - 1 - i]
    g.schedule.push({ week: 14, home: hi.id, away: lo.id, type: 'quarter', played: false, seeds: [i + 1, PLAYOFF_TEAMS - i] })
  }
  log(g, 'league', `Playoff field: ${seeds.map((t, i) => `${i + 1}. ${t.school}`).join(', ')}.`)
  const mySeed = seeds.findIndex(t => t.id === g.user)
  if (mySeed >= 0) log(g, 'info', `You made the playoff as the #${mySeed + 1} seed!`)
  for (const { bowl: b, a, b: o } of pairBowls(ranked.filter(t => !field.has(t.id) && t.w >= BOWL_MIN_WINS))) {
    a.bowl = b; o.bowl = b
    g.schedule.push({ week: 14, home: a.id, away: o.id, type: 'bowl', played: false, bowl: b })
    if (a.id === g.user || o.id === g.user) log(g, 'bowl', `${BOWLS[b].icon} You're going to the ${BOWLS[b].name} to play ${(a.id === g.user ? o : a).school}! ${BOWLS[b].tradition}`)
  }
}
/** Regular-season games a team still has to play. */
const gamesLeft = (g: State, id: number) => g.schedule.filter(x => !x.played && x.week <= REGULAR_WEEKS && (x.home === id || x.away === id)).length
/** Wins a team is on pace for by the end of the regular season. */
export function projectedWins(g: State, t: Team) {
  const left = gamesLeft(g, t.id)
  return Math.round(t.w + left * ((t.w + 1) / (t.w + t.l + 2)))
}
export interface PostseasonView {
  /** false once the real field is set after title week. */
  projected: boolean
  quarters: Game[]
  bowls: Game[]
  /** Projected (or actual) conference champions. */
  champs: Set<number>
  /** Best teams left out of the playoff. */
  firstOut: Team[]
  /** Teams on pace for bowl eligibility who didn't get a bowl, and teams one win short. */
  bowlBubble: Team[]
}
/**
 * Where everyone would land if the season ended today: conference leaders take the automatic spots,
 * the poll fills the rest of the playoff, and the bowls are paired the same way the real selection does it.
 * Once the real field is set, returns that instead.
 */
export function projectPostseason(g: State): PostseasonView {
  const ranked = rankAt(g, lastPlayedWeek(g)).map(r => r.team)
  const realQ = g.schedule.filter(x => x.type === 'quarter')
  if (realQ.length) {
    const field = new Set(realQ.flatMap(x => [x.home, x.away]))
    return {
      projected: false, quarters: realQ.sort((a, b) => a.seeds![0] - b.seeds![0]),
      bowls: g.schedule.filter(x => x.type === 'bowl').sort((a, b) => (a.bowl ?? 0) - (b.bowl ?? 0)),
      champs: new Set(g.teams.filter(t => t.confChamp).map(t => t.id)),
      firstOut: ranked.filter(t => !field.has(t.id)).slice(0, 4), bowlBubble: [],
    }
  }
  // Conference title games already played count; otherwise the current conference leader.
  const champs = new Set(g.confNames.map((_, c) => {
    const real = g.teams.find(t => t.conf === c && t.confChamp)
    return (real ?? confStandings(g, c)[0]).id
  }))
  const seeds = selectField(ranked, champs)
  const field = new Set(seeds.map(t => t.id))
  const quarters: Game[] = []
  for (let i = 0; i < PLAYOFF_TEAMS / 2; i++) {
    quarters.push({ week: 14, home: seeds[i].id, away: seeds[PLAYOFF_TEAMS - 1 - i].id, type: 'quarter', played: false, seeds: [i + 1, PLAYOFF_TEAMS - i] })
  }
  const eligible = ranked.filter(t => !field.has(t.id) && projectedWins(g, t) >= BOWL_MIN_WINS)
  const paired = pairBowls(eligible)
  const inBowl = new Set(paired.flatMap(x => [x.a.id, x.b.id]))
  return {
    projected: true, quarters, champs,
    bowls: paired.map(x => ({ week: 14, home: x.a.id, away: x.b.id, type: 'bowl' as GameType, played: false, bowl: x.bowl })),
    firstOut: ranked.filter(t => !field.has(t.id)).slice(0, 4),
    bowlBubble: ranked.filter(t => !field.has(t.id) && !inBowl.has(t.id) && projectedWins(g, t) >= BOWL_MIN_WINS - 1).slice(0, 6),
  }
}
function addSemis(g: State) {
  const qf = g.schedule.filter(x => x.type === 'quarter').sort((a, b) => a.seeds![0] - b.seeds![0])
  // 1/8 winner plays 4/5 winner, 2/7 winner plays 3/6 winner. The better seed is listed first.
  for (const [i, j] of [[0, 3], [1, 2]]) {
    const wa = winnerOf(qf[i]), wb = winnerOf(qf[j])
    const sa = qf[i].home === wa ? qf[i].seeds![0] : qf[i].seeds![1], sb = qf[j].home === wb ? qf[j].seeds![0] : qf[j].seeds![1]
    const [h, a, sh, sx] = sa < sb ? [wa, wb, sa, sb] : [wb, wa, sb, sa]
    g.schedule.push({ week: 15, home: h, away: a, type: 'semi', played: false, seeds: [sh, sx] })
  }
}
function addFinal(g: State) {
  const semis = g.schedule.filter(x => x.type === 'semi')
  const seedOf = (x: Game, id: number) => x.home === id ? x.seeds![0] : x.seeds![1]
  const [a, b] = semis.map(x => ({ id: winnerOf(x), seed: seedOf(x, winnerOf(x)) })).sort((p, q) => p.seed - q.seed)
  g.schedule.push({ week: 16, home: a.id, away: b.id, type: 'final', played: false, seeds: [a.seed, b.seed] })
}
export function userInPostseason(g: State) {
  if (g.week <= REGULAR_WEEKS) return true
  return g.schedule.some(x => x.week === g.week && (x.home === g.user || x.away === g.user))
}

// ---------- National rankings ----------
// Computed from the schedule every time, so nothing is stored and old saves work.
export interface ConfRow { conf: number; name: string; prestige: number; ncW: number; ncL: number; strength: number; rank: number }
export interface RankRow {
  team: Team; rank: number; prev: number | null; score: number
  w: number; l: number; sos: number; sosRank: number; confStrength: number
}
/** How much the preseason prior (prestige) counts, in games. It fades as real games are played. */
const RANK_PRIOR_GAMES = 3
/** Non-conference games it takes before results count as much as prestige in conference strength. */
const CONF_PRIOR_GAMES = 8
export const RANK_WEIGHTS = { winPct: 0.45, sos: 0.35, conf: 0.2 }

export function lastPlayedWeek(g: State) {
  return g.schedule.reduce((m, x) => (x.played && x.week > m ? x.week : m), 0)
}
function playedThrough(g: State, week: number) { return g.schedule.filter(x => x.played && x.week <= week) }

export function confRankings(g: State, week = lastPlayedWeek(g)): ConfRow[] {
  const games = playedThrough(g, week).filter(x => x.type === 'nonconf')
  const rows = g.confNames.map((name, conf) => {
    const members = g.teams.filter(t => t.conf === conf)
    const prestige = members.reduce((s, t) => s + t.prestige, 0) / members.length
    let ncW = 0, ncL = 0
    for (const x of games) {
      const hc = team(g, x.home).conf, ac = team(g, x.away).conf
      if (hc === ac) continue
      const homeWon = x.hs! > x.as!
      if (hc === conf) homeWon ? ncW++ : ncL++
      if (ac === conf) homeWon ? ncL++ : ncW++
    }
    const n = ncW + ncL, wt = n / (n + CONF_PRIOR_GAMES)
    const strength = (prestige / 10) * (1 - wt) + (n ? ncW / n : 0.5) * wt
    return { conf, name, prestige, ncW, ncL, strength, rank: 0 }
  })
  ;[...rows].sort((a, b) => b.strength - a.strength).forEach((r, i) => (r.rank = i + 1))
  return rows
}

function rankAt(g: State, week: number): Omit<RankRow, 'prev'>[] {
  const rec = new Map<number, { w: number; l: number; opps: number[] }>()
  const get = (id: number) => { let r = rec.get(id); if (!r) rec.set(id, (r = { w: 0, l: 0, opps: [] })); return r }
  const spotWins = new Map<number, number>()
  for (const x of playedThrough(g, week)) {
    const h = get(x.home), a = get(x.away), homeWon = x.hs! > x.as!
    if (x.spotlight) { const w = homeWon ? x.home : x.away; spotWins.set(w, (spotWins.get(w) ?? 0) + 1) }
    homeWon ? (h.w++, a.l++) : (a.w++, h.l++)
    h.opps.push(x.away); a.opps.push(x.home)
  }
  // Smoothed so a 1-0 team isn't treated as perfect.
  const pct = (id: number) => { const r = rec.get(id); return r ? (r.w + 1) / (r.w + r.l + 2) : 0.5 }
  const avg = (xs: number[]) => xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0.5
  const oppPct = (id: number) => avg((rec.get(id)?.opps ?? []).map(pct))
  const confs = confRankings(g, week)
  const rows = g.teams.map(t => {
    const r = rec.get(t.id) ?? { w: 0, l: 0, opps: [] }
    const gp = r.w + r.l
    const sos = gp ? (2 * avg(r.opps.map(pct)) + avg(r.opps.map(oppPct))) / 3 : 0.5
    const cs = confs[t.conf].strength
    const resume = RANK_WEIGHTS.winPct * pct(t.id) + RANK_WEIGHTS.sos * sos + RANK_WEIGHTS.conf * cs
    // Prestige mapped onto the range a real resume lands in (about 0.3 to 0.75), so scores don't jump after week 1.
    const prior = 0.25 + t.prestige / 20
    const score = (prior * RANK_PRIOR_GAMES + resume * gp) / (RANK_PRIOR_GAMES + gp)
    const bonus = (spotWins.get(t.id) ?? 0) * SPOTLIGHT_RANK_BONUS
    return { team: t, rank: 0, score: Math.round(score * 1000) / 10 + bonus, w: r.w, l: r.l, sos, sosRank: 0, confStrength: cs }
  })
  ;[...rows].sort((a, b) => b.sos - a.sos).forEach((r, i) => (r.sosRank = i + 1))
  rows.sort((a, b) => b.score - a.score || b.team.prestige - a.team.prestige)
  // The national champion finishes #1 in the final poll.
  const champ = week >= FINAL_WEEK ? rows.findIndex(r => r.team.champ) : -1
  if (champ > 0) rows.unshift(rows.splice(champ, 1)[0])
  rows.forEach((r, i) => (r.rank = i + 1))
  return rows
}

/** Every FBS team ranked, with last week's rank for movement. Before any games it is a preseason poll by prestige. */
export function rankings(g: State): RankRow[] {
  const week = lastPlayedWeek(g)
  const before = week > 0 ? new Map(rankAt(g, week - 1).map(r => [r.team.id, r.rank])) : null
  return rankAt(g, week).map(r => ({ ...r, prev: before?.get(r.team.id) ?? null }))
}
export const TOP_N = 25

// ---------- Playing time ----------
export type Mood = 'Happy' | 'Content' | 'Unhappy' | 'Wants out'
export function userGamesPlayed(g: State) {
  return g.schedule.filter(x => x.played && (x.home === g.user || x.away === g.user)).length
}
/** Share of snaps a player expects, from his stars and class. Walk-ons expect nothing, freshmen are patient. */
export function expectedShare(p: Player) {
  if (p.walkOn) return 0
  let e = [0, 0.03, 0.1, 0.15, 0.3, 0.45][p.stars] ?? 0.15
  if (p.year >= 3) e += 0.05
  if (p.year === 1) e *= 0.5
  // A promise sets what he expects as a freshman.
  if (p.promise && p.year === 1) e = Math.max(e, PROMISES[p.promise].share)
  return e
}
/** Mood from this season's snaps against what he expected. It takes about 4 games to firm up. */
export function morale(p: Player, games: number, bonus = 0) {
  const expect = expectedShare(p)
  const share = games ? Math.min(1, p.snaps / (games * 60)) : 0
  const score = clamp(Math.round(60 + (share - expect) * 100 * Math.min(1, games / 4) + bonus), 0, 100)
  const mood: Mood = score >= 70 ? 'Happy' : score >= 45 ? 'Content' : score >= 25 ? 'Unhappy' : 'Wants out'
  return { score, mood, share, expect }
}

/** Morale bonus from a Leader at his position and, on your team, your assistant coach. */
export function moraleBonus(g: State, t: Team, p: Player) {
  const leader = t.roster.some(x => x.id !== p.id && x.pos === p.pos && x.trait === 'Leader') ? 8 : 0
  return leader + (t.id === g.user ? staffLevel(g, 'assistant') * 3 - brokenPromise(g, p) : 0)
}
/** Morale lost once a promised freshman is clearly not getting what you promised (after 4 games). */
const BROKEN_PROMISE_MORALE = 20
function brokenPromise(g: State, p: Player) {
  if (!p.promise || p.year !== 1) return 0
  const games = userGamesPlayed(g)
  return games >= 4 && p.snaps / (games * 60) < PROMISES[p.promise].share ? BROKEN_PROMISE_MORALE : 0
}
/** Mood of a player on your team. */
export function playerMorale(g: State, p: Player) { return morale(p, userGamesPlayed(g), moraleBonus(g, g.teams[g.user], p)) }

// ---------- Transfer portal ----------
export const PORTAL_POINTS = 100
export const MAX_TRANSFERS = 3
export const MAX_PORTAL_OFFERS = 6
export const PORTAL_COST = { pitch: 10, visit: 30 }
/** Chance a player of yours enters the portal, by mood. */
const PORTAL_ENTER: Record<Mood, number> = { 'Wants out': 0.9, Unhappy: 0.55, Content: 0.08, Happy: 0 }

const portalEntries = (g: State) => g.portal?.entries ?? []
/** Ids of your players in the portal you haven't won back. Unless you do, they leave on signing day. */
function portalLeaving(g: State) { return new Set(portalEntries(g).filter(e => e.from === g.user && e.to !== g.user).map(e => e.p.id)) }
function portalIncoming(g: State) { return portalEntries(g).filter(e => e.to === g.user && e.from !== g.user).map(e => e.p) }

/** Would he start for you next season, against returning players, commits and other transfers? */
export function wouldStart(g: State, e: PortalEntry) {
  const leaving = portalLeaving(g)
  const pool = [
    ...g.teams[g.user].roster.filter(p => p.year < 4 && !leaving.has(p.id) && p.id !== e.p.id),
    ...g.recruits.filter(r => r.committed === g.user), ...portalIncoming(g).filter(p => p.id !== e.p.id),
  ].filter(p => p.pos === e.p.pos).sort((a, b) => b.ovr - a.ovr)
  const n = STARTERS[e.p.pos]
  return pool.length < n || pool[n - 1].ovr < e.p.ovr
}

function portalRival(g: State, p: Player, exclude: number) {
  const target = clamp((p.ovr - 48) / 3, 1, 10)
  return g.teams.filter(t => t.id !== g.user && t.id !== exclude)
    .sort((a, b) => Math.abs(a.prestige - target) - Math.abs(b.prestige - target) + (rnd() - 0.5) * 3)[0].id
}

export function openPortal(g: State) {
  if (g.phase !== 'offseason' || g.portal) return
  setSeed(g.seed)
  const games = userGamesPlayed(g)
  const ranks = rankAt(g, lastPlayedWeek(g))
  const myRank = ranks.find(r => r.team.id === g.user)!.rank
  const me = g.teams[g.user]
  const rankBonus = myRank <= 5 ? 15 : myRank <= 10 ? 10 : myRank <= TOP_N ? 5 : 0
  g.portal = { points: PORTAL_POINTS, entries: [] }
  const add = (p: Player, from: number, reason: string) => {
    const e: PortalEntry = {
      p: { ...p, lock: false, inj: 0 }, from, reason, interest: 0, offered: false, visited: false, to: null,
      rival: Math.round(25 + Math.max(0, p.ovr - 50) * 1.5 + ri(0, 15)), rivalTeam: portalRival(g, p, from),
    }
    g.portal!.entries.push(e)
    e.interest = from === g.user
      ? Math.round(morale(p, games, moraleBonus(g, me, p)).score / 2) + 5
      : 5 + (wouldStart(g, e) ? 15 : 0) + rankBonus + Math.round(me.prestige * 2) + ri(0, 8)
  }
  for (const t of g.teams) {
    const d = depth(t)
    const starters = new Set(POSITIONS.flatMap(pos => d[pos].starters.map(p => p.id)))
    for (const p of t.roster) {
      if (p.year >= 4) continue
      if (t.id === g.user) {
        const m = morale(p, games, moraleBonus(g, t, p))
        if (rnd() < PORTAL_ENTER[m.mood] + (p.trait === 'Homesick' ? 0.2 : 0)) add(p, t.id, m.mood === 'Wants out' ? 'Wants to play' : 'Unhappy with playing time')
      } else if (!starters.has(p.id)) {
        if (!p.walkOn && rnd() < clamp(0.1 + (p.stars - 2) * 0.06, 0.03, 0.3) + (p.trait === 'Homesick' ? 0.1 : 0)) add(p, t.id, 'Looking for playing time')
      } else if (t.prestige < 4.5 && p.ovr >= 68 && rnd() < 0.2) {
        add(p, t.id, 'Moving up to a bigger program')
      }
    }
  }
  g.portal.entries.sort((a, b) => b.p.ovr - a.p.ovr)
  const mine = g.portal.entries.filter(e => e.from === g.user).length
  g.news.unshift(`The transfer portal is open with ${g.portal.entries.length} players.${mine ? ` ${mine} of yours entered.` : ''}`)
  g.seed = getSeed()
}

export function expectedPortalGain(g: State, e: PortalEntry, action: 'pitch' | 'visit') {
  const base = action === 'visit' ? 30 : 10
  const resist = Math.max(0.6, 1 + (e.p.stars - g.teams[g.user].prestige / 2) * 0.15)
  return base * prestigeFactor(g) * (wouldStart(g, e) ? 1.25 : 1) * DIFF_MULT[settingsOf(g).difficulty] * recruitBoost(g) / resist
}
export const portalOffers = (g: State) => portalEntries(g).filter(e => e.offered && e.to === null && e.from !== g.user).length
export const portalSigned = (g: State) => portalIncoming(g).length

export function portalAction(g: State, e: PortalEntry, action: 'offer' | 'pitch' | 'visit') {
  const P = g.portal
  if (g.phase !== 'offseason' || !P) return 'The portal is closed.'
  if (e.to !== null) return 'He already picked a school.'
  const own = e.from === g.user
  setSeed(g.seed)
  let msg = ''
  if (action === 'offer') {
    if (e.offered) { e.offered = false; msg = 'Offer pulled.' }
    else if (!own && portalOffers(g) >= MAX_PORTAL_OFFERS) msg = `You can only have ${MAX_PORTAL_OFFERS} open portal offers.`
    else { e.offered = true; e.interest += 5; msg = own ? `Asked ${e.p.first} ${e.p.last} to stay.` : `Offered ${e.p.first} ${e.p.last}.` }
  } else {
    const cost = PORTAL_COST[action]
    if (P.points < cost) return 'Not enough portal points.'
    if (action === 'visit') { if (e.visited) return 'He already visited.'; if (e.interest < 25) return 'He needs 25 interest before he will visit.'; e.visited = true }
    P.points -= cost
    e.interest = Math.round(e.interest + expectedPortalGain(g, e, action) * (0.8 + rnd() * 0.4))
  }
  const why = portalCommit(g, e)
  g.seed = getSeed()
  return why || msg
}
/** Signs him if he's offered and past the rival. Returns why not when that's the only thing in the way. */
function portalCommit(g: State, e: PortalEntry) {
  if (!e.offered || e.interest < e.rival) return ''
  const own = e.from === g.user
  if (!own && portalSigned(g) >= MAX_TRANSFERS) return `He wants to come, but you can only sign ${MAX_TRANSFERS} transfers.`
  if (!own && signRoom(g) <= 0) return `He wants to come, but you're already ${OVERSIGN_MAX} over your open roster spots.`
  e.to = g.user
  g.news.unshift(own ? `${e.p.pos} ${e.p.first} ${e.p.last} is staying!` : `TRANSFER: ${e.p.pos} ${e.p.first} ${e.p.last} (${Math.round(e.p.ovr)}) is coming from ${g.teams[e.from].school}!`)
  return ''
}
function resolvePortal(g: State, report: SeasonReport) {
  report.transfersIn = []; report.transfersOut = []
  for (const e of portalEntries(g)) {
    const to = e.to ?? e.rivalTeam
    e.to = to
    if (to === e.from) continue
    const from = g.teams[e.from], i = from.roster.findIndex(p => p.id === e.p.id)
    if (i < 0) continue
    const [p] = from.roster.splice(i, 1)
    p.lock = false
    g.teams[to].roster.push(p)
    const who = `${p.pos} ${p.first} ${p.last} (${Math.round(p.ovr)})`
    if (e.from === g.user) { g.focus = g.focus.filter(x => x !== p.id); report.transfersOut.push(`${who} to ${g.teams[to].school}`) }
    if (to === g.user) report.transfersIn.push(`${who} from ${from.school}`)
  }
  g.portal = null
}

// ---------- Next season's roster ----------
export type OutlookStatus = 'Short' | 'At risk' | 'No depth' | 'Set'
export interface PositionOutlook {
  pos: Pos; need: number; returning: number; commits: number; transfers: number
  /** Seniors who graduate after this season. */
  seniors: Player[]
  /** Juniors good enough that they might leave early for the draft. */
  earlyRisk: Player[]
  status: OutlookStatus
}
/** Where each position stands for next season: who's leaving, who might leave, and what's coming in. */
export function rosterOutlook(g: State): PositionOutlook[] {
  const t = g.teams[g.user]
  const leaving = portalLeaving(g)
  const commits = g.recruits.filter(r => r.committed === g.user)
  const incoming = portalIncoming(g)
  return POSITIONS.map(pos => {
    const mine = t.roster.filter(p => p.pos === pos && !leaving.has(p.id))
    const seniors = mine.filter(p => graduating(g, p))
    const returningPlayers = mine.filter(p => !graduating(g, p))
    const earlyRisk = returningPlayers.filter(p => p.year === 3 && p.ovr >= EARLY_OVR)
    const c = commits.filter(r => r.pos === pos).length, tr = incoming.filter(p => p.pos === pos).length
    const have = returningPlayers.length + c + tr, need = STARTERS[pos]
    const status: OutlookStatus = have < need ? 'Short' : have - earlyRisk.length < need ? 'At risk' : have === need ? 'No depth' : 'Set'
    return { pos, need, returning: returningPlayers.length, commits: c, transfers: tr, seniors, earlyRisk, status }
  })
}

// ---------- Recruiting ----------
/** Your place on his list: 1 + the schools with more interest than you (you win ties). */
export const recruitRank = (r: Recruit) => 1 + r.schools.filter(s => s.pts > r.interest).length
export function stageText(r: Recruit) {
  return r.stage === 'open' ? `Open · cuts to a top 10 after week ${r.cuts[0]}`
    : r.stage === 'top10' ? `Top 10 · cuts to a top 3 after week ${r.cuts[1]}` : 'Top 3 · picks by signing day'
}
/** The same read for a transfer. Portal rivals run lower than high-school ones, so the cutoffs do too. */
export function portalRivalHint(e: PortalEntry) {
  return e.rival >= 75 ? 'is all over him' : e.rival >= 60 ? 'is pushing hard for him' : e.rival >= 45 ? 'is going after him seriously' : 'is only lightly interested'
}
export function rosterNeeds(g: State) {
  const t = g.teams[g.user]
  const leaving = portalLeaving(g)
  const returning = t.roster.filter(p => !graduating(g, p) && !leaving.has(p.id))
  const commits = g.recruits.filter(r => r.committed === g.user)
  const incoming = portalIncoming(g)
  const need: Record<Pos, number> = {} as any, have: Record<Pos, number> = {} as any
  for (const pos of POSITIONS) {
    have[pos] = [...returning, ...commits, ...incoming].filter(p => p.pos === pos).length
    need[pos] = STARTERS[pos] - have[pos]
  }
  return { open: ROSTER_MAX - returning.length - commits.length - incoming.length, need, have, commits: commits.length, transfers: incoming.length }
}
/** Commits and transfers you can still add: your open spots plus the oversign allowance. */
export const signRoom = (g: State) => rosterNeeds(g).open + OVERSIGN_MAX
/** Players over ROSTER_MAX. You can't play until you cut them. */
export const overRoster = (g: State) => Math.max(0, g.teams[g.user].roster.length - ROSTER_MAX)
function prestigeFactor(g: State) { return 0.6 + g.teams[g.user].prestige / 12 }
/** Average interest one contact or visit adds. The real roll is 80% to 120% of this. */
export function expectedGain(g: State, r: Recruit, action: 'contact' | 'visit') {
  const needBoost = rosterNeeds(g).need[r.pos] > 0 ? 1.2 : 1
  const base = action === 'visit' ? 30 : 10
  const resist = Math.max(0.6, 1 + (r.stars - g.teams[g.user].prestige / 2) * 0.15)
  const lounge = action === 'visit' ? 1 + facilityLevel(g, 'lounge') * 0.1 : 1
  return base * prestigeFactor(g) * needBoost * DIFF_MULT[settingsOf(g).difficulty] * recruitBoost(g) * lounge / resist
}
export function recruitAction(g: State, r: Recruit, action: 'contact' | 'scout' | 'traits' | 'visit' | 'offer') {
  if (r.committed !== null || g.phase !== 'season' || g.week > REGULAR_WEEKS) return 'Recruiting is closed.'
  if (r.out) return `${r.first} ${r.last} cut you from his list.`
  setSeed(g.seed)
  let msg = ''
  if (action === 'offer') {
    if (r.offered) { r.offered = false; msg = 'Offer pulled.' }
    else if (g.recruits.filter(x => x.offered && x.committed === null).length >= MAX_OFFERS) msg = `You can only have ${MAX_OFFERS} open offers.`
    else { r.offered = true; r.interest += 5; msg = `Offered ${r.first} ${r.last}.` }
  } else {
    const cost = COST[action]
    if (g.points < cost) return 'Not enough recruiting points this week.'
    if (action === 'scout') { if (r.scouted) return 'His OVR is already scouted.'; r.scouted = true }
    if (action === 'traits') { if (r.traitsScouted) return 'His traits are already scouted.'; r.traitsScouted = true }
    if (action === 'visit') {
      if (r.visited) return 'He already visited.'
      if (r.interest < 30) return 'He needs 30 interest before he will visit.'
      r.visited = true
      const gm = userNextGame(g)
      if (gm && gm.home === g.user) { r.visitWeek = g.week; msg = `${r.first} ${r.last} will be at the home game against ${team(g, gm.away).school}. A win helps.` }
    }
    g.points -= cost
    if (action === 'contact' || action === 'visit') r.interest = Math.round(r.interest + expectedGain(g, r, action) * (0.8 + rnd() * 0.4))
  }
  checkCommit(g, r)
  g.seed = getSeed()
  return msg
}
/** Scouts the OVR of every recruit given, in order, until the points run out. Skips anyone scouted, signed or out. */
export function scoutMany(g: State, ids: number[]) {
  let n = 0
  for (const id of ids) {
    const r = g.recruits.find(x => x.id === id)
    if (!r || r.scouted || r.committed !== null || r.out) continue
    if (g.points < COST.scout || g.phase !== 'season' || g.week > REGULAR_WEEKS) break
    r.scouted = true; g.points -= COST.scout; n++
  }
  return n
}
/** Recruits in the list you could still scout the OVR of. */
export const scoutable = (rs: Recruit[]) => rs.filter(r => !r.scouted && r.committed === null && !r.out)
/** Promise a recruit playing time or a starting job, with or without an offer. Adds interest now; he expects it as a freshman. */
export function makePromise(g: State, r: Recruit, kind: PromiseKind) {
  if (r.committed !== null || g.phase !== 'season' || g.week > REGULAR_WEEKS) return 'Recruiting is closed.'
  if (r.out) return `${r.first} ${r.last} cut you from his list.`
  if (r.promise) return `You already promised him ${PROMISES[r.promise].name.toLowerCase()}.`
  if (promisesMade(g) >= MAX_PROMISES) return `You can only make ${MAX_PROMISES} promises a class.`
  r.promise = kind
  r.interest += PROMISES[kind].interest
  checkCommit(g, r)
  return `Promised ${r.first} ${r.last} ${PROMISES[kind].text}.`
}
function checkCommit(g: State, r: Recruit) {
  if (r.committed === null && !r.out && r.offered && r.interest >= r.line && signRoom(g) > 0) {
    r.committed = g.user
    log(g, 'commit', `COMMIT: ${'★'.repeat(r.stars)} ${r.pos} ${r.first} ${r.last} committed to you!`)
  }
}
/** Cuts his list to n schools. You stay if you're in the top n (taking one of the spots); otherwise you're out. */
function cutList(g: State, r: Recruit, n: 10 | 3) {
  const name = `${r.stars}★ ${r.pos} ${r.first} ${r.last}`, what = n === 10 ? 'a top 10' : 'a top 3'
  r.stage = n === 10 ? 'top10' : 'top3'
  if (r.out) { r.schools = r.schools.slice(0, n); return }
  const engaged = r.offered || !!r.followed || r.interest > 25
  if (recruitRank(r) <= n) {
    r.schools = r.schools.slice(0, n - 1)
    if (r.offered || r.followed) log(g, 'list', `${name} named you in ${what}.`)
    return
  }
  r.schools = r.schools.slice(0, n)
  r.out = true
  r.offered = false
  if (engaged) log(g, 'lost', `${name} cut his list to ${what} without you.`)
}
function recruitingTick(g: State) {
  for (const r of g.recruits) {
    if (r.committed !== null) continue
    checkCommit(g, r)
    if (r.committed !== null) continue
    const push = r.stage === 'top3' ? TOP3_PUSH : 1
    for (const s of r.schools) s.pts += Math.round(r.line * s.pace * (0.5 + rnd()) * push)
    r.schools.sort((a, b) => b.pts - a.pts)
    if (r.stage === 'open' && g.week >= r.cuts[0]) cutList(g, r, 10)
    else if (r.stage === 'top10' && g.week >= r.cuts[1]) cutList(g, r, 3)
    const top = r.schools[0]
    if (top.pts >= r.line) {
      r.committed = top.id
      if (!r.out && (r.offered || r.interest > 25)) log(g, 'lost', `Lost ${r.first} ${r.last} (${r.stars}★ ${r.pos}) to ${g.teams[top.id].school}.`)
    }
  }
}

// ---------- Training ----------
export function toggleFocus(g: State, id: number) {
  const i = g.focus.indexOf(id)
  if (i >= 0) g.focus.splice(i, 1)
  else if (g.focus.length < MAX_FOCUS) g.focus.push(id)
}

// ---------- Offseason ----------
const posCount = (t: Team, pos: Pos) => t.roster.filter(p => p.pos === pos).length
function fillRoster(g: State, t: Team, stars: () => number, isUser: boolean) {
  let walkOns = 0
  for (const pos of POSITIONS) while (posCount(t, pos) < STARTERS[pos]) { t.roster.push(makePlayer(g, pos, stars(), 1, true)); walkOns++ }
  while (!isUser && t.roster.length > ROSTER_MAX) cutWorst(t)
  if (!isUser) while (t.roster.length < ROSTER_MAX) { t.roster.push(makePlayer(g, pick(AI_BENCH), stars(), 1, true)); walkOns++ }
  return walkOns
}
/** Cuts the lowest-rated player at a position with more than its starters. */
function cutWorst(t: Team) {
  const c = t.roster.filter(p => posCount(t, p.pos) > STARTERS[p.pos]).sort((a, b) => a.ovr - b.ovr)[0]
  t.roster.splice(t.roster.indexOf(c), 1)
  return c
}
/** Finalizing the roster: cuts your lowest-rated players with depth behind them until you're at ROSTER_MAX. */
export function autoCutRoster(g: State) {
  const t = g.teams[g.user], cut: string[] = []
  while (t.roster.length > ROSTER_MAX) {
    const c = cutWorst(t)
    g.focus = g.focus.filter(x => x !== c.id)
    cut.push(`${c.pos} ${c.first} ${c.last}`)
  }
  if (cut.length) g.news.unshift(`Cut to get down to ${ROSTER_MAX}: ${cut.join(', ')}.`)
  return cut
}
// ---------- Preseason: spring game and training camp ----------
/** Offseason growth for players in your development plan, all into the skill they work on. */
export const DEV_PLAN_MULT = 1.5
/** Spring game: growth for everyone who doesn't start, and the extra for the standouts. */
const SPRING_GROWTH = 0.8, SPRING_STANDOUT = 2, SPRING_STANDOUTS = 2
/** Training camp: growth for everyone, and for the position groups you focus on. */
const CAMP_GROWTH = 0.5, CAMP_FOCUS_GROWTH = 1.5
export const CAMP_FOCUS = 2
/** A backup this close to the starter (OVR) battles him for the job in camp. Winning adds BATTLE_BONUS. */
export const BATTLE_GAP = 3
const BATTLE_BONUS = 1
/** Before your first game of the season. */
export const isPreseason = (g: State) => g.phase === 'season' && g.week === 1 && userGamesPlayed(g) === 0
const preseasonOf = (g: State) => (g.preseason?.year === g.year ? g.preseason : (g.preseason = { year: g.year }))
export const springDone = (g: State) => g.preseason?.year === g.year && !!g.preseason.spring
export const campDone = (g: State) => g.preseason?.year === g.year && !!g.preseason.camp
const who = (p: Player) => `${p.pos} ${p.first} ${p.last}`
/** The spring game: your backups get real reps and a couple of them stand out. */
export function playSpringGame(g: State) {
  if (!isPreseason(g)) return 'The spring game is before week 1.'
  if (springDone(g)) return 'You already played the spring game.'
  setSeed(g.seed)
  const t = g.teams[g.user], d = depth(t)
  const starters = new Set(POSITIONS.flatMap(pos => d[pos].starters.map(p => p.id)))
  const bench = t.roster.filter(p => !starters.has(p.id))
  const lines: string[] = []
  const before = new Map(bench.map(p => [p.id, p.ovr]))
  for (const p of bench) grow(p, SPRING_GROWTH * devBoost(g, p))
  const standouts = bench.filter(p => p.ovr < p.pot)
    .map(p => ({ p, v: (p.pot - p.ovr) * DEV_MULT[p.dev] * (0.5 + rnd()) })).sort((a, b) => b.v - a.v).slice(0, SPRING_STANDOUTS).map(x => x.p)
  for (const p of standouts) addGrowth(p, SPRING_STANDOUT)
  for (const p of standouts) lines.push(`Standout: ${who(p)} (${Math.round(before.get(p.id)!)} → ${Math.round(p.ovr)})`)
  const grew = bench.filter(p => !standouts.includes(p) && Math.round(p.ovr) > Math.round(before.get(p.id)!))
  if (grew.length) lines.push(`Also improved: ${grew.map(p => `${p.pos} ${p.last} +${Math.round(p.ovr) - Math.round(before.get(p.id)!)}`).join(', ')}`)
  if (!bench.length) lines.push('No backups to give reps to.')
  g.fans = clamp(fansOf(g) + 2, 0, 100)
  const score: [number, number] = [ri(10, 35), ri(7, 31)]
  preseasonOf(g).spring = { score, lines }
  g.news.unshift(`Spring game: Blue ${score[0]}, White ${score[1]}.${standouts.length ? ` ${standouts.map(p => `${p.pos} ${p.last}`).join(' and ')} stood out.` : ''}`)
  g.seed = getSeed()
  return ''
}
/** Training camp: everyone grows, focus groups grow more, and close starter battles get settled. */
export function runCamp(g: State, focus: Pos[]) {
  if (!isPreseason(g)) return 'Training camp is before week 1.'
  if (campDone(g)) return 'Camp is already over.'
  if (focus.length > CAMP_FOCUS) return `Pick up to ${CAMP_FOCUS} position groups.`
  setSeed(g.seed)
  const t = g.teams[g.user], lines: string[] = []
  for (const p of t.roster) {
    if (p.inj) continue
    const base = focus.includes(p.pos) ? CAMP_FOCUS_GROWTH : CAMP_GROWTH
    grow(p, base * (p.trait === 'Gym rat' ? 2 : 1) * devBoost(g, p))
  }
  // Position battles: the weakest starter against the best backup, if he's close.
  const d = depth(t)
  for (const pos of POSITIONS) {
    const s = [...d[pos].starters].sort((a, b) => a.ovr - b.ovr)[0], b = d[pos].backups.find(p => !p.inj)
    if (!s || !b || s.ovr - b.ovr > BATTLE_GAP) continue
    const bWins = rnd() < clamp(0.5 - (s.ovr - b.ovr) * 0.08, 0.2, 0.7)
    addGrowth(bWins ? b : s, BATTLE_BONUS)
    if (bWins) { for (const p of d[pos].starters) p.lock = true; s.lock = false; b.lock = true }
    lines.push(bWins ? `${pos} battle: ${b.first} ${b.last} beat out ${s.first} ${s.last} for the job.` : `${pos} battle: ${s.first} ${s.last} held off ${b.first} ${b.last}.`)
  }
  if (!lines.length) lines.push('No close position battles. Every starter kept his job.')
  if (focus.length) lines.unshift(`Extra work for ${focus.join(' and ')}.`)
  preseasonOf(g).camp = { focus: [...focus], lines }
  g.news.unshift(`Training camp is over.${lines.some(l => l.includes('beat out')) ? ' New starters won jobs.' : ''}`)
  g.seed = getSeed()
  return ''
}
export function addWalkOn(g: State, pos: Pos) {
  const t = g.teams[g.user]
  if (t.roster.length >= ROSTER_MAX) return
  setSeed(g.seed)
  const p = makePlayer(g, pos, 1, 1, true)
  t.roster.push(p)
  g.news.unshift(`Walk-on ${pos} ${p.first} ${p.last} joined the team.`)
  g.seed = getSeed()
}
export function swapLineup(g: State, benchId: number, starterId: number) {
  const t = g.teams[g.user]
  const b = t.roster.find(p => p.id === benchId), s0 = t.roster.find(p => p.id === starterId)
  if (!b || !s0 || b.pos !== s0.pos) return
  for (const p of depth(t)[b.pos].starters) p.lock = true
  s0.lock = false; b.lock = true
}
export function autoLineup(g: State) { for (const p of g.teams[g.user].roster) p.lock = false }
export function winProb(a: number, b: number) { return 1 / (1 + Math.exp(-(a - b) / 4)) }
export function releasePlayer(g: State, id: number) {
  const t = g.teams[g.user]
  const i = t.roster.findIndex(p => p.id === id)
  if (i < 0) return
  const [p] = t.roster.splice(i, 1)
  g.focus = g.focus.filter(x => x !== id)
  g.news.unshift(`Released ${p.pos} ${p.first} ${p.last}.`)
}
export function finishLabel(g: State, t: Team) {
  if (t.champ) return 'National champions'
  const last = g.schedule.filter(x => x.played && isPostseason(x.type) && x.type !== 'ccg' && (x.home === t.id || x.away === t.id)).sort((a, b) => b.week - a.week)[0]
  const pre = t.confChamp ? 'Conference champions, ' : ''
  if (last) {
    const won = winnerOf(last) === t.id
    if (last.type === 'final') return `${pre}lost the national title game`.replace(/^l/, 'L')
    if (last.type === 'semi') return `${pre}playoff semifinal`.replace(/^p/, 'P')
    if (last.type === 'quarter') return `${pre}playoff quarterfinal`.replace(/^p/, 'P')
    if (last.type === 'bowl') return `${pre}${won ? 'won' : 'lost'} the ${BOWLS[last.bowl ?? 0].name}`.replace(/^(w|l)/, m => m.toUpperCase())
  }
  if (t.confChamp) return 'Conference champions'
  const rank = confStandings(g, t.conf).indexOf(t) + 1
  return `${rank}${['st', 'nd', 'rd'][rank - 1] ?? 'th'} in ${g.confNames[t.conf]}`
}
// ---------- Live signing day ----------
export interface SigningPick {
  id: number; name: string; pos: Pos; stars: number
  /** Schools he's choosing between, your school first when you're in it. */
  schools: number[]
  winner: number
  /** Your chance, in words, before the reveal. */
  odds: string
  /** You were in the running. */
  mine: boolean
  /** He'd have picked you but you were at the oversign limit. */
  noRoom?: boolean
}
export interface SigningDay { picks: SigningPick[]; shown: number; buzz?: string }
/**
 * Recruits love a winner: your postseason finish adds to every signing-day chance.
 * Only the best result counts (a champion doesn't also get the bowl or conference bonus).
 */
export function postseasonBuzz(g: State): { bonus: number; text: string } | null {
  const me = g.teams[g.user]
  const mine = (type: GameType) => g.schedule.find(x => x.type === type && x.played && (x.home === g.user || x.away === g.user))
  if (me.champ) return { bonus: 0.15, text: 'National champions! Every recruit in the country is paying attention.' }
  if (mine('final')) return { bonus: 0.08, text: 'You played for the national title. Recruits noticed.' }
  if (mine('semi')) return { bonus: 0.06, text: 'A playoff semifinal run has recruits talking.' }
  if (mine('quarter') || me.confChamp) return { bonus: 0.04, text: me.confChamp ? 'Conference champions. That carries weight with recruits.' : 'A playoff appearance helps on signing day.' }
  const bowl = mine('bowl')
  if (bowl && (bowl.home === g.user ? bowl.hs! > bowl.as! : bowl.as! > bowl.hs!)) return { bonus: 0.03, text: `Winning the ${BOWLS[bowl.bowl ?? 0].name} gave you a little momentum.` }
  return null
}
/** Base chance tops out here; your postseason buzz can push it up to SIGNING_MAX. */
const SIGNING_BASE_MAX = 0.45
const SIGNING_MAX = 0.6
/** Signing day finalists besides you: the top 2 on his list when you're in it, otherwise his top 3. */
const finalists = (r: Recruit, withYou: boolean) => r.schools.slice(0, withYou ? 2 : 3)
/** Your chance with an undecided recruit you offered: your interest squared against his other finalists', better after a big postseason. */
function signingChance(r: Recruit, bonus = 0) {
  const you = r.interest ** 2, them = finalists(r, true).reduce((n, s) => n + s.pts ** 2, 0)
  return Math.min(SIGNING_MAX, clamp(you / Math.max(1, you + them), 0.02, SIGNING_BASE_MAX) + bonus)
}
/** Which finalist he picks when it isn't you: weighted by interest squared. */
function finalistPick(r: Recruit, withYou: boolean) {
  const f = finalists(r, withYou)
  let x = rnd() * f.reduce((n, s) => n + s.pts ** 2, 0)
  for (const s of f) { x -= s.pts ** 2; if (x <= 0) return s.id }
  return f[0].id
}
const oddsWord = (c: number) => c >= 0.5 ? 'Strong chance' : c >= 0.35 ? 'Good chance' : c >= 0.2 ? 'Real shot' : c >= 0.08 ? 'Long shot' : 'Hail Mary'
/**
 * Starts signing day: every undecided recruit you offered announces, plus a few top national names.
 * Picks are decided now (seeded), revealed one at a time by the UI, and saved so a reload can't change them.
 * Returns false when there's nothing worth announcing, so the caller can go straight to the offseason.
 */
export function startSigningDay(g: State) {
  if (g.phase !== 'offseason' || g.signing) return !!g.signing
  setSeed(g.seed)
  const undecided = g.recruits.filter(r => r.committed === null)
  const mine = undecided.filter(r => r.offered && !r.out)
  const others = undecided.filter(r => !mine.includes(r) && r.stars >= 4).sort((a, b) => b.stars - a.stars || b.ovr - a.ovr).slice(0, 4)
  if (!mine.length && !others.length && (signRoom(g) <= 0 || !undecided.some(r => r.stars <= LATE_MAX_STARS))) { g.seed = getSeed(); return false }
  let open = signRoom(g)
  const buzz = postseasonBuzz(g)
  const picks: SigningPick[] = []
  // Smaller names first, building to the biggest.
  for (const r of [...mine, ...others].sort((a, b) => a.stars - b.stars || a.ovr - b.ovr)) {
    const isMine = mine.includes(r)
    const chance = isMine ? signingChance(r, buzz?.bonus ?? 0) : 0
    let winner = finalistPick(r, isMine), noRoom = false
    if (isMine && rnd() < chance) { if (open > 0) { winner = g.user; open-- } else noRoom = true }
    r.committed = winner
    picks.push({
      id: r.id, name: `${r.first} ${r.last}`, pos: r.pos, stars: r.stars,
      schools: [...(isMine ? [g.user] : []), ...finalists(r, isMine).map(s => s.id)],
      winner, odds: isMine ? oddsWord(chance) : '', mine: isMine, ...(noRoom ? { noRoom } : {}),
    })
  }
  g.signing = { picks, shown: 0, ...(buzz ? { buzz: buzz.text } : {}) }
  g.seed = getSeed()
  return true
}
export function revealNextSigning(g: State) {
  const s = g.signing
  if (!s || s.shown >= s.picks.length) return
  const pk = s.picks[s.shown++]
  if (pk.mine) g.news.unshift(pk.winner === g.user ? `SIGNING DAY: ${'★'.repeat(pk.stars)} ${pk.pos} ${pk.name} picked you!` : `Signing day: ${pk.pos} ${pk.name} picked ${team(g, pk.winner).school}.`)
}
/** Highest star rating you can pick up in the late signing period, after the reveals. */
export const LATE_MAX_STARS = 2
/** Late signing: undecided 1 and 2-star recruits nobody landed. Sign them straight into open roster spots, need first. */
export function latePool(g: State) {
  if (!g.signing) return []
  const need = rosterNeeds(g).need
  return g.recruits.filter(r => r.committed === null && r.stars <= LATE_MAX_STARS)
    .sort((a, b) => Number(need[b.pos] > 0) - Number(need[a.pos] > 0) || b.stars - a.stars || b.interest - a.interest)
}
export function signLate(g: State, id: number) {
  const r = g.recruits.find(x => x.id === id)
  if (!g.signing || !r || r.committed !== null || r.stars > LATE_MAX_STARS) return 'He is not available.'
  if (signRoom(g) <= 0) return `You're already ${OVERSIGN_MAX} over your open roster spots.`
  r.committed = g.user
  g.news.unshift(`Late signing: ${'★'.repeat(r.stars)} ${r.pos} ${r.first} ${r.last} joined your class.`)
  return `Signed ${r.first} ${r.last}.`
}
export interface ClassPlan {
  open: number; commits: number; live: number; top3: number; weeksLeft: number
  /** Positions short of starters next season, with how many live offers you have there. */
  short: { pos: Pos; need: number; offers: number }[]
  warn: boolean
}
/** How your class is shaping up against next season's roster: open spots, live offers and positions still short. */
export function classPlan(g: State): ClassPlan {
  const n = rosterNeeds(g)
  const live = g.recruits.filter(r => r.offered && r.committed === null && !r.out)
  const short = POSITIONS.filter(p => n.need[p] > 0).map(pos => ({ pos, need: n.need[pos], offers: live.filter(r => r.pos === pos).length }))
  const weeksLeft = g.phase === 'season' && g.week <= REGULAR_WEEKS ? REGULAR_WEEKS - g.week + 1 : 0
  return {
    open: n.open, commits: n.commits, live: live.length, top3: live.filter(r => r.stage === 'top3').length, weeksLeft, short,
    warn: weeksLeft > 0 && weeksLeft <= 4 && short.some(s => s.offers < s.need),
  }
}
export function revealAllSigning(g: State) { while (g.signing && g.signing.shown < g.signing.picks.length) revealNextSigning(g) }
/** Ends signing day and moves on to the offseason recap. */
export function finishSigningDay(g: State) {
  revealAllSigning(g)
  g.signing = null
  advanceOffseason(g)
}

export function advanceOffseason(g: State) {
  if (g.phase !== 'offseason') return
  setSeed(g.seed)
  const me = g.teams[g.user]
  const report: SeasonReport = {
    year: g.year, record: `${me.w}-${me.l}`, finish: finishLabel(g, me), prestigeBefore: me.prestige, prestigeAfter: 0,
    graduated: [], signed: [], walkOns: 0, bigJumps: [],
  }
  g.history.unshift({ year: g.year, record: report.record, finish: report.finish, prestige: Math.round(me.prestige * 10) / 10 })
  ensureProgram(g)
  const ad = g.ad!
  const results = ad.goals.map(x => ({ x, done: goalProgress(g, x).done }))
  const met = results.filter(r => r.done).length
  // prestige drift: toward a target from final national rank (which counts schedule and conference strength),
  // pulled toward the conference's average so power conferences stay strong and small ones stay small
  const finalRank = new Map(rankAt(g, lastPlayedWeek(g)).map(r => [r.team.id, r.rank]))
  const confAvg = g.confNames.map((_, c) => { const m = g.teams.filter(t => t.conf === c); return m.reduce((n, t) => n + t.prestige, 0) / m.length })
  for (const t of g.teams) {
    const fromRank = 9.5 - ((finalRank.get(t.id) ?? 16) - 1) * (8 / (g.teams.length - 1))
    const bowlGame = g.schedule.find(x => x.type === 'bowl' && x.played && (x.home === t.id || x.away === t.id))
    const bowlBonus = bowlGame ? (winnerOf(bowlGame) === t.id ? 0.3 : 0.1) : 0
    const target = fromRank * (1 - CONF_PULL) + confAvg[t.conf] * CONF_PULL + (t.confChamp ? 0.5 : 0) + (t.playoff ? 0.5 : 0) + (t.champ ? 1 : 0)
      + bowlBonus + (t.helmet ? 0.3 : 0)
    t.prestige = clamp(Math.round((t.prestige + (target - t.prestige) * PRESTIGE_DRIFT) * 10) / 10, t.blueBlood ? BLUE_BLOOD_FLOOR : 1, 10)
  }
  me.prestige = clamp(Math.round((me.prestige + met * AD_PRESTIGE) * 10) / 10, me.blueBlood ? BLUE_BLOOD_FLOOR : 1, 10)
  report.prestigeAfter = me.prestige
  // A playoff trip always keeps the AD happy, whatever the goals said.
  const playoffPass = !!me.playoff && met < AD_GOALS_TO_PASS
  ad.strikes = met >= AD_GOALS_TO_PASS || me.playoff ? 0 : ad.strikes + 1
  ad.bonus = met * AD_POINTS
  const fired = ad.strikes >= AD_STRIKES
  report.ad = { met, total: results.length, strikes: ad.strikes, fired, lines: [...results.map(r => `${r.done ? 'Met' : 'Missed'}: ${r.x.text}`), ...(playoffPass ? ['You made the playoff, so the AD is happy anyway.'] : [])] }
  const draft = runDraft(g)
  const myPicks = draft.picks.filter(x => x.team === g.user)
  report.drafted = myPicks.map(x => `#${x.pick} (round ${x.round}) ${x.pos} ${x.name} (${x.ovr})${x.early ? ', left early' : ''}`)
  const income = boosterIncome(g, met, myPicks.length)
  g.boosters = Math.round(((g.boosters ?? 0) + income) * 10) / 10
  report.boosters = income
  // Fans settle toward what the program's prestige earns, and titles fire them up.
  const fansBefore = fansOf(g)
  const baseline = 30 + me.prestige * 5 + (me.blueBlood ? BLUE_BLOOD_FANS : 0)
  g.fans = clamp(Math.round(fansBefore + (baseline - fansBefore) * 0.3 + (me.confChamp ? 5 : 0) + (me.champ ? 10 : 0)), 0, 100)
  resolvePortal(g, report)
  // graduation and progression
  report.redshirts = []; report.plan = []
  for (const t of g.teams) {
    const mineT = t.id === g.user
    const grads = t.roster.filter(p => graduating(g, p))
    if (mineT) report.graduated = grads.map(p => `${p.pos} ${p.first} ${p.last} (${Math.round(p.ovr)})`)
    t.roster = t.roster.filter(p => !graduating(g, p))
    for (const p of t.roster) {
      const before = p.ovr
      const rs = canRedshirt(p)
      // Starters already grew during the season, so the offseason bonus for snaps is smaller than it was.
      const snapBonus = Math.min(2, p.snaps / 360)
      const mult = t.id === g.user ? devBoost(g, p) : 1
      const next = Math.min(p.pot, Math.round(p.ovr + (p.pot - p.ovr) * 0.28 * DEV_MULT[p.dev] * mult + snapBonus + ri(0, 2) + (p.trait === 'Gym rat' ? 1 : 0)))
      // Your offseason plan: more growth, all of it into the skill he works on.
      const plan = mineT && g.focus.includes(p.id) ? g.focusSkill?.[p.id] ?? 0 : undefined
      addGrowth(p, (next - p.ovr) * (plan === undefined ? 1 : DEV_PLAN_MULT), plan)
      if (plan !== undefined) report.plan.push(`${p.pos} ${p.first} ${p.last}: ${SKILLS[p.pos][plan].toLowerCase()}, ${Math.round(p.ovr - before) > 0 ? `+${Math.round(p.ovr - before)} (now ${Math.round(p.ovr)})` : 'already at his potential'}`)
      if (rs) { p.rs = true; if (mineT) report.redshirts.push(`${p.pos} ${p.first} ${p.last} (${YEARS[p.year]}, ${gamesPlayed(p)} game${gamesPlayed(p) === 1 ? '' : 's'})`) }
      else p.year++
      if (p.stats) { const c = (p.career ??= {}); for (const k of Object.keys(p.stats) as (keyof Stats)[]) c[k] = (c[k] ?? 0) + p.stats[k] }
      p.snaps = 0; p.stats = undefined; p.promise = undefined
      if (mineT && p.ovr - before >= 8) report.bigJumps.push(`${p.pos} ${p.first} ${p.last} +${Math.round(p.ovr - before)} (now ${p.ovr})`)
    }
  }
  // signing day
  for (const r of g.recruits) {
    if (r.committed === null) r.committed = r.schools[0].id
    const t = g.teams[r.committed]
    if (t.roster.length >= ROSTER_MAX && t.id !== g.user) continue
    t.roster.push({ id: r.id, first: r.first, last: r.last, pos: r.pos, year: 1, ovr: r.ovr, pot: r.pot, dev: r.dev, stars: r.stars, snaps: 0, skills: [...skillsOf(r)], ...(r.trait ? { trait: r.trait } : {}), ...(r.promise && t.id === g.user ? { promise: r.promise } : {}) })
    if (t.id === g.user) report.signed.push(`${'★'.repeat(r.stars)} ${r.pos} ${r.first} ${r.last}`)
  }
  for (const t of g.teams) {
    for (const p of t.roster) p.inj = 0
    const w = fillRoster(g, t, () => starsForPrestige(t.prestige), t.id === g.user)
    if (t.id === g.user) report.walkOns = w
  }
  // reset season
  for (const t of g.teams) { t.w = t.l = t.cw = t.cl = 0; t.confChamp = t.playoff = t.champ = t.helmet = false; t.bowl = undefined }
  for (const c of g.cupcakes) { const [w, l] = c.allTime ?? [0, 0]; c.allTime = [w + c.w, l + c.l]; c.w = c.l = 0; c.upsets = [] }
  g.year++; g.week = 1; g.phase = 'season'; g.champion = null; g.preseason = null; g.focus = []; g.focusSkill = {}; g.rotation = 'starters'
  g.schedule = makeSchedule(g)
  g.recruits = makeRecruits(g)
  const staffNews = settleStaff(g)
  if (staffNews.length) report.staffLeft = staffNews
  g.staffMarket = makeMarket(g)
  ad.goals = makeGoals(g)
  if (fired) {
    const offers = g.teams.filter(t => t.id !== g.user && t.prestige <= 4.5).sort(() => rnd() - 0.5).slice(0, 3).map(t => t.id)
    g.fired = { offers: offers.length ? offers : [g.teams.filter(t => t.id !== g.user).sort((a, b) => a.prestige - b.prestige)[0].id] }
  }
  g.points = weeklyPoints(g)
  if (!fired && overRoster(g)) report.over = overRoster(g)
  g.report = report
  g.portal = null
  g.news = [`The ${g.year} season begins. Prestige is now ${me.prestige.toFixed(1)}.`, ...g.news].slice(0, 60)
  g.seed = getSeed()
}

// ---------- Coaching staff ----------
export type Role = 'assistant' | 'oc' | 'dc'
export const ROLES: Record<Role, { title: string; short: string; does: string }> = {
  assistant: { title: 'Assistant coach', short: 'Assistant', does: '+6% recruiting and portal interest, +3 morale for every player and kicker growth, per star' },
  oc: { title: 'Offensive coordinator', short: 'OC', does: '+0.8 offense on game day and +8% growth for QB, RB, TE and WR, per star' },
  dc: { title: 'Defensive coordinator', short: 'DC', does: '+0.8 defense on game day and +8% growth for DL, LB and DB, per star' },
}
const ROLE_LIST: Role[] = ['assistant', 'oc', 'dc']
export interface Coach { id: number; first: string; last: string; role: Role; level: number; salary: number }
/** Salary in $M by star level. */
const SALARY = [0, 0.4, 0.8, 1.4, 2.2, 3.2]
const OFFENSE: Pos[] = ['QB', 'RB', 'TE', 'WR']
const coachFor = (pos: Pos): Role => pos === 'K' ? 'assistant' : OFFENSE.includes(pos) ? 'oc' : 'dc'
function makeCoach(g: State, role: Role, level: number): Coach {
  return { id: newId(g), first: pick(FIRST), last: pick(LAST), role, level, salary: SALARY[level] }
}
function makeMarket(g: State): Coach[] {
  return ROLE_LIST.flatMap(role => [0, 1, 2].map(() => makeCoach(g, role, pick([1, 2, 2, 2, 3, 3, 3, 4, 4, 5])))).sort((a, b) => b.level - a.level)
}
export const staffBudget = (g: State) => Math.round((0.6 + g.teams[g.user].prestige * 0.6) * 10) / 10
export const payroll = (g: State) => Math.round((g.staff ?? []).reduce((s, c) => s + c.salary, 0) * 10) / 10
export const staffLevel = (g: State, role: Role) => g.staff?.find(c => c.role === role)?.level ?? 0
const recruitBoost = (g: State) => 1 + staffLevel(g, 'assistant') * 0.06 + pipelineBoost(g)
function devBoost(g: State, p: Player) { return 1 + staffLevel(g, coachFor(p.pos)) * 0.08 + facilityLevel(g, 'weights') * 0.05 }
/** Coordinators on your team, and Big-game starters in title and playoff games. */
export function gameDayBoost(g: State, t: Team, big = false) {
  const b = { off: 0, def: 0 }
  if (t.id === g.user) { b.off += staffLevel(g, 'oc') * 0.8; b.def += staffLevel(g, 'dc') * 0.8 }
  if (big && t.conf >= 0) {
    const d = depth(t)
    for (const pos of POSITIONS) for (const p of d[pos].starters) if (p.trait === 'Big-game') OFFENSE.includes(pos) || pos === 'K' ? (b.off += 1) : (b.def += 1)
  }
  return b
}
/** You can hire in the offseason and before week 1 is played. */
export function canHire(g: State) { return g.phase === 'offseason' || (g.week === 1 && userGamesPlayed(g) === 0) }
export function hireCoach(g: State, id: number) {
  ensureProgram(g)
  if (!canHire(g)) return 'You can only hire in the offseason or before week 1.'
  const c = g.staffMarket!.find(x => x.id === id)
  if (!c) return ''
  const cur = g.staff!.find(x => x.role === c.role)
  const after = payroll(g) - (cur?.salary ?? 0) + c.salary
  if (after > staffBudget(g) + 1e-9) return `That puts you over your $${staffBudget(g).toFixed(1)}M staff budget.`
  g.staff = [...g.staff!.filter(x => x.role !== c.role), c].sort((a, b) => ROLE_LIST.indexOf(a.role) - ROLE_LIST.indexOf(b.role))
  g.staffMarket = g.staffMarket!.filter(x => x.id !== id)
  const leaving = cur && g.poach?.find(x => x.coachId === cur.id)
  if (leaving) { g.poach = g.poach!.filter(x => x !== leaving); g.news.unshift(`${cur!.first} ${cur!.last} left to become head coach at ${team(g, leaving.school).school}.`) }
  else if (cur) g.staffMarket.push(cur)
  g.news.unshift(`Hired ${c.first} ${c.last} as ${ROLES[c.role].title.toLowerCase()}.`)
  return `Hired ${c.first} ${c.last}.`
}

// ---------- Coordinators hired away ----------
export interface PoachOffer { coachId: number; school: number; /** What it takes to keep him, in $M. */ salary: number }
/** Base chance a coordinator gets a head coaching offer, plus this per star. Winning adds more. */
const POACH_BASE = 0.03
const POACH_PER_STAR = 0.04
const POACH_MAX = 0.7
/** Matching an offer: his salary times this, plus a little. */
const POACH_RAISE = 1.4
/** Chance a coordinator gets offered a head job after this season. */
export function poachChance(g: State, c: Coach) {
  const me = g.teams[g.user]
  const rank = rankAt(g, lastPlayedWeek(g)).find(r => r.team.id === g.user)!.rank
  const success = (me.champ ? 0.2 : 0) + (me.playoff ? 0.12 : 0) + (me.confChamp ? 0.08 : 0) + (rank <= 10 ? 0.06 : 0) + (me.w >= 9 ? 0.04 : 0)
  return clamp(POACH_BASE + c.level * POACH_PER_STAR + success, 0, POACH_MAX)
}
/** After the season: other schools may offer your OC and DC their head coaching jobs. */
function coachingCarousel(g: State) {
  setSeed(g.seed)
  const offers: PoachOffer[] = []
  for (const c of g.staff ?? []) {
    if (c.role === 'assistant' || rnd() >= poachChance(g, c)) continue
    const school = pick(g.teams.filter(t => t.id !== g.user)).id
    offers.push({ coachId: c.id, school, salary: Math.round((c.salary * POACH_RAISE + 0.2) * 10) / 10 })
    log(g, 'staff', `${team(g, school).school} wants your ${ROLES[c.role].short}, ${c.first} ${c.last}, as their head coach. Match the offer or let him go on the Program tab.`)
  }
  g.poach = offers
  g.seed = getSeed()
}
/** Keep a coordinator by matching his offer. */
export function keepCoach(g: State, coachId: number) {
  const o = g.poach?.find(x => x.coachId === coachId)
  const c = g.staff?.find(x => x.id === coachId)
  if (!o || !c) return ''
  if (payroll(g) - c.salary + o.salary > staffBudget(g) + 1e-9) return `Keeping him at $${o.salary.toFixed(1)}M puts you over your $${staffBudget(g).toFixed(1)}M staff budget.`
  c.salary = o.salary
  g.poach = g.poach!.filter(x => x !== o)
  g.news.unshift(`${c.first} ${c.last} turned down ${team(g, o.school).school} and is staying as your ${ROLES[c.role].short}.`)
  return `${c.first} ${c.last} is staying.`
}
/** Let a coordinator take the head job. His spot is open until you hire someone. */
export function releaseCoach(g: State, coachId: number) {
  const o = g.poach?.find(x => x.coachId === coachId)
  const c = g.staff?.find(x => x.id === coachId)
  if (!o || !c) return ''
  g.staff = g.staff!.filter(x => x !== c)
  g.poach = g.poach!.filter(x => x !== o)
  g.news.unshift(`${c.first} ${c.last} left to become head coach at ${team(g, o.school).school}.`)
  return `${c.first} ${c.last} is off to ${team(g, o.school).school}. Hire a new ${ROLES[c.role].short}.`
}
/** Signing day: undecided offers are accepted, and empty spots get an interim coach. */
function settleStaff(g: State): string[] {
  const out: string[] = []
  for (const o of [...(g.poach ?? [])]) {
    const c = g.staff?.find(x => x.id === o.coachId)
    if (c) out.push(`${ROLES[c.role].short} ${c.first} ${c.last} left to become head coach at ${team(g, o.school).school}.`)
    releaseCoach(g, o.coachId)
  }
  g.poach = []
  for (const role of ROLE_LIST) {
    if (g.staff?.some(c => c.role === role)) continue
    const c = makeCoach(g, role, 1)
    g.staff = [...(g.staff ?? []), c].sort((a, b) => ROLE_LIST.indexOf(a.role) - ROLE_LIST.indexOf(b.role))
    out.push(`Promoted ${c.first} ${c.last} to interim ${ROLES[role].short}. Hire someone better on the Program tab.`)
  }
  return out
}

// ---------- Golden Helmet Trophy ----------
export const HELMET = 'Golden Helmet'
export interface Award { year: number; id: number; name: string; pos: Pos; team: number; line: string; finalists: { name: string; pos: Pos; team: number; line: string }[] }
/** A one-line stat summary that fits the position. */
export function statLine(p: Player) {
  const s = p.stats
  if (!s) return 'No stats yet'
  const n = (x: number) => x.toLocaleString()
  if (p.pos === 'QB') return `${n(s.passYds)} pass yds, ${s.passTd} TD, ${s.int} INT${s.rushYds >= 200 ? `, ${n(s.rushYds)} rush yds` : ''}${s.rushTd ? `, ${s.rushTd} rush TD` : ''}`
  if (p.pos === 'RB') return `${n(s.rushYds)} rush yds, ${s.rushTd} TD${s.recYds ? `, ${n(s.recYds)} rec yds` : ''}`
  if (p.pos === 'WR' || p.pos === 'TE') return `${n(s.recYds)} rec yds, ${s.recTd} TD`
  if (p.pos === 'K') return `${s.fg} field goals`
  if (p.pos === 'DB') return `${s.tkw} takeaways`
  return `${s.sacks} sacks, ${s.tkw} takeaways`
}
/** The award race: production, weighted by how good the team is. */
export function helmetRace(g: State) {
  const ranks = new Map(rankAt(g, lastPlayedWeek(g)).map(r => [r.team.id, r.rank]))
  const out: { p: Player; team: Team; score: number }[] = []
  for (const t of g.teams) {
    const pct = (t.w + 1) / (t.w + t.l + 2)
    const rank = ranks.get(t.id) ?? 32
    for (const p of t.roster) {
      const s = p.stats
      if (!s || !s.g) continue
      const prod = s.passYds / 19 + s.passTd * 4.5 - s.int * 3 + s.rushYds / 9.5 + s.rushTd * 6 + s.recYds / 7 + s.recTd * 7 + s.sacks * 5 + s.tkw * 6
      if (prod <= 0) continue
      out.push({ p, team: t, score: prod * (0.6 + pct * 0.8) + (rank <= 10 ? 15 : 0) })
    }
  }
  return out.sort((a, b) => b.score - a.score)
}
/** Handed out after conference title week, before bowls and the playoff. */
function awardHelmet(g: State) {
  const top = helmetRace(g).slice(0, 4)
  if (!top.length) return
  const [w] = top
  const entry = (x: typeof w) => ({ name: `${x.p.first} ${x.p.last}`, pos: x.p.pos, team: x.team.id, line: statLine(x.p) })
  g.awards = [{ year: g.year, id: w.p.id, ...entry(w), finalists: top.slice(1).map(entry) }, ...(g.awards ?? [])]
  w.p.awards = [...(w.p.awards ?? []), `${HELMET} ${g.year}`]
  w.team.helmet = true
  log(g, 'award', `${HELMET} Trophy: ${w.p.pos} ${w.p.first} ${w.p.last} of ${w.team.school} (${statLine(w.p)}).`)
  if (w.team.id === g.user) { g.fans = clamp(fansOf(g) + 8, 0, 100); log(g, 'award', 'Your player won it! The fans are going nuts.') }
}

// ---------- Facilities ----------
export type Facility = 'weights' | 'lounge' | 'stadium' | 'medical'
export const FACILITIES: Record<Facility, { name: string; does: string }> = {
  weights: { name: 'Weight room', does: '+5% player growth per level' },
  lounge: { name: 'Recruiting lounge', does: '+10% interest from visits and +2 game-day visit bonus per level' },
  stadium: { name: 'Stadium', does: 'Bigger home-field edge each level' },
  medical: { name: 'Medical center', does: '12% fewer injuries per level, and every 2 levels heal a week faster' },
}
export const FACILITY_LIST = Object.keys(FACILITIES) as Facility[]
export const FACILITY_MAX = 5
export const STARTING_BOOSTERS = 1
const STADIUM_EDGE = 0.008
/** Booster money ($M) for the next level. */
export const facilityCost = (level: number) => level + 1
export const facilityLevel = (g: State, f: Facility) => g.facilities?.[f] ?? 0
export function upgradeFacility(g: State, f: Facility) {
  const lvl = facilityLevel(g, f)
  if (lvl >= FACILITY_MAX) return 'Already maxed out.'
  const cost = facilityCost(lvl)
  if ((g.boosters ?? 0) < cost) return `You need $${cost}M from boosters.`
  g.boosters = Math.round(((g.boosters ?? 0) - cost) * 10) / 10
  g.facilities = { ...(g.facilities ?? {}), [f]: lvl + 1 }
  g.news.unshift(`${FACILITIES[f].name} upgraded to level ${lvl + 1}.`)
  return `${FACILITIES[f].name} is now level ${lvl + 1}.`
}
/** Interest swing from a game-day visit. */
export function visitSwing(g: State, win: boolean, ranked: boolean) {
  return win ? (ranked ? 18 : 10) + facilityLevel(g, 'lounge') * 2 : -8
}
/** Booster money from the season just finished, in $M. */
function boosterIncome(g: State, goalsMet: number, picks: number) {
  const me = g.teams[g.user]
  const x = 0.5 + me.w * 0.12 + goalsMet * 0.4 + (me.confChamp ? 0.5 : 0) + (me.playoff ? 0.5 : 0) + (me.champ ? 1 : 0) + picks * 0.3 + fansOf(g) / 100 * 0.8
    + (me.bowl !== undefined ? 0.4 : 0) + (me.helmet ? 0.5 : 0)
  return Math.round(x * (me.blueBlood ? BLUE_BLOOD_BOOSTERS : 1) * 10) / 10
}

// ---------- Pro draft ----------
export interface DraftPick { pick: number; round: number; name: string; pos: Pos; ovr: number; team: number; early: boolean }
export interface DraftClass { year: number; picks: DraftPick[] }
export const DRAFT_ROUNDS = 3
export const DRAFT_PER_ROUND = 8
const DRAFT_PICKS = DRAFT_ROUNDS * DRAFT_PER_ROUND
/** Juniors this good may leave early. */
export const EARLY_OVR = 76
export const EARLY_CHANCE = 0.6
const draftScore = (p: Player) => p.ovr + (p.pot - p.ovr) * 0.15 + (p.awards?.some(a => a.startsWith(HELMET)) ? 3 : 0)
function draftPool(g: State, declares: (p: Player) => boolean) {
  const inPortal = new Set(portalEntries(g).map(e => e.p.id))
  return g.teams.flatMap(t => t.roster
    .filter(p => p.year >= 4 || (p.year === 3 && p.ovr >= EARLY_OVR && !inPortal.has(p.id) && declares(p)))
    .map(p => ({ p, t })))
    .sort((a, b) => draftScore(b.p) - draftScore(a.p)).slice(0, DRAFT_PICKS)
}
/** Your players projected to be drafted if it were held today, counting every eligible junior as declaring. */
export function draftWatch(g: State) {
  const pool = draftPool(g, () => true)
  return pool.map((x, i) => ({ p: x.p, pick: i + 1, round: Math.floor(i / DRAFT_PER_ROUND) + 1 }))
    .filter(x => pool[x.pick - 1].t.id === g.user)
}
function runDraft(g: State): DraftClass {
  const pool = draftPool(g, () => rnd() < EARLY_CHANCE)
  const picks: DraftPick[] = pool.map(({ p, t }, i) => ({
    pick: i + 1, round: Math.floor(i / DRAFT_PER_ROUND) + 1, name: `${p.first} ${p.last}`, pos: p.pos,
    ovr: Math.round(p.ovr), team: t.id, early: p.year === 3,
  }))
  const gone = new Set(pool.map(x => x.p.id))
  for (const t of g.teams) t.roster = t.roster.filter(x => !gone.has(x.id))
  g.focus = g.focus.filter(x => !gone.has(x))
  const mine = picks.filter(x => x.team === g.user)
  if (mine.length) g.news.unshift(`Pro draft: ${mine.length} of your players were drafted.`)
  const cls = { year: g.year, picks }
  g.drafts = [cls, ...(g.drafts ?? [])].slice(0, 6)
  return cls
}
/** Your picks in the last 3 drafts. */
export function pipelinePicks(g: State) {
  return (g.drafts ?? []).slice(0, 3).reduce((n, d) => n + d.picks.filter(x => x.team === g.user).length, 0)
}
/** Each recent pick adds 3% recruiting interest, up to 30%. */
export const pipelineBoost = (g: State) => Math.min(0.3, pipelinePicks(g) * 0.03)

// ---------- Athletic director ----------
export type GoalKind = 'wins' | 'conf' | 'confWins' | 'rank' | 'recruits'
export interface Goal { kind: GoalKind; target: number; text: string; /** Recruiting goals: lowest star rating that counts (default 3). */ stars?: number }
export interface AD { goals: Goal[]; strikes: number; bonus: number }
/** How far prestige moves toward its target each offseason. */
const PRESTIGE_DRIFT = 0.22
/** Share of the prestige target that comes from the conference average. */
const CONF_PULL = 0.3
export const AD_STRIKES = 3
export const AD_GOALS_TO_PASS = 2
export const AD_PRESTIGE = 0.15
export const AD_POINTS = 10
function makeGoals(g: State): Goal[] {
  const me = g.teams[g.user], conf = g.confNames[me.conf]
  // Blue bloods are judged as if they were a notch bigger than they are.
  const pr = Math.min(10, me.prestige + (me.blueBlood ? BLUE_BLOOD_EXPECT : 0))
  const wins = clamp(Math.round(1 + pr * 0.8), pr < 2.5 ? 2 : 3, me.blueBlood ? 9 : 8)
  const recruits = clamp(Math.round(pr / 2.5), 1, 4)
  const goals: Goal[] = [{ kind: 'wins', target: wins, text: `Win ${wins} regular-season games` }]
  const rankTarget = pr >= 9 ? 8 : pr >= 7.5 ? 12 : pr >= 6 ? 15 : pr >= 5 ? 20 : 0
  if (rankTarget) goals.push({ kind: 'rank', target: rankTarget, text: `Finish in the top ${rankTarget}` })
  else { const cw = pr >= 3.5 ? 4 : pr >= 2 ? 3 : 2; goals.push({ kind: 'confWins', target: cw, text: `Win ${cw} ${conf} games` }) }
  // The conference goal matches where your program ranks in its own conference, so a good team in a loaded
  // conference isn't asked to beat everyone.
  const expected = 1 + g.teams.filter(t => t.conf === me.conf && t.id !== me.id && t.prestige > pr).length
  // One place of slack: conferences are close, and a bad bounce shouldn't count as a failed season.
  const place = Math.max(2, expected + 1)
  if (pr >= 9.8 && expected === 1) goals.push({ kind: 'conf', target: 1, text: `Win the ${conf}` })
  else if (pr >= 7 && place === 2) goals.push({ kind: 'conf', target: 2, text: `Reach the ${conf} title game` })
  else if (pr >= 7) goals.push({ kind: 'conf', target: place, text: `Finish in the top ${place} of the ${conf}` })
  else {
    // The weakest programs rarely land 3-stars, so 2-stars count for them.
    const stars = pr < 2.5 ? 2 : 3
    const n = pr < 2.5 ? 2 : recruits
    goals.push({ kind: 'recruits', target: n, stars, text: `Sign ${n} recruit${n > 1 ? 's' : ''} rated ${stars}★ or better` })
  }
  return goals
}
/** Where a goal stands right now. `done` is final once the season is over. */
export function goalProgress(g: State, x: Goal): { done: boolean; now: string } {
  const me = g.teams[g.user]
  if (x.kind === 'wins') return { done: me.w >= x.target, now: `${me.w} of ${x.target} wins` }
  if (x.kind === 'confWins') return { done: me.cw >= x.target, now: `${me.cw} of ${x.target} conference wins` }
  if (x.kind === 'recruits') {
    const n = g.recruits.filter(r => r.committed === g.user && r.stars >= (x.stars ?? 3)).length
    return { done: n >= x.target, now: `${n} of ${x.target} signed` }
  }
  if (x.kind === 'rank') {
    const r = rankAt(g, lastPlayedWeek(g)).find(r => r.team.id === g.user)!.rank
    return { done: r <= x.target, now: `Ranked #${r}` }
  }
  const place = me.confChamp ? 1 : confStandings(g, me.conf).indexOf(me) + 1
  const placeText = `${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'} in the conference standings`
  if (x.target === 1) {
    const titleGame = g.schedule.find(s => s.type === 'ccg' && s.played && (s.home === g.user || s.away === g.user))
    return { done: !!me.confChamp, now: me.confChamp ? 'Conference champions' : titleGame ? 'Lost the title game' : g.phase === 'offseason' ? 'Missed the title game' : placeText }
  }
  return { done: place <= x.target, now: me.confChamp ? 'Conference champions' : placeText }
}
export const weeklyPoints = (g: State) => POINTS_PER_WEEK + (g.ad?.bonus ?? 0)
/** Gives older saves a staff, a hiring market and AD goals. */
export function ensureProgram(g: State) {
  if (g.boosters === undefined) { g.boosters = STARTING_BOOSTERS; g.facilities = g.facilities ?? {} }
  ensureSkills(g)
  if (g.staff && g.staffMarket && g.ad) return
  const seeded = getSeed()
  setSeed(g.seed)
  if (!g.staff) g.staff = ROLE_LIST.map(r => makeCoach(g, r, 1))
  if (!g.staffMarket) g.staffMarket = makeMarket(g)
  if (!g.ad) g.ad = { goals: makeGoals(g), strikes: 0, bonus: 0 }
  g.seed = getSeed()
  setSeed(seeded)
}
/** After a firing: take over at one of the schools that offered. */
export function takeJob(g: State, id: number) {
  if (!g.fired?.offers.includes(id)) return
  const old = g.teams[g.user]
  g.user = id
  while (old.roster.length > ROSTER_MAX) cutWorst(old)
  g.fired = null; g.focus = []; g.rotation = 'starters'; g.portal = null
  setSeed(g.seed)
  g.staff = ROLE_LIST.map(r => makeCoach(g, r, 1))
  g.staffMarket = makeMarket(g)
  g.ad = { goals: makeGoals(g), strikes: 0, bonus: 0 }
  ensureRecords(g)
  for (const r of g.recruits) {
    r.offered = false; r.visited = false; r.scouted = false; r.traitsScouted = false; r.out = false; r.visitWeek = undefined
    if (r.committed === old.id) r.committed = null
    // Your new school can't be one of the schools you're racing.
    if (r.schools.some(s => s.id === id)) r.schools = makeSchoolList(g, r.stars, r.line)
  }
  g.points = weeklyPoints(g)
  g.seed = getSeed()
  g.news.unshift(`Fired by ${old.school}. You are the new head coach at ${g.teams[id].school}.`)
}

/** Letter grades and the lowest rating for each, best first. */
const GRADES: [string, number][] = [['A+', 90], ['A', 85], ['A-', 80], ['B+', 76], ['B', 72], ['B-', 68], ['C+', 64], ['C', 60], ['C-', 55], ['D', 50], ['F', 0]]
export const grade = (n: number) => GRADES.find(([, lo]) => n >= lo)![0]
/** The rating range a grade covers, e.g. "76-79", without giving away the exact number. */
export function gradeRange(n: number) {
  const i = GRADES.findIndex(([, lo]) => n >= lo), lo = GRADES[i][1]
  return i === 0 ? `${lo}+` : lo === 0 ? `under ${GRADES[i - 1][1]}` : `${lo}-${GRADES[i - 1][1] - 1}`
}
export const YEARS = ['', 'FR', 'SO', 'JR', 'SR']

// ---------- League editing ----------
export const TEAM_COLORS = ['#b91c1c', '#dc2626', '#ea580c', '#d97706', '#ca8a04', '#4d7c0f', '#15803d', '#0f766e', '#0e7490', '#0369a1', '#1d4ed8', '#1e3a8a', '#6d28d9', '#7c3aed', '#9333ea', '#9f1239', '#be123c', '#92400e', '#525252', '#0f172a']
export interface TeamPatch { school: string; mascot: string; abbr: string; color: string }
export function cleanPatch(p: TeamPatch): TeamPatch | string {
  const school = p.school.trim().slice(0, 28), mascot = p.mascot.trim().slice(0, 20)
  const abbr = p.abbr.trim().toUpperCase().replace(/[^A-Z0-9&]/g, '').slice(0, 4)
  if (!school) return 'School name is required.'
  if (!mascot) return 'Mascot is required.'
  if (abbr.length < 2) return 'Abbreviation needs 2 to 4 letters.'
  if (!/^#[0-9a-f]{6}$/i.test(p.color)) return 'Pick a color.'
  return { school, mascot, abbr, color: p.color }
}
export function editTeam(g: State, id: number, patch: TeamPatch) {
  const clean = cleanPatch(patch)
  if (typeof clean === 'string') return clean
  const t = team(g, id)
  const old = t.school
  Object.assign(t, clean)
  if (old !== clean.school) g.news.unshift(`${old} is now ${clean.school}.`)
  return ''
}
export function renameConf(g: State, i: number, name: string) {
  const n = name.trim().slice(0, 28)
  if (n) g.confNames[i] = n
}
// Conference moves only before week 1 is played, so schedules and standings stay honest.
export function canRealign(g: State) { return g.phase === 'season' && g.week === 1 && !g.schedule.some(x => x.played) }
export function swapConference(g: State, a: number, b: number) {
  if (!canRealign(g)) return 'Conference moves open at the start of a season, before week 1.'
  const ta = g.teams[a], tb = g.teams[b]
  if (ta.conf === tb.conf) return 'Those schools are already in the same conference.'
  ;[ta.conf, tb.conf] = [tb.conf, ta.conf]
  setSeed(g.seed)
  fixRivalries(g)
  g.schedule = makeSchedule(g)
  g.seed = getSeed()
  g.news.unshift(`Realignment: ${ta.school} moves to the ${g.confNames[ta.conf]}, ${tb.school} moves to the ${g.confNames[tb.conf]}.`)
  return ''
}

export function setSetting<K extends keyof Settings>(g: State, k: K, v: Settings[K]) {
  g.settings = { ...settingsOf(g), [k]: v }
}
export function parseSave(text: string): State | string {
  try {
    const x = JSON.parse(text)
    if (!x || !Array.isArray(x.teams) || !Array.isArray(x.schedule) || typeof x.user !== 'number') return 'That does not look like a Pixel Football save.'
    return x as State
  } catch { return 'Could not read that save. Paste the whole thing.' }
}
