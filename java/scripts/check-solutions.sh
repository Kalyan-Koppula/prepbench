#!/usr/bin/env bash
# Verifies the exercise set: starters must fail their tests, reference
# solutions must pass them. Usage: scripts/check-solutions.sh [week1|week2|...]
set -euo pipefail
cd "$(dirname "$0")/.."
# Spring Boot 3.5 is tested on JDK 17-25; prefer a 21 if one is installed.
if [ -z "${JAVA_HOME:-}" ]; then
  for cand in /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home "$(/usr/libexec/java_home -v 21 2>/dev/null || true)"; do
    if [ -n "$cand" ] && [ -x "$cand/bin/java" ] && "$cand/bin/java" -version 2>&1 | grep -q '"21'; then export JAVA_HOME="$cand"; break; fi
  done
fi
FILTER="${1:-}"
PATTERN="prepbench.${FILTER:+$FILTER.}**"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

echo "== Starters (tests should FAIL)"
if mvn -q -B test -Dtest="$PATTERN" -Dsurefire.failIfNoSpecifiedTests=false >"$tmp/starters.log" 2>&1; then
  echo "   WARNING: starters already pass; at least one exercise has no failing test"
else
  echo "   ok: starters fail"
fi

echo "== Solutions (tests should PASS)"
cp -R . "$tmp/proj"
cp -R solutions/. "$tmp/proj/src/main/java/"
if (cd "$tmp/proj" && mvn -q -B test -Dtest="$PATTERN" -Dsurefire.failIfNoSpecifiedTests=false >"$tmp/solutions.log" 2>&1); then
  echo "   ok: solutions pass"
else
  echo "   FAIL: reference solutions do not pass. Log:"
  tail -60 "$tmp/solutions.log"
  exit 1
fi
