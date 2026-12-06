#!/usr/bin/env bash
# Mix voice + music (ducked under the voice) + sound effects, then normalize to -14 LUFS.
set -euo pipefail
cd "$(dirname "$0")/.."
END=$(python3 -c "import json;print(json.load(open('build/events.json'))['end'])")
FADE_ST=$(python3 -c "print(round($END-2.4,2))")
ffmpeg -hide_banner -loglevel error -y -i build/vo.wav -i audio/music_2.mp3 -i build/sfx.wav -filter_complex "
[0:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=70,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=150,volume=12dB,apad=whole_dur=${END}[vo];
[vo]asplit=2[vo1][vokey];
[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume='if(lt(t,7.95),2.5,1)':eval=frame,adelay=927|927,volume=-9dB,apad=whole_dur=${END},atrim=0:${END}[mus];
[mus][vokey]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=450:knee=4[duck];
[duck]afade=t=out:st=${FADE_ST}:d=2.4[mus2];
[2:a]volume=-3dB,atrim=0:${END}[fx];
[vo1][mus2][fx]amix=inputs=3:normalize=0:duration=first,atrim=0:${END}[mix]" -map "[mix]" -c:a pcm_s24le build/mix_pre.wav
# two-pass loudness normalization
M=$(ffmpeg -hide_banner -nostats -i build/mix_pre.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
g() { echo "$M" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -hide_banner -loglevel error -y -i build/mix_pre.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -c:a pcm_s16le build/mix.wav
ffmpeg -hide_banner -nostats -i build/mix.wav -af ebur128=peak=true -f null - 2>&1 | grep -E '^\s+(I:|LRA:|Peak:)'
