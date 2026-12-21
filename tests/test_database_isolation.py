from sqlalchemy.engine import make_url

from conftest import TEST_DATABASE_NAME, TEST_DATABASE_URL, app_engine


def test_pytest_uses_only_the_dedicated_test_database():
    test_url = make_url(TEST_DATABASE_URL)

    assert TEST_DATABASE_NAME == "team_test"
    assert test_url.database == "team_test"
    assert test_url.database != "team"
    assert app_engine.url.database == "team_test"
