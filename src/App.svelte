<script lang="ts">
  import * as G from './lib/game'
  import { slide } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import { SAVE_KEY } from './lib/reset'
  import Gamecast from './Gamecast.svelte'
  import Face from './Face.svelte'
  import type { State, Recruit, Pos, Player, Game, PortalEntry, Lean } from './lib/game'

  const KEY = SAVE_KEY
  /** Reads the saved career. A damaged save throws, so the recovery screen in Root.svelte shows instead of a blank page. */
  function load(): State | null {
    let raw: string | null = null
    try { raw = localStorage.getItem(KEY) } catch { return null }
    if (!raw) return null
    let s: any
    try { s = JSON.parse(raw) } catch { throw new Error('Your saved career is damaged and can\'t be read.') }
    if (!s || !Array.isArray(s.teams) || !Array.isArray(s.schedule) || typeof s.user !== 'number' || !s.teams[s.user])
      throw new Error('Your saved career is missing data and can\'t be loaded.')
    return s as State
  }
  let g = $state<State | null>(load())
  type Tab = 'week' | 'team' | 'recruits' | 'portal' | 'program' | 'schedule' | 'postseason' | 'league' | 'history' | 'settings'
  let tab = $state<Tab>('week')
  const TABS: { k: Tab; label: string; icon: string }[] = [
    { k: 'week', label: 'My Week', icon: '🗓' }, { k: 'team', label: 'My Team', icon: '🏈' }, { k: 'recruits', label: 'Recruits', icon: '🎯' }, { k: 'portal', label: 'Portal', icon: '🔁' },
    { k: 'program', label: 'Program', icon: '🏛' }, { k: 'schedule', label: 'Schedule', icon: '📅' }, { k: 'league', label: 'League', icon: '🏆' },
    { k: 'postseason', label: 'Postseason', icon: '🏟' }, { k: 'history', label: 'History', icon: '📜' }, { k: 'settings', label: 'Settings', icon: '⚙' },
  ]
  let menuOpen = $state(false)
  function go(k: Tab) { tab = k; menuOpen = false; window.scrollTo({ top: 0 }) }
  $effect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') menuOpen = false }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  let toast = $state('')
  let posFilter = $state<'ALL' | Pos>('ALL')
  let starFilter = $state(0)
  /** none: OVR not scouted yet. ovr / traits: that part is scouted. */
  let scoutFilter = $state<'any' | 'none' | 'ovr' | 'traits'>('any')
  type RView = 'board' | 'open' | 'all'
  type RSort = 'stars' | 'ovr' | 'race' | 'need'
  let rView = $state<RView>('open')
  let rSort = $state<RSort>('stars')
  let selId = $state<number | null>(null)
  let swapFrom = $state<number | null>(null)
  let playerSel = $state<number | null>(null)
  let releaseId = $state<number | null>(null)
  let walkPos = $state<Pos>('QB')
  let confirmReset = $state(false)

  // theme
  const THEME_KEY = 'pixel-football-theme'
  let theme = $state<'system' | 'light' | 'dark'>((() => { try { return (localStorage.getItem(THEME_KEY) as any) || 'system' } catch { return 'system' } })())
  $effect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme; else root.dataset.theme = theme
    try { localStorage.setItem(THEME_KEY, theme) } catch {}
  })

  // install as an app (PWA)
  type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
  let installEvt = $state<InstallPrompt | null>(null)
  const standalone = typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true)
  let installed = $state(standalone)
  const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
  $effect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); installEvt = e as InstallPrompt }
    const onInstalled = () => { installed = true; installEvt = null }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  })
  async function install() {
    if (!installEvt) return
    await installEvt.prompt()
    const { outcome } = await installEvt.userChoice
    installEvt = null
    if (outcome === 'accepted') flash('Installed. Find Pixel Football on your home screen.')
  }

  // team editor
  let editId = $state<number | null>(null)
  let draft = $state({ school: '', mascot: '', abbr: '', color: '#000000' })
  let editErr = $state('')
  let swapWith = $state<number>(-1)
  function openEdit(id: number) {
    const t = G.team(g!, id)
    draft = { school: t.school, mascot: t.mascot, abbr: t.abbr, color: t.color }
    editErr = ''; swapWith = -1; editId = id
  }
  function saveEdit() {
    const err = G.editTeam(g!, editId!, { ...draft })
    if (err) { editErr = err; return }
    editId = null; flash('Team saved.')
  }
  function doRealign() {
    if (swapWith < 0) return
    const err = G.swapConference(g!, editId!, swapWith)
    if (err) editErr = err; else { swapWith = -1; flash('Conferences updated. Schedule rebuilt.') }
  }

  // saves
  let pasteText = $state('')
  async function copySave() {
    try { await navigator.clipboard.writeText(JSON.stringify($state.snapshot(g))); flash('Save copied. Paste it somewhere safe.') }
    catch { flash('Copy was blocked by the browser.') }
  }
  function loadSave() {
    const r = G.parseSave(pasteText)
    if (typeof r === 'string') { flash(r); return }
    g = r; pasteText = ''; tab = 'week'; flash('Save loaded.')
  }

  $effect(() => {
    if (!g) return
    const snap = $state.snapshot(g)
    try { localStorage.setItem(KEY, JSON.stringify(snap)) } catch {}
  })

  function flash(m: string) { if (!m) return; toast = m; setTimeout(() => { if (toast === m) toast = '' }, 2200) }
  function start(i: number) { g = G.newGame(i); tab = 'week' }
  function reset() {
    if (!confirmReset) { confirmReset = true; setTimeout(() => (confirmReset = false), 3000); return }
    try { localStorage.removeItem(KEY) } catch {}
    confirmReset = false; g = null
  }

  const me = $derived(g ? g.teams[g.user] : null)
  const next = $derived(g ? G.userNextGame(g) : undefined)
  const opp = $derived(g && next ? G.team(g, next.home === g.user ? next.away : next.home) : null)
  const needs = $derived(g ? G.rosterNeeds(g) : null)
  /** Commits and transfers you can still add, oversigning included. */
  const room = $derived(g ? G.signRoom(g) : 0)
  /** Players over the roster limit. Week 1 can't be played until they're cut. */
  const over = $derived(g ? G.overRoster(g) : 0)
  /** Open spots, or how far you've oversigned. */
  const spotsStat = (open: number) => open < 0 ? { n: `+${-open}`, label: 'Oversigned' } : { n: `${open}`, label: 'Open spots' }
  const preseason = $derived(!!g && G.isPreseason(g))
  const springDone = $derived(!!g && G.springDone(g))
  const campDone = $derived(!!g && G.campDone(g))
  const pre = $derived(g?.preseason?.year === g?.year ? g?.preseason : null)
  let campFocus = $state<Pos[]>([])
  function toggleCamp(pos: Pos) {
    campFocus = campFocus.includes(pos) ? campFocus.filter(x => x !== pos) : campFocus.length < G.CAMP_FOCUS ? [...campFocus, pos] : campFocus
  }
  function spring() { if (g) flash(G.playSpringGame(g) || 'Spring game is in the books.') }
  function camp() { if (g) { flash(G.runCamp(g, campFocus) || 'Training camp is over.'); campFocus = [] } }
  /** In the offseason, training slots are the offseason development plan. */
  const offPlan = $derived(g?.phase === 'offseason')
  function autoCut() { if (g) { const c = G.autoCutRoster(g); flash(c.length ? `Cut ${c.length}: ${c.join(', ')}.` : 'Your roster is already set.') } }
  const ranks = $derived(g ? G.rankings(g) : [])
  const rankOf = $derived(new Map(ranks.map(r => [r.team.id, r.rank])))
  const confRanks = $derived(g ? G.confRankings(g) : [])
  const pollWeek = $derived(g ? G.lastPlayedWeek(g) : 0)
  const pollTitle = $derived(!g ? '' : pollWeek === 0 ? 'Preseason poll' : g.phase === 'offseason' ? 'Final poll' : `Poll after week ${pollWeek}`)
  let showAllRanks = $state(false)
  /** "#7 " for ranked teams, "" for unranked teams and cupcakes. */
  const rk = (id: number) => { const n = rankOf.get(id); return n && n <= G.TOP_N ? `#${n} ` : '' }
  const d = $derived(me ? G.depth(me) : null)
  const myR = $derived(me && g ? G.teamRatings(me, next ? G.previewBlend(g.rotation) : 0) : null)
  const oppR = $derived(opp ? G.teamRatings(opp, 0) : null)
  const bigGame = $derived(!!next && G.isPostseason(next.type))
  const boostOf = (t: G.Team) => { const b = G.gameDayBoost(g!, t, bigGame); return (b.off + b.def) / 2 }
  const myOvr = $derived(me && myR ? myR.ovr + boostOf(me) : 0)
  const oppOvr = $derived(opp && oppR ? oppR.ovr + boostOf(opp) : 0)
  const plan = $derived(g?.plan ?? G.DEFAULT_PLAN)
  const scout = $derived(opp ? G.scouting(opp) : null)
  // The game plan is left out on purpose, so picking one is a read on the opponent, not a number to max.
  const site = $derived<'home' | 'away' | 'neutral'>(!next || !g ? 'neutral' : G.isNeutral(next) ? 'neutral' : next.home === g.user ? 'home' : 'away')
  const spot = $derived(g && g.phase === 'season' ? G.spotlightGame(g) : undefined)
  const sameGame = (a?: Game, b?: Game) => !!a && !!b && a.week === b.week && a.home === b.home && a.away === b.away
  const mySpot = $derived(sameGame(spot, next))
  const weather = $derived(g && next ? G.weatherOf(g, next) : null)
  const fans = $derived(g ? G.fansOf(g) : 50)
  const homeRating = $derived(next && g && site !== 'neutral' ? G.homeEdgeRating(g, next.home, mySpot) : 0)
  // Rivalry games: the weaker side gets the underdog boost, so the odds bar tightens.
  const rivalEdge = $derived(next && next.rivalry !== undefined ? (myOvr < oppOvr ? G.RIVAL_UNDERDOG : -G.RIVAL_UNDERDOG) : 0)
  const prob = $derived(myR && oppR ? G.winProb(myOvr + rivalEdge + (site === 'home' ? homeRating : site === 'away' ? -homeRating : 0), oppOvr) : 0.5)
  const SITE_LABEL = { home: 'Home', away: 'Away', neutral: 'Neutral site' }
  const siteOf = (gm: Game): 'home' | 'away' | 'neutral' => G.isNeutral(gm) ? 'neutral' : gm.home === g!.user ? 'home' : 'away'
  const siteCount = $derived.by(() => {
    const c = { home: 0, away: 0, neutral: 0 }
    if (g) for (const x of g.schedule) if (x.home === g.user || x.away === g.user) c[siteOf(x)]++
    return c
  })
  function setPlan(k: 'off' | 'def', v: Lean) { if (g) g.plan = { ...(g.plan ?? G.DEFAULT_PLAN), [k]: v } }
  const offText = (x: number) => `${Math.round(x * 100)}% run · ${Math.round((1 - x) * 100)}% pass`
  const defText = (x: number) => x >= 0.7 ? 'Selling out to stop the run' : x >= 0.58 ? 'Leaning against the run'
    : x <= 0.3 ? 'Selling out to stop the pass' : x <= 0.42 ? 'Leaning against the pass' : 'Balanced'
  let showDrives = $state(false)
  let viewGame = $state<Game | null>(null)
  function lineScore(gm: Game) {
    const qs = Math.max(4, ...(gm.log ?? []).map(d => d.q))
    const rows: number[][] = [Array(qs).fill(0), Array(qs).fill(0)]
    for (const d of gm.log ?? []) rows[d.side][d.q - 1] += d.pts
    return { qs, rows }
  }
  /** Team stats for the box score, read from the drive log. Index 0 is the home team. */
  function teamStats(gm: Game) {
    const z = () => ({ td: 0, fg: 0, drives: 0, scoring: 0, sacks: 0, turnovers: 0, missed: 0 })
    const st = [z(), z()]
    for (const d of gm.log ?? []) {
      if (d.q > 4) { if (d.pts === 7) st[d.side].td++; else if (d.pts === 3) st[d.side].fg++; continue }
      const me = st[d.side], them = st[1 - d.side]
      me.drives++
      if (d.pts > 0) me.scoring++
      if (d.pts === 7) me.td++
      if (d.pts === 3) me.fg++
      if (d.text.includes('missed a')) me.missed++
      if (/intercepted|fumbled/.test(d.text)) me.turnovers++
      if (d.text.startsWith('Sacked')) them.sacks++
    }
    return st
  }
  const offers = $derived(g ? g.recruits.filter(r => r.offered && r.committed === null).length : 0)
  const recruitingOpen = $derived(!!g && g.phase === 'season' && g.week <= G.REGULAR_WEEKS)
  const weekLabel = $derived(!g ? '' : g.phase === 'offseason' ? 'Offseason' : G.weekName(g.week))
  /** A game's label, with the bowl's name for bowl games. */
  const rivalryAt = (gm: Game) => gm.rivalry !== undefined ? g?.rivalries?.[gm.rivalry] ?? null : null
  const gameTag = (gm: Game) => {
    const rv = rivalryAt(gm)
    return gm.type === 'bowl' ? `${G.BOWLS[gm.bowl ?? 0].icon} ${G.BOWLS[gm.bowl ?? 0].name}` : rv ? `${G.TROPHIES[rv.trophy].icon} Rivalry: ${G.TROPHIES[rv.trophy].name}` : typeTag[gm.type]
  }
  const myRivalry = $derived(g ? G.rivalryOf(g, g.user) : null)
  // postseason views
  const proj = $derived(g && tab === 'postseason' ? G.projectPostseason(g) : null)
  const myProjection = $derived.by(() => {
    if (!g || !proj || !me) return ''
    const verb = proj.projected ? "You're projected" : "You're"
    const q = proj.quarters.find(x => x.home === g!.user || x.away === g!.user)
    if (q) { const seed = q.home === g.user ? q.seeds![0] : q.seeds![1]; return `${verb} in the playoff as the #${seed} seed${proj.champs.has(g.user) ? ', as conference champion' : ''}.` }
    const b = proj.bowls.find(x => x.home === g!.user || x.away === g!.user)
    if (b) return `${verb} ${proj.projected ? 'for' : 'in'} the ${G.BOWLS[b.bowl ?? 0].name} against ${G.team(g, b.home === g.user ? b.away : b.home).school}.`
    if (!proj.projected) return "You're not in the postseason this year."
    if (proj.firstOut.some(t => t.id === g!.user)) return "You're among the first teams out of the playoff, and on track for a bowl."
    const pw = G.projectedWins(g, me)
    return pw < 6 ? `You're on pace for ${pw} wins. Bowls need 6.` : "You're on pace for 6 wins but outside the projected bowls for now."
  })
  const quarters = $derived(g ? g.schedule.filter(x => x.type === 'quarter').sort((a, b) => a.seeds![0] - b.seeds![0]) : [])
  const semis = $derived(g ? g.schedule.filter(x => x.type === 'semi') : [])
  const finalGame = $derived(g ? g.schedule.find(x => x.type === 'final') : undefined)
  const helmetNow = $derived(g ? g.awards?.find(a => a.year === g!.year) : undefined)
  const helmetWatch = $derived(g && !helmetNow && g.schedule.some(x => x.played) ? G.helmetRace(g).slice(0, 5) : [])

  // lineup: 12 slots in order, then bench
  const lineup = $derived.by(() => {
    if (!d) return []
    const used: Record<string, number> = {}
    return G.SLOTS.map(pos => { const i = used[pos] ?? 0; used[pos] = i + 1; return { pos, p: d[pos].starters[i] as Player | undefined } })
  })
  const starterIds = $derived(new Set(lineup.filter(x => x.p).map(x => x.p!.id)))
  const bench = $derived(me ? me.roster.filter(p => !starterIds.has(p.id)).sort((a, b) => G.POSITIONS.indexOf(a.pos) - G.POSITIONS.indexOf(b.pos) || b.ovr - a.ovr) : [])
  const openBench = $derived(me ? Math.max(0, G.ROSTER_MAX - me.roster.length) : 0)
  const noBackup = $derived(d ? G.POSITIONS.filter(p => d[p].backups.length === 0) : [])

  const STAR_LO = [0, 40, 46, 52, 58, G.ELITE_OVR]
  // Unscouted recruits sort by the middle of their star range, so sorting never leaks the real rating.
  const shownOvr = (r: Recruit) => r.scouted ? r.ovr : STAR_LO[r.stars] + 5
  /** Your board: everyone you follow, offer or have committed. Followed recruits stay on it after signing elsewhere. */
  const onBoard = (r: Recruit) => r.committed === g!.user || (r.offered && r.committed === null) || !!r.followed
  function toggleFollow(r: Recruit) { r.followed = !r.followed; flash(r.followed ? `Following ${r.first} ${r.last}. He's on your board.` : `Unfollowed ${r.first} ${r.last}.`) }
  const board = $derived.by(() => {
    if (!g || !needs) return []
    const list = g.recruits.filter(r =>
      (posFilter === 'ALL' || r.pos === posFilter) && (!starFilter || r.stars === starFilter) &&
      (scoutFilter === 'any' || (scoutFilter === 'none' ? !r.scouted : scoutFilter === 'ovr' ? r.scouted : !!r.traitsScouted)) &&
      (rView === 'all' || (rView === 'board' ? onBoard(r) : r.committed === null)))
    const by: Record<RSort, (a: Recruit, b: Recruit) => number> = {
      stars: (a, b) => b.stars - a.stars || shownOvr(b) - shownOvr(a),
      ovr: (a, b) => shownOvr(b) - shownOvr(a) || b.stars - a.stars,
      race: (a, b) => b.interest - a.interest,
      need: (a, b) => Number(needs!.need[b.pos] > 0) - Number(needs!.need[a.pos] > 0) || b.stars - a.stars,
    }
    return list.sort(by[rSort])
  })
  /** Recruits in the current list whose OVR you could still scout, and how many of them this week's points cover. */
  const toScout = $derived(recruitingOpen ? G.scoutable(board) : [])
  const canScoutN = $derived(g ? Math.min(toScout.length, Math.floor(g.points / G.COST.scout)) : 0)
  function scoutShown() {
    if (!g) return
    const n = G.scoutMany(g, toScout.map(r => r.id))
    flash(n ? `Scouted ${n} recruit${n === 1 ? '' : 's'} for ${n * G.COST.scout} points.` : 'Not enough points to scout.')
  }
  /** Where a recruit would land on next year's depth chart. Unscouted recruits get a range from their stars. */
  function depthFit(r: Recruit) {
    const pool = G.nextYearAt(g!, r.pos, r.id), n = G.STARTERS[r.pos]
    const lo = r.scouted ? r.ovr : STAR_LO[r.stars], hi = r.scouted ? r.ovr : STAR_LO[r.stars] + 10
    const best = G.depthSlot(pool, hi), worst = G.depthSlot(pool, lo)
    const slot = (k: number) => `${r.pos}${k}`
    const role = (k: number) => k <= n ? 'starter' : 'backup'
    const text = best === worst
      ? `He'd be ${slot(best)}, ${role(best) === 'starter' ? 'a starter' : `behind ${n === 1 ? 'the starter' : `${best - 1} players`}`}.`
      : `He'd be somewhere from ${slot(best)} to ${slot(worst)}${role(best) !== role(worst) ? ', starter or backup' : role(best) === 'starter' ? ', a starter either way' : ', a backup either way'}. Scout his OVR to know.`
    return { pool, text, starts: worst <= n }
  }
  const commitList = $derived(g ? g.recruits.filter(r => r.committed === g!.user) : [])
  const boardCount = $derived(g ? g.recruits.filter(onBoard).length : 0)
  // Like player rows: nothing open until you tap a recruit, and tapping again collapses him.
  const sel = $derived(g && selId !== null ? (g.recruits.find(r => r.id === selId) ?? null) : null)
  const weeksLeft = $derived(g && recruitingOpen ? G.REGULAR_WEEKS - g.week + 1 : 0)

  type RStatus = { k: 'mine' | 'gone' | 'out' | 'lead' | 'behind' | 'ready' | 'cold'; text: string }
  function rStatus(r: Recruit): RStatus {
    if (r.committed === g!.user) return { k: 'mine', text: 'Committed' }
    if (r.committed !== null) return { k: 'gone', text: `Signed with ${G.team(g!, r.committed).abbr}` }
    if (r.out) return { k: 'out', text: 'Cut you' }
    // The commit line is hidden: you only learn you've reached it when he's ready (or wants to commit).
    const reached = r.interest >= r.line, rank = G.recruitRank(r)
    if (r.offered) return reached ? { k: 'lead', text: 'Wants to commit' } : { k: rank === 1 ? 'lead' : 'behind', text: `Offered · #${rank}` }
    return reached ? { k: 'ready', text: 'Ready to offer' } : { k: 'cold', text: `No offer · #${rank}` }
  }
  function rNote(r: Recruit) {
    if (r.committed === g!.user) return 'Committed. He joins your roster on signing day.'
    if (r.committed !== null) return `Signed with ${G.team(g!, r.committed).school}.`
    if (r.out) return `He cut his list to ${r.stage === 'top3' ? 'a top 3' : 'a top 10'} without you. You can't recruit him anymore.`
    if (!recruitingOpen) return 'Recruiting is closed until next season.'
    if (r.interest >= r.line) {
      if (!r.offered) return 'He is ready. Offer him and he commits.'
      return room <= 0 ? `He wants to commit, but you're already ${G.OVERSIGN_MAX} over your open spots. Free one up to sign him.` : 'You\'ve done enough. He commits at the next check.'
    }
    const cut = r.stage === 'open' ? `Be in his top 10 after week ${r.cuts[0]} or you're out. `
      : r.stage === 'top10' ? `Be in his top 3 after week ${r.cuts[1]} or you're out. ` : 'If nobody gets there this season, he picks from his top 3 on signing day. '
    return `${cut}He commits to the first school that gets far enough ahead, and you won't know where that line is until you get there.${r.offered ? '' : ' He only commits to schools that offer.'}`
  }
  /** His list with you in it at your rank, cut short in the open stage. */
  function schoolRows(r: Recruit) {
    const rows: { id: number; pts: number; me: boolean }[] = r.schools.map(s => ({ id: s.id, pts: s.pts, me: false }))
    if (!r.out) rows.splice(G.recruitRank(r) - 1, 0, { id: g!.user, pts: r.interest, me: true })
    const shown = rows.slice(0, 8), meRow = rows.findIndex(x => x.me)
    if (meRow >= 8) shown.push(rows[meRow])
    return { rows: shown.map(x => ({ ...x, rank: rows.indexOf(x) + 1 })), more: rows.length - shown.length, scale: Math.max(60, ...rows.map(x => x.pts)) }
  }
  const classPlan = $derived(g ? G.classPlan(g) : null)
  const hurtStarters = $derived(d ? G.POSITIONS.flatMap(p => d[p].hurt).filter(p => (p.inj ?? 0) > 0) : [])
  type Todo = { icon: string; title: string; sub: string; tab: Tab; urgent?: boolean; run?: () => void }
  // Weekly practice plan: intensity and one position group, picked in a modal.
  let practiceOpen = $state(false)
  let pIntensity = $state<G.Practice>('normal')
  let pGroup = $state<Pos | null>(null)
  function openPractice() {
    if (!g) return
    // Start from last week's choices.
    pIntensity = g.practice?.intensity ?? 'normal'; pGroup = g.practice?.group ?? null
    practiceOpen = true
  }
  function savePractice() { if (g) { flash(G.setPractice(g, pIntensity, pGroup)); practiceOpen = false } }
  const practicePlan = $derived(g ? G.practiceOf(g) : null)
  /** What's worth doing before you play the week, most pressing first. */
  const todos = $derived.by((): Todo[] => {
    if (!g || !needs || !classPlan) return []
    const out: Todo[] = []
    if (over && g.phase === 'season') out.push({ icon: '📋', title: `Finalize your roster: cut ${over}`, sub: `You're at ${me!.roster.length}/${G.ROSTER_MAX}. Cut down before you can play week ${g.week}.`, tab: 'team', urgent: true })
    if (recruitingOpen) {
      const danger = g.recruits.filter(r => r.offered && r.committed === null && !r.out &&
        ((r.stage === 'open' && r.cuts[0] === g!.week && G.recruitRank(r) > 10) || (r.stage === 'top10' && r.cuts[1] === g!.week && G.recruitRank(r) > 3)))
      if (danger.length) out.push({ icon: '✂', title: `${danger.length} offer${danger.length > 1 ? 's' : ''} about to be cut`, sub: `${danger.map(r => `${r.pos} ${r.last}`).join(', ')} cut${danger.length > 1 ? '' : 's'} his list after this week and you're not on it yet.`, tab: 'recruits', urgent: true })
      if (classPlan.warn) out.push({ icon: '⚠', title: 'Your class is short', sub: `Not enough offers at ${classPlan.short.filter(x => x.offers < x.need).map(x => x.pos).join(', ')}, ${classPlan.weeksLeft} week${classPlan.weeksLeft === 1 ? '' : 's'} left.`, tab: 'recruits', urgent: true })
      if (g.points >= G.COST.contact) out.push({ icon: '🎯', title: `${g.points} recruiting points left`, sub: `${offers}/${G.MAX_OFFERS} offers out · ${needs.commits} committed · they don't carry over.`, tab: 'recruits' })
    }
    if (hurtStarters.length) out.push({ icon: '✚', title: `${hurtStarters.length} starter${hurtStarters.length > 1 ? 's' : ''} hurt`, sub: hurtStarters.map(p => `${p.pos} ${p.last} (${p.inj} wk)`).join(', '), tab: 'team' })
    if (preseason && !springDone) out.push({ icon: '🌱', title: 'Play the spring game', sub: 'Your backups get real reps, and a couple of them stand out.', tab: 'team' })
    if (preseason && !campDone) out.push({ icon: '⛺', title: 'Run training camp', sub: `Everyone grows, ${G.CAMP_FOCUS} groups get extra work, and close starter battles get settled.`, tab: 'team' })
    if (g.phase === 'season' && next && !G.practicePlanned(g)) out.push({ icon: '🏋', title: 'Plan this week\'s practice', sub: 'Pick how hard to go and one position group to work on.', tab: 'week', run: openPractice })
    if (g.phase === 'season' && g.focus.length < G.MAX_FOCUS) out.push({ icon: '💪', title: 'Open training slots', sub: `${G.MAX_FOCUS - g.focus.length} of ${G.MAX_FOCUS} free. Pick players to develop.`, tab: 'team' })
    if (g.phase === 'offseason' && g.focus.length < G.MAX_FOCUS) out.push({ icon: '📈', title: 'Set your offseason plan', sub: `${G.MAX_FOCUS - g.focus.length} of ${G.MAX_FOCUS} slots open. Planned players grow ${Math.round((G.DEV_PLAN_MULT - 1) * 100)}% more, all into one skill.`, tab: 'team' })
    if (atRisk) out.push({ icon: '😠', title: `${atRisk} unhappy player${atRisk > 1 ? 's' : ''}`, sub: 'Not getting the snaps they expected. They may enter the portal.', tab: 'portal' })
    if (portal) out.push({ icon: '🔁', title: 'Transfer portal is open', sub: `${portal.points} points left · ${myEntries.length} of your players in it.`, tab: 'portal', urgent: myEntries.length > 0 })
    if (g.poach?.length) out.push({ icon: '📋', title: 'Coordinator offer to answer', sub: 'Match it or let him go before signing day.', tab: 'program', urgent: true })
    if (g.ad?.goals.length) {
      const met = g.ad.goals.filter(x => G.goalProgress(g!, x).done).length
      out.push({ icon: '🏛', title: `AD goals: ${met} of ${g.ad.goals.length} met`, sub: g.ad.goals.map(x => `${G.goalProgress(g!, x).done ? '✓' : '·'} ${x.text}`).join('  '), tab: 'program' })
    }
    return out
  })
  const late = $derived(g?.signing && g.signing.shown >= g.signing.picks.length ? G.latePool(g) : [])
  function signLate(r: Recruit) { if (g) flash(G.signLate(g, r.id)) }
  // playing time
  const games = $derived(g ? G.userGamesPlayed(g) : 0)
  const moods = $derived(me ? me.roster.filter(p => p.year < 4).map(p => ({ p, m: G.playerMorale(g!, p) })).sort((a, b) => a.m.score - b.m.score) : [])
  const moodOf = $derived(new Map(moods.map(x => [x.p.id, x.m])))
  const atRisk = $derived(moods.filter(x => x.m.mood === 'Unhappy' || x.m.mood === 'Wants out').length)
  const pct = (n: number) => `${Math.round(n * 100)}%`

  // transfer portal
  // Portal screen mirrors the recruiting screen: board / available / everyone, star filter, sort, position grid.
  let pView = $state<RView>('open')
  let pPos = $state<'ALL' | Pos>('ALL')
  let pStar = $state(0)
  let pSort = $state<RSort>('stars')
  let pSelId = $state<number | null>(null)
  $effect(() => { if (g && g.phase === 'offseason' && !g.portal && !g.report) G.openPortal(g) })
  $effect(() => { if (g && (!g.staff || !g.staffMarket || !g.ad || g.boosters === undefined)) G.ensureProgram(g) })
  function upgrade(f: G.Facility) { if (g) flash(G.upgradeFacility(g, f)) }
  const watch = $derived(g ? G.draftWatch(g) : [])
  let draftYear = $state(0)
  const budget = $derived(g ? G.staffBudget(g) : 0)
  const pay = $derived(g ? G.payroll(g) : 0)
  function hire(id: number) { if (g) flash(G.hireCoach(g, id)) }
  function keepCoach(id: number) { if (g) flash(G.keepCoach(g, id)) }
  function letGo(id: number) { if (g) flash(G.releaseCoach(g, id)) }
  const RECAP_ICON: Record<G.RecapKind, string> = { injury: '✚', commit: '★', lost: '✕', list: '📋', visit: '⌂', goal: '✓', league: '🏆', trait: '⚡', info: '•', spotlight: '📺', bowl: '', award: '🏈', rivalry: '', staff: '📋' }
  const traitTag = (t?: G.Trait) => t ? G.TRAITS[t] : null
  // live signing day: pending (hats on the table), spinning (the pause), result (the pick)
  let sdPhase = $state<'pending' | 'spinning' | 'result'>('pending')
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  /** Ticks a number up from 0 to its value (instant with reduced motion). */
  function countUp(node: HTMLElement, value: number) {
    let frame = 0
    const run = (to: number) => {
      cancelAnimationFrame(frame)
      if (reducedMotion() || to <= 0) { node.textContent = String(to); return }
      const start = performance.now(), ms = 900
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / ms)
        node.textContent = String(Math.round(to * (1 - Math.pow(1 - t, 3))))
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      node.textContent = '0'
      frame = requestAnimationFrame(tick)
    }
    run(value)
    return { update: run, destroy: () => cancelAnimationFrame(frame) }
  }
  /** Expanding cards slide open; skipped when hidden (desktop uses the side panel) or with reduced motion. */
  function reveal(node: HTMLElement) {
    if (reducedMotion() || node.offsetParent === null) return { duration: 0 }
    return slide(node, { duration: 220, easing: cubicOut })
  }
  function revealPick() {
    if (!g?.signing) return
    sdPhase = 'spinning'
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => { if (g?.signing) { G.revealNextSigning(g); sdPhase = 'result' } }, quick ? 150 : 1300)
  }
  function train(p: Player, i: number) { if (g) flash(G.setTraining(g, p.id, i)) }
  const trainName = (p: Player) => { const i = g ? G.trainingSkill(g, p.id) : null; return i === null ? null : G.SKILLS[p.pos][i] }
  /** The skill or two that count most toward OVR at a position. */
  const keySkill = (pos: Pos, i: number) => G.SKILL_WEIGHTS[pos][i] >= Math.max(...G.SKILL_WEIGHTS[pos]) - 0.001
  const portal = $derived(g?.portal ?? null)
  const myEntries = $derived(portal ? portal.entries.filter(e => e.from === g!.user) : [])
  /** Your portal board: players you follow, offered or signed, and your own players who entered. */
  const onPBoard = (e: PortalEntry) => !!e.followed || e.offered || e.to === g!.user || e.from === g!.user
  function togglePFollow(e: PortalEntry) { e.followed = !e.followed; flash(e.followed ? `Following ${e.p.first} ${e.p.last}. He's on your board.` : `Unfollowed ${e.p.first} ${e.p.last}.`) }
  const pList = $derived.by(() => {
    if (!portal || !needs) return []
    const list = portal.entries.filter(e =>
      (pPos === 'ALL' || e.p.pos === pPos) && (!pStar || e.p.stars === pStar) &&
      (pView === 'all' || (pView === 'board' ? onPBoard(e) : e.to === null)))
    const by: Record<RSort, (a: PortalEntry, b: PortalEntry) => number> = {
      stars: (a, b) => b.p.stars - a.p.stars || b.p.ovr - a.p.ovr,
      ovr: (a, b) => b.p.ovr - a.p.ovr || b.p.stars - a.p.stars,
      race: (a, b) => b.interest - a.interest,
      need: (a, b) => Number(needs!.need[b.p.pos] > 0) - Number(needs!.need[a.p.pos] > 0) || b.p.ovr - a.p.ovr,
    }
    return list.sort(by[pSort])
  })
  const pBoardCount = $derived(portal ? portal.entries.filter(onPBoard).length : 0)
  const transferList = $derived(portal ? portal.entries.filter(e => e.to === g!.user && e.from !== g!.user) : [])
  // Like recruits: nothing open until you tap a player, and tapping again collapses him.
  const pSel = $derived(portal && pSelId !== null ? (portal.entries.find(e => e.p.id === pSelId) ?? null) : null)
  function pStatus(e: PortalEntry): RStatus {
    const own = e.from === g!.user
    if (e.to === g!.user) return { k: 'mine', text: own ? 'Staying' : 'Signed' }
    // Like recruiting, the line is hidden: you only learn you've passed it when he's ready (or wants to sign).
    const reached = e.interest >= e.rival
    if (e.offered) return reached ? { k: 'lead', text: own ? 'Wants to stay' : 'Wants to sign' } : { k: 'behind', text: own ? 'Asked to stay' : 'Offered' }
    return reached ? { k: 'ready', text: own ? 'Ask him to stay' : 'Ready to offer' } : { k: own ? 'behind' : 'cold', text: own ? 'Leaving' : 'No offer' }
  }
  function pNote(e: PortalEntry) {
    const own = e.from === g!.user, rv = G.team(g!, e.rivalTeam).school
    if (e.to === g!.user) return own ? 'He is staying with you.' : 'Signed. He joins your roster on signing day.'
    if (e.interest >= e.rival) {
      if (!e.offered) return own ? 'He would stay. Ask him to stay to keep him.' : 'He is ready. Offer him and he signs.'
      return 'He wants to come, but you are out of transfer slots or roster spots.'
    }
    return `${rv} ${G.portalRivalHint(e)}. Keep working on him: he ${own ? 'stays' : 'signs'} the moment you pass them, and you won't know where that line is until you get there.${own ? ` If you don't get there, he goes to ${rv} on signing day.` : e.offered ? '' : ' He only signs with schools that offer.'}`
  }
  function pAct(e: PortalEntry, a: 'offer' | 'pitch' | 'visit') { if (g) flash(G.portalAction(g, e, a)) }

  const gainStr = (r: Recruit, a: 'contact' | 'visit') => `about +${Math.round(G.expectedGain(g!, r, a))}`

  function sim() { if (!g) return; swapFrom = null; G.simWeek(g); if (g.phase === 'offseason') tab = 'week' }
  // Gamecast: sim the week as usual, then replay your game's drives before the recap shows.
  let watching = $state<{ game: Game; label: string } | null>(null)
  function watchGame() {
    if (!g) return
    const wk = g.week, label = `${weekLabel} · ${next ? gameTag(next) : ''}`, user = g.user
    sim()
    const gm = g.schedule.find(x => x.week === wk && x.played && (x.home === user || x.away === user))
    if (gm?.log?.length) watching = { game: gm, label }
  }
  function act(r: Recruit, a: 'contact' | 'scout' | 'traits' | 'visit' | 'offer') { if (g) flash(G.recruitAction(g, r, a)) }
  function doSwap(starterId: number) { if (g && swapFrom !== null) { G.swapLineup(g, swapFrom, starterId); swapFrom = null } }
  function release(id: number) {
    if (releaseId !== id) { releaseId = id; setTimeout(() => { if (releaseId === id) releaseId = null }, 3000); return }
    G.releasePlayer(g!, id); releaseId = null
  }

  // setup screen: strongest conference first
  const confOrder = [0, 1, 2, 3].sort((a, b) => {
    const avg = (c: number) => G.SCHOOL_LIST.filter(s => s.conf === G.SCHOOL_LIST[c * 8].conf).reduce((n, s) => n + s.prestige, 0)
    return avg(b) - avg(a)
  })
  const starStr = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)
  /** Jersey color for a recruit's face: yours once he commits, a plain high school grey before. */
  const recruitColor = (r: Recruit) => r.committed !== null && g ? G.team(g, r.committed).color : '#7c8799'
  const typeTag: Record<string, string> = { cupcake: 'Cupcake', nonconf: 'Non-conference', conf: 'Conference', ccg: 'Conference title', quarter: 'Playoff quarterfinal', semi: 'Playoff semifinal', final: 'National title', bowl: 'Bowl game' }
  const ROT: { v: G.Rotation; name: string; note: () => string }[] = [
    { v: 'starters', name: 'Starters', note: () => 'Your best lineup plays the whole game.' },
    { v: 'rotate', name: 'Rotate', note: () => `Backups go in whenever you lead by ${G.rotateAtOf(g!)} or more, and starters come back if it gets close.` },
    { v: 'half', name: 'Backups 2nd half', note: () => 'Backups play the whole 2nd half no matter the score. Big growth, risky against a real team.' },
  ]
  /** Keep the Rotate lead a whole number from 1 to 60. */
  function setRotateAt(n: number) { if (Number.isFinite(n)) g!.rotateAt = Math.min(60, Math.max(1, Math.round(n))) }
  function estRange(r: Recruit) {
    if (r.scouted) return `${r.ovr}`
    const lo = STAR_LO[r.stars]
    return `${lo}-${lo + 10}`
  }
  function oppOf(gm: Game) { return G.team(g!, gm.home === g!.user ? gm.away : gm.home) }
  function result(gm: Game) {
    if (!gm.played) return null
    const mine = gm.home === g!.user ? gm.hs! : gm.as!, theirs = gm.home === g!.user ? gm.as! : gm.hs!
    return { w: mine > theirs, text: `${mine}-${theirs}` }
  }
</script>

{#snippet badge(t: G.Team, size = 'md')}
  <span class="badge {size}" style="--c:{t.color}">{t.abbr}</span>
{/snippet}

{#snippet playerRow(p: Player, slot: Pos, isStarter: boolean)}
  {@const swapTarget = isStarter && swapFrom !== null && me?.roster.find(x => x.id === swapFrom)?.pos === p.pos}
  <button class="prow" class:sel={playerSel === p.id} class:hurt={p.inj} class:target={swapTarget} class:picked={swapFrom === p.id}
    onclick={() => swapTarget ? doSwap(p.id) : (playerSel = playerSel === p.id ? null : p.id)}
    aria-expanded={swapTarget ? undefined : playerSel === p.id}>
    <span class="pill {slot}">{slot}</span>
    <Face id={p.id} color={me?.color ?? '#7c8799'} year={p.year} />
    <span class="who">
      <span class="pname">{p.first[0]}. {p.last} {#if p.lock}<span class="tag">Set</span>{/if}</span>
      <span class="psub">{G.yearLabel(p)} · <span class="dev {p.dev}">{p.dev} dev</span>{#if p.trait}{' · '}<span class="trait" class:bad={!G.TRAITS[p.trait].good}>{p.trait}</span>{/if} · {p.snaps} snaps{#if p.walkOn} · walk-on{/if}</span>
    </span>
    <span class="tags">
      {#if p.inj}<span class="tag out">Out {p.inj}w</span>{/if}
      {#if g?.focus.includes(p.id)}<span class="tag train">{offPlan ? 'Plan' : 'Training'}: {trainName(p)?.toLowerCase()}</span>{/if}
      {#if g?.phase === 'season'}
        {@const m = moodOf.get(p.id)}
        {#if m && (m.mood === 'Unhappy' || m.mood === 'Wants out')}<span class="tag mood {m.mood === 'Wants out' ? 'out' : 'low'}" title="Playing {pct(m.share)} of snaps, expects {pct(m.expect)}">{m.mood}</span>{/if}
      {/if}
      {#if swapTarget}<span class="tag swapin">Swap in</span>{:else if swapFrom === p.id}<span class="tag train">Picked</span>{/if}
    </span>
    <span class="nums"><b>{Math.round(p.ovr)}</b><small>POT {G.grade(p.pot)}</small></span>
    <span class="chev" aria-hidden="true">▸</span>
  </button>
  {#if playerSel === p.id}<div class="rinline" transition:reveal>{@render playerCard(p, isStarter)}</div>{/if}
{/snippet}

{#snippet boxScore(gm: Game)}
  {@const h = G.team(g!, gm.home)}
  {@const a = G.team(g!, gm.away)}
  {@const ls = lineScore(gm)}
  {@const st = teamStats(gm)}
  <table class="linescore">
    <thead><tr><th></th>{#each Array(ls.qs) as _, i}<th class="r">{i < 4 ? `Q${i + 1}` : 'OT'}</th>{/each}<th class="r">T</th></tr></thead>
    <tbody>
      {#each [h, a] as t, side}
        <tr class:me={t.id === g!.user}><td><div class="tcell">{@render badge(t, 'sm')} {t.abbr}</div></td>
          {#each ls.rows[side] as v}<td class="r">{v}</td>{/each}<td class="r"><b>{side === 0 ? gm.hs : gm.as}</b></td></tr>
      {/each}
    </tbody>
  </table>
  <table class="teamstats">
    <thead><tr><th class="r">{h.abbr}</th><th></th><th>{a.abbr}</th></tr></thead>
    <tbody>
      {#each [['Touchdowns', 'td'], ['Field goals', 'fg'], ['Scoring drives', 'scoring'], ['Missed field goals', 'missed'], ['Sacks', 'sacks'], ['Turnovers', 'turnovers']] as [label, k]}
        {@const hv = st[0][k as keyof typeof st[0]]}
        {@const av = st[1][k as keyof typeof st[1]]}
        {@const better = k === 'turnovers' || k === 'missed' ? (hv < av ? 0 : av < hv ? 1 : -1) : (hv > av ? 0 : av > hv ? 1 : -1)}
        <tr><td class="r" class:lead={better === 0}>{k === 'scoring' ? `${hv} of ${st[0].drives}` : hv}</td><th>{label}</th><td class:lead={better === 1}>{k === 'scoring' ? `${av} of ${st[1].drives}` : av}</td></tr>
      {/each}
    </tbody>
  </table>
  <p class="gamefacts">
    <span>{G.WEATHER_TEXT[G.weatherOf(g!, gm)].icon} {G.WEATHER_TEXT[G.weatherOf(g!, gm)].name}</span>
    {#if gm.spotlight}<span class="spotchip">📺 Saturday Spotlight</span>{/if}
    {#if gm.attendance}<span>Attendance {gm.attendance.toLocaleString()}{gm.attendance >= G.stadiumSeats(g!) ? ' (sellout)' : ''}</span>{/if}
    {#if gm.fanDelta}<span class:up={gm.fanDelta > 0} class:down={gm.fanDelta < 0}>Fans {gm.fanDelta > 0 ? '+' : ''}{gm.fanDelta}</span>{/if}
  </p>
  {#if gm.potg}<p class="potg"><span class="eyebrow">Offensive player of the game</span> {gm.potg}</p>{/if}
  {#if gm.dpotg}<p class="potg"><span class="eyebrow">Defensive player of the game</span> {gm.dpotg}</p>{/if}
{/snippet}

{#snippet gameLog(gm: Game, withBox = true)}
  {@const h = G.team(g!, gm.home)}
  {@const a = G.team(g!, gm.away)}
  {#if withBox}{@render boxScore(gm)}{/if}
  {#if gm.plan && gm.oppPlan}
    {@const guessed = gm.plan.def === gm.oppPlan.off}
    <p class="muted small">Your offense went {G.leanWord(gm.plan.off, 'off')} with a defense {G.leanWord(gm.plan.def, 'def')}. They went {G.leanWord(gm.oppPlan.off, 'off')}{Math.abs(gm.plan.def - gm.oppPlan.off) <= 0.1 ? ', so your defense read them well.' : Math.abs(gm.plan.def - gm.oppPlan.off) >= 0.3 ? ', so your defense guessed wrong.' : '.'}</p>
  {/if}
  {#if gm.log}
    <ol class="drives">
      {#each gm.log as d}
        {@const t = d.side === 0 ? h : a}
        <li class:scored={d.pts > 0} class:mine={t.id === g!.user}>
          <span class="dq">{d.q > 4 ? 'OT' : `Q${d.q}`}</span>
          <span class="dteam" style="--c:{t.color}">{t.abbr}</span>
          <span class="grow">{d.text}{d.pts ? ` (+${d.pts})` : ''}</span>
          <span class="dscore">{d.score[0]}-{d.score[1]}</span>
        </li>
      {/each}
    </ol>
  {/if}
{/snippet}

{#snippet skillList(pos: Pos, skills: number[], p: Player | null = null)}
  {@const tr = p && g ? G.trainingSkill(g, p.id) : null}
  <div class="skills">
    {#each G.SKILLS[pos] as name, i}
      {@const v = skills[i]}
      {#if p}
        <button class="skillrow" class:on={tr === i} onclick={() => train(p, i)}
          disabled={tr === null && (g?.focus.length ?? 0) >= G.MAX_FOCUS} aria-pressed={tr === i}>
          <span class="skname">{name}{#if keySkill(pos, i)}<em>key</em>{/if}</span>
          <span class="skbar"><i style="width:{v}%"></i></span>
          <b>{Math.round(v)}</b>
          <span class="sktrain">{tr === i ? 'Training' : 'Train'}</span>
        </button>
      {:else}
        <div class="skillrow static">
          <span class="skname">{name}{#if keySkill(pos, i)}<em>key</em>{/if}</span>
          <span class="skbar"><i style="width:{v}%"></i></span>
          <b>{Math.round(v)}</b>
        </div>
      {/if}
    {/each}
  </div>
{/snippet}

{#snippet bracketGame(x: Game, champs: Set<number> = new Set())}
  {@const h = G.team(g!, x.home)}
  {@const a = G.team(g!, x.away)}
  <div class="bgame" class:me={x.home === g!.user || x.away === g!.user}>
    {#each [[h, x.seeds?.[0], x.hs], [a, x.seeds?.[1], x.as]] as [t, sd, sc]}
      {@const tm = t as G.Team}
      <div class="bteam" class:won={x.played && (sc as number) > ((tm.id === x.home ? x.as : x.hs) as number)} class:lost={x.played && (sc as number) < ((tm.id === x.home ? x.as : x.hs) as number)}>
        <span class="seed">{sd}</span>{@render badge(tm, 'sm')}<span class="grow">{tm.school}{#if champs.has(tm.id)}<em class="cchamp" title="Conference champion">C</em>{/if}</span><b>{x.played ? sc : ''}</b>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet positionGrid(cur: 'ALL' | Pos, set: (v: 'ALL' | Pos) => void, what: string)}
  <div class="positions" role="group" aria-label="Positions: filter {what}">
    <div class="poshead">
      <div><b>Positions</b> <span class="muted small">next season · tap one to filter {what} · seniors graduate, juniors rated {G.EARLY_OVR}+ may leave · Short positions gain interest 20% faster</span></div>
      <button class="chip" class:on={cur === 'ALL'} onclick={() => set('ALL')} aria-pressed={cur === 'ALL'}>All positions</button>
    </div>
    <div class="outlook-grid">
      {#each G.rosterOutlook(g!) as o}
        <button class="olrow" class:on={cur === o.pos} class:dim={cur !== 'ALL' && cur !== o.pos}
          onclick={() => set(cur === o.pos ? 'ALL' : o.pos)} aria-pressed={cur === o.pos}>
          <span class="pill {o.pos}">{o.pos}</span>
          <span class="olcount"><b>{o.returning + o.commits + o.transfers}</b>/{o.need}</span>
          <span class="olwho small">
            {#each o.seniors as p}<span class="leaving">SR {p.last} ({Math.round(p.ovr)})</span>{/each}
            {#each o.earlyRisk as p}<span class="risk">JR {p.last} ({Math.round(p.ovr)}) may leave</span>{/each}
            {#if o.commits}<span class="incoming">+{o.commits} commit{o.commits > 1 ? 's' : ''}</span>{/if}
            {#if o.transfers}<span class="incoming">+{o.transfers} transfer{o.transfers > 1 ? 's' : ''}</span>{/if}
            {#if !o.seniors.length && !o.earlyRisk.length && !o.commits && !o.transfers}<span class="muted">No changes</span>{/if}
          </span>
          <span class="olstatus s-{o.status.replace(' ', '-')}">{o.status}</span>
        </button>
      {/each}
    </div>
  </div>
{/snippet}

{#snippet traitBox(t: G.Trait)}
  <div class="traitbox" class:bad={!G.TRAITS[t].good}><b>{t}</b><span>{G.TRAITS[t].text}</span></div>
{/snippet}

{#snippet coachRow(c: G.Coach, hireable: boolean)}
  {@const cur = g!.staff?.find(x => x.role === c.role)}
  {@const after = Math.round((pay - (cur?.salary ?? 0) + c.salary) * 10) / 10}
  <div class="coach">
    <span class="role">{G.ROLES[c.role].short}</span>
    <div class="grow"><b>{c.first} {c.last}</b><div class="stars">{starStr(c.level)}</div></div>
    <span class="salary">${c.salary.toFixed(1)}M</span>
    {#if hireable}
      <button class="btn sm" class:primary={c.level > (cur?.level ?? 0)} disabled={!G.canHire(g!) || after > budget + 1e-9} onclick={() => hire(c.id)}
        title={after > budget + 1e-9 ? 'Over budget' : ''}>{c.level > (cur?.level ?? 0) ? 'Upgrade' : 'Hire'}</button>
    {/if}
  </div>
{/snippet}

{#snippet playerCard(p: Player, isStarter: boolean)}
  {@const m = G.playerMorale(g!, p)}
  <div class="rdetail">
    <div class="rd-head">
      <Face id={p.id} color={me?.color ?? '#7c8799'} year={p.year} size="lg" />
      <div class="grow">
        <h2>{p.first} {p.last}</h2>
        <div class="posline"><span class="pill {p.pos}">{p.pos}</span><span class="stars lg">{starStr(p.stars)}</span></div>
      </div>
      <button class="btn sm" onclick={() => (playerSel = null)} aria-label="Close player card">Close</button>
    </div>
    <div class="cardtags">
      <span class="tag">{G.yearLabel(p)}</span>
      {#each p.awards ?? [] as a}<span class="tag award">🏈 {a}</span>{/each}
      <span class="tag" class:ok={isStarter}>{p.inj ? `Out ${p.inj}w` : isStarter ? 'Starter' : 'Bench'}</span>
      {#if p.walkOn}<span class="tag">Walk-on</span>{/if}
      {#if p.lock}<span class="tag">Locked in lineup</span>{/if}
      {#if g?.focus.includes(p.id)}<span class="tag train">{offPlan ? 'Offseason plan' : 'Training'}: {trainName(p)?.toLowerCase()}</span>{/if}
      {#if g && G.graduating(g, p)}<span class="tag">Graduates this year</span>{/if}
      {#if p.rs}<span class="tag">Redshirt used</span>{/if}
    </div>
    {#if p.promise && p.year === 1 && g}
      {@const pr = G.PROMISES[p.promise]}
      <p class="small"><b>🤝 Promised {pr.name.toLowerCase()}.</b> {games ? `${Math.round(Math.min(1, p.snaps / (games * 60)) * 100)}% of snaps so far, needs ${Math.round(pr.share * 100)}%.` : `He expects ${Math.round(pr.share * 100)}% of snaps.`} Break it and he'll be unhappy and may enter the portal.</p>
    {/if}
    {#if g && !p.rs && G.canRedshirt(p)}
      <p class="muted small">{g.phase === 'offseason' ? `Redshirting: he played ${G.gamesPlayed(p)} game${G.gamesPlayed(p) === 1 ? '' : 's'}, so he keeps this year of eligibility.`
        : `Redshirt open: ${G.gamesPlayed(p)} of ${G.REDSHIRT_GAMES} games played. Keep him at ${G.REDSHIRT_GAMES} or fewer and he keeps a year of eligibility${p.year >= 4 ? ' and comes back next season' : ''}.`}</p>
    {/if}
    <div class="rd-ratings">
      <div><b>{Math.round(p.ovr)}</b><small>OVR</small></div>
      <div><b>{G.grade(p.pot)}</b><small>Potential ({p.pot})</small></div>
      <div><b class="dev {p.dev}">{p.dev}</b><small>Dev trait</small></div>
    </div>
    {#if p.trait}{@render traitBox(p.trait)}{/if}
    {#if p.stats?.g}<div class="seasonstats"><span class="muted small">{g?.year} season · {p.stats.g} games</span><b>{G.statLine(p)}</b></div>{/if}
    <div>
      <div class="race-top small"><span class="muted">Skills · {offPlan ? 'tap one for his offseason plan' : 'tap one to train it'}</span><span class="muted small">{g?.focus.length}/{G.MAX_FOCUS} {offPlan ? 'plan' : 'training'} slots</span></div>
      {@render skillList(p.pos, G.skillsOf(p), p)}
      <p class="muted small skillhelp">{p.ovr >= p.pot ? 'He has reached his potential, so training won\'t raise him any more.' : offPlan ? `His offseason growth is ${Math.round((G.DEV_PLAN_MULT - 1) * 100)}% bigger and all goes into this skill.` : 'Training puts all of his weekly work into one skill. Key skills count most toward OVR, but every skill matters on game day.'}</p>
    </div>
    {#if p.year < 4}
      <div class="race">
        <div class="race-top">
          <span class="you">Playing time <b>{pct(m.share)}</b></span>
          <span class="them"><span><small>Expects</small><b>{pct(m.expect)}</b></span></span>
        </div>
        <div class="race-bar" class:ahead={m.share >= m.expect}>
          <i style="width:{m.share * 100}%"></i><em style="left:{m.expect * 100}%"></em>
        </div>
        <p class="race-note"><b class="mood-{m.mood.replace(' ', '-')}">{m.mood}.</b>
          {#if games === 0}His mood forms over the first few games.
          {:else if m.share >= m.expect}He's getting the snaps he wants.
          {:else if isStarter}He starts, so his snaps will catch up.
          {:else}Rotate backups in on game day so he plays. Unhappy players may enter the transfer portal after the season.{/if}
          {p.snaps} snaps over {games} game{games === 1 ? '' : 's'}.</p>
      </div>
    {/if}
    <div class="rd-actions">
      {#if !isStarter && !p.inj}
        <button class="atile" onclick={() => { swapFrom = p.id; playerSel = null }}><b>Start him</b><small>Pick who he replaces</small></button>
      {/if}
      {#if g?.focus.includes(p.id)}
        <button class="atile plain" onclick={() => G.toggleFocus(g!, p.id)}><b>{offPlan ? 'Take off plan' : 'Stop training'}</b><small>Frees a {offPlan ? 'plan' : 'training'} slot</small></button>
      {/if}
      {#if !isStarter}
        <button class="atile plain danger" onclick={() => release(p.id)}><b>{releaseId === p.id ? 'Click again to cut' : 'Cut'}</b><small>Frees a roster spot</small></button>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet portalDetail(e: PortalEntry)}
  {@const rv = G.team(g!, e.rivalTeam)}
  {@const from = G.team(g!, e.from)}
  {@const st = pStatus(e)}
  {@const own = e.from === g!.user}
  {@const starts = G.wouldStart(g!, e)}
  <div class="rdetail">
    <div class="rd-head">
      <Face id={e.p.id} color={G.team(g!, e.from).color} year={e.p.year} size="lg" />
      <div class="grow">
        <h2>{e.p.first} {e.p.last}</h2>
        <div class="posline"><span class="pill {e.p.pos}">{e.p.pos}</span><span class="stars lg">{starStr(e.p.stars)}</span></div>
      </div>
      <div class="rd-side">
        <span class="rstat {st.k} big">{st.text}</span>
        <div class="rd-btns">
          {#if !own}<button class="followbtn" class:on={e.followed} onclick={() => togglePFollow(e)} aria-pressed={!!e.followed}>{e.followed ? '★ Following' : '☆ Follow'}</button>{/if}
          <button class="btn sm" onclick={() => (pSelId = null)} aria-label="Close player card">Close</button>
        </div>
      </div>
    </div>
    {#if needs && needs.need[e.p.pos] > 0 && e.to === null && !own}<div class="tag need">Fills a need at {e.p.pos}</div>{/if}
    <div class="fromrow">{@render badge(from, 'sm')}<span>{own ? 'Your player' : `From ${from.school}`} · {G.yearLabel(e.p)} · {e.reason}</span></div>
    {#if starts && e.to === null}<div class="tag ok startstag">Would start for you</div>{/if}
    <div class="rd-ratings">
      <div><b>{Math.round(e.p.ovr)}</b><small>OVR</small></div>
      <div><b>{G.grade(e.p.pot)}</b><small>Potential</small></div>
      <div><b class="dev {e.p.dev}">{e.p.dev}</b><small>Dev trait</small></div>
    </div>
    {@render skillList(e.p.pos, G.skillsOf(e.p))}
    {#if e.p.trait}{@render traitBox(e.p.trait)}{/if}
    <div class="race">
      <div class="race-top">
        <span class="you">Your interest <b>{e.interest}</b></span>
        <span class="them">{@render badge(rv, 'sm')} <span><small>Top rival</small>{rv.school}</span></span>
      </div>
      <div class="race-bar" class:ahead={e.interest >= e.rival}>
        <i style="width:{Math.min(100, e.interest / 1.4)}%"></i>
      </div>
      <p class="race-note">{pNote(e)}</p>
    </div>
    {#if e.to === null}
      <div class="rd-actions">
        <button class="atile" class:on={e.offered} onclick={() => pAct(e, 'offer')} disabled={!own && !e.offered && G.portalOffers(g!) >= G.MAX_PORTAL_OFFERS}>
          <b>{e.offered ? 'Pull offer' : own ? 'Ask him to stay' : 'Offer'}</b>
          <small>{e.offered ? 'Frees an offer slot' : 'Free · +5 interest'}</small>
        </button>
        <button class="atile" onclick={() => pAct(e, 'pitch')} disabled={portal!.points < G.PORTAL_COST.pitch}>
          <b>{own ? 'Talk to him' : 'Pitch'}</b><small>{G.PORTAL_COST.pitch} pts · about +{Math.round(G.expectedPortalGain(g!, e, 'pitch'))}</small>
        </button>
        <button class="atile" onclick={() => pAct(e, 'visit')} disabled={e.visited || e.interest < 25 || portal!.points < G.PORTAL_COST.visit}>
          <b>{own ? 'Sit down with him' : 'Campus visit'}</b>
          <small>{e.visited ? 'Already done' : e.interest < 25 ? `Needs 25 interest (${e.interest})` : `${G.PORTAL_COST.visit} pts · about +${Math.round(G.expectedPortalGain(g!, e, 'visit'))}`}</small>
        </button>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet recruitDetail(r: Recruit)}
  {@const st = rStatus(r)}
  {@const live = recruitingOpen && r.committed === null && !r.out}
  <div class="rdetail">
    <div class="rd-head">
      <Face id={r.id} color={recruitColor(r)} size="lg" />
      <div class="grow">
        <h2>{r.first} {r.last}</h2>
        <div class="posline"><span class="pill {r.pos}">{r.pos}</span><span class="stars lg">{starStr(r.stars)}</span></div>
      </div>
      <div class="rd-side">
        <span class="rstat {st.k} big">{st.text}</span>
        <div class="rd-btns">
          <button class="followbtn" class:on={r.followed} onclick={() => toggleFollow(r)} aria-pressed={!!r.followed}>{r.followed ? '★ Following' : '☆ Follow'}</button>
          <button class="btn sm" onclick={() => (selId = null)} aria-label="Close recruit card">Close</button>
        </div>
      </div>
    </div>
    {#if needs && needs.need[r.pos] > 0 && r.committed === null}<div class="tag need">Fills a need at {r.pos}</div>{/if}
    {#if r.scouted && r.gem}<div class="gembox"><b>💎 Hidden gem</b><span>Rated like a 5-star, but the other schools still see a {r.stars}-star. He should be easier to land than his rating says.</span></div>{/if}
    {#if (r.scouted || r.stars === 5) && r.committed === null && G.recruitWouldStart(g!, r)}<div class="tag ok startstag">Day-one starter: he'd start for you as a freshman</div>{/if}

    <div class="rd-ratings">
      <div><b>{estRange(r)}</b><small>OVR</small></div>
      <div><b>{r.traitsScouted ? G.grade(r.pot) : '?'}</b><small>{r.traitsScouted ? `Potential (max ${G.gradeRange(r.pot)})` : 'Potential'}</small></div>
      <div><b class={r.traitsScouted ? `dev ${r.dev}` : ''}>{r.traitsScouted ? r.dev : '?'}</b><small>Dev trait</small></div>
    </div>
    {#if r.committed === null || r.committed === g!.user}
      {@const fit = depthFit(r)}
      <div class="fitbox" class:starts={fit.starts}>
        <span class="eyebrow">Your {r.pos}s next year</span>
        <div class="fitlist">
          {#each fit.pool as x (x.id)}<span class="fitp {x.from}">{x.name} <b>{x.ovr}</b>{#if x.from !== 'roster'}<small>{x.from}</small>{/if}</span>
          {:else}<span class="muted small">Nobody yet</span>{/each}
        </div>
        <span class="small">{fit.text}</span>
      </div>
    {/if}
    {#if r.scouted}{@render skillList(r.pos, G.skillsOf(r))}{/if}
    {#if r.traitsScouted && r.trait}{@render traitBox(r.trait)}{/if}
    {#if !r.scouted || !r.traitsScouted}
      <p class="muted small">{!r.scouted && !r.traitsScouted ? 'Not scouted. OVR is a range based on stars, and his potential, dev trait and trait are hidden.'
        : !r.scouted ? 'OVR not scouted: it\'s a range based on stars.' : 'Traits not scouted: his potential, dev trait and trait are hidden.'}</p>
    {:else if !r.trait}<p class="muted small">No special trait.</p>{/if}
    {#if r.promise && (r.committed === null || r.committed === g!.user)}<div class="tag train startstag">🤝 You promised him {G.PROMISES[r.promise].text}</div>{/if}
    {#if r.visitWeek === g!.week && g!.phase === 'season' && r.committed === null}<div class="tag ok startstag">Visiting for this week's home game</div>{/if}

    <div class="race">
      <div class="race-top">
        <span class="you">Your interest <b>{r.interest}</b></span>
        {#if r.committed === null}<span class="stagechip s-{r.stage}">{G.stageText(r)}</span>{/if}
      </div>
      {#if r.committed === null}
        {@const list = schoolRows(r)}
        <ol class="schoollist" aria-label="Schools after him">
          {#each list.rows as row (row.id)}
            {@const t = G.team(g!, row.id)}
            <li class:me={row.me}>
              <span class="rk">{row.rank}</span>{@render badge(t, 'sm')}<span class="nm">{row.me ? 'You' : t.school}</span>
              <span class="bar" class:ahead={row.me && row.rank === 1}><i style="width:{row.pts / list.scale * 100}%"></i></span><b>{row.pts}</b>
            </li>
          {/each}
        </ol>
        {#if list.more}<p class="muted small">+{list.more} more school{list.more > 1 ? 's' : ''}</p>{/if}
      {/if}
      <p class="race-note">{rNote(r)}</p>
    </div>

    {#if live}
      <div class="rd-actions">
        <button class="atile" class:on={r.offered} onclick={() => act(r, 'offer')} disabled={!r.offered && offers >= G.MAX_OFFERS}>
          <b>{r.offered ? 'Pull offer' : 'Offer'}</b>
          <small>{r.offered ? 'Frees an offer slot' : offers >= G.MAX_OFFERS ? `All ${G.MAX_OFFERS} offers used` : 'Free · +5 interest'}</small>
        </button>
        <button class="atile" onclick={() => act(r, 'contact')} disabled={g!.points < G.COST.contact}>
          <b>Contact</b><small>{G.COST.contact} pts · {gainStr(r, 'contact')}</small>
        </button>
        <button class="atile" onclick={() => act(r, 'visit')} disabled={r.visited || r.interest < 30 || g!.points < G.COST.visit}>
          <b>Campus visit</b>
          <small>{r.visited ? 'Already visited' : r.interest < 30 ? `Needs 30 interest (${r.interest})` : `${G.COST.visit} pts · ${gainStr(r, 'visit')}`}</small>
          {#if !r.visited && r.interest >= 30}<small class="visitnote">{next && next.home === g!.user ? `Home vs ${G.team(g!, next.away).school}: a win adds ${rk(next.away) ? 18 : 10}, a loss costs 8` : 'Away week: a quiet visit, no game-day bonus'}</small>{/if}
        </button>
        <button class="atile" onclick={() => act(r, 'scout')} disabled={r.scouted || g!.points < G.COST.scout}>
          <b>Scout OVR</b><small>{r.scouted ? 'Scouted' : `${G.COST.scout} pts · OVR and skills`}</small>
        </button>
        <button class="atile" onclick={() => act(r, 'traits')} disabled={r.traitsScouted || g!.points < G.COST.traits}>
          <b>Scout traits</b><small>{r.traitsScouted ? 'Scouted' : `${G.COST.traits} pts · potential, dev, trait`}</small>
        </button>
        {#if !r.promise}
          {#each Object.entries(G.PROMISES) as [k, v]}
            <button class="atile plain" disabled={G.promisesMade(g!) >= G.MAX_PROMISES} onclick={() => { if (g) flash(G.makePromise(g, r, k as G.PromiseKind)) }}>
              <b>Promise {v.name.toLowerCase()}</b>
              <small>{G.promisesMade(g!) >= G.MAX_PROMISES ? `All ${G.MAX_PROMISES} promises made` : `+${v.interest} interest · he expects ${Math.round(v.share * 100)}% of snaps as a freshman`}</small>
            </button>
          {/each}
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

{#if !g}
  <main class="setup">
    <div class="brand big">PIXEL <b>FOOTBALL</b> <span>Manager</span></div>
    <h1>Pick your program</h1>
    <p class="muted">Higher prestige recruits easier. Lower prestige is a longer climb. Conferences aren't equal: the power conference is stacked, and small schools are a rebuild.</p>
    <div class="confgrid">
      {#each confOrder as c}
        {@const conf = G.SCHOOL_LIST[c * 8].conf}
        {@const members = G.SCHOOL_LIST.filter(s => s.conf === conf)}
        <section class="card">
          <h3>{conf}</h3>
          <div class="tierline"><span class="tag tier{c}">{G.CONF_TIERS[c]}</span><span class="muted small">Avg prestige {(members.reduce((n, s) => n + s.prestige, 0) / members.length).toFixed(1)}</span></div>
          {#each G.SCHOOL_LIST.filter(s => s.conf === conf).sort((a, b) => b.prestige - a.prestige) as s}
            <button class="pick" onclick={() => start(s.i)}>
              <span class="badge md" style="--c:{s.color}">{s.school.slice(0, 3).toUpperCase()}</span>
              <span class="grow"><b>{s.school}</b>{#if s.blueBlood} <span class="tag blueblood" title="Prestige never drops below {G.BLUE_BLOOD_FLOOR}. Bigger fans and boosters, tougher AD goals.">Blue blood</span>{/if}<small>{s.mascot}</small></span>
              <span class="stars">{starStr(Math.max(1, Math.round(s.prestige / 2)))}</span>
            </button>
          {/each}
        </section>
      {/each}
    </div>
  </main>
{:else if me && d && needs}
  <header class="top">
    <div class="brand">PIXEL <b>FOOTBALL</b></div>
    <span class="pagename">{TABS.find(x => x.k === tab)?.label}</span>
    <nav class="tabs">
      {#each TABS as t}
        <button class:on={tab === t.k} onclick={() => (tab = t.k)}>{t.label}</button>
      {/each}
    </nav>
  </header>

  <!-- Phones: a thumb-reach menu button instead of the top tab strip -->
  <button class="fab" onclick={() => (menuOpen = true)} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="navsheet">
    <span aria-hidden="true">☰</span>
  </button>
  {#if menuOpen}
    <div class="sheet-backdrop" onclick={(e) => e.target === e.currentTarget && (menuOpen = false)} role="presentation">
      <div class="sheet" id="navsheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div class="grabber" aria-hidden="true"></div>
        <div class="sheetgrid">
          {#each TABS as t}
            <button class="sheetitem" class:on={tab === t.k} onclick={() => go(t.k)} aria-current={tab === t.k ? 'page' : undefined}>
              <span class="sicon" aria-hidden="true">{t.icon}</span><span>{t.label}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>
  {/if}

  <section class="teambar">
    <div class="tb-id">
      {@render badge(me, 'lg')}
      <div class="grow">
        <div class="tname">{me.school} {me.mascot}</div>
        <div class="muted">{g.year} · {weekLabel} · {g.confNames[me.conf]} · <button class="link inline" onclick={() => openEdit(me.id)}>Edit team</button></div>
      </div>
    </div>
    <div class="tb-stats">
      <div class="stat"><small>Rank</small><b>{rk(me.id) || 'NR'}</b></div>
      <div class="stat"><small>Record</small><b>{me.w}-{me.l}</b></div>
      <div class="stat"><small>Fans</small><b>{G.fanMood(fans)}</b><span class="meter fanmeter"><i style="width:{fans}%"></i></span></div>
      <div class="stat"><small>Prestige</small><b>{me.prestige.toFixed(1)}</b><span class="meter"><i style="width:{me.prestige * 10}%"></i></span></div>
      <div class="stat"><small>Roster</small><b>{me.roster.length}/{G.ROSTER_MAX}</b></div>
    </div>
  </section>

  <main>
    {#if tab === 'week'}
      <div class="layout">
        <div class="col">
          <section class="card">
            <div class="cardhead"><h3>To do</h3></div>
            <div class="todo">
              {#each todos as t}
                <button class="todoitem" class:urgent={t.urgent} onclick={() => (t.run ? t.run() : go(t.tab))}>
                  <span class="ticon" aria-hidden="true">{t.icon}</span>
                  <span class="grow"><b>{t.title}</b><small>{t.sub}</small></span>
                  <span class="chev" aria-hidden="true">▸</span>
                </button>
              {:else}
                <p class="muted small">Nothing needs you right now.</p>
              {/each}
            </div>
            <div class="quicklinks">
              {#each TABS.filter(x => x.k !== 'week' && x.k !== 'settings') as t}
                <button class="chip" onclick={() => go(t.k)}><span aria-hidden="true">{t.icon}</span>{t.label}</button>
              {/each}
            </div>
          </section>
          <section class="card matchup" class:gameday={g.phase === 'season' && mySpot}>
            {#if g.phase === 'season' && mySpot}<div class="ribbon" aria-hidden="true">GAME DAY</div>{/if}
            {#if g.phase === 'season' && weather && weather !== 'clear' && weather !== 'indoors'}<div class="wxfx {weather}" aria-hidden="true"></div>{/if}
            {#if g.phase === 'offseason'}
              <div class="eyebrow">Season complete</div>
              <h2>{G.finishLabel(g, me)}</h2>
              <p>Final record {me.w}-{me.l}.{#if g.champion !== null} National champion: <b>{g.teams[g.champion].school}</b>.{/if}</p>
              {#if portal}
                <div class="portalcall">
                  <div class="grow"><b>The transfer portal is open</b>
                    <div class="muted small">{portal.entries.length} players in it{myEntries.length ? `, ${myEntries.length} of them yours` : ''}. Sign transfers or win your players back before signing day.</div></div>
                  <button class="btn" onclick={() => (tab = 'portal')}>Open portal</button>
                </div>
              {/if}
              {#if g.poach?.length}
                <div class="portalcall poachcall">
                  <div class="grow"><b>📋 {g.poach.length === 1 ? 'One of your coordinators has' : 'Both coordinators have'} a head coaching offer</b>
                    <div class="muted small">Match the offer or let him go before signing day.</div></div>
                  <button class="btn" onclick={() => (tab = 'program')}>Program tab</button>
                </div>
              {/if}
              <p class="muted">On signing day the portal closes, seniors graduate, players develop and your commits and transfers join the roster. Players who played {G.REDSHIRT_GAMES} games or fewer redshirt and keep a year. Put up to {G.MAX_FOCUS} players on your offseason plan from My Team for extra growth.</p>
              <button class="btn primary block" onclick={() => { if (!G.startSigningDay(g!)) G.advanceOffseason(g!); sdPhase = 'pending' }}>Go to signing day</button>
            {:else if next && opp && myR && oppR}
              {#if mySpot}
                <div class="spotbanner"><span class="spotlogo">📺 Saturday Spotlight</span>
                  <span>{site === 'neutral' ? 'The show is live from the title game.' : `The show is live from ${G.team(g, next.home).school}.`} The whole country, and every recruit you've offered, is watching.</span></div>
              {/if}
              {#if next.type === 'bowl'}
                {@const b = G.BOWLS[next.bowl ?? 0]}
                <div class="bowlbanner"><span class="bowlname">{b.icon} {b.name}</span><span>{b.tradition}</span></div>
              {:else if rivalryAt(next)}
                {@const rv = rivalryAt(next)!}
                {@const tr = G.TROPHIES[rv.trophy]}
                <div class="bowlbanner rivalbanner"><span class="bowlname">{tr.icon} Rivalry Week · Battle for {G.trophyName(rv)}</span>
                  <span>{rv.holder === g.user ? `You hold it${rv.streak > 1 ? `, ${rv.streak} years running` : ''}. Don't give it back.` : `${G.team(g, rv.holder).school} has it${rv.streak > 1 ? ` (${rv.streak} straight)` : ''}. Go take it.`} {G.seriesText(g, rv, g.user)}.</span>
                  <span class="rivalnote">Throw out the records: the underdog always plays up in this one.</span></div>
              {:else if next.seeds}
                <div class="bowlbanner playoff"><span class="bowlname">🏆 {typeTag[next.type]}</span>
                  <span>#{next.home === g.user ? next.seeds[0] : next.seeds[1]} seed vs #{next.home === g.user ? next.seeds[1] : next.seeds[0]} seed. Win or go home.</span></div>
              {/if}
              <div class="eyebrow">{weekLabel} · <span class:cupcake={next.type === 'cupcake'}>{gameTag(next)}</span> · {SITE_LABEL[site]}</div>
              <div class="score teamtint" style="--lc:{me.color}; --rc:{opp.color}">
                <div class="side">
                  {@render badge(me, 'lg')}
                  <div class="sname"><span class="rk">{rk(me.id)}</span>{me.school}</div>
                  <div class="muted">{me.w}-{me.l}</div>
                  {#if site !== 'neutral'}<span class="sitetag" class:home={site === 'home'}>{site === 'home' ? 'Home' : 'Away'}</span>{/if}
                </div>
                <div class="nums">
                  <b>{Math.round(myOvr)}</b><span>vs</span><b class="them">{Math.round(oppOvr)}</b>
                  <small>Team rating</small>
                </div>
                <div class="side">
                  {@render badge(opp, 'lg')}
                  <div class="sname"><span class="rk">{rk(opp.id)}</span>{opp.school}</div>
                  <div class="muted">{opp.conf >= 0 ? `${opp.w}-${opp.l}` : 'Cupcake'}</div>
                  {#if site !== 'neutral'}<span class="sitetag" class:home={site === 'away'}>{site === 'away' ? 'Home' : 'Away'}</span>{/if}
                </div>
              </div>
              <div class="prob"><i style="width:{prob * 100}%"></i></div>
              <div class="problabels"><span>{Math.round(prob * 100)}% win</span><span>{100 - Math.round(prob * 100)}%</span></div>
              <div class="seg">
                {#each ROT as r}<button class:on={g.rotation === r.v} onclick={() => (g!.rotation = r.v)}>{r.name}</button>{/each}
              </div>
              {#if g.rotation === 'rotate'}
                <div class="rotateat">
                  <span>Sub in when up by</span>
                  <button aria-label="Lower" onclick={() => setRotateAt(G.rotateAtOf(g!) - 1)}>−</button>
                  <input type="number" min="1" max="60" value={G.rotateAtOf(g)} onchange={e => setRotateAt(+e.currentTarget.value)} aria-label="Points ahead to sub in the bench" />
                  <button aria-label="Raise" onclick={() => setRotateAt(G.rotateAtOf(g!) + 1)}>+</button>
                  <span>pts</span>
                </div>
              {/if}
              <p class="muted small">{ROT.find(r => r.v === g!.rotation)?.note()}</p>
              {#if practicePlan}
                <div class="practice">
                  <span class="grow small">🏋 <b>Practice:</b> {G.practicePlanned(g) ? `${G.PRACTICE[practicePlan.intensity].name}${practicePlan.group ? ` · ${practicePlan.group} group` : ' · no focus group'}` : 'not planned (Normal, no focus group)'}</span>
                  <button class="btn sm" onclick={openPractice}>{G.practicePlanned(g) ? 'Change' : 'Plan practice'}</button>
                </div>
              {/if}
              <p class="sitenote {site}">
                {#if site === 'home'}Home game. Your crowd lifts your offense and makes it harder on theirs.{#if g.facilities?.stadium} Your stadium upgrades make it louder.{/if}
                {:else if site === 'away'}Road game. Their crowd is on their side, so expect a tougher day.
                {:else}Neutral site. No home crowd for either team.{/if}
              </p>
              {#if weather}<p class="wxnote wx-{weather}"><span class="wxicon">{G.WEATHER_TEXT[weather].icon}</span><b>{G.WEATHER_TEXT[weather].name}.</b> {G.WEATHER_TEXT[weather].note}</p>{/if}
              {#if site === 'home'}<p class="muted small">Fans: {G.fanMood(fans).toLowerCase()}. {fans >= 65 ? 'Expect a packed, loud house.' : fans < 35 ? 'Expect empty seats and a quiet crowd.' : 'A decent crowd should show up.'}</p>{/if}
              {#if mySpot}<p class="spotnote">Win and you climb the poll, your recruits get excited and your fans go wild. Lose and everyone sees it.</p>
              {:else if spot}<p class="muted small">This week's Spotlight: <b>{rk(spot.away)}{G.team(g, spot.away).school}</b> at <b>{rk(spot.home)}{G.team(g, spot.home).school}</b>.</p>{/if}
              {#if next.type === 'cupcake'}<p class="hint">Cupcake week. Good time to get your bench real snaps.</p>{/if}
              {#if g.rotation !== 'starters' && noBackup.length}<p class="muted small">No backup at {noBackup.join(', ')}, so those starters stay in.</p>{/if}
              {#if scout}
                <div class="gameplan">
                  <div class="gp-head"><h4>Game plan</h4></div>
                  <div class="scout">
                    <div><small>Scouting their offense</small><b>{scout.offense}</b></div>
                    <div><small>Scouting their defense</small><b>{scout.defense}</b></div>
                  </div>
                  <div class="gp-row"><span class="muted small">Offense</span>
                    <input class="lean" type="range" min={G.LEAN_MIN} max={G.LEAN_MAX} step={G.LEAN_STEP} value={plan.off}
                      oninput={(e) => setPlan('off', +e.currentTarget.value)} aria-label="Offense: pass to run" />
                    <div class="leanlabels"><span>Pass-heavy</span><b>{offText(plan.off)}</b><span>Run-heavy</span></div></div>
                  <div class="gp-row"><span class="muted small">Defense</span>
                    <input class="lean def" type="range" min={G.LEAN_MIN} max={G.LEAN_MAX} step={G.LEAN_STEP} value={plan.def}
                      oninput={(e) => setPlan('def', +e.currentTarget.value)} aria-label="Defense: stop the pass to stop the run" />
                    <div class="leanlabels"><span>Stop the pass</span><b>{defText(plan.def)}</b><span>Stop the run</span></div></div>
                  <p class="muted small">Lean into what your team does well and where they're weak, and set your defense for what you think they'll call. Coaches mix it up, so it's never certain.</p>
                </div>
              {/if}
              {#if over}
                <div class="portalcall">
                  <div class="grow"><b>📋 Finalize your roster</b>
                    <div class="muted small">You're at {me.roster.length}/{G.ROSTER_MAX}. Cut {over} player{over > 1 ? 's' : ''} before kickoff.</div></div>
                  <button class="btn" onclick={() => (tab = 'team')}>My Team</button>
                </div>
              {/if}
              <div class="two playrow">
                <button class="btn block" disabled={over > 0} onclick={watchGame}>📺 Watch it live</button>
                <button class="btn primary block" disabled={over > 0} onclick={sim}>Play week {g.week}</button>
              </div>
            {:else}
              <div class="eyebrow">{weekLabel}</div>
              <h2>No game for you this week</h2>
              <p class="muted">{g.week > G.REGULAR_WEEKS ? 'Your season is done. Sim to watch the bowls and the playoff play out.' : 'Sim the week to see the results.'}</p>
              <button class="btn primary block" onclick={sim}>Sim week</button>
            {/if}
          </section>
        </div>
        <div class="col">
          {#if g.lastRecap}
            {@const rc = g.lastRecap}
            {@const ro = rc.result ? G.team(g, rc.result.opp) : null}
            <section class="card">
              <div class="cardhead"><h3>Last week <small class="muted">{rc.label}</small></h3></div>
              {#if rc.result && ro}
                <div class="lastgame" class:win={rc.result.win}>
                  <span class="wl">{rc.result.win ? 'W' : 'L'}</span>
                  <span class="grow">{rc.result.my}–{rc.result.their} {rc.result.home ? 'vs' : 'at'} <b>{ro.school}</b></span>
                  {@render badge(ro, 'sm')}
                </div>
              {/if}
              {#if rc.lines.length}
                <ul class="recap-lines">
                  {#each rc.lines.slice(0, 8) as l}<li class={l.kind}><span class="ico">{RECAP_ICON[l.kind]}</span>{l.text}</li>{/each}
                </ul>
                {#if rc.lines.length > 8}<p class="muted small">+{rc.lines.length - 8} more</p>{/if}
              {:else}<p class="muted small">A quiet week.</p>{/if}
            </section>
          {/if}
          <section class="card">
            <div class="cardhead"><h3>Around the league</h3></div>
            <ul class="newsfeed">
              {#each g.news.slice(0, 10) as n}<li>{n}</li>{:else}<li class="muted">No news yet.</li>{/each}
            </ul>
          </section>
        </div>
      </div>

    {:else if tab === 'team'}
      <div class="layout">
        <div class="col">
          {#if playerSel !== null && me.roster.some(x => x.id === playerSel)}
            {@const sp = me.roster.find(x => x.id === playerSel)!}
            {#key sp.id}<section class="card pcard cardin">{@render playerCard(sp, starterIds.has(sp.id))}</section>{/key}
          {/if}
          {#if !(playerSel !== null && me.roster.some(x => x.id === playerSel))}
            <section class="card">
              <div class="cardhead"><h3>Roster</h3></div>
              <div class="rostersum">
                <div class="stat"><b class:hot={over > 0}>{me.roster.length}<small>/{G.ROSTER_MAX}</small></b><small>Players</small></div>
                <div class="stat"><b class:hot={hurtStarters.length > 0}>{me.roster.filter(p => p.inj).length}</b><small>Injured</small></div>
                <div class="stat"><b>{g.focus.length}<small>/{G.MAX_FOCUS}</small></b><small>In training</small></div>
                <div class="stat"><b class:hot={atRisk > 0}>{atRisk}</b><small>Unhappy</small></div>
              </div>
              {#if hurtStarters.length}<p class="muted small">Hurt starters: {hurtStarters.map(p => `${p.pos} ${p.last} (${p.inj} wk)`).join(', ')}.</p>{/if}
              <p class="muted small">Tap a player to see his card, train him or change who starts.</p>
            </section>
          {/if}
          {#if over}
            <section class="card">
              <div class="cardhead"><h3>Finalize your roster</h3></div>
              <p class="muted small">You signed {over} more than the {G.ROSTER_MAX}-man limit. Open a player's card and cut him, or let the staff cut your lowest-rated players with depth behind them. You can't play week {g.week} until you're at {G.ROSTER_MAX}.</p>
              <button class="btn primary block" onclick={autoCut}>Auto-cut {over} player{over > 1 ? 's' : ''}</button>
            </section>
          {/if}
          {#if preseason || pre?.spring || pre?.camp}
            <section class="card">
              <div class="cardhead"><h3>Preseason</h3></div>
              <h4>🌱 Spring game</h4>
              {#if pre?.spring}
                <p class="small"><b>Blue {pre.spring.score[0]}, White {pre.spring.score[1]}</b></p>
                <ul class="recap-lines">{#each pre.spring.lines as l}<li>{l}</li>{/each}</ul>
              {:else if preseason}
                <p class="muted small">A scrimmage for the fans. Everyone off the starting lineup gets real reps and grows a little, and a couple of them stand out. Play it before you decide who to cut.</p>
                <button class="btn block" onclick={spring}>Play the spring game</button>
              {/if}
              <h4>⛺ Training camp</h4>
              {#if pre?.camp}
                <ul class="recap-lines">{#each pre.camp.lines as l}<li>{l}</li>{/each}</ul>
              {:else if preseason}
                <p class="muted small">Everyone grows. Pick up to {G.CAMP_FOCUS} position groups for extra work. When a backup is within {G.BATTLE_GAP} OVR of a starter, they battle for the job, and the winner gets +1.</p>
                <div class="chips">
                  {#each G.POSITIONS as pos}
                    <button class="chip" class:on={campFocus.includes(pos)} aria-pressed={campFocus.includes(pos)} onclick={() => toggleCamp(pos)}>{pos}</button>
                  {/each}
                </div>
                <button class="btn primary block" onclick={camp}>Run camp{campFocus.length ? ` (${campFocus.join(', ')})` : ''}</button>
              {/if}
            </section>
          {/if}
        </div>
        <div class="col">
          <section class="card flush">
            <div class="cardhead">
              <h3>Starting lineup</h3>
              <button class="btn sm" onclick={() => G.autoLineup(g!)}>Auto set</button>
            </div>
            {#if swapFrom !== null}
              {@const sp = me.roster.find(x => x.id === swapFrom)}
              <div class="hint inset swaphint"><span class="grow">Tap the {sp?.pos} starter {sp ? `${sp.first[0]}. ${sp.last}` : ''} replaces.</span><button class="btn sm" onclick={() => (swapFrom = null)}>Cancel</button></div>
            {/if}
            {#each lineup as slot}
              {#if slot.p}
                {@render playerRow(slot.p, slot.pos, true)}
              {:else}
                <div class="prow empty"><span class="pill {slot.pos}">{slot.pos}</span><span class="muted">Empty. An emergency walk-on ({G.EMERGENCY_OVR}) plays here.</span></div>
              {/if}
            {/each}
            <div class="cardhead sub">
              <h3>Bench <small class="muted">{bench.length}/{G.BENCH_MAX}</small></h3>
              {#if noBackup.length}<span class="muted small">No backup: {noBackup.join(', ')}</span>{/if}
            </div>
            {#each bench as p}{@render playerRow(p, p.pos, false)}{/each}
            {#each Array(openBench) as _, i}
              <div class="prow empty">
                <span class="pill none">BN</span>
                <span class="muted grow">Open bench spot</span>
                {#if i === 0}
                  <select bind:value={walkPos}>{#each G.POSITIONS as p}<option>{p}</option>{/each}</select>
                  <button class="btn sm" onclick={() => G.addWalkOn(g!, walkPos)}>Add walk-on</button>
                {/if}
              </div>
            {/each}
            <p class="muted small pad">Training: {g.focus.length}/{G.MAX_FOCUS}. Players in training improve a little every week. Recruiting fills open spots on signing day, and you can oversign by up to {G.OVERSIGN_MAX} and cut down before week 1.</p>
          </section>
        </div>
      </div>

    {:else if tab === 'recruits'}
      <section class="card rhq">
        <div class="rhq-stats">
          <div class="stat"><b>{recruitingOpen ? g.points : 0}<small>/{G.weeklyPoints(g)}</small></b><small>Points this week</small><span class="meter"><i style="width:{recruitingOpen ? g.points / G.weeklyPoints(g) * 100 : 0}%"></i></span></div>
          <div class="stat"><b>{offers}<small>/{G.MAX_OFFERS}</small></b><small>Open offers</small><span class="meter"><i style="width:{offers / G.MAX_OFFERS * 100}%"></i></span></div>
          <div class="stat"><b>{needs.commits}</b><small>Commits</small></div>
          <div class="stat"><b class:hot={room <= 0}>{spotsStat(needs.open).n}</b><small>{spotsStat(needs.open).label}</small></div>
          <div class="stat"><b>{weeksLeft}</b><small>{weeksLeft === 1 ? 'Week left' : 'Weeks left'}</small></div>
        </div>
        {#if !recruitingOpen}<p class="hint">Recruiting is closed until next season.</p>{/if}
        {#if classPlan}
          <div class="classplan">
            <div><span class="eyebrow">Class plan</span>
              <span class="small">{classPlan.commits} committed · {classPlan.live} live offer{classPlan.live === 1 ? '' : 's'}{classPlan.top3 ? ` (${classPlan.top3} in a top 3)` : ''} · {classPlan.open < 0 ? `${-classPlan.open} oversigned (up to ${G.OVERSIGN_MAX})` : `${classPlan.open} open spot${classPlan.open === 1 ? '' : 's'}`}</span></div>
            {#if classPlan.short.length}
              <div class="shortlist">
                {#each classPlan.short as x}
                  <button class="chip" class:need={x.offers < x.need} onclick={() => (posFilter = x.pos)}>
                    <span class="pill {x.pos}">{x.pos}</span> need {x.need} · {x.offers} offer{x.offers === 1 ? '' : 's'}
                  </button>
                {/each}
              </div>
            {:else}<span class="muted small">Every starting spot is covered for next season.</span>{/if}
            {#if classPlan.warn}
              <p class="hint">{classPlan.weeksLeft} week{classPlan.weeksLeft === 1 ? '' : 's'} left and you don't have enough offers out at {classPlan.short.filter(x => x.offers < x.need).map(x => x.pos).join(', ')}. Starting spots still empty after signing day go to walk-ons, and in the late signing period you can pick up leftover {G.LATE_MAX_STARS}★-and-under recruits.</p>
            {/if}
          </div>
        {/if}
        {@render positionGrid(posFilter, v => (posFilter = v), 'recruits')}
        {#if commitList.length}
          <div class="classrow">
            <span class="eyebrow">Your class</span>
            {#each commitList as r}<button class="commit" onclick={() => (selId = r.id)}><span class="pill {r.pos}">{r.pos}</span>{r.first[0]}. {r.last}<span class="stars">{'★'.repeat(r.stars)}</span></button>{/each}
          </div>
        {/if}
      </section>

      <div class="rlayout" class:single={!sel}>
        <section class="card flush">
          <div class="rtools">
            <div class="seg">
              {#each [['board', `My board ${boardCount}`], ['open', 'Available'], ['all', 'Everyone']] as [v, l]}
                <button class:on={rView === v} onclick={() => (rView = v as RView)}>{l}</button>
              {/each}
            </div>
            <div class="rselects">
              <select bind:value={starFilter} aria-label="Stars"><option value={0}>All stars</option>{#each [5, 4, 3, 2, 1] as s}<option value={s}>{s} star</option>{/each}</select>
              <select bind:value={scoutFilter} aria-label="Scouting">
                <option value="any">Any scouting</option><option value="none">OVR not scouted</option>
                <option value="ovr">OVR scouted</option><option value="traits">Traits scouted</option>
              </select>
              <select bind:value={rSort} aria-label="Sort">
                <option value="stars">Sort: Stars</option><option value="ovr">Sort: OVR</option>
                <option value="race">Sort: Your interest</option><option value="need">Sort: Fills a need</option>
              </select>
            </div>
          </div>
          {#if toScout.length}
            <div class="bulkscout">
              <span class="muted small grow">{toScout.length} recruit{toScout.length === 1 ? '' : 's'} here without a scouted OVR.{canScoutN < toScout.length ? ` Your ${g.points} points cover ${canScoutN}.` : ''}</span>
              <button class="btn sm" disabled={canScoutN === 0} onclick={scoutShown}>Scout OVR for {canScoutN === toScout.length ? `all ${canScoutN}` : canScoutN} · {canScoutN * G.COST.scout} pts</button>
            </div>
          {/if}
          {#if board.length === 0}
            <p class="muted pad">{rView === 'board' ? 'Nobody on your board yet. Follow or offer recruits from Available.' : 'No recruits match these filters.'}</p>
          {/if}
          <div class="rlist">
            {#each board as r (r.id)}
              {@const st = rStatus(r)}
              <button class="rrow {st.k}" class:sel={sel?.id === r.id} onclick={() => (selId = selId === r.id ? null : r.id)} aria-expanded={sel?.id === r.id}>
                <span class="pill {r.pos}" class:need={needs.need[r.pos] > 0}>{r.pos}</span>
                <Face id={r.id} color={recruitColor(r)} size="sm" />
                <span class="who">
                  <span class="pname">{#if r.followed}<span class="followstar" title="Following">★</span> {/if}{r.first} {r.last}{#if r.scouted && r.gem} <span title="Hidden gem">💎</span>{/if}</span>
                  <span class="stars">{starStr(r.stars)}</span>{#if r.traitsScouted}<span class="small muted"> · Pot {G.grade(r.pot)} · <span class="dev {r.dev}">{r.dev}</span>{#if r.trait} · {r.trait}{/if}</span>{/if}
                </span>
                <span class="rmini">
                  <span class="bar" class:ahead={!r.out && G.recruitRank(r) === 1}><i style="width:{Math.min(100, r.interest / 1.4)}%"></i></span>
                  <span class="rstat {st.k}">{st.text}</span>
                </span>
                <span class="nums"><b>{estRange(r)}</b><small>OVR</small></span>
                <span class="chev" aria-hidden="true">▸</span>
              </button>
              {#if sel?.id === r.id}<div class="rinline" transition:reveal>{@render recruitDetail(r)}</div>{/if}
            {/each}
          </div>
        </section>
        {#if sel}{#key sel.id}<aside class="card rside cardin">{@render recruitDetail(sel)}</aside>{/key}{/if}
      </div>

    {:else if tab === 'portal'}
      {#if !portal}
        <section class="card rhq">
          <h3>Transfer portal</h3>
          <p class="muted">The portal opens after the national title game and closes on signing day. Players who don't get the playing time they expected may enter. You can try to win them back, and sign players leaving other schools.</p>
        </section>
        <section class="card flush">
          <div class="cardhead"><h3>Playing time <small class="muted">{atRisk ? `${atRisk} at risk of leaving` : 'Nobody at risk'}</small></h3></div>
          <div class="scroll">
            <table>
              <thead><tr><th>Pos</th><th>Player</th><th class="r">OVR</th><th class="r">Snaps</th><th class="r">Expects</th><th>Mood</th></tr></thead>
              <tbody>
                {#each moods as { p, m } (p.id)}
                  <tr>
                    <td><span class="pill {p.pos}">{p.pos}</span></td>
                    <td><button class="link inline strong" onclick={() => { playerSel = p.id; tab = 'team' }}>{p.first} {p.last}</button> <span class="muted small">{G.yearLabel(p)}</span><div class="stars">{starStr(p.stars)}</div></td>
                    <td class="r">{Math.round(p.ovr)}</td>
                    <td class="r">{pct(m.share)}</td>
                    <td class="r">{pct(m.expect)}</td>
                    <td><span class="moodcell"><span class="bar" class:ahead={m.share >= m.expect}><i style="width:{m.score}%"></i></span><b class="mood-{m.mood.replace(' ', '-')}">{m.mood}</b></span></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <p class="muted small pad">Expectations grow with stars and class. Walk-ons expect nothing, and freshmen are patient. Use Rotate or Backups 2nd half on game day to get backups snaps.</p>
        </section>
      {:else}
        <section class="card rhq">
          <div class="rhq-stats">
            <div class="stat"><b>{portal.points}<small>/{G.PORTAL_POINTS}</small></b><small>Portal points</small><span class="meter"><i style="width:{portal.points / G.PORTAL_POINTS * 100}%"></i></span></div>
            <div class="stat"><b>{G.portalOffers(g)}<small>/{G.MAX_PORTAL_OFFERS}</small></b><small>Open offers</small><span class="meter"><i style="width:{G.portalOffers(g) / G.MAX_PORTAL_OFFERS * 100}%"></i></span></div>
            <div class="stat"><b>{G.portalSigned(g)}<small>/{G.MAX_TRANSFERS}</small></b><small>Transfers</small></div>
            <div class="stat"><b class:hot={room <= 0}>{spotsStat(needs.open).n}</b><small>{spotsStat(needs.open).label}</small></div>
            <div class="stat"><b>{myEntries.filter(e => e.to !== g!.user).length}</b><small>Yours leaving</small></div>
          </div>
          <p class="hint">Points don't refill. The portal closes on signing day: anyone you haven't signed goes to his top rival, and that includes your own players unless you win them back.</p>
          {@render positionGrid(pPos, v => (pPos = v), 'transfers')}
          {#if transferList.length}
            <div class="classrow">
              <span class="eyebrow">Your transfers</span>
              {#each transferList as e}<button class="commit" onclick={() => (pSelId = e.p.id)}><span class="pill {e.p.pos}">{e.p.pos}</span>{e.p.first[0]}. {e.p.last}<span class="stars">{'★'.repeat(e.p.stars)}</span></button>{/each}
            </div>
          {/if}
          {#if myEntries.length}
            <div class="classrow">
              <span class="eyebrow">Your players in the portal</span>
              {#each myEntries as e}{@const st = pStatus(e)}<button class="commit {st.k}" onclick={() => { pSelId = e.p.id; pView = 'board' }}><span class="pill {e.p.pos}">{e.p.pos}</span>{e.p.first[0]}. {e.p.last}<span class="rstat {st.k}">{st.text}</span></button>{/each}
            </div>
          {/if}
        </section>

        <div class="rlayout" class:single={!pSel}>
          <section class="card flush">
            <div class="rtools">
              <div class="seg">
                {#each [['board', `My board ${pBoardCount}`], ['open', 'Available'], ['all', 'Everyone']] as [v, l]}
                  <button class:on={pView === v} onclick={() => (pView = v as RView)}>{l}</button>
                {/each}
              </div>
              <div class="rselects">
                <select bind:value={pStar} aria-label="Stars"><option value={0}>All stars</option>{#each [5, 4, 3, 2, 1] as s}<option value={s}>{s} star</option>{/each}</select>
                <select bind:value={pSort} aria-label="Sort">
                  <option value="stars">Sort: Stars</option><option value="ovr">Sort: OVR</option>
                  <option value="race">Sort: Your interest</option><option value="need">Sort: Fills a need</option>
                </select>
              </div>
            </div>
            {#if pList.length === 0}
              <p class="muted pad">{pView === 'board' ? 'Nobody on your board yet. Follow or offer players from Available.' : 'No players match these filters.'}</p>
            {/if}
            <div class="rlist">
              {#each pList as e (e.p.id)}
                {@const st = pStatus(e)}
                {@const from = G.team(g, e.from)}
                <button class="rrow {st.k}" class:sel={pSel?.p.id === e.p.id} onclick={() => (pSelId = pSelId === e.p.id ? null : e.p.id)} aria-expanded={pSel?.p.id === e.p.id}>
                  <span class="pill {e.p.pos}" class:need={needs.need[e.p.pos] > 0}>{e.p.pos}</span>
                  <Face id={e.p.id} color={from.color} year={e.p.year} size="sm" />
                  <span class="who">
                    <span class="pname">{#if e.followed}<span class="followstar" title="Following">★</span> {/if}{e.p.first} {e.p.last}</span>
                    <span class="psub"><span class="stars">{starStr(e.p.stars)}</span> · {e.from === g.user ? 'Yours' : from.abbr} · {G.yearLabel(e.p)}</span>
                  </span>
                  <span class="rmini">
                    <span class="bar" class:ahead={e.interest >= e.rival}><i style="width:{Math.min(100, e.interest / 1.4)}%"></i></span>
                    <span class="rstat {st.k}">{st.text}</span>
                  </span>
                  <span class="nums"><b>{Math.round(e.p.ovr)}</b><small>OVR</small></span>
                  <span class="chev" aria-hidden="true">▸</span>
                </button>
                {#if pSel?.p.id === e.p.id}<div class="rinline" transition:reveal>{@render portalDetail(e)}</div>{/if}
              {/each}
            </div>
          </section>
          {#if pSel}{#key pSel.p.id}<aside class="card rside cardin">{@render portalDetail(pSel)}</aside>{/key}{/if}
        </div>
      {/if}

    {:else if tab === 'program' && g.ad && g.staff && g.staffMarket}
      {@const ad = g.ad}
      <div class="layout">
        <div class="col">
          <section class="card rhq">
            <div class="cardhead0"><h3>Athletic director</h3><span class="muted small">{g.year} goals</span></div>
            {#each ad.goals as goal}
              {@const pr = G.goalProgress(g, goal)}
              <div class="adgoal" class:done={pr.done}>
                <span class="check">{pr.done ? '✓' : ''}</span>
                <div class="grow"><b>{goal.text}</b><div class="muted small">{pr.now}</div></div>
                <span class="rstat {pr.done ? 'lead' : 'cold'}">{pr.done ? (g.phase === 'offseason' ? 'Met' : 'On track') : g.phase === 'offseason' ? 'Missed' : 'Not yet'}</span>
              </div>
            {/each}
            <div class="hotseat">
              <span class="muted small">Hot seat</span>
              <span class="pips">{#each Array(G.AD_STRIKES) as _, i}<i class:on={i < ad.strikes}></i>{/each}</span>
              <span class="small">{ad.strikes === 0 ? 'Safe' : ad.strikes === G.AD_STRIKES - 1 ? 'One more bad season and you are fired' : `${ad.strikes} strike${ad.strikes > 1 ? 's' : ''}`}</span>
            </div>
            <p class="muted small">Each goal met adds {G.AD_PRESTIGE} prestige and {G.AD_POINTS} recruiting points a week next season{ad.bonus ? ` (this season: +${ad.bonus})` : ''}. Meet fewer than {G.AD_GOALS_TO_PASS} and you get a strike, unless you make the playoff. {G.AD_STRIKES} strikes in a row and you're fired.</p>
          </section>

          <section class="card">
            <div class="cardhead0"><h3>Fan base</h3><span class="fanmood">{G.fanMood(fans)}</span></div>
            <span class="meter wide fanmeter big"><i style="width:{fans}%"></i></span>
            <p class="muted small">Wins fill the stands, especially at home, against ranked teams and in the Spotlight. Losses drain them, and losing to a cupcake is a disaster. Each offseason fans settle toward what your prestige earns, and titles fire them up.</p>
            <ul class="fanfx small">
              <li>A louder home crowd ({fans >= 50 ? 'a bigger' : 'a smaller'} home edge than usual)</li>
              <li>More booster money on signing day</li>
              <li>Bigger interest swings from home game-day visits</li>
              <li>Stadium holds {G.stadiumSeats(g).toLocaleString()}. Stadium upgrades add seats.</li>
            </ul>
          </section>

          <section class="card flush">
            <div class="cardhead"><h3>Facilities</h3><span class="money">${(g.boosters ?? 0).toFixed(1)}M <small class="muted">from boosters</small></span></div>
            {#each G.FACILITY_LIST as f}
              {@const lvl = G.facilityLevel(g, f)}
              {@const cost = G.facilityCost(lvl)}
              <div class="facility">
                <div class="grow">
                  <b>{G.FACILITIES[f].name}</b>
                  <span class="lvl">{#each Array(G.FACILITY_MAX) as _, i}<i class:on={i < lvl}></i>{/each}</span>
                  <div class="muted small">{G.FACILITIES[f].does}.</div>
                </div>
                {#if lvl >= G.FACILITY_MAX}<span class="tag ok">Maxed</span>
                {:else}<button class="btn sm" class:primary={(g.boosters ?? 0) >= cost} disabled={(g.boosters ?? 0) < cost} onclick={() => upgrade(f)}>Upgrade ${cost}M</button>{/if}
              </div>
            {/each}
            <p class="muted small pad">Boosters pay out on signing day: more for wins, titles, AD goals met and players drafted. Upgrades are permanent.</p>
          </section>

          <section class="card flush">
            <div class="cardhead"><h3>Pro draft watch</h3><span class="muted small">Pipeline: {G.pipelinePicks(g)} picks in 3 drafts, +{Math.round(G.pipelineBoost(g) * 100)}% recruiting</span></div>
            {#each watch as w (w.p.id)}
              <div class="facility">
                <span class="pill {w.p.pos}">{w.p.pos}</span>
                <div class="grow"><b>{w.p.first} {w.p.last}</b> <span class="muted small">{G.yearLabel(w.p)} · {Math.round(w.p.ovr)} OVR</span>
                  {#if w.p.year === 3}<div class="small hot">Junior: {Math.round(G.EARLY_CHANCE * 100)}% chance he leaves early</div>{/if}</div>
                <span class="rstat lead">Round {w.round} · #{w.pick}</span>
              </div>
            {:else}
              <p class="muted small pad">Nobody projected yet. Seniors and juniors rated {G.EARLY_OVR}+ are draft candidates.</p>
            {/each}
            <p class="muted small pad">{G.DRAFT_ROUNDS} rounds of {G.DRAFT_PER_ROUND} on signing day. Each of your picks adds 3% recruiting interest for 3 years (up to 30%) and booster money.</p>
          </section>
        </div>
        <div class="col">
          <section class="card flush">
            <div class="cardhead"><h3>Coaching staff</h3>
              <span class="small" class:hot={pay > budget}>${pay.toFixed(1)}M of ${budget.toFixed(1)}M</span></div>
            <div class="pad0"><span class="meter wide"><i style="width:{Math.min(100, pay / budget * 100)}%"></i></span></div>
            {#each Object.keys(G.ROLES) as role}
              {@const c = g.staff.find(x => x.role === role)}
              {#if c}
                {@const offer = g.poach?.find(o => o.coachId === c.id)}
                {@render coachRow(c, false)}
                {#if offer}
                  {@const after = Math.round((pay - c.salary + offer.salary) * 10) / 10}
                  <div class="poach">
                    <b>📋 {G.team(g, offer.school).school} wants him as their head coach.</b>
                    <span class="small">Match the offer to keep him at ${offer.salary.toFixed(1)}M a year (staff would be ${after.toFixed(1)}M of ${budget.toFixed(1)}M). If you don't decide, he leaves on signing day.</span>
                    <div class="two">
                      <button class="btn" onclick={() => letGo(c.id)}>Let him go</button>
                      <button class="btn primary" disabled={after > budget + 1e-9} onclick={() => keepCoach(c.id)}>{after > budget + 1e-9 ? 'Over budget' : `Match: $${offer.salary.toFixed(1)}M`}</button>
                    </div>
                  </div>
                {/if}
                <p class="muted small roledoes">{G.ROLES[c.role].does}.</p>
              {:else}
                <div class="coach vacant"><span class="role">{G.ROLES[role as G.Role].short}</span><div class="grow"><b>Vacant</b><div class="muted small">Hire one below{G.canHire(g) ? '' : ' after the season'}. If it's still open on signing day, a position coach gets promoted.</div></div></div>
              {/if}
            {/each}
            <div class="cardhead sub"><h3>Coaches available</h3>
              <span class="muted small">{G.canHire(g) ? 'Hiring is open' : 'Hiring opens after the season'}</span></div>
            {#each g.staffMarket as c (c.id)}{@render coachRow(c, true)}{/each}
            <p class="muted small pad">Your budget grows with prestige. Hiring replaces the coach in that role, and he goes back on the market. New coaches show up every offseason.</p>
          </section>
        </div>
      </div>

    {:else if tab === 'schedule'}
      <section class="card flush">
        <div class="cardhead"><h3>{g.year} schedule</h3>
          <span class="muted small">{siteCount.home} home · {siteCount.away} away{siteCount.neutral ? ` · ${siteCount.neutral} neutral` : ''}</span></div>
        {#each g.schedule.filter(x => x.home === g!.user || x.away === g!.user).sort((a, b) => a.week - b.week) as gm}
          {@const o = oppOf(gm)}
          {@const res = result(gm)}
          {#snippet srowBody()}
            <span class="wk">Wk {gm.week}</span>
            {@render badge(o, 'sm')}
            <div class="grow"><b>{siteOf(gm) === 'away' ? 'at' : 'vs'} <span class="rk">{rk(o.id)}</span>{o.school}</b><div class="muted small"><span class="sitetag sm" class:home={siteOf(gm) === 'home'}>{SITE_LABEL[siteOf(gm)]}</span> {#if gm.played || gm.week === g!.week}<span title={G.WEATHER_TEXT[G.weatherOf(g!, gm)].name}>{G.WEATHER_TEXT[G.weatherOf(g!, gm)].icon}</span>{' '}{/if}{#if gm.spotlight || sameGame(spot, gm)}<span class="spotchip sm">📺 Spotlight</span>{' '}{/if}{gameTag(gm)}{gm.played && gm.rotation ? (gm.sub === 'half' ? ' · backups played 2nd half' : ` · bench in at +${gm.subAt ?? G.DEFAULT_ROTATE_AT}`) : ''}</div></div>
            {#if res}<span class="result" class:w={res.w}>{res.w ? 'W' : 'L'} {res.text}</span>{:else}<span class="muted small">Upcoming</span>{/if}
          {/snippet}
          {#if gm.log}
            <button class="srow clickable" class:current={gm.week === g.week && !gm.played} onclick={() => (viewGame = gm)} aria-label="Game log, week {gm.week}">{@render srowBody()}</button>
          {:else}
            <div class="srow" class:current={gm.week === g.week && !gm.played}>{@render srowBody()}</div>
          {/if}
        {/each}
      </section>

    {:else if tab === 'league'}
      {#if spot}
        <section class="card spotcard">
          <span class="spotlogo">📺 Saturday Spotlight · {weekLabel}</span>
          <div class="spotmatch">
            {@render badge(G.team(g, spot.away), 'md')}<b>{rk(spot.away)}{G.team(g, spot.away).school}</b>
            <span class="muted">at</span>
            {@render badge(G.team(g, spot.home), 'md')}<b>{rk(spot.home)}{G.team(g, spot.home).school}</b>
          </div>
          <span class="muted small">{G.WEATHER_TEXT[G.weatherOf(g, spot)].icon} {G.WEATHER_TEXT[G.weatherOf(g, spot)].name} · The winner gets a bump in the poll.</span>
        </section>
      {/if}
      {#if helmetNow || helmetWatch.length}
        <div class="postgrid">
          <section class="card flush">
            <div class="cardhead"><h3>🏈 {G.HELMET} Trophy</h3><span class="muted small">{helmetNow ? `${g.year} winner` : 'Watch list · awarded after title week'}</span></div>
            {#if helmetNow}
              <div class="helmetwin">{@render badge(G.team(g, helmetNow.team), 'md')}<div><b>{helmetNow.pos} {helmetNow.name}</b><div class="muted small">{G.team(g, helmetNow.team).school} · {helmetNow.line}</div></div></div>
              {#each helmetNow.finalists as f}<div class="hrow muted small"><span>Finalist</span><b>{f.pos} {f.name}</b><span>{G.team(g, f.team).abbr} · {f.line}</span></div>{/each}
            {:else}
              {#each helmetWatch as x, i}<div class="hrow" class:me={x.team.id === g.user}><span class="rnum">{i + 1}</span><b>{x.p.pos} {x.p.first} {x.p.last}</b><span class="muted small">{x.team.abbr} · {G.statLine(x.p)}</span></div>{/each}
            {/if}
          </section>
        </div>
      {/if}
      <div class="ranklayout">
        <section class="card flush">
          <div class="cardhead">
            <h3>National rankings <small class="muted">{pollTitle}</small></h3>
            <button class="btn sm" onclick={() => (showAllRanks = !showAllRanks)}>{showAllRanks ? `Top ${G.TOP_N}` : `All ${ranks.length}`}</button>
          </div>
          <div class="scroll">
            <table class="poll">
              <thead><tr><th class="r">#</th><th></th><th>Team</th><th class="r">Record</th><th class="r" title="Strength of schedule rank, 1 is hardest">SOS</th><th class="hide-sm">Conf</th><th class="r">Score</th></tr></thead>
              <tbody>
                {#each ranks.filter(r => showAllRanks || r.rank <= G.TOP_N || r.team.id === g!.user) as r (r.team.id)}
                  {@const mv = r.prev === null ? 0 : r.prev - r.rank}
                  <tr class:me={r.team.id === g.user} class:unranked={r.rank > G.TOP_N}>
                    <td class="r rnum">{r.rank > G.TOP_N ? 'NR' : r.rank}</td>
                    <td class="mv {mv > 0 ? 'up' : mv < 0 ? 'down' : ''}">{mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : r.prev === null ? '' : '–'}</td>
                    <td><div class="tcell">{@render badge(r.team, 'sm')} <button class="link inline strong" onclick={() => openEdit(r.team.id)}>{r.team.school}</button>{#if r.team.champ}<span class="tag ok">Champs</span>{/if}</div></td>
                    <td class="r">{r.w}-{r.l}</td>
                    <td class="r">{pollWeek ? r.sosRank : '–'}</td>
                    <td class="small muted hide-sm">{g.confNames[r.team.conf]}</td>
                    <td class="r"><b>{r.score.toFixed(1)}</b></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <p class="muted small pad">
            Score blends win % ({G.RANK_WEIGHTS.winPct * 100}%), strength of schedule ({G.RANK_WEIGHTS.sos * 100}%) and conference strength ({G.RANK_WEIGHTS.conf * 100}%).
            Strength of schedule is your opponents' record (2/3) and their opponents' record (1/3), and cupcakes drag it down.
            Before week 1 the poll is prestige, and that fades as games are played. Conference champions make the playoff, seeded by this ranking.
          </p>
        </section>

        <section class="card flush">
          <div class="cardhead"><h3>Conference strength</h3></div>
          {#each [...confRanks].sort((a, b) => a.rank - b.rank) as c}
            <div class="confrow" class:me={c.conf === me.conf}>
              <span class="rnum">{c.rank}</span>
              <div class="grow">
                <b>{c.name}</b>
                <div class="muted small">Prestige {c.prestige.toFixed(1)} · Non-conference {c.ncW}-{c.ncL}</div>
                <span class="meter wide"><i style="width:{c.strength * 100}%"></i></span>
              </div>
              <b class="cscore">{(c.strength * 100).toFixed(0)}</b>
            </div>
          {/each}
          <p class="muted small pad">Starts as the average prestige of its schools. Non-conference results take over as the season goes on.</p>
        </section>
      </div>

      <div class="grid2">
        {#each [0, 1, 2, 3] as c}
          <section class="card flush">
            <div class="cardhead"><h3>{g.confNames[c]}</h3></div>
            <table>
              <thead><tr><th>#</th><th>Team</th><th class="r">Conf</th><th class="r">All</th><th class="r">Prestige</th></tr></thead>
              <tbody>
                {#each G.confStandings(g, c) as t, i}
                  <tr class:me={t.id === g.user}>
                    <td>{i + 1}</td>
                    <td><div class="tcell">{@render badge(t, 'sm')} <button class="link inline strong" onclick={() => openEdit(t.id)}><span class="rk">{rk(t.id)}</span>{t.school}</button>{#if t.champ}<span class="tag ok">Champs</span>{:else if t.confChamp}<span class="tag">Conf champs</span>{/if}</div></td>
                    <td class="r">{t.cw}-{t.cl}</td><td class="r">{t.w}-{t.l}</td><td class="r">{t.prestige.toFixed(1)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </section>
        {/each}
        <section class="card flush">
          <div class="cardhead"><h3>{G.CUPCAKE_CONF}</h3><span class="muted small">1★ schools · every game is against FBS</span></div>
          <table>
            <thead><tr><th>#</th><th>Team</th><th class="r">Record</th><th class="r">All-time</th></tr></thead>
            <tbody>
              {#each G.cupcakeStandings(g) as t, i}
                <tr>
                  <td>{i + 1}</td>
                  <td><div class="tcell">{@render badge(t, 'sm')} <button class="link inline strong" onclick={() => openEdit(t.id)}>{t.school}</button> <span class="muted small">{t.mascot}</span></div>
                    {#each t.upsets ?? [] as u}<div class="small hot">{u}</div>{/each}</td>
                  <td class="r">{t.w}-{t.l}</td>
                  <td class="r muted">{t.allTime ? `${t.allTime[0]}-${t.allTime[1]}` : '–'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
          <p class="muted small pad">Each cupcake plays 4 FBS teams in week 1 and 4 more in week 4. Wins over FBS teams show under the school.</p>
        </section>
      </div>

    {:else if tab === 'postseason' && proj}
      <section class="card rhq">
        <div class="cardhead0"><h3>{proj.projected ? 'Postseason projection' : g.phase === 'offseason' ? `${g.year} postseason` : 'The postseason field is set'}</h3>
          <span class="muted small">{proj.projected ? `If the season ended today · poll after ${G.lastPlayedWeek(g) ? `week ${G.lastPlayedWeek(g)}` : 'preseason'}` : 'Results fill in as games are played'}</span></div>
        <p class="myproj">{myProjection}</p>
        {#if proj.projected}<p class="muted small">Each conference's leader takes its automatic spot as projected champion (C). The poll fills the other playoff spots and the bowls, among teams on pace for {6}+ wins. The real field is picked after conference title week.</p>{/if}
      </section>
      <div class="postgrid">
        <section class="card flush bracketcard">
          <div class="cardhead"><h3>{proj.projected ? 'Projected playoff' : 'Playoff'}</h3><span class="muted small">8 teams · seeded by rank</span></div>
          <div class="bracket">
            {#each [['Quarterfinals', proj.quarters], ['Semifinals', proj.projected ? [] : semis], ['Title game', !proj.projected && finalGame ? [finalGame] : []]] as [label, games]}
              <div class="round"><span class="eyebrow">{label}</span>
                <div class="rgames">{#each games as Game[] as x}{@render bracketGame(x, proj.champs)}{:else}<div class="bgame tbd muted small">To be decided</div>{/each}</div></div>
            {/each}
          </div>
        </section>
        <section class="card flush">
          <div class="cardhead"><h3>{proj.projected ? 'Projected bowls' : 'Bowl games'}</h3></div>
          {#each proj.bowls as x}
            {@const b = G.BOWLS[x.bowl ?? 0]}
            {@const h = G.team(g, x.home)}
            {@const a = G.team(g, x.away)}
            <div class="bowlrow" class:me={x.home === g.user || x.away === g.user}>
              <span class="bowlicon">{b.icon}</span>
              <div class="grow"><b>{b.name}</b><div class="small">
                <span class:win={x.played && x.hs! > x.as!}>{rk(h.id)}{h.school} ({proj.projected ? `on pace for ${G.projectedWins(g, h)}-${12 - G.projectedWins(g, h)}` : `${h.w}-${h.l}`}){x.played ? ` ${x.hs}` : ''}</span> vs
                <span class:win={x.played && x.as! > x.hs!}>{rk(a.id)}{a.school} ({proj.projected ? `on pace for ${G.projectedWins(g, a)}-${12 - G.projectedWins(g, a)}` : `${a.w}-${a.l}`}){x.played ? ` ${x.as}` : ''}</span></div></div>
            </div>
          {:else}
            <p class="muted pad">Not enough teams on pace for 6 wins yet.</p>
          {/each}
        </section>
        <section class="card flush">
          <div class="cardhead"><h3>On the bubble</h3></div>
          <div class="bubblehead eyebrow">First teams out of the playoff</div>
          {#each proj.firstOut as t, i}
            <div class="hrow" class:me={t.id === g.user}><span class="rnum">{i + 1}</span><b>{rk(t.id)}{t.school}</b><span class="muted small">{t.w}-{t.l} · {g.confNames[t.conf]}</span></div>
          {/each}
          {#if proj.projected && proj.bowlBubble.length}
            <div class="bubblehead eyebrow">Bowl bubble</div>
            {#each proj.bowlBubble as t}
              <div class="hrow" class:me={t.id === g.user}><span></span><b>{t.school}</b><span class="muted small">{t.w}-{t.l} · on pace for {G.projectedWins(g, t)} wins</span></div>
            {/each}
          {/if}
        </section>
      </div>

    {:else if tab === 'history'}
      {#if myRivalry}
        {@const rv = myRivalry.r}
        {@const tr = G.TROPHIES[rv.trophy]}
        {@const foe = G.team(g, myRivalry.rival)}
        <section class="card rivalcard">
          <div class="trophy" class:mine={rv.holder === g.user} aria-hidden="true">{tr.icon}</div>
          <div class="grow">
            <div class="eyebrow">Your rivalry · Week {G.RIVALRY_WEEK}</div>
            <h3>The {tr.name}</h3>
            <div class="rivalvs">{@render badge(me, 'sm')} vs {@render badge(foe, 'sm')} <b>{foe.school} {foe.mascot}</b></div>
            <p class="small">{rv.holder === g.user ? `It's in your trophy case${rv.streak > 1 ? `: ${rv.streak} straight` : ''}.` : `${foe.school} holds it${rv.streak > 1 ? `: ${rv.streak} straight` : ''}.`} {G.seriesText(g, rv, g.user)}.
              {#if rv.last}Last game ({rv.last.year}): {G.team(g, rv.last.winner).school} won {rv.last.score}.{/if}</p>
          </div>
        </section>
      {/if}
      {#if G.recordBook(g)}
        {@const book = G.recordBook(g)!}
        <section class="card flush">
          <div class="cardhead"><h3>📖 {me.school} record book</h3></div>
          <div class="scroll">
            <table>
              <thead><tr><th></th><th>Single season</th><th class="r"></th><th>Career</th><th class="r"></th></tr></thead>
              <tbody>
                {#each G.RECORD_STATS as st}
                  {@const a = book.season[st.k]}
                  {@const b = book.career[st.k]}
                  <tr>
                    <th class="small">{st.name}</th>
                    <td class:me={me.roster.some(p => p.id === a.id)}><b>{a.pos} {a.name}</b> <span class="muted small">{a.years}</span></td><td class="r"><b>{a.v.toLocaleString()}</b></td>
                    <td class:me={me.roster.some(p => p.id === b.id)}><b>{b.pos} {b.name}</b> <span class="muted small">{b.years}</span></td><td class="r"><b>{b.v.toLocaleString()}</b></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <p class="muted small pad">Highlighted records belong to players on your roster now. New records make the weekly recap.</p>
        </section>
      {/if}
      <section class="card flush">
        <div class="cardhead"><h3>Program history</h3></div>
        {#if g.history.length === 0}<p class="muted pad">Finish a season to start your history.</p>{/if}
        {#each g.history as h}
          <div class="srow"><span class="wk">{h.year}</span><b class="grow">{h.finish}</b><span>{h.record}</span><span class="muted small">Prestige {h.prestige}</span></div>
        {/each}
      </section>
      {#if g.rivalries?.length}
        <section class="card flush draftboard">
          <div class="cardhead"><h3>Trophy games</h3><span class="muted small">Played in week {G.RIVALRY_WEEK}</span></div>
          {#each g.rivalries as rv}
            {@const tr = G.TROPHIES[rv.trophy]}
            <div class="srow" class:current={rv.a === g.user || rv.b === g.user}><span class="wk">{tr.icon}</span>
              <div class="grow"><b>{tr.name}</b><div class="muted small">{G.team(g, rv.a).school} vs {G.team(g, rv.b).school} · series {Math.max(...rv.wins)}-{Math.min(...rv.wins)}</div></div>
              <span class="muted small">Held by</span>{@render badge(G.team(g, rv.holder), 'sm')}</div>
          {/each}
        </section>
      {/if}
      {#if g.awards?.length}
        <section class="card flush draftboard">
          <div class="cardhead"><h3>🏈 {G.HELMET} winners</h3></div>
          {#each g.awards as a}
            <div class="srow" class:current={a.team === g.user}><span class="wk">{a.year}</span>{@render badge(G.team(g, a.team), 'sm')}<div class="grow"><b>{a.pos} {a.name}</b><div class="muted small">{G.team(g, a.team).school} · {a.line}</div></div></div>
          {/each}
        </section>
      {/if}
      {#if g.drafts?.length}
        {@const d = g.drafts[Math.min(draftYear, g.drafts.length - 1)]}
        <section class="card flush draftboard">
          <div class="cardhead"><h3>Pro draft</h3>
            <select bind:value={draftYear} aria-label="Draft year">{#each g.drafts as x, i}<option value={i}>{x.year + 1} draft · {x.picks.filter(p => p.team === g!.user).length} yours</option>{/each}</select></div>
          <div class="scroll">
            <table>
              <thead><tr><th class="r">Pick</th><th>Rd</th><th>Player</th><th class="r">OVR</th><th>School</th></tr></thead>
              <tbody>
                {#each d.picks as x}
                  <tr class:me={x.team === g.user}>
                    <td class="r rnum">{x.pick}</td><td>{x.round}</td>
                    <td><span class="pill {x.pos}">{x.pos}</span> {x.name}{#if x.early} <span class="tag">Early</span>{/if}</td>
                    <td class="r">{x.ovr}</td>
                    <td><div class="tcell">{@render badge(g.teams[x.team], 'sm')} {g.teams[x.team].school}</div></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      {/if}
    {:else if tab === 'settings'}
      {@const st = G.settingsOf(g)}
      <div class="layout">
        <div class="col">
          <section class="card">
            <h3>Gameplay</h3>
            <h4>Recruiting difficulty</h4>
            <div class="seg">
              {#each [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] as [v, l]}
                <button class:on={st.difficulty === v} onclick={() => G.setSetting(g!, 'difficulty', v as any)}>{l}</button>
              {/each}
            </div>
            <p class="muted small">How much interest each recruiting point buys.</p>
            <h4>Injuries</h4>
            <div class="seg">
              {#each [['off', 'Off'], ['normal', 'Normal'], ['high', 'High']] as [v, l]}
                <button class:on={st.injuries === v} onclick={() => G.setSetting(g!, 'injuries', v as any)}>{l}</button>
              {/each}
            </div>
            <p class="muted small">High injuries make your bench choices matter more.</p>
          </section>
          <section class="card">
            <h3>Appearance</h3>
            <h4>Theme</h4>
            <div class="seg">
              {#each [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] as [v, l]}
                <button class:on={theme === v} onclick={() => (theme = v as any)}>{l}</button>
              {/each}
            </div>
            <h4>App</h4>
            {#if installed}
              <p class="muted small">You're playing the installed app. It works offline.</p>
            {:else if installEvt}
              <button class="btn primary" onclick={install}>Install app</button>
              <p class="muted small">Adds Pixel Football to your home screen or desktop. It opens in its own window and works offline.</p>
            {:else if isIOS}
              <p class="muted small">To install on iPhone or iPad, tap Share in Safari, then Add to Home Screen. It works offline once installed.</p>
            {:else}
              <p class="muted small">Your browser can install this as an app from its menu (look for Install or Add to Home Screen). Once it's loaded, it works offline.</p>
            {/if}
          </section>
          <section class="card">
            <h3>Save</h3>
            <p class="muted small">Your career saves in this browser automatically. Copy it to back it up or move it to another device.</p>
            <button class="btn" onclick={copySave}>Copy save</button>
            <h4>Load a save</h4>
            <textarea bind:value={pasteText} rows="3" placeholder="Paste a copied save here"></textarea>
            <button class="btn" disabled={!pasteText.trim()} onclick={loadSave}>Load save</button>
            <h4>Start over</h4>
            <button class="btn danger" onclick={reset}>{confirmReset ? 'Click again to wipe this career' : 'New career'}</button>
          </section>
        </div>
        <div class="col">
          <section class="card flush">
            <div class="cardhead"><h3>Teams and conferences</h3></div>
            <p class="muted small pad">Rename any school or conference. Moving a school to another conference is only possible before week 1 of a season.</p>
            {#each [0, 1, 2, 3] as c}
              <div class="confedit">
                <input class="confname" value={g.confNames[c]} onchange={(e) => G.renameConf(g!, c, (e.currentTarget as HTMLInputElement).value)} aria-label="Conference name" />
                {#each g.teams.filter(t => t.conf === c) as t}
                  <button class="erow" onclick={() => openEdit(t.id)}>
                    {@render badge(t, 'sm')}
                    <span class="grow"><b>{t.school}</b> <span class="muted">{t.mascot}</span></span>
                    <span class="muted small">Edit</span>
                  </button>
                {/each}
              </div>
            {/each}
          </section>
        </div>
      </div>
    {/if}
  </main>

  {#if watching}
    <Gamecast game={watching.game} home={G.team(g, watching.game.home)} away={G.team(g, watching.game.away)} user={g.user} label={watching.label}
      onDone={() => (watching = null)} />
  {:else if g.signing}
    {@const sd = g.signing}
    {@const done = sd.shown >= sd.picks.length}
    <div class="modal" role="dialog" aria-modal="true" aria-label="National Signing Day">
      <div class="card recap signing">
        <div class="eyebrow">📜 National Signing Day{#if sd.picks.length} · {Math.min(sd.shown + (sdPhase === 'result' ? 0 : 1), sd.picks.length)} of {sd.picks.length}{/if}</div>
        {#if sd.buzz}<p class="sdbuzz">🏆 {sd.buzz}</p>{/if}
        {#if done && sdPhase !== 'result'}
          {@const mine = sd.picks.filter(x => x.mine)}
          <h2>Signing day is over</h2>
          <p class="myproj">{mine.length ? `You landed ${mine.filter(x => x.winner === g!.user).length} of ${mine.length} undecided recruits.` : 'No undecided recruits had your offer.'}</p>
          <ul class="sdlist">
            {#each sd.picks as x}
              <li class:won={x.winner === g.user} class:mine={x.mine}><span class="pill {x.pos}">{x.pos}</span><b>{x.name}</b><span class="stars">{'★'.repeat(x.stars)}</span>
                <span class="grow"></span>{@render badge(G.team(g, x.winner), 'sm')}</li>
            {/each}
          </ul>
          {#if needs && room > 0 && late.length}
            <div class="latesign">
              <h3>Late signing period <small class="muted">{needs.open > 0 ? `${needs.open} open spot${needs.open === 1 ? '' : 's'}` : `${room} more over the limit`}</small></h3>
              <p class="muted small">These {G.LATE_MAX_STARS}★-and-under recruits are still unsigned. Pick any of them and they join your class. Positions you're short at come first.</p>
              <ul class="sdlist">
                {#each late.slice(0, 12) as r (r.id)}
                  <li class:need={needs.need[r.pos] > 0}><span class="pill {r.pos}">{r.pos}</span><b>{r.first} {r.last}</b><span class="stars">{'★'.repeat(r.stars)}</span>
                    <span class="grow"></span><span class="small muted">{estRange(r)} OVR</span>
                    <button class="btn sm" onclick={() => signLate(r)}>Sign</button></li>
                {/each}
              </ul>
            </div>
          {:else if needs && needs.open > 0}
            <p class="muted small">You have {needs.open} open spot{needs.open === 1 ? '' : 's'}, but nobody is left to sign. Empty starting spots get walk-ons.</p>
          {/if}
          <button class="btn primary block" onclick={() => G.finishSigningDay(g!)}>On to the offseason</button>
        {:else}
          {@const x = sdPhase === 'result' ? sd.picks[sd.shown - 1] : sd.picks[sd.shown]}
          <div class="sdrecruit">
            <span class="pill big {x.pos}">{x.pos}</span>
            <div><h2>{x.name}</h2><div class="stars lg">{'★'.repeat(x.stars)}{'☆'.repeat(5 - x.stars)}</div></div>
          </div>
          <p class="muted">{sdPhase === 'result' ? 'He made his choice.' : `Choosing between ${x.schools.length} schools.`}{#if x.mine && sdPhase !== 'result'} Your odds: <b>{x.odds}</b>.{/if}</p>
          <div class="hats" class:spinning={sdPhase === 'spinning'}>
            {#each x.schools as id}
              {@const t = G.team(g, id)}
              <div class="hat" class:picked={sdPhase === 'result' && x.winner === id} class:out={sdPhase === 'result' && x.winner !== id} class:me={id === g.user}>
                <span class="hatcap" aria-hidden="true">🧢</span>{@render badge(t, 'md')}<span class="small">{t.school}</span>
                {#if sdPhase === 'result' && x.winner === id && id === g.user}
                  <span class="burst" aria-hidden="true">{#each Array(10) as _, k}<i style="--a:{k * 36}deg">★</i>{/each}</span>
                  <span class="stamp" aria-hidden="true">SIGNED</span>
                {/if}
              </div>
            {/each}
          </div>
          {#if sdPhase === 'result'}
            <p class="sdresult" class:good={x.winner === g.user}>
              {#if x.winner === g.user}🎉 He's coming to {G.team(g, x.winner).school}!
              {:else if x.noRoom}He wanted you, but you were already {G.OVERSIGN_MAX} over your roster spots. He picks {G.team(g, x.winner).school}.
              {:else}He picks {G.team(g, x.winner).school}.{/if}
            </p>
            <button class="btn primary block" onclick={() => (sdPhase = 'pending')}>{done ? 'See the results' : 'Next recruit'}</button>
          {:else}
            <div class="two">
              <button class="btn" onclick={() => { G.revealAllSigning(g!); sdPhase = 'pending' }}>Skip to the end</button>
              <button class="btn primary" disabled={sdPhase === 'spinning'} onclick={revealPick}>Reveal the pick</button>
            </div>
          {/if}
        {/if}
      </div>
    </div>
  {:else if g.report}
    {@const r = g.report}
    <div class="modal">
      <div class="card">
        <div class="eyebrow">Signing day</div>
        <h2>{r.year} season recap</h2>
        <p>{r.record} · {r.finish} · Prestige {r.prestigeBefore.toFixed(1)} to <b>{r.prestigeAfter.toFixed(1)}</b></p>
        <div class="cols">
          <div><h4>Graduated</h4>{#each r.graduated as x}<div>{x}</div>{:else}<div class="muted">None</div>{/each}
            {#if r.redshirts?.length}<h4>Redshirted</h4>{#each r.redshirts as x}<div>{x}</div>{/each}{/if}</div>
          {#if r.plan?.length}<div><h4>Offseason plan</h4>{#each r.plan as x}<div>{x}</div>{/each}</div>{/if}
          <div><h4>Signed</h4>{#each r.signed as x}<div>{x}</div>{:else}<div class="muted">Nobody signed.</div>{/each}
            {#if r.walkOns}<div class="muted">{r.walkOns} walk-on{r.walkOns > 1 ? 's' : ''} filled empty starting spots</div>{/if}</div>
          {#if r.transfersIn?.length || r.transfersOut?.length}
            <div><h4>Transfers in</h4>{#each r.transfersIn ?? [] as x}<div>{x}</div>{:else}<div class="muted">None</div>{/each}
              <h4>Transfers out</h4>{#each r.transfersOut ?? [] as x}<div>{x}</div>{:else}<div class="muted">None</div>{/each}</div>
          {/if}
          {#if r.drafted}
            <div><h4>Drafted</h4>{#each r.drafted as x}<div>{x}</div>{:else}<div class="muted">Nobody drafted</div>{/each}
              {#if r.boosters !== undefined}<h4>Boosters</h4><div>+${r.boosters.toFixed(1)}M for facilities</div>{/if}</div>
          {/if}
          {#if r.staffLeft?.length}<div><h4>Coaching staff</h4>{#each r.staffLeft as x}<div>{x}</div>{/each}</div>{/if}
          <div><h4>Big jumps</h4>{#each r.bigJumps as x}<div>{x}</div>{:else}<div class="muted">No big jumps</div>{/each}</div>
        </div>
        {#if r.ad}
          <div class="adbox" class:bad={r.ad.met < G.AD_GOALS_TO_PASS}>
            <b>Athletic director: {r.ad.met} of {r.ad.total} goals met</b>
            {#each r.ad.lines as x}<div class="small">{x}</div>{/each}
            <div class="small muted">{r.ad.fired ? 'You have been fired.' : r.ad.strikes ? `Hot seat: ${r.ad.strikes} of ${G.AD_STRIKES} strikes.` : 'Your job is safe.'}</div>
          </div>
        {/if}
        {#if r.over && over}<p class="hint">You have {me.roster.length} players for {G.ROSTER_MAX} spots. Cut {over} on My Team before week 1.</p>{/if}
        <button class="btn primary block" onclick={() => { g!.report = null; if (over && !g!.fired) tab = 'team' }}>{g.fired ? 'See job offers' : over ? 'Finalize your roster' : `Start the ${g.year} season`}</button>
      </div>
    </div>
  {:else if g.fired}
    <div class="modal" role="dialog" aria-modal="true" aria-label="Fired">
      <div class="card editor">
        <div class="eyebrow">Athletic director</div>
        <h2>You've been fired</h2>
        <p class="muted">{G.AD_STRIKES} seasons in a row without meeting the AD's goals. A few smaller programs want you.</p>
        {#each g.fired.offers as id}
          {@const t = g.teams[id]}
          <button class="pick" onclick={() => { G.takeJob(g!, id); tab = 'week'; flash(`Welcome to ${t.school}.`) }}>
            {@render badge(t, 'md')}
            <span class="grow"><b>{t.school}</b><small>{g.confNames[t.conf]} · Prestige {t.prestige.toFixed(1)}</small></span>
            <span class="btn sm primary">Take the job</span>
          </button>
        {/each}
        <button class="btn danger" onclick={reset}>{confirmReset ? 'Click again to wipe this career' : 'Retire and start a new career'}</button>
      </div>
    </div>
  {:else if g.recap}
    {@const rc = g.recap}
    {@const ro = rc.result ? G.team(g, rc.result.opp) : null}
    {@const mv = rc.rankBefore - rc.rankAfter}
    <div class="modal" role="dialog" aria-modal="true" aria-label="Weekly recap">
      <div class="card recap">
        <div class="eyebrow">{rc.label}{rc.result ? ` · ${typeTag[rc.result.type]}` : ''}</div>
        {#if rc.result && ro}
          <div class="recap-score" class:win={rc.result.win}>
            {@render badge(me, 'md')}
            <b use:countUp={rc.result.my}>{rc.result.my}</b><span class="dash">–</span><b use:countUp={rc.result.their}>{rc.result.their}</b>
            {@render badge(ro, 'md')}
          </div>
          <h2 class="afterscore">{rc.result.win ? 'Win' : 'Loss'} {rc.result.home ? 'vs' : 'at'} {ro.school}</h2>
          {@const rg = g.schedule.find(x => x.week === rc.week && (x.home === g!.user || x.away === g!.user))}
          {#if rg?.log}
            {@render boxScore(rg)}
            <button class="link inline" onclick={() => (showDrives = !showDrives)}>{showDrives ? 'Hide' : 'Show'} the drive-by-drive log</button>
            {#if showDrives}<div class="recaplog">{@render gameLog(rg, false)}</div>{/if}
          {/if}
        {:else}
          <h2>{rc.label} results</h2>
        {/if}
        <div class="recap-rank">
          <span>National rank</span>
          <b>{rc.rankBefore <= G.TOP_N ? `#${rc.rankBefore}` : 'NR'} → {rc.rankAfter <= G.TOP_N ? `#${rc.rankAfter}` : 'NR'}</b>
          {#if mv}<span class="mv {mv > 0 ? 'up' : 'down'}">{mv > 0 ? `▲${mv}` : `▼${-mv}`}</span>{/if}
          <span class="grow"></span>
          <span>Fans</span><b>{G.fanMood(fans)}</b>
          {#if rc.result?.fanDelta}<span class="mv {rc.result.fanDelta > 0 ? 'up' : 'down'}">{rc.result.fanDelta > 0 ? `▲${rc.result.fanDelta}` : `▼${-rc.result.fanDelta}`}</span>{/if}
        </div>
        {#if rc.lines.length}
          <ul class="recap-lines">
            {#each rc.lines as l}<li class={l.kind}><span class="ico">{RECAP_ICON[l.kind]}</span>{l.text}</li>{/each}
          </ul>
        {:else}
          <p class="muted">A quiet week otherwise.</p>
        {/if}
        <button class="btn primary block" onclick={() => { g!.recap = null; showDrives = false }}>{g.phase === 'offseason' ? 'On to the offseason' : `Continue to ${G.weekName(g.week).toLowerCase()}`}</button>
      </div>
    </div>
  {/if}


  {#if practiceOpen && me}
    <div class="modal" role="dialog" aria-modal="true" aria-label="Plan practice">
      <div class="card editor">
        <div class="eyebrow">{weekLabel}</div>
        <h2>Plan practice</h2>
        <div class="field">How hard
          <div class="seg">
            {#each Object.entries(G.PRACTICE) as [k, v]}<button class:on={pIntensity === k} onclick={() => (pIntensity = k as G.Practice)}>{v.name}</button>{/each}
          </div>
          <p class="muted small">{G.PRACTICE[pIntensity].note}{pIntensity !== 'normal' ? ` Growth ×${G.PRACTICE[pIntensity].grow}, injuries ×${G.PRACTICE[pIntensity].inj}.` : ''}</p>
        </div>
        <div class="field">Group to work on <span class="muted small">(one per practice)</span>
          <div class="groupgrid">
            {#each G.POSITIONS as pos}
              {@const ps = me.roster.filter(p => p.pos === pos)}
              {@const healthy = ps.filter(p => !p.inj)}
              <button class="groupbtn" class:on={pGroup === pos} aria-pressed={pGroup === pos} onclick={() => (pGroup = pGroup === pos ? null : pos)}>
                <span class="pill {pos}">{pos}</span>
                <small>{healthy.length} player{healthy.length === 1 ? '' : 's'}{healthy.length ? ` · avg ${Math.round(healthy.reduce((n, p) => n + p.ovr, 0) / healthy.length)}` : ''}</small>
              </button>
            {/each}
          </div>
          <p class="muted small">{pGroup ? `Every healthy ${pGroup} gets extra growth this week, on top of games and training.` : 'No group picked: nobody gets extra work this week.'}</p>
        </div>
        <div class="two">
          <button class="btn" onclick={() => (practiceOpen = false)}>Cancel</button>
          <button class="btn primary" onclick={savePractice}>Set practice</button>
        </div>
      </div>
    </div>
  {/if}
  {#if editId !== null}
    {@const et = G.team(g, editId)}
    <div class="modal" role="dialog" aria-modal="true" aria-label="Edit team">
      <div class="card editor">
        <div class="preview">
          <span class="badge lg" style="--c:{draft.color}">{draft.abbr.toUpperCase().slice(0, 4) || '?'}</span>
          <div><div class="tname">{draft.school || 'School'}</div><div class="muted">{draft.mascot || 'Mascot'}</div></div>
        </div>
        <label class="field">School<input bind:value={draft.school} maxlength="28" /></label>
        <div class="two">
          <label class="field">Mascot<input bind:value={draft.mascot} maxlength="20" /></label>
          <label class="field">Abbreviation<input bind:value={draft.abbr} maxlength="4" /></label>
        </div>
        <div class="field">Color
          <div class="swatches">
            {#each G.TEAM_COLORS as c}<button class="sw" class:on={draft.color === c} style="background:{c}" onclick={() => (draft.color = c)} aria-label="Color {c}"></button>{/each}
            <input type="color" bind:value={draft.color} aria-label="Custom color" />
          </div>
        </div>
        {#if et.conf >= 0}
          <div class="field">Conference: <b>{g.confNames[et.conf]}</b>
            {#if G.canRealign(g)}
              <div class="two">
                <select bind:value={swapWith}>
                  <option value={-1}>Swap places with...</option>
                  {#each [0, 1, 2, 3].filter(c => c !== et.conf) as c}
                    <optgroup label={g.confNames[c]}>{#each g.teams.filter(t => t.conf === c) as t}<option value={t.id}>{t.school}</option>{/each}</optgroup>
                  {/each}
                </select>
                <button class="btn" disabled={swapWith < 0} onclick={doRealign}>Swap</button>
              </div>
            {:else}
              <p class="muted small">Conference moves open at the start of next season, before week 1.</p>
            {/if}
          </div>
        {/if}
        {#if editErr}<p class="hint">{editErr}</p>{/if}
        <div class="two">
          <button class="btn" onclick={() => (editId = null)}>Cancel</button>
          <button class="btn primary" onclick={saveEdit}>Save team</button>
        </div>
      </div>
    </div>
  {/if}
  {#if viewGame}
    {@const vg = viewGame}
    <div class="modal" role="dialog" aria-modal="true" aria-label="Game log" onclick={(e) => e.target === e.currentTarget && (viewGame = null)}
      onkeydown={(e) => e.key === 'Escape' && (viewGame = null)} tabindex="-1">
      <div class="card recap">
        <div class="cardhead0"><div class="eyebrow">{G.weekName(vg.week)} · {gameTag(vg)}</div><button class="btn sm" onclick={() => (viewGame = null)}>Close</button></div>
        <h2>{G.team(g, vg.away).school} at {G.team(g, vg.home).school}</h2>
        {@render gameLog(vg)}
      </div>
    </div>
  {/if}
  {#if toast}<div class="toast">{toast}</div>{/if}
{/if}
