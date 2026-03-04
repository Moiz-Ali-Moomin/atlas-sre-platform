# ATLAS-SRE Deployment Guide

Step-by-step instructions to deploy the ATLAS-SRE platform from scratch.

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| AWS CLI | >= 2.0 | AWS resource management |
| Terraform | >= 1.5 | Infrastructure provisioning |
| kubectl | >= 1.28 | Kubernetes management |
| Helm | >= 3.14 | Chart deployments |
| Docker | >= 24.0 | Image building |
| Node.js | >= 20 | Local development |

Ensure your AWS CLI is configured with credentials that have permissions for EKS, VPC, IAM, ECR, and ELB.

---

## Step 1: Provision Infrastructure

```bash
cd infrastructure

# Initialize Terraform
terraform init

# Review the plan
terraform plan -out=tfplan

# Apply (creates VPC, EKS, ECR, IRSA — ~15 minutes)
terraform apply tfplan

# Save outputs
export EKS_CLUSTER=$(terraform output -raw cluster_name)
export AWS_REGION=$(terraform output -raw aws_region 2>/dev/null || echo "us-east-1")
```

## Step 2: Configure kubectl

```bash
aws eks update-kubeconfig --region $AWS_REGION --name $EKS_CLUSTER

# Verify
kubectl get nodes
```

## Step 3: Create Namespaces & Network Policies

```bash
kubectl apply -f k8s/namespaces.yaml
kubectl apply -f k8s/network-policies.yaml
```

## Step 4: Install AWS Load Balancer Controller

```bash
# Add Helm repo
helm repo add eks https://aws.github.io/eks-charts
helm repo update

# Get the ALB controller role ARN from Terraform
export ALB_ROLE_ARN=$(cd infrastructure && terraform output -raw alb_controller_role_arn)

# Install
helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=$EKS_CLUSTER \
  --set serviceAccount.create=true \
  --set serviceAccount.annotations."eks\.amazonaws\.com/role-arn"=$ALB_ROLE_ARN

# Verify
kubectl get deployment -n kube-system aws-load-balancer-controller
```

## Step 5: Build & Push Docker Images

```bash
# Login to ECR
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $(cd infrastructure && terraform output -raw ecr_registry 2>/dev/null || echo "$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com")

# Set registry
export ECR_REGISTRY="<your-account-id>.dkr.ecr.$AWS_REGION.amazonaws.com"
export IMAGE_TAG="v1.0.0"

# Build and push all services
chmod +x ci-cd/scripts/build.sh
./ci-cd/scripts/build.sh
```

## Step 6: Create Secrets

```bash
kubectl create secret generic atlas-sre-secrets \
  --from-literal=jwt-secret=$(openssl rand -base64 32) \
  --namespace atlas-sre
```

## Step 7: Deploy Application

```bash
helm upgrade --install atlas-sre ./helm/atlas-sre \
  --namespace atlas-sre \
  --set global.imageRegistry=$ECR_REGISTRY \
  --set global.imageTag=$IMAGE_TAG \
  --wait \
  --timeout 10m

# Verify
kubectl get pods -n atlas-sre
kubectl get svc -n atlas-sre
kubectl get ingress -n atlas-sre
```

## Step 8: Install Monitoring Stack

```bash
# Add Prometheus community Helm repo
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# Install kube-prometheus-stack
helm install prometheus prometheus-community/kube-prometheus-stack \
  -n monitoring \
  -f monitoring/prometheus/values.yaml \
  --wait

# Apply custom alert rules
kubectl apply -f monitoring/prometheus/alerts.yaml

# Verify
kubectl get pods -n monitoring
```

### Access Grafana

```bash
kubectl port-forward svc/prometheus-grafana -n monitoring 3000:80
# Open http://localhost:3000
# Login: admin / atlas-sre-admin
```

### Access Prometheus

```bash
kubectl port-forward svc/prometheus-kube-prometheus-prometheus -n monitoring 9090:9090
# Open http://localhost:9090
```

## Step 9: Verify Deployment

```bash
# Get the ALB URL
export GATEWAY_URL=$(kubectl get ingress -n atlas-sre -o jsonpath='{.items[0].status.loadBalancer.ingress[0].hostname}')
echo "Gateway: http://$GATEWAY_URL"

# Health check
curl http://$GATEWAY_URL/health

# Test auth
curl -X POST http://$GATEWAY_URL/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","name":"Test User"}'

# Test inventory
curl http://$GATEWAY_URL/api/v1/inventory
```

## Step 10: Run Chaos Tests

See [chaos/runbook.md](../chaos/runbook.md) for detailed instructions.

```bash
# Quick pod crash test
chmod +x chaos/pod-crash.sh
./chaos/pod-crash.sh atlas-sre 10 3

# CPU stress test
kubectl apply -f chaos/cpu-stress.yaml
kubectl get hpa -n atlas-sre -w
```

---

## CI/CD Setup (GitHub Actions)

### Required Repository Secrets

| Secret | Description |
|--------|-------------|
| `AWS_ACCOUNT_ID` | Your AWS account ID |
| `AWS_ROLE_ARN` | IAM role ARN for GitHub Actions OIDC |
| `JWT_SECRET` | JWT signing secret |

### GitHub OIDC Provider

Create an OIDC identity provider in AWS IAM for GitHub Actions:

```bash
# Provider URL: https://token.actions.githubusercontent.com
# Audience: sts.amazonaws.com
```

Create an IAM role with trust policy allowing your GitHub repository to assume it. Attach ECR push and EKS access policies.

---

## Teardown

```bash
# Remove application
helm uninstall atlas-sre -n atlas-sre

# Remove monitoring
helm uninstall prometheus -n monitoring

# Delete namespaces
kubectl delete -f k8s/namespaces.yaml

# Destroy infrastructure
cd infrastructure && terraform destroy
```
