#!/usr/bin/env bash
# =============================================================================
# ATLAS-SRE — Chaos Test: Pod Crash Simulation
# =============================================================================
# Randomly deletes pods to test Kubernetes self-healing
# Usage: ./pod-crash.sh [namespace] [interval_seconds] [iterations]
# =============================================================================
set -euo pipefail

NAMESPACE="${1:-atlas-sre}"
INTERVAL="${2:-10}"
ITERATIONS="${3:-5}"

echo "═══════════════════════════════════════════════════════════════"
echo "  ATLAS-SRE — Chaos Test: Pod Crash Simulation"
echo "═══════════════════════════════════════════════════════════════"
echo "  Namespace:  ${NAMESPACE}"
echo "  Interval:   ${INTERVAL}s"
echo "  Iterations: ${ITERATIONS}"
echo "═══════════════════════════════════════════════════════════════"
echo ""

echo "Pre-test pod status:"
kubectl get pods -n "$NAMESPACE" -o wide
echo ""

for i in $(seq 1 "$ITERATIONS"); do
  echo "──────────────────────────────────────────────────────────────"
  echo "Iteration ${i}/${ITERATIONS}"
  echo "──────────────────────────────────────────────────────────────"

  # Pick a random pod
  POD=$(kubectl get pods -n "$NAMESPACE" --no-headers -o custom-columns=":metadata.name" | shuf -n 1)

  if [ -z "$POD" ]; then
    echo "No pods found in namespace ${NAMESPACE}"
    exit 1
  fi

  echo "🔥 Deleting pod: ${POD}"
  kubectl delete pod "$POD" -n "$NAMESPACE" --grace-period=0 --force 2>/dev/null || true

  echo "⏳ Waiting ${INTERVAL}s for recovery..."
  sleep "$INTERVAL"

  echo "📊 Current pod status:"
  kubectl get pods -n "$NAMESPACE" -o wide
  echo ""

  # Check if all deployments are available
  UNAVAILABLE=$(kubectl get deployments -n "$NAMESPACE" -o jsonpath='{.items[?(@.status.unavailableReplicas)].metadata.name}')
  if [ -z "$UNAVAILABLE" ]; then
    echo "✅ All deployments recovered"
  else
    echo "⚠️  Deployments still recovering: ${UNAVAILABLE}"
  fi
  echo ""
done

echo "═══════════════════════════════════════════════════════════════"
echo "  Chaos test complete!"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Final pod status:"
kubectl get pods -n "$NAMESPACE" -o wide
echo ""
echo "Deployment status:"
kubectl get deployments -n "$NAMESPACE"
