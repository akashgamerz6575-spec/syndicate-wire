import base64
import io
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright


def sarvam_tts(text: str, out_wav: Path, api_key: str) -> None:
    """Generate WAV audio from text using Sarvam AI Text-to-Speech API (chunked <=400 chars)."""
    sentences = [s.strip() for s in text.replace("!", ".").split(".") if s.strip()]
    chunks: list[str] = []
    cur = ""
    for s in sentences:
        cand = f"{cur}. {s}".strip(". ") if cur else s
        if len(cand) <= 400:
            cur = cand
        else:
            if cur:
                chunks.append(cur + ".")
            cur = s
    if cur:
        chunks.append(cur + ".")

    url = "https://api.sarvam.ai/text-to-speech"
    wav_frames: list[bytes] = []
    wav_params = None

    for chunk in chunks:
        payload = {
            "inputs": [chunk],
            "target_language_code": "en-IN",
            "speaker": "shubh",
            "pace": 1.05,
            "speech_sample_rate": 22050,
            "enable_preprocessing": True,
            "model": "bulbul:v3",
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "api-subscription-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Sarvam TTS HTTP {e.code}: {err_body}") from e

        raw_wav = base64.b64decode(data["audios"][0])
        with wave.open(io.BytesIO(raw_wav), "rb") as w:
            if wav_params is None:
                wav_params = w.getparams()
            wav_frames.append(w.readframes(w.getnframes()))

    assert wav_params is not None
    with wave.open(str(out_wav), "wb") as out_w:
        out_w.setparams(wav_params)
        for fr in wav_frames:
            out_w.writeframes(fr)


def main() -> None:
    live_url = sys.argv[1] if len(sys.argv) > 1 else "https://akashgamerz6575-spec.github.io/syndicate-wire/"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("demo")
    out_dir.mkdir(parents=True, exist_ok=True)
    shots_dir = out_dir / "screenshots"
    shots_dir.mkdir(parents=True, exist_ok=True)
    video_tmp_dir = out_dir / "_raw_video"
    video_tmp_dir.mkdir(parents=True, exist_ok=True)

    api_key = os.environ.get("SARVAM_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("SARVAM_API_KEY is not set.")

    narration_script = (
        "Welcome to Syndicate Wire, a neon-noir open-district heist and social-stealth game built by Team Goat for the Ultimate AI Game Hackathon. "
        "Instead of a static map with a tacked-on chatbox, Syndicate Wire runs a deterministic sixty-frames-per-second simulation directly in the browser. "
        "Watch as we accelerate north through the Docks with real lateral-grip drift physics, leaving skid marks as we corner toward Pier 9. "
        "Every witness, informant, guard, and police cruiser maintains a persistent memory vector tracking trust, fear, and suspicion, with real line-of-sight raycasting against city buildings. "
        "When we press Tab, the live AI Telemetry Inspector reveals how rumors propagate across proximity and radio edges, and how each police unit uses Goal-Oriented Action Planning to switch dynamically between Patrol, Investigate, Flank, Roadblock, and Pursuit. "
        "Once we extract the encrypted payload, we evade the intercepting cruisers and bank our haul at the Safe House. "
        "Zero API keys required, zero setup, and sixty frames per second in any modern browser. Thank you for watching."
    )
    narration_wav = out_dir / "narration.wav"
    print("Generating Sarvam AI voiceover...")
    sarvam_tts(narration_script, narration_wav, api_key)

    print(f"Recording live gameplay of {live_url}...")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=str(video_tmp_dir),
            record_video_size={"width": 1280, "height": 720},
        )
        page = context.new_page()
        page.goto(live_url, wait_until="networkidle")
        page.wait_for_timeout(1500)
        page.screenshot(path=str(shots_dir / "district-overview.png"))

        # Drive north toward Pier 9 Ledger
        page.keyboard.down("KeyW")
        page.wait_for_timeout(1400)
        # Handbrake drift right
        page.keyboard.down("Space")
        page.keyboard.down("KeyD")
        page.wait_for_timeout(500)
        page.keyboard.up("KeyD")
        page.keyboard.up("Space")
        page.wait_for_timeout(900)
        page.keyboard.up("KeyW")

        # Toggle [TAB] AI Telemetry Inspector
        page.keyboard.press("Tab")
        page.wait_for_timeout(1500)
        page.screenshot(path=str(shots_dir / "ai-telemetry.png"))

        # Drive further & weave
        page.keyboard.down("KeyW")
        page.wait_for_timeout(1200)
        page.keyboard.down("KeyA")
        page.wait_for_timeout(600)
        page.keyboard.up("KeyA")
        page.wait_for_timeout(1000)
        page.keyboard.up("KeyW")
        page.keyboard.press("KeyE")
        page.wait_for_timeout(1800)

        context.close()
        browser.close()

    webm_files = sorted(video_tmp_dir.glob("*.webm"), key=lambda f: f.stat().st_mtime, reverse=True)
    if not webm_files:
        raise RuntimeError("No recorded webm video found.")
    raw_webm = webm_files[0]

    with wave.open(str(narration_wav), "rb") as w:
        audio_dur = w.getnframes() / float(w.getframerate())

    final_mp4 = out_dir / "syndicate_wire_demo.mp4"
    print(f"Muxing {raw_webm.name} + narration.wav ({audio_dur:.1f}s) -> {final_mp4}...")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i", str(raw_webm),
            "-i", str(narration_wav),
            "-vf", f"tpad=stop_mode=clone:stop_duration={max(0.0, audio_dur):.2f}",
            "-t", f"{audio_dur + 0.5:.2f}",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            str(final_mp4),
        ],
        check=True,
    )
    print(f"DONE: {final_mp4} ({final_mp4.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
