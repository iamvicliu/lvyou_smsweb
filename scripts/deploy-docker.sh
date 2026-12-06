#!/bin/sh
# Run from a local administrator's cron with a private, persistent state directory.
set -eu
umask 077

state_dir=${1:?用法: deploy-docker.sh 状态目录 镜像仓库 [容器名]}
repository=${2:?需要提供 GitHub 容器仓库}
live=${3:-lvyou-smsweb}
previous="$live-auto-previous"
candidate="$live-auto-candidate"
rollback="$live-auto-rollback"
case "$repository" in ghcr.io/*/*) ;; *) echo '镜像仓库必须位于 ghcr.io' >&2; exit 1;; esac
case "$repository" in *[!a-z0-9._/-]*) echo '镜像仓库名不合法' >&2; exit 1;; esac
mkdir -p "$state_dir"
exec 9>"$state_dir/lock"
flock -n 9 || exit 0

log() { printf '%s %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*" >&2; }
fail() { log "$*"; exit 1; }
exists() { docker container inspect "$1" >/dev/null 2>&1; }
meta() { docker container inspect --format "$2" "$1"; }
registry_curl() { curl -fsS --connect-timeout 4 --max-time 12 "$@"; }

# An anonymous token only permits pulling this repository. Never log it.
registry_path=${repository#ghcr.io/}
registry_token=$(registry_curl "https://ghcr.io/token?scope=repository:$registry_path:pull" | jq -er '.token') ||
    fail '读取镜像仓库失败，请检查网络和镜像包的公开权限。'
headers=$(registry_curl -I -H "Authorization: Bearer $registry_token" \
    -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json' \
    "https://ghcr.io/v2/$registry_path/manifests/n1") || fail '读取待部署版本失败。'
unset registry_token
digest=$(printf '%s\n' "$headers" | awk 'tolower($1)=="docker-content-digest:" {gsub(/\r/,"",$2); print $2; exit}')
printf '%s\n' "$digest" | grep -Eq '^sha256:[0-9a-f]{64}$' || fail '镜像仓库返回的版本标记无效。'
image="$repository@$digest"
[ "$(meta "$live" '{{.Config.Image}}')" != "$image" ] || exit 0
[ "$(cat "$state_dir/failed-digest" 2>/dev/null || true)" != "$digest" ] || exit 0
[ "$(meta "$live" '{{.State.Running}} {{.HostConfig.NetworkMode}} {{.HostConfig.RestartPolicy.Name}} {{.Config.User}}')" = 'true host unless-stopped root' ] ||
    fail '线上容器的网络、重启策略或运行身份已变化，请先核对部署配置。'
if exists "$candidate" || exists "$rollback"; then fail '发现上次部署留下的中间容器，请先核对服务状态。'; fi
if exists "$previous" && [ "$(meta "$previous" '{{.State.Running}}')" != false ]; then
    fail '回退容器仍在运行，请先核对服务状态。'
fi

# Resolve disk usage on the disk that actually stores Docker layers.
docker_root=$(docker info --format '{{.DockerRootDir}}')
free_kb() { df -Pk "$docker_root" | awk 'END {print $4}'; }
[ "$(free_kb)" -ge 358400 ] || fail 'Docker 所在磁盘剩余不足 350 MB，暂缓更新。'
log "拉取新版 $digest"
timeout 180 docker pull "$image" >/dev/null || fail '拉取镜像失败，线上容器继续运行。'
[ "$(free_kb)" -ge 65536 ] || fail '拉取后剩余不足 64 MB，暂缓切换。'
revision=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
printf '%s\n' "$revision" | grep -Eq '^[0-9a-f]{40}$' || fail '镜像缺少构建提交标记。'

# Carry over application variables and mounts. Runtime variables such as
# PYTHON_VERSION come from the new image. jq shell-quotes each inspect value.
application_env='map(select(startswith("BM") or startswith("SERVER_PORT=") or startswith("DATA_DIR=") or startswith("TZ=")))'
args=$(docker container inspect "$live" | jq -er '.[0] | (.Config.Env | '"$application_env"' | map(["--env", .]) | add) + (.HostConfig.Binds | map(["--volume", .]) | add) | @sh')
port=$(docker container inspect "$live" | jq -er '.[0].Config.Env[] | select(startswith("SERVER_PORT=")) | split("=")[1]')
printf '%s\n' "$port" | grep -Eq '^[0-9]{1,5}$' || fail '容器服务端口不合法。'
eval "set -- $args"
unset args
old_id=$(meta "$live" '{{.Id}}')
new_id=$(docker create --name "$candidate" --network host --restart unless-stopped --user root \
    --label com.centurylinklabs.watchtower.enable=false "$@" "$image")
set --

base_url="http://127.0.0.1:$port"
restore_on_failure() {
    code=$?
    trap - EXIT INT TERM
    [ "$code" -ne 0 ] || exit 0
    log '新版未通过验收，恢复旧容器。'
    docker rm -f "$new_id" >/dev/null || fail '无法停止新版容器，请立即核对。'
    if [ "$(meta "$old_id" '{{.Name}}')" != "/$live" ]; then docker rename "$old_id" "$live"; fi
    if [ "$(meta "$old_id" '{{.State.Running}}')" != true ]; then docker start "$old_id" >/dev/null; fi
    printf '%s\n' "$digest" >"$state_dir/failed-digest" || log '旧容器已恢复，但无法记录失败版本。'
    exit "$code"
}
trap restore_on_failure EXIT
trap 'exit 1' INT TERM

mounts() {
    docker container inspect "$1" | jq -cS '.[0].Mounts | map({Type,Name,Source,Destination,Mode,RW,Propagation}) | sort_by(.Destination)'
}
old_mounts=$(mounts "$old_id")
new_mounts=$(mounts "$new_id")
[ -n "$old_mounts" ] && [ "$old_mounts" = "$new_mounts" ] || fail '数据挂载核对失败。'

copy_file() {
    docker cp "$1:$2" - >"$state_dir/check.tar" &&
        tar -xOf "$state_dir/check.tar" >"$3" && [ -s "$3" ]
}
copy_file "$new_id" /opt/board-manager/static/index.html "$state_dir/expected.html" || fail '镜像缺少网页入口。'
copy_file "$old_id" /app/backend/db.py "$state_dir/old-db.py" &&
    copy_file "$new_id" /app/backend/db.py "$state_dir/new-db.py" || fail '无法核对数据库结构代码。'
cmp -s "$state_dir/old-db.py" "$state_dir/new-db.py" || fail '检测到数据库结构代码变更，请先备份并手动部署。'

docker stop "$old_id" >/dev/null
docker rename "$old_id" "$rollback"
docker rename "$new_id" "$live"
docker start "$new_id" >/dev/null

ready=false
for attempt in $(seq 1 25); do
    if health=$(curl -fsS --max-time 2 "$base_url/api/health" 2>/dev/null) &&
        printf '%s\n' "$health" | jq -e '.status=="ok" and .db=="ok"' >/dev/null &&
        curl -fsS --max-time 2 "$base_url/" -o "$state_dir/served.html" 2>/dev/null &&
        cmp -s "$state_dir/served.html" "$state_dir/expected.html"; then
        asset=$(sed -n 's/.*src="\(\/static\/assets\/[A-Za-z0-9_.-]*\.js\)".*/\1/p' "$state_dir/served.html")
        if [ -n "$asset" ] && curl -fsS --max-time 2 "$base_url$asset" >/dev/null; then
            ready=true
            break
        fi
    fi
    sleep 1
done
[ "$ready" = true ] || fail '新容器的网页、数据库或静态资源未通过验收。'
trap - EXIT INT TERM
if exists "$previous"; then
    expired_image=$(meta "$previous" '{{.Config.Image}}')
    docker rm "$previous" >/dev/null || fail '新版已上线，但清理上一份旧容器失败，刚退下的容器仍保留。'
    case "$expired_image" in "$repository"@sha256:*) docker image rm "$expired_image" >/dev/null 2>&1 || true;; esac
fi
docker rename "$old_id" "$previous"
log "新版已上线，提交 ${revision}。"
