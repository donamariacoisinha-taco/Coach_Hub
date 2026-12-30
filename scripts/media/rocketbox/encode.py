"""Encode a complete local render as a silent H.264 loop, poster and QA sheet."""
import argparse, hashlib, json, subprocess, tempfile
from pathlib import Path

SPECS = {
    "cross-crunch": (96, 960, 720, 0.0),
    "hip-hinge": (144, 960, 720, 4.5),
    "gentle-cross-crunch": (120, 960, 720, 1.25),
    "short-hinge": (96, 960, 720, 2.0),
    "wall-pike": (96, 960, 720, 2.0),
    "remada-mochila": (96, 960, 540, 2.0),
}

def call(*args):
    subprocess.run(args, check=True)

def encode(name, frames, out):
    count, width, height, poster_at = SPECS[name]
    expected = {f"frame{i:03d}.png" for i in range(count)}
    if {p.name for p in frames.glob("frame*.png")} != expected:
        raise ValueError("Incomplete or extra frames; use the full render, not a smoke preview")
    out.mkdir(parents=True, exist_ok=True)
    stem = name + "-rocketbox-v1"
    video = out / (stem + (".mp4" if name != "remada-mochila" else "-loop.mp4"))
    poster = out / (stem + ("-poster.webp" if name == "remada-mochila" else ".webp"))
    contact = out / (name + "-rocketbox-contact.jpg")
    if any(p.exists() for p in (video, poster, contact)):
        raise FileExistsError("Use a clean output directory")
    vf = "hqdn3d=1.8:1.6:2:1.6,eq=contrast=1.13:brightness=-0.025:saturation=1.13,unsharp=5:5:0.30:3:3:0"
    with tempfile.TemporaryDirectory(prefix="kyron-encode-") as tmp:
        src = frames / "frame%03d.png"
        timing = []
        if name == "wall-pike":
            # Pre-roll the temporal denoiser on one identical full cycle. Keep
            # only the second, which reduces the texture/noise seam at t=0.
            # No movement is interpolated, removed, or changed.
            repeat = Path(tmp)
            for i in range(count*2):
                (repeat / f"frame{i:03d}.png").symlink_to((frames / f"frame{i%count:03d}.png").resolve())
            src = repeat / "frame%03d.png"
            vf += f",trim=start_frame={count}:end_frame={count*2},setpts=N"
            timing = ["-fps_mode", "cfr", "-r", "24"]
        call("ffmpeg", "-v", "error", "-n", "-framerate", "24", "-i", str(src),
             "-vf", vf, *timing,
             "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(video))
    data = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video)]))
    streams = data["streams"]
    if len(streams) != 1 or streams[0]["codec_name"] != "h264":
        raise ValueError("Unexpected media stream; demonstration must be silent H.264")
    v = streams[0]
    assert (v["width"], v["height"], v["r_frame_rate"], int(v["nb_frames"])) == (width, height, "24/1", count)
    assert abs(float(v["duration"]) - count/24) < 1e-6
    call("ffmpeg", "-v", "error", "-n", "-ss", str(poster_at), "-i", str(video), "-frames:v", "1", "-quality", "90", str(poster))
    # 16 evenly spaced time samples, review full-body visibility and all positions.
    call("ffmpeg", "-v", "error", "-n", "-i", str(video), "-vf", f"fps={16/(count/24):.10g},scale=320:-1,tile=4x4", "-frames:v", "1", str(contact))
    print(json.dumps([{"file": p.name, "bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in (video, poster, contact)], indent=2))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", choices=SPECS)
    parser.add_argument("frames", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    encode(args.name, args.frames, args.out)
