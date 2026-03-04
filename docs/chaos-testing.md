# Chaos Testing Guide

Detailed guide for running reliability/chaos tests against the ATLAS-SRE platform.

See [chaos/runbook.md](../chaos/runbook.md) for the full runbook with all 6 scenarios:

1. **Pod Crash Recovery** — Random pod deletion, verify self-healing
2. **Forced Pod Deletion** — Delete all replicas, verify deployment recovery
3. **CPU Stress & HPA Scaling** — Load test to trigger autoscaling
4. **Network Latency** — Measure service resilience under network delays
5. **Rolling Restart** — Zero-downtime rolling restart verification
6. **Scale to Zero and Back** — Complete scale-down/up recovery

## Quick Command Reference

```bash
# Pod crash test
./chaos/pod-crash.sh atlas-sre 10 5

# CPU stress + load generator
kubectl apply -f chaos/cpu-stress.yaml

# Network delay test
kubectl apply -f chaos/network-delay.yaml

# Rolling restart all
for svc in gateway auth orders inventory payments; do
  kubectl rollout restart deployment/atlas-sre-${svc} -n atlas-sre
done

# Watch HPA during tests
kubectl get hpa -n atlas-sre -w

# Watch pods during tests
kubectl get pods -n atlas-sre -w
```

## Monitoring During Tests

```bash
# Grafana (dashboards)
kubectl port-forward svc/prometheus-grafana -n monitoring 3000:80

# Prometheus (queries/alerts)
kubectl port-forward svc/prometheus-kube-prometheus-prometheus -n monitoring 9090:9090

# Alertmanager (alert routing)
kubectl port-forward svc/prometheus-kube-prometheus-alertmanager -n monitoring 9093:9093
```
