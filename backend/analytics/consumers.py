from channels.generic.websocket import AsyncWebsocketConsumer
from accounts.permissions import is_active_approved_user
from channels.db import database_sync_to_async
import json

from accounts.permissions import can_view_hospital_analytics
from .services import get_analytics_scope

@database_sync_to_async
def get_analytics_group_names(user):
    if not is_active_approved_user(user):
        return []

    if can_view_hospital_analytics(user):
        return ["analytics.hospital"]

    _, _, departments = get_analytics_scope(user)

    return [
        f"analytics.department.{department.id}"
        for department in departments
    ]

class AnalyticsConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope["user"]
        self.group_names = await get_analytics_group_names(user)
        if not self.group_names :
            await self.close()
            return
        for group_name in self.group_names:
            await self.channel_layer.group_add(group_name, self.channel_name)
        await self.accept()
    async def disconnect(self, code):
        if hasattr(self, "group_names"):
            for group_name in self.group_names:
                await self.channel_layer.group_discard(group_name,self.channel_name)

    async def analytics_updated(self, event):
        await self.send(text_data=json.dumps({"type": "analytics.updated"}))
