import asyncio
import ipaddress
import socket
from urllib.parse import urlsplit


async def validate_webhook_url(url: str) -> None:
    parsed = urlsplit(url)

    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise ValueError("Webhook URL must use HTTPS and a valid hostname")

    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Webhook URL has an invalid port") from exc
    if port is None:
        port = 443
    elif port == 0:
        raise ValueError("Webhook URL has an invalid port")

    hostname = parsed.hostname
    normalized_hostname = hostname.rstrip(".").casefold()
    if (
        normalized_hostname == "localhost"
        or normalized_hostname.endswith((".localhost", ".local", ".internal", ".lan"))
    ):
        raise ValueError("Webhook URL must use a public hostname")

    try:
        addresses = [ipaddress.ip_address(hostname)]
    except ValueError:
        if "%" in hostname:
            raise ValueError("Scoped IP addresses are not allowed")

        loop = asyncio.get_running_loop()
        try:
            results = await asyncio.wait_for(
                loop.getaddrinfo(
                    hostname,
                    port,
                    type=socket.SOCK_STREAM,
                ),
                timeout=5,
            )
        except (OSError, asyncio.TimeoutError) as exc:
            raise ValueError("Webhook hostname could not be resolved") from exc

        try:
            addresses = [ipaddress.ip_address(result[4][0]) for result in results]
        except (IndexError, ValueError) as exc:
            raise ValueError("Webhook hostname resolved to an invalid IP address") from exc

    if not addresses or any(
        not address.is_global
        or address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_reserved
        or address.is_multicast
        or address.is_unspecified
        for address in addresses
    ):
        raise ValueError("Webhook URL resolves to a non-public IP address")
