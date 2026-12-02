# INT378 syllabus mapping — focused scope

TaskFlow demonstrates a selected, coherent subset of the syllabus. It is not intended to implement every experiment.

| INT378 area / practical | TaskFlow evidence |
|---|---|
| Unit I: cloud infrastructure, provisioning, Docker | Terraform provisions AWS EC2; Docker Compose runs the application services |
| Unit II: Infrastructure as Code | Terraform provisions the EC2 instance and security group; `init`, `validate`, `plan`, `apply`, and `destroy` lifecycle |
| Unit III: Agile testing and CI/CD | Pytest API tests; Jenkins Pipeline integrated with GitHub webhook; automated build and deployment |
| Unit IV: monitoring and observability | Prometheus scrapes FastAPI and Node Exporter; Grafana dashboard visualizes API and host metrics |
| Unit V: DevSecOps and cloud security | Trivy image scan in Jenkins, restricted SSH, application JWT authentication, non-root backend container, environment-based secrets |
| Unit VI: cloud-native development and optimization | Containerized services, external configuration, persistent database volume, one EC2 VM and explicit teardown |

## Deliberately excluded
Kubernetes, CloudFormation, Lambda, Azure deployment, multi-agent Jenkins, service mesh, and multi-region/high-availability architecture. They are unnecessary for this focused project.

## Evidence to capture
1. Terraform `apply` output and EC2 instance page.
2. Jenkins initial setup and configured Pipeline job.
3. GitHub webhook delivery and Jenkins build triggered by a push.
4. Jenkins Console Output showing Checkout, Test, Build, Security Scan, and Deploy stages.
5. `docker compose ps` showing application and monitoring containers.
6. Prometheus targets page showing backend and node targets UP.
7. Grafana dashboard with live metrics.
8. Terraform `destroy` output after evaluation.
