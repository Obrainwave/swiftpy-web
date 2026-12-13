from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.http.requests.author.profile_request import (
    AuthorSelfProfileUpdateRequest,
    AuthorSettingsUpdateRequest,
)
from app.services.author.author_profile_service import AuthorProfileService


class ProfileController:
    """Author Studio self-service profile and settings controller."""

    async def show(self, service: AuthorProfileService) -> Response:
        profile = await service.get_profile(int(auth().user().id))
        return success("Author profile fetched successfully", profile)

    async def update(
        self,
        request: Request,
        form: AuthorSelfProfileUpdateRequest,
        service: AuthorProfileService,
    ) -> Response:
        profile = await service.update_profile(
            int(auth().user().id),
            form.validated(),
            display_picture=await request.file("display_picture"),
        )
        return success("Author profile updated successfully", profile)

    async def update_settings(
        self,
        form: AuthorSettingsUpdateRequest,
        service: AuthorProfileService,
    ) -> Response:
        settings = await service.update_settings(
            int(auth().user().id),
            form.validated(),
        )
        return success("Author preferences updated successfully", settings)
