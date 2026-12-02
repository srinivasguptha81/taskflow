# Project demonstration checklist

- [ ] Register and log in to TaskFlow.
- [ ] Create a project and add/update/complete a task.
- [ ] Show Terraform files and explain `init`, `validate`, `plan`, `apply`, `destroy`.
- [ ] Open Jenkins and explain the Pipeline job configured from the GitHub repository.
- [ ] Push a small README change to GitHub and show the webhook triggering Jenkins.
- [ ] Show Jenkins stages: checkout, backend tests, Docker image build, Trivy scan, deployment.
- [ ] Show `docker compose ps` and explain frontend, API, database, and monitoring containers.
- [ ] Open Prometheus `/targets` and show backend and node targets UP.
- [ ] Open Grafana TaskFlow dashboard and explain API request rate, p95 latency, CPU, and memory.
- [ ] Explain SSH restriction, Jenkins authentication, and why monitoring ports are not public.
- [ ] Show cost-control approach: one EC2 VM, no Kubernetes, destroy when not in use.
