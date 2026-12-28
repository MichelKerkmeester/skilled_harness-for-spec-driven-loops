#!/bin/bash
for last; do :; done
echo "${#last}" >> "$(dirname "$0")/../sizes"
exec /bin/sh -c "$last"
