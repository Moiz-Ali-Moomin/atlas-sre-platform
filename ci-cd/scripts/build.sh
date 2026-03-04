#!/usr/bin/env bash
# =============================================================================
# ATLAS-SRE — Build All Service Docker Images
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

ECR_REGISTRY="${ECR_REGISTRY:-}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
SERVICES=("gateway" "auth" "orders" "inventory" "payments")

echo "═══════════════════════════════════════════════════"
echo "  ATLAS-SRE — Building Docker Images"
echo "═══════════════════════════════════════════════════"
echo "Registry: ${ECR_REGISTRY:-local}"
echo "Tag:      ${IMAGE_TAG}"
echo ""

for service in "${SERVICES[@]}"; do
  echo "──────────────────────────────────────────────────"
  echo "Building: ${service}"
  echo "──────────────────────────────────────────────────"

  if [ -n "$ECR_REGISTRY" ]; then
    IMAGE_NAME="${ECR_REGISTRY}/atlas-sre/${service}:${IMAGE_TAG}"
  else
    IMAGE_NAME="atlas-sre-${service}:${IMAGE_TAG}"
  fi

  docker build \
    -t "$IMAGE_NAME" \
    -f "${PROJECT_ROOT}/services/${service}/Dockerfile" \
    "${PROJECT_ROOT}/services/${service}"

  echo "✅ Built: ${IMAGE_NAME}"

  if [ -n "$ECR_REGISTRY" ]; then
    echo "Pushing: ${IMAGE_NAME}"
    docker push "$IMAGE_NAME"
    echo "✅ Pushed: ${IMAGE_NAME}"
  fi
  echo ""
done

echo "═══════════════════════════════════════════════════"
echo "  All images built successfully!"
echo "═══════════════════════════════════════════════════"
