NO_COLOR=1 deno test -A "${1:-tests/}" 2>&1 | grep -v "^-----\|^$\|    at \|assert=\|  \^\|ERRORS\|FAILURES" | cut -c1-200
