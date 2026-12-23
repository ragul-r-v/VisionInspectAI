import sys
import os
import tempfile
import pytest

# Isolate pytest runs to a dedicated temporary SQLite database
# so running tests never pollutes the live visioninspect.db.
_tmp_db_dir = tempfile.mkdtemp(prefix="visioninspect_test_")
_tmp_db_path = os.path.join(_tmp_db_dir, "test_visioninspect.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db_path}"

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402
from backend.app import app  # noqa: E402
from backend.models.database import Base, engine, SessionLocal  # noqa: E402
from backend.models.user import User  # noqa: E402
from backend.auth.security import hash_password  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    """Create test tables and seed isolated test accounts."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.username == "engineer@test.com").first():
            db.add(
                User(
                    username="engineer@test.com",
                    password=hash_password("Pass123!"),
                    role="user",
                )
            )
        if not db.query(User).filter(User.username == "supervisor@test.com").first():
            db.add(
                User(
                    username="supervisor@test.com",
                    password=hash_password("SuperSecret123!"),
                    role="admin",
                )
            )
        db.commit()
    finally:
        db.close()

    yield


@pytest.fixture
def client():
    """FastAPI TestClient fixture."""
    return TestClient(app)
