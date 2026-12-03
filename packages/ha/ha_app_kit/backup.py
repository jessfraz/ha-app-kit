"""Report Supervisor backup coverage for a Home Assistant companion."""

import asyncio
from datetime import datetime
from typing import Literal, TypedDict

from aiohttp import ClientError
from homeassistant.core import HomeAssistant
from homeassistant.helpers.hassio import is_hassio

_BACKUP_TIMEOUT_SECONDS = 10


class BackupReport(TypedDict):
    """Only backup coverage and date leave Home Assistant."""

    status: Literal[
        "complete", "app_only", "missing", "outdated", "unavailable", "standalone"
    ]
    last_backup: int | None


async def async_backup_report(
    hass: HomeAssistant, slug: str | None, modified_at: datetime
) -> BackupReport:
    """Find the latest covering backup created since the entry was modified."""
    if not slug:
        return {"status": "standalone", "last_backup": None}
    if not is_hassio(hass):
        return {"status": "unavailable", "last_backup": None}
    from aiohasupervisor import SupervisorError
    from homeassistant.components.hassio import get_supervisor_client

    try:
        async with asyncio.timeout(_BACKUP_TIMEOUT_SECONDS):
            info = await get_supervisor_client(hass).backups.info()
    except SupervisorError, ClientError, TimeoutError, ValueError, LookupError:
        return {"status": "unavailable", "last_backup": None}
    backups = [backup for backup in info.backups if slug in backup.content.addons]
    if not backups:
        return {"status": "missing", "last_backup": None}
    current = [backup for backup in backups if backup.date >= modified_at]
    if not current:
        return {
            "status": "outdated",
            "last_backup": int(max(backup.date for backup in backups).timestamp()),
        }
    complete = [backup for backup in current if backup.content.homeassistant]
    latest = max(complete or current, key=lambda backup: backup.date)
    return {
        "status": "complete" if complete else "app_only",
        "last_backup": int(latest.date.timestamp()),
    }
