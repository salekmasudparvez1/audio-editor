import io
import math
import random
import struct
import wave
from nicegui import ui

SAMPLE_RATE = 44100


def generate_sfx_wav(code_text: str, line_duration: float, pause_duration: float) -> bytes:
    lines = [line for line in code_text.splitlines() if line.strip() != ""]
    if not lines:
        lines = [""]

    total_time = 0.2 + len(lines) * (line_duration + pause_duration) + 1.5
    total_samples = int(SAMPLE_RATE * total_time)
    buffer = [0.0] * total_samples

    def add_sound(start_sec: float, samples: list[float], volume: float = 0.8):
        start_idx = int(start_sec * SAMPLE_RATE)
        for i, s in enumerate(samples):
            if start_idx + i < total_samples:
                buffer[start_idx + i] += s * volume

    def make_key_click(pitch: float = 1.0) -> list[float]:
        length = int(SAMPLE_RATE * 0.045)
        out = []
        for i in range(length):
            t = i / SAMPLE_RATE
            env = math.exp(-t * 140)
            click = math.sin(2 * math.pi * (1900 * pitch) * t) * math.exp(-t * 280)
            body = math.sin(2 * math.pi * (240 * pitch) * t) * math.exp(-t * 90)
            noise = random.uniform(-1, 1) * env * 0.45
            out.append((click * 0.5 + body * 0.4 + noise) * env)
        return out

    def make_enter_key() -> list[float]:
        length = int(SAMPLE_RATE * 0.075)
        out = []
        for i in range(length):
            t = i / SAMPLE_RATE
            env = math.exp(-t * 85)
            thump = math.sin(2 * math.pi * 150 * t) * math.exp(-t * 60)
            noise = random.uniform(-1, 1) * math.exp(-t * 120) * 0.4
            out.append((thump * 0.7 + noise) * env)
        return out

    def make_pop() -> list[float]:
        length = int(SAMPLE_RATE * 0.12)
        out = []
        for i in range(length):
            t = i / SAMPLE_RATE
            freq = 320 + 260 * (t / 0.12)
            env = math.sin(math.pi * (t / 0.12))
            out.append(math.sin(2 * math.pi * freq * t) * env * 0.5)
        return out

    def make_chime() -> list[float]:
        length = int(SAMPLE_RATE * 0.45)
        out = []
        for i in range(length):
            t = i / SAMPLE_RATE
            env = math.exp(-t * 9)
            tone = math.sin(2 * math.pi * 880 * t) * 0.6 + math.sin(2 * math.pi * 1320 * t) * 0.3
            out.append(tone * env * 0.45)
        return out

    # Window pop sound at start
    add_sound(0.0, make_pop(), volume=0.7)

    cursor_time = 0.05
    for line in lines:
        chars = max(len(line), 1)
        step = line_duration / chars
        for idx in range(chars):
            jitter = random.uniform(-0.008, 0.008)
            t = max(0.0, cursor_time + idx * step + jitter)
            add_sound(t, make_key_click(pitch=random.uniform(0.92, 1.08)), volume=0.65)
        cursor_time += line_duration
        add_sound(cursor_time + 0.04, make_enter_key(), volume=0.8)
        cursor_time += pause_duration

    # Finish chime
    add_sound(cursor_time + 0.05, make_chime(), volume=0.6)

    # Write WAV to memory buffer
    wav_io = io.BytesIO()
    with wave.open(wav_io, "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE)
        for s in buffer:
            clamped = max(-1.0, min(1.0, s))
            wav_file.writeframesraw(struct.pack("<h", int(clamped * 32767)))

    return wav_io.getvalue()


DEFAULT_CODE = '''from fastapi import FastAPI

app = FastAPI()


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.get("/items/{item_id}")
def read_item(item_id: int, q: str | None = None):
    return {"item_id": item_id, "q": q}'''

ui.dark_mode().enable()

with ui.column().classes("w-full max-w-5xl mx-auto p-6 gap-6"):
    ui.label("Code Reel SFX Generator").classes("text-3xl font-bold text-sky-400")
    ui.label(
        "Paste your code, adjust typing speed to match your Figma Motion Beta timeline, and download the synced WAV audio."
    ).classes("text-slate-400")

    with ui.row().classes("w-full gap-6 items-start flex-wrap md:flex-nowrap"):
        # Left: Editor & Controls
        with ui.card().classes("w-full md:w-1/2 p-5 bg-slate-900 border border-slate-800 gap-4"):
            code_input = ui.textarea(
                label="Code Snippet",
                value=DEFAULT_CODE,
            ).classes("w-full font-mono text-sm").props("rows=14 outlined dark")

            with ui.row().classes("w-full gap-4"):
                line_dur = ui.number(
                    label="Seconds per line",
                    value=0.6,
                    min=0.1,
                    max=5.0,
                    step=0.1,
                ).classes("w-1/2")
                pause_dur = ui.number(
                    label="Pause between lines (s)",
                    value=0.2,
                    min=0.0,
                    max=2.0,
                    step=0.05,
                ).classes("w-1/2")

            def download_wav():
                wav_bytes = generate_sfx_wav(
                    code_input.value,
                    float(line_dur.value or 0.6),
                    float(pause_dur.value or 0.2),
                )
                ui.download(wav_bytes, filename="fastapi_reel_sfx.wav")
                ui.notify("Generated and downloaded fastapi_reel_sfx.wav!", type="positive")

            ui.button(
                "Generate & Download .WAV",
                icon="download",
                on_click=download_wav,
            ).classes("w-full bg-sky-500 hover:bg-sky-600 text-white font-semibold py-2")

        # Right: Live Reel Preview Mockup
        with ui.card().classes("w-full md:w-1/2 p-5 bg-slate-900 border border-slate-800 gap-3"):
            ui.label("Reel Window Preview (9:16 Safe Zone)").classes("text-sm font-semibold text-slate-300")
            with ui.column().classes("w-full bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-xl"):
                with ui.row().classes("w-full items-center gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800"):
                    ui.html('<span class="w-3 h-3 rounded-full bg-red-500 inline-block"></span>')
                    ui.html('<span class="w-3 h-3 rounded-full bg-yellow-400 inline-block"></span>')
                    ui.html('<span class="w-3 h-3 rounded-full bg-green-500 inline-block"></span>')
                    ui.label("main.py").classes("text-xs text-slate-400 ml-2 font-mono")

                preview_code = ui.label(DEFAULT_CODE).classes(
                    "p-4 font-mono text-xs text-sky-300 whitespace-pre-wrap leading-relaxed"
                )

            def sync_preview():
                preview_code.set_text(code_input.value)

            code_input.on("update:model-value", lambda _: sync_preview())

ui.run(title="Code Reel SFX Generator", port=8080)