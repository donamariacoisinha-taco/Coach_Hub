import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Hybrid15Media from './Hybrid15Media';
import { videoForPhase, tickHybridPlayer, pauseHybridPlayer, moveHybridPlayer, syncHybridVideo } from '../../domain/workout/hybrid15Media';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { HYBRID_TITLE, HYBRID_DESCRIPTION, HYBRID_EQUIPMENT, HYBRID_SAFETY, HYBRID_WEEKS, HYBRID_PHASE_LABEL, hybridPlan, hybridDuration, initialHybridClock, resumeHybridClock, hybridProgress, hybridRounds, readHybridHistory, saveHybridSession, type HybridWeek, type HybridSession } from '../../domain/workout/hybrid15';

const primary = 'min-h-12 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const safety = 'rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950';
const formatTime = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

export function Hybrid15CatalogCard() {
  const { navigate } = useNavigation();
  return <article className={card + ' flex min-w-0 flex-col gap-3'}>
    <p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Programa cronometrado</p>
    <h3 className="text-lg font-bold text-slate-900">{HYBRID_TITLE}</h3>
    <p className="text-sm text-slate-600">{HYBRID_DESCRIPTION}</p>
    <div className="flex flex-wrap gap-2 text-xs text-slate-700">
      {['15 min', 'Iniciante', '3x/semana', 'calistenia', 'HIIT', 'sem impacto'].map(tag => <span key={tag} className="rounded-md bg-slate-100 px-2 py-1">{tag}</span>)}
    </div>
    <p className="text-xs text-slate-600">{HYBRID_EQUIPMENT}</p>
    <button className={primary + ' mt-auto w-full'} onClick={() => navigate('hybrid15')}>Ver programa</button>
  </article>;
}

export function Hybrid15History() {
  const userId = useAuthStore(state => state.session?.user?.id as string | undefined);
  const [records, setRecords] = useState<HybridSession[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    setRecords([]); setError('');
    if (!userId) return;
    try { setRecords(readHybridHistory(localStorage, userId)); }
    catch { setError('Não foi possível ler o histórico neste aparelho.'); }
  }, [userId]);
  return <section className={card + ' space-y-4'}>
    <h3 className="text-lg font-bold text-slate-900">Híbrido 15 · sessões cronometradas</h3>
    <p className="text-sm text-slate-500">Histórico deste aparelho, separado das cargas e séries de musculação.</p>
    {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : !records.length ? <p className="text-sm text-slate-600">Nenhuma sessão registrada.</p> : <>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Sessões completas</p><p className="text-xl font-bold">{records.filter(r => r.status === 'complete').length}</p></div>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Estações realizadas</p><p className="text-xl font-bold">{records.reduce((n, r) => n + r.stations.length, 0)}</p></div>
      </div>
      {records.map(record => <details key={record.id} className="rounded-2xl border border-slate-200 p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-slate-900">{new Date(record.completedAt).toLocaleString('pt-BR')} · Semana {record.week} · {record.status === 'complete' ? 'Completa' : 'Parcial'}</summary>
        <p className="mt-2 text-slate-700">{record.rounds}/2 voltas · {record.stations.length}/10 estações · esforço {record.effort}/10</p>
        <p className="text-slate-600">Dor/desconforto: {record.discomfort ? 'Sim' : 'Não'}{record.alternative ? ' · Alternativa 35/25' : ''}</p>
        {record.notes && <p className="mt-2 break-words whitespace-pre-wrap text-slate-600">{record.notes}</p>}
        {Object.entries(record.reps).map(([id, count]) => <p key={id} className="text-xs text-slate-600">{hybridPlan(record.week, record.alternative).find(p => p.id === id)?.name || id} ({id.slice(1, 2)}ª volta): {count} rep.</p>)}
      </details>)}
    </>}
  </section>;
}

export default function Hybrid15() {
  const { navigate, goBack } = useNavigation();
  const userId = useAuthStore(state => state.session?.user?.id as string | undefined);
  const [week, setWeek] = useState<HybridWeek>(1);
  const [alternative, setAlternative] = useState(false);
  const phases = useMemo(() => hybridPlan(week, alternative), [week, alternative]);
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [clock, setClock] = useState(() => initialHybridClock(hybridPlan(1)));
  const [sessionId, setSessionId] = useState('');
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [reps, setReps] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [discomfort, setDiscomfort] = useState(false);
  const [error, setError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [narration, setNarration] = useState(true);
  useEffect(() => {
    if (screen !== 'player' || clock.endAt === null) return;
    const update = () => setClock(c => tickHybridPlayer(c, phases, performance.now()));
    const timer = videoForPhase(phases[clock.index]) ? undefined : window.setInterval(update, 100);
    const onVisibility = () => { if (document.hidden) setClock(c => pauseHybridPlayer(c, phases, performance.now())); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { if (timer !== undefined) window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility); };
  }, [screen, clock.endAt, clock.index, phases]);
  useEffect(() => {
    if (screen === 'player' && clock.index === phases.length) setScreen('summary');
  }, [screen, clock.index, phases.length]);
  useEffect(() => {
    if (screen !== 'player' && screen !== 'summary') return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [screen]);

  const start = () => {
    if (!userId) { setError('Entre na sua conta ou no modo visitante para começar.'); return; }
    setError(''); setEndedEarly(false); setEffort(''); setReps({}); setNotes(''); setDiscomfort(false);
    setSessionId(crypto.randomUUID());
    setClock(resumeHybridClock(initialHybridClock(phases), phases, performance.now()));
    setScreen('player');
  };
  const onVideoProgress = useCallback((id: string, elapsed: number, ended: boolean) => {
    setClock(c => syncHybridVideo(c, phases, id, elapsed, ended, performance.now()));
  }, [phases]);
  const phase = phases[clock.index];
  const next = phases[clock.index + 1];
  const progress = hybridProgress(clock, phases);
  const complete = !endedEarly && clock.index === phases.length && clock.completedWork.length === 10;
  const save = () => {
    if (!userId || effort === '' || effort < 1 || effort > 10 || !Number.isInteger(effort) || !sessionId || saving) return;
    setSaving(true); setError('');
    try {
      const stations = clock.completedWork;
      const savedReps: Record<string, number> = {};
      for (const id of stations) { const count = reps[id]; if (typeof count === 'number') savedReps[id] = count; }
      saveHybridSession(localStorage, userId, { id: sessionId, completedAt: new Date().toISOString(), week, alternative: week === 4 && alternative, status: complete ? 'complete' : 'partial', stations, rounds: hybridRounds(stations), effort, reps: savedReps, notes: notes.trim(), discomfort });
      setScreen('saved');
    } catch { setError('Não foi possível salvar neste aparelho. Seus dados permanecem nesta tela; tente novamente.'); }
    finally { setSaving(false); }
  };

  return <main className="mx-auto min-w-0 max-w-2xl space-y-4 px-4 pb-12 pt-6 sm:px-6">
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Treino cronometrado</p><h1 className="text-2xl font-bold tracking-tight text-slate-900">{HYBRID_TITLE}</h1></div>
      {screen === 'setup' && <button className={secondary} onClick={goBack}>Voltar</button>}
    </header>
    {screen === 'setup' && <>
      <section className={card + ' space-y-4'}>
        <p className="text-sm text-slate-700">{HYBRID_DESCRIPTION}</p>
        <p className="text-sm text-slate-600">15 min · Iniciante · 3x/semana · sem impacto</p>
        <p className="text-sm text-slate-600">{HYBRID_EQUIPMENT}</p>
        <fieldset><legend className="mb-2 font-bold text-slate-900">Semana de treino</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {HYBRID_WEEKS.map(w => <button key={w.week} type="button" aria-pressed={week === w.week} className={secondary + (week === w.week ? ' !border-blue-500 !bg-blue-50 !text-blue-900' : '')} onClick={() => { setWeek(w.week); setAlternative(false); }}>Semana {w.week}<span className="block text-xs">{w.work}s / {w.rest}s</span></button>)}
          </div>
        </fieldset>
        {week === 4 && <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1 size-4" checked={alternative} onChange={e => setAlternative(e.target.checked)} /> Manter 35/25 e usar variação mais difícil, se a técnica estiver boa.</label>}
        <p className="text-sm font-medium text-slate-800">Esforço alvo: {HYBRID_WEEKS[week - 1].effort}</p>
        {week >= 3 && <p className="text-sm text-slate-600">Avance somente se técnica e recuperação estiverem boas. Reavalie após a semana 4.</p>}
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">2 min aquecimento + 11 min circuito (2 voltas, 5 estações e pausa de 1 min) + 2 min volta à calma.</div>
        <p className="text-sm text-slate-600">Sugestão: segunda, quarta e sexta, com descanso entre sessões. Caminhada leve nos outros dias é opcional.</p>
      </section>
      <p className={safety}>{HYBRID_SAFETY}</p>
      <button className={primary + ' w-full'} onClick={start}>Iniciar · 15:00</button>
    </>}
    {screen === 'player' && phase && <>
      <section className={card + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-bold text-blue-700">{HYBRID_PHASE_LABEL[phase.kind]}</span><span className="text-slate-600">Semana {week}{phase.round && ' · Volta ' + phase.round + '/2'}{phase.station && ' · Estação ' + phase.station + '/5'}</span></div>
        <div role="progressbar" aria-label="Progresso programado" aria-valuemin={0} aria-valuemax={hybridDuration(phases)} aria-valuenow={Math.floor(progress)} className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{width: progress / hybridDuration(phases) * 100 + '%'}} /></div>
        <p className="text-xs text-slate-500">Progresso: {formatTime(Math.floor(progress))} / 15:00 · {clock.completedWork.length}/10 estações realizadas</p>
        <p className="text-center text-6xl font-black tabular-nums tracking-tight text-slate-900 sm:text-7xl" aria-label="Tempo restante">{formatTime(Math.ceil(clock.remainingMs / 1000))}</p>
        <Hybrid15Media phase={phase} running={clock.endAt !== null} narration={narration} onNarrationChange={setNarration} onVideoProgress={onVideoProgress} />
        <div aria-live="polite" className="space-y-2"><h2 className="text-xl font-bold text-slate-900">{phase.name}</h2><p className="text-sm leading-relaxed text-slate-700">{phase.instruction}</p><p className="text-xs text-slate-500">Próximo: {next ? HYBRID_PHASE_LABEL[next.kind] + ' · ' + next.name : 'Registro da sessão'}</p></div>
        {phase.exercise && <dl className="space-y-2 text-sm text-slate-700">
          <div><dt className="font-semibold">Técnica</dt><dd>{phase.exercise.technique}</dd></div>
          <div><dt className="font-semibold">Músculos-alvo</dt><dd>{phase.exercise.muscles}</dd></div>
          <div><dt className="font-semibold">Mais fácil</dt><dd>{phase.exercise.easier}</dd></div>
          <div><dt className="font-semibold">Mais difícil</dt><dd>{phase.exercise.harder}</dd></div>
          <div><dt className="font-semibold text-amber-900">Segurança</dt><dd>{phase.exercise.safety}</dd></div>
        </dl>}
      </section>
      <div className="grid grid-cols-3 gap-2">
        <button className={secondary} disabled={clock.index === 0 || confirmEnd} onClick={() => setClock(c => moveHybridPlayer(c, phases, -1, performance.now()))}>Voltar fase</button>
        <button className={primary} disabled={confirmEnd} onClick={() => setClock(c => c.endAt === null ? resumeHybridClock(c, phases, performance.now()) : pauseHybridPlayer(c, phases, performance.now()))}>{clock.endAt === null ? 'Retomar' : 'Pausar'}</button>
        <button className={secondary} disabled={confirmEnd} onClick={() => setClock(c => moveHybridPlayer(c, phases, 1, performance.now()))}>Pular fase</button>
      </div>
      {clock.endAt === null && !confirmEnd && <p className="text-center text-sm text-slate-600">Pausado. Retome quando estiver pronto.</p>}
      {confirmEnd ? <div role="alert" className={card + ' space-y-3'}><p className="font-semibold">Encerrar e registrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button className={secondary} onClick={() => setConfirmEnd(false)}>Continuar pausado</button><button className={primary} onClick={() => { setEndedEarly(true); setConfirmEnd(false); setScreen('summary'); }}>Encerrar</button></div></div> : <button className={secondary + ' w-full !text-red-700'} onClick={() => { setClock(c => pauseHybridPlayer(c, phases, performance.now())); setConfirmEnd(true); }}>Encerrar treino</button>}
      <p className={safety}>{HYBRID_SAFETY}</p>
    </>}
    {screen === 'summary' && <section className={card + ' space-y-4'}>
      <h2 className="text-xl font-bold text-slate-900">{complete ? 'Treino concluído' : 'Sessão parcial'}</h2>
      <p className="text-sm text-slate-600">Semana {week} · {hybridRounds(clock.completedWork)}/2 voltas · {clock.completedWork.length}/10 estações</p>
      <label className="block text-sm font-semibold text-slate-800">Esforço percebido (1–10)<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 p-2" value={effort} onChange={e => setEffort(e.target.value ? Number(e.target.value) : '')}><option value="">Selecione</option>{Array.from({length: 10}, (_, i) => i + 1).map(i => <option key={i} value={i}>{i}</option>)}</select></label>
      <details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer font-semibold text-sm">Repetições por estação (opcional)</summary><div className="mt-3 space-y-2">{phases.filter(p => p.kind === 'work' && clock.completedWork.includes(p.id)).map(p => <label key={p.id} className="flex items-center justify-between gap-2 text-xs text-slate-700"><span>{p.round}ª volta · {p.name}</span><input aria-label={'Repetições ' + p.round + 'ª volta ' + p.name} type="number" inputMode="numeric" min={0} max={999} className="min-h-10 w-20 rounded-lg border border-slate-200 p-2" value={reps[p.id] ?? ''} onChange={e => { const raw = e.target.value; setReps(old => { const result = {...old}; if (!raw) delete result[p.id]; else if (Number.isInteger(Number(raw)) && Number(raw) >= 0 && Number(raw) <= 999) result[p.id] = Number(raw); return result; }); }} /></label>)}</div></details>
      <label className="block text-sm font-semibold text-slate-800">Observações<textarea rows={3} maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal" /></label>
      <label className="flex items-center gap-2 text-sm text-slate-800"><input type="checkbox" checked={discomfort} onChange={e => setDiscomfort(e.target.checked)} className="size-5" /> Senti dor ou desconforto</label>
      {discomfort && <p className={safety}>Não force dor articular. {HYBRID_SAFETY}</p>}
      <p className="text-xs text-slate-500">O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <button className={primary + ' w-full'} disabled={effort === '' || !userId || saving} onClick={save}>Salvar sessão</button>
    </section>}
    {screen === 'saved' && <section className={card + ' space-y-4'}><h2 className="text-xl font-bold text-slate-900">Sessão registrada</h2><p className="text-sm text-slate-600">Descanse pelo menos um dia antes do próximo circuito.</p><button className={primary + ' w-full'} onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className={secondary + ' w-full'} onClick={() => navigate('dashboard')}>Voltar ao início</button></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </main>;
}
