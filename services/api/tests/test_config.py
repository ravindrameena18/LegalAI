import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_cors_origins_are_parsed_without_secrets() -> None:
    settings = Settings(
        cors_origins="http://localhost:3000, http://localhost:3001",
        web_origin="http://localhost:3000",
    )

    assert settings.allowed_origins == ["http://localhost:3000", "http://localhost:3001"]
    assert settings.jwt_secret != ""


def test_production_rejects_the_development_jwt_secret() -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(
            app_env="production",
            jwt_secret="development-only-secret-key-32-chars-long-min!",
        )


def test_production_accepts_a_configured_jwt_secret() -> None:
    settings = Settings(
        app_env="production",
        jwt_secret="legitimate-production-secret-with-more-than-32-chars",
    )

    assert settings.jwt_secret == "legitimate-production-secret-with-more-than-32-chars"
