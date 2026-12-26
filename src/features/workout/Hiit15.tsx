import React, { useEffect, useMemo, useState } from 'react';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { exerciseApi } from '../../lib/api/exerciseApi';
import { ExerciseReplaceScreen } from '../../components/ExerciseReplaceScreen';
import type { Exercise } from '../../types';
import { hybridDuration, hybridProgress, initialHybridClock, moveHybridClock, pauseHybridClock, resumeHybridClock, tickHybridClock, HYBRID_PHASE_LABEL } from '../../domain/workout/hybrid15';
import { defaultHiitPreference, enrichHiitExercise, estimateHiitCalories, HIIT_ALTERNATIVES, HIIT_DESCRIPTION, HIIT_LEVELS, HIIT_STANDARD, HIIT_TITLE, hiitPlan, readHiitHistory, readHiitPreference, saveHiitPreference, saveHiitSession, type HiitExercise, type HiitPreference, type HiitSession } from '../../domain/workout/hiit15';

const primary = 'min-h-12 rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const caution = 'rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950';
const format = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const safety = 'Técnica antes da velocidade. Escolha a intensidade conforme seu preparo; se estiver retomando, comece moderado e aqueça por mais tempo se necessário. Não force dor. Pare e procure avaliação se tiver dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional.';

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

function MovementMedia({ movement }: { movement: HiitExercise }) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const video = movement.video_url;
  const image = movement.image_url || movement.thumbnail_url;
  // Existing Exercise catalog may contain video pages or direct media. Only native playback URLs
  // are displayed here; the clock never waits for an optional demonstration clip.
  if (video && !videoFailed && /^(?:https?:\/\/|\/)/i.test(video) && /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(video))
    return <figure className="overflow-hidden rounded-2xl bg-slate-100"><video aria-label={'Demonstração: ' + movement.name} className="max-h-52 w-full object-contain" src={video} controls muted playsInline preload="metadata" onError={() => setVideoFailed(true)} /><figcaption className="px-3 py-2 text-xs text-slate-600">Vídeo de referência (opcional); o cronômetro continua independente.</figcaption></figure>;
  if (image && !imageFailed && /^(?:https?:\/\/|\/)/i.test(image))
    return <figure className="overflow-hidden rounded-2xl bg-slate-100"><img src={image} alt={'Referência visual: ' + movement.name} className="max-h-48 w-full object-contain" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} /></figure>;
  return <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">Sem vídeo validado neste exercício. Siga as instruções de técnica.</p>;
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
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [clock, setClock] = useState(() => initialHybridClock(hiitPlan(preference.level, preference.stations)));
  const [sessionId, setSessionId] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');
  const [runningPhases, setRunningPhases] = useState<ReturnType<typeof hiitPlan>>([]);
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
    setRunningPhases(plan); setEndedEarly(false); setConfirmEnd(false); setEffort(''); setError('');
    setSessionId(crypto.randomUUID()); setClock(resumeHybridClock(initialHybridClock(plan), plan, performance.now())); setScreen('player');
  };
  const phase = runningPhases[clock.index];
  const nextPhase = runningPhases[clock.index + 1];
  const done = !endedEarly && clock.completedWork.length === 10 && clock.index === runningPhases.length;
  const save = () => {
    if (!user || !sessionId || effort === '') return;
    try {
      saveHiitSession(localStorage, user, { id: sessionId, completedAt: new Date().toISOString(), level: preference.level, names: runningPhases.filter(p => p.kind === 'work' && p.round === 1).map(p => p.name), completedStations: clock.completedWork.length, status: done ? 'complete' : 'partial', effort });
      setScreen('saved'); setError('');
    } catch { setError('Não foi possível salvar a sessão neste aparelho. Tente novamente.'); }
  };
  return <main className="mx-auto min-w-0 max-w-2xl space-y-4 px-4 pb-12 pt-6 sm:px-6">
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Cardio cronometrado</p><h1 className="text-2xl font-bold tracking-tight text-slate-900">{HIIT_TITLE}</h1></div>
      {screen === 'setup' && <button className={secondary} onClick={goBack}>Voltar</button>}
    </header>
    {screen === 'setup' && <>
      <section className={card + ' space-y-4'}>
        <p className="text-sm text-slate-700">{HIIT_DESCRIPTION}</p>
        <div className="grid grid-cols-3 gap-1 text-center text-xs text-slate-600"><div className="rounded-xl bg-slate-50 p-2"><b className="block text-lg text-slate-900">3 min</b>Aquecer</div><div className="rounded-xl bg-blue-50 p-2"><b className="block text-lg text-blue-800">10 min</b>Circuito</div><div className="rounded-xl bg-slate-50 p-2"><b className="block text-lg text-slate-900">2 min</b>Desacelerar</div></div>
        <fieldset><legend className="mb-2 font-bold text-slate-900">Escolha a intensidade</legend><div className="grid grid-cols-3 gap-2">
          {HIIT_LEVELS.map(l => <button key={l.id} type="button" aria-pressed={preference.level === l.id} className={secondary + ' min-w-0 !px-1 ' + (preference.level === l.id ? '!border-blue-500 !bg-blue-50 !text-blue-900' : '')} onClick={() => changePreference({ ...preference, level: l.id })}>{l.label}<span className="block text-xs">{l.work}s / {l.rest}s</span></button>)}
        </div></fieldset>
        <p className="text-sm text-slate-700">Esforço percebido alvo: <b>{selected.effort}</b>. Sem esforço máximo; reduza a velocidade se perder o controle.</p>
        <details className="rounded-xl border border-slate-200 p-3 text-sm text-slate-700"><summary className="cursor-pointer font-semibold">Estimar gasto de energia</summary><div className="mt-3 space-y-2"><label className="block text-xs font-semibold">Seu peso (kg), opcional<input type="number" min={30} max={300} step="0.1" value={weight} onChange={e => setWeight(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2" /></label>
          {estimate && <p className="text-base font-bold text-slate-900">≈ {estimate[0]}–{estimate[1]} kcal totais em 15 min</p>}
          <p className="text-xs leading-relaxed">Estimativa ilustrativa por peso e faixas de MET, não uma medição do treino. Substituições e ritmo alteram o gasto. Pode se aproximar de uma caminhada mais longa, mas não garante equivalência com 30–40 minutos de corrida. Referência: <a href="https://pacompendium.com/conditioning-exercise/" target="_blank" rel="noreferrer" className="underline">2024 Adult Compendium</a>.</p>
        </div></details>
      </section>
      <section className={card + ' space-y-4'}>
        <div className="flex items-center justify-between gap-2"><div><h2 className="text-lg font-bold text-slate-900">Sua ficha</h2><p className="text-xs text-slate-600">5 estações · 2 voltas</p></div><button type="button" onClick={() => changePreference({ ...preference, stations: [...HIIT_STANDARD] })} className={secondary}>Restaurar padrão</button></div>
        <p className="text-sm text-slate-600">Cada estação é editável. A troca vale nas duas voltas e mantém o tempo de 15 minutos. Você pode escolher qualquer exercício da biblioteca; para manter o objetivo aeróbico, prefira movimentos de cardio.</p>
        <ol className="divide-y divide-slate-100">{stations.map((s, i) => <li key={i} className="flex items-center gap-2 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-sm font-bold text-blue-800">{i + 1}</span>
          <div className="min-w-0 flex-1"><p className="break-words font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{selected.work}s esforço · {selected.rest}s recuperação{s.impact && ' · Impacto ' + s.impact.toLowerCase()}</p>
            {s.technical_tips && <details className="mt-1 text-xs text-slate-600"><summary className="cursor-pointer">Técnica e adaptação</summary><p className="mt-1 leading-relaxed">{s.technical_tips}</p></details>}
          </div>
          <button className={secondary + ' shrink-0'} type="button" aria-label={'Substituir ' + s.name} onClick={() => setReplacing(i)}>Substituir</button>
        </li>)}</ol>
        {libraryLoading && <p role="status" className="text-xs text-slate-600">Carregando a biblioteca. As opções do programa já estão disponíveis.</p>}
        {libraryError && <p role="alert" className="text-xs text-amber-900">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      </section>
      <p className={caution}>{safety}</p>
      <button className={primary + ' w-full'} onClick={start}>Iniciar · 15:00</button>
      {replacing !== null && <ExerciseReplaceScreen key={replacing} isOpen onClose={() => setReplacing(null)} availableExercises={available} currentExercise={{ ...stations[replacing], exercise_id: stations[replacing].id, replacement_context: 'cardio' }} replacingIndex={replacing} favoriteIds={favoriteIds} onSelect={(item: HiitExercise) => {
        if (!item?.id || !item?.name || item.is_active === false) return;
        const updated = [...preference.stations]; updated[replacing] = item;
        changePreference({ ...preference, stations: updated }); setReplacing(null);
      }} />}
    </>}
    {screen === 'player' && phase && <>
      <section className={card + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-bold text-blue-700">{phase.kind === 'rest' ? 'Recuperação ativa' : HYBRID_PHASE_LABEL[phase.kind]}</span><span className="text-slate-600">{phase.round && ('Volta ' + phase.round + '/2 · Estação ' + phase.station + '/5')}</span></div>
        <div role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={900} aria-valuenow={Math.floor(hybridProgress(clock, runningPhases))} className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{ width: hybridProgress(clock, runningPhases) / hybridDuration(runningPhases) * 100 + '%' }} /></div>
        <p className="text-xs text-slate-500">{format(Math.floor(hybridProgress(clock, runningPhases)))} / 15:00 · {clock.completedWork.length}/10 estações</p>
        <p className="text-center text-6xl font-black tabular-nums tracking-tight text-slate-900 sm:text-7xl" aria-label="Tempo restante">{format(Math.ceil(clock.remainingMs / 1000))}</p>
        <div aria-live="polite" className="space-y-2"><h2 className="text-2xl font-bold text-slate-900">{phase.name}</h2><p className="text-sm leading-relaxed text-slate-700">{phase.instruction}</p>
          {phase.movement?.technical_tips && <p className="text-sm text-slate-600"><b>Técnica: </b>{phase.movement.technical_tips}</p>}
          {phase.movement?.equipment && <p className="text-xs text-slate-600">Equipamento: {phase.movement.equipment}</p>}
          <p className="text-xs text-slate-500">Próximo: {nextPhase?.name || 'Registro da sessão'}</p>
        </div>
        {phase.movement && <div key={phase.id}><MovementMedia movement={phase.movement} /></div>}
      </section>
      <div className="grid grid-cols-3 gap-2">
        <button className={secondary} disabled={clock.index === 0 || confirmEnd} onClick={() => setClock(c => moveHybridClock(c, runningPhases, -1, performance.now()))}>Voltar fase</button>
        <button className={primary} disabled={confirmEnd} onClick={() => setClock(c => c.endAt === null ? resumeHybridClock(c, runningPhases, performance.now()) : pauseHybridClock(c, runningPhases, performance.now()))}>{clock.endAt === null ? 'Retomar' : 'Pausar'}</button>
        <button className={secondary} disabled={confirmEnd} onClick={() => setClock(c => moveHybridClock(c, runningPhases, 1, performance.now()))}>Pular fase</button>
      </div>
      {clock.endAt === null && !confirmEnd && <p className="text-center text-sm text-slate-600">Pausado. Retome quando estiver pronto.</p>}
      {confirmEnd ? <section className={card + ' space-y-3'}><p className="font-semibold">Encerrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button className={secondary} onClick={() => setConfirmEnd(false)}>Continuar pausado</button><button className={primary} onClick={() => { setEndedEarly(true); setConfirmEnd(false); setScreen('summary'); }}>Encerrar</button></div></section> : <button className={secondary + ' w-full !text-red-700'} onClick={() => { setClock(c => pauseHybridClock(c, runningPhases, performance.now())); setConfirmEnd(true); }}>Encerrar treino</button>}
      <p className={caution}>{safety}</p>
    </>}
    {screen === 'summary' && <section className={card + ' space-y-4'}>
      <h2 className="text-xl font-bold text-slate-900">{done ? 'Treino concluído' : 'Sessão parcial'}</h2>
      <p className="text-sm text-slate-600">{selected.label} · {clock.completedWork.length}/10 estações concluídas.</p>
      <label className="block text-sm font-semibold text-slate-800">Esforço percebido (1–10)<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 p-2" value={effort} onChange={e => setEffort(e.target.value ? Number(e.target.value) : '')}><option value="">Selecione</option>{Array.from({ length: 10 }, (_, i) => i + 1).map(i => <option key={i} value={i}>{i}</option>)}</select></label>
      <p className="text-xs text-slate-600">O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <button className={primary + ' w-full'} disabled={effort === '' || !user} onClick={save}>Salvar sessão</button>
    </section>}
    {screen === 'saved' && <section className={card + ' space-y-4'}><h2 className="text-xl font-bold text-slate-900">Sessão registrada</h2><p className="text-sm text-slate-600">Inclua dias de recuperação entre sessões intensas.</p><button className={primary + ' w-full'} onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className={secondary + ' w-full'} onClick={() => navigate('dashboard')}>Voltar ao início</button></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </main>;
}
