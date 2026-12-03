"""Validate the fixed HTTP origin used by a companion backend."""

from urllib.parse import urlsplit


class InvalidBackendURL(ValueError):
    """The backend must be an HTTP origin without embedded credentials."""


def normalize_backend_url(value: str) -> str:
    """Accept one explicit origin; requests never select a destination."""
    try:
        parsed = urlsplit(value)
        port = parsed.port
    except ValueError as err:
        raise InvalidBackendURL from err
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in {"", "/"}
        or "?" in value
        or "#" in value
        or any(character.isspace() for character in value)
        or "\\" in value
        or port == 0
    ):
        raise InvalidBackendURL
    return value.rstrip("/")
