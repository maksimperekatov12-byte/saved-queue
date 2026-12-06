#!/usr/bin/env bash
# Encode rendered frames + final mix into the deliverable MP4.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:-out/showreel.mp4}
mkdir -p "$(dirname "$OUT")"
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i build/frames/f%05d.jpg -i build/mix.wav \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -profile:v high -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 192k -ar 48000 -shortest "$OUT"
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate -of compact "$OUT"
