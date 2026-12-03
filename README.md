# TaskFlow — INT378 Cloud & DevOps Project

A focused cloud-native task management application demonstrating AWS EC2, Terraform, Docker Compose, Jenkins CI/CD, basic DevSecOps, Prometheus, and Grafana.

## Included
- React + Vite frontend, served by Nginx
- FastAPI backend with JWT authentication and Argon2 password hashing
- PostgreSQL database with persistent Docker volume
- Terraform provisions one AWS EC2 instance and security group
- Jenkins LTS installed on EC2 as a Linux service
- GitHub webhook triggers the repository `Jenkinsfile`
- Jenkins runs backend tests, builds Docker images, scans the backend image with Trivy, and deploys using Docker Compose
- Prometheus application + host metrics and Grafana dashboard

## Step 1 — Run locally first

Install Docker Desktop and start it. In PowerShell, open the project root:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set three strong random values. Then:

```powershell
docker compose up -d --build
docker compose ps
```

Open:
- App: http://localhost
- API docs: http://localhost/api/docs
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3000 (user `admin`, password from `.env`)

Register, log in, create a project, and add tasks. Stop with `docker compose down`.

## Step 2 — Push the project to GitHub

Create a GitHub repository, then from the project root:

```powershell
git init
git add .
git commit -m "Build TaskFlow cloud DevOps project"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

The `Jenkinsfile` is already in the repository root. GitHub Actions is not used; Jenkins is the only CI/CD tool in this project.

## Step 3 — Provision AWS with Terraform

Prerequisites: AWS account, AWS CLI configured (`aws configure`), Terraform installed, and an existing EC2 key pair in `ap-southeast-2`.

1. Copy `infra/terraform/terraform.tfvars.example` to `infra/terraform/terraform.tfvars`.
2. Set `admin_cidr` to your current public IPv4 followed by `/32`, and set your EC2 key pair name. : (Invoke-RestMethod https://api.ipify.org)
3. Run:

```powershell
cd infra/terraform
terraform init
terraform fmt
terraform validate
terraform plan
terraform apply
```

Type `yes` when prompted. Terraform creates an EC2 instance, installs Docker, Java 21, Jenkins LTS, and Trivy, and adds the `jenkins` user to the Docker group. Jenkins first-time setup may take several minutes.

Get the instance address:

```powershell
terraform output
```

The default instance type is `t3.medium` and the root disk is 20 GB because Jenkins, PostgreSQL, Prometheus, Grafana, and the application together need more resources than a `t3.micro`. Check AWS pricing before applying; this is not guaranteed to be free-tier eligible.

## Step 4 — Finish Jenkins setup

1. Open `http://YOUR_EC2_PUBLIC_IP:8080`.
2. SSH into EC2 and retrieve the initial password:

```bash
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```
 : docker exec taskflow-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
3. Paste it into the Jenkins unlock page.
4. Choose **Install suggested plugins** and create a Jenkins administrator account.
5. If the GitHub integration plugin is missing, install **GitHub** from Manage Jenkins → Plugins.
6. Ensure the Jenkins service can access Docker after installation:

```bash
sudo usermod -aG docker jenkins
sudo systemctl restart jenkins
sudo systemctl status jenkins
```

## Step 5 — Prepare the deployment environment on EC2

SSH into EC2:

```powershell
ssh -i "C:\path\to\your-key.pem" ubuntu@YOUR_EC2_PUBLIC_IP
```

On EC2, clone the public GitHub repository and create the deployment environment file:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git /home/ubuntu/taskflow
cd /home/ubuntu/taskflow
cp .env.example .env
nano .env
sudo chown ubuntu:jenkins .env
sudo chmod 640 .env
```

Set strong values for `POSTGRES_PASSWORD`, `SECRET_KEY`, and `GRAFANA_PASSWORD`. Do not commit `.env` to GitHub.

## Step 6 — Create the Jenkins Pipeline job

1. Open Jenkins → **New Item**.
2. Enter `TaskFlow-Pipeline`, choose **Pipeline**, and click OK.
3. Under **Pipeline**, select **Pipeline script from SCM**.
4. SCM: **Git**; Repository URL: `https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git`.
5. Branch: `*/main`; Script Path: `Jenkinsfile`.
6. Save the job and click **Build Now** once.

The pipeline stages are:

1. Checkout source code.
2. Install Python dependencies and run pytest.
3. Build backend and frontend Docker images.
4. Run Trivy vulnerability scan against the backend image (report-only for this coursework demo).
5. Deploy or update services using Docker Compose.

If the first build fails because Jenkins cannot access Docker, verify `groups jenkins` includes `docker`, then restart Jenkins and retry. The Jenkins pipeline user must be able to read `/home/ubuntu/taskflow/.env`.

## Step 7 — Configure the GitHub webhook

In GitHub, open your repository → **Settings → Webhooks → Add webhook**:

- Payload URL: `http://YOUR_EC2_PUBLIC_IP:8080/github-webhook/`
- Content type: `application/json`
- Events: **Just the push event**
- Active: enabled

In Jenkins, open the Pipeline job → **Configure → Build Triggers** and enable **GitHub hook trigger for GITScm polling**. Save.

Now make a small change (for example, edit README), commit, and push it to `main`. GitHub should send the webhook and Jenkins should run the pipeline automatically.

## Step 8 — View the deployed application and monitoring

- Application: `http://YOUR_EC2_PUBLIC_IP`
- Jenkins: `http://YOUR_EC2_PUBLIC_IP:8080`

Prometheus and Grafana bind to localhost on EC2. From your local PowerShell, create an SSH tunnel:

```powershell
ssh -i "C:\path\to\your-key.pem" -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 ubuntu@YOUR_EC2_PUBLIC_IP
```

Keep the terminal open, then visit:
- Grafana: http://localhost:3000
- Prometheus: http://localhost:9090

Open the pre-provisioned **TaskFlow - Service Overview** dashboard. Generate traffic by logging in and creating tasks.

## Step 9 — Clean up AWS resources

When evaluation is complete, from `infra/terraform`:

```powershell
terraform destroy
```

Type `yes`. This deletes the EC2 instance and security group managed by Terraform.

## Security and cost notes

- Never commit `.env`, `terraform.tfvars`, private keys, or AWS credentials.
- Restrict SSH to your IP. Jenkins port 8080 is exposed for the GitHub webhook lab; use a strong Jenkins admin password and do not use this plain-HTTP setup for production.
- Jenkins belongs to the Docker group, which effectively grants root-level control of the host. This is acceptable only for this isolated student demonstration.
- Do not expose ports 3000 or 9090 publicly.
- The `t3.medium` default can incur AWS charges. Check the current estimate and destroy resources after the demo.
- This project is for coursework, not production use. It has no TLS, high availability, automated backups, or managed secrets service.

## Syllabus alignment

See [`docs/syllabus-mapping.md`](docs/syllabus-mapping.md), [`docs/architecture.md`](docs/architecture.md), and [`docs/demo-checklist.md`](docs/demo-checklist.md).
