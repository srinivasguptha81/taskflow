# TaskFlow architecture

```text
Developer
   |
   | git push
   v
GitHub repository -- webhook --> Jenkins on AWS EC2 (:8080)
                                    |
                                    | checkout, pytest, Docker build,
                                    | Trivy scan, Docker Compose deploy
                                    v
                           Docker Compose application
                           |        |         |
                        Nginx    FastAPI   PostgreSQL
                                    |
                                  /metrics
                                    v
                             Prometheus
                                    |
                                  Grafana

Node Exporter ----------------> Prometheus (EC2 host metrics)
```

## Main design decisions
- One EC2 VM keeps the deployment understandable. Jenkins, Docker, and the application stack share this VM.
- Jenkins is installed as a Linux service, not as another Docker container. This avoids Docker-in-Docker and keeps the pipeline straightforward.
- A GitHub webhook triggers the Jenkins Pipeline defined in the repository's `Jenkinsfile`.
- Jenkins runs backend tests, builds the frontend/backend images, scans the backend image with Trivy, and deploys with Docker Compose.
- Docker Compose runs the frontend, API, database, Prometheus, Node Exporter, and Grafana.
- Only HTTP, Jenkins (8080), and restricted SSH are exposed by the EC2 security group. Monitoring ports bind to localhost and are accessed through an SSH tunnel.
- JWT authentication protects project and task APIs; passwords are hashed with Argon2.
- Database and Grafana data use Docker volumes. Terraform manages the demo VM and security group.

## Security and resource limitations
This is a student demonstration, not a production architecture. Jenkins is exposed over HTTP for the GitHub webhook lab; use a strong admin account and do not reuse passwords. The Jenkins account has Docker-group access, which is effectively root-level access on the host. Do not use this arrangement for a production multi-user server. The single EC2 instance has no high availability, TLS automation, managed database, backups, or centralized secrets manager. The default `t3.medium` is chosen because Jenkins plus monitoring and the application need more memory than a `t3.micro`; check AWS pricing before applying Terraform.
