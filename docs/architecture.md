# ATLAS-SRE System Architecture

## Overview

ATLAS-SRE is a production-grade microservices platform deployed on AWS EKS, demonstrating senior-level SRE and DevOps best practices. The system follows a layered architecture with clear separation between infrastructure, application, and observability concerns.

## Design Principles

1. **Infrastructure as Code** — All resources defined in Terraform, versioned, and reproducible
2. **Defense in Depth** — Network policies, IRSA, non-root containers, security groups
3. **Observability by Default** — Every service exposes Prometheus metrics, structured JSON logs
4. **Self-Healing** — Kubernetes probes, HPA, and ReplicaSets ensure automatic recovery
5. **Zero-Downtime Deployments** — Rolling updates with `maxUnavailable: 0`
6. **Least Privilege** — IRSA for pod-level IAM, network policies for traffic control

## Infrastructure Layer

### VPC Design
- **3 public subnets** — ALB, NAT gateways, bastion (if needed)
- **3 private subnets** — EKS worker nodes, pods
- **1 NAT gateway per AZ** — High availability for outbound traffic
- **EKS subnet tags** — Auto-discovery for ALB Ingress Controller

### EKS Cluster
- Managed control plane with Kubernetes 1.29
- Managed node groups (t3.medium, 2-6 nodes)
- OIDC provider enabled for IRSA
- All control plane logging enabled (API, audit, authenticator, controller, scheduler)
- Core addons: vpc-cni, coredns, kube-proxy

### Security
- **IRSA** — Pods assume IAM roles via service accounts (no node-level permissions)
- **ALB Controller Role** — Scoped to ELB/EC2 operations only
- **App Service Role** — Scoped to Secrets Manager and CloudWatch Logs
- **ECR** — Immutable tags, scan-on-push, lifecycle policies

## Application Layer

### Service Communication Flow

```
Client → ALB → Gateway → Auth / Orders / Inventory / Payments
                            Orders → Inventory (stock check)
                            Orders → Payments (payment processing)
```

### Gateway (Port 3000)
- Entry point for all API traffic
- Rate limiting (100 req/min per IP)
- Request ID injection and propagation
- Proxy routing to downstream services
- Circuit breaker pattern (10s timeout, 503 on failure)

### Auth (Port 3001)
- JWT-based authentication
- bcrypt password hashing (10 rounds)
- Token validation endpoint for inter-service auth
- Endpoints: register, login, validate, me

### Orders (Port 3002)
- Order lifecycle management
- Orchestrates inventory checks before order creation
- Initiates payment processing
- Reserves inventory on successful order
- Best-effort fallback if downstream services are unavailable

### Inventory (Port 3003)
- Product catalog with seed data
- Stock reservation and release
- Quantity tracking with available vs reserved
- Endpoints: list, get, create, update, reserve, release

### Payments (Port 3004)
- Simulated payment processing (80% success rate)
- Transaction reference generation
- Refund support
- Endpoints: process, get, list, refund, get-by-order

## Kubernetes Layer

### Deployment Strategy
- **Rolling updates**: `maxUnavailable: 0, maxSurge: 1`
- **Liveness probe**: `GET /health` (15s initial, 20s period, 3 failures)
- **Readiness probe**: `GET /ready` (5s initial, 10s period, 3 failures)
- **Resource limits**: 100m-500m CPU, 128Mi-256Mi memory
- **HPA**: 70% CPU target, 2-10 replicas

### Networking
- **ALB Ingress Controller** — internet-facing, IP target type
- **ClusterIP services** — internal communication only
- **Network policies** — default deny + explicit allow rules
- **Prometheus scrape** — cross-namespace access for monitoring

## Observability Layer

### Metrics
- prom-client library in every service
- HTTP request duration histogram (p50, p95, p99)
- HTTP request counter by method/route/status
- Active connections gauge
- Node.js default metrics (GC, memory, event loop)
- 15s scrape interval via ServiceMonitor CRDs

### Alerting (8 rules)
| Alert | Condition | Severity |
|-------|-----------|----------|
| HighP99Latency | p99 > 500ms for 5min | warning |
| CriticalP99Latency | p99 > 2s for 3min | critical |
| PodCrashLooping | >3 restarts in 15min | critical |
| PodNotReady | Not ready for 5min | warning |
| DeploymentReplicasMismatch | Desired ≠ ready for 10min | warning |
| HighCPUUsage | >80% CPU limit for 10min | warning |
| CriticalCPUUsage | >95% CPU limit for 5min | critical |
| HighMemoryUsage | >85% memory limit for 10min | warning |

### Dashboards
1. **Cluster Overview** — Node count, pod status, restarts, CPU/memory, alerts
2. **Service Metrics** — Request rate, error rate, latency percentiles, connections
3. **Alerts Overview** — Firing alerts timeline, severity breakdown, restart history
