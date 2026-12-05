import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';

export const HipaaLockScreen: React.FC = () => {
  const { patient, unlockSession } = useMedPortal();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = unlockSession(pin.trim());
    if (!ok) {
      setError('Invalid PIN. Use demo patient PIN 2468 to unlock.');
    } else {
      setError('');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-2.5 text-teal-700">
          <Lock className="w-5 h-5" aria-hidden="true" />
          <span className="text-xs font-semibold">MedPortal HIPAA Session Protection</span>
        </div>

        <h1 className="mt-3 text-xl font-semibold text-slate-900">
          Session Locked for Privacy
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Protected Health Information for <span className="font-medium text-slate-900">{patient.fullName}</span> is hidden. Enter your 4-digit patient PIN to resume.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="hipaa-pin-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Patient PIN (Demo PIN: <span className="font-mono font-semibold">2468</span>)
            </label>
            <input
              id="hipaa-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full px-4 py-2.5 text-center text-lg tracking-[0.5em] font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              autoFocus
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Unlock MedPortal
            </button>
            <button
              type="button"
              onClick={() => unlockSession('2468')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Quick Unlock (2468)
            </button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
          <span>Compliant with HIPAA 45 CFR §164.312(a)(2)(iii) Automatic Logoff</span>
        </div>
      </div>
    </div>
  );
};
