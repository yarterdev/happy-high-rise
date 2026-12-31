#!/usr/bin/env python3
"""
Happy High-Rise — Cozy Lo-Fi BGM & SFX Synthesizer.

Outputs 22.05 kHz, 16-bit mono WAV files (auto-compressing to .mp3 if ffmpeg is on PATH):
  - public/assets/audio/bgm/lofi_85bpm.wav  (seamless 8-bar 85 BPM lo-fi loop)
  - public/assets/audio/sfx/tap.wav
  - public/assets/audio/sfx/coin.wav
  - public/assets/audio/sfx/ding.wav
  - public/assets/audio/sfx/perfect.wav
  - public/assets/audio/sfx/build.wav
  - public/assets/audio/sfx/error.wav
"""

from __future__ import annotations

import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = REPO_ROOT / "public" / "assets" / "audio"
BGM_DIR = AUDIO_DIR / "bgm"
SFX_DIR = AUDIO_DIR / "sfx"

SR = 22050
BPM = 85.0
BEAT_SEC = 60.0 / BPM
BAR_SEC = BEAT_SEC * 4.0
NUM_BARS = 8
LOOP_SEC = BAR_SEC * NUM_BARS
LOOP_SAMPLES = int(round(LOOP_SEC * SR))


def midi_to_hz(note: float) -> float:
    return 440.0 * (2.0 ** ((note - 69.0) / 12.0))


def one_pole_lowpass(sig: np.ndarray, cutoff_hz: float) -> np.ndarray:
    rc = 1.0 / (2.0 * np.pi * cutoff_hz)
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    out = np.zeros_like(sig, dtype=np.float64)
    y = 0.0
    for i in range(len(sig)):
        y += alpha * (sig[i] - y)
        out[i] = y
    return out


def add_wrapped(buf: np.ndarray, start_idx: int, clip: np.ndarray) -> None:
    """Add clip into circular loop buffer so reverb/decay tails wrap seamlessly."""
    n = len(buf)
    idx = (start_idx + np.arange(len(clip))) % n
    np.add.at(buf, idx, clip)


def rhodes_tone(freq: float, dur_sec: float, velocity: float = 0.5) -> np.ndarray:
    n = int(round(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    # Warm electric piano: fundamental + gentle 2nd harmonic + decaying bell tine
    attack = 1.0 - np.exp(-t * 90.0)
    decay = np.exp(-t * 1.45)
    tine = 0.14 * np.sin(2.0 * np.pi * freq * 3.0 * t) * np.exp(-t * 9.5)
    # Subtle warm vibrato/tremolo
    trem = 1.0 + 0.05 * np.sin(2.0 * np.pi * 3.2 * t)
    sig = (
        0.72 * np.sin(2.0 * np.pi * freq * t)
        + 0.24 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t * 2.2)
        + tine
    )
    return sig * attack * decay * trem * velocity


def upright_bass(freq: float, dur_sec: float, velocity: float = 0.55) -> np.ndarray:
    n = int(round(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    attack = 1.0 - np.exp(-t * 70.0)
    decay = np.exp(-t * 3.0)
    # Warm woody pluck
    sig = 0.80 * np.sin(2.0 * np.pi * freq * t) + 0.22 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t * 6.0)
    return sig * attack * decay * velocity


def lofi_kick() -> np.ndarray:
    n = int(round(0.24 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    # Pitch drop from 125 Hz -> 48 Hz
    freq = 48.0 + 77.0 * np.exp(-t * 28.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 12.5) * (1.0 - np.exp(-t * 400.0))
    return np.sin(phase) * env * 0.65


def lofi_snare(rng: np.random.Generator) -> np.ndarray:
    n = int(round(0.18 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    noise = one_pole_lowpass(rng.uniform(-1.0, 1.0, n), 1850.0)
    body = np.sin(2.0 * np.pi * 175.0 * t) * np.exp(-t * 28.0)
    env = np.exp(-t * 18.0) * (1.0 - np.exp(-t * 600.0))
    return (noise * 0.65 + body * 0.35) * env * 0.32


def lofi_hat(rng: np.random.Generator, accent: float = 1.0) -> np.ndarray:
    n = int(round(0.055 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    raw = rng.uniform(-1.0, 1.0, n)
    # Soft band-limited brush hat
    hp = raw - one_pole_lowpass(raw, 2800.0)
    bp = one_pole_lowpass(hp, 6500.0)
    env = np.exp(-t * 55.0) * (1.0 - np.exp(-t * 900.0))
    return bp * env * 0.14 * accent


def synthesize_bgm() -> np.ndarray:
    rng = np.random.default_rng(42)
    buf = np.zeros(LOOP_SAMPLES, dtype=np.float64)

    # Cozy warm Fmaj7 -> Em7 -> Dm7 -> Cmaj7 progression repeated across 8 bars
    chords = [
        # (bar_idx, root_midi, chord_midis, bass_fifth_midi)
        (0, 41, [57, 60, 64, 67], 48),  # Fmaj9
        (1, 40, [55, 59, 62, 67], 47),  # Em7
        (2, 38, [53, 57, 60, 64], 45),  # Dm9
        (3, 36, [52, 55, 59, 62], 43),  # Cmaj9
        (4, 41, [57, 60, 64, 69], 48),  # Fmaj7 (brighter top)
        (5, 40, [55, 59, 62, 64], 47),  # Em7
        (6, 38, [53, 57, 60, 65], 45),  # Dm7
        (7, 36, [52, 55, 59, 64], 43),  # Cmaj7
    ]

    # Gentle music-box / Rhodes top melody accents (bar, beat, midi, dur_beats)
    melody = [
        (0, 1.5, 72, 1.2), (0, 3.0, 69, 1.0),
        (1, 0.5, 71, 1.5), (1, 2.5, 67, 1.3),
        (2, 1.0, 69, 1.2), (2, 2.5, 65, 1.0), (2, 3.5, 64, 0.8),
        (3, 0.5, 67, 1.8), (3, 2.5, 64, 1.2),
        (4, 0.5, 72, 1.0), (4, 1.5, 76, 1.2), (4, 3.0, 74, 1.0),
        (5, 0.5, 71, 1.4), (5, 2.5, 69, 1.2),
        (6, 1.0, 69, 1.0), (6, 2.0, 67, 1.0), (6, 3.0, 65, 1.1),
        (7, 0.5, 64, 2.0), (7, 2.5, 67, 1.2),
    ]

    for bar_idx, bass_root, voicing, bass_fifth in chords:
        bar_start = bar_idx * BAR_SEC
        # Slight strum spread across Rhodes chord voicing
        for ci, note in enumerate(voicing):
            onset = bar_start + ci * 0.022
            tone = rhodes_tone(midi_to_hz(note), BAR_SEC * 1.05, velocity=0.145)
            add_wrapped(buf, int(round(onset * SR)), tone)
        # Soft chord re-voicing pulse on beat 3.0
        for ci, note in enumerate(voicing[1:]):
            onset = bar_start + 2.5 * BEAT_SEC + ci * 0.018
            tone = rhodes_tone(midi_to_hz(note), BEAT_SEC * 1.8, velocity=0.075)
            add_wrapped(buf, int(round(onset * SR)), tone)

        # Upright bass: warm root on 1, lazy approach on 2.75, fifth on 3.5
        add_wrapped(buf, int(round(bar_start * SR)), upright_bass(midi_to_hz(bass_root), BEAT_SEC * 2.2, 0.34))
        add_wrapped(buf, int(round((bar_start + 2.5 * BEAT_SEC) * SR)), upright_bass(midi_to_hz(bass_fifth), BEAT_SEC * 1.2, 0.24))
        add_wrapped(buf, int(round((bar_start + 3.5 * BEAT_SEC) * SR)), upright_bass(midi_to_hz(bass_root + 12), BEAT_SEC * 0.6, 0.16))

    for bar_idx, beat, note, dur_beats in melody:
        onset = bar_idx * BAR_SEC + beat * BEAT_SEC
        tone = rhodes_tone(midi_to_hz(note), dur_beats * BEAT_SEC * 1.25, velocity=0.16)
        add_wrapped(buf, int(round(onset * SR)), tone)

    # Cozy muffled lo-fi drums with gentle swing
    kick = lofi_kick()
    snare = lofi_snare(rng)
    for bar_idx in range(NUM_BARS):
        bar_start = bar_idx * BAR_SEC
        # Kick on 1.0 and swung 2.55 (+ subtle 3.75 every other bar)
        add_wrapped(buf, int(round(bar_start * SR)), kick)
        add_wrapped(buf, int(round((bar_start + 2.52 * BEAT_SEC) * SR)), kick * 0.8)
        if bar_idx % 2 == 1:
            add_wrapped(buf, int(round((bar_start + 3.54 * BEAT_SEC) * SR)), kick * 0.55)
        # Muffled snare on beats 2 & 4
        add_wrapped(buf, int(round((bar_start + 1.0 * BEAT_SEC) * SR)), snare)
        add_wrapped(buf, int(round((bar_start + 3.0 * BEAT_SEC) * SR)), snare)
        # Brushed swung hi-hats on 8ths
        for step in range(8):
            swing = 0.045 if step % 2 == 1 else 0.0
            hat_t = bar_start + (step * 0.5 + swing) * BEAT_SEC
            accent = 1.0 if step % 2 == 0 else 0.62
            add_wrapped(buf, int(round(hat_t * SR)), lofi_hat(rng, accent))

    # Master warm lo-fi low-pass filter (wrapped via 1-bar warmup for seamless loop!)
    pad = int(BAR_SEC * SR)
    extended = np.concatenate([buf[-pad:], buf])
    filtered = one_pole_lowpass(extended, 2900.0)[pad:]

    # Subtle vinyl dust hiss + occasional tiny crackle pops
    hiss = one_pole_lowpass(rng.normal(0.0, 0.0045, LOOP_SAMPLES), 1600.0)
    pops = np.zeros(LOOP_SAMPLES, dtype=np.float64)
    pop_indices = rng.integers(0, LOOP_SAMPLES, size=48)
    for pi in pop_indices:
        pops[pi] = rng.uniform(-0.045, 0.045)
    filtered += hiss + one_pole_lowpass(pops, 3200.0)

    # Gentle DC removal + peak normalize to -2.5 dB (~0.75)
    filtered -= np.mean(filtered)
    peak = float(np.max(np.abs(filtered)))
    if peak > 1e-6:
        filtered = filtered * (0.75 / peak)
    return filtered


def synth_sfx_tap() -> np.ndarray:
    n = int(round(0.065 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    freq = 640.0 * np.exp(-t * 28.0) + 210.0
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = (1.0 - np.exp(-t * 900.0)) * np.exp(-t * 58.0)
    return np.sin(phase) * env * 0.55


def synth_sfx_coin() -> np.ndarray:
    n = int(round(0.28 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros(n, dtype=np.float64)
    # Bright two-note gold chime (B5 -> E6)
    for start, f in [(0.0, 987.77), (0.065, 1318.51)]:
        mask = t >= start
        dt = t[mask] - start
        env = (1.0 - np.exp(-dt * 500.0)) * np.exp(-dt * 12.0)
        out[mask] += (np.sin(2.0 * np.pi * f * dt) + 0.25 * np.sin(4.0 * np.pi * f * dt)) * env
    return out * 0.45


def synth_sfx_ding() -> np.ndarray:
    n = int(round(0.55 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    # Warm brass elevator arrival bell (E6 + soft harmonic overtone)
    env = (1.0 - np.exp(-t * 600.0)) * np.exp(-t * 4.8)
    env2 = np.exp(-t * 9.5)
    sig = (
        0.72 * np.sin(2.0 * np.pi * 1174.66 * t) * env
        + 0.28 * np.sin(2.0 * np.pi * 2349.32 * t) * env2
        + 0.14 * np.sin(2.0 * np.pi * 3523.98 * t) * np.exp(-t * 15.0)
    )
    return sig * 0.52


def synth_sfx_perfect() -> np.ndarray:
    n = int(round(0.48 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros(n, dtype=np.float64)
    # Sparkly ascending Cmaj9 chime
    notes = [(0.0, 523.25), (0.055, 659.25), (0.11, 783.99), (0.165, 987.77), (0.22, 1174.66)]
    for start, f in notes:
        mask = t >= start
        dt = t[mask] - start
        env = (1.0 - np.exp(-dt * 500.0)) * np.exp(-dt * 8.5)
        out[mask] += (np.sin(2.0 * np.pi * f * dt) + 0.18 * np.sin(4.0 * np.pi * f * dt)) * env
    return out * 0.36


def synth_sfx_build() -> np.ndarray:
    n = int(round(0.32 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(7)
    noise = one_pole_lowpass(rng.uniform(-1.0, 1.0, n), 900.0)
    # Two cozy wooden hammer knocks + settling chime
    for start, base_f in [(0.0, 195.0), (0.11, 240.0)]:
        mask = t >= start
        dt = t[mask] - start
        env = (1.0 - np.exp(-dt * 700.0)) * np.exp(-dt * 30.0)
        out[mask] += (np.sin(2.0 * np.pi * base_f * dt) * 0.7 + noise[mask] * 0.5) * env
    mask = t >= 0.19
    dt = t[mask] - 0.19
    out[mask] += np.sin(2.0 * np.pi * 523.25 * dt) * np.exp(-dt * 12.0) * 0.35
    return out * 0.58


def synth_sfx_error() -> np.ndarray:
    n = int(round(0.24 * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros(n, dtype=np.float64)
    # Gentle soft muted double thump (never harsh!)
    for start, f in [(0.0, 210.0), (0.095, 165.0)]:
        mask = t >= start
        dt = t[mask] - start
        env = (1.0 - np.exp(-dt * 450.0)) * np.exp(-dt * 24.0)
        out[mask] += np.sin(2.0 * np.pi * f * dt) * env
    return one_pole_lowpass(out, 700.0) * 0.65


def save_wav(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = float(np.max(np.abs(samples)))
    if peak > 0.96:
        samples = samples * (0.96 / peak)
    pcm = np.clip(samples * 32767.0, -32768.0, 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    kb = path.stat().st_size / 1024.0
    print(f"[OK] {path.relative_to(REPO_ROOT)} ({len(pcm)/SR:.2f}s, {SR}Hz 16-bit mono, {kb:.1f} KB)")


def maybe_compress_mp3(wav_path: Path, ffmpeg_bin: str | None) -> None:
    if not ffmpeg_bin:
        return
    mp3_path = wav_path.with_suffix(".mp3")
    cmd = [ffmpeg_bin, "-y", "-i", str(wav_path), "-b:a", "64k", "-ac", "1", "-ar", str(SR), str(mp3_path)]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"[MP3] {mp3_path.relative_to(REPO_ROOT)} ({mp3_path.stat().st_size/1024:.1f} KB)")


def soft_pulse_tone(freq: float, dur_sec: float, duty: float = 0.25, velocity: float = 0.14) -> np.ndarray:
    n = int(round(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    phase = (freq * t) % 1.0
    raw = np.where(phase < duty, 1.0, -1.0)
    soft = one_pole_lowpass(raw, min(3200.0, freq * 4.5))
    env = (1.0 - np.exp(-t * 120.0)) * np.exp(-t * 4.5)
    return soft * env * velocity


def synth_radio_rainy_rhodes() -> np.ndarray:
    """Station 1: Rainy Rhodes (85 BPM) — warm Rhodes loop + ultra-gentle rain hush."""
    base = synthesize_bgm()
    rng = np.random.default_rng(101)
    rain = one_pole_lowpass(rng.uniform(-1.0, 1.0, len(base)), 950.0) * 0.032
    return base + rain


def synth_radio_cafe_bossa() -> np.ndarray:
    """Station 2: Sunny Cafe Bossa (108 BPM, 8-bar seamless loop)."""
    bpm = 108.0
    beat = 60.0 / bpm
    bar = beat * 4.0
    n_samples = int(round(bar * 8 * SR))
    buf = np.zeros(n_samples, dtype=np.float64)
    rng = np.random.default_rng(202)
    chords = [
        (48, [60, 64, 67, 71]),  # Cmaj7
        (45, [57, 60, 64, 67]),  # Am7
        (41, [53, 57, 60, 64]),  # Fmaj7
        (43, [55, 59, 62, 65]),  # G7
    ]
    # Classic bossa comping pattern in beats
    comp = [0.0, 1.5, 3.0, 3.75]
    for bi in range(8):
        root, voicing = chords[bi % 4]
        start = bi * bar
        for c_beat in comp:
            for ci, note in enumerate(voicing):
                t_on = start + c_beat * beat + ci * 0.012
                add_wrapped(buf, int(round(t_on * SR)), rhodes_tone(midi_to_hz(note), beat * 0.85, 0.115))
        # Bossa bass (1 and 2.5 and 3)
        add_wrapped(buf, int(round(start * SR)), upright_bass(midi_to_hz(root), beat * 1.4, 0.28))
        add_wrapped(buf, int(round((start + 2.5 * beat) * SR)), upright_bass(midi_to_hz(root + 7), beat * 1.1, 0.23))
        # Gentle shaker 8ths
        for s in range(8):
            acc = 0.7 if s % 2 == 0 else 0.45
            add_wrapped(buf, int(round((start + s * 0.5 * beat) * SR)), lofi_hat(rng, acc))
        # Soft rim/kick
        add_wrapped(buf, int(round(start * SR)), lofi_kick() * 0.55)
        add_wrapped(buf, int(round((start + 2.0 * beat) * SR)), lofi_kick() * 0.42)
    return one_pole_lowpass(buf, 3400.0)


def synth_radio_midnight_jazz() -> np.ndarray:
    """Station 3: Midnight Jazz Cellar (76 BPM, warm walking bass & minor-9th Rhodes)."""
    bpm = 76.0
    beat = 60.0 / bpm
    bar = beat * 4.0
    n_samples = int(round(bar * 8 * SR))
    buf = np.zeros(n_samples, dtype=np.float64)
    rng = np.random.default_rng(303)
    prog = [
        (38, [53, 57, 60, 64]),  # Dm9
        (43, [55, 59, 62, 65]),  # G13 feel
        (36, [52, 55, 59, 62]),  # Cmaj9
        (33, [52, 55, 58, 61]),  # A7alt-lite
    ]
    walk_offsets = [0, 3, 5, 7]
    for bi in range(8):
        root, voicing = prog[bi % 4]
        start = bi * bar
        for ci, note in enumerate(voicing):
            add_wrapped(buf, int(round((start + ci * 0.03) * SR)), rhodes_tone(midi_to_hz(note), bar * 0.96, 0.13))
        for q in range(4):
            add_wrapped(buf, int(round((start + q * beat) * SR)), upright_bass(midi_to_hz(root + walk_offsets[q]), beat * 0.95, 0.30))
            add_wrapped(buf, int(round((start + q * beat) * SR)), lofi_hat(rng, 0.55))
            if q % 2 == 1:
                add_wrapped(buf, int(round((start + (q + 0.66) * beat) * SR)), lofi_hat(rng, 0.38))
        add_wrapped(buf, int(round((start + 2.0 * beat) * SR)), lofi_snare(rng) * 0.38)
    return one_pole_lowpass(buf, 2700.0)


def synth_radio_chiptune_arcade() -> np.ndarray:
    """Station 4: Chiptune Arcade (128 BPM, cozy retro bleeps & bouncy triangle bass)."""
    bpm = 128.0
    beat = 60.0 / bpm
    bar = beat * 4.0
    n_samples = int(round(bar * 8 * SR))
    buf = np.zeros(n_samples, dtype=np.float64)
    rng = np.random.default_rng(404)
    arps = [
        (48, [60, 64, 67, 72]),
        (45, [57, 60, 64, 69]),
        (41, [53, 57, 60, 65]),
        (43, [55, 59, 62, 67]),
    ]
    for bi in range(8):
        root, notes = arps[bi % 4]
        start = bi * bar
        for step in range(8):
            note = notes[step % 4] + (12 if step == 7 else 0)
            t_on = start + step * 0.5 * beat
            add_wrapped(buf, int(round(t_on * SR)), soft_pulse_tone(midi_to_hz(note), 0.42 * beat, 0.25, 0.14))
        for q in range(4):
            bass_note = root + (7 if q % 2 == 1 else 0)
            add_wrapped(buf, int(round((start + q * beat) * SR)), upright_bass(midi_to_hz(bass_note), 0.45 * beat, 0.26))
        add_wrapped(buf, int(round(start * SR)), lofi_kick() * 0.6)
        add_wrapped(buf, int(round((start + 2.0 * beat) * SR)), lofi_kick() * 0.6)
        add_wrapped(buf, int(round((start + 1.0 * beat) * SR)), lofi_snare(rng) * 0.55)
        add_wrapped(buf, int(round((start + 3.0 * beat) * SR)), lofi_snare(rng) * 0.55)
    return one_pole_lowpass(buf, 4200.0)


def main() -> None:
    ffmpeg_bin = shutil.which("ffmpeg")
    print(f"Synthesizing cozy lo-fi audio (SR={SR}Hz, ffmpeg={'found' if ffmpeg_bin else 'not installed'})...")

    bgm_path = BGM_DIR / "lofi_85bpm.wav"
    save_wav(bgm_path, synthesize_bgm())
    maybe_compress_mp3(bgm_path, ffmpeg_bin)

    # Step 17: 4 seamless Tower Radio stations (12ms zero-crossing cosine edge taper guarantees click-free looping)
    fade_n = int(round(0.012 * SR))
    fade_in = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fade_n)))
    fade_out = fade_in[::-1]
    stations = {
        "radio_rainy_rhodes": synth_radio_rainy_rhodes,
        "radio_cafe_bossa": synth_radio_cafe_bossa,
        "radio_midnight_jazz": synth_radio_midnight_jazz,
        "radio_chiptune_arcade": synth_radio_chiptune_arcade,
    }
    for name, fn in stations.items():
        sig = fn().copy()
        sig[:fade_n] *= fade_in
        sig[-fade_n:] *= fade_out
        sig[0] = 0.0
        sig[-1] = 0.0
        p = BGM_DIR / f"{name}.wav"
        save_wav(p, sig)
        maybe_compress_mp3(p, ffmpeg_bin)

    sfx_map = {
        "tap": synth_sfx_tap(),
        "coin": synth_sfx_coin(),
        "ding": synth_sfx_ding(),
        "perfect": synth_sfx_perfect(),
        "build": synth_sfx_build(),
        "error": synth_sfx_error(),
    }
    for name, sig in sfx_map.items():
        p = SFX_DIR / f"{name}.wav"
        save_wav(p, sig)
        maybe_compress_mp3(p, ffmpeg_bin)

    print("[DONE] All 5 BGM/Radio loops + 6 SFX audio files generated!")


if __name__ == "__main__":
    main()
