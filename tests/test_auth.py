"""
Unit and Integration Tests — Authentication & Authorization
===========================================================
Tests login flows, JWT token generation, role verification, and admin user management.
"""

def test_quality_engineer_login_auto_register(client):
    """Quality Engineer mode auto-registers new users on first login."""
    payload = {
        "username": "new_engineer@test.com",
        "password": "Password123!",
        "login_mode": "quality_engineer"
    }
    response = client.post("/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["role"] == "quality_engineer"
    assert data["token_type"] == "bearer"


def test_factory_supervisor_login_success(client):
    """Factory Supervisor mode logs in existing admin accounts."""
    payload = {
        "username": "supervisor@test.com",
        "password": "SuperSecret123!",
        "login_mode": "factory_supervisor"
    }
    response = client.post("/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["role"] == "factory_supervisor"


def test_factory_supervisor_login_invalid_credentials(client):
    """Factory Supervisor login fails with incorrect password."""
    payload = {
        "username": "supervisor@test.com",
        "password": "WrongPassword!",
        "login_mode": "factory_supervisor"
    }
    response = client.post("/auth/login", json=payload)
    assert response.status_code == 401


def test_get_users_unauthorized(client):
    """Unauthenticated request to GET /auth/users returns 401."""
    response = client.get("/auth/users")
    assert response.status_code == 401


def test_get_users_authorized_admin(client):
    """Authenticated supervisor can retrieve the full user list."""
    # First login as supervisor to get token
    login_resp = client.post("/auth/login", json={
        "username": "supervisor@test.com",
        "password": "SuperSecret123!",
        "login_mode": "factory_supervisor"
    })
    token = login_resp.json()["access_token"]

    # Make request with Authorization header
    response = client.get(
        "/auth/users",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    users = response.json()
    assert isinstance(users, list)
    assert len(users) >= 2
