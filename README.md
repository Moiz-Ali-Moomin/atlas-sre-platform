# ATLAS-SRE

**Production-Grade Site Reliability Engineering Platform on AWS EKS**

A complete cloud-native mono-repo demonstrating advanced SRE and DevOps practices: Terraform-provisioned AWS infrastructure, microservices architecture, Helm-based deployments, full observability stack, CI/CD automation, and chaos/reliability testing.

---

## Architecture

```mermaid
graph TB
    subgraph "Internet"
        Client[Client]
    end

    subgraph "AWS"
        ALB[Application Load Balancer]

        subgraph "EKS Cluster"
            subgraph "atlas-sre namespace"
                GW[Gateway :3000]
                AUTH[Auth :3001]
                ORD[Orders :3002]
                INV[Inventory :3003]
                PAY[Payments :3004]
            end

            subgraph "monitoring namespace"
                PROM[Prometheus]
                GRAF[Grafana]
                AM[Alertmanager]
            end
        end

        ECR[ECR Registry]
        SM[Secrets Manager]
    end

    Client --> ALB --> GW
    GW --> AUTH
    GW --> ORD
    GW --> INV
    GW --> PAY
    ORD --> INV
    ORD --> PAY
    PROM --> GW & AUTH & ORD & INV & PAY
    PROM --> AM
    GRAF --> PROM
```

## Microservices

| Service | Port | Description |
|---------|------|-------------|
| **Gateway** | 3000 | API gateway with rate limiting, request proxying, circuit breaker |
| **Auth** | 3001 | JWT authentication, user registration/login |
| **Orders** | 3002 | Order management, orchestrates inventory + payments |
| **Inventory** | 3003 | Product stock management, reservations |
| **Payments** | 3004 | Payment processing, refunds |

---

## Reliability Engineering Model

The ATLAS-SRE platform is designed around strict Service Level Objectives (SLOs) to ensure high availability and consistent performance for end-users. Our reliability framework uses **Error Budgets** to balance feature velocity with system stability. When a service exhausts its error budget, CI/CD deployment pipelines are temporarily paused, forcing engineering teams to focus exclusively on reliability improvements until the budget recovers.

### Core Service Level Indicators (SLIs) & Objectives (SLOs)

| Service | SLI (Service Level Indicator) | SLO Target |
|---------|--------------------------------|------------|
| **Gateway** | 99th percentile API latency < 200ms | 99.9% |
| **Auth** | Successful authentication requests / Total requests | 99.95% |
| **Orders** | Successful checkout flow completions | 99.9% |
| **Inventory** | Stock allocation query success rate | 99.99% |
| **Payments** | Payment processing success rate | 99.95% |

Example Prometheus query measuring the Gateway success rate SLI:
```promql
sum(rate(http_requests_total{service="gateway", status!~"5.."}[5m])) 
/ 
sum(rate(http_requests_total{service="gateway"}[5m]))
```

---

## Deployment Strategy

To ensure **zero downtime releases**, the platform utilizes advanced Kubernetes deployment strategies. Our CI/CD pipelines automate these rollouts, providing seamless updates to production environments without impacting active user traffic.

### Zero-Downtime Rollouts

* **Rolling Updates**: Kubernetes gradually replaces old pods with new ones, ensuring a minimum number of healthy pods are always available to serve traffic.
* **Canary Deployments**: New versions are exposed to a small percentage of user traffic initially to monitor error rates before a full rollout.
* **Health Probes**: Liveness and readiness probes prevent traffic from being routed to unready or failing pods.
* **Horizontal Pod Autoscaling (HPA)**: Pods automatically scale up during traffic spikes and scale down during quiet periods based on CPU and memory utilization thresholds.

Example declarative deployment strategy enforcing a controlled rolling update:
```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 25%
    maxSurge: 25%
```

---

## Security Model

Security is embedded into every layer of the platform, adhering to the principle of least privilege and a zero-trust architecture.

### Network Security
* **Kubernetes Network Policies**: We enforce strict default-deny network policies inside the `atlas-sre` namespace. Only explicitly whitelisted pod-to-pod communication is allowed (e.g., Gateway can talk to Auth, but Auth cannot talk to Inventory).
* **Service Isolation**: Services are deployed in dedicated namespaces with boundary protections provided by an ingress controller and API Gateway.

### Identity & Access
* **IAM Roles for Service Accounts (IRSA)**: Pods assume specific AWS IAM roles rather than relying on underlying EC2 node permissions. This grants granular, pod-level access to AWS resources.
* **AWS Secrets Manager Integration**: Application secrets (e.g., database credentials, JWT keys) are dynamically fetched via Secrets Manager, avoiding hardcoded secrets in ConfigMaps or code.

### Container Security
* **Image Scanning**: All Docker images pushed to ECR are automatically scanned for CVEs using Trivy.
* **Secure CI Pipeline**: GitHub Actions enforce required checks, linting, and static analysis before allowing code merges or ECR pushes.

---

## Observability Strategy

The platform employs a comprehensive telemetry stack based on OpenMetrics and Prometheus, focusing on the **Four Golden Signals**: Latency, Traffic, Errors, and Saturation.

* **Prometheus Metrics**: Each Node.js microservice exposes an `/metrics` endpoint serving structured metrics (e.g., `http_request_duration_seconds`, `process_cpu_usage`).
* **Grafana Dashboards**: Centralized visualization for platform health, service-level drill-downs, and infrastructure capacity.
* **Alertmanager Alerts**: Critical anomalies route directly to PagerDuty/Slack for on-call engineers.

Example Alertmanager configuration for detecting API error spikes:
```yaml
groups:
- name: SRE_Alerts
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: "High 5xx error rate detected on {{ $labels.service }}"
      description: "Service is experiencing an elevated failure rate (> 5%) for the last 5 minutes."
```

---

## Chaos Engineering

To validate system resilience, we proactively inject failures into the environment using our custom chaos testing framework. This continuous verification ensures that failover mechanisms and auto-scaling responses behave exactly as designed under duress.

* **Pod Crash Tests**: Randomly terminating critical service pods to verify ReplicaSet recovery and rolling update stability.
* **CPU Stress Tests**: Synthetically bloating resource consumption to trigger Horizontal Pod Autoscaler (HPA) scale-out events.
* **Network Delay Tests**: Injecting latency between microservices to validate circuit breakers and timeouts.
* **Service Failure Testing**: Simulating total dependency outages (e.g., Auth service down) to ensure graceful degradation.

Example command to execute a pod crash chaos run against the platform:
```bash
./chaos/pod-crash.sh atlas-sre 10 5
```

---

## Disaster Recovery

A robust Disaster Recovery (DR) plan is codified to ensure business continuity in the event of a catastrophic region failure or cluster compromise.

* **RPO / RTO Targets**: 
  * Recovery Point Objective (RPO): 5 minutes for stateful data.
  * Recovery Time Objective (RTO): < 30 minutes for total cluster rebuild.
* **Backup Strategy**: Regular snapshots of persistent volumes and managed databases (e.g., RDS, DynamoDB).
* **Cluster Rebuild Process**: Because all infrastructure is codified in Terraform, rebuilding a cluster in a new AWS region is entirely automated.
* **Infrastructure Recovery Using Terraform**: 
  Executing a full infrastructure rebuild takes just minutes via Terraform provisioning:
  ```bash
  terraform init
  terraform apply -auto-approve
  ```

---

## Incident Response

For engineers investigating production issues, time is critical. Use the following standard operational debugging procedures to triage incidents effectively:

1. **Verify Pod Status and Restarts**: Check for `CrashLoopBackOff` or pending pods.
   ```bash
   kubectl get pods -n atlas-sre
   ```
2. **Inspect Application Logs**: Tail the logs of the failing service.
   ```bash
   kubectl logs -l app=orders -n atlas-sre --tail=100 -f
   ```
3. **Analyze Resource Events**: Check why a pod might have been killed (OOMKilled, Liveness probe failure).
   ```bash
   kubectl describe pod <pod-name> -n atlas-sre
   ```
4. **Check Auto-scaling Health**: Ensure the HPA has enough headroom and is calculating metrics correctly.
   ```bash
   kubectl get hpa -n atlas-sre
   ```

---

## Repository Structure

```
atlas-sre/
├── infrastructure/          # Terraform IaC
│   ├── main.tf              # Root module
│   ├── variables.tf         # Input variables
│   ├── outputs.tf           # Outputs
│   ├── versions.tf          # Provider versions
│   └── modules/
│       ├── vpc/             # VPC, subnets, NAT
│       ├── eks/             # EKS cluster, node groups
│       ├── irsa/            # IAM roles for service accounts
│       └── ecr/             # Container registries
├── services/                # Microservices (TypeScript)
│   ├── gateway/
│   ├── auth/
│   ├── orders/
│   ├── inventory/
│   └── payments/
├── helm/                    # Helm charts
│   └── atlas-sre/
│       ├── Chart.yaml       # Umbrella chart
│       ├── values.yaml      # Global values
│       ├── templates/       # Ingress
│       └── charts/          # Sub-charts per service
├── k8s/                     # Raw K8s manifests
│   ├── namespaces.yaml
│   └── network-policies.yaml
├── monitoring/              # Observability
│   ├── prometheus/
│   │   ├── values.yaml      # kube-prometheus-stack config
│   │   └── alerts.yaml      # Alert rules
│   └── grafana/
│       ├── datasources.yaml
│       └── dashboards/      # Dashboard JSON files
├── chaos/                   # Reliability testing
│   ├── pod-crash.sh
│   ├── cpu-stress.yaml
│   ├── network-delay.yaml
│   └── runbook.md
├── ci-cd/                   # CI/CD helpers
│   └── scripts/
│       ├── build.sh
│       └── deploy.sh
└── .github/workflows/       # GitHub Actions
    ├── ci.yaml
    └── deploy.yaml
```

---

## Documentation Structure

To maintain a clean repository root, deep technical guides and runbooks should be placed in a dedicated `docs/` directory. Separating operational documentation from the repository README keeps high-level engineering onboarding streamlined while ensuring detailed operational runbooks are easily searchable during an incident.

### Recommended Directory Layout:
```text
docs/
├── architecture.md
├── runbooks.md
├── incident-response.md
├── sre-principles.md
└── scaling-strategy.md
```

---

## Quick Start

See [docs/deployment-guide.md](docs/deployment-guide.md) for full instructions.

```bash
# 1. Provision infrastructure
cd infrastructure
terraform init && terraform apply

# 2. Build & push images
export ECR_REGISTRY=$(terraform output -raw ecr_registry)
./ci-cd/scripts/build.sh

# 3. Deploy to EKS
./ci-cd/scripts/deploy.sh

# 4. Install monitoring
helm install prometheus prometheus-community/kube-prometheus-stack \
  -n monitoring -f monitoring/prometheus/values.yaml

# 5. Run chaos tests
./chaos/pod-crash.sh atlas-sre 10 5
```

---

## Production Readiness Checklist

Before signing off on any production release, engineers must validate the following deployment checklist criteria:

- [ ] Health probes configured
- [ ] Resource limits defined
- [ ] Alerts configured
- [ ] Metrics exposed
- [ ] Chaos tests validated

---

## Key Features

- **Infrastructure as Code** — Modular Terraform with VPC, EKS, IRSA, ECR
- **Microservices** — 5 TypeScript/Express services with structured logging and Prometheus metrics
- **Kubernetes Best Practices** — HPA, health probes, resource limits, rolling updates, network policies
- **Full Observability** — Prometheus + Grafana + Alertmanager with 8 alert rules and 3 dashboards
- **CI/CD** — GitHub Actions for build, push, deploy with smoke tests
- **Chaos Engineering** — Pod crashes, CPU stress, network delay, scaling verification

---

## Prerequisites

- AWS CLI configured with appropriate permissions
- Terraform >= 1.5
- kubectl
- Helm 3
- Docker
- Node.js 20+

---

## Future Improvements

The platform is continuously evolving. The following major architectural upgrades are planned:

* **Service mesh (Istio)**
* **Distributed tracing (OpenTelemetry)**
* **GitOps with ArgoCD**
* **Event streaming (Kafka)**
* **Multi-region deployments**

---

## License

MIT
