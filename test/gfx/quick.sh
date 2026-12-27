#!/bin/bash
# One view, pinned, with the numbers only:  test/gfx/quick.sh man nightA shots-x
cd "$(dirname "$0")/../.."; PIN=${PIN:-1} ONLY=$1 BATCH=$2 OUT=${3:-shots-new} test/gfx/run.sh
