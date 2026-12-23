"""
Unit and Integration Tests — Core API & Inspection Workflows
============================================================
Tests unauthenticated prediction, analytics endpoints, and supervisor workflows.
"""

def test_supervisor_workflows_stub(client):
    """GET /supervisor/workflows requires admin token and returns a list."""
    login_resp = client.post("/auth/login", json={
        "username": "supervisor@test.com",
        "password": "SuperSecret123!",
        "login_mode": "factory_supervisor"
    })
    token = login_resp.json()["access_token"]

    response = client.get(
        "/supervisor/workflows",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_supervisor_approve_rework(client):
    """POST /supervisor/inspections/{id}/approve-rework marks inspection as approved for rework."""
    login_resp = client.post("/auth/login", json={
        "username": "supervisor@test.com",
        "password": "SuperSecret123!",
        "login_mode": "factory_supervisor"
    })
    token = login_resp.json()["access_token"]

    response = client.post(
        "/supervisor/inspections/101/approve-rework",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "REWORK_APPROVED"
    assert data["inspection_id"] == 101


def test_analytics_trends_endpoint(client):
    """GET /analytics/trends returns summary metrics."""
    login_resp = client.post("/auth/login", json={
        "username": "engineer@test.com",
        "password": "Pass123!",
        "login_mode": "quality_engineer"
    })
    token = login_resp.json()["access_token"]

    response = client.get(
        "/analytics/trends",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "summary" in data
    assert "total_inspections" in data["summary"]
