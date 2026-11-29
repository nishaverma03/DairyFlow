"""Generate private Railway settings locally. Password input is hidden."""
from getpass import getpass
import secrets
from pwdlib import PasswordHash

email = input("Admin email: ").strip().lower()
password = getpass("New admin password (at least 12 characters): ")
if not email or "@" not in email or len(password) < 12:
    raise SystemExit("Enter a valid email and a password of at least 12 characters.")
if password != getpass("Confirm password: "):
    raise SystemExit("Passwords did not match.")
print("\nCopy these settings into Railway Variables. Keep the output private.")
print("ADMIN_EMAIL=" + email)
print("ADMIN_PASSWORD_HASH=" + PasswordHash.recommended().hash(password))
print("JWT_SECRET=" + secrets.token_urlsafe(48))
