"""Stage a single app's authenticated Supervisor discovery for confirmation."""

from abc import abstractmethod
from uuid import UUID

from homeassistant.config_entries import SOURCE_REAUTH, ConfigFlow, ConfigFlowResult
from homeassistant.helpers.service_info.hassio import HassioServiceInfo

from .origin import normalize_backend_url


class DiscoveredAppFlow(ConfigFlow):
    """Confirm the discovered add-on before probing it with an integration token."""

    _discovered: dict[str, str] | None = None

    async def async_step_hassio(
        self, discovery_info: HassioServiceInfo
    ) -> ConfigFlowResult:
        """Stage trusted Supervisor discovery; confirmation precedes probing."""
        if not isinstance(discovery_info, HassioServiceInfo):
            return self.async_abort(reason="invalid_discovery")
        config = discovery_info.config
        if not isinstance(config, dict):
            return self.async_abort(reason="invalid_discovery")
        backend_url = config.get("backend_url")
        token = config.get("token")
        if (
            not isinstance(backend_url, str)
            or not isinstance(token, str)
            or not token
            or any(character.isspace() for character in token)
            or not isinstance(discovery_info.slug, str)
            or not discovery_info.slug
        ):
            return self.async_abort(reason="invalid_discovery")
        try:
            backend_url = normalize_backend_url(backend_url)
            unique_id = UUID(discovery_info.uuid).hex
        except ValueError, TypeError, AttributeError:
            return self.async_abort(reason="invalid_discovery")
        await self.async_set_unique_id(unique_id)
        if self.source == SOURCE_REAUTH:
            self._abort_if_unique_id_mismatch()
        else:
            self._abort_if_unique_id_configured()
            if self._async_current_entries():
                return self.async_abort(reason="single_instance_allowed")
        self._discovered = {
            "backend_url": backend_url,
            "token": token,
            "addon_slug": discovery_info.slug,
        }
        self.context["title_placeholders"] = {"name": discovery_info.name}
        return await self.async_step_hassio_confirm()

    @abstractmethod
    async def async_step_hassio_confirm(
        self, user_input: dict[str, object] | None = None
    ) -> ConfigFlowResult:
        """Validate the app-specific credential and finish pairing on confirmation."""
