"""The companion always binds backend credentials to one explicit origin."""

import pytest

from ha_app_kit.origin import InvalidBackendURL, normalize_backend_url


@pytest.mark.parametrize("value", ["http://example.test", "https://[::1]:443"])
def test_origin_accepts_an_optional_root_slash(value: str) -> None:
    assert normalize_backend_url(value + "/") == value


@pytest.mark.parametrize(
    "value",
    [
        "relative",
        "https://example.test:invalid",
        "https://example.test:0",
        "https://example.test:65536",
        "https://[::",
        "https://user@example.test",
        "https://example.test/path",
        "https://example.test?",
        "https://example.test#",
        "https://example.test?q=1",
        "http://example.test/#foo",
        "http://example.test\\suffix",
        " https://example.test/",
    ],
)
def test_invalid_origin_uses_the_companion_error(value: str) -> None:
    with pytest.raises(InvalidBackendURL):
        normalize_backend_url(value)
