export LAB="$(pwd -P)"
export CACHE="$LAB/.cache"
export TMPDIR="$CACHE/tmp/"
export npm_config_cache="$CACHE/npm"
export CP_CACHE_DIR="$CACHE/pods"
export CLANG_MODULE_CACHE_PATH="$CACHE/clang"
export SWIFT_MODULE_CACHE_PATH="$CACHE/swift"
export COCOAPODS_DISABLE_STATS=true
export RCT_NEW_ARCH_ENABLED=0
export COPYFILE_DISABLE=1
mkdir -p "$TMPDIR" "$CP_CACHE_DIR" "$CLANG_MODULE_CACHE_PATH" "$SWIFT_MODULE_CACHE_PATH" "$LAB/reports"
