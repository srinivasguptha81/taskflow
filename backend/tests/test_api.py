def register_and_login(client):
    response = client.post("/auth/register", json={
        "name": "Test User",
        "email": "test@example.com",
        "password": "StrongPass123!"
    })
    assert response.status_code == 201

    response = client.post("/auth/login", json={
        "email": "test@example.com",
        "password": "StrongPass123!"
    })
    assert response.status_code == 200
    return response.json()["access_token"]


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_register_login_and_create_project_and_task(client):
    token = register_and_login(client)
    headers = {"Authorization": f"Bearer {token}"}

    project_response = client.post(
        "/projects",
        json={"name": "DevOps Learning", "description": "TaskFlow project"},
        headers=headers,
    )
    assert project_response.status_code == 201
    project_id = project_response.json()["id"]

    task_response = client.post(
        f"/projects/{project_id}/tasks",
        json={
            "title": "Build Docker image",
            "description": "Containerize the backend",
            "priority": "high",
            "status": "todo",
        },
        headers=headers,
    )
    assert task_response.status_code == 201
    assert task_response.json()["priority"] == "high"

    list_response = client.get(f"/projects/{project_id}/tasks", headers=headers)
    assert list_response.status_code == 200
    assert len(list_response.json()) == 1


def test_projects_require_authentication(client):
    response = client.get("/projects")
    assert response.status_code == 401
