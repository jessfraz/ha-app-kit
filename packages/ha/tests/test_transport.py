"""The bounded reader accepts the exact limit and stops at overflow."""

import asyncio

import pytest
from aiohttp import StreamReader
from aiohttp.base_protocol import BaseProtocol

from ha_app_kit.transport import ResponseTooLarge, read_bounded


def stream_with(data: bytes) -> StreamReader:
    stream = StreamReader(BaseProtocol(asyncio.get_running_loop()), limit=1024)
    stream.feed_data(data)
    return stream


async def test_response_exactly_at_limit() -> None:
    stream = stream_with(b"abcde")
    stream.feed_eof()
    assert await read_bounded(stream, 5, chunk_size=2) == b"abcde"


async def test_chunked_response_stops_before_eof_on_overflow() -> None:
    stream = stream_with(b"abcdef")
    async with asyncio.timeout(1):
        with pytest.raises(ResponseTooLarge):
            await read_bounded(stream, 5, chunk_size=2)
