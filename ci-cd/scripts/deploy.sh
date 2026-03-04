#!/usr/bin/env bash
# =============================================================================
# ATLAS-SRE — Deploy to EKS via Helm
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

NAMESPACE="${NAMESPACE:-atlas-sre}"
RELEASE_NAME="${RELEASE_NAME:-atlas-sre}"
ECR_REGISTRY="${ECR_REGISTRY:?ECR_REGISTRY is required}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
EKS_CLUSTER="${EKS_CLUSTER:-atlas-sre-production}"
AWS_REGION="${AWS_REGION:-us-east-1}"

echo "═══════════════════════════════════════════════════"
echo "  ATLAS-SRE — Deploying to EKS"
echo "═══════════════════════════════════════════════════"
echo "Cluster:   ${EKS_CLUSTER}"
echo "Namespace: ${NAMESPACE}"
echo "Registry:  ${ECR_REGISTRY}"
echo "Tag:       ${IMAGE_TAG}"
echo ""

# Update kubeconfig
echo "Updating kubeconfig..."
aws eks update-kubeconfig --region "$AWS_REGION" --name "$EKS_CLUSTER"

# Create namespaces
echo "Creating namespaces..."
kubectl apply -f "${PROJECT_ROOT}/k8s/namespaces.yaml"
kubectl apply -f "${PROJECT_ROOT}/k8s/network-policies.yaml"

# Deploy with Helm
echo "Deploying with Helm..."
helm upgrade --install "$RELEASE_NAME" "${PROJECT_ROOT}/helm/atlas-sre" \
  --namespace "$NAMESPACE" \
  --set global.imageRegistry="$ECR_REGISTRY" \
  --set global.imageTag="$IMAGE_TAG" \
  --wait \
  --timeout 10m

# Verify
echo ""
echo "Verifying deployments..."
SERVICES=("gateway" "auth" "orders" "inventory" "payments")
for service in "${SERVICES[@]}"; do
  echo -n "  ${service}: "
  kubectl rollout status "deployment/${RELEASE_NAME}-${service}" \
    -n "$NAMESPACE" --timeout=300s 2>/dev/null && echo "✅" || echo "❌"
done

echo ""
echo "═══════════════════════════════════════════════════"
echo "  Deployment complete!"
echo "═══════════════════════════════════════════════════"

# Print service URLs
GATEWAY_URL=$(kubectl get ingress -n "$NAMESPACE" -o jsonpath='{.items[0].status.loadBalancer.ingress[0].hostname}' 2>/dev/null || echo "pending")
echo "Gateway URL: http://${GATEWAY_URL}"
