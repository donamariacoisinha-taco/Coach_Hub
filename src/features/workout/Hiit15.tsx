import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, ArrowRight, ShieldCheck, Image as ImageIcon } from 'lucide-react';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { exerciseApi } from '../../lib/api/exerciseApi';
import { ExerciseReplaceScreen } from '../../components/ExerciseReplaceScreen';
import { Hiit15Media, hiitMediaCandidates } from './Hiit15Media';
import type { Exercise } from '../../types';
import { hybridDuration, hybridProgress, initialHybridClock, moveHybridClock, pauseHybridClock, resumeHybridClock, tickHybridClock, HYBRID_PHASE_LABEL } from '../../domain/workout/hybrid15';
import { defaultHiitPreference, enrichHiitExercise, estimateHiitCalories, HIIT_ALTERNATIVES, HIIT_DESCRIPTION, HIIT_LEVELS, HIIT_STANDARD, HIIT_TITLE, hiitPlan, readHiitHistory, readHiitPreference, saveHiitPreference, saveHiitSession, type HiitExercise, type HiitPreference, type HiitSession } from '../../domain/workout/hiit15';

const primary = 'min-h-12 rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const format = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const safety = 'Técnica antes da velocidade. Escolha a intensidade conforme seu preparo; se estiver retomando, comece moderado e aqueça por mais tempo se necessário. Não force dor. Pare e procure avaliação se tiver dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional.';

const urgentSafety = 'Dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional? Pare e procure avaliação.';
const compactCard = 'rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-4';
const actionDock = 'shrink-0 border-t border-slate-200/80 bg-white px-3 pt-2 sm:px-6 [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]';

function SafetyDetails() {
  return <details className="group rounded-xl border border-amber-200/70 bg-amber-50/60 px-3 text-xs leading-relaxed text-amber-950">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden"><ShieldCheck aria-hidden="true" className="size-4 shrink-0" /><span className="flex-1">Orientações de segurança</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 group-open:rotate-90" /></summary>
    <p className="pb-3">{safety}</p>
  </details>;
}

function StationThumbnail({ movement, catalog, index }: { movement: HiitExercise; catalog: readonly Exercise[]; index: number }) {
  const candidates = hiitMediaCandidates({ id: 'setup-thumbnail', kind: 'work', name: movement.name, seconds: 1, instruction: '', movement }, catalog);
  // Built-ins have exact original posters; an arbitrary catalog replacement only gets its actual catalog image.
  const source = movement.id.startsWith('hiit15:')
    ? (candidates.find(item => item.source === 'real')?.poster ?? candidates.find(item => item.kind === 'image' && item.source === 'poster')?.url)
    : candidates.find(item => item.kind === 'image' && item.source === 'catalog')?.url;
  const [failedSource, setFailedSource] = useState<string | undefined>();
  return <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 sm:h-14 sm:w-14">
    {source && source !== failedSource
      ? <img src={source} alt={'Demonstração: ' + movement.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-contain" onError={() => setFailedSource(source)} />
      : <span role="img" aria-label={'Sem imagem: ' + movement.name} className="grid h-full w-full place-items-center text-slate-500"><ImageIcon aria-hidden="true" className="size-5" /></span>}
    <span aria-hidden="true" className="absolute left-0.5 top-0.5 grid size-4 place-items-center rounded bg-slate-900/90 text-[10px] font-semibold text-white">{index + 1}</span>
  </span>;
}

export function Hiit15CatalogCard() {
  const { navigate } = useNavigation();
  return <article className={card + ' flex min-w-0 flex-col gap-3'}>
    <p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Cardio cronometrado</p>
    <h3 className="text-lg font-bold text-slate-900">{HIIT_TITLE}</h3>
    <p className="text-sm leading-relaxed text-slate-600">{HIIT_DESCRIPTION}</p>
    <div className="flex flex-wrap gap-2 text-xs text-slate-700">{['15 min', '3 intensidades', 'Ficha editável', 'Peso corporal'].map(tag => <span className="rounded-md bg-slate-100 px-2 py-1" key={tag}>{tag}</span>)}</div>
    <button className={primary + ' mt-auto w-full'} onClick={() => navigate('hiit15')}>Ver programa</button>
  </article>;
}
export function Hiit15History() {
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const [records, setRecords] = useState<HiitSession[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setRecords([]); setFailed(false);
    if (!user) return;
    try { setRecords(readHiitHistory(localStorage, user)); } catch { setFailed(true); }
  }, [user]);
  return <section className={card + ' mt-4 space-y-3'}>
    <h3 className="text-lg font-bold text-slate-900">{HIIT_TITLE} · sessões</h3>
    <p className="text-sm text-slate-500">Histórico neste aparelho, separado dos treinos de musculação e do Híbrido 15.</p>
    {failed ? <p role="alert" className="text-sm text-red-700">Não foi possível carregar o histórico local.</p> : records.length ? records.map(item => <details key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
      <summary className="font-semibold text-slate-800">{new Date(item.completedAt).toLocaleString('pt-BR')} · {item.status === 'complete' ? 'Completa' : 'Parcial'}</summary>
      <p className="mt-2 text-slate-600">{HIIT_LEVELS.find(l => l.id === item.level)?.label} · {item.completedStations}/10 estações · esforço {item.effort}/10</p><ul className="text-slate-600">{item.names.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </details>) : <p className="text-sm text-slate-600">Nenhuma sessão registrada.</p>}
  </section>;
}

export default function Hiit15() {
  const { navigate, goBack } = useNavigation();
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const [preference, setPreference] = useState<HiitPreference>(() => user ? readHiitPreference(localStorage, user) : defaultHiitPreference());
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState(false);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [expandedStation, setExpandedStation] = useState<number | null>(null);
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [clock, setClock] = useState(() => initialHybridClock(hiitPlan(preference.level, preference.stations)));
  const [sessionId, setSessionId] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');
  const [runningPhases, setRunningPhases] = useState<ReturnType<typeof hiitPlan>>([]);
  const contentScroll = useRef<HTMLDivElement>(null);
  const selected = HIIT_LEVELS.find(l => l.id === preference.level) ?? HIIT_LEVELS[0];
  const stations = useMemo(() => preference.stations.map(e => enrichHiitExercise(e, catalog)), [preference.stations, catalog]);
  const available = useMemo(() => {
    const curated = [...HIIT_STANDARD, ...HIIT_ALTERNATIVES].map(e => enrichHiitExercise(e, catalog));
    const known = new Set(curated.map(e => e.name.toLocaleLowerCase('pt-BR')));
    return [...curated, ...catalog.filter(e => e.is_active !== false && !known.has(e.name.toLocaleLowerCase('pt-BR')))];
  }, [catalog]);
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const estimate = estimateHiitCalories(preference.level, Number(weight));
  const changePreference = (next: HiitPreference) => {
    setPreference(next); setError('');
    if (user) try { saveHiitPreference(localStorage, user, next); } catch { setError('Não foi possível guardar a ficha neste aparelho. Você ainda pode treinar com esta configuração.'); }
  };
  useEffect(() => {
    if (!user) return;
    let active = true;
    setLibraryLoading(true); setLibraryError(false);
    void exerciseApi.getExercises().then(items => { if (active) setCatalog(items); }).catch(() => { if (active) setLibraryError(true); }).finally(() => { if (active) setLibraryLoading(false); });
    void exerciseApi.getFavorites(user).then(items => { if (active) setFavorites(items); }).catch(() => {});
    return () => { active = false; };
  }, [user]);
  useEffect(() => {
    if (screen !== 'player' || clock.endAt === null) return;
    const update = () => setClock(c => tickHybridClock(c, runningPhases, performance.now()));
    const timer = window.setInterval(update, 100);
    const pauseIfHidden = () => { if (document.hidden) setClock(c => pauseHybridClock(c, runningPhases, performance.now())); };
    document.addEventListener('visibilitychange', pauseIfHidden);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', pauseIfHidden); };
  }, [screen, clock.endAt, runningPhases]);
  useEffect(() => {
    if (screen === 'player' && runningPhases.length > 0 && clock.index >= runningPhases.length) setScreen('summary');
  }, [screen, clock.index, runningPhases.length]);
  useEffect(() => {
    if (screen !== 'player' && screen !== 'summary') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [screen]);
  const start = () => {
    if (!user) { setError('Entre ou continue como convidado para iniciar.'); return; }
    const plan = hiitPlan(preference.level, stations);
    setRunningPhases(plan); setEndedEarly(false); setConfirmEnd(false); setConfirmDiscard(false); setEffort(''); setError('');
    setSessionId(crypto.randomUUID()); setClock(resumeHybridClock(initialHybridClock(plan), plan, performance.now())); setScreen('player');
  };
  const phase = runningPhases[clock.index];
  const nextPhase = runningPhases[clock.index + 1];
  useEffect(() => {
    // Each new phase starts at its timer and demonstration, even if the previous instructions were scrolled.
    if (contentScroll.current) contentScroll.current.scrollTop = 0;
  }, [screen, phase?.id]);
  const running = clock.endAt !== null;
  const elapsed = Math.floor(hybridProgress(clock, runningPhases));
  const phaseLabel = phase?.kind === 'rest' ? 'Recuperação ativa' : phase ? HYBRID_PHASE_LABEL[phase.kind] : '';
  const phaseTone = phase?.kind === 'work' ? 'bg-amber-50 text-amber-900' : phase?.kind === 'rest' || phase?.kind === 'cooldown' ? 'bg-emerald-50 text-emerald-900' : 'bg-blue-50 text-blue-800';
  const immersive = screen === 'setup' || screen === 'player';
  const done = !endedEarly && clock.completedWork.length === 10 && clock.index === runningPhases.length;
  const discard = () => {
    setConfirmDiscard(false); setEndedEarly(false); setEffort(''); setError('');
    setSessionId(''); setRunningPhases([]); setClock(initialHybridClock(hiitPlan(preference.level, stations))); setScreen('setup');
  };
  const save = () => {
    if (!user || !sessionId || effort === '') return;
    try {
      saveHiitSession(localStorage, user, { id: sessionId, completedAt: new Date().toISOString(), level: preference.level, names: runningPhases.filter(p => p.kind === 'work' && p.round === 1).map(p => p.name), completedStations: clock.completedWork.length, status: done ? 'complete' : 'partial', effort });
      setScreen('saved'); setError('');
    } catch { setError('Não foi possível salvar a sessão neste aparelho. Tente novamente.'); }
  };
  return <main className={'mx-auto min-w-0 ' + (immersive ? (screen === 'player' ? 'max-w-5xl' : 'max-w-2xl') + ' flex h-full max-h-[100dvh] min-h-0 flex-col overflow-hidden bg-slate-50' : 'max-w-2xl space-y-4 px-4 pb-12 pt-6 sm:px-6')} style={immersive ? { height: '100dvh' } : undefined}>
    <header className={'flex items-center justify-between gap-2 ' + (immersive ? 'shrink-0 px-3 py-2 sm:px-6 sm:py-3' : '')}>
      <div className="min-w-0"><h1 className={(immersive ? 'text-lg leading-tight sm:text-xl' : 'text-2xl') + ' font-bold tracking-tight text-slate-900'}>{HIIT_TITLE}</h1></div>
      {screen === 'setup' && <button type="button" aria-label="Voltar" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600" onClick={goBack}><ChevronLeft aria-hidden="true" className="size-4" />Voltar</button>}
    </header>
    <div ref={contentScroll} data-testid="hiit-scroll-content" className={immersive ? 'min-h-0 min-w-0 flex-1 space-y-2 overflow-x-hidden overflow-y-auto overscroll-contain px-3 pb-2 sm:px-6' : 'space-y-4'}>
    {screen === 'setup' && <>
      <section className={compactCard + ' space-y-2.5'}>
        <p className="text-xs font-medium text-slate-600">Corpo inteiro · sem equipamentos na ficha padrão.</p>
        <div className="grid grid-cols-3 gap-1.5 text-center text-xs text-slate-600"><div className="rounded-xl bg-slate-50 px-1 py-1.5"><b className="block text-base font-bold text-slate-900">3 min</b>Aquecer</div><div className="rounded-xl bg-blue-50 px-1 py-1.5"><b className="block text-base font-bold text-blue-800">10 min</b>Circuito</div><div className="rounded-xl bg-slate-50 px-1 py-1.5"><b className="block text-base font-bold text-slate-900">2 min</b>Desacelerar</div></div>
        <fieldset><legend className="mb-1.5 text-sm font-bold text-slate-900">Escolha a intensidade</legend><div className="grid grid-cols-3 gap-1.5">
          {HIIT_LEVELS.map(l => <button key={l.id} type="button" aria-label={l.label + ' ' + l.work + 's / ' + l.rest + 's'} aria-pressed={preference.level === l.id} className={'min-h-11 min-w-0 rounded-xl border px-1 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 ' + (preference.level === l.id ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-700')} onClick={() => changePreference({ ...preference, level: l.id })}><span className="block">{l.label}</span><span className="block font-medium">{l.work}s / {l.rest}s</span></button>)}
        </div></fieldset>
        <p className="text-xs leading-snug text-slate-700">Esforço percebido alvo: <b>{selected.effort}</b>. Sem esforço máximo; reduza a velocidade se perder o controle.</p>
        <details className="group border-t border-slate-100 text-xs text-slate-700"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-blue-800 [&::-webkit-details-marker]:hidden">Estimar gasto de energia <ChevronRight aria-hidden="true" className="size-4 group-open:rotate-90" /></summary><div className="space-y-2 pb-2"><label className="block font-semibold">Seu peso (kg), opcional<input type="number" min={30} max={300} step="0.1" value={weight} onChange={e => setWeight(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2" /></label>
          {estimate && <p className="text-base font-bold text-slate-900">≈ {estimate[0]}–{estimate[1]} kcal totais em 15 min</p>}
          <p className="text-xs leading-relaxed">Estimativa ilustrativa por peso e faixas de MET, não uma medição do treino. Substituições e ritmo alteram o gasto. Pode se aproximar de uma caminhada mais longa, mas não garante equivalência com 30–40 minutos de corrida. Referência: <a href="https://pacompendium.com/conditioning-exercise/" target="_blank" rel="noreferrer" className="underline">2024 Adult Compendium</a>.</p>
        </div></details>
      </section>
      <section className={compactCard + ' !pb-1.5'}>
        <div className="flex items-center justify-between gap-2"><div className="min-w-0"><h2 className="text-lg font-bold leading-tight text-slate-900">Sua ficha</h2><p className="text-xs text-slate-600">5 estações · 2 voltas</p></div><button type="button" onClick={() => { setExpandedStation(null); changePreference({ ...preference, stations: [...HIIT_STANDARD] }); }} className="min-h-11 shrink-0 rounded-xl px-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600">Restaurar padrão</button></div>
        <p data-testid="hiit-global-work-rest" className="mt-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-900">{selected.work}s esforço · {selected.rest}s recuperação <span className="font-normal">em cada estação</span></p>
        <p className="my-2 text-xs leading-snug text-slate-600">Toque no nome para ver a técnica. Trocas valem nas duas voltas sem alterar os 15 minutos; prefira movimentos de cardio.</p>
        <ol data-testid="hiit-station-list" className="divide-y divide-slate-100">{stations.map((s, i) => {
          const hasDetails = Boolean(s.instructions || s.description || s.technical_tips || s.equipment);
          const expanded = expandedStation === i;
          const detailsId = 'hiit-station-details-' + i;
          const name = <span className="min-w-0 flex-1 text-left"><span className="block break-words text-sm font-semibold leading-snug text-slate-900">{s.name}</span>{s.impact && <span className="mt-0.5 block text-[11px] leading-tight text-slate-600">Impacto {s.impact.toLowerCase()}</span>}</span>;
          return <li key={i} className="py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <StationThumbnail movement={s} catalog={catalog} index={i} />
              {hasDetails ? <button type="button" aria-label={'Detalhes de ' + s.name} aria-expanded={expanded} aria-controls={detailsId} className="flex min-h-11 min-w-0 flex-1 items-center gap-0.5 rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600" onClick={() => setExpandedStation(expanded ? null : i)}>{name}<ChevronRight aria-hidden="true" className={'size-3 shrink-0 text-blue-700 ' + (expanded ? 'rotate-90' : '')} /></button> : <div className="flex min-h-11 min-w-0 flex-1 items-center">{name}</div>}
              <button type="button" aria-label={'Substituir ' + s.name} className="min-h-11 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600" onClick={() => setReplacing(i)}>Substituir</button>
            </div>
            {hasDetails && <div id={detailsId} hidden={!expanded} className="mt-1 space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
              {(s.instructions || s.description) && <p>{s.instructions || s.description}</p>}
              {s.technical_tips && s.technical_tips !== (s.instructions || s.description) && <p><b>Técnica:</b> {s.technical_tips}</p>}
              {s.equipment && <p>Equipamento: {s.equipment}</p>}
            </div>}
          </li>;
        })}</ol>
        {libraryLoading && <p role="status" className="py-2 text-xs text-slate-600">Carregando a biblioteca. As opções do programa já estão disponíveis.</p>}
        {libraryError && <p role="alert" className="py-2 text-xs text-amber-900">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      </section>
      <SafetyDetails />
    </>}
    {screen === 'player' && phase && <>
      <section aria-label="Fase atual do treino" className="space-y-2">
        <div className="rounded-[1.65rem] border border-slate-200/80 bg-white px-3 py-2 sm:px-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className={'inline-flex rounded-full px-2.5 py-1 font-semibold ' + phaseTone}>{phase.kind === 'rest' ? 'Recuperação' : phaseLabel}</span>
            <span className="font-medium text-slate-600">{phase.round ? 'Volta ' + phase.round + '/2 · Estação ' + phase.station + '/5' : selected.label + ' · 15 min'}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={900} aria-valuenow={elapsed} aria-valuetext={format(elapsed) + ' de 15 minutos programados'}>
            <div className="h-full rounded-full bg-blue-600" style={{ width: Math.min(100, hybridProgress(clock, runningPhases) / hybridDuration(runningPhases) * 100) + '%' }} />
          </div>
          <h2 aria-live="polite" aria-atomic="true" className="mt-1.5 break-words text-xl font-bold leading-tight tracking-tight text-slate-950 sm:text-2xl">{phase.name}</h2>
          <div className="mt-1 flex min-w-0 items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold leading-tight text-slate-600">Tempo da fase</p>
              <p role="timer" aria-live="off" aria-label="Tempo restante" className="text-[3.5rem] font-semibold leading-[0.92] tracking-[-0.055em] text-slate-950 tabular-nums sm:text-[4.25rem]">{format(Math.ceil(clock.remainingMs / 1000))}</p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[11px] font-medium text-slate-600">Posição no treino</p>
              <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-slate-800">{format(elapsed)} <span className="font-normal text-slate-500">/ 15:00</span></p>
              <p className="text-[11px] leading-tight text-slate-600" title="Só conta estações executadas até o fim">{clock.completedWork.length}/10 concluídas</p>
              {!running && <span className="mt-1 inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700" role="status">Pausado</span>}
            </div>
          </div>
        </div>
        <div className="grid min-w-0 gap-2 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] md:items-start">
          <div key={phase.id} data-testid="hiit-demonstration-stage" data-phase-kind={phase.kind} className="relative isolate h-[clamp(210px,32dvh,345px)] min-w-0 overflow-hidden rounded-[1.65rem] sm:h-[clamp(255px,42dvh,420px)]">
            <Hiit15Media phase={phase} running={running} catalog={catalog} />
          </div>
          <section aria-label="Como executar" className="min-w-0 rounded-2xl border border-slate-200/70 bg-white px-3 py-2 sm:px-4">
            <p className="text-[13px] leading-snug text-slate-700 sm:text-sm">{phase.instruction}</p>
            {((phase.movement?.technical_tips && phase.movement.technical_tips !== phase.instruction) || (phase.movement?.equipment && phase.movement.equipment.toLocaleLowerCase('pt-BR') !== 'peso corporal')) && <details key={phase.id} className="group mt-1 text-xs text-slate-700">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-semibold text-blue-800 [&::-webkit-details-marker]:hidden">Técnica e adaptações <ChevronRight aria-hidden="true" className="size-3.5 group-open:rotate-90" /></summary>
              {phase.movement?.technical_tips && phase.movement.technical_tips !== phase.instruction && <p className="pb-1 leading-relaxed">{phase.movement.technical_tips}</p>}
              {phase.movement?.equipment && phase.movement.equipment.toLocaleLowerCase('pt-BR') !== 'peso corporal' && <p className="pb-1">Equipamento: {phase.movement.equipment}</p>}
            </details>}
          </section>
        </div>
      </section>
      <section aria-label="Próxima fase" className="flex min-h-11 items-center gap-2 rounded-2xl border border-slate-200/75 bg-white px-3 py-1.5">
        <div className="grid size-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><ArrowRight aria-hidden="true" className="size-4" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Próximo</p>
          <p className="break-words text-sm font-semibold leading-tight text-slate-900">{nextPhase?.name || 'Registro da sessão'}</p>
        </div>
        {nextPhase && <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600">{format(nextPhase.seconds)}</span>}
      </section>
      <SafetyDetails />
    </>}
    {screen === 'summary' && <section className={card + ' space-y-4'}>
      <h2 className="text-xl font-bold text-slate-900">{done ? 'Treino concluído' : 'Sessão parcial'}</h2>
      <p className="text-sm text-slate-600">{selected.label} · {clock.completedWork.length}/10 estações concluídas.</p>
      <label className="block text-sm font-semibold text-slate-800">Esforço percebido (1–10)<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 p-2" value={effort} onChange={e => setEffort(e.target.value ? Number(e.target.value) : '')}><option value="">Selecione</option>{Array.from({ length: 10 }, (_, i) => i + 1).map(i => <option key={i} value={i}>{i}</option>)}</select></label>
      <p className="text-xs text-slate-600">O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <button className={primary + ' w-full'} disabled={effort === '' || !user || confirmDiscard} onClick={save}>Salvar sessão</button>
      {confirmDiscard ? <div role="group" aria-label="Confirmar descarte" className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-sm text-slate-700">Descartar esta sessão sem salvar? Seu histórico anterior não será alterado.</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary} onClick={() => setConfirmDiscard(false)}>Cancelar</button><button type="button" className={primary + ' !bg-red-700'} onClick={discard}>Descartar sessão</button></div></div> : <button type="button" className={secondary + ' w-full'} onClick={() => setConfirmDiscard(true)}>Voltar à ficha sem salvar</button>}
    </section>}
    {screen === 'saved' && <section className={card + ' space-y-4'}><h2 className="text-xl font-bold text-slate-900">Sessão registrada</h2><p className="text-sm text-slate-600">Inclua dias de recuperação entre sessões intensas.</p><button className={primary + ' w-full'} onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className={secondary + ' w-full'} onClick={() => navigate('dashboard')}>Voltar ao início</button></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
    {immersive && <div data-testid="hiit-action-dock" role="group" aria-label={screen === 'setup' ? 'Iniciar o treino' : 'Controles do treino'} className={actionDock}>
      <p className="mb-1.5 text-[11px] font-medium leading-tight text-slate-700">{urgentSafety}</p>
      {screen === 'setup' ? <button type="button" className={primary + ' w-full'} onClick={start}>Iniciar · 15:00</button> : <>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] gap-1.5">
          <button type="button" className={secondary + ' flex min-h-12 items-center justify-center gap-1 !px-1 !text-xs active:scale-[0.98] motion-reduce:transform-none'} disabled={clock.index === 0 || confirmEnd} onClick={() => setClock(c => moveHybridClock(c, runningPhases, -1, performance.now()))}><ChevronLeft aria-hidden="true" className="size-4 shrink-0" />Voltar fase</button>
          <button type="button" className={primary + ' flex min-h-12 items-center justify-center gap-1.5 !rounded-full !bg-blue-700 !px-2 active:scale-[0.98] motion-reduce:transform-none'} disabled={confirmEnd} onClick={() => setClock(c => c.endAt === null ? resumeHybridClock(c, runningPhases, performance.now()) : pauseHybridClock(c, runningPhases, performance.now()))}>{running ? <Pause aria-hidden="true" className="size-[18px]" /> : <Play aria-hidden="true" className="size-[18px]" />}{running ? 'Pausar' : 'Retomar'}</button>
          <button type="button" className={secondary + ' flex min-h-12 items-center justify-center gap-1 !px-1 !text-xs active:scale-[0.98] motion-reduce:transform-none'} disabled={confirmEnd} onClick={() => setClock(c => moveHybridClock(c, runningPhases, 1, performance.now()))}>Pular fase<ChevronRight aria-hidden="true" className="size-4 shrink-0" /></button>
        </div>
        {confirmEnd ? <section role="group" aria-label="Confirmar encerramento" className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2"><p className="mb-1 text-sm font-semibold text-slate-900">Encerrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary + ' !min-h-11'} onClick={() => setConfirmEnd(false)}>Continuar pausado</button><button type="button" className={primary + ' !min-h-11 !bg-red-700'} onClick={() => { setEndedEarly(true); setConfirmEnd(false); setScreen('summary'); }}>Encerrar</button></div></section> : <button type="button" className="mt-0.5 min-h-11 w-full rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700 active:bg-red-100" onClick={() => { setClock(c => pauseHybridClock(c, runningPhases, performance.now())); setConfirmEnd(true); }}>Encerrar treino</button>}
      </>}
    </div>}
    {screen === 'setup' && replacing !== null && <ExerciseReplaceScreen key={replacing} isOpen onClose={() => setReplacing(null)} availableExercises={available} currentExercise={{ ...stations[replacing], exercise_id: stations[replacing].id, replacement_context: 'cardio' }} replacingIndex={replacing} favoriteIds={favoriteIds} onSelect={(item: HiitExercise) => {
      if (!item?.id || !item?.name || item.is_active === false) return;
      const updated = [...preference.stations]; updated[replacing] = item;
      changePreference({ ...preference, stations: updated }); setExpandedStation(null); setReplacing(null);
    }} />}
  </main>;
}
