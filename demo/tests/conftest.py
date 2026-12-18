import pytest


@pytest.fixture(autouse=True)
def no_rate_limit(request):
    from api import limits
    before = limits.ENABLED
    limits.ENABLED = request.module.__name__.endswith("test_limits")
    yield
    limits.ENABLED = before
