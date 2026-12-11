'use client';

import React, { useRef, useState } from 'react';
import { PenTool, Eraser, CheckCircle2, X, ShieldCheck } from 'lucide-react';

export function OfferESignModal({
  open,
  startupName,
  roleTitle,
  defaultName,
  busy,
  onClose,
  onSignConfirm,
}: {
  open: boolean;
  startupName: string;
  roleTitle: string;
  defaultName: string;
  busy: boolean;
  onClose: () => void;
  onSignConfirm: (payload: { signatureDataUrl: string; signatureTypedName: string }) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [typedName, setTypedName] = useState(defaultName || '');

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.strokeStyle = '#164C39';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setDrawing(true);
    setHasStroke(true);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handleUp = () => setDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const dataUrl = hasStroke && canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
    onSignConfirm({
      signatureDataUrl: dataUrl,
      signatureTypedName: typedName.trim() || defaultName || 'Candidate',
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleConfirm}
        className="w-full max-w-lg rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="ks-badge-lime inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
              <ShieldCheck className="w-3 h-3" /> Verified Digital Offer Signature
            </span>
            <h2 className="font-display text-xl font-bold text-[var(--text-ink)] mt-1.5">
              Sign &amp; Accept Offer Letter
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {roleTitle} · {startupName}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--text-ink)]">Full Legal Name *</label>
          <input
            type="text"
            required
            minLength={2}
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Type your full name as electronic signature"
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--text-ink)] inline-flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
              Draw Signature Below (Optional)
            </span>
            <button type="button" onClick={clearCanvas} className="inline-flex items-center gap-1 text-[11px] underline">
              <Eraser className="w-3 h-3" /> Clear
            </button>
          </div>
          <canvas
            ref={canvasRef}
            width={480}
            height={140}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerLeave={handleUp}
            className="w-full h-36 rounded-2xl bg-white border-2 border-dashed border-[#164C39]/35 touch-none cursor-crosshair"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="ks-btn-secondary text-xs">
            Cancel
          </button>
          <button type="submit" disabled={busy || !typedName.trim()} className="ks-btn-primary text-xs">
            <CheckCircle2 className="w-4 h-4" />
            {busy ? 'Generating Audit Certificate...' : 'Sign & Accept Formal Offer'}
          </button>
        </div>
      </form>
    </div>
  );
}

