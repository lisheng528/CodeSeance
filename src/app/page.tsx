"use client";
import React, { useState } from "react";
import { Ghost, Skull, Sparkles, Volume2, VolumeX, Wand2, Code2, ShieldAlert, CheckCircle2 } from "lucide-react";

const SAMPLES: Record<string, { title: string; code: string; ghost: string; line: number; story: string; fixNote: string; bad: string; good: string }> = {
  sqli: {
    title: "Cursed Vault (Python SQLi)",
    code: 'import sqlite3\n\ndef login(user, pwd):\n    conn = sqlite3.connect("users.db")\n    q = f"SELECT * FROM users WHERE u=\'{user}\' AND p=\'{pwd}\'"\n    return conn.execute(q).fetchone()',
    ghost: "The Injector Wraith (Eldritch)",
    line: 5,
    story: "Beware! Raw string interpolation opens a dark portal into your database crypt. Any wandering demon can whisper OR 1=1 and steal every soul inside!",
    fixNote: "SQL Injection via f-string formatting. Use parameterized queries instead.",
    bad: '    q = f"SELECT * FROM users WHERE u=\'{user}\' AND p=\'{pwd}\'"\n    return conn.execute(q).fetchone()',
    good: '    q = "SELECT * FROM users WHERE u=? AND p=?"\n    return conn.execute(q, (user, pwd)).fetchone()',
  },
  leak: {
    title: "Phantom Timer (React Leak)",
    code: 'import { useState, useEffect } from "react";\n\nexport function Heartbeat() {\n  const [beat, setBeat] = useState(0);\n  useEffect(() => {\n    setInterval(() => setBeat((b) => b + 1), 1000);\n  }, []);\n  return <div>Pulse: {beat}</div>;\n}',
    ghost: "Tick-Tock Poltergeist (Banshee)",
    line: 6,
    story: "This timer was summoned without a banishing ritual. Even after the component dies, its restless spirit keeps ticking in the shadows, draining memory forever!",
    fixNote: "Memory leak in useEffect: missing clearInterval cleanup on unmount.",
    bad: "    setInterval(() => setBeat((b) => b + 1), 1000);",
    good: "    const id = setInterval(() => setBeat((b) => b + 1), 1000);\n    return () => clearInterval(id);",
  },
  race: {
    title: "Split Apparition (Async Race)",
    code: 'let gold = 100;\n\nasync function spend(cost) {\n  const snap = gold;\n  await new Promise((r) => setTimeout(r, 200));\n  if (snap >= cost) gold = snap - cost;\n}',
    ghost: "Twin-Shadow Doppelganger (Poltergeist)",
    line: 4,
    story: "Two spirits read the treasury scroll before the hourglass finishes turning, emptying the vault twice over in a temporal race!",
    fixNote: "TOCTOU async race condition: state read before await becomes stale.",
    bad: "  const snap = gold;\n  await new Promise((r) => setTimeout(r, 200));\n  if (snap >= cost) gold = snap - cost;",
    good: "  await new Promise((r) => setTimeout(r, 200));\n  if (gold >= cost) gold -= cost;",
  },
};

export default function Home() {
  const [key, setKey] = useState("sqli");
  const [code, setCode] = useState(SAMPLES.sqli.code);
  const [found, setFound] = useState(false);
  const [fixed, setFixed] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const cur = SAMPLES[key];

  const selectSample = (k: string) => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setKey(k);
    setCode(SAMPLES[k].code);
    setFound(false);
    setFixed(false);
  };

  const summon = () => {
    setFound(true);
    setFixed(false);
  };

  const toggleVoice = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(cur.ghost + ". " + cur.story);
    u.pitch = 0.55;
    u.rate = 0.85;
    u.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const exorcise = () => {
    if (code.includes(cur.bad)) setCode(code.replace(cur.bad, cur.good));
    setFixed(true);
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  return (
    <div className="min-h-screen bg-[#09080f] text-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-purple-900/50 pb-4">
          <div className="flex items-center gap-3">
            <Ghost className="w-8 h-8 text-purple-400 animate-pulse" />
            <div>
              <h1 className="text-2xl font-bold text-purple-300">CodeSeance <span className="text-xs px-2 py-0.5 rounded bg-purple-900/60 text-purple-200">Kiroween Frankenstein</span></h1>
              <p className="text-xs text-slate-400">Static Code Analysis × Gothic Storytelling × Haunted Voice Narration</p>
            </div>
          </div>
          <button onClick={summon} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-medium text-sm shadow-lg shadow-purple-600/30">
            <Sparkles className="w-4 h-4" /> Summon Spirits
          </button>
        </header>

        <div className="flex flex-wrap items-center gap-2 bg-[#12101f] p-3 rounded-xl border border-purple-900/40">
          <Skull className="w-4 h-4 text-purple-400 mr-1" />
          <span className="text-xs text-purple-300 mr-2">Cursed Samples:</span>
          {Object.entries(SAMPLES).map(([k, s]) => (
            <button key={k} onClick={() => selectSample(k)} className={`text-xs px-3 py-1.5 rounded-lg border ${key === k ? "bg-purple-800/70 border-purple-400 text-white" : "bg-slate-950 border-slate-800 text-slate-400"}`}>
              {s.title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#0e0c18] border border-purple-900/40 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#151226] border-b border-purple-900/40 flex items-center gap-2 text-xs text-emerald-300">
              <Code2 className="w-4 h-4" /> {cur.title}
            </div>
            <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={12} spellCheck={false} className="w-full p-4 bg-transparent font-mono text-sm text-emerald-100 focus:outline-none" />
          </div>

          <div className="lg:col-span-5 bg-[#0e0c18] border border-purple-900/40 rounded-2xl p-5 flex flex-col justify-between">
            {!found ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
                <ShieldAlert className="w-10 h-10 text-purple-500/50 mb-3" />
                <p className="text-sm">Click <strong className="text-purple-300">Summon Spirits</strong> to scan the code for ghostly bugs.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono px-2 py-1 rounded bg-red-950 text-red-300 border border-red-800">Line {cur.line}</span>
                  <button onClick={toggleVoice} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-700">
                    {speaking ? <><VolumeX className="w-3.5 h-3.5" /> Stop Voice</> : <><Volume2 className="w-3.5 h-3.5" /> Listen to Spirit</>}
                  </button>
                </div>
                <h2 className="text-lg font-bold text-purple-200 flex items-center gap-2">
                  {fixed ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Ghost className="w-5 h-5 text-fuchsia-400" />}
                  {cur.ghost}
                </h2>
                <p className="text-xs italic bg-purple-950/40 border border-purple-900/50 p-3 rounded-xl text-purple-200">“{cur.story}”</p>
                <p className="text-xs text-slate-400"><strong className="text-slate-200">Diagnosis:</strong> {cur.fixNote}</p>
                <button onClick={exorcise} disabled={fixed} className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 ${fixed ? "bg-emerald-950 text-emerald-400 border border-emerald-800" : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"}`}>
                  {fixed ? <><CheckCircle2 className="w-4 h-4" /> Spirit Exorcised!</> : <><Wand2 className="w-4 h-4" /> Exorcise Bug (Apply Fix)</>}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
