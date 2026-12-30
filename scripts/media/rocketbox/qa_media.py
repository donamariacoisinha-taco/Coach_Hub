"""Inspect technical media/loop continuity; never substitutes for motion review."""
import argparse
import json
import statistics
import subprocess
from pathlib import Path

def main(video):
    data = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(video)]))
    streams=data["streams"]
    v, = [s for s in streams if s["codec_type"]=="video"]
    fps=v["r_frame_rate"]
    if fps!="24/1" or v["codec_name"]!="h264" or len(streams)!=1:
        raise ValueError("Expected 24 fps silent H.264 loop")
    # Downsample for basic continuity metric; sample values in the 0–255 scale.
    w=480
    h=round(v["height"]*w/v["width"])
    bs=w*h*3
    raw=subprocess.check_output(["ffmpeg","-v","error","-i",str(video),"-vf",f"scale={w}:{h}","-f","rawvideo","-pix_fmt","rgb24","-"])
    frames=[memoryview(raw)[i:i+bs] for i in range(0,len(raw),bs)]
    assert len(raw)%bs==0 and len(frames)==int(v["nb_frames"])
    def delta(a,b):
        return sum(abs(x-y) for x,y in zip(a,b))/bs
    deltas=[delta(frames[i],frames[(i+1)%len(frames)]) for i in range(len(frames))]
    # No automatic anatomical approval. An unusually abrupt loop transition is a review flag.
    result={
        "dimensions":[v["width"],v["height"]],"frames":len(frames),"durationSeconds":float(v["duration"]),
        "loopMeanPixelDelta":round(deltas[-1],4),"averageFramePixelDelta":round(statistics.mean(deltas),4),
        "maxFramePixelDelta":round(max(deltas),4),
        "loopNeedsReview":deltas[-1]>max(deltas[:-1])*1.25,
    }
    print(json.dumps(result,indent=2))
    if result["loopNeedsReview"]:
        print("Review required: relative loop delta exceeds adjacent frames; inspect the last and first frames.")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("video",type=Path)
    main(p.parse_args().video)
