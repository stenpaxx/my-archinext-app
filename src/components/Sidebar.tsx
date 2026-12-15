import {
  Building2,
  Sun,
  LayoutGrid,
  Calculator,
  CalendarRange,
  FileCheck2,
  Zap,
  FolderOpen,
  Code2,
  X,
} from 'lucide-react';
import { useStore, useAttiva, EMPTY_STEPS } from '@/lib/store';

export type SectionId =
  | 'due-diligence'
  | 'audit-rai'
  | 'abachi'
  | 'computo'
  | 'cronoprogramma'
  | 'relazione-suet'
  | 'impianti'
  | 'documenti'
  | 'autolisp';

export interface SidebarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface WorkflowItemConfig {
  id: SectionId;
  numero: number;
  titolo: string;
  icon: typeof Building2;
}

const WORKFLOW_STEPS: WorkflowItemConfig[] = [
  { id: 'due-diligence', numero: 1, titolo: 'Due Diligence & PRG', icon: Building2 },
  { id: 'audit-rai', numero: 2, titolo: 'Audit & RAI', icon: Sun },
  { id: 'abachi', numero: 3, titolo: 'Abachi Vani & Infissi', icon: LayoutGrid },
  { id: 'computo', numero: 4, titolo: 'Computo Metrico', icon: Calculator },
  { id: 'cronoprogramma', numero: 5, titolo: 'Cronoprogramma', icon: CalendarRange },
  { id: 'relazione-suet', numero: 6, titolo: 'Relazione SUET', icon: FileCheck2 },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const commesse = useStore((s) => s.commesse);
  const selezionaCommessa = useStore((s) => s.selezionaCommessa);
  const commessaAttiva = useAttiva();
  const commessaId = commessaAttiva?.id ?? '';

  const stepsStore = useStore((s) =>
    commessaId ? (s.steps[commessaId] ?? EMPTY_STEPS) : EMPTY_STEPS
  );

  const completatiCount = WORKFLOW_STEPS.filter((item) => {
    const found =
      stepsStore.find((st) => st.numero === item.numero) ??
      stepsStore[item.numero - 1];
    return Boolean(found?.completato || found?.stato === 'completato');
  }).length;

  const avanzamentoPct = Math.round((completatiCount / WORKFLOW_STEPS.length) * 100);

  const codiceVisualizzato =
    commessaAttiva?.codiceCommessa ?? commessaAttiva?.codice ?? '—';

  const content = (
    <aside className="w-72 shrink-0 bg-slate-950 text-slate-100 flex flex-col justify-between min-h-screen border-r border-slate-800">
      <div className="p-4 space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-sm font-bold tracking-wide text-white">
                MY ARCHINEXT
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Assistente Tecnico Generativo
            </p>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Chiudi menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="commessa-attiva-select"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Commessa Attiva
          </label>
          <select
            id="commessa-attiva-select"
            value={commessaAttiva?.id ?? ''}
            onChange={(e) => selezionaCommessa(e.target.value || null)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            {commesse.length === 0 ? (
              <option value="">Nessuna commessa disponibile</option>
            ) : (
              commesse.map((c) => {
                const cod = c.codiceCommessa ?? c.codice;
                return (
                  <option key={c.id} value={c.id}>
                    {cod ? `${cod} — ${c.titolo}` : c.titolo}
                  </option>
                );
              })
            )}
          </select>

          {commessaAttiva && (
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>CODICE</span>
                <span className="font-mono font-semibold text-slate-200">
                  {codiceVisualizzato}
                </span>
              </div>
              {commessaAttiva.indirizzo && (
                <p className="text-[11px] text-slate-300 truncate">
                  {commessaAttiva.indirizzo}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            Workflow Commessa ({WORKFLOW_STEPS.length} Step)
          </div>
          <nav className="space-y-1">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const stepRecord =
                stepsStore.find((st) => st.numero === item.numero) ??
                stepsStore[item.numero - 1];
              const isDone = Boolean(
                stepRecord?.completato || stepRecord?.stato === 'completato'
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-white text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-bold ${
                        isActive
                          ? 'bg-slate-950 text-white'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {item.numero}
                    </span>
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <span className="truncate">{item.titolo}</span>
                  </div>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isDone ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            Archivio / Allegati / Tools
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('impianti')}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition ${
              activeSection === 'impianti'
                ? 'bg-slate-800 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Impianti CEI 64-8 / DM 37</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('documenti')}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition ${
              activeSection === 'documenti'
                ? 'bg-slate-800 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">Cassetto Documentale</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('autolisp')}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition ${
              activeSection === 'autolisp'
                ? 'bg-slate-800 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="truncate">AutoLISP CAD · Gialli/Rossi</span>
          </button>
        </div>
      </div>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Avanzamento Iter</span>
          <span className="text-slate-200">
            {completatiCount}/{WORKFLOW_STEPS.length} · {avanzamentoPct}%
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-400 transition-all"
            style={{ width: `${avanzamentoPct}%` }}
          />
        </div>
        <p className="text-[10px] text-slate-500 truncate">
          PRG · REC · DAC 90/2026
        </p>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10">{content}</div>
        </div>
      )}
    </>
  );
}

export default Sidebar;