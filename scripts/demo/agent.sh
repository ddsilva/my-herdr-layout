#!/usr/bin/env bash
# A fake coding agent for screenshots: prints a made-up session and reports a Herdr status.
#   agent.sh <state: working|blocked|done|idle> <transcript file>
state=$1 transcript=$2
printf '\033[2J\033[3J\033[H' # drop whatever the login shell printed
printf '\033]0;%s\007' "$(head -1 "$transcript")"
printf '\033]7501;app=claude-code:state=%s\033\\' "$state"
dim=$'\033[2m' bold=$'\033[1m' green=$'\033[32m' red=$'\033[31m' orange=$'\033[38;5;209m' blue=$'\033[34m' reset=$'\033[0m'
tail -n +2 "$transcript" | while IFS= read -r line; do
  case "$line" in
    "> "*) printf '%s%s%s\n\n' "$bold" "$line" "$reset" ;;
    "* "*) printf '%s●%s %s\n' "$green" "$reset" "${line#\* }" ;;
    "- "*) printf '● %s\n' "${line#- }" ;;
    "| +"*) printf '    %s%s%s\n' "$green" "${line#| }" "$reset" ;;
    "| -"*) printf '    %s%s%s\n' "$red" "${line#| }" "$reset" ;;
    "| "*) printf '  %s⎿  %s%s\n' "$dim" "${line#| }" "$reset" ;;
    "? "*) printf '\n%s%s%s\n' "$blue" "${line#\? }" "$reset" ;;
    "~ "*) printf '\n%s✻ %s%s\n' "$orange" "${line#\~ }" "$reset" ;;
    *) printf '%s\n' "$line" ;;
  esac
done
exec sleep 86400
