#!/bin/bash
# Hornea en paralelo: todo.sh id...  (sin ids: todas)
cd "$(dirname "$0")"; P=${PYTHON:-/home/user/bl/v/bin/python}; mkdir -p ../modelos
[ $# = 0 ] && set -- ascuin fraguardo nevisco glaciarco brotejo selvatauro rayumo tempestro gravon nutrisco lianza ranueno polvela segalia escorzal brumedusa caracuarzo plumbra noctalar lobrumo cervastro viajero guardian0 guardian1 guardian2
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "$P hornear.py ../modelos {} 2>&1 | grep -E '^{}: .*caras|Error|line [0-9]+'"
