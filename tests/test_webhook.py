import socket

import httpx
import pytest
from arq import Retry

from app.core.webhook import validate_webhook_url
from app.worker import send_webhook


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "url",
    [
        "http://8.8.8.8",
        "https://user:password@8.8.8.8",
        "https://127.0.0.1",
        "https://10.0.0.1",
        "https://0.0.0.0",
        "https://169.254.169.254",
        "https://192.0.2.1",
        "https://224.0.0.1",
        "https://8.8.8.8:0",
        "https://[::1]",
        "https://[fe80::1]",
        "https://[fc00::1]",
        "https://localhost",
        "https://service.internal",
    ],
)
async def test_webhook_ssrf_targets_are_rejected(url):
    with pytest.raises(ValueError):
        await validate_webhook_url(url)


@pytest.mark.asyncio
async def test_webhook_hostname_with_private_dns_answer_is_rejected(monkeypatch):
    class FakeLoop:
        async def getaddrinfo(self, *args, **kwargs):
            return [
                (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("8.8.8.8", 443)),
                (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.7", 443)),
            ]

    monkeypatch.setattr("app.core.webhook.asyncio.get_running_loop", lambda: FakeLoop())

    with pytest.raises(ValueError, match="non-public"):
        await validate_webhook_url("https://hooks.example.com")


@pytest.mark.asyncio
async def test_webhook_delivery_does_not_follow_redirects(monkeypatch):
    client_options = {}

    class FakeResponse:
        def raise_for_status(self):
            request = httpx.Request("POST", "https://8.8.8.8")
            raise httpx.HTTPStatusError(
                "redirect refused",
                request=request,
                response=httpx.Response(302, request=request),
            )

    class FakeClient:
        def __init__(self, **kwargs):
            client_options.update(kwargs)

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setattr("app.worker.httpx.AsyncClient", FakeClient)

    with pytest.raises(Retry):
        await send_webhook({}, "https://8.8.8.8", "task.created", {})

    assert client_options["follow_redirects"] is False
    assert client_options["trust_env"] is False


@pytest.mark.asyncio
async def test_non_admin_cannot_manage_or_list_webhooks(
    client, register_admin_email, register_email
):
    workspace = await client.post(
        "/workspace/",
        json={"name": "Webhook authorization workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert member.status_code == 201

    webhook = await client.post(
        f"/webhook/{workspace_id}/webhooks",
        json={"url": "https://8.8.8.8/hooks", "events": ["task.created"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert webhook.status_code == 201
    webhook_id = webhook.json()["id"]
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}

    listed = await client.get(
        f"/webhook/{workspace_id}/webhooks",
        headers=member_headers,
    )
    updated = await client.put(
        f"/webhook/{workspace_id}/webhooks/{webhook_id}",
        json={"is_active": False},
        headers=member_headers,
    )
    deleted = await client.delete(
        f"/webhook/{workspace_id}/webhooks/{webhook_id}",
        headers=member_headers,
    )

    assert listed.status_code == 403
    assert updated.status_code == 403
    assert deleted.status_code == 403


@pytest.mark.asyncio
async def test_webhook_update_rejects_invalid_payloads(
    client, register_admin_email
):
    workspace = await client.post(
        "/workspace/",
        json={"name": "Webhook update workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    webhook = await client.post(
        f"/webhook/{workspace_id}/webhooks",
        json={"url": "https://8.8.8.8/hooks", "events": ["task.created"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert webhook.status_code == 201
    webhook_url = f"/webhook/{workspace_id}/webhooks/{webhook.json()['id']}"
    headers = {"Authorization": f"Bearer {register_admin_email['token']}"}

    for payload in (
        {"url": None},
        {"events": None},
        {"events": []},
        {},
        {"url": "http://8.8.8.8/hooks"},
        {"url": "https://127.0.0.1/hooks"},
    ):
        response = await client.put(webhook_url, json=payload, headers=headers)
        assert response.status_code == 422, payload
