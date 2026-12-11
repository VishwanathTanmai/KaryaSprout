'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Mic, Square, Trash2, CheckCircle2 } from 'lucide-react';

export function VoicePitchRecorder({
  value,
  durationSec = 0,
  onChange,
  compact = false,
}: {
  value: string;
  durationSec?: number;
  onChange: (dataUrl: string, durationSec: number) => void;
  compact?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(durationSec || 0);
  const [err, setErr] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRef.current && mediaRef.current.state !== 'inactive') {
        mediaRef.current.stop();
      }
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRef.current && mediaRef.current.state !== 'inactive') {
      mediaRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setErr(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErr('Browser microphone recording is not supported in this context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      secRef.current = 0;
      setSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          onChange(dataUrl, Math.max(1, secRef.current));
        };
        reader.readAsDataURL(blob);
      };

      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = setInterval(() => {
        secRef.current += 1;
        setSeconds(secRef.current);
        if (secRef.current >= 30) stopRecording();
      }, 1000);
    } catch {
      setErr('Microphone permission denied. Allow mic access to record a 30s voice pitch.');
    }
  };

  return (
    <div className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] ${compact ? 'p-3' : 'p-4'} space-y-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
          <Mic className="w-3.5 h-3.5" />
          30-Second Browser Voice Pitch (Optional)
        </div>
        {recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="px-3 py-1.5 rounded-full bg-[#A6412C] text-white text-xs font-bold inline-flex items-center gap-1.5 animate-pulse"
          >
            <Square className="w-3 h-3" /> Stop ({seconds}s / 30s)
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startRecording}
              className="ks-badge-lime px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" /> {value ? 'Re-record' : 'Record 30s Pitch'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('', 0)}
                className="p-1.5 rounded-full border border-[var(--border-subtle)] text-xs hover:bg-red-500/10 text-red-600"
                title="Remove voice pitch"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {err && <p className="text-[11px] text-[#A6412C] font-medium">{err}</p>}

      {value && !recording && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#164C39] dark:text-[#DDF792] inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Voice intro ready ({seconds || durationSec || 1}s) — founders can play it directly in your application!
          </div>
          <audio controls src={value} className="w-full h-9" />
        </div>
      )}
    </div>
  );
}

