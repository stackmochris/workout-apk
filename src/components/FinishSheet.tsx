import { useRef, useState } from 'react';
import { SessionStats } from '../engine/sessionStats';
import {
  OverlayPlacement, DEFAULT_PLACEMENT, clampPlacement, bakeComposite, buildFinishCard,
} from '../lib/finishPhoto';

/**
 * Finish receipt + photo. Overlay (stats card) is draggable and scalable
 * (40–110%) before send; nothing bakes until Share/Save. Share queues the
 * composite for the group chat — sending itself needs confirmation in chat,
 * the app never posts directly. Bake/share failures are loud, with retry.
 */
export default function FinishSheet({
  stats, focus, type, onClose, onExport, onQueueShare,
}: {
  stats: SessionStats;
  focus: string;
  type: string;
  onClose: () => void;
  onExport: () => void;
  /** Queue composite+text for group send after chat confirmation. */
  onQueueShare?: (blob: Blob | null, text: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; start: OverlayPlacement } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [placement, setPlacement] = useState<OverlayPlacement>(DEFAULT_PLACEMENT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [include, setInclude] = useState({ time: true, reps: true, volume: true, prs: true, failure: true, drops: true });

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setPhoto(String(r.result)); setPlacement(DEFAULT_PLACEMENT); setError(null); };
    r.onerror = () => setError('Photo could not be read. Try again.');
    r.readAsDataURL(f);
  };

  const lines = [
    `${focus} ${type}`,
    include.time && stats.durationMin != null ? `${stats.durationMin} min` : null,
    include.reps ? `${stats.totalReps} reps` : null,
    include.volume && stats.totalVolume > 0 ? `${Math.round(stats.totalVolume)} kg volume` : null,
    include.prs && stats.prs.length ? `PRs: ${stats.prs.map((p) => p.movement).join(', ')}` : null,
    include.failure && stats.failureSets ? `${stats.failureSets} to failure` : null,
    include.drops && stats.dropSets ? `${stats.dropSets} drop sets` : null,
  ].filter(Boolean).join(' · ');

  const bake = async (): Promise<Blob | null> => {
    if (!photo) return null;
    const card = buildFinishCard({
      focus, type, dateLabel: new Date().toLocaleDateString('en-NZ'),
      durationMin: stats.durationMin ?? 0, volumeKg: stats.totalVolume, reps: stats.totalReps,
      prMovements: stats.prs.map((p) => p.movement),
      failureSets: stats.failureSets, dropSets: stats.dropSets,
      include: { duration: include.time, volume: include.volume, reps: include.reps, prs: include.prs, failures: include.failure, drops: include.drops },
    });
    return bakeComposite(photo, card, placement);
  };

  const share = async () => {
    setBusy(true); setError(null);
    try {
      const blob = await bake();
      if (onQueueShare) { onQueueShare(blob, lines); return; }
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], 'workout.jpg', { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'Workout', text: lines, files: [file] });
          return;
        }
      }
      if (navigator.share) await navigator.share({ title: 'Workout', text: lines });
      else { await navigator.clipboard.writeText(lines); alert('Stats copied'); }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        setError(`Share failed: ${(e as Error)?.message ?? 'unknown error'}. Your photo and placement are kept — tap Share to retry.`);
      }
    } finally { setBusy(false); }
  };

  const savePhoto = async () => {
    setBusy(true); setError(null);
    try {
      const blob = await bake();
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'workout.jpg'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      setError(`Save failed: ${(e as Error)?.message ?? 'unknown error'}. Tap Save photo to retry.`);
    } finally { setBusy(false); }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, start: placement };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current; const frame = frameRef.current;
    if (!d || !frame) return;
    const r = frame.getBoundingClientRect();
    setPlacement(clampPlacement({
      ...d.start,
      dx: d.start.dx + (e.clientX - d.x) / r.width,
      dy: d.start.dy + (e.clientY - d.y) / r.height,
    }));
  };
  const endDrag = () => { dragRef.current = null; };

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
          <Stat label="Time" value={stats.durationMin != null ? `${stats.durationMin} min` : '–'} on={include.time} toggle={() => setInclude((s) => ({ ...s, time: !s.time }))} />
          <Stat label="Reps" value={String(stats.totalReps)} on={include.reps} toggle={() => setInclude((s) => ({ ...s, reps: !s.reps }))} />
          <Stat label="Volume" value={stats.totalVolume ? `${Math.round(stats.totalVolume)} kg` : '–'} on={include.volume} toggle={() => setInclude((s) => ({ ...s, volume: !s.volume }))} />
          <Stat label="Working" value={String(stats.workingSets)} />
          <Stat label="To failure" value={String(stats.failureSets)} on={include.failure} toggle={() => setInclude((s) => ({ ...s, failure: !s.failure }))} />
          <Stat label="Drop sets" value={String(stats.dropSets)} on={include.drops} toggle={() => setInclude((s) => ({ ...s, drops: !s.drops }))} />
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
        <button className="ghost wide" onClick={() => fileRef.current?.click()}>{photo ? 'Retake photo' : 'Take photo'}</button>
        {!photo && <p className="muted small">No photo? Skip it — Share sends the stats text only.</p>}
        {photo && (
          <>
            <div ref={frameRef} style={{ position: 'relative', marginTop: 12, borderRadius: 12, overflow: 'hidden', touchAction: 'none' }}>
              <img src={photo} alt="Workout" style={{ width: '100%', display: 'block' }} draggable={false} />
              <div
                role="slider" aria-label="Overlay position — drag to move"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove}
                onPointerUp={endDrag} onPointerCancel={endDrag}
                style={{
                  position: 'absolute', left: '4%', right: '4%', bottom: '4%',
                  transform: `translate(${placement.dx * 100}%, ${placement.dy * 100}%) scale(${placement.scale})`,
                  transformOrigin: 'bottom right', cursor: 'grab', touchAction: 'none',
                  background: 'rgba(0,0,0,.65)', color: '#fff', borderRadius: 10, padding: '10px 12px',
                  fontSize: 13, lineHeight: 1.4,
                }}>
                <strong>{focus} {type}</strong><br />{lines}
              </div>
            </div>
            <p className="muted small">Drag the card so it doesn't cover you.</p>
            <label className="form">Overlay size {Math.round(placement.scale * 100)}%
              <input type="range" min={40} max={110} value={Math.round(placement.scale * 100)}
                onChange={(e) => setPlacement((p) => clampPlacement({ ...p, scale: Number(e.target.value) / 100 }))} />
            </label>
            <button className="ghost" onClick={() => setPlacement(DEFAULT_PLACEMENT)}>Reset overlay</button>
          </>
        )}
        {error && <div className="banner warn" role="alert"><strong>Didn't land</strong><span>{error}</span></div>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="ghost" onClick={onClose}>Done</button>
          <button className="ghost" onClick={onExport}>Export</button>
          {photo && <button className="ghost" disabled={busy} onClick={savePhoto}>Save photo</button>}
          <button className="primary" disabled={busy} onClick={share}>{busy ? 'Working…' : 'Share'}</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, on, toggle }: { label: string; value: string; on?: boolean; toggle?: () => void }) {
  return (
    <button type="button" className={`chip ${on === false ? '' : 'on'}`} onClick={toggle} style={{ textAlign: 'left', opacity: on === false ? 0.5 : 1 }}>
      <small style={{ display: 'block', opacity: 0.7 }}>{label}</small>
      <strong className="nums">{value}</strong>
    </button>
  );
}
