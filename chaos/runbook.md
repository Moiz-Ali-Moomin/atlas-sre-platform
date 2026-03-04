# ATLAS-SRE Chaos Testing Runbook

## Overview

This runbook covers reliability testing scenarios for the ATLAS-SRE platform. Each test validates Kubernetes self-healing, autoscaling, and alerting mechanisms.

## Prerequisites

```bash
# Verify cluster access
kubectl get nodes
kubectl get pods -n atlas-sre

# Open Grafana for real-time monitoring
kubectl port-forward svc/prometheus-grafana -n monitoring 3000:80
# Open http://localhost:3000 (admin / atlas-sre-admin)
```

---

## Scenario 1: Pod Crash Recovery

**Goal**: Verify that Kubernetes automatically restarts crashed pods.

```bash
# Run automated crash test (5 iterations, 10s intervals)
chmod +x chaos/pod-crash.sh
./chaos/pod-crash.sh atlas-sre 10 5
```

**Expected Behavior**:
- Pod is terminated immediately
- ReplicaSet detects missing replica and creates new pod
- New pod passes health/readiness probes within 30s
- Zero downtime due to multiple replicas (min 2 per service)

**Verify**:
```bash
kubectl get events -n atlas-sre --sort-by='.lastTimestamp' | tail -20
kubectl get pods -n atlas-sre -w  # Watch real-time
```

**Grafana**: Check "ATLAS-SRE Cluster Overview" → Pod Restarts panel should show the spike.

---

## Scenario 2: Forced Pod Deletion (All Replicas)

**Goal**: Test recovery when all pods of a service are deleted simultaneously.

```bash
# Delete all gateway pods
kubectl delete pods -l app.kubernetes.io/name=gateway -n atlas-sre --force --grace-period=0

# Watch recovery
kubectl get pods -n atlas-sre -l app.kubernetes.io/name=gateway -w
```

**Expected Behavior**:
- All pods terminate
- Deployment controller immediately schedules replacements
- Service recovers within 30-60 seconds
- `PodCrashLooping` alert may fire briefly in Grafana

---

## Scenario 3: CPU Stress & HPA Scaling

**Goal**: Validate that HPA scales pods under CPU pressure.

```bash
# Deploy CPU stress test
kubectl apply -f chaos/cpu-stress.yaml

# Watch HPA in real-time
kubectl get hpa -n atlas-sre -w

# Watch pods scaling
kubectl get pods -n atlas-sre -w
```

**Expected Behavior**:
- Load generator sends 100 req/s to gateway
- CPU utilization rises above 70% threshold
- HPA scales from 2 → 4+ replicas within 2-3 minutes
- After test completes, pods scale back down after cooldown (5 min)

**Verify**:
```bash
kubectl describe hpa atlas-sre-gateway -n atlas-sre
```

**Cleanup**:
```bash
kubectl delete job cpu-stress-test load-generator -n atlas-sre
```

---

## Scenario 4: Network Latency Test

**Goal**: Measure service resilience under network delays.

```bash
kubectl apply -f chaos/network-delay.yaml

# Watch results
kubectl logs -f job/network-delay-injection -n atlas-sre
```

**Expected Behavior**:
- Baseline latency < 50ms
- Services continue to respond under concurrent load
- Gateway circuit breaker activates if downstream is too slow
- `HighP99Latency` alert fires if p99 > 500ms for 5 minutes

---

## Scenario 5: Service Restart (Rolling)

**Goal**: Verify zero-downtime rolling restarts.

```bash
# Trigger rolling restart of all services
for svc in gateway auth orders inventory payments; do
  kubectl rollout restart deployment/atlas-sre-${svc} -n atlas-sre
done

# Monitor rollout
kubectl rollout status deployment/atlas-sre-gateway -n atlas-sre
```

**Expected Behavior**:
- New pods start before old pods terminate (`maxSurge: 1, maxUnavailable: 0`)
- Zero 5xx errors during restart
- Readiness probes gate traffic to new pods

---

## Scenario 6: Scale to Zero and Back

**Goal**: Test recovery from complete scale-down.

```bash
# Scale down
kubectl scale deployment atlas-sre-gateway -n atlas-sre --replicas=0

# Verify it's down
kubectl get pods -l app.kubernetes.io/name=gateway -n atlas-sre

# Scale back up
kubectl scale deployment atlas-sre-gateway -n atlas-sre --replicas=2

# Watch recovery
kubectl get pods -l app.kubernetes.io/name=gateway -n atlas-sre -w
```

---

## Alert Verification

After running chaos tests, verify alerts fired correctly:

```bash
# Check Prometheus alerts
kubectl port-forward svc/prometheus-kube-prometheus-prometheus -n monitoring 9090:9090
# Open http://localhost:9090/alerts

# Check Alertmanager
kubectl port-forward svc/prometheus-kube-prometheus-alertmanager -n monitoring 9093:9093
# Open http://localhost:9093
```

Expected alerts during tests:
| Scenario | Expected Alert |
|----------|---------------|
| Pod crash | `PodCrashLooping`, `PodNotReady` |
| CPU stress | `HighCPUUsage`, `CriticalCPUUsage` |
| Network delay | `HighP99Latency` |
| All replicas deleted | `DeploymentReplicasMismatch` |
