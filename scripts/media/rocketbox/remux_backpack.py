"""Build four Híbrido durations from the silent row loop without re-encoding original AAC."""
import argparse, hashlib, json, subprocess, tempfile
from pathlib import Path

CYCLES = {25:6, 30:7, 35:8, 40:10}

def run(*args):
    subprocess.run(args, check=True)

def properties(path):
    data = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(path)]))
    video, = [s for s in data["streams"] if s["codec_type"] == "video"]
    audio, = [s for s in data["streams"] if s["codec_type"] == "audio"]
    audio_hash = subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-map","0:a:0","-c","copy","-f","hash","-hash","sha256","-"]).decode().strip()
    video_hash = subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-map","0:v:0","-c","copy","-f","hash","-hash","sha256","-"]).decode().strip()
    return {
        "file":path.name, "bytes":path.stat().st_size,
        "sha256":hashlib.sha256(path.read_bytes()).hexdigest(),
        "audioSha256":audio_hash.split("=",1)[1],
        "videoSha256":video_hash.split("=",1)[1],
        "audioCodec":audio["codec_name"],"audioStart":audio["start_time"],
        "audioDuration":audio["duration"],"videoDuration":video["duration"],
        "formatDuration":data["format"]["duration"],
    }

def main(loop, original_dir, out):
    out.mkdir(parents=True,exist_ok=True)
    report=[]
    with tempfile.TemporaryDirectory(prefix="kyron-backpack-") as tmp:
        for seconds,cycles in CYCLES.items():
            old=original_dir/f"remada-mochila-{seconds}s.mp4"
            target=out/f"remada-mochila-rocketbox-v1-{seconds}s.mp4"
            if target.exists(): raise FileExistsError(target)
            visual=Path(tmp)/f"visual-{seconds}.mp4"
            # Re-time complete cycles only (no cut in the middle of a repetition).
            factor=seconds/(4*cycles)
            run("ffmpeg","-v","error","-n","-stream_loop",str(cycles-1),"-i",str(loop),
                "-vf",f"setpts={factor:.17g}*PTS,fps=24,tpad=stop_mode=clone:stop_duration=1",
                "-frames:v",str(seconds*24),"-c:v","libx264","-preset","fast","-crf","27","-maxrate","330k","-bufsize","660k","-threads","2","-pix_fmt","yuv420p","-an",str(visual))
            # Preserve original edit-time offset, timestamps, and bitstream.
            run("ffmpeg","-v","error","-n","-copyts","-i",str(visual),"-i",str(old),
                "-map","0:v:0","-map","1:a:0","-c","copy","-movie_timescale","44100","-movflags","+faststart",str(target))
            a,b=properties(old),properties(target)
            for key in ("audioSha256","audioCodec","audioStart","audioDuration","videoDuration","formatDuration"):
                if a[key]!=b[key]: raise ValueError(f"{seconds}s mismatch ({key}): {a[key]} != {b[key]}; reject output")
            report.append({"seconds":seconds,"cycles":cycles,"original":a,"updated":b})
    path=out/"remux-report.json"
    if path.exists(): raise FileExistsError(path)
    path.write_text(json.dumps(report,indent=2)+"\n")
    print(path)

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("loop",type=Path)
    p.add_argument("original_dir",type=Path)
    p.add_argument("out",type=Path)
    a=p.parse_args()
    main(a.loop,a.original_dir,a.out)
