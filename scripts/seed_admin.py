"""
VisionInspect AI — Admin Seed Script
=====================================
Creates or promotes the owner's Factory Supervisor (admin) account.

Usage:
    python scripts/seed_admin.py

Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file before running.
"""

import getpass
import os
import sys

# Make sure the project root is on the Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv

load_dotenv()

from backend.models.database import engine, Base, SessionLocal
from backend.models.user import User
from backend.auth.security import hash_password


def seed_admin():
    admin_email = os.getenv("ADMIN_EMAIL", "ragul@gmail.com").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        existing = db.query(User).filter(User.username == admin_email).first()

        if existing:
            updated = False
            if existing.role != "admin":
                existing.role = "admin"
                updated = True
            if admin_password:
                existing.password = hash_password(admin_password)
                updated = True
            if updated:
                db.commit()
                print(f"[OK] Updated admin account: {admin_email} (role=admin)")
            else:
                print(f"[INFO] Admin account already configured: {admin_email} (role=admin)")
                print("[INFO] Set ADMIN_PASSWORD in .env or use Settings inside the dashboard to change password.")
            return

        if not admin_password:
            admin_password = getpass.getpass(f"Enter initial password for {admin_email}: ").strip()
        if len(admin_password) < 6:
            print("[ERROR] Password must be at least 6 characters.")
            return

        admin = User(
            username=admin_email,
            password=hash_password(admin_password),
            role="admin",
        )
        db.add(admin)
        db.commit()

        print("=" * 52)
        print("  VisionInspect AI — Admin Account Ready")
        print("=" * 52)
        print(f"  Owner   : Ragul R V")
        print(f"  Email   : {admin_email}")
        print(f"  Role    : Factory Supervisor (admin)")
        print()
        print("  Login at: http://localhost:3000/login")
        print("  Select  : Factory Supervisor mode")
        print("=" * 52)

    finally:
        db.close()


if __name__ == "__main__":
    seed_admin()
