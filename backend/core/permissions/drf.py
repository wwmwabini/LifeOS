"""Reusable DRF permission classes for LifeOS."""

from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Allow access only to the user who owns the target object."""

    def has_object_permission(self, request, view, obj) -> bool:
        """Return True when ``obj.user`` matches the authenticated user."""
        owner = getattr(obj, 'user', None)
        return owner is not None and owner == request.user
