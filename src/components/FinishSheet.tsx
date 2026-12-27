import { SessionStats } from '../engine/sessionStats';

/**
 * Finish receipt. Local-only build: no photo, no share/send, no export
 * prompt. Stats are shown once and dismissed; the session is already saved
 * on this device.
 */
export default function FinishSheet({
  stats, focus, type, onClose,
}: {
  stats: SessionStats;
  focus: string;
  type: string;
  onClose: () => void;
}) {
  return (
    <div className="sheet" onClick={onClose}>
      <div className="sheet-body receipt" onClick={(e) => e.stopPropagation()} style={{ maxHeight: '90vh', overflow: 'auto' }}>
        <header className="receipt-heading"><h3>Workout saved</h3><p>{focus} · {type}</p></header>
        {stats.prs.length > 0 && (
          <div className="receipt-records">
            <strong>{stats.prs.length === 1 ? 'New personal record' : `${stats.prs.length} new personal records`}</strong>
            <ul>{stats.prs.map((p) => (
              <li key={p.movement}>{p.movement}: <b className="tick-num">{p.weight}</b> kg × <b className="tick-num">{p.reps}</b></li>
            ))}</ul>
          </div>
        )}
        <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, margin: '12px 0' }}>
          <Stat label="Time" value={stats.durationMin != null ? `${stats.durationMin} min` : '–'} />
          <Stat label="Reps" value={String(stats.totalReps)} />
          <Stat label="Volume" value={stats.totalVolume ? `${Math.round(stats.totalVolume)} kg` : '–'} />
          <Stat label="Working" value={String(stats.workingSets)} />
          <Stat label="To failure" value={String(stats.failureSets)} />
          <Stat label="Drop sets" value={String(stats.dropSets)} />
        </div>
        <p className="muted small">Saved on this device only.</p>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="chip on" style={{ textAlign: 'left' }}>
      <small style={{ display: 'block', opacity: 0.7 }}>{label}</small>
      <strong className="nums">{value}</strong>
    </div>
  );
}
