"""Read a bounded response body from a companion's authenticated transport."""

from aiohttp import StreamReader


class ResponseTooLarge(ValueError):
    """The response exceeded the caller's byte limit."""


async def read_bounded(
    stream: StreamReader, limit: int, *, chunk_size: int = 16 * 1024
) -> bytes:
    """Count decoded bytes, including for responses with no Content-Length."""
    body = bytearray()
    async for chunk in stream.iter_chunked(chunk_size):
        if len(chunk) > limit - len(body):
            raise ResponseTooLarge
        body.extend(chunk)
    return bytes(body)
