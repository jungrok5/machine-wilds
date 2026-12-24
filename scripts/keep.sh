#!/usr/bin/env bash
# keep.sh — watch over a job that runs for hours on a machine that may be stopped when the session is quiet.
#   bash keep.sh <log> <minutes> <what-to-count: a folder of frames, or -> -- <command that goes on where it stopped>
# Starts the command detached if it is not running (its output is added to <log>, its last line is "exit N"), looks at it for
# <minutes> (25 at most), prints how far it is, and ends.  Run it as a background command: its end wakes the session,
# which looks at the frames and runs it again, until it prints DONE.  A machine that was stopped has lost the process, not the
# files: the next run sees that nothing is running and starts the command again, so the command must keep what it has done.
# Result: DONE (exit 0) · FAILED (1: it ended by itself with an error; read the log, it is not started again) · RUNNING (0)
set -u
log=$1; min=$2; dir=$3; shift 3; [ "${1:-}" = "--" ] && shift
[ "$min" -gt 25 ] && min=25
pidf="$log.pid"; count() { [ "$dir" = "-" ] && echo 0 || find "$dir" -type f \( -name '*.jpg' -o -name '*.png' \) 2>/dev/null | wc -l; }
ended() { tail -n 1 "$log" 2>/dev/null | grep -Eq '^exit [0-9]+$'; }
# (alive: the same process — not a dead one nobody has cleared away, nor another given its number after a restart: its start time is kept beside it)
born() { awk '$3 != "Z" {print $22}' "/proc/$1/stat" 2>/dev/null; }; boot() { cat /proc/sys/kernel/random/boot_id; }
alive() { [ -f "$pidf" ] || return 1; read -r p b k < "$pidf"; [ "$k" = "$(boot)" ] && [ -n "$b" ] && [ "$(born "$p")" = "$b" ]; }
report() { local n; n=$(count); echo "$1 · $n files · +$((n - n0)) in $(( ($(date +%s) - t0) / 60 )) min · $(tail -n 1 "$log" | cut -c1-140)"; }
n0=$(count); t0=$(date +%s)
if ! alive && ! ended; then
  [ -f "$pidf" ] && echo "it was gone (the machine stopped, or it was killed): started again"
  setsid nohup bash -c '"$@"; echo "exit $?"' keep "$@" >> "$log" 2>&1 < /dev/null &
  p=$!; sleep 1; echo "$p $(born "$p") $(boot)" > "$pidf"
fi
while [ $(( $(date +%s) - t0 )) -lt $((min * 60)) ]; do
  if ended; then break; fi
  if ! alive; then sleep 2; ended && break; report "FAILED (gone without a word)"; exit 1; fi
  sleep 5
done
if ended; then if tail -n 1 "$log" | grep -q '^exit 0$'; then report DONE; exit 0; else report FAILED; exit 1; fi; fi
report RUNNING
