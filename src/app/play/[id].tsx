/** A table for two. Whoever is not looking finds everything as it was. */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type GameId, gameOf } from '@/content/games';
import type { Look } from '@/data/look';
import { store, useList, useSession } from '@/data';
import { buzz, feel, play as sound } from '@/feel';
import { Boats } from '@/games/boats';
import { BoatsBoard } from '@/games/boards/Boats';
import { CarromBoard } from '@/games/boards/Carrom';
import { CricketBoard } from '@/games/boards/Cricket';
import { DrawBoard } from '@/games/boards/Draw';
import { FoldBoard } from '@/games/boards/Fold';
import { FourBoard } from '@/games/boards/Four';
import { GelatoBoard } from '@/games/boards/Gelato';
import { KnowBoard } from '@/games/boards/Know';
import { LudoBoard } from '@/games/boards/Ludo';
import { PairsBoard } from '@/games/boards/Pairs';
import { QuiltBoard } from '@/games/boards/Quilt';
import { TugBoard } from '@/games/boards/Tug';
import { settles, WordBoard } from '@/games/boards/Word';
import { Carrom } from '@/games/carrom';
import { woolFor } from '@/games/colours';
import type { Hands } from '@/games/cricket';
import { type Folded, PARTS } from '@/games/fold';
import { HowMark } from '@/games/How';
import { Ludo } from '@/games/ludo';
import { clear } from '@/games/moves';
import { type Cones, CONES, Four, type Hidden, highest, Pairs, Quilt } from '@/games/rules';
import { Seats } from '@/games/Seats';
import { Stake } from '@/games/Stake';
import { drawingOf, judged, keptBy, matchOf, meetAt, tableOf, waitingFor } from '@/games/table';
import { type Pulls, rounds } from '@/games/tug';
import { ballsSeen, startGame, useGame, useReplay } from '@/games/useGame';
import { dayOf } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Arrow } from '@/paper/Calendar';
import { Fibre, Ink, Label, usePaper } from '@/paper/kit';
import { FlightLayer } from '@/paper/Throw';
import { UnderClock } from '@/paper/UnderClock';
import { useAwake } from '@/scene/clock';
import { GLIDE } from '@/theme';

const NOTHING = () => {};
const NONE: never[] = [];
/** The ball falls, the thread is sewn, the cone tips over. Only then is it said who won. */
const SUSPENSE: Record<string, number> = { quilt: 650, four: 800, pairs: 900, gelato: 500, carrom: 500, ludo: 300, boats: 1500, cricket: 300, tug: 300, fold: 3600 };
/** How long each move is seen, when several of them have come while I was away. */
const PACE: Record<string, number> = { pairs: 2250, carrom: 420, ludo: 420, boats: 1500 };
/** Here something rolls, walks or flies, and the board says when it lies still. */
const SLOW = new Set(['carrom', 'ludo', 'boats']);

/** The end, as soon as everybody could see it. What had ended before I came is told at once. */
function useTold<T>(over: T | undefined, wait: number) {
  const is = !!over;
  const [told, setTold] = useState(is);
  useEffect(() => {
    if (is === told) return;
    const f = setTimeout(() => setTold(is), is ? wait : 0);
    return () => clearTimeout(f);
  }, [is, told, wait]);
  return is && (told || !wait) ? over : undefined;
}

export default function Play() {
  const { id = '', auto } = useLocalSearchParams<{ id: string; auto?: string }>();
  const { status } = useSession();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const p = useGame(id);
  const { game, moves, me, them, uid, play, end } = p;
  const kind = game?.d.g;
  const what = gameOf(kind ?? '');
  /** Both do the same for themselves, whenever they like. */
  const own = what?.way === 'own' && kind !== 'know';
  const awake = useAwake();
  /** There is one board, and it follows from the moves. */
  const onBoard = what?.way === 'turns' || kind === 'boats';
  /** My strike rolls, or somebody pulls: that is not a move yet, but it will be one. */
  const [rolls, setRolls] = useState(false);
  const { shown, catchingUp, missed, rested, rest } = useReplay(id, onBoard ? moves : NONE, awake, { pace: PACE[kind ?? ''] ?? 1050, slow: SLOW.has(kind ?? ''), loose: kind === 'boats', rolls });
  const table = useMemo(() => (game && onBoard ? tableOf(game, moves.slice(0, shown), uid, them.uid) : undefined), [game, moves, onBoard, shown, them.uid, uid]);
  /** As it lies there. The numbers under the names count no further, or they would tell what is only about to fall. */
  const lies = useMemo(() => (rested === shown || !game || !onBoard ? table : tableOf(game, moves.slice(0, rested), uid, them.uid)), [game, moves, onBoard, rested, shown, table, them.uid, uid]);
  /** Cricket and the rope: how many balls or rounds there have been, and how many of them have been seen. */
  const played = useMemo(() => (!game ? 0 : kind === 'cricket' ? matchOf(game, moves, uid, them.uid).balls : kind === 'tug' ? rounds(keptBy<Pulls>(moves, uid), keptBy<Pulls>(moves, them.uid)).length : 0), [game, kind, moves, them.uid, uid]);
  const [seen, setSeen] = useState(() => (kind === 'cricket' ? ballsSeen(id, keptBy<Hands>(moves, uid)?.p.length ?? 0, keptBy<Hands>(moves, them.uid)?.p.length ?? 0) : played));
  /** Whose move is still running. What it means is told when it lies still. My own stone does not keep me from throwing the next one. */
  const runs = rested < shown ? (moves[shown - 1]?.by === uid ? 'me' : 'them') : seen < played ? 'me' : false;
  const busy = rolls ? 'me' : kind === 'boats' && runs === 'me' ? false : runs;
  const done = useMemo(() => table?.over ?? (game && !onBoard ? judged(game, moves, uid, them.uid) : undefined), [game, moves, onBoard, table?.over, them.uid, uid]);
  // What the moves say counts more than what somebody has written down.
  const over = catchingUp || busy ? undefined : done?.won && game?.d.over?.won !== done.won ? done : game?.d.over ?? done;
  const [a, b] = woolFor(me.look.dye, them.look.dye);
  const colours = useMemo(() => ({ [uid]: a, [them.uid ?? 'nobody']: b }), [a, b, them.uid, uid]);
  const turn = game ? waitingFor(game, moves, uid, them.uid) : 'over';
  // Their move can be heard, not only seen. What falls into the glass makes its own noise when it lands.
  const heard = useRef(shown);
  useEffect(() => {
    const last = moves[shown - 1];
    // The others make their own noise when something lands, knocks or rolls.
    if (shown > heard.current && last && last.by !== uid && (kind === 'quilt' || kind === 'pairs')) {
      buzz('medium');
      sound('plop', 0.3);
    }
    heard.current = shown;
  }, [kind, moves, shown, uid]);

  // The end is written down once, by whoever sees it first.
  useEffect(() => {
    if (done && game && (!game.d.over || done.won !== game.d.over.won)) end(done);
  }, [done, end, game]);
  const told = useTold(over, kind === 'word' ? settles(keptBy<Hidden>(moves, them.uid)?.word.length ?? 5) : kind ? SUSPENSE[kind] ?? 0 : 0);
  const known = useRef(!!over);
  useEffect(() => {
    if (!told || known.current) return;
    known.current = true;
    if (told.won === uid || kind === 'know' || kind === 'fold' || (kind === 'draw' && told.won)) {
      feel.fanfare();
      burst({ kind: 'confetti' });
    } else if (kind === 'draw') feel.paper();
    else feel.yay();
  }, [kind, told, uid]);
  const move = useCallback((v: unknown) => {
    feel.pop();
    play(v);
  }, [play]);
  /** One that has made its own noise already. */
  const quietly = useCallback((v: unknown) => play(v), [play]);
  const hide = useCallback((boats: unknown) => play({ boats }, true), [play]);

  const [word, setWord] = useState<string>();
  // On the way out the button keeps the words it had when it was pressed.
  const [going, setGoing] = useState<string>();
  const pressed = useRef(0);
  // How it stands between the two of you, all games together.
  const games = useList('game');
  const score = useMemo(() => {
    const ends = games.filter((g) => g.d.over?.won && g.d.g !== 'draw');
    const mine = ends.filter((g) => g.d.over!.won === uid).length;
    return [mine, ends.length - mine] as const;
  }, [games, uid]);

  // They have set it up again already. Then we sit down at the same table.
  const next = over && game ? games.find((g) => g.d.g === kind && !g.d.over && g.at > game.at) : undefined;
  // When you draw for each other nobody wants to press a button twice: if they go on, I come along.
  // Only from the page in front. An older table may still lie underneath, and must not lead anywhere.
  const along = awake && kind === 'draw' && told && next && next.by !== uid ? next.id : undefined;
  useEffect(() => {
    if (!along) return;
    const f = setTimeout(() => router.replace(`/play/${along}`), 1100);
    return () => clearTimeout(f);
  }, [along]);
  // Both of you tapped at the same moment, and now there are two tables with one of you at each. One is enough.
  const allMoves = useList('move');
  const meet = useMemo(() => (game ? meetAt(game, games, allMoves) : id), [allMoves, game, games, id]);
  useEffect(() => {
    if (!awake) return;
    if (meet !== id) return router.replace(`/play/${meet}`);
    if (!game || game.by === uid) return;
    // I have come to theirs, so I put mine away.
    for (const x of games) if (x.id !== id && x.by === uid && x.d.g === game.d.g && !x.d.over && meetAt(x, games, allMoves) === id) clear(store, x.id);
  }, [allMoves, awake, game, games, id, meet, uid]);
  // How well it went today.
  const drawn = useMemo(() => {
    const today = games.filter((g) => g.d.g === 'draw' && g.d.over && dayOf(g.at) === dayOf());
    return { all: today.length, got: today.filter((g) => g.d.over!.won).length };
  }, [games]);

  if (status === 'out') return <Redirect href="/" />;
  if (!game) return <View style={[s.fill, { backgroundColor: t.ground }]} />;
  const w = Math.min(width - 32, 420);
  const mine = turn === 'me' && !over && !catchingUp && !busy;
  /** Whose turn it is to look at: as long as theirs still rolls, it is theirs. */
  const plays = busy && onBoard ? busy : turn;
  const won = { me: told?.won === uid, them: !!told?.won && told.won !== uid };
  const quiet = !!what?.calm;
  /** Nobody has done anything yet that could change who wins. As long as that is so, one can still say what one plays for. */
  const untouched = table instanceof Boats ? !table.ready : kind === 'cricket' ? !matchOf(game, moves, uid, them.uid).balls : !moves.length;
  const mood = (me: boolean) => (!told ? undefined : (me ? won.me : won.them) || !told.won || quiet ? 'glad' : 'sad');
  const counts = (): [number, number] | undefined => {
    if (lies && !(lies instanceof Four) && !(lies instanceof Boats && !lies.ready)) return [lies.count(uid), lies.count(them.uid ?? 'nobody')];
    return kind === 'gelato' ? [highest(keptBy<Cones>(moves, uid)), highest(keptBy<Cones>(moves, them.uid))] : undefined;
  };
  const say = () => {
    if (over && !told) return '';
    if (told) return quiet ? '' : told.tie ? (game.d.stake ? 'A tie. Both of you, then?' : 'Nobody wins, nobody pays') : won.me ? 'You win' : `${them.name} wins`;
    if (kind === 'gelato') {
      const left = CONES - (keptBy<Cones>(moves, uid)?.tries.length ?? 0);
      return left ? `${left} ${left === 1 ? 'cone' : 'cones'} left` : `${them.name} is still at it`;
    }
    if (kind === 'word') return mine ? (keptBy<Hidden>(moves, uid) ? 'Find it' : 'Hide one') : `${them.name} is still at it`;
    if (kind === 'cricket') return (matchOf(game, moves, uid, them.uid, seen).innings === 0) === (game.d.setup.first === uid) ? 'You bat' : 'You bowl';
    if (kind === 'tug') return 'Best of three';
    if (kind === 'fold') return turn === 'me' ? `The ${PARTS[keptBy<Folded>(moves, uid)?.s.length ?? 0]}` : `${them.name} draws`;
    if (table instanceof Boats && !table.ready) return table.fleet[uid] ? `${them.name} hides` : 'Hide yours';
    if (kind === 'draw') return game.d.setup.first === uid ? (drawingOf(game, moves) === 'done' ? `${them.name} guesses` : 'You draw') : drawingOf(game, moves) === 'none' ? `${them.name} draws` : 'You guess';
    if (missed) return 'While you were away';
    return (busy ? busy === 'me' : table?.turn === uid) ? 'Your turn' : `${them.name}’s turn`;
  };
  const again = () => {
    // Two quick taps, and there would be two tables.
    if (Date.now() - pressed.current < 900) return;
    pressed.current = Date.now();
    if (next) return router.replace(`/play/${next.id}`);
    // The one who lost begins. After a drawing, the pencil changes hands.
    const first = kind === 'draw' ? (game.d.setup.first === uid ? them.uid ?? uid : uid) : over?.won === uid ? them.uid ?? uid : uid;
    router.replace(`/play/${startGame(kind as never, first)}`);
  };
  const next_ = next ? (next.by === uid ? 'To the next one' : `${them.name} has set it up again`) : kind === 'draw' ? (game.d.setup.first === uid ? `Now ${them.name} draws` : 'Now you draw') : 'Once more';
  /** What there is to do when it is over. On the table, or on the card in the sky of the gelato. */
  const end_ = (card?: boolean): ReactNode => told && (
    <>
      {game.d.stake && told.won ? (
        <Ink kind="hand" center color={card ? '#8E2036' : t.night ? '#F08A98' : t.cherry}>
          {won.me ? `${them.name} owes you ${game.d.stake}` : `you owe ${them.name} ${game.d.stake}`}
        </Ink>
      ) : null}
      <Label title={going ?? next_} onPress={() => { setGoing(next_); again(); }} style={s.middle} />
      {kind === 'draw' && drawn.all > 1 ? (
        <Ink kind="small" faint center>
          Today: {drawn.got} of {drawn.all} guessed
        </Ink>
      ) : null}
      {quiet || score[0] + score[1] < 2 ? null : (
        <Ink kind="small" faint={!card} center color={card ? t.cream.ink : undefined} style={card && s.dim}>
          All games together: you {score[0]}, {them.name} {score[1]}
        </Ink>
      )}
    </>
  );
  const said = say();
  /** Whoever began sits first. */
  const looks = game.d.setup.first === uid ? ([me.look, them.look] as [Look, Look]) : ([them.look, me.look] as [Look, Look]);
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      {/* Whoever writes sees what they write, and the button below it. */}
      <KeyboardAwareScrollView scrollEnabled={kind !== 'tug' || !busy} bottomOffset={kind === 'draw' ? 26 : 150} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 32, paddingHorizontal: 16, gap: 14 }}>
        <View style={s.top}>
          <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/together'))} />
          <Ink kind="h2">{gameOf(kind ?? '')?.name}</Ink>
          {kind ? <HowMark g={kind as GameId} them={them.name} first={!over && !catchingUp} /> : <View style={s.gap} />}
        </View>
        <Seats id={id} me={me} them={them} turn={plays} over={!!over} counts={counts()} colours={[a, b]} moods={[mood(true), mood(false)]} hush={kind === 'boats'}>
          <Animated.View key={word && !told ? word : said} entering={FadeIn.duration(200)}>
            <Ink kind={word && !told ? 'small' : 'h3'} center soft={(plays !== 'me' || !!word) && !told}>
              {said}
            </Ink>
            {word && !told ? (
              <Ink kind="h2" center numberOfLines={1} adjustsFontSizeToFit>
                “{word}”
              </Ink>
            ) : null}
          </Animated.View>
          {!quiet || kind === 'know' ? <Stake id={id} stake={game.d.stake} open={untouched && !over} /> : null}
        </Seats>
        {/* A board lies in the middle of the table, and so do two cards to choose from. Words and drawings begin at the top. */}
        <View style={[s.board, (table || own || (kind === 'know' && !over)) && s.mid]}>
          {/* It glides to its new place when something appears above or below it. */}
          <Animated.View layout={GLIDE} style={s.lies}>
            {table instanceof Quilt ? <QuiltBoard q={table} width={w} colours={colours} me={a} mine={mine} onPlay={move} /> : null}
            {table instanceof Four ? <FourBoard f={table} width={w} colours={colours} me={a} mine={mine} onPlay={move} /> : null}
            {table instanceof Pairs ? <PairsBoard g={table} uid={uid} width={w} colours={colours} looks={looks} mine={mine} onPlay={move} /> : null}
            {table instanceof Carrom ? <CarromBoard c={table} uid={uid} name={them.name} width={w} colours={colours} mine={mine} over={!!told} onPlay={quietly} onBusy={setRolls} onRest={rest} /> : null}
            {table instanceof Ludo ? <LudoBoard l={table} uid={uid} name={them.name} width={w} colours={colours} looks={looks} mine={mine} onPlay={quietly} onRest={rest} /> : null}
            {table instanceof Boats ? <BoatsBoard b={table} uid={uid} name={them.name} width={w} colours={colours} mine={mine} over={!!told} onPlay={quietly} onHide={hide} onRest={rest} /> : null}
            {table && !told && (kind === 'quilt' || kind === 'four' || kind === 'pairs') ? (
              <Ink kind="small" faint center style={s.rule}>
                {gameOf(kind ?? '')?.line}
              </Ink>
            ) : null}
            {kind === 'gelato' ? <GelatoBoard p={p} width={w} height={Math.max(380, Math.min(620, height - inset.top - inset.bottom - 236))} colours={colours} end={end_(true)} auto={process.env.EXPO_PUBLIC_LAB ? Number(auto ?? 0) : 0} /> : null}
            {kind === 'word' ? <WordBoard p={p} width={w} /> : null}
            {kind === 'draw' ? <View style={s.wide}><DrawBoard p={p} onWord={setWord} /></View> : null}
            {kind === 'know' ? <View style={s.wide}><KnowBoard p={p} /></View> : null}
            {kind === 'cricket' ? <CricketBoard p={p} width={w} colours={colours} onShown={setSeen} /> : null}
            {kind === 'tug' ? <TugBoard p={p} width={w} over={!!told} onBusy={setRolls} onShown={setSeen} /> : null}
            {kind === 'fold' ? <FoldBoard p={p} width={w} /> : null}
          </Animated.View>
        </View>
        {told && kind !== 'gelato' ? (
          <Animated.View entering={FadeInDown.delay(quiet ? 500 : 160).duration(320)} style={s.again}>
            {end_()}
          </Animated.View>
        ) : null}
      </KeyboardAwareScrollView>
      <UnderClock />
      <FlightLayer onLand={NOTHING} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  gap: { width: 38 },
  board: { alignItems: 'center' },
  mid: { flexGrow: 1, justifyContent: 'center', paddingBottom: 20 },
  lies: { alignItems: 'center', alignSelf: 'stretch' },
  dim: { opacity: 0.75 },
  rule: { marginTop: 18 },
  wide: { width: '100%', maxWidth: 460, paddingHorizontal: 8 },
  again: { paddingTop: 2, gap: 10 },
  middle: { alignSelf: 'center' },
});
