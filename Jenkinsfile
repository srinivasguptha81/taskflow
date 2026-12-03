pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        DEPLOY_ENV_FILE = "/etc/taskflow/.env"
        COMPOSE_FILE = "${WORKSPACE}/docker-compose.yml"
        APP_SERVICES = "db backend frontend prometheus node-exporter grafana"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Test Backend') {
            steps {
                sh '''
                    [ -d .venv ] || python3 -m venv .venv
                    . .venv/bin/activate
                    pip install -r backend/requirements.txt
                    cd backend
                    export PYTHONPATH="$WORKSPACE/backend"
                    export DATABASE_URL="sqlite:///./jenkins_test.db"
                    export SECRET_KEY="jenkins-test-secret"
                    ../.venv/bin/python -m pytest -v
                '''
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker compose -p taskflow \
                    --env-file "$DEPLOY_ENV_FILE" \
                    -f "$COMPOSE_FILE" build backend

                    docker compose -p taskflow \
                    --env-file "$DEPLOY_ENV_FILE" \
                    -f "$COMPOSE_FILE" build frontend
                '''
            }
        }

        stage('Security Scan') {
            steps {
                sh '''
                    trivy image --exit-code 0 \
                    --severity HIGH,CRITICAL \
                    taskflow-backend:latest
                '''
            }
        }

        stage('Deploy') {
            steps {
                sh '''
                    docker compose -p taskflow \
                    --env-file "$DEPLOY_ENV_FILE" \
                    -f "$COMPOSE_FILE" \
                    up -d $APP_SERVICES

                    docker compose -p taskflow \
                    --env-file "$DEPLOY_ENV_FILE" \
                    -f "$COMPOSE_FILE" \
                    ps $APP_SERVICES
                '''
            }
        }
    }

    post {
        success {
            echo 'TaskFlow pipeline completed successfully.'
        }

        failure {
            echo 'Pipeline failed. Check the stage logs before retrying.'
        }
    }
}
