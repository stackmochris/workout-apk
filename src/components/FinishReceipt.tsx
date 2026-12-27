import { SessionStats } from '../engine/sessionStats';

/** Local finish receipt: stats and PRs only. No photo, sheet export, or group send. */
export default function FinishReceipt({
  stats, focus, type, onClose, onCopyShare,
}: {
  stats: SessionStats;
  focus: string;
  type: string;
  onClose: () => void;
  onCopyShare: () => void;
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
        <p className="muted small">Saved on this device. Copy the workout JSON if you want to share or import it elsewhere.</p>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="ghost" type="button" onClick={onCopyShare}>Copy share JSON</button>
          <button className="primary" type="button" onClick={onClose}>Done</button>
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
