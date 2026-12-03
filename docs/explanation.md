# TaskFlow — Complete End-to-End Project Explanation & Command Flow

TaskFlow is a cloud-native task management application built for **INT378 (Cloud & DevOps)**. It demonstrates the full lifecycle of containerizing a multi-tier web app, provisioning AWS cloud infrastructure with Infrastructure as Code (Terraform), automating test/build/scan/deploy via a webhook-driven Jenkins CI/CD pipeline, and observing application and host metrics with Prometheus and Grafana.

---

## 1. Architecture Overview

```text
Developer (Local Windows PowerShell)
   │
   ├──► Terraform (infra/terraform) ──► Provisions AWS EC2 (Ubuntu 24.04, ap-southeast-2)
   │                                    + Security Group (80, 8080, restricted 22)
   │                                    + user_data installs Docker, Java 21, Jenkins, Trivy
   │
   └──► git push origin main
           │
           ▼
     GitHub Repository ──(Webhook POST :8080/github-webhook/)──► Jenkins (EC2 systemd service)
                                                                      │
                                   ┌──────────────────────────────────┘
                                   ▼
                         Jenkinsfile Pipeline
                    1. Checkout (git scm)
                    2. Test Backend (venv + pytest on SQLite)
                    3. Build Docker Images (backend & frontend)
                    4. Security Scan (Trivy on taskflow-backend:latest)
                    5. Deploy (docker compose up -d $APP_SERVICES)
                                   │
                                   ▼
                 Docker Compose Stack (project: taskflow)
        ┌─────────────────┬──────────────────┬──────────────────┐
        ▼                 ▼                  ▼                  ▼
  frontend (Nginx)   backend (FastAPI)   db (PostgreSQL 16)  node-exporter
    :80 (public)       :8000 (internal)    :5432 (internal)    :9100 (internal)
        │                 │                                     │
        │ /api/ proxy     │ /metrics                            │ host metrics
        └────────►────────┤                                     │
                          └──────────► Prometheus ◄─────────────┘
                                      127.0.0.1:9090
                                           │
                                           ▼
                                        Grafana
                                      127.0.0.1:3000
                               (accessed via SSH tunnel)
```

---

## 2. Repository Structure & File Roles

| Path | Purpose |
|---|---|
| `frontend/` | React 18 + Vite 6 single-page app (`src/App.jsx`, `src/api.js`), built into static assets and served by Nginx (`frontend/Dockerfile`, `frontend/nginx.conf`). Nginx proxies `/api/` to `http://backend:8000/`. |
| `backend/` | FastAPI 0.115 API (`app/main.py`) with SQLAlchemy 2 (`app/models.py`), PostgreSQL (`psycopg`), Argon2 password hashing (`pwdlib[argon2]`), HS256 JWT auth (`PyJWT` in `app/security.py`), and Prometheus metrics (`/metrics` via `prometheus-fastapi-instrumentator`). |
| `backend/tests/` | Pytest suite (`conftest.py`, `test_api.py`) using an isolated in-memory SQLite database so CI tests run fast with no external DB required. |
| `docker-compose.yml` | Defines `db` (`postgres:16-alpine`), `backend`, `frontend`, `prometheus` (`prom/prometheus:v2.55.1`), `node-exporter` (`prom/node-exporter:v1.8.2`), `grafana` (`grafana/grafana:11.4.0`), and an optional local `jenkins` service. |
| `monitoring/` | Prometheus scrape config (`monitoring/prometheus.yml`) targeting `backend:8000/metrics` and `node-exporter:9100`, plus provisioned Grafana datasource (`datasources/prometheus.yml`) and dashboard (`TaskFlow - Service Overview` in `dashboards/taskflow-dashboard.json`). |
| `infra/terraform/` | Terraform configuration (`versions.tf`, `provider.tf`, `variables.tf`, `main.tf`, `outputs.tf`, `terraform.tfvars.example`) that provisions the EC2 instance and security group in `ap-southeast-2` and runs `user_data` bootstrap. |
| `Jenkinsfile` | Declarative 5-stage CI/CD pipeline (`Checkout` → `Test Backend` → `Build Docker Images` → `Security Scan` → `Deploy`). |
| `docs/` | Coursework documentation: `architecture.md`, `syllabus-mapping.md`, and `demo-checklist.md`. |

---

## 3. How the Application Works

1. **Frontend (`frontend/Dockerfile` + `frontend/nginx.conf`)**:
   - Stage 1 (`node:20-alpine`) runs `npm install` and `npm run build` with `VITE_API_URL=/api`.
   - Stage 2 (`nginx:1.27-alpine`) serves `/usr/share/nginx/html` on port `80` and proxies `/api/*` requests to `http://backend:8000/` and `/openapi.json` to `http://backend:8000/openapi.json`.
2. **Backend (`backend/app/`)**:
   - On startup (`lifespan` in `main.py`), SQLAlchemy runs `Base.metadata.create_all(bind=engine)` to create tables `users`, `projects`, and `tasks`.
   - **Auth routes (`/auth`)**: `/auth/register`, `/auth/login` (returns JWT bearer token), `/auth/me`.
   - **Project & Task routes (`/projects`, `/tasks`)**: CRUD endpoints scoped strictly to `owner_id == current_user.id`.
   - **System & Monitoring routes**: `/` (API info), `/health` (health check), and `/metrics` (Prometheus metrics).
3. **Database (`db`)**:
   - PostgreSQL 16 stores persistent data in the `postgres_data` Docker volume.
   - A healthcheck (`pg_isready -U taskflow_user -d taskflow`) ensures `backend` only starts after Postgres is ready.
4. **Monitoring (`prometheus`, `node-exporter`, `grafana`)**:
   - Prometheus scrapes `backend:8000/metrics` and `node-exporter:9100` every 15 seconds.
   - Grafana binds only to `127.0.0.1:3000` (and Prometheus to `127.0.0.1:9090`) so monitoring UIs are never exposed publicly; access them securely via SSH port forwarding.

---

## 4. Complete End-to-End Flow & Commands (Start to Finish)

### Phase 1 — Run and Test Locally (Windows PowerShell)

1. Open PowerShell in the `taskflow` project root and create `.env`:
   ```powershell
   cd c:\Users\srini\Downloads\TaskFlow_INT378_Jenkins_DevOps_Starter\taskflow
   Copy-Item .env.example .env
   ```
2. Edit `.env` and set strong values for `POSTGRES_PASSWORD`, `SECRET_KEY`, and `GRAFANA_PASSWORD`.
3. Build and start the application and monitoring services locally:
   ```powershell
   docker compose up -d --build db backend frontend prometheus node-exporter grafana
   docker compose ps
   ```
4. Verify locally in your browser:
   - Application: `http://localhost`
   - API Swagger docs: `http://localhost/api/docs`
   - Prometheus targets: `http://localhost:9090/targets`
   - Grafana (`admin` + `GRAFANA_PASSWORD` from `.env`): `http://localhost:3000`
5. (Optional) Run backend unit tests locally:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   pytest -v
   deactivate
   cd ..
   ```
6. Stop local containers when finished:
   ```powershell
   docker compose down
   ```

---

### Phase 2 — Push Code to GitHub

Jenkins pulls your code directly from GitHub (`main` branch), so commit and push your changes first:

```powershell
git status
git add .
git commit -m "Update TaskFlow config and Jenkins pipeline"
git branch -M main
git push -u origin main
```

*(Never commit `.env`, `terraform.tfvars`, `*.tfstate`, or `*.pem` files — they are excluded by `.gitignore`.)*

---

### Phase 3 — Provision AWS EC2 with Terraform (`ap-southeast-2`)

**Prerequisites:** AWS CLI configured (`aws configure`) with credentials for `ap-southeast-2`, Terraform `>= 1.5.0`, and an existing EC2 key pair (e.g., `devops-key`) in `ap-southeast-2`.

1. Move into the Terraform directory and create `terraform.tfvars` if not already present:
   ```powershell
   cd infra\terraform
   Copy-Item terraform.tfvars.example terraform.tfvars
   ```
2. Get your current public IPv4 address:
   ```powershell
   Invoke-RestMethod https://api.ipify.org
   ```
3. Update `infra/terraform/terraform.tfvars`:
   ```hcl
   aws_region    = "ap-southeast-2"
   instance_type = "t3.micro"   # Use "t3.medium" on paid AWS accounts; "t3.micro" for AWS Free Plan
   admin_cidr    = "<YOUR_PUBLIC_IPV4>/32"
   key_name      = "devops-key"
   ```
4. Initialize, validate, preview, and apply:
   ```powershell
   terraform init
   terraform fmt -check
   terraform validate
   terraform plan
   terraform apply
   ```
   Type `yes` when prompted.
   - `main.tf` finds the latest Ubuntu 24.04 (`noble`) AMI dynamically, creates security group `taskflow-web-sg` (ports `80`, `8080` open; port `22` restricted to `admin_cidr`), and runs `user_data` to install Docker, Java 21, Jenkins LTS, and Trivy.
5. Retrieve the EC2 public IP:
   ```powershell
   terraform output
   ```

---

### Phase 4 — Connect to EC2 & Prepare the Server

Wait ~2–4 minutes after `terraform apply` for `user_data` to finish installing Docker, Jenkins, and Trivy.

1. SSH into the EC2 instance:
   ```powershell
   ssh -i "C:\Users\srini\Downloads\devops-key.pem" ubuntu@<EC2_PUBLIC_IP>
   ```
2. **(Recommended on `t3.micro` / 1 GiB RAM)** Add a 2 GB swap file so Docker builds and Trivy scans do not run out of memory:
   ```bash
   sudo fallocate -l 2G /swapfile
   sudo chmod 600 /swapfile
   sudo mkswap /swapfile
   sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   free -h
   ```
3. Verify services installed by `user_data` and ensure `jenkins` can run Docker commands:
   ```bash
   docker --version
   trivy --version
   groups jenkins
   sudo usermod -aG docker jenkins
   sudo systemctl restart jenkins
   sudo systemctl status jenkins
   ```
4. Create the production environment file used by `Jenkinsfile` (`DEPLOY_ENV_FILE = "/etc/taskflow/.env"`):
   ```bash
   sudo mkdir -p /etc/taskflow
   sudo nano /etc/taskflow/.env
   ```
   Paste strong random values:
   ```env
   POSTGRES_PASSWORD=replace-with-a-long-random-password
   SECRET_KEY=replace-with-a-long-random-secret
   GRAFANA_PASSWORD=replace-with-a-strong-grafana-password
   ```
   Lock down permissions so `root`/`ubuntu` and the `jenkins` group can read it:
   ```bash
   sudo chown root:jenkins /etc/taskflow/.env
   sudo chmod 640 /etc/taskflow/.env
   ```
5. Retrieve the initial Jenkins admin password:
   ```bash
   sudo cat /var/lib/jenkins/secrets/initialAdminPassword
   ```

---

### Phase 5 — Configure Jenkins & GitHub Webhook

1. Open Jenkins in your browser using **`http://` explicitly** (not `https://`):
   ```text
   http://<EC2_PUBLIC_IP>:8080
   ```
2. Unlock Jenkins with the password from `initialAdminPassword`, choose **Install suggested plugins**, and create your Jenkins admin user.
3. Verify the **GitHub** plugin is installed (**Manage Jenkins → Plugins**).
4. Create the pipeline job:
   - Click **New Item** → name it `TaskFlow-Pipeline` → select **Pipeline** → **OK**.
   - Under **Build Triggers**, enable **GitHub hook trigger for GITScm polling**.
   - Under **Pipeline**:
     - Definition: **Pipeline script from SCM**
     - SCM: **Git**
     - Repository URL: `https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git`
     - Branch Specifier: `*/main`
     - Script Path: `Jenkinsfile`
   - Click **Save**, then click **Build Now** for the initial run.
5. Configure the GitHub webhook in your GitHub repository (**Settings → Webhooks → Add webhook**):
   - **Payload URL**: `http://<EC2_PUBLIC_IP>:8080/github-webhook/`
   - **Content type**: `application/json`
   - **Which events**: Just the `push` event
   - **Active**: checked → **Add webhook**
6. Test automatic CI/CD by pushing any small commit from your local machine:
   ```powershell
   git add README.md
   git commit -m "Test Jenkins webhook trigger"
   git push origin main
   ```

#### What `Jenkinsfile` Runs on Every Build
1. **Checkout**: Checks out `main` from GitHub.
2. **Test Backend**: Creates `.venv`, installs `backend/requirements.txt`, sets `PYTHONPATH="$WORKSPACE/backend"`, and runs `pytest -v` against SQLite.
3. **Build Docker Images**: Runs `docker compose --env-file "/etc/taskflow/.env" -f "$COMPOSE_FILE" build backend frontend`.
4. **Security Scan**: Runs `trivy image --exit-code 0 --severity HIGH,CRITICAL taskflow-backend:latest` (report-only for coursework visibility).
5. **Deploy**: Runs `docker compose --env-file "/etc/taskflow/.env" -f "$COMPOSE_FILE" up -d db backend frontend prometheus node-exporter grafana` (under `COMPOSE_PROJECT_NAME=taskflow`, skipping the `jenkins` service in `docker-compose.yml` to avoid a port `8080` conflict) and prints `docker compose ... ps`.

---

### Phase 6 — Verify Deployed Application & Monitoring

1. **Application**: Open `http://<EC2_PUBLIC_IP>`, register an account, log in, create a project, and add/update/complete tasks.
2. **Prometheus & Grafana (via SSH Tunnel)**: Because ports `3000` and `9090` bind to `127.0.0.1` on EC2, open a local PowerShell tunnel:
   ```powershell
   ssh -i "C:\Users\srini\Downloads\devops-key.pem" -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 ubuntu@<EC2_PUBLIC_IP>
   ```
   Keep that terminal open and visit:
   - **Prometheus Targets**: `http://localhost:9090/targets` (`taskflow-api` and `node` should both be `UP`)
   - **Grafana**: `http://localhost:3000` (user `admin`, password from `/etc/taskflow/.env`) → open **Dashboards → TaskFlow → TaskFlow - Service Overview**.

---

### Phase 7 — Common Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `ssh: connect to host ... port 22: Connection timed out` | Your ISP/hotspot public IPv4 changed and no longer matches `admin_cidr` in `infra/terraform/terraform.tfvars`. | Run `Invoke-RestMethod https://api.ipify.org`, update `admin_cidr` in `infra/terraform/terraform.tfvars`, and run `terraform apply`. |
| Browser shows `ERR_SSL_PROTOCOL_ERROR` on `<IP>:8080` | Browser auto-upgraded `http://` to `https://`, while Jenkins serves plain HTTP. | Explicitly navigate to `http://<EC2_PUBLIC_IP>:8080` (or disable "Always use secure connections" for that IP in browser site settings). |
| `FreeTierRestrictionError` when applying `t3.medium` | AWS Free Plan restricts EC2 to Free Tier eligible types. | Set `instance_type = "t3.micro"` in `infra/terraform/terraform.tfvars` and add the 2 GB swap file on EC2 (Phase 4 Step 2). |
| Jenkins build fails reading `/etc/taskflow/.env` | Missing file or `jenkins` user lacks read permission. | Create `/etc/taskflow/.env` on EC2 with `sudo chown root:jenkins /etc/taskflow/.env && sudo chmod 640 /etc/taskflow/.env`. |

---

### Phase 8 — Clean Up AWS Resources (End of Demo)

When demonstration and evaluation are complete, destroy the AWS resources so you are not charged:

```powershell
cd c:\Users\srini\Downloads\TaskFlow_INT378_Jenkins_DevOps_Starter\taskflow\infra\terraform
terraform destroy
```
Type `yes` when prompted to remove the EC2 instance and security group.
