from __future__ import annotations

from swiftpy.auth import JWTGuard
from swiftpy.http.router import Router

from app.http.controllers.author.dashboard_controller import DashboardController
from app.http.controllers.author.post_controller import PostController
from app.http.controllers.author.profile_controller import ProfileController
from app.http.middleware.author_middleware import AuthorMiddleware

router = Router(prefix="/v1/author", middleware=[JWTGuard, AuthorMiddleware])

router.get("/dashboard", DashboardController.dashboard)
router.get("/analytics", DashboardController.analytics)
router.get("/followers", DashboardController.followers)
router.get("/subscribers", DashboardController.subscribers)
router.get("/earnings", DashboardController.earnings)
router.post("/monetization/enable-paid", DashboardController.enable_paid)
router.get("/notifications", DashboardController.notifications)

router.get("/posts", PostController.index)
router.post("/posts", PostController.store)
router.get("/posts/{post_id}", PostController.show)
router.put("/posts/{post_id}", PostController.update)
router.post("/posts/{post_id}/publish", PostController.publish)
router.patch("/posts/{post_id}/status", PostController.update_status)
router.delete("/posts/{post_id}", PostController.destroy)

router.get("/categories", PostController.categories)
router.get("/tags", PostController.tags)
router.post("/tags/create", PostController.create_tag)
router.post("/media/upload", PostController.upload_media)

router.get("/profile", ProfileController.show)
router.put("/profile", ProfileController.update)
router.put("/settings", ProfileController.update_settings)
