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

## Key Features

- **Infrastructure as Code** — Modular Terraform with VPC, EKS, IRSA, ECR
- **Microservices** — 5 TypeScript/Express services with structured logging and Prometheus metrics
- **Kubernetes Best Practices** — HPA, health probes, resource limits, rolling updates, network policies
- **Full Observability** — Prometheus + Grafana + Alertmanager with 8 alert rules and 3 dashboards
- **CI/CD** — GitHub Actions for build, push, deploy with smoke tests
- **Chaos Engineering** — Pod crashes, CPU stress, network delay, scaling verification

## Prerequisites

- AWS CLI configured with appropriate permissions
- Terraform >= 1.5
- kubectl
- Helm 3
- Docker
- Node.js 20+

## License

MIT
